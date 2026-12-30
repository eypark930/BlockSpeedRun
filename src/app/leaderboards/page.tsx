import { Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/link";
import { Suspense } from "react";
import { ItemTile } from "@/components/item-tile";
import { Pager } from "@/components/pager";
import { PlayerCurve } from "@/components/player-curve";
import { SeedTabs, parseSeedType } from "@/components/seed-tabs";
import type { SeedType } from "@/db/schema";
import { getPlayerStandings, getSiteStats, listBlocksPage, listCategories } from "@/lib/queries";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Leaderboards",
  description: "Every Minecraft block, item and advancement with its speedrun world record. Pick one to beat, or take an open record.",
};

/** Items per page: divides evenly into rows of 2, 3, 4, 5 or 6 tiles. */
const PAGE_SIZE = 60;

export default function LeaderboardsPage({ searchParams }: PageProps<"/leaderboards">) {
  return (
    <div className="stack-lg">
      <section className="page-intro">
        <h1>Leaderboards</h1>
        <p>Every Minecraft block, item and advancement with its world record. Pick one to see its leaderboard, or take an open record.</p>
      </section>
      <Suspense fallback={<p className="muted">Loading leaderboards…</p>}>
        <ItemBrowser searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function param(value: string | string[] | undefined) {
  return typeof value === "string" ? value.trim() : "";
}

async function ItemBrowser({ searchParams }: Pick<PageProps<"/leaderboards">, "searchParams">) {
  const sp = await searchParams;
  const q = param(sp.q);
  const category = param(sp.category);
  const seedType = parseSeedType(sp.seed);
  const requestedPage = Number(param(sp.page)) || 1;

  const [stats, categories, result, standings, me] = await Promise.all([
    getSiteStats(),
    listCategories(),
    listBlocksPage({ q: q || undefined, category: category || undefined, seedType, page: requestedPage, pageSize: PAGE_SIZE }),
    // The curve follows the seed tab and category, and isn't shown with search results.
    q ? [] : getPlayerStandings(seedType, category || undefined),
    getCurrentUser(),
  ]);
  const { items, total, page, pages } = result;

  const listHref = ({ cat = category, p = 1, seed = seedType, hash = "" }: { cat?: string; p?: number; seed?: SeedType; hash?: string }) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (cat) params.set("category", cat);
    if (seed === "set") params.set("seed", seed);
    if (p > 1) params.set("page", String(p));
    return params.size ? `/leaderboards?${params}${hash}` : `/leaderboards${hash}`;
  };
  const blockHref = (id: string) => `/blocks/${id}${seedType === "set" ? "?seed=set" : ""}`;
  const tabs = [
    { key: "all", label: "All", href: listHref({ cat: "" }), current: !category },
    ...categories.map((c) => ({ key: c.id, label: c.name, href: listHref({ cat: c.name }), current: category === c.name })),
  ];
  const first = (page - 1) * PAGE_SIZE + 1;
  const last = first + items.length - 1;
  const summary =
    pages > 1
      ? `${first.toLocaleString()}–${last.toLocaleString()} of ${total.toLocaleString()} leaderboards`
      : `${total.toLocaleString()} ${total === 1 ? "leaderboard" : "leaderboards"}`;

  return (
    <div id="items" className="stack-lg">
      <div className="stack">
        <div className="row wrap spread">
          <form role="search" className="search grow" action="/leaderboards">
            <Search aria-hidden size={18} />
            <label className="grow">
              <span className="sr-only">Search items and advancements</span>
              <input type="search" name="q" defaultValue={q} placeholder="Search items and advancements" />
            </label>
            {category && <input type="hidden" name="category" value={category} />}
            {seedType === "set" && <input type="hidden" name="seed" value={seedType} />}
            <button type="submit" className="btn-primary">Search</button>
          </form>
          <SeedTabs
            basePath="/leaderboards"
            current={seedType}
            hrefs={{ random: listHref({ seed: "random" }), set: listHref({ seed: "set" }) }}
            scroll={false}
          />
        </div>
        <p className="faint">
          {stats.items.toLocaleString()} items · {stats.advancements.toLocaleString()} advancements · {stats.runs.toLocaleString()} {stats.runs === 1 ? "submission" : "submissions"}
        </p>
        <nav aria-label="Categories" className="tabs">
          {tabs.map((t) => (
            <Link key={t.key} className="tab" href={t.href} aria-current={t.current ? "true" : undefined}>
              {t.label}
            </Link>
          ))}
        </nav>
      </div>

      {standings.length > 0 && (
        <section className="panel item-compare" aria-label="How you compare">
          <PlayerCurve
            standings={standings}
            for={{
              kind: "board",
              viewerId: me?.id ?? null,
              scope: `${category ? `in ${category} ` : ""}on ${seedType === "set" ? "Set Seed" : "Random Seed"}`,
            }}
          />
        </section>
      )}

      {items.length === 0 ? (
        <div className="panel stack-sm">
          <h2>Nothing matches{q ? ` “${q}”` : ""}</h2>
          <p className="muted">Try a shorter search, or pick another category.</p>
        </div>
      ) : (
        <ul className="item-grid">
          {items.map((b) => (
            <ItemTile key={b.id} item={b} href={blockHref(b.id)} />
          ))}
        </ul>
      )}
      {items.length > 0 && <Pager page={page} pages={pages} href={(p) => listHref({ p, hash: "#items" })} summary={summary} />}
    </div>
  );
}
