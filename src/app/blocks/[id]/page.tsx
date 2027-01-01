import { ChevronRight, Trophy } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { submitRun } from "@/app/actions";
import { RunForm } from "@/components/run-form";
import { BlockImage } from "@/components/block-image";
import { CompareCurve } from "@/components/compare-curve";
import { RunTime } from "@/components/run-time";
import { SeedTabs, parseSeedType } from "@/components/seed-tabs";
import { goalNoun, goalVerb } from "@/lib/advancements";
import { getBlock, getBlockLeaderboard, getBlockWorldRecords, getFirstRunId } from "@/lib/queries";
import { sharedPlaces } from "@/lib/places";
import { playerHref } from "@/lib/player-link";
import { getOpenChallenge } from "@/lib/referrals";
import { displayName, getCurrentUser } from "@/lib/session";
import { formatDate, formatTime } from "@/lib/time";

export async function generateMetadata({ params }: PageProps<"/blocks/[id]">): Promise<Metadata> {
  const { id } = await params;
  const [b, records] = await Promise.all([getBlock(id), getBlockWorldRecords(id)]);
  if (!b) return { title: "Leaderboard not found" };
  const wr = records.random ?? records.set;
  const holder = wr && displayName({ username: wr.username, name: wr.user_name }, wr.player_name);
  return {
    title: `${b.name} Leaderboard`,
    description: wr
      ? `The fastest way to ${goalVerb(b).toLowerCase()} ${b.name} in Minecraft: ${formatTime(wr.time_ms)} by ${holder} (${wr.seed_type} seed). Watch the run and try to beat it.`
      : `No one holds the speedrun record for ${b.advancementId ? "completing" : "getting"} ${b.name} in Minecraft yet. Submit the first run and it's yours.`,
  };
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
  const [b, records, runs, firstRunId, me] = await Promise.all([
    getBlock(id),
    getBlockWorldRecords(id),
    getBlockLeaderboard(id, seedType),
    getFirstRunId(id, seedType),
    getCurrentUser(),
  ]);
  if (!b) notFound();
  const wr = records[seedType];
  const places = sharedPlaces(runs.map(({ run }) => run.timeMs));
  // The friend's challenge that brought them here, until they've beaten it.
  const challenge = await getOpenChallenge(b.id, seedType, me?.id);
  const myBest = me ? runs.find(({ run }) => run.userId === me.id)?.run.timeMs : undefined;
  const toBeat = challenge && (myBest === undefined || myBest >= challenge.run.timeMs) ? challenge : null;
  const seedLabel = seedType === "random" ? "Random Seed" : "Set Seed";
  // Each player's best run, for the "how you compare" curve. The leaderboard is fastest first,
  // so a player's first run in it is their best (players without an account go by their name).
  const seen = new Set<string>();
  const runners = runs.flatMap(({ run, player }) => {
    const key = run.userId ?? `name:${run.playerName.toLowerCase()}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return [
      {
        runId: run.id,
        timeMs: run.timeMs,
        name: player ? displayName(player) : run.playerName,
        you: me !== null && run.userId === me.id,
      },
    ];
  });

  return (
    <div className="stack-lg">
      <div className="stack">
        <nav className="breadcrumb" aria-label="Breadcrumb">
          <Link href="/leaderboards">All leaderboards</Link>
          {b.category && (
            <>
              <ChevronRight aria-hidden size={14} />
              <Link href={`/leaderboards?category=${encodeURIComponent(b.category)}`}>{b.category}</Link>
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
              <Link href={`/runs/${wr.run_id}`} className="wr-time">
                <RunTime ms={wr.time_ms} />
              </Link>
              <span className="muted">
                by{" "}
                {wr.user_id ? (
                  <Link className="player" href={`/profile/${wr.user_id}`}>
                    {displayName({ username: wr.username, name: wr.user_name }, wr.player_name)}
                  </Link>
                ) : (
                  <Link className="player" href={playerHref(null, wr.player_name)}>{wr.player_name}</Link>
                )}
              </span>
            </div>
          )}
        </header>
      </div>

      {toBeat && (
        <p className="panel">
          <Link className="player" href={`/profile/${toBeat.player.id}`}>{displayName(toBeat.player)}</Link> challenged you to beat{" "}
          <Link className="link" href={`/runs/${toBeat.run.id}`}>{formatTime(toBeat.run.timeMs)}</Link> on {seedLabel}.
        </p>
      )}

      <div className="row wrap spread">
        <SeedTabs basePath={`/blocks/${b.id}`} current={seedType} />
        <div className="row">
          {me?.role === "admin" && <Link className="btn btn-ghost" href={`/admin/blocks?edit=${b.id}`}>Edit {goalNoun(b)}</Link>}
          {!me && (
            <Link className="btn btn-primary" rel="nofollow" href={`/login?next=${encodeURIComponent(`/blocks/${b.id}`)}`}>Log in to submit a run</Link>
          )}
        </div>
      </div>

      {me && (
        <details className="panel disclosure">
          <summary><ChevronRight aria-hidden size={18} /> Submit a run</summary>
          <p className="muted">
            Your run goes on the leaderboard straight away. Check the <Link className="link" href="/rules">rules</Link> first:
            runs that break them can be reported and removed.
          </p>
          <RunForm action={submitRun} blockId={b.id} goal={b} seedType={seedType} submitLabel="Submit run" />
        </details>
      )}

      {runners.length > 0 && (
        <section className="panel item-compare" aria-label={`How you compare on ${seedLabel}`}>
          <CompareCurve id="item" period="all" runners={runners} signedIn={me !== null} />
        </section>
      )}

      <section className="stack" aria-labelledby="board-heading">
        <h2 id="board-heading">Leaderboard</h2>
        {runs.length === 0 ? (
          <div className="panel stack-sm">
            <p><strong>No {seedLabel.toLowerCase()} runs yet.</strong></p>
            <p className="muted">Submit the first one and the world record is yours.</p>
          </div>
        ) : (
          <ol className="rows board">
            {runs.map(({ run, player }, i) => (
              <li key={run.id} className="rank-row no-slot" data-place={places[i]}>
                <span className="rank">{places[i] === 1 ? <Trophy aria-label="1st" size={18} /> : places[i]}</span>
                <span className="stack-sm">
                  {player ? (
                    <Link className="player" href={`/profile/${player.id}`}>{displayName(player)}</Link>
                  ) : (
                    <Link className="player" href={playerHref(null, run.playerName)}>{run.playerName}</Link>
                  )}
                  <span className="faint">
                    {formatDate(run.createdAt)}
                    {run.minecraftVersion && ` · ${run.minecraftVersion}`}
                  </span>
                </span>
                <Link href={`/runs/${run.id}`} className="row-link">
                  <RunTime ms={run.timeMs} wr={places[i] === 1 && (i === 0 || "tied")} og={run.id === firstRunId} />
                </Link>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
