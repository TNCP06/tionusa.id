import Link from "next/link";
import { EntryRow } from "./EntryRow";
import type { PortfolioEntry } from "@/payload-types";

const PER_PAGE = 6;

/** `value` doubles as the `?category=` value and the `entryType` it matches. */
const FILTERS = [
  { label: "All", value: "all" },
  { label: "Projects", value: "project" },
  { label: "Work", value: "work_experience" },
  { label: "Education", value: "education" },
  { label: "Other", value: "other" },
] as const;

export const CATEGORIES = FILTERS.map((f) => f.value);

interface ProjectLedgerProps {
  entries: PortfolioEntry[];
  /** 1-based, already clamped by the page. */
  page: number;
  /** One of CATEGORIES; "all" means unfiltered. */
  category: string;
  showFilters?: boolean;
}

function getPageNumbers(currentPage: number, totalPages: number): (number | "...")[] {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages: (number | "...")[] = [1];
  if (currentPage > 3) pages.push("...");
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);
  for (let i = start; i <= end; i++) {
    if (!pages.includes(i)) pages.push(i);
  }
  if (currentPage < totalPages - 2) pages.push("...");
  if (!pages.includes(totalPages)) pages.push(totalPages);
  return pages;
}

export function ProjectLedger({
  entries,
  page,
  category,
  showFilters = false,
}: ProjectLedgerProps) {
  if (entries.length === 0) {
    return <p className="empty">No published works yet.</p>;
  }

  const href = (opts: { category?: string; page?: number }) => {
    const cat = opts.category ?? category;
    const p = opts.page ?? 1;
    const q = new URLSearchParams();
    if (cat !== "all") q.set("category", cat);
    if (p > 1) q.set("page", String(p));
    const qs = q.toString();
    return `/portfolio${qs ? `?${qs}` : ""}#projects`;
  };

  const filteredEntries = entries
    .filter((e) => category === "all" || e.entryType === category)
    .sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));

  const totalPages = Math.max(1, Math.ceil(filteredEntries.length / PER_PAGE));
  const currentPage = Math.min(page, totalPages);

  const pageOffset = (currentPage - 1) * PER_PAGE;
  const visibleEntries = filteredEntries.slice(pageOffset, pageOffset + PER_PAGE);
  const pageNumbers = getPageNumbers(currentPage, totalPages);

  return (
    <div className="project-ledger-container">
      {showFilters && (
        <div className="filter-tabs">
          <span className="mono filter-label">Filter</span>
          {FILTERS.map((tab) => (
            <Link
              key={tab.value}
              className={`filter-tab${category === tab.value ? " filter-tab--active" : ""}`}
              href={href({ category: tab.value })}
            >
              {tab.label}
            </Link>
          ))}
        </div>
      )}

      <div className="ledger">
        {visibleEntries.map((e, i) => (
          <EntryRow
            key={e.id}
            entry={e}
            num={String(pageOffset + i + 1).padStart(2, "0")}
          />
        ))}
      </div>

      {totalPages > 1 && (
        <div className="ledger-actions">
          <Link
            className={`btn-show-more btn-page${currentPage === 1 ? " btn-page--disabled" : ""}`}
            href={href({ page: currentPage - 1 })}
            aria-disabled={currentPage === 1}
            rel="prev"
          >
            ← Prev
          </Link>

          {pageNumbers.map((p, i) => {
            if (p === "...") {
              return (
                <span key={`ellipsis-${i}`} className="mono pager-ellipsis">
                  ...
                </span>
              );
            }
            return (
              <Link
                key={p}
                className={`btn-show-more btn-page btn-page--num${currentPage === p ? " btn-page--active" : ""}`}
                href={href({ page: p })}
                aria-current={currentPage === p ? "page" : undefined}
              >
                {String(p).padStart(2, "0")}
              </Link>
            );
          })}

          <Link
            className={`btn-show-more btn-page${currentPage === totalPages ? " btn-page--disabled" : ""}`}
            href={href({ page: currentPage + 1 })}
            aria-disabled={currentPage === totalPages}
            rel="next"
          >
            Next →
          </Link>
        </div>
      )}
    </div>
  );
}
