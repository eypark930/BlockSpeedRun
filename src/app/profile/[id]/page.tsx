/* eslint-disable @next/next/no-img-element -- avatars come from uploads and social providers */
import type { Metadata } from "next";
import Link from "@/components/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { toggleFollow } from "@/app/actions";
import { BlockImage } from "@/components/block-image";
import { ObsoleteRuns } from "@/components/obsolete-runs";
import { PlayerCurve } from "@/components/player-curve";
import { RecruiterBadge } from "@/components/recruiter-badge";
import { BadgeCounts } from "@/components/run-tags";
import { RunTime } from "@/components/run-time";
import { getPlayerStandings, getUserProfile, isFollowing, listConnections, listHiddenRuns } from "@/lib/queries";
import { countRecruits } from "@/lib/referrals";
import { displayName, getCurrentUser } from "@/lib/session";
import { formatDate } from "@/lib/time";

export async function generateMetadata({ params }: PageProps<"/profile/[id]">): Promise<Metadata> {
  const profile = await getUserProfile((await params).id);
  if (!profile) return { title: "Player not found" };
  const name = displayName(profile.user);
  const records = profile.worldRecordRunIds.size;
  return {
    title: name,
    description: `${name}'s Minecraft speedruns: ${records} world ${records === 1 ? "record" : "records"} from ${profile.runs.length} ${profile.runs.length === 1 ? "run" : "runs"}.`,
  };
}

type Tab = "runs" | "followers" | "following";

export default function ProfilePage(props: PageProps<"/profile/[id]">) {
  return (
    <Suspense fallback={<p className="muted">Loading profile…</p>}>
      <Profile {...props} />
    </Suspense>
  );
}

