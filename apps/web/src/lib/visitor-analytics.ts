import type { Payload } from "payload";
import {
  type BotCategory,
  type DeviceType,
  WIB_TIMEZONE,
  classifyVisitor,
  detectDevice,
  getIpSubnet,
  inferBotCategory,
  isValidDateString,
  resolveSource,
  shiftDateString,
  wibDateString,
  wibDayBounds,
} from "./visitor";

export type RawVisitorLogDoc = {
  id: number | string;
  path: string;
  host?: string | null;
  country?: string | null;
  ip?: string | null;
  userAgent?: string | null;
  referer?: string | null;
  isBot?: boolean | null;
  botName?: string | null;
  device?: string | null;
  source?: string | null;
  hits?: number | null;
  visitedPaths?: unknown;
  createdAt: string;
};

export type NormalizedVisitLog = {
  id: number | string;
  at: string;
  dateWib: string;
  host: "site" | "blog";
  path: string;
  visitedPaths: Record<string, number>;
  hits: number;
  isBot: boolean;
  botName: string | null;
  botCategory: BotCategory | null;
  device: DeviceType;
  source: string;
  country: string;
  ip: string;
  subnet: string;
  referer: string;
  userAgent: string;
};

export type DayTopPath = { path: string; hits: number; sessions: number };
export type DayTopSource = { source: string; sessions: number; hits: number };
export type DayTopCountry = { country: string; sessions: number };
export type DayTopBot = {
  name: string;
  category: BotCategory;
  sessions: number;
  hits: number;
};

export type DailyTrendEntry = {
  date: string;
  humanSessions: number;
  humanUnique: number;
  humanHits: number;
  botSessions: number;
  botHits: number;
  siteHuman: number;
  blogHuman: number;
  topPath: string | null;
};

export type DaySummary = {
  date: string;
  totalSessions: number;
  totalHits: number;
  human: {
    sessions: number;
    uniqueVisitors: number;
    hits: number;
    site: number;
    blog: number;
    devices: Record<"desktop" | "mobile" | "tablet" | "unknown", number>;
    topPaths: DayTopPath[];
    topSources: DayTopSource[];
    topCountries: DayTopCountry[];
  };
  bot: {
    sessions: number;
    hits: number;
    site: number;
    blog: number;
    categories: Record<BotCategory, number>;
    topBots: DayTopBot[];
  };
  comparison: {
    prevDate: string;
    prevHumanSessions: number;
    prevHumanUnique: number;
    prevHumanHits: number;
    prevBotSessions: number;
    humanSessionDelta: number;
    humanSessionDeltaPct: number | null;
  };
};

export type VisitorAnalyticsResponse = {
  timezone: string;
  todayDate: string;
  selectedDate: string;
  earliestDate: string | null;
  summary: DaySummary;
  logs: Array<{
    id: number | string;
    at: string;
    host: "site" | "blog";
    path: string;
    visitedPaths: Record<string, number>;
    hits: number;
    isBot: boolean;
    botName: string | null;
    botCategory: BotCategory | null;
    device: DeviceType;
    source: string;
    country: string;
    ip: string;
    referer: string;
    userAgent: string;
  }>;
  logsTotal: number;
  daily: DailyTrendEntry[];
  overview: {
    last7d: {
      humanSessions: number;
      humanHits: number;
      botSessions: number;
      botHits: number;
      totalSessions: number;
    };
    last30d: {
      humanSessions: number;
      humanHits: number;
      botSessions: number;
      botHits: number;
      totalSessions: number;
    };
  };
  // Backward-compatible fields consumed by legacy callers
  today: number;
  week: number;
  month: number;
  topPaths: Array<{ path: string; count: number }>;
  recent: Array<{
    path: string;
    host: "site" | "blog";
    country: string;
    ip: string;
    referer: string;
    userAgent: string;
    at: string;
    isBot: boolean;
    botName: string | null;
    botCategory: BotCategory | null;
    device: DeviceType;
    source: string;
    hits: number;
  }>;
};

const TRACKING_PARAMS = new Set([
  "ref",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "source",
  "src",
  "from",
  "fbclid",
  "gclid",
  "igshid",
]);

