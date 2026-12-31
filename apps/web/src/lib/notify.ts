import type { Payload } from "payload";
import {
  type BotCategory,
  type DeviceType,
  formatBotCategoryLabel,
  formatSourceWithEmoji,
  getIpSubnet,
  resolveSource,
} from "./visitor";

export { getIpSubnet };

type NewMessage = { name: string; email: string; message: string };

const TG_API = process.env.TG_API || "https://api.telegram.org";

/**
 * Deliver a new contact message to the owner over BOTH channels (email +
 * Telegram). Not a user choice — whichever channels are configured all fire.
 *
 * Fire-and-forget: the message is already persisted, so delivery must never
 * block the request or fail the create. Each channel is independent; one being
 * down does not stop the other.
 *
 * ponytail: no queue/retry. A dropped notification still lives in /admin —
 * add a retry queue only if drops become a real problem.
 */
export function notifyNewMessage(payload: Payload, msg: NewMessage): void {
  void sendTelegram(payload, msg);
  void sendEmail(payload, msg);
}

type Visit = {
  path: string;
  host?: string | null;
  country?: string | null;
  ip?: string | null;
  referer?: string | null;
  userAgent?: string | null;
};

export type TrackedVisit = Visit & {
  key: string;
  isBot?: boolean;
  botName?: string | null;
  botCategory?: BotCategory | null;
  device?: DeviceType;
  source?: string;
};

type VisitorSession = {
  messageIdPromise?: Promise<number | undefined>;
  messageId?: number;
  docIdPromise?: Promise<number | string | undefined>;
  docId?: number | string;
  firstVisit: number;
  lastVisit: number;
  count: number;
  visitedPaths: Record<string, number>;
  baseText: string;
  lastPath: string;
  lastEditTime: number;
  timer?: NodeJS.Timeout;
};

const visitorSessions = new Map<string, VisitorSession>();
const WINDOW_MS = 60 * 60 * 1000; // 1 hour sliding window
const MIN_EDIT_INTERVAL_MS = 3000; // Throttle: max 1 Telegram edit + DB sync every 3s per visitor
const MAX_TRACKED_PATHS = 30;

function formatDeviceBadge(device?: DeviceType): string {
  switch (device) {
    case "mobile":
      return "📱 Mobile";
    case "tablet":
      return "📱 Tablet";
    case "desktop":
      return "💻 Desktop";
    default:
      return "";
  }
}

function formatEditedText(session: VisitorSession): string {
  const uniqueCount = Object.keys(session.visitedPaths).length;
  const pagesNote = uniqueCount > 1 ? ` · ${uniqueCount} halaman` : "";
  return `${session.baseText}\n\n🔄 Kunjungan: ${session.count}x${pagesNote} (terakhir: ${session.lastPath})`;
}

async function syncSessionUpdate(payload: Payload, session: VisitorSession): Promise<void> {
  session.lastEditTime = Date.now();

  const tgTask = (async () => {
    const messageId = session.messageId ?? (await session.messageIdPromise);
    if (!messageId) return;
    await editTelegram(payload, messageId, formatEditedText(session));
  })();

  const dbTask = (async () => {
    const docId = session.docId ?? (await session.docIdPromise);
    if (docId === undefined || docId === null) return;
    try {
      await payload.update({
        collection: "visitor-logs",
        id: docId,
        data: {
          hits: session.count,
          visitedPaths: session.visitedPaths,
        },
      });
    } catch (err) {
      payload.logger.error(`VisitorLogs hits sync error: ${err}`);
    }
  })();

  await Promise.all([tgTask, dbTask]);
}

function scheduleSync(payload: Payload, session: VisitorSession): void {
  if (session.timer) return;

  const now = Date.now();
  const elapsed = now - session.lastEditTime;

  if (elapsed >= MIN_EDIT_INTERVAL_MS) {
    void syncSessionUpdate(payload, session);
  } else {
    session.timer = setTimeout(() => {
      session.timer = undefined;
      void syncSessionUpdate(payload, session);
    }, MIN_EDIT_INTERVAL_MS - elapsed);
  }
}

/**
 * Tracks a visitor/bot pageview. On the 1st visit within WINDOW_MS, sends a new Telegram
 * message and allows the caller to attach the created DB doc id via `attachDocId`.
 * On subsequent visits, throttles and updates both the initial Telegram message and the
 * `visitor-logs` row's `hits` + `visitedPaths`.
 */
