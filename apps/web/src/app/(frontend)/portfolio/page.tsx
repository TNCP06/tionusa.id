import type { Metadata } from "next";
import Link from "next/link";
import { getProfile, getPublishedEntries } from "@/lib/payload";
import { CATEGORIES, ProjectLedger } from "../components/ProjectLedger";
import { SiteFooter } from "../components/SiteFooter";
import { pageMeta } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMeta({
  title: "Portfolio",
  description:
    "Selected fullstack projects: Next.js and React 19 frontends, TypeScript and Python services, PostgreSQL and SQLite schemas, and Dockerised self-hosted deploys.",
  path: "/portfolio",
});

type Params = {
  searchParams: Promise<{ page?: string; category?: string }>;
};

export default async function PortfolioPage({ searchParams }: Params) {
  const { page: pageParam, category: categoryParam } = await searchParams;
  const page = Math.max(1, Number(pageParam) || 1);
  const category =
    categoryParam && CATEGORIES.includes(categoryParam as (typeof CATEGORIES)[number])
      ? categoryParam
      : "all";

  const [profile, entries] = await Promise.all([
    getProfile(),
    getPublishedEntries(),
  ]);

  const blogUrl = process.env.NEXT_PUBLIC_BLOG_URL;

  return (
    <>
      <div className="bands">
        <header className="hero" aria-label="Portfolio intro">
          <div className="wrap">
            <p className="mono subpage-eyebrow">Portfolio · All Projects</p>
            <h1 className="name subpage-title">Selected Work</h1>
            <p className="headline subpage-lead">
              Web applications, interactive interfaces, and fullstack systems I&rsquo;ve designed and shipped. Filter by category, open any entry, or{" "}
              <Link href="/gallery" className="inline-link">
                explore the Visual Archive →
              </Link>
            </p>
          </div>
        </header>

        <section id="projects" className="section section--flush-top" aria-label="Projects">
          <div className="wrap">
            <ProjectLedger
              entries={entries}
              page={page}
              category={category}
              showFilters
            />
          </div>
        </section>
      </div>

      <SiteFooter profile={profile} blogUrl={blogUrl} />
    </>
  );
}