export function cleanPathForStats(rawPath: string): string {
  try {
    const url = new URL(rawPath, "https://tionusa.id");
    for (const key of [...url.searchParams.keys()]) {
      if (TRACKING_PARAMS.has(key.toLowerCase())) {
        url.searchParams.delete(key);
      }
    }
    const qs = url.searchParams.toString();
    return url.pathname + (qs ? `?${qs}` : "");
  } catch {
    return rawPath;
  }
}

function sanitizeVisitedPaths(raw: unknown, fallbackPath: string, fallbackHits: number): Record<string, number> {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const entries = Object.entries(raw as Record<string, unknown>).filter(
      ([k, v]) => typeof k === "string" && k.length > 0 && typeof v === "number" && v > 0,
    );
    if (entries.length > 0) {
      return Object.fromEntries(entries.map(([k, v]) => [k, Math.floor(v as number)]));
    }
  }
  return { [fallbackPath]: fallbackHits };
}

const VALID_DEVICES = new Set<DeviceType>(["desktop", "mobile", "tablet", "bot", "unknown"]);

export function normalizeVisitorLog(doc: RawVisitorLogDoc): NormalizedVisitLog {
  const hits = typeof doc.hits === "number" && doc.hits >= 1 ? Math.floor(doc.hits) : 1;
  const host: "site" | "blog" = doc.host === "blog" ? "blog" : "site";
  const hasStoredMeta = Boolean(doc.device || doc.source);

  let isBot: boolean;
  let botName: string | null;
  let botCategory: BotCategory | null;
  let device: DeviceType;
  let source: string;

  if (hasStoredMeta) {
    isBot = Boolean(doc.isBot);
    botName = isBot ? doc.botName || "Bot" : null;
    botCategory = isBot ? inferBotCategory(botName, doc.userAgent, doc.ip) : null;
    device =
      doc.device && VALID_DEVICES.has(doc.device as DeviceType)
        ? (doc.device as DeviceType)
        : detectDevice(doc.userAgent, isBot);
    source = doc.source || resolveSource(doc.path, doc.referer, doc.userAgent);
  } else {
    // Historical rows created before the analytics schema migration: classify on-the-fly.
    const classified = classifyVisitor({
      path: doc.path,
      ip: doc.ip,
      userAgent: doc.userAgent,
      referer: doc.referer,
    });
    isBot = classified.isBot;
    botName = classified.botName;
    botCategory = classified.botCategory;
    device = classified.device;
    source = classified.source;
  }

  return {
    id: doc.id,
    at: doc.createdAt,
    dateWib: wibDateString(doc.createdAt),
    host,
    path: doc.path,
    visitedPaths: sanitizeVisitedPaths(doc.visitedPaths, doc.path, hits),
    hits,
    isBot,
    botName,
    botCategory,
    device,
    source,
    country: doc.country ?? "",
    ip: doc.ip ?? "",
    subnet: getIpSubnet(doc.ip),
    referer: doc.referer ?? "",
    userAgent: doc.userAgent ?? "",
  };
}

