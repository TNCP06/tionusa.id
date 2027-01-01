import config from "@payload-config";
import {
  convertLexicalToMarkdown,
  convertMarkdownToLexical,
  editorConfigFactory,
} from "@payloadcms/richtext-lexical";

const GROUNDING_HOST = "vertexaisearch.cloud.google.com";
const GROUNDING_MD_RE =
  /https?:\/\/vertexaisearch\.cloud\.google\.com\/grounding-api-redirect\/[^\s)\]>,"']+/g;
const REDIRECT_TIMEOUT_MS = 6000;
const MAX_REDIRECT_HOPS = 5;
const REDIRECT_UA =
  "Mozilla/5.0 (compatible; KANALSourceResolver/1.0; +https://blog.tionusa.id)";

export function isGroundingRedirectUrl(url: string): boolean {
  if (!url || !url.includes(GROUNDING_HOST)) return false;
  try {
    return new URL(url).hostname === GROUNDING_HOST;
  } catch {
    return false;
  }
}

export function publisherLabelFromUrl(url: string, existingLabel?: string | null): string {
  const cleanExisting = (existingLabel ?? "").trim();
  if (cleanExisting && !cleanExisting.toLowerCase().includes(GROUNDING_HOST)) {
    return cleanExisting.replace(/^www\./i, "");
  }
  try {
    const host = new URL(url).hostname.replace(/^www\./i, "");
    if (host && !host.toLowerCase().includes(GROUNDING_HOST)) return host;
  } catch {
    /* ignore invalid URL */
  }
  return cleanExisting || "Sumber Referensi";
}

/**
 * Follow vertexaisearch.cloud.google.com redirects hop-by-hop using manual redirect
 * inspection so we capture the canonical target URL from Google's 302 Location
 * header even when the destination publisher blocks automated bot requests.
 */
export async function resolveGroundingUrl(
  url: string,
  cache: Map<string, string> = new Map(),
): Promise<string> {
  if (!isGroundingRedirectUrl(url)) return url;
  const cached = cache.get(url);
  if (cached) return cached;

  let current = url;
  let best = url;

  for (let hop = 0; hop < MAX_REDIRECT_HOPS; hop++) {
    let loc: string | null = null;
    let status = 0;

    for (const method of ["HEAD", "GET"] as const) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), REDIRECT_TIMEOUT_MS);
      try {
        const res = await fetch(current, {
          method,
          redirect: "manual",
          headers: { "User-Agent": REDIRECT_UA },
          signal: ctrl.signal,
        });
        status = res.status;
        loc = res.headers.get("location");
        try {
          await res.body?.cancel();
        } catch {
          /* ignore stream cancel */
        }
        if (loc || (status >= 200 && status < 400)) break;
      } catch {
        /* try fallback method or stop */
      } finally {
        clearTimeout(timer);
      }
    }

    if (loc && [301, 302, 303, 307, 308].includes(status)) {
      try {
        const nextUrl = new URL(loc.trim(), current).toString();
        const parsed = new URL(nextUrl);
        if (parsed.protocol === "http:" || parsed.protocol === "https:") {
          current = nextUrl;
          if (!isGroundingRedirectUrl(current)) {
            best = current;
          }
          continue;
        }
      } catch {
        break;
      }
    }
    break;
  }

  cache.set(url, best);
  return best;
}

export async function resolveMarkdownGroundingUrls(
  markdown: string,
  cache: Map<string, string> = new Map(),
): Promise<string> {
  if (!markdown || !markdown.includes(GROUNDING_HOST)) return markdown;
  const matches = Array.from(new Set(markdown.match(GROUNDING_MD_RE) ?? []));
  if (matches.length === 0) return markdown;

  let updated = markdown;
  for (const rawUrl of matches) {
    const resolved = await resolveGroundingUrl(rawUrl, cache);
    if (resolved !== rawUrl) {
      updated = updated.split(rawUrl).join(resolved);
    }
  }
  return updated;
}

