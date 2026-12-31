import { NextRequest, NextResponse } from "next/server";
import { getPayload } from "payload";
import config from "@payload-config";
import { getVisitorAnalytics } from "@/lib/visitor-analytics";

// Admin-session authenticated visitor summary API backing the Payload /admin
// VisitorSummaryPanel (cookie auth via payload.auth; strictly role === "admin").
export async function GET(req: NextRequest) {
  const payload = await getPayload({ config });
  const { user } = await payload.auth({ headers: req.headers });

  if (!user || (user as { role?: string }).role !== "admin") {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const sp = req.nextUrl.searchParams;
  const includeBotsParam = sp.get("includeBots");
  const includeBots =
    includeBotsParam === null
      ? true
      : includeBotsParam !== "0" && includeBotsParam.toLowerCase() !== "false";

  const data = await getVisitorAnalytics(payload, {
    date: sp.get("date"),
    days: sp.get("days") ? Number(sp.get("days")) : 7,
    until: sp.get("until"),
    limit: sp.get("limit") ? Number(sp.get("limit")) : 30,
    includeBots,
  });

  return NextResponse.json(data);
}
