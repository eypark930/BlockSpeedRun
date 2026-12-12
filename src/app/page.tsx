import { ChevronRight, Search } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { BiomePanorama } from "@/components/biome-panorama";
import { BlockImage } from "@/components/block-image";
import { Pager } from "@/components/pager";
import { getSiteStats, listBlocksPage, listCategories } from "@/lib/queries";
import { formatTime, splitTime } from "@/lib/time";

/** Items on the default Popular tab. */
const POPULAR_COUNT = 10;
/** Items per page: divides evenly into rows of 2, 3, 4, 5 or 6 tiles. */
const PAGE_SIZE = 60;

export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    <div className="stack-lg">
      <BiomePanorama>
        <h1>Minecraft Item Speedruns</h1>
        <p>Race to obtain any Minecraft block or item. Submit your times, compete on leaderboards, and become the fastest.</p>
      </BiomePanorama>
      <Suspense fallback={<p className="muted">Loading items…</p>}>
        <BlockBrowser searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function BlockBrowser({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const category = typeof sp.category === "string" ? sp.category : "";
  const requestedPage = typeof sp.page === "string" ? Number(sp.page) : 1;
  // The home page opens on the most popular items; a search, "All" or a category shows the full
  // list, most popular first, in pages.
  const popular = !category && !q && sp.tab !== "all";

  const [stats, categories, result] = await Promise.all([
    getSiteStats(),
    listCategories(),
    listBlocksPage({
      q: q || undefined,
      category: category || undefined,
      page: popular ? 1 : requestedPage,
      pageSize: popular ? POPULAR_COUNT : PAGE_SIZE,
    }),
  ]);
  const { total, page, pages } = result;
  // Popular lists only items someone has actually run.
  const blocks = popular ? result.items.filter((b) => b.runCount > 0) : result.items;

  const listHref = (cat: string, p = 1, hash = "") => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (cat) params.set("category", cat);
    else if (!q) params.set("tab", "all");
    if (p > 1) params.set("page", String(p));
    return `/?${params}${hash}`;
  };
  const tabs = [
    { key: "popular", label: "Popular", href: "/", current: popular },
    { key: "all", label: "All", href: listHref(""), current: !popular && !category },
    ...categories.map((c) => ({ key: c.id, label: c.name, href: listHref(c.name), current: category === c.name })),
  ];
  // Page links jump to the list, not back up to the banner.
  const pageHref = (p: number) => listHref(category, p, "#items");
  const first = (page - 1) * PAGE_SIZE + 1;
  const last = first + blocks.length - 1;
  const summary =
    pages > 1
      ? `${first.toLocaleString()}–${last.toLocaleString()} of ${total.toLocaleString()} items`
      : `${total.toLocaleString()} ${total === 1 ? "item" : "items"}`;

  return (
    <div id="items" className="stack-lg">
      <div className="stack">
        <form role="search" className="search" action="/">
          <Search aria-hidden size={18} />
          <label className="grow">
            <span className="sr-only">Search items</span>
            <input type="search" name="q" defaultValue={q} placeholder="Search items, like Diamond or Oak Log" />
          </label>
          {category && <input type="hidden" name="category" value={category} />}
          <button type="submit" className="btn-primary">Search</button>
        </form>
        <p className="faint">
          {stats.blocks.toLocaleString()} items · {stats.runs.toLocaleString()} {stats.runs === 1 ? "submission" : "submissions"}
        </p>
        <nav aria-label="Categories" className="tabs">
          {tabs.map((t) => (
            <Link key={t.key} className="tab" href={t.href} aria-current={t.current ? "true" : undefined}>
              {t.label}
            </Link>
          ))}
        </nav>
      </div>

      {blocks.length === 0 ? (
        popular ? (
          <div className="panel stack-sm">
            <h2>No runs yet</h2>
            <p className="muted">Once players submit runs, the most popular items show up here.</p>
            <Link className="link" href={listHref("")}>Browse all items</Link>
          </div>
        ) : (
          <div className="panel stack-sm">
            <h2>No items match{q ? ` “${q}”` : ""}</h2>
            <p className="muted">Try a shorter search, or pick another category.</p>
          </div>
        )
      ) : (
        <ul className="item-grid">
          {blocks.map((b) => {
            const hasWr = b.bestMs != null;
            const split = hasWr ? splitTime(b.bestMs!) : null;
            return (
              <li key={b.id} className={`item-tile ${hasWr ? "has-wr" : "is-open"}`}>
                <BlockImage src={b.imageUrl} name={b.name} size="md" />
                <div className="item-body">
                  <h2><Link href={`/blocks/${b.id}`}>{b.name}</Link></h2>
                  <div className="item-time-row">
                    {split ? (
                      <>
                        <span className="time" aria-label={`World record ${formatTime(b.bestMs!)}`}>
                          {split.main}<span className="time-ms">{split.frac}</span>
                        </span>
                        <span className="wr-tag" aria-hidden="true">WR</span>
                      </>
                    ) : (
                      <span className="open-wr">OPEN WR &rarr;</span>
                    )}
                  </div>
                  <span className="item-meta">
                    {b.category || "Uncategorized"} · {b.runCount} {b.runCount === 1 ? "submission" : "submissions"}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {blocks.length > 0 &&
        (popular ? (
          <div className="pager">
            <p className="pager-summary">The {blocks.length} items with the most runs</p>
            <Link className="btn" href={listHref("")}>
              Browse all {stats.blocks.toLocaleString()} items <ChevronRight size={16} aria-hidden />
            </Link>
          </div>
        ) : (
          <Pager page={page} pages={pages} href={pageHref} summary={summary} />
        ))}
    </div>
  );
}