export function buildDaySummary(
  dateStr: string,
  dayRows: NormalizedVisitLog[],
  prevDateStr: string,
  prevRows: NormalizedVisitLog[],
): DaySummary {
  const humanRows = dayRows.filter((r) => !r.isBot);
  const botRows = dayRows.filter((r) => r.isBot);

  const uniqueKeys = new Set<string>();
  const devices: Record<"desktop" | "mobile" | "tablet" | "unknown", number> = {
    desktop: 0,
    mobile: 0,
    tablet: 0,
    unknown: 0,
  };
  const pathStats = new Map<string, { hits: number; sessions: number }>();
  const sourceStats = new Map<string, { sessions: number; hits: number }>();
  const countryStats = new Map<string, number>();

  let humanHits = 0;
  let humanSite = 0;
  let humanBlog = 0;

  for (const r of humanRows) {
    humanHits += r.hits;
    if (r.host === "blog") humanBlog++;
    else humanSite++;

    uniqueKeys.add(r.subnet || r.ip || r.userAgent || String(r.id));

    const devKey = r.device === "bot" ? "unknown" : r.device;
    devices[devKey]++;

    const seenInSession = new Set<string>();
    for (const [rawP, count] of Object.entries(r.visitedPaths)) {
      const cleaned = cleanPathForStats(rawP);
      const cur = pathStats.get(cleaned) ?? { hits: 0, sessions: 0 };
      cur.hits += count;
      if (!seenInSession.has(cleaned)) {
        cur.sessions += 1;
        seenInSession.add(cleaned);
      }
      pathStats.set(cleaned, cur);
    }

    const sCur = sourceStats.get(r.source) ?? { sessions: 0, hits: 0 };
    sCur.sessions += 1;
    sCur.hits += r.hits;
    sourceStats.set(r.source, sCur);

    if (r.country) {
      countryStats.set(r.country, (countryStats.get(r.country) ?? 0) + 1);
    }
  }

  const botCategories: Record<BotCategory, number> = {
    search: 0,
    ai: 0,
    social: 0,
    scanner: 0,
    other: 0,
  };
  const botByName = new Map<string, DayTopBot>();
  let botHits = 0;
  let botSite = 0;
  let botBlog = 0;

  for (const r of botRows) {
    botHits += r.hits;
    if (r.host === "blog") botBlog++;
    else botSite++;
    const cat: BotCategory = r.botCategory ?? "other";
    botCategories[cat]++;
    const name = r.botName || "Unknown Bot";
    const cur = botByName.get(name) ?? { name, category: cat, sessions: 0, hits: 0 };
    cur.sessions += 1;
    cur.hits += r.hits;
    botByName.set(name, cur);
  }

  const prevHumanRows = prevRows.filter((r) => !r.isBot);
  const prevBotRows = prevRows.filter((r) => r.isBot);
  const prevUniqueKeys = new Set<string>();
  let prevHumanHits = 0;
  for (const r of prevHumanRows) {
    prevHumanHits += r.hits;
    prevUniqueKeys.add(r.subnet || r.ip || r.userAgent || String(r.id));
  }

  const humanSessionDelta = humanRows.length - prevHumanRows.length;
  const humanSessionDeltaPct =
    prevHumanRows.length > 0
      ? Math.round((humanSessionDelta / prevHumanRows.length) * 100)
      : null;

  return {
    date: dateStr,
    totalSessions: dayRows.length,
    totalHits: humanHits + botHits,
    human: {
      sessions: humanRows.length,
      uniqueVisitors: uniqueKeys.size,
      hits: humanHits,
      site: humanSite,
      blog: humanBlog,
      devices,
      topPaths: [...pathStats.entries()]
        .map(([path, v]) => ({ path, hits: v.hits, sessions: v.sessions }))
        .sort((a, b) => b.hits - a.hits || b.sessions - a.sessions)
        .slice(0, 7),
      topSources: [...sourceStats.entries()]
        .map(([source, v]) => ({ source, sessions: v.sessions, hits: v.hits }))
        .sort((a, b) => b.sessions - a.sessions || b.hits - a.hits)
        .slice(0, 6),
      topCountries: [...countryStats.entries()]
        .map(([country, sessions]) => ({ country, sessions }))
        .sort((a, b) => b.sessions - a.sessions)
        .slice(0, 6),
    },
    bot: {
      sessions: botRows.length,
      hits: botHits,
      site: botSite,
      blog: botBlog,
      categories: botCategories,
      topBots: [...botByName.values()]
        .sort((a, b) => b.hits - a.hits || b.sessions - a.sessions)
        .slice(0, 6),
    },
    comparison: {
      prevDate: prevDateStr,
      prevHumanSessions: prevHumanRows.length,
      prevHumanUnique: prevUniqueKeys.size,
      prevHumanHits,
      prevBotSessions: prevBotRows.length,
      humanSessionDelta,
      humanSessionDeltaPct,
    },
  };
}

