import Link from "@/components/link";
import { BlockImage } from "@/components/block-image";
import { RunTime } from "@/components/run-time";
import type { RunStatus, SeedType } from "@/db/schema";
import { formatDate } from "@/lib/time";

type ObsoleteRun = {
  run: { id: string; timeMs: number; seedType: SeedType; createdAt: Date; status: RunStatus };
  block: { id: string; name: string; imageUrl: string | null };
};

/**
 * A player's runs they have since beaten on the same item and seed type, on their profile. They're
 * off the leaderboards but kept, in case the faster run is ever rejected.
 */
export function ObsoleteRuns({ runs, firstRunIds, own }: { runs: ObsoleteRun[]; firstRunIds: Set<string>; own: boolean }) {
  if (runs.length === 0) return null;
  return (
    <section className="stack" aria-labelledby="obsolete-heading">
      <h2 id="obsolete-heading">Obsolete runs <span className="faint">{runs.length}</span></h2>
      <p className="muted">
        Beaten by a faster run of {own ? "yours" : "theirs"} on the same leaderboard, so they&rsquo;re off the leaderboards. Each one
        goes back on if the run that beat it is rejected.
      </p>
      <ul className="rows">
        {runs.map(({ run, block }) => (
          <li key={run.id} className="rank-row is-obsolete" style={{ gridTemplateColumns: "auto 1fr auto" }}>
            <BlockImage src={block.imageUrl} name={block.name} size="sm" />
            <span className="stack-sm">
              <Link className="player" href={`/blocks/${block.id}`}>{block.name}</Link>
              <span className="faint">
                Obsolete · {formatDate(run.createdAt)} · {run.seedType === "random" ? "Random Seed" : "Set Seed"}
              </span>
            </span>
            <Link href={`/runs/${run.id}`} className="row-link"><RunTime ms={run.timeMs} og={firstRunIds.has(run.id)} /></Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
