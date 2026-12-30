import type { Metadata } from "next";
import Link from "@/components/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BlockImage } from "@/components/block-image";
import { ObsoleteRuns } from "@/components/obsolete-runs";
import { PlayerCurve } from "@/components/player-curve";
import { BadgeCounts } from "@/components/run-tags";
import { RunTime } from "@/components/run-time";
import { getNamedPlayerProfile, getPlayerStandings } from "@/lib/queries";
import { formatDate } from "@/lib/time";

/** A player known only by the name on their runs: imported runs and runs without an account. */

function decodeName(raw: string) {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export async function generateMetadata({ params }: PageProps<"/players/[name]">): Promise<Metadata> {
  const profile = await getNamedPlayerProfile(decodeName((await params).name));
  if (!profile) return { title: "Player not found" };
  const records = profile.worldRecordRunIds.size;
  return {
    title: profile.name,
    description: `${profile.name}'s Minecraft speedruns: ${records} world ${records === 1 ? "record" : "records"} from ${profile.runs.length} ${profile.runs.length === 1 ? "run" : "runs"}.`,
  };
}

export default function NamedPlayerPage(props: PageProps<"/players/[name]">) {
  return (
    <Suspense fallback={<p className="muted">Loading player…</p>}>
      <NamedPlayer {...props} />
    </Suspense>
  );
}

async function NamedPlayer({ params }: Pick<PageProps<"/players/[name]">, "params">) {
  const [profile, standings] = await Promise.all([getNamedPlayerProfile(decodeName((await params).name)), getPlayerStandings()]);
  if (!profile) notFound();
  const { name, runs, obsoleteRuns, worldRecordRunIds, tiedRecordRunIds, firstRunIds } = profile;

  // Personal best per item and seed type.
  const bests = new Map<string, (typeof runs)[number]>();
  for (const r of runs) {
    const key = `${r.block.id}:${r.run.seedType}`;
    const cur = bests.get(key);
    if (!cur || r.run.timeMs < cur.run.timeMs) bests.set(key, r);
  }

  return (
    <div className="stack-lg">
      <header className="item-hero">
        <span className="avatar" aria-hidden>{name.slice(0, 1).toUpperCase()}</span>
        <div className="stack-sm grow">
          <h1>{name}</h1>
          <p className="faint">Runs submitted under this name. It isn&rsquo;t linked to an account yet.</p>
          {worldRecordRunIds.size + firstRunIds.size > 0 && (
            <div className="row wrap">
              <BadgeCounts records={worldRecordRunIds.size} firsts={firstRunIds.size} />
            </div>
          )}
        </div>
      </header>

      <dl className="stats">
        <div><dt>World records</dt><dd>{worldRecordRunIds.size}</dd></div>
        <div><dt>Runs</dt><dd>{runs.length}</dd></div>
        <div><dt>Items</dt><dd>{new Set(runs.map((r) => r.block.id)).size}</dd></div>
      </dl>

      <section className="panel item-compare" aria-label="How this player compares">
        <PlayerCurve standings={standings} for={{ kind: "profile", playerKey: `name:${name.toLowerCase()}`, own: false }} />
      </section>

      <section className="stack" aria-labelledby="bests-heading">
        <h2 id="bests-heading">Personal bests</h2>
        <ul className="item-grid">
          {[...bests.values()].map(({ run, block }) => (
            <li key={`${block.id}:${run.seedType}`} className={`item-tile${worldRecordRunIds.has(run.id) ? " has-wr" : ""}`}>
              <BlockImage src={block.imageUrl} name={block.name} size="md" />
              <div className="item-body">
                <h2><Link href={`/runs/${run.id}`}>{block.name}</Link></h2>
                <RunTime ms={run.timeMs} wr={tiedRecordRunIds.has(run.id) ? "tied" : worldRecordRunIds.has(run.id)} og={firstRunIds.has(run.id)} />
                <span className="item-meta">{run.seedType === "random" ? "Random Seed" : "Set Seed"}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="stack" aria-labelledby="recent-heading">
        <h2 id="recent-heading">Recent runs</h2>
        <ul className="rows">
          {runs.slice(0, 20).map(({ run, block }) => (
            <li key={run.id} className="rank-row" style={{ gridTemplateColumns: "auto 1fr auto" }}>
              <BlockImage src={block.imageUrl} name={block.name} size="sm" />
              <span className="stack-sm">
                <Link className="player" href={`/blocks/${block.id}`}>{block.name}</Link>
                <span className="faint">{formatDate(run.createdAt)} · {run.seedType === "random" ? "Random Seed" : "Set Seed"}</span>
              </span>
              <Link href={`/runs/${run.id}`} className="row-link"><RunTime ms={run.timeMs} wr={tiedRecordRunIds.has(run.id) ? "tied" : worldRecordRunIds.has(run.id)} og={firstRunIds.has(run.id)} /></Link>
            </li>
          ))}
        </ul>
      </section>

      <ObsoleteRuns runs={obsoleteRuns} firstRunIds={firstRunIds} own={false} />
    </div>
  );
}
