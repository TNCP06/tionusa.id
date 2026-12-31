/**
 * Shared visitor classification, bot categorization, source/device parsing,
 * and Asia/Jakarta (WIB, UTC+7) calendar-day utilities.
 *
 * Used consistently across:
 * - POST /api/visit (live tracking & DB writes)
 * - lib/notify.ts (real-time Telegram alerts)
 * - lib/visitor-analytics.ts (daily & multi-day summaries, including backfill
 *   classification for historical rows created before schema expansion)
 */

export type BotCategory = "search" | "ai" | "social" | "scanner" | "other";
export type DeviceType = "desktop" | "mobile" | "tablet" | "bot" | "unknown";

export type VisitorClassification = {
  isBot: boolean;
  botName: string | null;
  botCategory: BotCategory | null;
  device: DeviceType;
  source: string;
  subnet: string;
  sessionKey: string;
};

// Order matters: more specific bot signatures first so `botName` & `botCategory`
// report the exact crawler (e.g. GPTBot instead of generic "bot").
const BOT_RULES: Array<{ pattern: RegExp; category: BotCategory; label?: string }> = [
  // AI Crawlers & Agents
  { pattern: /oai-searchbot/i, category: "ai", label: "OAI-SearchBot" },
  { pattern: /chatgpt-user/i, category: "ai", label: "ChatGPT-User" },
  { pattern: /gptbot/i, category: "ai", label: "GPTBot" },
  { pattern: /chatgpt/i, category: "ai", label: "ChatGPT" },
  { pattern: /claudebot/i, category: "ai", label: "ClaudeBot" },
  { pattern: /claude-web/i, category: "ai", label: "Claude-Web" },
  { pattern: /claude-user/i, category: "ai", label: "Claude-User" },
  { pattern: /anthropic/i, category: "ai", label: "Anthropic" },
  { pattern: /perplexity/i, category: "ai", label: "PerplexityBot" },
  { pattern: /cohere/i, category: "ai", label: "Cohere" },
  { pattern: /bytespider/i, category: "ai", label: "Bytespider" },
  { pattern: /amazonbot/i, category: "ai", label: "Amazonbot" },
  { pattern: /google-extended/i, category: "ai", label: "Google-Extended" },
  { pattern: /applebot-extended/i, category: "ai", label: "Applebot-Extended" },
  { pattern: /meta-externalagent|meta-external/i, category: "ai", label: "Meta-External" },
  { pattern: /ccbot/i, category: "ai", label: "CCBot" },
  { pattern: /diffbot/i, category: "ai", label: "Diffbot" },

  // Search Engine Crawlers
  { pattern: /googleother/i, category: "search", label: "GoogleOther" },
  { pattern: /googlebot/i, category: "search", label: "Googlebot" },
  { pattern: /bingbot|bingpreview/i, category: "search", label: "Bingbot" },
  { pattern: /applebot/i, category: "search", label: "Applebot" },
  { pattern: /duckduckbot/i, category: "search", label: "DuckDuckBot" },
  { pattern: /yandexbot/i, category: "search", label: "YandexBot" },
  { pattern: /petalbot/i, category: "search", label: "PetalBot" },
  { pattern: /baiduspider/i, category: "search", label: "Baiduspider" },
  { pattern: /slurp/i, category: "search", label: "Yahoo Slurp" },

  // Social Link-Preview Bots (do NOT match human in-app browsers like Instagram/FBAN/WhatsApp WebView)
  { pattern: /facebookexternal/i, category: "social", label: "Facebook Preview" },
  { pattern: /twitterbot/i, category: "social", label: "Twitterbot" },
  { pattern: /linkedinbot/i, category: "social", label: "LinkedInBot" },
  { pattern: /telegrambot/i, category: "social", label: "TelegramBot" },
  { pattern: /discordbot/i, category: "social", label: "Discordbot" },
  { pattern: /slackbot/i, category: "social", label: "Slackbot" },
  { pattern: /pinterestbot/i, category: "social", label: "Pinterestbot" },
  { pattern: /embedly/i, category: "social", label: "Embedly" },

  // SEO Crawlers, Headless Browsers, HTTP Libraries & Scanners
  { pattern: /semrushbot/i, category: "scanner", label: "SemrushBot" },
  { pattern: /ahrefsbot/i, category: "scanner", label: "AhrefsBot" },
  { pattern: /dotbot/i, category: "scanner", label: "DotBot" },
  { pattern: /mj12bot/i, category: "scanner", label: "MJ12bot" },
  { pattern: /censys/i, category: "scanner", label: "Censys" },
  { pattern: /shodan/i, category: "scanner", label: "Shodan" },
  { pattern: /urlscan/i, category: "scanner", label: "urlscan" },
  { pattern: /zgrab|nikto|sqlmap|masscan|nuclei/i, category: "scanner" },
  { pattern: /lighthouse/i, category: "scanner", label: "Lighthouse" },
  { pattern: /headless|selenium|puppeteer|playwright/i, category: "scanner" },
  { pattern: /curl|wget|python|go-http|postman|insomnia|scrapy|node-fetch|axios|undici|okhttp/i, category: "scanner" },

  // Generic bot/crawler/monitor fallback
  { pattern: /uptime|statuscake|hetrix|monitor|probe|scan|crawl|spider|fetch|preview|bot/i, category: "other" },
];

