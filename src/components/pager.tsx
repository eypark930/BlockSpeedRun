import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "@/components/link";

/** The page numbers to show: the first, the last, and the current one with its neighbours. */
function pageList(page: number, pages: number): (number | "gap")[] {
  const keep = new Set([1, pages, page - 1, page, page + 1].filter((p) => p >= 1 && p <= pages));
  const sorted = [...keep].sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  for (const [i, p] of sorted.entries()) {
    const prev = sorted[i - 1];
    // A gap of exactly one page is shown as that page rather than as "…".
    if (prev && p - prev === 2) out.push(prev + 1);
    else if (prev && p - prev > 2) out.push("gap");
    out.push(p);
  }
  return out;
}

/**
 * Page links for a list. `href(page)` builds the URL of a page; `summary` says which rows are on
 * this page. Renders only the summary when everything fits on one page.
 */
export function Pager({
  page,
  pages,
  href,
  summary,
}: {
  page: number;
  pages: number;
  href: (page: number) => string;
  summary: string;
}) {
  return (
    <nav className="pager" aria-label="Pages">
      <p className="pager-summary">{summary}</p>
      {pages > 1 && (
        <ul className="pager-links">
          <li>
            {page > 1 ? (
              <Link className="pager-step" href={href(page - 1)} rel="prev">
                <ChevronLeft size={16} aria-hidden /> Previous
              </Link>
            ) : (
              <span className="pager-step" aria-disabled="true">
                <ChevronLeft size={16} aria-hidden /> Previous
              </span>
            )}
          </li>
          {pageList(page, pages).map((p, i) =>
            p === "gap" ? (
              <li key={`gap-${i}`} className="pager-gap" aria-hidden>
                …
              </li>
            ) : (
              <li key={p}>
                <Link
                  className="pager-page"
                  href={href(p)}
                  aria-current={p === page ? "page" : undefined}
                  aria-label={`Page ${p}`}
                >
                  {p}
                </Link>
              </li>
            ),
          )}
          <li>
            {page < pages ? (
              <Link className="pager-step" href={href(page + 1)} rel="next">
                Next <ChevronRight size={16} aria-hidden />
              </Link>
            ) : (
              <span className="pager-step" aria-disabled="true">
                Next <ChevronRight size={16} aria-hidden />
              </span>
            )}
          </li>
        </ul>
      )}
    </nav>
  );
}