export function buildDailyTrend(
  untilDate: string,
  days: number,
  byDate: Map<string, NormalizedVisitLog[]>,
): DailyTrendEntry[] {
  const result: DailyTrendEntry[] = [];
  for (let i = 0; i < days; i++) {
    const d = shiftDateString(untilDate, -i);
    const rows = byDate.get(d) ?? [];
    let humanSessions = 0;
    let humanHits = 0;
    let botSessions = 0;
    let botHits = 0;
    let siteHuman = 0;
    let blogHuman = 0;
    const uniqueKeys = new Set<string>();
    const pathHits = new Map<string, number>();

    for (const r of rows) {
      if (r.isBot) {
        botSessions++;
        botHits += r.hits;
      } else {
        humanSessions++;
        humanHits += r.hits;
        if (r.host === "blog") blogHuman++;
        else siteHuman++;
        uniqueKeys.add(r.subnet || r.ip || r.userAgent || String(r.id));
        for (const [p, cnt] of Object.entries(r.visitedPaths)) {
          const cleaned = cleanPathForStats(p);
          pathHits.set(cleaned, (pathHits.get(cleaned) ?? 0) + cnt);
        }
      }
    }

    let topPath: string | null = null;
    let topCount = 0;
    for (const [p, cnt] of pathHits.entries()) {
      if (cnt > topCount) {
        topPath = p;
        topCount = cnt;
      }
    }

    result.push({
      date: d,
      humanSessions,
      humanUnique: uniqueKeys.size,
      humanHits,
      botSessions,
      botHits,
      siteHuman,
      blogHuman,
      topPath,
    });
  }
  return result;
}

export type VisitorAnalyticsParams = {
  date?: string | null;
  days?: number;
  until?: string | null;
  limit?: number;
  includeBots?: boolean;
};