// Known crawler & cloud datacenter IP prefixes (scanners spoofing real browser UAs).
const BOT_IP_PREFIXES: Array<{ prefix: string; label: string; category: BotCategory }> = [
  { prefix: "66.249.", label: "Google Crawler IP", category: "search" },
  { prefix: "2a03:288", label: "Meta Crawler IP", category: "social" },
  { prefix: "173.252.", label: "Meta Crawler IP", category: "social" },
  { prefix: "69.171.", label: "Meta Crawler IP", category: "social" },
  { prefix: "66.220.", label: "Meta Crawler IP", category: "social" },
  // Cloud & Datacenter hosting ranges (GCP, AWS, DO, OVH, Linode, Contabo, scan clusters)
  ...[
    "34.",
    "3.",
    "15.",
    "44.",
    "13.",
    "18.",
    "52.",
    "54.",
    "143.198.",
    "138.197.",
    "137.184.",
    "159.223.",
    "147.182.",
    "141.94.",
    "151.80.",
    "51.254.",
    "57.129.",
    "158.173.",
    "93.158.",
    "185.13.",
    "192.71.",
    "5.198.",
    "194.132.",
    "192.36.",
    "149.57.",
    "23.27.",
    "162.216.",
    "103.168.",
    "104.165.",
    "104.164.",
    "103.4.",
    "103.196.",
    "154.28.",
    "173.46.",
    "171.22.",
    "205.169.",
    "192.30.",
    "2001:bc8:",
    "2605:6400:",
    "2a09:2dc2:",
    "77.243.",
    "149.50.",
    "202.78.",
    "172.234.",
    "45.56.",
    "45.39.",
    "157.143.",
    "45.153.",
    "167.86.",
  ].map((prefix) => ({ prefix, label: "Datacenter IP", category: "scanner" as const })),
];

/**
 * Normalizes an IP address into its routing subnet (/24 for IPv4, /64 for IPv6)
 * to prevent duplicate visitor sessions from IP rotation or cluster pools.
 */
export function getIpSubnet(ip?: string | null): string {
  if (!ip) return "";
  const clean = ip.replace(/^::ffff:/i, "").trim();
  if (clean.includes(":")) {
    const parts = clean.split(":").filter(Boolean);
    return parts.slice(0, 4).join(":") + "::/64";
  }
  const parts = clean.split(".");
  if (parts.length === 4) {
    return parts.slice(0, 3).join(".") + ".0/24";
  }
  return clean;
}

export function detectBot(
  ua?: string | null,
  ip?: string | null,
  acceptLanguage?: string | null,
): { isBot: boolean; botName: string | null; botCategory: BotCategory | null } {
  const cleanUa = (ua ?? "").trim();

  if (!cleanUa) {
    return { isBot: true, botName: "Unknown UA", botCategory: "other" };
  }

  // Standalone WhatsApp link preview client (unlike human WhatsApp in-app WebView which has Mozilla/5.0)
  if (/^WhatsApp\//i.test(cleanUa) && !/Mozilla\/5\.0/i.test(cleanUa)) {
    return { isBot: true, botName: "WhatsApp Preview", botCategory: "social" };
  }

  for (const rule of BOT_RULES) {
    const match = cleanUa.match(rule.pattern);
    if (match) {
      return {
        isBot: true,
        botName: rule.label ?? match[0],
        botCategory: rule.category,
      };
    }
  }

  // Real WebKit/Blink browsers always include "(KHTML, like Gecko)".
  if (cleanUa.includes("AppleWebKit") && !cleanUa.includes("KHTML, like Gecko")) {
    return { isBot: true, botName: "Fake Browser UA", botCategory: "scanner" };
  }

  // On live requests, real browsers always send Accept-Language.
  if (acceptLanguage !== undefined && !acceptLanguage) {
    return { isBot: true, botName: "No Accept-Language", botCategory: "scanner" };
  }

  if (ip) {
    const cleanIp = ip.replace(/^::ffff:/i, "").trim();
    const hit = BOT_IP_PREFIXES.find((entry) => cleanIp.startsWith(entry.prefix));
    if (hit) {
      return { isBot: true, botName: hit.label, botCategory: hit.category };
    }
  }

  return { isBot: false, botName: null, botCategory: null };
}

