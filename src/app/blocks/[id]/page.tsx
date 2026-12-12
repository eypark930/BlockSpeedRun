import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { submitRun } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { BlockImage } from "@/components/block-image";
import { SeedTabs, parseSeedType } from "@/components/seed-tabs";
import { getBlock, getBlockLeaderboard, getBlockWorldRecords } from "@/lib/queries";
import { displayName, getCurrentUser } from "@/lib/session";
import { formatDate, formatTime } from "@/lib/time";

export async function generateMetadata({ params }: PageProps<"/blocks/[id]">): Promise<Metadata> {
  const b = await getBlock((await params).id);
  return { title: b ? `${b.name} Leaderboard` : "Block not found" };
}

export default function BlockPage(props: PageProps<"/blocks/[id]">) {
  return (
    <Suspense fallback={<p>Loading leaderboard…</p>}>
      <BlockLeaderboard {...props} />
    </Suspense>
  );
}

async function BlockLeaderboard({ params, searchParams }: PageProps<"/blocks/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const seedType = parseSeedType(sp.seed);
  const [b, records, runs, me] = await Promise.all([
    getBlock(id),
    getBlockWorldRecords(id),
    getBlockLeaderboard(id, seedType),
    getCurrentUser(),
  ]);
  if (!b) notFound();
  const wr = records[seedType];

  return (
    <div className="stack">
      <nav className="row" aria-label="Breadcrumb">
        <Link href="/">All Blocks</Link>
        {b.category && <Link href={`/?category=${encodeURIComponent(b.category)}`}>{b.category}</Link>}
      </nav>

      <header className="row">
        <BlockImage src={b.imageUrl} name={b.name} size={64} />
        <div className="stack">
          <h1>{b.name}</h1>
          {b.description && <p>{b.description}</p>}
          <p className="muted">{runs.length} {runs.length === 1 ? "run" : "runs"}</p>
          {wr && (
            <p>
              WR: <Link href={`/runs/${wr.run_id}`} className="time">{formatTime(wr.time_ms)}</Link> by{" "}
              {wr.user_id ? (
                <Link href={`/profile/${wr.user_id}`}>{displayName({ username: wr.username, name: wr.user_name }, wr.player_name)}</Link>
              ) : (
                wr.player_name
              )}
            </p>
          )}
        </div>
        {me?.role === "admin" && <Link href={`/admin/blocks?edit=${b.id}`}>Edit block</Link>}
      </header>

      <SeedTabs basePath={`/blocks/${b.id}`} current={seedType} />

      <section className="stack" aria-labelledby="submit-heading">
        {me ? (
          <details>
            <summary id="submit-heading">Submit a run</summary>
            <ActionForm action={submitRun} submitLabel="Submit run" successMessage="Run submitted!" resetOnSuccess>
              <input type="hidden" name="blockId" value={b.id} />
              <fieldset className="row wrap">
                <legend>Time</legend>
                <label>Hours<input type="number" name="hours" min={0} inputMode="numeric" /></label>
                <label>Minutes<input type="number" name="minutes" min={0} max={59} inputMode="numeric" /></label>
                <label>Seconds<input type="number" name="seconds" min={0} max={59} inputMode="numeric" /></label>
                <label>Milliseconds<input type="number" name="milliseconds" min={0} max={999} inputMode="numeric" /></label>
              </fieldset>
              <label>Video URL *<input type="url" name="videoUrl" required placeholder="https://youtube.com/..." /></label>
              <label>Minecraft version<input name="minecraftVersion" placeholder="1.16.1" /></label>
              <label>
                Seed type
                <select name="seedType" defaultValue={seedType}>
                  <option value="random">Random Seed</option>
                  <option value="set">Set Seed</option>
                </select>
              </label>
              <label>Seed<input name="seed" /></label>
              <label>Notes<textarea name="notes" rows={3} /></label>
            </ActionForm>
          </details>
        ) : (
          <Link id="submit-heading" href={`/login?next=${encodeURIComponent(`/blocks/${b.id}`)}`}>Login to Submit</Link>
        )}
      </section>

      <section className="stack" aria-labelledby="board-heading">
        <h2 id="board-heading">Leaderboard</h2>
        {runs.length === 0 ? (
          <p>No {seedType === "random" ? "random seed" : "set seed"} runs yet. Be the first!</p>
        ) : (
          <ol className="stack">
            {runs.map(({ run, player }, i) => (
              <li key={run.id} className="row card">
                <span>#{i + 1}</span>
                <span className="stack">
                  {player ? <Link href={`/profile/${player.id}`}>{displayName(player)}</Link> : <span>{run.playerName}</span>}
                  <small className="muted">
                    {formatDate(run.createdAt)}
                    {run.minecraftVersion && ` · v${run.minecraftVersion}`}
                    {` · ${run.seedType === "random" ? "Random Seed" : "Set Seed"}`}
                  </small>
                </span>
                <Link href={`/runs/${run.id}`} className="time">{formatTime(run.timeMs)}</Link>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
