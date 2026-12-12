import { Search, Trophy } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BlockImage } from "@/components/block-image";
import { playerHref } from "@/lib/player-link";
import { getRecentRuns } from "@/lib/queries";
import { displayName } from "@/lib/session";
import { formatDate, formatTime } from "@/lib/time";

export const metadata: Metadata = { title: "Feed" };

export default function FeedPage({ searchParams }: PageProps<"/feed">) {
  return (
    <div className="stack-lg">
      <section className="page-intro">
        <h1>Feed</h1>
        <p>The newest runs across every item. World records are marked in gold.</p>
      </section>
      <Suspense fallback={<p className="muted">Loading runs…</p>}>
        <RunList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function feedHref(q: string, wrOnly: boolean) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (wrOnly) params.set("show", "wr");
  const s = params.toString();
  return s ? `/feed?${s}` : "/feed";
}

async function RunList({ searchParams }: Pick<PageProps<"/feed">, "searchParams">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const wrOnly = sp.show === "wr";
  const runs = await getRecentRuns({ q: q || undefined, wrOnly });

  return (
    <div className="stack">
      <form role="search" className="search" action="/feed">
        <Search aria-hidden size={18} />
        <label className="grow">
          <span className="sr-only">Search items</span>
          <input type="search" name="q" defaultValue={q} placeholder="Search items" />
        </label>
        {wrOnly && <input type="hidden" name="show" value="wr" />}
        <button type="submit" className="btn-primary">Search</button>
      </form>
      <nav aria-label="Which runs" className="segmented" style={{ justifySelf: "start" }}>
        <Link href={feedHref(q, false)} aria-current={!wrOnly ? "true" : undefined}>All runs</Link>
        <Link href={feedHref(q, true)} aria-current={wrOnly ? "true" : undefined}>World records</Link>
      </nav>
      {runs.length === 0 ? (
        <div className="panel">
          <p className="muted">No {wrOnly ? "world records" : "runs"}{q ? ` for “${q}”` : " yet"}.</p>
        </div>
      ) : (
        <ul className="rows">
          {runs.map((r) => (
            <li
              key={r.run_id}
              className={`rank-row${r.is_wr ? " is-first" : ""}`}
              style={{ gridTemplateColumns: "auto 1fr auto" }}
            >
              <BlockImage src={r.block_image_url} name={r.block_name} size="md" />
              <span className="stack-sm">
                <span className="row wrap" style={{ gap: "0.5rem" }}>
                  <Link className="player" href={`/blocks/${r.block_id}`}>{r.block_name}</Link>
                  {r.is_wr ? (
                    <span className="badge badge-gold"><Trophy aria-hidden size={12} /> World record</span>
                  ) : null}
                </span>
                <span className="faint">
                  {r.seed_type === "random" ? "Random Seed" : "Set Seed"} ·{" "}
                  <Link className="link" href={playerHref(r.user_id, r.player_name)}>
                    {r.user_id ? displayName({ username: r.username, name: r.user_name }, r.player_name) : r.player_name}
                  </Link>
                  {" · "}{formatDate(new Date(r.created_at))}
                </span>
              </span>
              <Link href={`/runs/${r.run_id}`} className="time">{formatTime(r.time_ms)}</Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
