import { Search } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { BiomePanorama } from "@/components/biome-panorama";
import { BlockImage } from "@/components/block-image";
import { getSiteStats, listBlocks, listCategories } from "@/lib/queries";
import { formatTime } from "@/lib/time";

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

  const [stats, categories, blocks] = await Promise.all([
    getSiteStats(),
    listCategories(),
    listBlocks({ q: q || undefined, category: category || undefined }),
  ]);

  const tabHref = (cat: string) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (cat) params.set("category", cat);
    const s = params.toString();
    return s ? `/?${s}` : "/";
  };

  return (
    <div className="stack-lg">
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
          {stats.blocks.toLocaleString()} items · {stats.runs.toLocaleString()} runs
        </p>
        <nav aria-label="Categories" className="tabs">
          {[{ id: "all", name: "" }, ...categories].map((c) => (
            <Link key={c.id} className="tab" href={tabHref(c.name)} aria-current={category === c.name ? "true" : undefined}>
              {c.name || "All"}
            </Link>
          ))}
        </nav>
      </div>

      {blocks.length === 0 ? (
        <div className="panel stack-sm">
          <h2>No items match{q ? ` “${q}”` : ""}</h2>
          <p className="muted">Try a shorter search, or pick another category.</p>
        </div>
      ) : (
        <ul className="item-grid">
          {blocks.map((b) => (
            <li key={b.id} className="item-tile">
              <BlockImage src={b.imageUrl} name={b.name} size="md" />
              <div className="stack-sm">
                <h2><Link href={`/blocks/${b.id}`}>{b.name}</Link></h2>
                {b.bestMs != null ? (
                  <span className="time">{formatTime(b.bestMs)}</span>
                ) : (
                  <span className="no-time">No runs yet</span>
                )}
                <span className="faint">
                  {b.category || "Uncategorized"} · {b.runCount} {b.runCount === 1 ? "run" : "runs"}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
