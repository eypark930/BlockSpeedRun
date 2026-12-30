import { ChevronLeft, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/link";
import { Suspense } from "react";
import { submitRun } from "@/app/actions";
import { BlockImage } from "@/components/block-image";
import { RunForm } from "@/components/run-form";
import { parseSeedType } from "@/components/seed-tabs";
import { goalNoun } from "@/lib/advancements";
import { runFromLink, submitPath } from "@/lib/mod-run";
import { getBlock, getBlockWorldRecords, listBlocksPage } from "@/lib/queries";
import { requireUser } from "@/lib/session";
import { formatTime } from "@/lib/time";

export const metadata: Metadata = {
  title: "Submit a run",
  description: "Submit your Minecraft speedrun. It goes on the leaderboard straight away.",
};

export default function SubmitPage({ searchParams }: PageProps<"/submit">) {
  return (
    <div className="stack-lg" style={{ maxWidth: "52rem" }}>
      <section className="page-intro">
        <h1>Submit a run</h1>
        <p>Pick the item you got or the advancement you completed, then enter your time and video. Your run goes live on the leaderboard straight away.</p>
      </section>
      <Suspense fallback={<p className="muted">Loading…</p>}>
        <SubmitFlow searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function SubmitFlow({ searchParams }: Pick<PageProps<"/submit">, "searchParams">) {
  const sp = await searchParams;
  const itemId = typeof sp.item === "string" ? sp.item : "";
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  await requireUser(itemId ? submitPath(sp) : `/submit${q ? `?q=${encodeURIComponent(q)}` : ""}`);

  const item = itemId ? await getBlock(itemId) : null;
  if (item) {
    const seedType = parseSeedType(sp.seed);
    const run = runFromLink(sp, seedType);
    const records = await getBlockWorldRecords(item.id);
    return (
      <div className="stack">
        <Link className="breadcrumb" href="/submit"><ChevronLeft aria-hidden size={14} /> Choose a different {goalNoun(item)}</Link>
        <div className="panel stack">
          <div className="row">
            <BlockImage src={item.imageUrl} name={item.name} size="md" />
            <div className="stack-sm grow">
              <h2><Link href={`/blocks/${item.id}`}>{item.name}</Link></h2>
              <span className="faint">
                World records: random seed {records.random ? formatTime(records.random.time_ms) : "none yet"} · set seed{" "}
                {records.set ? formatTime(records.set.time_ms) : "none yet"}
              </span>
            </div>
          </div>
          <p className="muted">
            Not sure about something? Read the <Link className="link" href="/rules">rules</Link>.
          </p>
          {run.timeMs !== undefined && (
            <p role="status" className="notice notice-success">Your run from the mod is filled in. Check it, then add your video.</p>
          )}
          <RunForm action={submitRun} blockId={item.id} goal={item} run={run} seedType={seedType} submitLabel="Submit run" />
        </div>
      </div>
    );
  }

  const { items, total } = await listBlocksPage({ q: q || undefined, page: 1, pageSize: 30 });
  return (
    <div className="stack">
      <form role="search" className="search" action="/submit">
        <Search aria-hidden size={18} />
        <input type="search" name="q" defaultValue={q} placeholder="Search for an item or advancement, e.g. Diamond Block" aria-label="Search items and advancements" autoFocus />
        <button type="submit" className="btn-primary">Search</button>
      </form>
      <p className="faint">
        {q ? `${total} ${total === 1 ? "match" : "matches"} for “${q}”` : "The most-run items and advancements. Search to find any of them."}
        {total > items.length && ` Showing the first ${items.length}.`}
      </p>
      {items.length === 0 ? (
        <div className="panel"><p className="muted">Nothing matches that search. Try a shorter name.</p></div>
      ) : (
        <ul className="pick-list">
          {items.map((b) => (
            <li key={b.id}>
              <Link href={`/submit?item=${b.id}`} className="pick">
                <BlockImage src={b.imageUrl} name={b.name} size="sm" />
                <span className="grow">{b.name}</span>
                <span className="faint">{b.bestMs != null ? `Best ${formatTime(b.bestMs)}` : "No runs yet"}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
