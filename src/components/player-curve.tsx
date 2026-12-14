import { BellCurve, type CurveScale } from "@/components/compare-curve";
import type { PlayerStanding } from "@/lib/queries";

/*
 * A profile's "how this player compares" curve. Each player's score is the share of other players
 * they beat on an average leaderboard (see getPlayerStandings). The curve is every player's score,
 * with this player marked and the players they're ahead of shaded. The headline gives their score;
 * the line under it gives the shaded share, which is a different number.
 */

const SCORE_SCALE: CurveScale = { lowerIsBetter: false, log: false, minSpread: 0.05 };

const pct = (share: number) => Math.floor(share * 100);

export function PlayerCurve({
  standings,
  playerKey,
  own,
}: {
  standings: PlayerStanding[];
  /** The user id, or "name:" + the lowercased run name for a player without an account. */
  playerKey: string;
  /** The viewer's own profile: "You beat…" instead of "Beats…". */
  own: boolean;
}) {
  const me = standings.find((s) => s.player_key === playerKey) ?? null;
  const others = standings.filter((s) => s.player_key !== playerKey);
  const nameOf = (s: PlayerStanding) => (s.user_id ? s.username || s.user_name || s.player_name : s.player_name);

  if (!me) {
    return (
      <div className="daily-compare">
        <div className="stack-sm">
          <h3 className="daily-top-title">How {own ? "you compare" : "this player compares"}</h3>
          <p className="daily-percent">
            No one else has run the same items as {own ? "you" : "this player"} yet, so there&rsquo;s nothing to compare.
          </p>
        </div>
      </div>
    );
  }

  const score = pct(me.score);
  const below = others.filter((s) => s.score < me.score).length;
  const ties = others.filter((s) => s.score === me.score).length;
  const ahead = others.length ? pct((below + ties / 2) / others.length) : null;
  const boards = `${me.boards} ${me.boards === 1 ? "leaderboard" : "leaderboards"}`;

  return (
    <div className="daily-compare">
      <div className="stack-sm">
        <h3 className="daily-top-title">How {own ? "you compare" : "this player compares"}</h3>
        <p className="daily-percent">
          {own ? "You beat" : "Beats"} <strong className="daily-percent-value">{score}%</strong> of runners on average
        </p>
        {ahead !== null && (
          <p className="daily-compare-ahead">
            {own ? "You’re ahead" : "Ahead"} of <strong>{ahead}%</strong> of players
          </p>
        )}
        <p className="faint daily-compare-summary">
          Averaged over {boards} shared with other runners · {standings.length} players compared
        </p>
      </div>
      <BellCurve
        id="player"
        scale={SCORE_SCALE}
        tag={own ? "You" : "This player"}
        worse="Beats fewer"
        better="Beats more"
        label={`Every player's average share of runners beaten, on a curve. ${own ? "You beat" : "This player beats"} ${score}% on average${ahead !== null ? `, ahead of ${ahead}% of players` : ""}.`}
        marks={standings.map((s) => ({
          key: s.player_key,
          value: s.score,
          title: `${s.player_key === playerKey ? (own ? "You" : nameOf(s)) : nameOf(s)} · beats ${pct(s.score)}% on average`,
          marked: s.player_key === playerKey,
        }))}
      />
    </div>
  );
}
