import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getPlayerLeaderboard, type PlayerBoard } from "@/lib/queries";
import { displayName } from "@/lib/session";

export const metadata: Metadata = { title: "Player Leaderboard" };

const BOARDS: { value: PlayerBoard; label: string }[] = [
  { value: "combined", label: "Combined" },
  { value: "random", label: "Random Seed" },
  { value: "set", label: "Set Seed" },
];

export default function PlayersPage({ searchParams }: PageProps<"/players">) {
  return (
    <div className="stack">
      <h1>Player Leaderboard</h1>
      <p>Top players ranked by world records held</p>
      <Suspense fallback={<p>Loading players…</p>}>
        <PlayerList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function PlayerList({ searchParams }: Pick<PageProps<"/players">, "searchParams">) {
  const sp = await searchParams;
  const board = BOARDS.find((b) => b.value === sp.board)?.value ?? "combined";
  const players = await getPlayerLeaderboard(board);

  return (
    <div className="stack">
      <nav aria-label="Leaderboard type">
        <ul className="row">
          {BOARDS.map((b) => (
            <li key={b.value}>
              <Link href={b.value === "combined" ? "/players" : `/players?board=${b.value}`} aria-current={board === b.value ? "true" : undefined}>
                {b.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {players.length === 0 ? (
        <p>No world records yet.</p>
      ) : (
        <ol className="stack">
          {players.map((p, i) => {
            const name = displayName({ username: p.username, name: p.user_name }, p.player_name);
            return (
              <li key={p.user_id ?? `name:${p.player_name}`} className="row card">
                <span>#{i + 1}</span>
                {p.user_id ? <Link href={`/profile/${p.user_id}`}>{name}</Link> : <span>{name}</span>}
                <span>{p.records} world {p.records === 1 ? "record" : "records"}</span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
