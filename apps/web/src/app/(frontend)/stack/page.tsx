import type { Metadata } from "next";
import Link from "next/link";
import { getProfile, getPublishedEntries } from "@/lib/payload";
import { stackGroups } from "@/lib/stack";
import { SiteFooter } from "../components/SiteFooter";
import { pageMeta } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMeta({
  title: "Tech Stack",
  description:
    "The languages, runtimes, databases, and infrastructure I have shipped production work with — Next.js, TypeScript, React 19, PostgreSQL, SQLite, Python, and Docker.",
  path: "/stack",
});

export default async function StackPage() {
  const [profile, entries] = await Promise.all([
    getProfile(),
    getPublishedEntries(),
  ]);
  const blogUrl = process.env.NEXT_PUBLIC_BLOG_URL;
  const groups = stackGroups(entries);

  return (
    <>
      <main className="bands">
        <header className="hero">
          <div className="wrap">
            <p className="mono subpage-eyebrow">Tech Stack &amp; Tooling</p>
            <h1 className="name subpage-title">The tools I build with.</h1>
            <p className="headline subpage-lead">
              Every tool below is one I have shipped with — pulled straight from
              the projects in my portfolio, not a wishlist. Each entry names the
              work it came from.
            </p>
          </div>
        </header>

        <div>
          <section className="section section--flush-bottom" aria-label="Tech stack">
            <div className="wrap">
              {groups.map((group) => (
                <div className="instruments-group" key={group.label}>
                  <div className="instruments-grid">
                    <div>
                      <p className="mono">{group.label}</p>
                      <p className="instruments-caption">{group.caption}</p>
                    </div>
                    <div className="instruments-list">
                      {group.items.map((item) => (
                        <div className="instrument" key={item.name}>
                          <div className="instrument-name">
                            <h3>{item.name}</h3>
                            <span className="instrument-tag">
                              {item.projects.length}{" "}
                              {item.projects.length === 1 ? "project" : "projects"}
                            </span>
                          </div>
                          <p>
                            {item.projects.slice(0, 3).join(" · ")}
                            {item.projects.length > 3
                              ? ` +${item.projects.length - 3} more`
                              : ""}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="section" aria-label="Client Adaptability">
            <div className="wrap">
              <div className="panel adaptability-panel">
                <p className="mono adaptability-tag">ADAPTABILITY // EVIDENCE, NOT CLAIMS</p>
                <h2 className="adaptability-title">Working in a stack that is not on this list?</h2>
                <p className="adaptability-desc">
                  That list is a record, not a boundary. It already runs from
                  TypeScript and Python to PHP, Dart, and C++, across web apps,
                  mobile, browser extensions, embedded IoT, and data pipelines —
                  because I pick what the problem needs, not what I am
                  comfortable with. A new framework, an unfamiliar database, or
                  someone else&rsquo;s legacy codebase is a ramp-up, not a risk:
                  the fundamentals carry over, and an AI-assisted workflow keeps
                  the ramp short. The architecture calls, the review, and the
                  production hardening stay mine — so if you are already
                  committed to a stack, name it and I will build in it.
                </p>
              </div>
            </div>
          </section>

          <section className="section section--megaword" aria-hidden="true">
            <div className="wrap">
              <p className="mono megaword-eyebrow">End to end</p>
              <p className="megaword">FULLSTACK</p>
            </div>
          </section>
        </div>

        <section className="section" aria-label="Work with me">
          <div className="wrap">
            <div className="cta-band">
              <p className="mono">Work with me</p>
              <h2>Have a project in mind?</h2>
              <Link className="btn btn-primary" href="/#contact">
                Get in touch →
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter profile={profile} blogUrl={blogUrl} />
    </>
  );
}