async function Profile({ params, searchParams }: PageProps<"/profile/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const tab: Tab = sp.tab === "followers" || sp.tab === "following" ? sp.tab : "runs";
  const [profile, me] = await Promise.all([getUserProfile(id), getCurrentUser()]);
  if (!profile) notFound();
  const { user, runs, obsoleteRuns, worldRecordRunIds, tiedRecordRunIds, firstRunIds, followers, following } = profile;
  const isMe = me?.id === user.id;
  const [followingThem, connections, hiddenRuns, standings, recruits] = await Promise.all([
    me && !isMe ? isFollowing(me.id, user.id) : false,
    tab === "runs" ? [] : listConnections(user.id, tab),
    isMe ? listHiddenRuns(user.id) : [],
    tab === "runs" && runs.length > 0 ? getPlayerStandings() : [],
    countRecruits(user.id),
  ]);
  const isAdminViewer = me?.role === "admin";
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
          {user.username && user.name !== user.username && <p className="muted">{user.name}</p>}
          {user.bio && <p className="prose">{user.bio}</p>}
          <div className="row wrap">
            {user.role === "admin" && <span className="badge badge-grass">Admin</span>}
            {user.role === "moderator" && <span className="badge badge-grass">Moderator</span>}
            {user.banned && <span className="badge badge-danger">Banned</span>}
            <BadgeCounts records={worldRecordRunIds.size} firsts={firstRunIds.size} />
            {recruits > 0 && <RecruiterBadge count={recruits} />}
            <span className="faint">Joined {formatDate(user.createdAt)}</span>
          </div>
        </div>
        {isMe && <Link className="btn" href="/invite">Invite friends</Link>}
        {isMe && <Link className="btn" href="/profile/edit">Edit profile</Link>}
        {isAdminViewer && !isMe && <Link className="btn btn-ghost" href={`/admin/users?q=${encodeURIComponent(user.username ?? user.name)}`}>Manage user</Link>}
        {me?.role === "moderator" && !isMe && user.role === "user" && !user.banned && (
          <Link className="btn btn-ghost" href={`/moderation/members?user=${user.id}`}>Ban member</Link>
        )}
        {me && !isMe && (
          <form action={toggleFollow.bind(null, user.id)}>
            <button className={followingThem ? "" : "btn-primary"}>{followingThem ? "Following" : "Follow"}</button>
          </form>
        )}
      </header>

      <dl className="stats">
        <div><dt>World records</dt><dd>{worldRecordRunIds.size}</dd></div>
        <div><dt>Runs</dt><dd>{runs.length}</dd></div>
        <div><dt><Link href={`/profile/${user.id}?tab=followers`}>Followers</Link></dt><dd>{followers}</dd></div>
        <div><dt><Link href={`/profile/${user.id}?tab=following`}>Following</Link></dt><dd>{following}</dd></div>
      </dl>

      <nav aria-label="Profile sections">
        <ul className="tabs">
          <li><Link className="tab" href={`/profile/${user.id}`} aria-current={tab === "runs" ? "page" : undefined}>Runs</Link></li>
          <li><Link className="tab" href={`/profile/${user.id}?tab=followers`} aria-current={tab === "followers" ? "page" : undefined}>Followers {followers}</Link></li>
          <li><Link className="tab" href={`/profile/${user.id}?tab=following`} aria-current={tab === "following" ? "page" : undefined}>Following {following}</Link></li>
        </ul>
      </nav>

      {tab !== "runs" ? (
        connections.length === 0 ? (
          <div className="panel"><p className="muted">{tab === "followers" ? `Nobody follows ${isMe ? "you" : name} yet.` : `${isMe ? "You aren’t" : `${name} isn’t`} following anyone yet.`}</p></div>
        ) : (
          <ul className="rows">
            {connections.map((p) => (
              <li key={p.id} className="rank-row" style={{ gridTemplateColumns: "auto 1fr" }}>
                <Avatar image={p.image} name={displayName(p)} size={36} />
                <span className="stack-sm">
                  <Link className="player" href={`/profile/${p.id}`}>{displayName(p)}</Link>
                  {p.bio && <span className="faint clamp-1">{p.bio}</span>}
                </span>
              </li>
            ))}
          </ul>
        )
      ) : (
      <>
      {hiddenRuns.length > 0 && (
        <section className="stack" aria-labelledby="hidden-heading">
          <h2 id="hidden-heading">Hidden runs</h2>
          <p className="muted">Only you can see these. They are off the leaderboards because they were reported or rejected.</p>
          <ul className="rows">
            {hiddenRuns.map(({ run, block }) => (
              <li key={run.id} className="rank-row" style={{ gridTemplateColumns: "auto 1fr auto" }}>
                <BlockImage src={block.imageUrl} name={block.name} size="sm" />
                <span className="stack-sm">
                  <Link className="player" href={`/runs/${run.id}`}>{block.name}</Link>
                  <span className="faint">
                    {run.status === "flagged" ? "Under review" : "Rejected"}
                    {run.status === "rejected" && run.reviewNote ? `: ${run.reviewNote}` : ""}
                  </span>
                </span>
                <Link href={`/runs/${run.id}`} className="row-link"><RunTime ms={run.timeMs} /></Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {tab === "runs" && runs.length > 0 && (
        <section className="panel item-compare" aria-label={isMe ? "How you compare" : "How this player compares"}>
          <PlayerCurve standings={standings} for={{ kind: "profile", playerKey: user.id, own: isMe }} />
        </section>
      )}

      <section className="stack" aria-labelledby="bests-heading">
        <h2 id="bests-heading">Personal bests</h2>
        {bests.size === 0 ? (
          <div className="panel"><p className="muted">{isMe ? (hiddenRuns.length ? "None of your runs are on the leaderboards right now." : "You haven't submitted a run yet. Pick an item or advancement and set a time!") : "No runs yet."}</p></div>
        ) : (
          <ul className="item-grid">
            {[...bests.values()].map(({ run, block }) => (
              <li key={block.id} className={`item-tile${worldRecordRunIds.has(run.id) ? " has-wr" : ""}`}>
                <BlockImage src={block.imageUrl} name={block.name} size="md" />
                <div className="item-body">
                  <h2><Link href={`/runs/${run.id}`}>{block.name}</Link></h2>
                  <RunTime ms={run.timeMs} wr={tiedRecordRunIds.has(run.id) ? "tied" : worldRecordRunIds.has(run.id)} og={firstRunIds.has(run.id)} />
                  <span className="item-meta">{run.seedType === "random" ? "Random Seed" : "Set Seed"}</span>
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
                <Link href={`/runs/${run.id}`} className="row-link"><RunTime ms={run.timeMs} wr={tiedRecordRunIds.has(run.id) ? "tied" : worldRecordRunIds.has(run.id)} og={firstRunIds.has(run.id)} /></Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ObsoleteRuns runs={obsoleteRuns} firstRunIds={firstRunIds} own={isMe} />
      </>
      )}
    </div>
  );
}

function Avatar({ image, name, size }: { image: string | null; name: string; size: number }) {
  return image ? (
    <img className="avatar" src={image} alt="" width={size} height={size} style={{ width: size, height: size }} />
  ) : (
    <span className="avatar" aria-hidden style={{ width: size, height: size, fontSize: size / 2.4 }}>{name.slice(0, 1).toUpperCase()}</span>
  );
}
