import { NextRequest, NextResponse } from "next/server";
import { getPayload } from "payload";
import config from "@payload-config";
import { getVisitorAnalytics } from "@/lib/visitor-analytics";

function authorized(req: NextRequest): boolean {
  const secret = process.env.INGEST_SECRET;
  return !!secret && req.headers.get("authorization") === `Bearer ${secret}`;
}

// Read-only visitor analytics & daily summary for the PAI Telegram bot
// (👀 Pengunjung menu + automated daily digest cron).
//
// Query params:
//   date=YYYY-MM-DD   WIB calendar day to summarize (default: today WIB)
//   days=7..30        number of days in daily[] trend (default: 7, max: 30)
//   until=YYYY-MM-DD  end date for daily[] trend (default: today WIB)
//   limit=1..50       max visit logs for selectedDate (default: 15, max: 50)
//   includeBots=0|1   whether logs[] includes bot rows (default: 1; summary always has both)
export async function GET(req: NextRequest) {
  if (!authorized(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const sp = req.nextUrl.searchParams;
  const includeBotsParam = sp.get("includeBots");
  const includeBots =
    includeBotsParam === null
      ? true
      : includeBotsParam !== "0" && includeBotsParam.toLowerCase() !== "false";

  const payload = await getPayload({ config });
  const data = await getVisitorAnalytics(payload, {
    date: sp.get("date"),
    days: sp.get("days") ? Number(sp.get("days")) : 7,
    until: sp.get("until"),
    limit: sp.get("limit") ? Number(sp.get("limit")) : 15,
    includeBots,
  });

  return NextResponse.json(data);
}
