/* eslint-disable @next/next/no-img-element -- avatars come from uploads and social providers */
import { Trophy } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { toggleFollow } from "@/app/actions";
import { BlockImage } from "@/components/block-image";
import { getUserProfile, isFollowing } from "@/lib/queries";
import { displayName, getCurrentUser } from "@/lib/session";
import { formatDate, formatTime } from "@/lib/time";

export const metadata: Metadata = { title: "Profile" };

export default function ProfilePage(props: PageProps<"/profile/[id]">) {
  return (
    <Suspense fallback={<p className="muted">Loading profile…</p>}>
      <Profile {...props} />
    </Suspense>
  );
}

async function Profile({ params }: PageProps<"/profile/[id]">) {
  const { id } = await params;
  const [profile, me] = await Promise.all([getUserProfile(id), getCurrentUser()]);
  if (!profile) notFound();
  const { user, runs, worldRecordRunIds, followers, following } = profile;
  const isMe = me?.id === user.id;
  const followingThem = me && !isMe ? await isFollowing(me.id, user.id) : false;
  const name = displayName(user);

  // Personal best per item.
  const bests = new Map<string, (typeof runs)[number]>();
  for (const r of runs) {
    const cur = bests.get(r.block.id);
    if (!cur || r.run.timeMs < cur.run.timeMs) bests.set(r.block.id, r);
  }

  return (
    <div className="stack-lg">
      <header className="item-hero">
        {user.image ? (
          <img className="avatar" src={user.image} alt="" width={72} height={72} />
        ) : (
          <span className="avatar" aria-hidden>{name.slice(0, 1).toUpperCase()}</span>
        )}
        <div className="stack-sm grow">
          <h1>{name}</h1>
          <p className="faint">Joined {formatDate(user.createdAt)}</p>
        </div>
        {isMe && <Link className="btn" href="/profile/edit">Edit profile</Link>}
        {me && !isMe && (
          <form action={toggleFollow.bind(null, user.id)}>
            <button className={followingThem ? "" : "btn-primary"}>{followingThem ? "Following" : "Follow"}</button>
          </form>
        )}
      </header>

      <dl className="stats">
        <div><dt>World records</dt><dd>{worldRecordRunIds.size}</dd></div>
        <div><dt>Runs</dt><dd>{runs.length}</dd></div>
        <div><dt>Followers</dt><dd>{followers}</dd></div>
        <div><dt>Following</dt><dd>{following}</dd></div>
      </dl>

      <section className="stack" aria-labelledby="bests-heading">
        <h2 id="bests-heading">Personal bests</h2>
        {bests.size === 0 ? (
          <div className="panel"><p className="muted">{isMe ? "You haven't submitted a run yet. Pick an item and set a time!" : "No runs yet."}</p></div>
        ) : (
          <ul className="item-grid">
            {[...bests.values()].map(({ run, block }) => (
              <li key={block.id} className="item-tile">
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
        )}
      </section>

      {runs.length > 0 && (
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
      )}
    </div>
  );
}
