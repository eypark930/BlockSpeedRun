import Link from "@/components/link";
import { BellCurve, type CurveScale } from "@/components/compare-curve";
import type { PlayerStanding } from "@/lib/queries";

/*
 * A "how this player compares" curve, on profiles and the Players leaderboard. Each player's score
 * is the share of other players they beat on an average leaderboard (see getPlayerStandings). The
 * curve is every player's score, with one player marked and the players they're ahead of shaded.
 * The headline gives their score; the line under it gives the shaded share, a different number.
 */

const SCORE_SCALE: CurveScale = { lowerIsBetter: false, log: false, minSpread: 0.05 };

const pct = (share: number) => Math.floor(share * 100);

/**
 * `for` says whose curve it is. A profile marks its player ("this player", or "you" on your own).
 * The Players leaderboard marks the signed-in viewer if they have a score, and otherwise shows
 * everyone with a prompt to log in or submit runs.
 */
export function PlayerCurve({
  standings,
  for: subject,
}: {
  standings: PlayerStanding[];
  for:
    | { kind: "profile"; playerKey: string; own: boolean }
    /** `scope` names the leaderboards counted, after "How you compare": "in Tools on Random Seed". */
    | { kind: "board"; viewerId: string | null; scope?: string };
}) {
  const playerKey = subject.kind === "profile" ? subject.playerKey : subject.viewerId;
  const own = subject.kind === "board" || subject.own;
  const me = (playerKey && standings.find((s) => s.player_key === playerKey)) || null;
  const others = standings.filter((s) => s !== me);
  const nameOf = (s: PlayerStanding) => (s.user_id ? s.username || s.user_name || s.player_name : s.player_name);
  const scope = subject.kind === "board" && subject.scope ? ` ${subject.scope}` : "";
  const title = <h3 className="daily-top-title">How {own ? "you compare" : "this player compares"}{scope}</h3>;

  if (standings.length === 0 || (!me && subject.kind === "profile")) {
    return (
      <div className="daily-compare">
        <div className="stack-sm">
          {title}
          <p className="daily-percent">
            {subject.kind === "board"
              ? "No players share a leaderboard yet, so there’s nothing to compare."
              : `No one else has run the same items or advancements as ${own ? "you" : "this player"} yet, so there’s nothing to compare.`}
          </p>
        </div>
      </div>
    );
  }

  let headline: React.ReactNode;
  let ahead: number | null = null;
  if (me) {
    const below = others.filter((s) => s.score < me.score).length;
    const ties = others.filter((s) => s.score === me.score).length;
    ahead = others.length ? pct((below + ties / 2) / others.length) : null;
    headline = (
      <>
        {own ? "You beat" : "Beats"} <strong className="daily-percent-value">{pct(me.score)}%</strong> of runners on average
      </>
    );
  } else if (subject.kind === "board" && subject.viewerId) {
    headline = <>Submit runs on leaderboards other players have run to see how you compare.</>;
  } else {
    headline = (
      <>
        <Link href="/login">Log in</Link> and submit runs to see how you compare.
      </>
    );
  }

  const scores = standings.map((s) => s.score).sort((a, b) => a - b);
  const median = scores[Math.floor((scores.length - 1) / 2)];
  const summary = me
    ? `Averaged over ${me.boards} ${me.boards === 1 ? "leaderboard" : "leaderboards"} shared with other runners · ${standings.length} players compared`
    : `${standings.length} ${standings.length === 1 ? "player" : "players"} compared · the median player beats ${pct(median)}% on average`;

  return (
    <div className="daily-compare">
      <div className="stack-sm">
        {title}
        <p className="daily-percent">{headline}</p>
        {ahead !== null && (
          <p className="daily-compare-ahead">
            {own ? "You’re ahead" : "Ahead"} of <strong>{ahead}%</strong> of players
          </p>
        )}
        <p className="faint daily-compare-summary">{summary}</p>
      </div>
      <BellCurve
        id="player"
        scale={SCORE_SCALE}
        tag={own ? "You" : "This player"}
        worse="Beats fewer"
        better="Beats more"
        label={
          me
            ? `Every player's average share of runners beaten, on a curve. ${own ? "You beat" : "This player beats"} ${pct(me.score)}% on average${ahead !== null ? `, ahead of ${ahead}% of players` : ""}.`
            : `Every player's average share of runners beaten, on a curve, ${standings.length} players.`
        }
        marks={standings.map((s) => ({
          key: s.player_key,
          value: s.score,
          title: `${s === me && own ? "You" : nameOf(s)} · beats ${pct(s.score)}% on average`,
          marked: s === me,
        }))}
      />
    </div>
  );
}
