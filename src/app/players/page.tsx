/* eslint-disable @next/next/no-img-element -- avatars come from uploads and social providers */
import { Search, Trophy } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getPlayerLeaderboard, searchRunNames, searchUsers, type PlayerBoard } from "@/lib/queries";
import { playerHref } from "@/lib/player-link";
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
        <ul className="rows">
          {found.map((p) => (
            <li key={p.id} className="rank-row" style={{ gridTemplateColumns: "auto 1fr" }}>
              {p.image ? (
                <img className="avatar" src={p.image} alt="" width={36} height={36} style={{ width: 36, height: 36 }} />
              ) : (
                <span className="avatar" aria-hidden style={{ width: 36, height: 36, fontSize: 15 }}>{displayName(p).slice(0, 1).toUpperCase()}</span>
              )}
              <span className="stack-sm">
                <Link className="player" href={`/profile/${p.id}`}>{displayName(p)}</Link>
                {p.bio && <span className="faint clamp-1">{p.bio}</span>}
              </span>
            </li>
          ))}
          {names.map((n) => (
            <li key={`name:${n.name.toLowerCase()}`} className="rank-row" style={{ gridTemplateColumns: "auto 1fr" }}>
              <span className="avatar" aria-hidden style={{ width: 36, height: 36, fontSize: 15 }}>{n.name.slice(0, 1).toUpperCase()}</span>
              <span className="stack-sm">
                <Link className="player" href={playerHref(null, n.name)}>{n.name}</Link>
                <span className="faint">{n.runs} {n.runs === 1 ? "run" : "runs"}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  const players = await getPlayerLeaderboard(board);

  return (
    <div className="stack">
      {searchForm}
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
                <Link className="player" href={playerHref(p.user_id, p.player_name)}>{name}</Link>
                <span className="muted"><strong className="time">{p.records}</strong> {p.records === 1 ? "record" : "records"}</span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
