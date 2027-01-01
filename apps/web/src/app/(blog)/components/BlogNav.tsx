"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeToggle } from "./ThemeToggle";

const tabs = [
  { label: "Semua", href: "/" },
  { label: "Hiburan", href: "/kategori/hiburan" },
  { label: "K-Pop", href: "/kategori/kpop" },
  { label: "Film", href: "/kategori/film" },
  { label: "Tech", href: "/kategori/tech" },
  { label: "Tips", href: "/kategori/tips" },
];

export function BlogNav({ portfolioUrl = "https://tionusa.id" }: { portfolioUrl?: string }) {
  const pathname = usePathname();

  return (
    <nav className="k-nav">
      <div className="k-wrap k-nav-inner">
        <Link className="k-brand" href="/">
          KANAL<span className="k-brand-dot">.</span>
        </Link>
        <div className="k-nav-links">
          <div className="k-tabs">
            {tabs.map((t) => (
              <Link
                key={t.href}
                className={`k-tab${t.href === pathname ? " k-tab--active" : ""}`}
                href={t.href}
              >
                {t.label}
              </Link>
            ))}
          </div>
          <div className="k-nav-actions">
            <a className="k-portfolio-link" href={portfolioUrl}>
              Portfolio ↗
            </a>
            <ThemeToggle />
          </div>
        </div>
      </div>
    </nav>
  );
}
