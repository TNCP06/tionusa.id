/**
 * Self-check for visitor classification, WIB calendar boundaries, historical
 * backfill normalization, and daily/multi-day analytics aggregation.
 * Run: pnpm --filter web check-visitors
 */
import assert from "node:assert/strict";
import {
  classifyVisitor,
  wibDateString,
  wibDayBounds,
  shiftDateString,
  isValidDateString,
} from "../src/lib/visitor";
import {
  buildDaySummary,
  buildDailyTrend,
  cleanPathForStats,
  normalizeVisitorLog,
  type RawVisitorLogDoc,
} from "../src/lib/visitor-analytics";

// 1. Human mobile browser (in-app Instagram must stay human, NOT bot)
const igHuman = classifyVisitor({
  path: "/?ref=ig_bio",
  ip: "36.82.10.45",
  userAgent:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 310.0",
  acceptLanguage: "id-ID,id;q=0.9",
});
assert.equal(igHuman.isBot, false);
assert.equal(igHuman.device, "mobile");
assert.equal(igHuman.source, "Ref: ig_bio");
assert.equal(igHuman.subnet, "36.82.10.0/24");

// 2. Human desktop browser from Google Search
const desktopHuman = classifyVisitor({
  path: "/portfolio",
  ip: "180.244.12.9",
  userAgent:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
  referer: "https://www.google.com/",
  acceptLanguage: "en-US,en;q=0.9",
});
assert.equal(desktopHuman.isBot, false);
assert.equal(desktopHuman.device, "desktop");
assert.equal(desktopHuman.source, "Google Search");

// 3. AI Crawler classification
const gpt = classifyVisitor({
  path: "/artikel-ai",
  ip: "20.171.207.1",
  userAgent: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2",
  acceptLanguage: "en-US",
});
assert.equal(gpt.isBot, true);
assert.equal(gpt.botName, "GPTBot");
assert.equal(gpt.botCategory, "ai");
assert.equal(gpt.device, "bot");

// 4. Search bot & Social preview bot & Datacenter scanner & Fake browser
const googlebot = classifyVisitor({
  path: "/",
  ip: "66.249.66.1",
  userAgent: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  acceptLanguage: "en-US",
});
assert.equal(googlebot.isBot, true);
assert.equal(googlebot.botCategory, "search");

const fbPreview = classifyVisitor({
  path: "/",
  ip: "173.252.87.1",
  userAgent: "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
});
assert.equal(fbPreview.isBot, true);
assert.equal(fbPreview.botCategory, "social");

const fakeBrowser = classifyVisitor({
  path: "/",
  ip: "114.10.20.30",
  userAgent: "Mozilla/5.0 AppleWebKit/537.36 Chrome/120.0.0.0",
  acceptLanguage: "en-US",
});
assert.equal(fakeBrowser.isBot, true);
assert.equal(fakeBrowser.botName, "Fake Browser UA");
assert.equal(fakeBrowser.botCategory, "scanner");

const noLang = classifyVisitor({
  path: "/",
  ip: "114.10.20.30",
  userAgent:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0",
  acceptLanguage: "",
});
assert.equal(noLang.isBot, true);
assert.equal(noLang.botName, "No Accept-Language");

// 5. WIB calendar math (2026-12-30 17:30 UTC == 2026-12-31 00:30 WIB!)
assert.equal(wibDateString("2026-12-30T17:30:00.000Z"), "2026-12-31");
assert.equal(wibDateString("2026-12-30T16:59:59.000Z"), "2026-12-30");
const bounds = wibDayBounds("2026-12-31");
assert.equal(bounds.startIso, "2026-12-30T17:00:00.000Z");
assert.equal(bounds.endIso, "2026-12-31T17:00:00.000Z");
assert.equal(shiftDateString("2026-12-31", 1), "2027-01-01");
assert.equal(isValidDateString("2026-02-29"), false);
assert.equal(isValidDateString("2026-12-31"), true);

// 6. Path cleaning strips tracking params only
assert.equal(cleanPathForStats("/?ref=linkedin&utm_source=x"), "/");
assert.equal(cleanPathForStats("/portfolio?category=web&ref=cv"), "/portfolio?category=web");

// 7. Historical pre-migration row auto-classifies accurately on-the-fly
const legacyBotRow: RawVisitorLogDoc = {
  id: 1,
  path: "/",
  host: "site",
  country: "US",
  ip: "54.10.20.30",
  userAgent: "Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0",
  referer: "",
  isBot: false, // default from ALTER TABLE on legacy row
  device: null, // proves pre-migration row
  source: null,
  hits: 1,
  createdAt: "2026-12-31T02:00:00.000Z", // 09:00 WIB
};
const normLegacy = normalizeVisitorLog(legacyBotRow);
assert.equal(normLegacy.isBot, true);
assert.equal(normLegacy.botName, "Datacenter IP");
assert.equal(normLegacy.botCategory, "scanner");

// 8. Daily summary + comparison + multi-day trend
const humanRow1 = normalizeVisitorLog({
  id: 2,
  path: "/?ref=linkedin",
  host: "site",
  country: "ID",
  ip: "36.1.2.10",
  userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile",
  isBot: false,
  device: "mobile",
  source: "Ref: linkedin",
  hits: 3,
  visitedPaths: { "/?ref=linkedin": 1, "/portfolio": 2 },
  createdAt: "2026-12-31T03:00:00.000Z",
});
const humanRow2SamePerson = normalizeVisitorLog({
  id: 3,
  path: "/artikel-1",
  host: "blog",
  country: "ID",
  ip: "36.1.2.11", // same /24 subnet -> counts as 1 unique visitor across 2 sessions
  userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile",
  isBot: false,
  device: "mobile",
  source: "Google Search",
  hits: 1,
  visitedPaths: { "/artikel-1": 1 },
  createdAt: "2026-12-31T08:00:00.000Z",
});
const prevHumanRow = normalizeVisitorLog({
  id: 4,
  path: "/",
  host: "site",
  country: "ID",
  ip: "180.1.2.3",
  isBot: false,
  device: "desktop",
  source: "Direct",
  hits: 1,
  createdAt: "2026-12-30T05:00:00.000Z",
});

const summary = buildDaySummary(
  "2026-12-31",
  [normLegacy, humanRow1, humanRow2SamePerson],
  "2026-12-30",
  [prevHumanRow],
);
assert.equal(summary.human.sessions, 2);
assert.equal(summary.human.uniqueVisitors, 1);
assert.equal(summary.human.hits, 4);
assert.equal(summary.human.site, 1);
assert.equal(summary.human.blog, 1);
assert.equal(summary.human.topPaths[0].path, "/portfolio");
assert.equal(summary.human.topPaths[0].hits, 2);
assert.equal(summary.bot.sessions, 1);
assert.equal(summary.bot.categories.scanner, 1);
assert.equal(summary.comparison.humanSessionDelta, 1);
assert.equal(summary.comparison.humanSessionDeltaPct, 100);

const trend = buildDailyTrend(
  "2026-12-31",
  2,
  new Map([
    ["2026-12-31", [normLegacy, humanRow1, humanRow2SamePerson]],
    ["2026-12-30", [prevHumanRow]],
  ]),
);
assert.equal(trend.length, 2);
assert.equal(trend[0].date, "2026-12-31");
assert.equal(trend[0].humanSessions, 2);
assert.equal(trend[0].botSessions, 1);
assert.equal(trend[0].topPath, "/portfolio");
assert.equal(trend[1].date, "2026-12-30");
assert.equal(trend[1].humanSessions, 1);

console.log("check-visitors: all assertions passed");
