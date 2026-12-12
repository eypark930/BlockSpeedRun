import { ChevronLeft, ExternalLink, Flag, Trophy } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { addComment, deleteComment, deleteRun, reportRun, setRunStatus } from "@/app/actions";
import { ActionForm, ConfirmButton } from "@/components/action-form";
import { BlockImage } from "@/components/block-image";
import { getComments, getRun, getRunRank } from "@/lib/queries";
import { displayName, getCurrentUser } from "@/lib/session";
import { formatDate, formatTime } from "@/lib/time";
import { isHttpUrl, videoEmbedUrl } from "@/lib/video";

export async function generateMetadata({ params }: PageProps<"/runs/[id]">): Promise<Metadata> {
  const row = await getRun((await params).id);
  return { title: row ? `${row.block.name} in ${formatTime(row.run.timeMs)}` : "Run not found" };
}

export default function RunPage(props: PageProps<"/runs/[id]">) {
  return (
    <Suspense fallback={<p className="muted">Loading run…</p>}>
      <RunDetails {...props} />
    </Suspense>
  );
}

async function RunDetails({ params }: PageProps<"/runs/[id]">) {
  const { id } = await params;
  const [row, comments, me] = await Promise.all([getRun(id), getComments(id), getCurrentUser()]);
  if (!row) notFound();
  const { run, block, player } = row;
  const rank = await getRunRank(run);
  const embed = videoEmbedUrl(run.videoUrl);
  const isOwner = me && run.userId === me.id;
  const isAdmin = me?.role === "admin";
  const seedLabel = run.seedType === "random" ? "Random Seed" : "Set Seed";

  return (
    <div className="stack-lg">
      <Link className="breadcrumb" href={`/blocks/${block.id}${run.seedType === "set" ? "?seed=set" : ""}`}>
        <ChevronLeft aria-hidden size={14} /> {block.name} leaderboard
      </Link>

      <header className="item-hero">
        <BlockImage src={block.imageUrl} name={block.name} size="lg" />
        <div className="stack-sm grow">
          <h1>{block.name}</h1>
          <p className="muted">
            by{" "}
            {player ? (
              <Link className="player" href={`/profile/${player.id}`}>{displayName(player)}</Link>
            ) : (
              <span className="player">{run.playerName}</span>
            )}
            {" · "}{seedLabel}
          </p>
          <div className="row wrap">
            {rank === 1 && <span className="badge badge-gold"><Trophy aria-hidden size={12} /> World record</span>}
            {rank && rank > 1 && <span className="badge badge-grass">Rank #{rank}</span>}
            {run.status !== "verified" && <span className="badge badge-danger">{run.status === "flagged" ? "Under review" : "Rejected"}</span>}
          </div>
        </div>
        <span className="time time-xl">{formatTime(run.timeMs)}</span>
      </header>

      {run.status !== "verified" && (
        <p role="note" className="notice notice-danger">
          This run is hidden from leaderboards{run.status === "flagged" ? " while an admin reviews a report about it" : " because an admin rejected it"}.
        </p>
      )}

      <div className="run-layout">
        <section aria-label="Video" className="stack">
          {embed ? (
            <iframe className="video" src={embed} title={`${block.name} run video`} allow="encrypted-media; picture-in-picture" allowFullScreen />
          ) : null}
          {isHttpUrl(run.videoUrl) ? (
            <a className="link row" href={run.videoUrl} target="_blank" rel="noreferrer">
              <ExternalLink aria-hidden size={15} /> Watch the video{embed ? " on YouTube" : ""}
            </a>
          ) : (
            // Some runs imported from the old site were submitted without a video link.
            <p className="muted">No video link was submitted with this run.</p>
          )}
        </section>

        <aside className="panel stack">
          <dl className="facts">
            <div><dt>Submitted</dt><dd>{formatDate(run.createdAt)}</dd></div>
            {run.minecraftVersion && <div><dt>Version</dt><dd>{run.minecraftVersion}</dd></div>}
            <div><dt>Seed type</dt><dd>{seedLabel}</dd></div>
            {run.seed && <div><dt>Seed</dt><dd>{run.seed}</dd></div>}
            {run.notes && <div><dt>Notes</dt><dd className="prose">{run.notes}</dd></div>}
            {isAdmin && <div><dt>Reports</dt><dd>{run.reportCount}</dd></div>}
          </dl>
          {(isAdmin || isOwner) && (
            <div className="row wrap">
              {isAdmin && run.status !== "verified" && (
                <form action={setRunStatus.bind(null, run.id, "verified")}><button className="btn-sm">Verify</button></form>
              )}
              {isAdmin && run.status !== "rejected" && (
                <form action={setRunStatus.bind(null, run.id, "rejected")}><button className="btn-sm">Reject</button></form>
              )}
              <form action={deleteRun.bind(null, run.id)}>
                <ConfirmButton label="Delete run" confirm="Delete this run? This cannot be undone." />
              </form>
            </div>
          )}
          {me && !isOwner && (
            <details className="disclosure">
              <summary className="muted"><Flag aria-hidden size={15} /> Report this run</summary>
              <ActionForm action={reportRun} submitLabel="Send report" successMessage="Thanks. An admin will review this run.">
                <input type="hidden" name="runId" value={run.id} />
                <label>What’s wrong with it?<textarea name="reason" rows={3} required minLength={3} placeholder="For example: the F3 screen is never shown" /></label>
              </ActionForm>
            </details>
          )}
        </aside>
      </div>

      <section className="stack" aria-labelledby="comments-heading">
        <h2 id="comments-heading">Comments <span className="faint">{comments.length}</span></h2>
        {me ? (
          <ActionForm action={addComment} submitLabel="Post comment" resetOnSuccess>
            <input type="hidden" name="runId" value={run.id} />
            <label><span className="sr-only">Add a comment</span><textarea name="text" rows={2} required maxLength={1000} placeholder="Say something nice, or ask how they did it" /></label>
          </ActionForm>
        ) : (
          <p className="muted"><Link className="link" href={`/login?next=${encodeURIComponent(`/runs/${run.id}`)}`}>Log in</Link> to comment.</p>
        )}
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
