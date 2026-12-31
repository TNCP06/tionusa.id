import { NextRequest, NextResponse } from "next/server";
import { getPayload } from "payload";
import config from "@payload-config";
import { trackVisitorVisit } from "@/lib/notify";
import { classifyVisitor } from "@/lib/visitor";

// Target of client-side VisitorBeacon component.
// Classifies human vs bot visits, logs 1 session row per hour per subnet/bot
// (syncing repeat hits + visitedPaths in-place), and reports to Telegram.
export async function POST(req: NextRequest) {
  // Ignore owner visits and refresh long-lived owner cookie if payload-token is present
  if (
    req.cookies.has("payload-token") ||
    req.cookies.has("tionusa_owner") ||
    req.cookies.has("tncp_owner")
  ) {
    const res = NextResponse.json({ ignored: "owner" });
    if (req.cookies.has("payload-token")) {
      const host = req.headers.get("host") ?? "";
      res.cookies.set("tionusa_owner", "1", {
        maxAge: 60 * 60 * 24 * 365,
        httpOnly: true,
        sameSite: "lax",
        ...(host.endsWith("tionusa.id") ? { domain: ".tionusa.id" } : {}),
      });
    }
    return res;
  }

  const body = await req.json().catch(() => null);
  if (!body?.path) {
    return NextResponse.json({ error: "path required" }, { status: 400 });
  }

  const ua = req.headers.get("user-agent") ?? "";
  const acceptLanguage = req.headers.get("accept-language") ?? "";
  const ip =
    req.headers.get("cf-connecting-ip") ||
    (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();

  const path = String(body.path).slice(0, 500);
  const host = body.host === "blog" ? ("blog" as const) : ("site" as const);
  const referer = body.referer ? String(body.referer).slice(0, 500) : undefined;
  const country = req.headers.get("cf-ipcountry") || undefined;

  const classified = classifyVisitor({
    path,
    ip: ip || undefined,
    userAgent: ua || undefined,
    referer,
    acceptLanguage,
  });

  const payload = await getPayload({ config });

  const { isFirst, count, attachDocId } = trackVisitorVisit(payload, {
    key: classified.sessionKey,
    path,
    host,
    country,
    ip: ip || undefined,
    userAgent: ua ? ua.slice(0, 500) : undefined,
    referer,
    isBot: classified.isBot,
    botName: classified.botName,
    botCategory: classified.botCategory,
    device: classified.device,
    source: classified.source,
  });

  if (!isFirst) {
    return NextResponse.json({ deduped: true, count });
  }

  const createPromise = payload.create({
    collection: "visitor-logs",
    data: {
      path,
      host,
      isBot: classified.isBot,
      botName: classified.botName ?? undefined,
      device: classified.device,
      source: classified.source,
      hits: 1,
      visitedPaths: { [path]: 1 },
      country,
      ip: ip || undefined,
      userAgent: ua ? ua.slice(0, 500) : undefined,
      referer,
    },
  });

  // Wire the created doc ID immediately so rapid 2nd hits within ms can sync hits/paths.
  attachDocId(createPromise.then((doc) => doc.id).catch(() => undefined));

  const doc = await createPromise;
  return NextResponse.json({ id: doc.id }, { status: 201 });
}