export function inferBotCategory(
  botName?: string | null,
  ua?: string | null,
  ip?: string | null,
): BotCategory {
  if (botName) {
    const lower = botName.toLowerCase();
    if (lower.includes("google crawler") || lower.includes("googlebot") || lower.includes("bing") || lower.includes("applebot") || lower.includes("duckduck") || lower.includes("yandex") || lower.includes("petal") || lower.includes("baidu") || lower.includes("slurp")) {
      return "search";
    }
    if (lower.includes("gpt") || lower.includes("chatgpt") || lower.includes("oai-") || lower.includes("claude") || lower.includes("anthropic") || lower.includes("perplexity") || lower.includes("bytespider") || lower.includes("amazonbot") || lower.includes("cohere") || lower.includes("meta-external") || lower.includes("extended") || lower.includes("ccbot") || lower.includes("diffbot")) {
      return "ai";
    }
    if (lower.includes("facebook") || lower.includes("meta crawler") || lower.includes("twitter") || lower.includes("linkedin") || lower.includes("telegram") || lower.includes("discord") || lower.includes("slack") || lower.includes("whatsapp") || lower.includes("pinterest") || lower.includes("embedly")) {
      return "social";
    }
    if (lower.includes("datacenter") || lower.includes("fake") || lower.includes("accept-language") || lower.includes("semrush") || lower.includes("ahrefs") || lower.includes("dotbot") || lower.includes("censys") || lower.includes("shodan") || lower.includes("urlscan") || lower.includes("curl") || lower.includes("wget") || lower.includes("python") || lower.includes("headless") || lower.includes("lighthouse") || lower.includes("puppeteer") || lower.includes("playwright") || lower.includes("selenium")) {
      return "scanner";
    }
  }
  const detected = detectBot(ua, ip);
  return detected.botCategory ?? "other";
}

export function detectDevice(ua?: string | null, isBot?: boolean): DeviceType {
  if (isBot) return "bot";
  if (!ua) return "unknown";
  if (/iPad|Tablet|PlayBook|Silk|(?!.*Mobile).*Android/i.test(ua)) return "tablet";
  if (/Mobile|iPhone|iPod|Android|Windows Phone|BlackBerry|Opera Mini|IEMobile/i.test(ua)) {
    return "mobile";
  }
  if (/Windows NT|Macintosh|Mac OS X|Linux|CrOS|X11/i.test(ua)) return "desktop";
  return "unknown";
}

/**
 * Resolves visitor traffic source with 3 fallback layers:
 * 1. Query param (?ref=, ?utm_source=, ?source=, ?src=, ?from=)
 * 2. HTTP Referer header domain matching (skips self-referrals)
 * 3. In-app browser User-Agent heuristics
 */
export function resolveSource(
  path: string,
  referer?: string | null,
  ua?: string | null,
): string {
  try {
    const url = new URL(path, "https://tionusa.id");
    const ref =
      url.searchParams.get("ref") ||
      url.searchParams.get("utm_source") ||
      url.searchParams.get("source") ||
      url.searchParams.get("src") ||
      url.searchParams.get("from");
    if (ref) return `Ref: ${ref.trim().slice(0, 40)}`;
  } catch {
    // Ignore malformed paths
  }

  if (referer) {
    const r = referer.toLowerCase();
    if (r.includes("instagram.com")) return "Instagram";
    if (r.includes("linkedin.com") || r.includes("lnkd.in")) return "LinkedIn";
    if (r.includes("t.co") || r.includes("twitter.com") || r.includes("x.com")) return "X / Twitter";
    if (r.includes("github.com")) return "GitHub";
    if (r.includes("facebook.com") || r.includes("fb.me")) return "Facebook";
    if (r.includes("tiktok.com")) return "TikTok";
    if (r.includes("threads.net") || r.includes("threads.com")) return "Threads";
    if (r.includes("google.")) return "Google Search";
    if (r.includes("bing.com")) return "Bing Search";
    if (r.includes("duckduckgo.com")) return "DuckDuckGo";
    if (r.includes("yahoo.")) return "Yahoo Search";
    if (r.includes("youtube.com") || r.includes("youtu.be")) return "YouTube";
    if (r.includes("reddit.com")) return "Reddit";
    if (r.includes("whatsapp")) return "WhatsApp";
    if (r.includes("telegram") || r.includes("t.me")) return "Telegram";

    try {
      const refHost = new URL(referer).hostname.replace(/^www\./i, "").toLowerCase();
      if (
        refHost &&
        !refHost.endsWith("tionusa.id") &&
        !refHost.endsWith("tncp.web.id") &&
        refHost !== "localhost" &&
        refHost !== "127.0.0.1"
      ) {
        return refHost;
      }
    } catch {
      // Ignore non-URL referer
    }
  }

  if (ua) {
    if (/Instagram/i.test(ua)) return "Instagram App";
    if (/LinkedInApp/i.test(ua)) return "LinkedIn App";
    if (/FBAN|FBAV/i.test(ua)) return "Facebook App";
    if (/Twitter|TwitterAndroid|TwitterforiPhone/i.test(ua)) return "X / Twitter App";
    if (/musical_ly|ByteLocale|TikTok/i.test(ua)) return "TikTok App";
    if (/WhatsApp/i.test(ua)) return "WhatsApp App";
    if (/Telegram/i.test(ua)) return "Telegram App";
  }

  return "Direct";
}

