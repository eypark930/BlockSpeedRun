import { CalendarDays, ChevronRight, Search, Trophy } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { BiomePanorama } from "@/components/biome-panorama";
import { BlockImage } from "@/components/block-image";
import { Pager } from "@/components/pager";
import { getPopularRecords, getSiteStats, listBlocksPage, listCategories } from "@/lib/queries";
import { displayName } from "@/lib/session";
import { formatTime, splitTime } from "@/lib/time";

const PODIUM_SIZE = 3;
const POPULAR_COUNT = PODIUM_SIZE + 10;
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
  const grid = popular ? blocks.slice(PODIUM_SIZE) : blocks;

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

      {popular && blocks.length > 0 && <Podium items={blocks.slice(0, PODIUM_SIZE)} />}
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
      ) : grid.length > 0 && (
        <ul className="item-grid">
          {grid.map((b) => {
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
      {popular && <DailyChallenge />}
    </div>
  );
}

type Items = Awaited<ReturnType<typeof listBlocksPage>>["items"];

async function Podium({ items }: { items: Items }) {
  const records = await getPopularRecords(items.map((item) => item.id));
  return (
    <section className="stack" aria-labelledby="popular-title">
      <h2 id="popular-title">Most popular runs</h2>
      <ol className="podium">
        {items.map((item, index) => {
          const record = records.find((r) => r.blockId === item.id);
          return (
            <li key={item.id} className="item-tile podium-step">
              <div className="podium-rank">
                <Trophy size={18} aria-hidden /> #{index + 1}
                <span>{item.runCount} {item.runCount === 1 ? "submission" : "submissions"}</span>
              </div>
              <BlockImage src={item.imageUrl} name={item.name} />
              <div className="item-body">
                <h3><Link href={`/blocks/${item.id}`}>{item.name}</Link></h3>
                {record && (
                  <>
                    <div className="item-time-row">
                      <span className="time">{formatTime(record.timeMs)}</span>
                      <abbr className="wr-tag" title="World record">WR</abbr>
                    </div>
                    <span className="muted">by {displayName(record, record.playerName)}</span>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

const sampleTimes = [
  { runner: "BirchDash", ms: 48327 },
  { runner: "CaveSkip", ms: 51204 },
  { runner: "RedstoneFox", ms: 56790 },
];

function DailyChallenge() {
  return (
    <section className="daily" aria-labelledby="daily-title">
      <div className="stack">
        <h2 id="daily-title" className="row"><CalendarDays aria-hidden /> Daily challenge</h2>
        <div className="row">
          <BlockImage name="Golden Apple" src={null} size="lg" />
          <div className="stack-sm">
            <h3>Obtain a Golden Apple</h3>
            <p className="muted">Random seed</p>
          </div>
        </div>
      </div>
      <div className="stack-sm">
        <div className="row spread wrap">
          <h3>Today’s top 3</h3>
          <span className="muted">Preview · Sample times</span>
        </div>
        <ol>
          {sampleTimes.map(({ runner, ms }, index) => (
            <li key={runner} className="row">
              <strong>#{index + 1}</strong>
              <span className="grow">{runner}</span>
              <span className="time">{formatTime(ms)}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
