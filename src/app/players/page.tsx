import { Trophy } from "lucide-react";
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
  const players = await getPlayerLeaderboard(board);

  return (
    <div className="stack">
      <nav aria-label="Leaderboard type" className="segmented" style={{ justifySelf: "start" }}>
        {BOARDS.map((b) => (
          <Link key={b.value} href={b.value === "combined" ? "/players" : `/players?board=${b.value}`} aria-current={board === b.value ? "true" : undefined}>
            {b.label}
          </Link>
        ))}
      </nav>
      {players.length === 0 ? (
        <div className="panel"><p className="muted">No world records yet.</p></div>
      ) : (
        <ol className="rows">
          {players.map((p, i) => {
            const name = displayName({ username: p.username, name: p.user_name }, p.player_name);
            return (
              <li key={p.user_id ?? `name:${p.player_name}`} className={`rank-row no-slot${i === 0 ? " is-first" : ""}`}>
                <span className="rank">{i === 0 ? <Trophy aria-label="1st" size={18} /> : i + 1}</span>
                {p.user_id ? <Link className="player" href={`/profile/${p.user_id}`}>{name}</Link> : <span className="player">{name}</span>}
                <span className="muted"><strong className="time">{p.records}</strong> {p.records === 1 ? "record" : "records"}</span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