export async function resolveArticleSources(
  sources: unknown,
  cache: Map<string, string> = new Map(),
): Promise<{ url: string; label: string }[]> {
  if (!Array.isArray(sources)) return [];
  const result: { url: string; label: string }[] = [];
  const seen = new Set<string>();

  for (const item of sources) {
    let rawUrl = "";
    let rawLabel = "";
    if (typeof item === "string") {
      rawUrl = item.trim();
    } else if (item && typeof item === "object") {
      const obj = item as Record<string, unknown>;
      rawUrl = typeof obj.url === "string" ? obj.url.trim() : "";
      rawLabel = typeof obj.label === "string" ? obj.label.trim() : "";
    }
    if (!rawUrl) continue;

    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      continue;
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") continue;

    const wasGrounding = isGroundingRedirectUrl(rawUrl);
    const finalUrl = wasGrounding ? await resolveGroundingUrl(rawUrl, cache) : rawUrl;
    if (seen.has(finalUrl)) continue;
    seen.add(finalUrl);

    const finalLabel = publisherLabelFromUrl(finalUrl, wasGrounding ? "" : rawLabel);
    result.push({ url: finalUrl, label: finalLabel });
  }
  return result;
}

/**
 * Recursively walk a Lexical editor state JSON and replace any grounding redirect URLs
 * inside `link` / `autolink` node fields (or raw inline URL text).
 */
export async function resolveLexicalGroundingUrls(
  lexicalData: unknown,
  cache: Map<string, string> = new Map(),
): Promise<{ data: unknown; replacements: { from: string; to: string }[] }> {
  if (!lexicalData || typeof lexicalData !== "object") {
    return { data: lexicalData, replacements: [] };
  }
  const clone = JSON.parse(JSON.stringify(lexicalData));
  const replacements: { from: string; to: string }[] = [];

  async function walk(node: unknown): Promise<void> {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      for (const child of node) await walk(child);
      return;
    }
    const rec = node as Record<string, unknown>;
    if (rec.fields && typeof rec.fields === "object") {
      const fields = rec.fields as Record<string, unknown>;
      if (typeof fields.url === "string" && isGroundingRedirectUrl(fields.url)) {
        const from = fields.url;
        const to = await resolveGroundingUrl(from, cache);
        if (to !== from) {
          fields.url = to;
          replacements.push({ from, to });
        }
      }
    }
    if (typeof rec.url === "string" && isGroundingRedirectUrl(rec.url)) {
      const from = rec.url;
      const to = await resolveGroundingUrl(from, cache);
      if (to !== from) {
        rec.url = to;
        replacements.push({ from, to });
      }
    }
    if (typeof rec.text === "string" && rec.text.includes(GROUNDING_HOST)) {
      const nextText = await resolveMarkdownGroundingUrls(rec.text, cache);
      if (nextText !== rec.text) {
        replacements.push({ from: rec.text, to: nextText });
        rec.text = nextText;
      }
    }
    for (const val of Object.values(rec)) {
      if (val && typeof val === "object") await walk(val);
    }
  }

  await walk(clone);
  return { data: clone, replacements };
}

export async function markdownToLexical(markdown: string) {
  const editorConfig = await editorConfigFactory.default({ config: await config });
  return convertMarkdownToLexical({ editorConfig, markdown });
}

export async function lexicalToMarkdown(data: unknown): Promise<string> {
  if (!data || typeof data !== "object") return "";
  const editorConfig = await editorConfigFactory.default({ config: await config });
  return convertLexicalToMarkdown({ editorConfig, data: data as never });
}

export function safeLinks(links: unknown): { label: string; url: string; kind?: string }[] {
  if (!Array.isArray(links)) return [];
  return links.flatMap((l) => {
    if (!l || typeof l !== "object") return [];
    const { label, url, kind } = l as Record<string, unknown>;
    if (typeof label !== "string" || typeof url !== "string") return [];
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      return [];
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return [];
    return [{ label, url, ...(typeof kind === "string" ? { kind } : {}) }];
  });
}

export function readingTimeMinutes(markdown: string): number {
  const words = markdown.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}