export function formatSourceWithEmoji(source: string): string {
  if (source.startsWith("Ref: ")) return `🔗 ${source}`;
  switch (source) {
    case "Instagram":
    case "Instagram App":
      return `📱 ${source}`;
    case "LinkedIn":
    case "LinkedIn App":
      return `💼 ${source}`;
    case "X / Twitter":
    case "X / Twitter App":
      return `🐦 ${source}`;
    case "GitHub":
      return `🐙 ${source}`;
    case "Facebook":
    case "Facebook App":
      return `👤 ${source}`;
    case "TikTok":
    case "TikTok App":
      return `🎵 ${source}`;
    case "Threads":
      return `🧵 ${source}`;
    case "Google Search":
    case "Bing Search":
    case "DuckDuckGo":
    case "Yahoo Search":
      return `🔍 ${source}`;
    case "YouTube":
      return `▶️ ${source}`;
    case "WhatsApp":
    case "WhatsApp App":
      return `💬 ${source}`;
    case "Telegram":
    case "Telegram App":
      return `✈️ ${source}`;
    case "Direct":
      return "🌐 Direct";
    default:
      return `🔗 ${source}`;
  }
}

export function formatBotCategoryLabel(category: BotCategory | null): string {
  switch (category) {
    case "search":
      return "Search";
    case "ai":
      return "AI";
    case "social":
      return "Preview";
    case "scanner":
      return "Scanner/DC";
    default:
      return "Lainnya";
  }
}

export function classifyVisitor(input: {
  path: string;
  ip?: string | null;
  userAgent?: string | null;
  referer?: string | null;
  acceptLanguage?: string | null;
}): VisitorClassification {
  const { isBot, botName, botCategory } = detectBot(
    input.userAgent,
    input.ip,
    input.acceptLanguage,
  );
  const subnet = getIpSubnet(input.ip);
  const device = detectDevice(input.userAgent, isBot);
  const source = resolveSource(input.path, input.referer, input.userAgent);
  const sessionKey = isBot
    ? botName && botName !== "Datacenter IP" && botName !== "Unknown UA"
      ? `bot:${botName.toLowerCase()}`
      : `bot:${(botName ?? "unknown").toLowerCase()}:${subnet || "pool"}`
    : subnet || input.userAgent || "unknown";

  return {
    isBot,
    botName,
    botCategory,
    device,
    source,
    subnet,
    sessionKey,
  };
}

// ---------- Asia/Jakarta (WIB, UTC+7, no DST) calendar helpers ----------

export const WIB_TIMEZONE = "Asia/Jakarta";
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDateString(value: string | null | undefined): value is string {
  if (!value || !DATE_RE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function wibDateString(date: Date | string | number = Date.now()): string {
  const ms = typeof date === "number" ? date : new Date(date).getTime();
  const shifted = new Date(ms + WIB_OFFSET_MS);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function shiftDateString(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d) + deltaDays * DAY_MS);
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function wibDayBounds(dateStr: string): { startIso: string; endIso: string } {
  const [y, m, d] = dateStr.split("-").map(Number);
  const startUtcMs = Date.UTC(y, m - 1, d) - WIB_OFFSET_MS;
  return {
    startIso: new Date(startUtcMs).toISOString(),
    endIso: new Date(startUtcMs + DAY_MS).toISOString(),
  };
}
