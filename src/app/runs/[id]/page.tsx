import { ChevronLeft, ExternalLink, Flag, Pencil } from "lucide-react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "@/components/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { addComment, deleteComment, deleteRun, markRunInspected, reportRun, reviewRun, setRunStatus } from "@/app/actions";
import { ActionForm, ConfirmButton } from "@/components/action-form";
import { BlockImage } from "@/components/block-image";
import { CompareCurve, type CurveRunner } from "@/components/compare-curve";
import { OgTag } from "@/components/run-tags";
import { ShareButtons } from "@/components/share-buttons";
import { StandingBadge } from "@/components/standing-badge";
import { getRunsBetween } from "@/lib/daily-challenge";
import { getComments, getFirstRunId, getReplacingRun, getReportsForRuns, getRun, getRunStanding, hasReported } from "@/lib/queries";
import { standingLabel, type Standing } from "@/lib/places";
import { playerHref } from "@/lib/player-link";
import { goalNoun, goalPast } from "@/lib/advancements";
import { canDeleteRun, canEditRun, displayName, getCurrentUser } from "@/lib/session";
import { challengePath } from "@/lib/share-links";
import { formatDate, formatTime } from "@/lib/time";
import { isHttpUrl, videoEmbed } from "@/lib/video";

export async function generateMetadata({ params }: PageProps<"/runs/[id]">): Promise<Metadata> {
  const row = await getRun((await params).id);
  if (!row) return { title: "Run not found" };
  const { run, block, player } = row;
  const title = `${block.name} in ${formatTime(run.timeMs)}`;
  // A reported, rejected or obsolete run is off the leaderboards, so keep it out of search results too.
  if (run.status !== "verified") return { title, robots: { index: false } };
  const standing = await getRunStanding(run);
  const who = displayName(player, run.playerName);
  const what = `${block.name} in ${formatTime(run.timeMs)} (${run.seedType} seed)`;
  return {
    title,
    description:
      standing?.place === 1
        ? `${standingLabel(standing)}: ${who} ${goalPast(block)} ${what}. Watch the Minecraft speedrun and try to beat it.`
        : `${who} ${goalPast(block)} ${what}, rank #${standing?.place} on BlockSpeedRun. Watch the Minecraft speedrun and try to beat it.`,
  };
}

/** How the "Run submitted" notice ends, after "It's live on the … leaderboard". */
function submittedAs(standing: Standing | null) {
  if (!standing) return "";
  if (standing.place > 1) return ` at rank #${standing.place}`;
  return standing.tiedRecord ? " — and it ties the world record" : " — and it’s the new world record";
}

export default function RunPage(props: PageProps<"/runs/[id]">) {
  return (
    <Suspense fallback={<p className="muted">Loading run…</p>}>
      <RunDetails {...props} />
    </Suspense>
  );
}

