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
    <div className="stack">
      <h1>World Records</h1>
      <p>Newest world record runs across all blocks</p>
      <Suspense fallback={<p>Loading world records…</p>}>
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
      <form role="search" className="row" action="/feed">
        <input type="search" name="q" defaultValue={q} placeholder="Search blocks..." aria-label="Search blocks" />
        <button type="submit">Search</button>
      </form>
      {records.length === 0 ? (
        <p>No world records{q ? ` for “${q}”` : " yet"}.</p>
      ) : (
        <ul className="stack">
          {records.map((r) => (
            <li key={r.run_id} className="row card">
              <BlockImage src={r.block_image_url} name={r.block_name} />
              <span className="stack">
                <Link href={`/blocks/${r.block_id}`}>{r.block_name}</Link>
                <small className="muted">{r.block_category}</small>
                <small>World Record ({r.seed_type === "random" ? "Random Seed" : "Set Seed"})</small>
              </span>
              <span className="stack">
                <Link href={`/runs/${r.run_id}`} className="time">{formatTime(r.time_ms)}</Link>
                <small>
                  {r.user_id ? (
                    <Link href={`/profile/${r.user_id}`}>{displayName({ username: r.username, name: r.user_name }, r.player_name)}</Link>
                  ) : (
                    r.player_name
                  )}
                  {" · "}{formatDate(new Date(r.created_at))}
                  {r.minecraft_version && ` · v${r.minecraft_version}`}
                </small>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
