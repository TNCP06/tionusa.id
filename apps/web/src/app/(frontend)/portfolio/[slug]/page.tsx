import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RichText } from "@payloadcms/richtext-lexical/react";
import { getEntryBySlug, getProfile } from "@/lib/payload";
import {
  ENTRY_TYPE_LABEL,
  mediaAlt,
  mediaId,
  mediaSrcSet,
  mediaUrl,
  metaLabels,
  periodOf,
} from "@/lib/format";
import { SITE_DESCRIPTION, pageMeta } from "@/lib/seo";
import { breadcrumbSchema, jsonLdScript } from "@/lib/schema";
import { SiteFooter } from "../../components/SiteFooter";
import { GalleryGrid } from "../../components/GalleryGrid";

type Params = { params: Promise<{ slug: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const entry = await getEntryBySlug(slug);
  if (!entry) return { title: "Not found" };
  const cover = mediaUrl(entry.coverImage);
  return pageMeta({
    title: entry.title,
    description: entry.summary || SITE_DESCRIPTION,
    path: `/portfolio/${slug}`,
    type: "article",
    ...(cover ? { images: [cover] } : {}),
    ...(entry.updatedAt ? { modifiedTime: entry.updatedAt } : {}),
  });
}

export default async function PortfolioDetail({ params }: Params) {
  const { slug } = await params;
  const [entry, profile] = await Promise.all([getEntryBySlug(slug), getProfile()]);
  if (!entry) notFound();

  const labels = metaLabels(entry.entryType);
  const period = periodOf(entry);
  const stack = (entry.techStack ?? []).filter(Boolean) as string[];
  const cover = mediaUrl(entry.coverImage);
  const coverId = mediaId(entry.coverImage);
  const blogUrl = process.env.NEXT_PUBLIC_BLOG_URL;

  const detailGallery = (entry.gallery ?? [])
    .filter((g) => {
      const gId = mediaId(g);
      const gUrl = mediaUrl(g);
      if (!gUrl) return false;
      if (coverId !== null && gId !== null && String(gId) === String(coverId)) return false;
      if (cover && gUrl === cover) return false;
      return true;
    })
    .map((g) => {
      const url = mediaUrl(g) || "";
      const customAlt = mediaAlt(g);
      const dims = typeof g === "object" && g !== null ? (g as { width?: number | null; height?: number | null }) : {};
      const nearSquare = Boolean(dims.width && dims.height && dims.width / dims.height < 1.28);
      return {
        url,
        srcSet: mediaSrcSet(g),
        alt: customAlt || `Screenshot from ${entry.title}`,
        caption: entry.title,
        ...(customAlt && customAlt.toLowerCase() !== entry.title.toLowerCase()
          ? { subcaption: customAlt }
          : {}),
        ...(nearSquare ? { nearSquare: true } : {}),
      };
    });

  return (
    <>
      <div className="bands">
        <main className="subpage-main">
          <div className="wrap">
            <Link className="back" href="/portfolio">
              ← Back to archive
            </Link>

            <div className="detail-head">
              <span className="mono">{ENTRY_TYPE_LABEL[entry.entryType] ?? "Entry"}</span>
              <h1 className="detail-title">{entry.title}</h1>

              <dl className="meta-grid">
                {entry.role ? (
                  <div className="meta-item">
                    <dt>{labels.role}</dt>
                    <dd>{entry.role}</dd>
                  </div>
                ) : null}
                {entry.organization ? (
                  <div className="meta-item">
                    <dt>{labels.org}</dt>
                    <dd>{entry.organization}</dd>
                  </div>
                ) : null}
                {period ? (
                  <div className="meta-item">
                    <dt>Period</dt>
                    <dd>{period}</dd>
                  </div>
                ) : null}
                {stack.length > 0 ? (
                  <div className="meta-item meta-item--wide">
                    <dt>{labels.stack}</dt>
                    <dd>{stack.join(" · ")}</dd>
                  </div>
                ) : null}
              </dl>
            </div>

            {cover ? (
              <img
                className="cover"
                src={cover}
                srcSet={mediaSrcSet(entry.coverImage)}
                sizes="(max-width: 1200px) 100vw, 1200px"
                alt={mediaAlt(entry.coverImage) || `Cover image for ${entry.title}`}
                fetchPriority="high"
                decoding="async"
              />
            ) : null}

            {entry.body ? (
              <div className="prose detail-prose">
                <RichText data={entry.body} />
              </div>
            ) : null}

            {detailGallery.length > 0 ? (
              <section className="detail-block" aria-label="Project gallery">
                <span className="mono">Gallery</span>
                <GalleryGrid images={detailGallery} />
              </section>
            ) : null}

            {entry.links && entry.links.length > 0 ? (
              <p className="entry-links detail-block">
                {entry.links.map((l, i) => (
                  <a key={i} href={l.url} target="_blank" rel="noreferrer">
                    {l.label} ↗
                  </a>
                ))}
              </p>
            ) : null}
          </div>
        </main>
      </div>

      <SiteFooter profile={profile} blogUrl={blogUrl} />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdScript(
            breadcrumbSchema([
              { name: "Home", path: "/" },
              { name: "Portfolio", path: "/portfolio" },
              { name: entry.title, path: `/portfolio/${slug}` },
            ]),
          ),
        }}
      />
    </>
  );
}
