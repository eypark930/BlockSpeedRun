import { Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BlockImage } from "@/components/block-image";
import { getRecentWorldRecords } from "@/lib/queries";
import { displayName } from "@/lib/session";
import { formatDate, formatTime } from "@/lib/time";

export const metadata: Metadata = { title: "Feed" };

export default function FeedPage({ searchParams }: PageProps<"/feed">) {
  return (
    <div className="stack-lg">
      <section className="page-intro">
        <h1>World Records</h1>
        <p>The newest world records across every item.</p>
      </section>
      <Suspense fallback={<p className="muted">Loading world records…</p>}>
        <RecordList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function RecordList({ searchParams }: Pick<PageProps<"/feed">, "searchParams">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const records = await getRecentWorldRecords(q || undefined);

  return (
    <div className="stack">
      <form role="search" className="search" action="/feed">
        <Search aria-hidden size={18} />
        <label className="grow">
          <span className="sr-only">Search items</span>
          <input type="search" name="q" defaultValue={q} placeholder="Search items" />
        </label>
        <button type="submit" className="btn-primary">Search</button>
      </form>
      {records.length === 0 ? (
        <div className="panel"><p className="muted">No world records{q ? ` for “${q}”` : " yet"}.</p></div>
      ) : (
        <ul className="rows">
          {records.map((r) => (
            <li key={r.run_id} className="rank-row" style={{ gridTemplateColumns: "auto 1fr auto" }}>
              <BlockImage src={r.block_image_url} name={r.block_name} size="md" />
              <span className="stack-sm">
                <Link className="player" href={`/blocks/${r.block_id}`}>{r.block_name}</Link>
                <span className="faint">
                  {r.seed_type === "random" ? "Random Seed" : "Set Seed"} ·{" "}
                  {r.user_id ? (
                    <Link href={`/profile/${r.user_id}`}>{displayName({ username: r.username, name: r.user_name }, r.player_name)}</Link>
                  ) : (
                    r.player_name
                  )}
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
