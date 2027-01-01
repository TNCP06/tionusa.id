import type { PortfolioEntry } from "../payload-types";

export type GalleryImage = {
  url: string;
  srcSet?: string;
  alt: string;
  caption: string;
  subcaption?: string;
  slug?: string;
  nearSquare?: boolean;
};

export const mediaUrl = (v: unknown): string | null =>
  typeof v === "object" && v !== null && "url" in v
    ? ((v as { url?: string }).url ?? null)
    : null;

export const mediaId = (v: unknown): number | string | null => {
  if (typeof v === "number" || typeof v === "string") return v;
  if (typeof v === "object" && v !== null && "id" in v) {
    return ((v as { id?: number | string }).id ?? null);
  }
  return null;
};

/** Owner-written alt text from the Media collection, if it was filled in. */
export const mediaAlt = (v: unknown): string | null =>
  typeof v === "object" && v !== null && "alt" in v
    ? ((v as { alt?: string | null }).alt || null)
    : null;

const isNearSquareMedia = (v: unknown): boolean => {
  if (typeof v !== "object" || v === null) return false;
  const { width, height } = v as { width?: number | null; height?: number | null };
  return Boolean(width && height && width / height < 1.28);
};

const BRAND_CASING: Record<string, string> = {
  linkedin: "LinkedIn",
  github: "GitHub",
  youtube: "YouTube",
};

export function socialLabel(label?: string | null): string {
  const trimmed = (label ?? "").trim();
  return BRAND_CASING[trimmed.toLowerCase()] ?? trimmed;
}

type ImageSize = { url?: string | null; width?: number | null };

/**
 * `srcset` from the WebP derivatives Payload generates (see collections/Media).
 * Returns undefined for uploads that predate those sizes, so the plain `src`
 * stays the only source.
 */
export function mediaSrcSet(v: unknown): string | undefined {
  if (typeof v !== "object" || v === null || !("sizes" in v)) return undefined;
  const sizes = (v as { sizes?: Record<string, ImageSize | null> }).sizes ?? {};
  const set = Object.values(sizes)
    .filter((s): s is ImageSize => Boolean(s?.url && s?.width))
    .map((s) => `${s.url} ${s.width}w`);
  return set.length ? set.join(", ") : undefined;
}

function toGalleryImage(e: PortfolioEntry, g: unknown): GalleryImage | null {
  const url = mediaUrl(g);
  if (!url) return null;
  const customAlt = mediaAlt(g);
  return {
    url,
    srcSet: mediaSrcSet(g),
    alt: customAlt || `Screenshot from ${e.title}`,
    caption: e.title,
    ...(customAlt && customAlt.toLowerCase() !== e.title.toLowerCase()
      ? { subcaption: customAlt }
      : {}),
    slug: e.slug || undefined,
    ...(isNearSquareMedia(g) ? { nearSquare: true } : {}),
  };
}

/**
 * Flat, owner-controlled image list for the Gallery page.
 * Order = entry `galleryOrder` (1 first, empty last), then drag order of each entry's `gallery`.
 */
export function galleryImages(entries: PortfolioEntry[]): GalleryImage[] {
  const result: GalleryImage[] = [];
  const sorted = [...entries].sort(
    (a, b) => (a.galleryOrder || Infinity) - (b.galleryOrder || Infinity),
  );
  for (const e of sorted) {
    for (const g of e.gallery ?? []) {
      const item = toGalleryImage(e, g);
      if (item) result.push(item);
    }
  }
  return result;
}

/**
 * Homepage Visual Showcase selection: picks 1 representative image from each
 * distinct project first (round-robin) so 6 tiles showcase 6 different projects.
 */
export function showcaseImages(entries: PortfolioEntry[], limit = 6): GalleryImage[] {
  const sorted = [...entries].sort(
    (a, b) =>
      (a.galleryOrder || Infinity) - (b.galleryOrder || Infinity) ||
      (b.featured ? 1 : 0) - (a.featured ? 1 : 0),
  );
  const buckets: GalleryImage[][] = [];
  for (const e of sorted) {
    const imgs: GalleryImage[] = [];
    for (const g of e.gallery ?? []) {
      const item = toGalleryImage(e, g);
      if (item) imgs.push(item);
    }
    if (imgs.length === 0) {
      const coverItem = toGalleryImage(e, e.coverImage);
      if (coverItem) imgs.push(coverItem);
    }
    if (imgs.length > 0) buckets.push(imgs);
  }

  const picked: GalleryImage[] = [];
  let round = 0;
  while (picked.length < limit) {
    let addedInRound = false;
    for (const b of buckets) {
      if (round < b.length) {
        picked.push(b[round]);
        addedInRound = true;
        if (picked.length >= limit) break;
      }
    }
    if (!addedInRound) break;
    round += 1;
  }
  return picked;
}

export const ENTRY_TYPE_LABEL: Record<string, string> = {
  project: "Project",
  work_experience: "Work",
  education: "Education",
  other: "Entry",
};

const MONTH_FMT = new Intl.DateTimeFormat("en-US", {
  month: "short",
  timeZone: "UTC",
});

const dateObj = (d?: string | null): Date | null => {
  if (!d) return null;
  const parsed = new Date(d);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

/** "2024 — Present" / "2023 — 2024" / "Jul — Dec 2026" / "2025" / "Ongoing" / null. */
export function periodOf(
  e: Pick<PortfolioEntry, "startDate" | "endDate" | "isOngoing">,
): string | null {
  const start = dateObj(e.startDate);
  if (!start) return e.isOngoing ? "Ongoing" : null;
  const startYear = start.getUTCFullYear();
  if (e.isOngoing) return `${startYear} — Present`;
  const end = dateObj(e.endDate);
  if (!end) return String(startYear);
  const endYear = end.getUTCFullYear();
  if (startYear !== endYear) return `${startYear} — ${endYear}`;
  const startMonth = MONTH_FMT.format(start);
  const endMonth = MONTH_FMT.format(end);
  return startMonth === endMonth
    ? `${startMonth} ${startYear}`
    : `${startMonth} — ${endMonth} ${startYear}`;
}

/** Meta field labels adapt to the entry type. */
export function metaLabels(entryType: string): {
  role: string;
  org: string;
  stack: string;
} {
  switch (entryType) {
    case "work_experience":
      return { role: "Role", org: "Company", stack: "Stack" };
    case "education":
      return { role: "Program", org: "Institution", stack: "Focus" };
    default:
      return { role: "Role", org: "Organization", stack: "Stack" };
  }
}
