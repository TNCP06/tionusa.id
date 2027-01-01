import type { Metadata } from "next";
import type { Article } from "@/payload-types";
import { getFeaturedArticles, getArticles } from "@/lib/blog";
import { BLOG_DESCRIPTION, BLOG_NAME, BLOG_TITLE, pageMeta } from "@/lib/seo";
import { Hero } from "../components/Hero";
import { ArticleList } from "../components/ArticleList";

export const dynamic = "force-dynamic";

type Params = { searchParams: Promise<{ page?: string; q?: string }> };

export async function generateMetadata({ searchParams }: Params): Promise<Metadata> {
  const { page, q } = await searchParams;
  const n = Math.max(1, Number(page) || 1);
  const query = q?.trim() || "";
  const meta = pageMeta({
    title: query ? `Pencarian: ${query}` : BLOG_TITLE,
    description: BLOG_DESCRIPTION,
    path: n > 1 ? `/?page=${n}` : "/",
    siteName: BLOG_NAME,
    images: ["/kanal-logo.png"],
  });
  if (query) {
    return { ...meta, robots: { index: false, follow: true } };
  }
  return meta;
}

export default async function BlogHome({ searchParams }: Params) {
  const { page: pageParam, q: rawQuery } = await searchParams;
  const page = Math.max(1, Number(pageParam) || 1);
  const query = rawQuery?.trim() || "";

  const [featured, list] = await Promise.all([
    query ? Promise.resolve([] as Article[]) : getFeaturedArticles(),
    getArticles({ limit: 12, page, query }),
  ]);
  const slides = featured.filter((a): a is Article & { slug: string } => Boolean(a.slug));

  return (
    <main className="k-wrap k-home">
      {page === 1 && !query && slides.length > 0 ? <Hero slides={slides} /> : null}

      <form className="k-search" action="/" method="get" role="search">
        <input
          type="search"
          name="q"
          defaultValue={query}
          placeholder="Cari topik, judul, atau tag artikel…"
          aria-label="Cari artikel"
          className="k-search__input"
        />
        <button type="submit" className="k-search__btn">
          Cari
        </button>
        {query ? (
          <a href="/" className="k-search__reset">
            Reset
          </a>
        ) : null}
      </form>

      {query ? (
        <p className="k-filter">
          Hasil pencarian untuk <strong>&ldquo;{query}&rdquo;</strong>
        </p>
      ) : null}

      <ArticleList
        docs={list.docs}
        page={page}
        hasMore={list.hasMore}
        basePath="/"
        query={query || undefined}
      />
    </main>
  );
}
