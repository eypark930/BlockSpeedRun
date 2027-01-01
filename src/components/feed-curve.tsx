import Link from "@/components/link";
import { BellCurve, type CurveScale } from "@/components/compare-curve";
import { displayName } from "@/lib/session";
import { formatTime } from "@/lib/time";

/*
 * The Feed's curve: how the newest runs place. Each run in the feed is plotted by the share of
 * other runners it beats on its own item and seed type (each player's best, ties count half). When
 * the viewer has a run in the feed, their newest one is marked, and the runs it placed better than
 * are shaded.
 */

const SHARE_SCALE: CurveScale = { lowerIsBetter: false, log: false, minSpread: 0.05 };

const pct = (share: number) => Math.floor(share * 100);

export type FeedCurveRun = {
  run_id: string;
  block_name: string;
  time_ms: number;
  player_name: string;
  user_id: string | null;
  username: string | null;
  user_name: string | null;
};

export function FeedCurve({
  runs,
  standings,
  viewerId,
  q,
}: {
  /** The feed's runs, newest first. */
  runs: FeedCurveRun[];
  standings: { run_id: string; slower: number; ties: number; others: number }[];
  viewerId: string | null;
  /** The feed's search, if any. */
  q: string;
}) {
  const byId = new Map(standings.map((s) => [s.run_id, (s.slower + s.ties / 2) / s.others]));
  const placed = runs.flatMap((r) => {
    const share = byId.get(r.run_id);
    return share === undefined ? [] : [{ run: r, share }];
  });
  if (placed.length === 0) return null;

  const mine = (viewerId && placed.find((p) => p.run.user_id === viewerId)) || null;
  const others = placed.filter((p) => p !== mine);
  const shares = placed.map((p) => p.share).sort((a, b) => a - b);
  const median = shares[Math.floor((shares.length - 1) / 2)];
  const which = `${placed.length === 1 ? "run" : "runs"}${q ? ` for “${q}”` : ""}`;

  let headline: React.ReactNode;
  let ahead: number | null = null;
  if (mine) {
    const below = others.filter((p) => p.share < mine.share).length;
    const ties = others.filter((p) => p.share === mine.share).length;
    ahead = others.length ? pct((below + ties / 2) / others.length) : null;
    headline = (
      <>
        Your newest run beats <strong className="daily-percent-value">{pct(mine.share)}%</strong> of runners on {mine.run.block_name}
      </>
    );
  } else if (viewerId) {
    headline = <>Submit a run to see where it lands among the newest runs.</>;
  } else {
    headline = (
      <>
        <Link href="/login">Log in</Link> and submit a run to see where it lands among the newest runs.
      </>
    );
  }

  return (
    <div className="daily-compare">
      <div className="stack-sm">
        <h3 className="daily-top-title">How the newest {which} compare</h3>
        <p className="daily-percent">{headline}</p>
        {ahead !== null && (
          <p className="daily-compare-ahead">
            It placed better than <strong>{ahead}%</strong> of the newest runs
          </p>
        )}
        <p className="faint daily-compare-summary">
          {placed.length === runs.length
            ? `${placed.length} newest ${which}`
            : `${placed.length} of the ${runs.length} newest runs${q ? ` for \u201c${q}\u201d` : ""} have other runners to compare with`}{" "}
          · the median beats {pct(median)}% of runners on its leaderboard
        </p>
      </div>
      <BellCurve
        id="feed"
        scale={SHARE_SCALE}
        tag="Your run"
        worse="Beats fewer"
        better="Beats more"
        label={
          mine
            ? `The newest runs on a curve by the share of runners each beats on its leaderboard. Your newest run beats ${pct(mine.share)}% on ${mine.run.block_name}.`
            : `The newest runs on a curve by the share of runners each beats on its leaderboard, ${placed.length} runs.`
        }
        marks={placed.map((p) => ({
          key: p.run.run_id,
          value: p.share,
          title: `${p === mine ? "Your run" : p.run.user_id ? displayName({ username: p.run.username, name: p.run.user_name }, p.run.player_name) : p.run.player_name} · ${p.run.block_name} ${formatTime(p.run.time_ms)} · beats ${pct(p.share)}%`,
          marked: p === mine,
        }))}
      />
    </div>
  );
}
