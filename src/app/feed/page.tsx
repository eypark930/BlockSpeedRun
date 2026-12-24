import { Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BlockImage } from "@/components/block-image";
import { FeedCurve } from "@/components/feed-curve";
import { RunTime } from "@/components/run-time";
import { playerHref } from "@/lib/player-link";
import { getRecentRuns, getRunStandings } from "@/lib/queries";
import { displayName, getCurrentUser } from "@/lib/session";
import { formatDate } from "@/lib/time";

export const metadata: Metadata = {
  title: "Feed",
  description: "The newest Minecraft speedruns on BlockSpeedRun, with world records marked.",
};

export default function FeedPage({ searchParams }: PageProps<"/feed">) {
  return (
    <div className="stack-lg">
      <section className="page-intro">
        <h1>Feed</h1>
        <p>The newest runs across every item and advancement. World records are marked in gold.</p>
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
  const [runs, me] = await Promise.all([getRecentRuns({ q: q || undefined, wrOnly }), getCurrentUser()]);
  // The World records tab has no curve: every run there beats everyone.
  const standings = wrOnly ? [] : await getRunStandings(runs.map((r) => r.run_id));

  return (
    <div className="stack">
      <form role="search" className="search" action="/feed">
        <Search aria-hidden size={18} />
        <label className="grow">
          <span className="sr-only">Search items and advancements</span>
          <input type="search" name="q" defaultValue={q} placeholder="Search items and advancements" />
        </label>
        {wrOnly && <input type="hidden" name="show" value="wr" />}
        <button type="submit" className="btn-primary">Search</button>
      </form>
      <nav aria-label="Which runs" className="segmented" style={{ justifySelf: "start" }}>
        <Link href={feedHref(q, false)} aria-current={!wrOnly ? "true" : undefined}>All runs</Link>
        <Link href={feedHref(q, true)} aria-current={wrOnly ? "true" : undefined}>World records</Link>
      </nav>
      {standings.length > 0 && (
        <section className="panel item-compare" aria-label="How the newest runs compare">
          <FeedCurve runs={runs} standings={standings} viewerId={me?.id ?? null} q={q} />
        </section>
      )}
      {runs.length === 0 ? (
        <div className="panel">
          <p className="muted">No {wrOnly ? "world records" : "runs"}{q ? ` for “${q}”` : " yet"}.</p>
        </div>
      ) : (
        <ul className="item-grid">
          {runs.map((r) => (
            <li key={r.run_id} className={`item-tile run-tile${r.is_wr ? " has-wr" : ""}`}>
              <BlockImage src={r.block_image_url} name={r.block_name} size="md" />
              <div className="item-body">
                <h2><Link href={`/blocks/${r.block_id}`}>{r.block_name}</Link></h2>
                <Link href={`/runs/${r.run_id}`} className="row-link">
                  <RunTime ms={r.time_ms} wr={r.is_tied_wr ? "tied" : Boolean(r.is_wr)} og={Boolean(r.is_og)} />
                </Link>
                <span className="item-meta">
                  by{" "}
                  <Link href={playerHref(r.user_id, r.player_name)}>
                    {r.user_id ? displayName({ username: r.username, name: r.user_name }, r.player_name) : r.player_name}
                  </Link>
                </span>
                <span className="item-meta">
                  {r.seed_type === "random" ? "Random Seed" : "Set Seed"} · {formatDate(new Date(r.created_at))}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
