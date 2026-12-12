import Link from "next/link";
import { Suspense } from "react";
import { BlockImage } from "@/components/block-image";
import { getSiteStats, listBlocks, listCategories } from "@/lib/queries";
import { formatTime } from "@/lib/time";

export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    <div className="stack">
      <section className="stack">
        <h1>Minecraft Item Speedruns</h1>
        <p>Race to obtain any Minecraft block or item. Submit your times, compete on leaderboards, and become the fastest.</p>
      </section>
      <Suspense fallback={<p>Loading blocks…</p>}>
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
    <div className="stack">
      <dl className="row">
        <div><dt>Blocks</dt><dd>{stats.blocks}</dd></div>
        <div><dt>Total Runs</dt><dd>{stats.runs}</dd></div>
      </dl>

      <form role="search" className="row" action="/">
        <label className="row">
          <span className="sr-only">Search blocks</span>
          <input type="search" name="q" defaultValue={q} placeholder="Search blocks..." />
        </label>
        {category && <input type="hidden" name="category" value={category} />}
        <button type="submit">Search</button>
      </form>

      <nav aria-label="Categories">
        <ul className="row wrap">
          {[{ id: "all", name: "" }, ...categories].map((c) => (
            <li key={c.id}>
              <Link href={tabHref(c.name)} aria-current={category === c.name ? "true" : undefined}>
                {c.name || "All"}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {blocks.length === 0 ? (
        <p>No blocks match{q ? ` “${q}”` : ""}.</p>
      ) : (
        <ul className="grid">
          {blocks.map((b) => (
            <li key={b.id} className="card stack">
              <BlockImage src={b.imageUrl} name={b.name} />
              <h2><Link href={`/blocks/${b.id}`}>{b.name}</Link></h2>
              <span className="time">{b.bestMs != null ? formatTime(b.bestMs) : "No runs yet"}</span>
              <span className="muted">{b.category}</span>
              <span className="muted">{b.runCount} {b.runCount === 1 ? "run" : "runs"}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