export async function getVisitorAnalytics(
  payload: Payload,
  params: VisitorAnalyticsParams = {},
): Promise<VisitorAnalyticsResponse> {
  const todayDate = wibDateString();
  const selectedDate = isValidDateString(params.date) ? params.date : todayDate;
  const days = Math.max(1, Math.min(Number(params.days) || 7, 30));
  const untilDate = isValidDateString(params.until) ? params.until : todayDate;
  const limit = Math.max(1, Math.min(Number(params.limit) || 15, 50));
  const includeBots = params.includeBots ?? true;

  const prevDate = shiftDateString(selectedDate, -1);
  const trendStartDate = shiftDateString(untilDate, -(days - 1));
  const last7StartDate = shiftDateString(todayDate, -6);
  const last30StartDate = shiftDateString(todayDate, -29);

  // Determine the full date span we need so common requests (within last 30 days)
  // execute in a single indexed SQLite query.
  const minWindowDate = [prevDate, trendStartDate, last30StartDate].sort()[0];
  const maxWindowDate = [selectedDate, untilDate, todayDate].sort().at(-1)!;

  const minSpanDays =
    Math.round(
      (Date.parse(`${maxWindowDate}T00:00:00Z`) - Date.parse(`${minWindowDate}T00:00:00Z`)) /
        86_400_000,
    ) + 1;

  const selectFields = {
    path: true,
    host: true,
    country: true,
    ip: true,
    userAgent: true,
    referer: true,
    isBot: true,
    botName: true,
    device: true,
    source: true,
    hits: true,
    visitedPaths: true,
    createdAt: true,
  } as const;

  const earliestPromise = payload.find({
    collection: "visitor-logs",
    sort: "createdAt",
    limit: 1,
    select: { createdAt: true },
  });

  let windowRows: NormalizedVisitLog[];
  let last30Rows: NormalizedVisitLog[];

  if (minSpanDays <= 45) {
    // Common path: single query covering selectedDate, prevDate, trend, and 30d overview
    const { startIso } = wibDayBounds(minWindowDate);
    const { endIso } = wibDayBounds(maxWindowDate);
    const res = await payload.find({
      collection: "visitor-logs",
      where: {
        and: [
          { createdAt: { greater_than_equal: startIso } },
          { createdAt: { less_than: endIso } },
        ],
      },
      sort: "-createdAt",
      limit: 5000,
      pagination: false,
      select: selectFields,
    });
    const allNormalized = (res.docs as unknown as RawVisitorLogDoc[]).map(normalizeVisitorLog);
    windowRows = allNormalized;
    last30Rows = allNormalized.filter((r) => r.dateWib >= last30StartDate && r.dateWib <= todayDate);
  } else {
    // Viewing an older historical date (>45d back): split into 2 targeted range queries
    const reqMin = prevDate < trendStartDate ? prevDate : trendStartDate;
    const reqMax = selectedDate > untilDate ? selectedDate : untilDate;
    const [reqRes, ovRes] = await Promise.all([
      payload.find({
        collection: "visitor-logs",
        where: {
          and: [
            { createdAt: { greater_than_equal: wibDayBounds(reqMin).startIso } },
            { createdAt: { less_than: wibDayBounds(reqMax).endIso } },
          ],
        },
        sort: "-createdAt",
        limit: 5000,
        pagination: false,
        select: selectFields,
      }),
      payload.find({
        collection: "visitor-logs",
        where: {
          and: [
            { createdAt: { greater_than_equal: wibDayBounds(last30StartDate).startIso } },
            { createdAt: { less_than: wibDayBounds(todayDate).endIso } },
          ],
        },
        sort: "-createdAt",
        limit: 5000,
        pagination: false,
        select: selectFields,
      }),
    ]);
    windowRows = (reqRes.docs as unknown as RawVisitorLogDoc[]).map(normalizeVisitorLog);
    last30Rows = (ovRes.docs as unknown as RawVisitorLogDoc[]).map(normalizeVisitorLog);
  }

  const earliestRes = await earliestPromise;
  const earliestDoc = earliestRes.docs[0] as { createdAt?: string } | undefined;
  const earliestDate = earliestDoc?.createdAt ? wibDateString(earliestDoc.createdAt) : null;

  // Group windowRows by WIB date
  const byDate = new Map<string, NormalizedVisitLog[]>();
  for (const r of windowRows) {
    const arr = byDate.get(r.dateWib);
    if (arr) arr.push(r);
    else byDate.set(r.dateWib, [r]);
  }

  const selectedRows = byDate.get(selectedDate) ?? [];
  const prevRows = byDate.get(prevDate) ?? [];
  const summary = buildDaySummary(selectedDate, selectedRows, prevDate, prevRows);
  const daily = buildDailyTrend(untilDate, days, byDate);

  const filteredLogs = includeBots ? selectedRows : selectedRows.filter((r) => !r.isBot);
  const logs = filteredLogs.slice(0, limit).map((r) => ({
    id: r.id,
    at: r.at,
    host: r.host,
    path: r.path,
    visitedPaths: r.visitedPaths,
    hits: r.hits,
    isBot: r.isBot,
    botName: r.botName,
    botCategory: r.botCategory,
    device: r.device,
    source: r.source,
    country: r.country,
    ip: r.ip,
    referer: r.referer,
    userAgent: r.userAgent,
  }));

  // 7d & 30d overview (human vs bot separated)
  const calcOverview = (rows: NormalizedVisitLog[]) => {
    let humanSessions = 0;
    let humanHits = 0;
    let botSessions = 0;
    let botHits = 0;
    for (const r of rows) {
      if (r.isBot) {
        botSessions++;
        botHits += r.hits;
      } else {
        humanSessions++;
        humanHits += r.hits;
      }
    }
    return {
      humanSessions,
      humanHits,
      botSessions,
      botHits,
      totalSessions: rows.length,
    };
  };

  const last7Rows = last30Rows.filter((r) => r.dateWib >= last7StartDate);
  const ov7 = calcOverview(last7Rows);
  const ov30 = calcOverview(last30Rows);

  // Legacy topPaths (top 5 human paths over last 7 days)
  const topPath7 = new Map<string, number>();
  for (const r of last7Rows) {
    if (r.isBot) continue;
    for (const [p, cnt] of Object.entries(r.visitedPaths)) {
      const cleaned = cleanPathForStats(p);
      topPath7.set(cleaned, (topPath7.get(cleaned) ?? 0) + cnt);
    }
  }
  const legacyTopPaths = [...topPath7.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([path, count]) => ({ path, count }));

  const todayRows = last7Rows.filter((r) => r.dateWib === todayDate);
  const todayHumanSessions = todayRows.filter((r) => !r.isBot).length;

  return {
    timezone: WIB_TIMEZONE,
    todayDate,
    selectedDate,
    earliestDate,
    summary,
    logs,
    logsTotal: filteredLogs.length,
    daily,
    overview: {
      last7d: ov7,
      last30d: ov30,
    },
    // Backward-compatible legacy fields (now counting real human sessions!)
    today: todayHumanSessions,
    week: ov7.humanSessions,
    month: ov30.humanSessions,
    topPaths: legacyTopPaths,
    recent: logs.map((r) => ({
      path: r.path,
      host: r.host,
      country: r.country,
      ip: r.ip,
      referer: r.referer,
      userAgent: r.userAgent,
      at: r.at,
      isBot: r.isBot,
      botName: r.botName,
      botCategory: r.botCategory,
      device: r.device,
      source: r.source,
      hits: r.hits,
    })),
  };
}
