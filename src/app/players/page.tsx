import { Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/link";
import { Suspense } from "react";
import { BlockImage } from "@/components/block-image";
import { PlayerCurve } from "@/components/player-curve";
import { PODIUM_SIZE, PlayerChip, PlayerPodium, PlayerSlot, rankPlayers } from "@/components/player-ranks";
import { getPlayerLeaderboard, getPlayerStandings, searchRunNames, searchUsers, type PlayerBoard } from "@/lib/queries";
import { playerHref } from "@/lib/player-link";
import { displayName, getCurrentUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Player Leaderboard",
  description: "Players ranked by how many Minecraft speedrun world records they hold, on random and set seeds.",
};

const BOARDS: { value: PlayerBoard; label: string }[] = [
  { value: "combined", label: "Combined" },
  { value: "random", label: "Random Seed" },
  { value: "set", label: "Set Seed" },
];

/** Everyone below the podium is grouped by world-record count into the game's tool tiers. */
const TIERS: { key: string; label: string; icon: string; min: number; max: number | null }[] = [
  { key: "diamond", label: "Diamond", icon: "Diamond Pickaxe", min: 20, max: null },
  { key: "gold", label: "Gold", icon: "Golden Pickaxe", min: 10, max: 19 },
  { key: "iron", label: "Iron", icon: "Iron Pickaxe", min: 5, max: 9 },
  { key: "stone", label: "Stone", icon: "Stone Pickaxe", min: 2, max: 4 },
  { key: "wood", label: "Wood", icon: "Wooden Pickaxe", min: 1, max: 1 },
];

export default function PlayersPage({ searchParams }: PageProps<"/players">) {
  return (
    <div className="stack-lg">
      <section className="page-intro">
        <h1>Player Leaderboard</h1>
        <p>Players ranked by how many world records they hold.</p>
      </section>
      <Suspense fallback={<p className="muted">Loading players…</p>}>
        <PlayerList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function PlayerList({ searchParams }: Pick<PageProps<"/players">, "searchParams">) {
  const sp = await searchParams;
  const board = BOARDS.find((b) => b.value === sp.board)?.value ?? "combined";
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const searchForm = (
    <form role="search" className="search" action="/players">
      <Search aria-hidden size={18} />
      <input type="search" name="q" defaultValue={q} placeholder="Search for players…" aria-label="Search players" />
      <button type="submit" className="btn-primary">Search</button>
    </form>
  );

  if (q) {
    const [found, names] = await Promise.all([searchUsers(q), searchRunNames(q)]);
    return (
      <div className="stack">
        {searchForm}
        <p className="faint">
          {found.length + names.length === 0 ? `No players match “${q}”.` : `Players matching “${q}”`} <Link className="link" href="/players">Back to the leaderboard</Link>
        </p>
        {found.length + names.length > 0 && (
          <ul className="item-grid">
            {found.map((p) => (
              <li key={p.id} className="item-tile">
                <PlayerSlot image={p.image} name={displayName(p)} />
                <div className="item-body">
                  <h2><Link href={`/profile/${p.id}`}>{displayName(p)}</Link></h2>
                  {p.bio && <span className="item-meta">{p.bio}</span>}
                </div>
              </li>
            ))}
            {names.map((n) => (
              <li key={`name:${n.name.toLowerCase()}`} className="item-tile">
                <PlayerSlot image={null} name={n.name} />
                <div className="item-body">
                  <h2><Link href={playerHref(null, n.name)}>{n.name}</Link></h2>
                  <span className="item-meta">{n.runs} {n.runs === 1 ? "run" : "runs"}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  const [players, standings, me] = await Promise.all([
    getPlayerLeaderboard(board),
    getPlayerStandings(board === "combined" ? undefined : board),
    getCurrentUser(),
  ]);
  const totalRecords = players.reduce((sum, p) => sum + p.records, 0);
  const entries = rankPlayers(players);
  const podium = entries.slice(0, PODIUM_SIZE);
  const rest = entries.slice(PODIUM_SIZE);

  return (
    <div className="stack-lg">
      <div className="stack">
        {searchForm}
        <nav aria-label="Leaderboard type" className="segmented" style={{ justifySelf: "start" }}>
          {BOARDS.map((b) => (
            <Link key={b.value} href={b.value === "combined" ? "/players" : `/players?board=${b.value}`} aria-current={board === b.value ? "true" : undefined}>
              {b.label}
            </Link>
          ))}
        </nav>
      </div>
      {standings.length > 0 && (
        <section className="panel item-compare" aria-label="How you compare">
          <PlayerCurve standings={standings} for={{ kind: "board", viewerId: me?.id ?? null }} />
        </section>
      )}
      {entries.length === 0 ? (
        <div className="panel"><p className="muted">No world records yet.</p></div>
      ) : (
        <>
          <section className="stack" aria-labelledby="top-players-title">
            <h2 id="top-players-title">Top {podium.length === 1 ? "player" : `${podium.length} players`}</h2>
            <PlayerPodium players={podium} totalRecords={totalRecords} />
          </section>
          {rest.length > 0 && (
            <div className="tier-list">
              {TIERS.map((tier) => {
                const members = rest.filter((p) => p.records >= tier.min && (tier.max == null || p.records <= tier.max));
                if (members.length === 0) return null;
                const range = tier.max == null ? `${tier.min}+` : tier.min === tier.max ? `${tier.min}` : `${tier.min}–${tier.max}`;
                const single = tier.min === tier.max;
                return (
                  <section key={tier.key} className={`tier tier-${tier.key}`} aria-labelledby={`tier-${tier.key}`}>
                    <header className="tier-head">
                      <BlockImage src={null} name={tier.icon} size="md" />
                      <div className="stack-sm">
                        <h2 id={`tier-${tier.key}`}>{tier.label} tier</h2>
                        <p className="tier-range">
                          {range} {single && tier.min === 1 ? "world record" : "world records"} · {members.length} {members.length === 1 ? "player" : "players"}
                        </p>
                      </div>
                    </header>
                    <ol className="tier-chips">
                      {members.map((p) => (
                        <li key={p.key}>
                          <PlayerChip player={p} showCount={!single} />
                        </li>
                      ))}
                    </ol>
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