async function RunDetails({ params, searchParams }: PageProps<"/runs/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const [row, comments, me] = await Promise.all([getRun(id), getComments(id), getCurrentUser()]);
  if (!row) notFound();
  const { run, block, player } = row;
  const isOwner = Boolean(me && run.userId === me.id);
  const isAdmin = me?.role === "admin";
  // Moderators see the reports on a run that's waiting for a decision, but not who sent them.
  const seesReports = isAdmin || (me?.role === "moderator" && run.status === "flagged");
  const canEdit = canEditRun(me, run);
  const canDelete = canDeleteRun(me, run);
  // Moderators have to check a reported run before they can delete it.
  const needsInspection = me?.role === "moderator" && !isOwner && run.status === "flagged" && !run.inspectedAt;
  const isObsolete = run.status === "obsolete";
  const [standing, firstRunId, reports, alreadyReported, bests, replacedBy] = await Promise.all([
    getRunStanding(run),
    getFirstRunId(block.id, run.seedType),
    seesReports ? getReportsForRuns([run.id]).then((m) => m.get(run.id) ?? []) : [],
    me && !isOwner ? hasReported(run.id, me.id) : false,
    // Everyone's best on this item and seed type, for the curve; only verified runs get one.
    run.status === "verified" ? getRunsBetween(block.id, run.seedType, 0, Number.MAX_SAFE_INTEGER) : [],
    isObsolete ? getReplacingRun(run) : null,
  ]);
  // This run against every other player's best (the runner's own other runs left out).
  const runnerKey = (userId: string | null, name: string) => userId ?? `name:${name.toLowerCase()}`;
  const mine = runnerKey(run.userId, run.playerName);
  const curveRunners: CurveRunner[] = [
    ...bests
      .filter((r) => runnerKey(r.user_id, r.player_name) !== mine)
      .map((r) => ({
        runId: r.run_id,
        timeMs: r.time_ms,
        name: r.user_id ? displayName({ username: r.username, name: r.user_name }, r.player_name) : r.player_name,
        you: false,
      })),
    { runId: run.id, timeMs: run.timeMs, name: displayName(player, run.playerName), you: true },
  ];
  // A challenge is always about the player's best, which an older run may no longer be.
  const bestMs = bests.find((r) => r.user_id !== null && r.user_id === run.userId)?.time_ms ?? run.timeMs;
  const embed = videoEmbed(run.videoUrl, (await headers()).get("host") ?? undefined);
  const seedLabel = run.seedType === "random" ? "Random Seed" : "Set Seed";
  const boardHref = `/blocks/${block.id}${run.seedType === "set" ? "?seed=set" : ""}`;

  return (
    <div className="stack-lg">
      <Link className="breadcrumb" href={boardHref}>
        <ChevronLeft aria-hidden size={14} /> {block.name} leaderboard
      </Link>

      {sp.submitted && isOwner && (
        <p role="status" className="notice notice-success">
          Run submitted! It&rsquo;s live on the {block.name} leaderboard{submittedAs(standing)}.
        </p>
      )}
      {sp.edited && canEdit && <p role="status" className="notice notice-success">Run updated.</p>}

      <header className="item-hero">
        <BlockImage src={block.imageUrl} name={block.name} size="lg" />
        <div className="stack-sm grow">
          <h1>{block.name}</h1>
          <p className="muted">
            by{" "}
            {player ? (
              <Link className="player" href={`/profile/${player.id}`}>{displayName(player)}</Link>
            ) : (
              <Link className="player" href={playerHref(null, run.playerName)}>{run.playerName}</Link>
            )}
            {" · "}{seedLabel}
          </p>
          <div className="row wrap">
            {standing && <StandingBadge standing={standing} />}
            {isObsolete && <span className="badge">Obsolete</span>}
            {run.id === firstRunId && <OgTag />}
            {(run.status === "flagged" || run.status === "rejected") && (
              <span className="badge badge-danger">{run.status === "flagged" ? "Under review" : "Rejected"}</span>
            )}
          </div>
        </div>
        <span className="time time-xl">{formatTime(run.timeMs)}</span>
      </header>

      {isObsolete && (
        <div role="note" className="notice stack-sm">
          <p>
            This run is obsolete. {isOwner ? "You have" : `${displayName(player, run.playerName)} has`} a faster {seedLabel} run on
            this {goalNoun(block)}
            {replacedBy && <> (<Link className="link" href={`/runs/${replacedBy.id}`}>{formatTime(replacedBy.timeMs)}</Link>)</>}, and
            only each player&rsquo;s fastest run is on the leaderboard.
          </p>
          <p>It stays on {isOwner ? "your" : "their"} profile, and goes back on the leaderboard if the faster run is ever rejected.</p>
        </div>
      )}

      {(run.status === "flagged" || run.status === "rejected") && (
        <div role="note" className="notice notice-danger stack-sm">
          <p>
            This run is hidden from leaderboards
            {run.status === "flagged" ? " while an admin reviews a report about it." : " because an admin rejected it."}
          </p>
          {run.status === "rejected" && run.reviewNote && (isOwner || isAdmin) && <p><strong>Reason:</strong> {run.reviewNote}</p>}
          {isOwner && run.status === "flagged" && (
            <p>You don&rsquo;t need to do anything. If the run follows the rules, an admin will put it back.</p>
          )}
        </div>
      )}

      {isOwner && run.status === "verified" && (
        <section className="panel stack" aria-labelledby="challenge-heading">
          <h2 id="challenge-heading">Challenge a friend to beat {formatTime(bestMs)}</h2>
          <p className="muted">
            Send them this link and we&rsquo;ll tell you when they submit a run. If they&rsquo;re new here, they count toward
            your <Link className="link" href="/invite">Recruiter badge</Link>.
          </p>
          <ShareButtons
            path={challengePath(me!.id, block.id, run.seedType)}
            text={`I ${goalPast(block)} ${block.name} in ${formatTime(bestMs)} in Minecraft. Can you beat it?`}
          />
        </section>
      )}

      <div className="run-layout">
        <section aria-label="Video" className="stack">
          {embed?.kind === "iframe" && (
            <iframe className="video" src={embed.src} title={`${block.name} run video`} allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
          )}
          {embed?.kind === "file" && <video className="video" src={embed.src} controls preload="metadata" />}
          {isHttpUrl(run.videoUrl) ? (
            <a className="link row" href={run.videoUrl} target="_blank" rel="noreferrer">
              <ExternalLink aria-hidden size={15} /> {embed ? `Open the video on ${embed.site}` : "Watch the video"}
            </a>
          ) : (
            // Some runs imported from the old site were submitted without a video link.
            <p className="muted">No video link was submitted with this run.</p>
          )}
        </section>

        <aside className="panel stack">
          <dl className="facts">
            <div><dt>Submitted</dt><dd>{formatDate(run.createdAt)}</dd></div>
            {run.editedAt && <div><dt>Edited</dt><dd>{formatDate(run.editedAt)}</dd></div>}
            {run.minecraftVersion && <div><dt>Version</dt><dd>{run.minecraftVersion}</dd></div>}
            <div><dt>Seed type</dt><dd>{seedLabel}</dd></div>
            {run.seed && <div><dt>Seed</dt><dd>{run.seed}</dd></div>}
            {run.notes && <div><dt>Notes</dt><dd className="prose">{run.notes}</dd></div>}
            {seesReports && <div><dt>Reports</dt><dd>{run.reportCount}</dd></div>}
            {seesReports && run.inspectedAt && <div><dt>Inspected</dt><dd>{formatDate(run.inspectedAt)}</dd></div>}
          </dl>
          {needsInspection && (
            <div className="stack-sm">
              <p className="muted">
                Watch the video and read the reports below before you decide. If only a detail such as the time is wrong, edit the run. Once it&rsquo;s marked as inspected, you can delete it.
              </p>
              <form action={markRunInspected.bind(null, run.id)}><button className="btn-sm">Mark as inspected</button></form>
            </div>
          )}
          {canEdit && (
            <div className="row wrap">
              <Link className="btn btn-sm" href={`/runs/${run.id}/edit`}><Pencil aria-hidden size={14} /> Edit run</Link>
              {isAdmin && (run.status === "flagged" || run.status === "rejected") && (
                <form action={setRunStatus.bind(null, run.id, "verified")}><button className="btn-sm">Verify</button></form>
              )}
              {canDelete && (
                <form action={deleteRun.bind(null, run.id, boardHref)}>
                  <ConfirmButton label="Delete run" confirm="Delete this run? This cannot be undone." />
                </form>
              )}
            </div>
          )}
          {isAdmin && run.status !== "rejected" && (
            <details className="disclosure">
              <summary className="muted">Reject this run</summary>
              <ActionForm action={reviewRun} submitLabel="Reject run" successMessage="Run rejected.">
                <input type="hidden" name="runId" value={run.id} />
                <input type="hidden" name="status" value="rejected" />
                <label>Reason (shown to the runner)<textarea name="note" rows={2} maxLength={500} placeholder="For example: the F3 screen isn't shown at the start" /></label>
              </ActionForm>
            </details>
          )}
          {me && !isOwner && run.status !== "rejected" && (
            alreadyReported ? (
              <p className="faint"><Flag aria-hidden size={14} /> You reported this run. Thanks!</p>
            ) : (
              <details className="disclosure">
                <summary className="muted"><Flag aria-hidden size={15} /> Report this run</summary>
                <p className="faint">Reporting hides the run from leaderboards until an admin reviews it. Only report runs that break the rules.</p>
                <ActionForm action={reportRun} submitLabel="Send report" successMessage="Thanks. An admin will review this run.">
                  <input type="hidden" name="runId" value={run.id} />
                  <div id="report-help" className="report-help">
                    <p>You must describe what happened. Explain:</p>
                    <ul>
                      <li><strong>What</strong> the player did</li>
                      <li><strong>When</strong> they did it (the time in the video)</li>
                      <li><strong>Why</strong> you believe it was cheated</li>
                    </ul>
                  </div>
                  <label>
                    Description (required)
                    <textarea
                      name="reason"
                      rows={6}
                      required
                      minLength={30}
                      maxLength={1000}
                      aria-describedby="report-help"
                      placeholder="For example: at 1:24 the diamonds appear in their inventory without being mined. The video also skips at that moment, so I think it was edited."
                    />
                  </label>
                </ActionForm>
              </details>
            )
          )}
        </aside>
      </div>

      {run.status === "verified" && (
        <section className="panel item-compare" aria-label="How this run compares">
          <CompareCurve id="run" period="all" runners={curveRunners} signedIn={me !== null} run={{ yours: isOwner }} />
        </section>
      )}

      {seesReports && reports.length > 0 && (
        <section className="stack panel" aria-labelledby="reports-heading">
          <h2 id="reports-heading">Reports <span className="faint">{reports.length}</span></h2>
          <ul className="rows">
            {reports.map((r) => (
              <li key={r.id} className="comment">
                <span>
                  {isAdmin && <><Link className="player" href={`/profile/${r.reporter.id}`}>{displayName(r.reporter)}</Link>{" "}</>}
                  <span className="faint">{formatDate(r.createdAt)}</span>
                </span>
                <p className="prose">{r.reason}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="stack" aria-labelledby="comments-heading">
        <h2 id="comments-heading">Comments <span className="faint">{comments.length}</span></h2>
        {me ? (
          <ActionForm action={addComment} submitLabel="Post comment" resetOnSuccess>
            <input type="hidden" name="runId" value={run.id} />
            <label><span className="sr-only">Add a comment</span><textarea name="text" rows={2} required maxLength={1000} placeholder="Say something nice, or ask how they did it" /></label>
          </ActionForm>
        ) : (
          <p className="muted"><Link className="link" rel="nofollow" href={`/login?next=${encodeURIComponent(`/runs/${run.id}`)}`}>Log in</Link> to comment.</p>
        )}
        {comments.length === 0 && <p className="faint">No comments yet. Be the first!</p>}
        <ul className="rows">
          {comments.map(({ comment, author }) => (
            <li key={comment.id} className="comment">
              <div className="row spread">
                <span>
                  <Link className="player" href={`/profile/${author.id}`}>{displayName(author)}</Link>{" "}
                  <span className="faint">{formatDate(comment.createdAt)}</span>
                </span>
                {(me?.id === author.id || isAdmin) && (
                  <form action={deleteComment.bind(null, comment.id)}>
                    <ConfirmButton label="Delete" confirm="Delete this comment?" />
                  </form>
                )}
              </div>
              <p className="prose">{comment.text}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