export function trackVisitorVisit(
  payload: Payload,
  v: TrackedVisit,
): {
  isFirst: boolean;
  count: number;
  attachDocId: (docIdPromise: Promise<number | string | undefined>) => void;
} {
  const now = Date.now();

  // Periodic memory eviction
  if (visitorSessions.size > 5000) {
    for (const [key, s] of visitorSessions) {
      if (now - s.lastVisit > WINDOW_MS) {
        if (s.timer) clearTimeout(s.timer);
        visitorSessions.delete(key);
      }
    }
  }

  let session = visitorSessions.get(v.key);
  if (session && now - session.firstVisit < WINDOW_MS) {
    session.count++;
    session.lastVisit = now;
    session.lastPath = v.path;
    if (
      Object.prototype.hasOwnProperty.call(session.visitedPaths, v.path) ||
      Object.keys(session.visitedPaths).length < MAX_TRACKED_PATHS
    ) {
      session.visitedPaths[v.path] = (session.visitedPaths[v.path] ?? 0) + 1;
    }
    scheduleSync(payload, session);
    return {
      isFirst: false,
      count: session.count,
      attachDocId: () => {},
    };
  }

  if (session?.timer) {
    clearTimeout(session.timer);
  }

  const site = v.host === "blog" ? "blog.tionusa.id" : "tionusa.id";
  const resolvedSource = v.source || resolveSource(v.path, v.referer, v.userAgent);
  const sourceLine =
    resolvedSource && resolvedSource !== "Direct" ? formatSourceWithEmoji(resolvedSource) : null;
  const deviceBadge = !v.isBot ? formatDeviceBadge(v.device) : "";
  const metaParts = [v.country, deviceBadge].filter(Boolean).join(" · ");

  const botCatTag = v.botCategory ? ` [${formatBotCategoryLabel(v.botCategory)}]` : "";
  const title = v.isBot
    ? `🤖 Bot${botCatTag}${v.botName ? ` (${v.botName})` : ""} — ${site}${v.country ? ` (${v.country})` : ""}`
    : `👀 Pengunjung — ${site}${metaParts ? ` (${metaParts})` : ""}`;

  const baseText =
    `${title}\n` +
    `Halaman: ${v.path}\n` +
    (sourceLine ? `Sumber: ${sourceLine}\n` : "") +
    (v.ip ? `IP: ${v.ip}\n` : "") +
    (v.referer ? `Dari: ${v.referer}\n` : "") +
    (v.userAgent ? `UA: ${v.userAgent.slice(0, 120)}` : "");

  const newSession: VisitorSession = {
    firstVisit: now,
    lastVisit: now,
    count: 1,
    visitedPaths: { [v.path]: 1 },
    baseText,
    lastPath: v.path,
    lastEditTime: now,
  };

  newSession.messageIdPromise = postTelegram(payload, baseText).then((id) => {
    newSession.messageId = id;
    return id;
  });

  visitorSessions.set(v.key, newSession);
  return {
    isFirst: true,
    count: 1,
    attachDocId: (docIdPromise) => {
      newSession.docIdPromise = docIdPromise.then((id) => {
        newSession.docId = id;
        return id;
      });
    },
  };
}

/**
 * Backwards-compatible helper for single visitor notification ping.
 */
export function notifyVisitor(payload: Payload, v: Visit): void {
  const subnet = getIpSubnet(v.ip);
  trackVisitorVisit(payload, {
    ...v,
    key: subnet || v.ip || v.userAgent || "unknown",
  });
}

async function sendTelegram(payload: Payload, msg: NewMessage): Promise<void> {
  const text =
    `📬 New contact message\n\n` +
    `Name: ${msg.name}\n` +
    `Email: ${msg.email}\n\n` +
    msg.message;
  await postTelegram(payload, text);
}

async function postTelegram(payload: Payload, text: string): Promise<number | undefined> {
  const token = process.env.TG_BOT_TOKEN;
  const chatId = process.env.CONTACT_TG_CHAT_ID;
  if (!token || !chatId) return undefined;

  try {
    const res = await fetch(`${TG_API}/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
    });
    if (!res.ok) {
      payload.logger.error(`Telegram notify failed: ${res.status} ${await res.text()}`);
      return undefined;
    }
    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      result?: { message_id?: number };
    } | null;
    return data?.result?.message_id;
  } catch (err) {
    payload.logger.error(`Telegram notify error: ${err}`);
    return undefined;
  }
}

async function editTelegram(payload: Payload, messageId: number, text: string): Promise<void> {
  const token = process.env.TG_BOT_TOKEN;
  const chatId = process.env.CONTACT_TG_CHAT_ID;
  if (!token || !chatId) return;

  try {
    const res = await fetch(`${TG_API}/bot${token}/editMessageText`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        message_id: messageId,
        text,
        disable_web_page_preview: true,
      }),
    });
    if (!res.ok) {
      const err = await res.text();
      if (!err.includes("message is not modified")) {
        payload.logger.error(`Telegram editMessageText failed: ${res.status} ${err}`);
      }
    }
  } catch (err) {
    payload.logger.error(`Telegram editMessageText error: ${err}`);
  }
}

async function sendEmail(payload: Payload, msg: NewMessage): Promise<void> {
  const to = process.env.CONTACT_EMAIL_TO || process.env.SMTP_FROM || process.env.SMTP_USER;
  if (!process.env.SMTP_HOST || !to) return;

  try {
    await payload.sendEmail({
      to,
      replyTo: msg.email,
      subject: `New contact message from ${msg.name}`,
      text: `Name: ${msg.name}\nEmail: ${msg.email}\n\n${msg.message}`,
    });
  } catch (err) {
    payload.logger.error(`Email notify error: ${err}`);
  }
}
