import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { addComment, deleteComment, deleteRun, reportRun, setRunStatus } from "@/app/actions";
import { ActionForm, ConfirmButton } from "@/components/action-form";
import { getComments, getRun, getRunRank } from "@/lib/queries";
import { displayName, getCurrentUser } from "@/lib/session";
import { formatDate, formatTime } from "@/lib/time";
import { videoEmbedUrl } from "@/lib/video";

export async function generateMetadata({ params }: PageProps<"/runs/[id]">): Promise<Metadata> {
  const row = await getRun((await params).id);
  return { title: row ? `${row.block.name} in ${formatTime(row.run.timeMs)}` : "Run not found" };
}

export default function RunPage(props: PageProps<"/runs/[id]">) {
  return (
    <Suspense fallback={<p>Loading run…</p>}>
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

  return (
    <div className="stack">
      <Link href={`/blocks/${block.id}${run.seedType === "set" ? "?seed=set" : ""}`}>← {block.name} leaderboard</Link>

      <header className="stack">
        <h1>{block.name}</h1>
        <p className="time">{formatTime(run.timeMs)}</p>
        <p>
          by {player ? <Link href={`/profile/${player.id}`}>{displayName(player)}</Link> : run.playerName}
          {rank && ` · Rank #${rank}`}
          {rank === 1 && " · World Record"}
        </p>
        {run.status !== "verified" && (
          <p role="note" className="error">
            This run is {run.status} and hidden from leaderboards{run.status === "flagged" ? " while an admin reviews it" : ""}.
          </p>
        )}
      </header>

      <section aria-label="Video">
        {embed ? (
          <iframe
            src={embed}
            title={`${block.name} run video`}
            width="640"
            height="360"
            allow="encrypted-media; picture-in-picture"
            allowFullScreen
          />
        ) : null}
        <p><a href={run.videoUrl} target="_blank" rel="noreferrer">Watch video</a></p>
      </section>

      <dl className="stack">
        <div><dt>Submitted</dt><dd>{formatDate(run.createdAt)}</dd></div>
        {run.minecraftVersion && <div><dt>Version</dt><dd>{run.minecraftVersion}</dd></div>}
        <div><dt>Seed type</dt><dd>{run.seedType === "random" ? "Random Seed" : "Set Seed"}</dd></div>
        {run.seed && <div><dt>Seed</dt><dd>{run.seed}</dd></div>}
        {run.notes && <div><dt>Notes</dt><dd className="prose">{run.notes}</dd></div>}
        {isAdmin && <div><dt>Reports</dt><dd>{run.reportCount}</dd></div>}
      </dl>

      <div className="row wrap">
        {isAdmin && run.status !== "verified" && (
          <form action={setRunStatus.bind(null, run.id, "verified")}><button>Verify</button></form>
        )}
        {isAdmin && run.status !== "rejected" && (
          <form action={setRunStatus.bind(null, run.id, "rejected")}><button>Reject</button></form>
        )}
        {(isOwner || isAdmin) && (
          <form action={deleteRun.bind(null, run.id)}>
            <ConfirmButton label="Delete run" confirm="Delete this run? This cannot be undone." />
          </form>
        )}
      </div>

      {me && !isOwner && (
        <details>
          <summary>Report this run</summary>
          <ActionForm action={reportRun} submitLabel="Send report" successMessage="Thanks, an admin will review this run.">
            <input type="hidden" name="runId" value={run.id} />
            <label>Reason<textarea name="reason" rows={3} required minLength={3} /></label>
          </ActionForm>
        </details>
      )}

      <section className="stack" aria-labelledby="comments-heading">
        <h2 id="comments-heading">Comments ({comments.length})</h2>
        {me ? (
          <ActionForm action={addComment} submitLabel="Post comment" resetOnSuccess>
            <input type="hidden" name="runId" value={run.id} />
            <label>Add a comment<textarea name="text" rows={2} required maxLength={1000} /></label>
          </ActionForm>
        ) : (
          <p><Link href={`/login?next=${encodeURIComponent(`/runs/${run.id}`)}`}>Log in</Link> to comment.</p>
        )}
        <ul className="stack">
          {comments.map(({ comment, author }) => (
            <li key={comment.id} className="card stack">
              <span>
                <Link href={`/profile/${author.id}`}>{displayName(author)}</Link>{" "}
                <small className="muted">{formatDate(comment.createdAt)}</small>
              </span>
              <p className="prose">{comment.text}</p>
              {(me?.id === author.id || isAdmin) && (
                <form action={deleteComment.bind(null, comment.id)}>
                  <ConfirmButton label="Delete" confirm="Delete this comment?" />
                </form>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
