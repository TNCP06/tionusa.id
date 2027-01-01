import type { Article } from "@/payload-types";
import { mediaSrcSet } from "@/lib/format";

const CAT_LABEL: Record<string, string> = {
  hiburan: "HIBURAN",
  kpop: "K-POP",
  film: "FILM",
  tech: "TECH",
  tips: "TIPS",
};

const media = (v: Article["coverImage"]) => (typeof v === "object" && v ? v : null);

export function ArticleCard({ article }: { article: Article }) {
  const cover = media(article.coverImage);
  const label = CAT_LABEL[article.category] ?? article.category;
  const href = article.slug ? `/${article.slug}` : "#";

  return (
    <a className="k-card" href={href}>
      <div className="k-card-media">
        {cover?.url ? (
          <img
            className="k-card-img"
            src={cover.url}
            srcSet={mediaSrcSet(article.coverImage)}
            sizes="(max-width: 768px) 100vw, 380px"
            alt={article.title}
            width={cover.width ?? undefined}
            height={cover.height ?? undefined}
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="k-card-fallback" data-cat={article.category} aria-hidden="true">
            <span className="k-card-fallback__tag">KANAL // {label}</span>
            <span className="k-card-fallback__mark">
              {article.title
                .split(/\s+/)
                .slice(0, 2)
                .map((w) => w[0] || "")
                .join("")
                .toUpperCase()}
            </span>
          </div>
        )}
      </div>
      <div className="k-card-body">
        <span className="k-chip">{label}</span>
        <h3 className="k-card-title">{article.title}</h3>
        {article.excerpt ? (
          <p className="k-card-excerpt">{article.excerpt}</p>
        ) : null}
        {article.publishedAt || article.readingTime ? (
          <span className="k-card-meta">
            {article.publishedAt
              ? new Date(article.publishedAt).toLocaleDateString("id-ID", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })
              : null}
            {article.publishedAt && article.readingTime ? " · " : null}
            {article.readingTime ? `${article.readingTime} MNT BACA` : null}
          </span>
        ) : null}
      </div>
    </a>
  );
}
