import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { toggleFollow } from "@/app/actions";
import { getUserProfile, isFollowing } from "@/lib/queries";
import { displayName, getCurrentUser } from "@/lib/session";
import { formatDate, formatTime } from "@/lib/time";

export const metadata: Metadata = { title: "Profile" };

export default function ProfilePage(props: PageProps<"/profile/[id]">) {
  return (
    <Suspense fallback={<p>Loading profile…</p>}>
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

  // Personal best per block.
  const bests = new Map<string, (typeof runs)[number]>();
  for (const r of runs) {
    const cur = bests.get(r.block.id);
    if (!cur || r.run.timeMs < cur.run.timeMs) bests.set(r.block.id, r);
  }

  return (
    <div className="stack">
      <header className="row wrap">
        {user.image && (
          // eslint-disable-next-line @next/next/no-img-element -- avatars come from uploads and social providers
          <img src={user.image} alt="" width={64} height={64} />
        )}
        <div className="stack">
          <h1>{displayName(user)}</h1>
          <p className="muted">Joined {formatDate(user.createdAt)}</p>
          <dl className="row">
            <div><dt>Runs</dt><dd>{runs.length}</dd></div>
            <div><dt>World records</dt><dd>{worldRecordRunIds.size}</dd></div>
            <div><dt>Followers</dt><dd>{followers}</dd></div>
            <div><dt>Following</dt><dd>{following}</dd></div>
          </dl>
        </div>
        {isMe && <Link href="/profile/edit">Edit profile</Link>}
        {me && !isMe && (
          <form action={toggleFollow.bind(null, user.id)}>
            <button>{followingThem ? "Unfollow" : "Follow"}</button>
          </form>
        )}
      </header>

      <section className="stack" aria-labelledby="bests-heading">
        <h2 id="bests-heading">Personal bests</h2>
        {bests.size === 0 ? (
          <p>No runs yet.</p>
        ) : (
          <ul className="stack">
            {[...bests.values()].map(({ run, block }) => (
              <li key={block.id} className="row card">
                <Link href={`/blocks/${block.id}`}>{block.name}</Link>
                <Link href={`/runs/${run.id}`} className="time">{formatTime(run.timeMs)}</Link>
                {worldRecordRunIds.has(run.id) && <span>World Record</span>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="stack" aria-labelledby="recent-heading">
        <h2 id="recent-heading">Recent runs</h2>
        <ul className="stack">
          {runs.slice(0, 20).map(({ run, block }) => (
            <li key={run.id} className="row">
              <Link href={`/runs/${run.id}`}>{block.name}</Link>
              <span className="time">{formatTime(run.timeMs)}</span>
              <small className="muted">{formatDate(run.createdAt)} · {run.seedType === "random" ? "Random Seed" : "Set Seed"}</small>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
