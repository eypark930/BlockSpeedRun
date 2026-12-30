import type { Metadata } from "next";
import Link from "@/components/link";
import { Suspense } from "react";
import { deleteRun } from "@/app/actions";
import { ConfirmButton } from "@/components/action-form";
import { BlockImage } from "@/components/block-image";
import { listReportedRuns } from "@/lib/queries";
import { canDeleteRun, displayName, requireModerator } from "@/lib/session";
import { formatDate, formatTime } from "@/lib/time";

export const metadata: Metadata = { title: "Reported runs" };

export default function ModerationRunsPage() {
  return (
    <Suspense fallback={<p className="muted">Loading runs…</p>}>
      <ReportedRuns />
    </Suspense>
  );
}

async function ReportedRuns() {
  const me = await requireModerator();
  const runs = await listReportedRuns();

  return (
    <section className="stack" aria-labelledby="runs-heading">
      <h2 id="runs-heading">Reported runs <span className="faint">{runs.length}{runs.length === 100 ? "+" : ""}</span></h2>
      <p className="muted">
        These runs are hidden from leaderboards. Inspect a run first: watch its video, read its reports and mark it as inspected.
        Then you can delete it if it breaks the rules. If only a detail such as the time is wrong, edit the run instead of deleting it.
        If a run looks fine or you&rsquo;ve corrected it, leave it: an admin puts it back.
      </p>
      {runs.length === 0 ? (
        <div className="panel"><p className="muted">No reported runs. Nice.</p></div>
      ) : (
        <div className="table-wrap"><table>
          <thead>
            <tr><th>Item</th><th>Player</th><th>Time</th><th>Seed</th><th>Reports</th><th>Submitted</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {runs.map((r) => (
              <tr key={r.id}>
                <td>
                  <span className="row">
                    <BlockImage src={r.block.imageUrl} name={r.block.name} size="sm" />
                    <Link className="player" href={`/blocks/${r.block.id}`}>{r.block.name}</Link>
                  </span>
                </td>
                <td>{r.player ? <Link href={`/profile/${r.player.id}`}>{displayName(r.player)}</Link> : r.playerName}</td>
                <td><Link href={`/runs/${r.id}`} className="time">{formatTime(r.timeMs)}</Link></td>
                <td>{r.seedType === "random" ? "Random" : "Set"}</td>
                <td>
                  {r.reports.length > 0 ? (
                    <details className="disclosure">
                      <summary>{r.reportCount}</summary>
                      <ul className="report-list">
                        {r.reports.map((report) => <li key={report.id}>{report.reason}</li>)}
                      </ul>
                    </details>
                  ) : (
                    // Flagged by an admin, or imported from the old site without its reports.
                    <span className="faint">No details</span>
                  )}
                </td>
                <td>{formatDate(r.createdAt)}</td>
                <td>
                  <div className="row">
                    {r.inspectedAt ? (
                      <span className="badge badge-grass">Inspected</span>
                    ) : (
                      <Link className="btn btn-sm" href={`/runs/${r.id}`}>Inspect</Link>
                    )}
                    <Link className="btn btn-sm" href={`/runs/${r.id}/edit`}>Edit</Link>
                    {canDeleteRun(me, r) && (
                      <form action={deleteRun.bind(null, r.id, null)}>
                        <ConfirmButton label="Delete" confirm="Delete this run? This cannot be undone." />
                      </form>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
    </section>
  );
}
