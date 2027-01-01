import type { MetadataRoute } from "next";
import { CATEGORIES, getArticles, getTagMap } from "@/lib/blog";
import { BLOG_URL as base } from "@/lib/seo";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [{ docs }, tagMap] = await Promise.all([
    getArticles({ limit: 1000 }),
    getTagMap(),
  ]);
  return [
    { url: `${base}/`, lastModified: new Date() },
    ...CATEGORIES.map((c) => ({
      url: `${base}/kategori/${c}`,
      lastModified: new Date(),
    })),
    ...Object.keys(tagMap).map((slug) => ({
      url: `${base}/tag/${slug}`,
      lastModified: new Date(),
    })),
    ...docs
      .filter((a) => a.slug)
      .map((a) => ({
        url: `${base}/${a.slug}`,
        lastModified: new Date(a.updatedAt || a.publishedAt || Date.now()),
      })),
  ];
}
