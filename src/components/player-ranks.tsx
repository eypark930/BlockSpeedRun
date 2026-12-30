/* eslint-disable @next/next/no-img-element -- avatars come from uploads and social providers */
import { Trophy } from "lucide-react";
import Link from "@/components/link";
import type { getPlayerLeaderboard } from "@/lib/queries";
import { playerHref } from "@/lib/player-link";
import { displayName } from "@/lib/session";

export const PODIUM_SIZE = 3;

export type RankedPlayer = Awaited<ReturnType<typeof getPlayerLeaderboard>>[number] & {
  rank: number;
  key: string;
  name: string;
  href: string;
};

/** Numbers the player leaderboard and works out each player's name and link. */
export function rankPlayers(players: Awaited<ReturnType<typeof getPlayerLeaderboard>>): RankedPlayer[] {
  return players.map((p, i) => ({
    ...p,
    rank: i + 1,
    key: p.user_id ?? `name:${p.player_name}`,
    name: displayName({ username: p.username, name: p.user_name }, p.player_name),
    href: playerHref(p.user_id, p.player_name),
  }));
}

/** A player's picture, or their initial, in an inventory slot. */
export function PlayerSlot({ image, name, size = "md" }: { image: string | null; name: string; size?: "md" | "base" }) {
  return (
    <span className={`slot player-slot${size === "base" ? "" : ` slot-${size}`}`}>
      {image ? <img src={image} alt="" loading="lazy" decoding="async" /> : <span aria-hidden>{name.slice(0, 1).toUpperCase()}</span>}
    </span>
  );
}

/** A world-record count, set like a run time with its WR tag. */
function RecordCount({ records }: { records: number }) {
  return (
    <span className="item-time-row">
      <span className="time">{records.toLocaleString()}</span>
      <abbr className="wr-tag" title={records === 1 ? "World record" : "World records"}>WR</abbr>
    </span>
  );
}

/** The top three players on gold, silver and bronze steps, with their share of all world records. */
export function PlayerPodium({ players, totalRecords }: { players: RankedPlayer[]; totalRecords: number }) {
  return (
    <ol className="podium">
      {players.slice(0, PODIUM_SIZE).map((p) => (
        <li key={p.key} className="item-tile podium-step">
          <div className="podium-rank">
            <Trophy size={18} aria-hidden /> #{p.rank}
            <span>{Math.round((p.records / totalRecords) * 100)}% of all WRs</span>
          </div>
          <PlayerSlot image={p.image} name={p.name} size="base" />
          <div className="item-body">
            <h3><Link href={p.href}>{p.name}</Link></h3>
            <RecordCount records={p.records} />
          </div>
        </li>
      ))}
    </ol>
  );
}

/** A player as a recessed name slot: rank, name and (unless every chip shares it) record count. */
export function PlayerChip({ player, showCount = true }: { player: RankedPlayer; showCount?: boolean }) {
  return (
    <Link className="tier-chip" href={player.href}>
      <span className="tier-chip-rank"><span className="sr-only">Rank </span>{player.rank}</span>
      <span className="tier-chip-name">{player.name}</span>
      {showCount && (
        <span className="tier-chip-count">
          {player.records}<span className="sr-only"> world records</span>
        </span>
      )}
    </Link>
  );
}
