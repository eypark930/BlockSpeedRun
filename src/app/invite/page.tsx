import type { Metadata } from "next";
import Link from "@/components/link";
import { Suspense } from "react";
import { RecruiterBadge } from "@/components/recruiter-badge";
import { ShareButtons } from "@/components/share-buttons";
import { listRecruits, RECRUIT_WAIT_DAYS } from "@/lib/referrals";
import { displayName, requireUser } from "@/lib/session";
import { invitePath } from "@/lib/share-links";
import { formatDate } from "@/lib/time";

export const metadata: Metadata = { title: "Invite friends", robots: { index: false } };

/** Your invite link and who it brought. The link itself, /invite/<id>, is handled in src/proxy.ts. */
export default function InvitePage() {
  return (
    <div className="stack-lg" style={{ maxWidth: "44rem" }}>
      <h1>Invite friends</h1>
      <Suspense fallback={<p className="muted">Loading…</p>}>
        <Invite />
      </Suspense>
    </div>
  );
}

type Recruit = Awaited<ReturnType<typeof listRecruits>>[number];

function statusText(r: Recruit) {
  switch (r.status) {
    case "counted":
      return "Counts toward your badge";
    case "waiting":
      return `Submitted a run. Counts from ${formatDate(r.countsAt!)}`;
    case "not-eligible":
      return "Has no runs on the leaderboards right now";
    case "no-run":
      return "Hasn’t submitted a run yet";
  }
}

async function Invite() {
  const me = await requireUser("/invite");
  const recruits = await listRecruits(me.id);
  const counted = recruits.filter((r) => r.status === "counted").length;

  return (
    <div className="stack-lg">
      <section className="panel stack" aria-labelledby="link-heading">
        <h2 id="link-heading">Your invite link</h2>
        <p className="muted">
          When a friend signs up through your link and submits a run, you get a Recruiter badge on your profile. It shows
          how many runners you&rsquo;ve brought. Challenge links from your runs count too.
        </p>
        <ShareButtons path={invitePath(me.id)} text="Race me to any Minecraft item or advancement on BlockSpeedRun." />
        {counted > 0 && <p className="row wrap">Your badge: <RecruiterBadge count={counted} /></p>}
      </section>

      <section className="stack" aria-labelledby="recruits-heading">
        <h2 id="recruits-heading">Your recruits <span className="faint">{recruits.length}</span></h2>
        <p className="muted">
          A recruit counts {RECRUIT_WAIT_DAYS} days after their first run, as long as it isn&rsquo;t reported or rejected.
        </p>
        {recruits.length === 0 ? (
          <div className="panel"><p className="muted">Nobody has joined through your links yet.</p></div>
        ) : (
          <ul className="rows">
            {recruits.map((r) => (
              <li key={r.id} className="rank-row" style={{ gridTemplateColumns: "1fr" }}>
                <span className="stack-sm">
                  <Link className="player" href={`/profile/${r.id}`}>{displayName(r)}</Link>
                  <span className="faint">Joined {formatDate(r.joinedAt)} · {statusText(r)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
