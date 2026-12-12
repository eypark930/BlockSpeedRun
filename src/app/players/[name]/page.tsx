import { Trophy } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BlockImage } from "@/components/block-image";
import { getNamedPlayerProfile } from "@/lib/queries";
import { formatDate, formatTime } from "@/lib/time";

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
  return { title: profile ? profile.name : "Player not found" };
}

export default function NamedPlayerPage(props: PageProps<"/players/[name]">) {
  return (
    <Suspense fallback={<p className="muted">Loading player…</p>}>
      <NamedPlayer {...props} />
    </Suspense>
  );
}

async function NamedPlayer({ params }: Pick<PageProps<"/players/[name]">, "params">) {
  const profile = await getNamedPlayerProfile(decodeName((await params).name));
  if (!profile) notFound();
  const { name, runs, worldRecordRunIds } = profile;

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
        </div>
      </header>

      <dl className="stats">
        <div><dt>World records</dt><dd>{worldRecordRunIds.size}</dd></div>
        <div><dt>Runs</dt><dd>{runs.length}</dd></div>
        <div><dt>Items</dt><dd>{new Set(runs.map((r) => r.block.id)).size}</dd></div>
      </dl>

      <section className="stack" aria-labelledby="bests-heading">
        <h2 id="bests-heading">Personal bests</h2>
        <ul className="item-grid">
          {[...bests.values()].map(({ run, block }) => (
            <li key={`${block.id}:${run.seedType}`} className="item-tile">
              <BlockImage src={block.imageUrl} name={block.name} size="md" />
              <div className="stack-sm">
                <h2><Link href={`/runs/${run.id}`}>{block.name}</Link></h2>
                <span className="time">{formatTime(run.timeMs)}</span>
                {worldRecordRunIds.has(run.id) ? (
                  <span className="badge badge-gold" style={{ justifySelf: "start" }}><Trophy aria-hidden size={12} /> World record</span>
                ) : (
                  <span className="faint">{run.seedType === "random" ? "Random Seed" : "Set Seed"}</span>
                )}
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
              <Link href={`/runs/${run.id}`} className="time">{formatTime(run.timeMs)}</Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
