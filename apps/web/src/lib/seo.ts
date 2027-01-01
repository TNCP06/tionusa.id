import type { Metadata } from "next";

export const SITE_URL = process.env.SITE_URL || "https://tionusa.id";
// `||` not `??`: .env sets NEXT_PUBLIC_BLOG_URL="" (empty, not unset) until filled in.
export const BLOG_URL =
  process.env.NEXT_PUBLIC_BLOG_URL || "https://blog.tionusa.id";

export const SITE_NAME = "Tionusa Catur Pamungkas";
export const SITE_TITLE =
  "Tionusa Catur Pamungkas — Fullstack Developer, Next.js & Docker";
export const SITE_DESCRIPTION =
  "Fullstack developer in Malang, Indonesia — Next.js, TypeScript, React 19, PostgreSQL, SQLite, Python, Docker, and self-hosted deploys.";
export const SITE_OG_IMAGE = "/og-image.png";

export const BLOG_NAME = "KANAL";
export const BLOG_TITLE = "KANAL — Hiburan, Tech, dan Tips";
export const BLOG_DESCRIPTION =
  "KANAL membahas hiburan, K-Pop, film, tech, dan tips harian dengan bahasa santai — ditulis singkat, tetap padat.";
export const BLOG_OG_IMAGE = "/kanal-logo.png";

type PageMetaInput = {
  /** Segment title. The root layout's template appends the site name. */
  title: string;
  description: string;
  /** Canonical path, resolved against the route group's `metadataBase`. */
  path: string;
  images?: string[];
  type?: "website" | "article";
  siteName?: string;
  publishedTime?: string;
  modifiedTime?: string;
};

/**
 * Canonical + OG + Twitter for one route.
 *
 * Without an explicit `openGraph` per page, Next inherits the root layout's
 * block, so every subpage would advertise the homepage's OG title. This keeps
 * the three in sync from a single input.
 */
export function pageMeta({
  title,
  description,
  path,
  images,
  type = "website",
  siteName = SITE_NAME,
  publishedTime,
  modifiedTime,
}: PageMetaInput): Metadata {
  const isBlog = siteName === BLOG_NAME;
  const hasCustomImages = Boolean(images?.length);
  const ogImages = hasCustomImages
    ? images
    : isBlog
      ? [BLOG_OG_IMAGE]
      : [{ url: SITE_OG_IMAGE, width: 1200, height: 630, alt: SITE_NAME }];
  const twitterImages = hasCustomImages
    ? images
    : [isBlog ? BLOG_OG_IMAGE : SITE_OG_IMAGE];

  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type,
      siteName,
      url: path,
      title,
      description,
      images: ogImages,
      ...(publishedTime ? { publishedTime } : {}),
      ...(modifiedTime ? { modifiedTime } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: twitterImages,
    },
  };
}
