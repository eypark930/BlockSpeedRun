import { ChevronRight, Trophy } from "lucide-react";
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
  return { title: b ? `${b.name} Leaderboard` : "Item not found" };
}

export default function BlockPage(props: PageProps<"/blocks/[id]">) {
  return (
    <Suspense fallback={<p className="muted">Loading leaderboard…</p>}>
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
  const seedLabel = seedType === "random" ? "Random Seed" : "Set Seed";

  return (
    <div className="stack-lg">
      <div className="stack">
        <nav className="breadcrumb" aria-label="Breadcrumb">
          <Link href="/">All items</Link>
          {b.category && (
            <>
              <ChevronRight aria-hidden size={14} />
              <Link href={`/?category=${encodeURIComponent(b.category)}`}>{b.category}</Link>
            </>
          )}
        </nav>

        <header className="item-hero">
          <BlockImage src={b.imageUrl} name={b.name} size="lg" />
          <div className="stack-sm grow">
            <h1>{b.name}</h1>
            {b.description && <p className="muted">{b.description}</p>}
            <p className="faint">{runs.length} {seedLabel.toLowerCase()} {runs.length === 1 ? "run" : "runs"}</p>
          </div>
          {wr && (
            <div className="wr-panel">
              <span className="label"><Trophy aria-hidden size={15} /> World record · {seedLabel}</span>
              <Link href={`/runs/${wr.run_id}`} className="time time-lg">{formatTime(wr.time_ms)}</Link>
              <span className="muted">
                by{" "}
                {wr.user_id ? (
                  <Link className="player" href={`/profile/${wr.user_id}`}>
                    {displayName({ username: wr.username, name: wr.user_name }, wr.player_name)}
                  </Link>
                ) : (
                  <span className="player">{wr.player_name}</span>
                )}
              </span>
            </div>
          )}
        </header>
      </div>

      <div className="row wrap spread">
        <SeedTabs basePath={`/blocks/${b.id}`} current={seedType} />
        <div className="row">
          {me?.role === "admin" && <Link className="btn btn-ghost" href={`/admin/blocks?edit=${b.id}`}>Edit item</Link>}
          {!me && (
            <Link className="btn btn-primary" href={`/login?next=${encodeURIComponent(`/blocks/${b.id}`)}`}>Log in to submit a run</Link>
          )}
        </div>
      </div>

      {me && (
        <details className="panel disclosure">
          <summary><ChevronRight aria-hidden size={18} /> Submit a run</summary>
          <ActionForm action={submitRun} submitLabel="Submit run" successMessage="Run submitted! It's on the leaderboard now." resetOnSuccess>
            <input type="hidden" name="blockId" value={b.id} />
            <fieldset>
              <legend>Your time</legend>
              <div className="time-inputs">
                <label>Hours<input type="number" name="hours" min={0} inputMode="numeric" placeholder="0" /></label>
                <label>Minutes<input type="number" name="minutes" min={0} max={59} inputMode="numeric" placeholder="0" /></label>
                <label>Seconds<input type="number" name="seconds" min={0} max={59} inputMode="numeric" placeholder="0" /></label>
                <label>Milliseconds<input type="number" name="milliseconds" min={0} max={999} inputMode="numeric" placeholder="000" /></label>
              </div>
            </fieldset>
            <div className="form-grid">
              <label>Video link<input type="url" name="videoUrl" required placeholder="https://youtube.com/watch?v=…" /></label>
              <label>Minecraft version<input name="minecraftVersion" placeholder="1.16.1" /></label>
              <label>
                Seed type
                <select name="seedType" defaultValue={seedType}>
                  <option value="random">Random Seed</option>
                  <option value="set">Set Seed</option>
                </select>
              </label>
              <label>Seed<input name="seed" placeholder="Optional for random seeds" /></label>
            </div>
            <label>Notes<textarea name="notes" rows={3} placeholder="Anything reviewers should know" /></label>
          </ActionForm>
        </details>
      )}

      <section className="stack" aria-labelledby="board-heading">
        <h2 id="board-heading">Leaderboard</h2>
        {runs.length === 0 ? (
          <div className="panel stack-sm">
            <p><strong>No {seedLabel.toLowerCase()} runs yet.</strong></p>
            <p className="muted">Submit the first one and the world record is yours.</p>
          </div>
        ) : (
          <ol className="rows">
            {runs.map(({ run, player }, i) => (
              <li key={run.id} className={`rank-row no-slot${i === 0 ? " is-first" : ""}`}>
                <span className="rank">{i === 0 ? <Trophy aria-label="1st" size={18} /> : i + 1}</span>
                <span className="stack-sm">
                  {player ? (
                    <Link className="player" href={`/profile/${player.id}`}>{displayName(player)}</Link>
                  ) : (
                    <span className="player">{run.playerName}</span>
                  )}
                  <span className="faint">
                    {formatDate(run.createdAt)}
                    {run.minecraftVersion && ` · ${run.minecraftVersion}`}
                  </span>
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
