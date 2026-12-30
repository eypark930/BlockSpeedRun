import { Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/link";
import { Suspense } from "react";
import { bulkReview, deleteRun, setRunStatus } from "@/app/actions";
import { ActionForm, ConfirmButton } from "@/components/action-form";
import { BlockImage } from "@/components/block-image";
import { REVIEW_STATUSES, type RunStatus } from "@/db/schema";
import { getAdminStats, getReportsForRuns, searchRunsForAdmin } from "@/lib/queries";
import { displayName, requireAdmin } from "@/lib/session";
import { formatDate, formatTime } from "@/lib/time";

export const metadata: Metadata = { title: "Manage runs" };

const FILTERS = ["flagged", "verified", "obsolete", "rejected", "all"] as const;
type Filter = (typeof FILTERS)[number];
const LABEL: Record<Filter, string> = { flagged: "Reported", verified: "Live", obsolete: "Obsolete", rejected: "Rejected", all: "All" };

export default function AdminRunsPage({ searchParams }: PageProps<"/admin">) {
  return (
    <Suspense fallback={<p className="muted">Loading runs…</p>}>
      <RunQueue searchParams={searchParams} />
    </Suspense>
  );
}

async function RunQueue({ searchParams }: Pick<PageProps<"/admin">, "searchParams">) {
  await requireAdmin();
  const sp = await searchParams;
  const filter: Filter = FILTERS.find((s) => s === sp.status) ?? "flagged";
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const [stats, runs] = await Promise.all([
    getAdminStats(),
    searchRunsForAdmin({ status: filter === "all" ? undefined : (filter as RunStatus), q: q || undefined }),
  ]);
  const reports = await getReportsForRuns(runs.filter((r) => r.run.reportCount > 0).map((r) => r.run.id));
  const href = (status: Filter) => `/admin?status=${status}${q ? `&q=${encodeURIComponent(q)}` : ""}`;

  return (
    <div className="stack-lg">
      <dl className="stats">
        <div><dt><Link href="/admin?status=flagged">Waiting for review</Link></dt><dd>{stats.flagged}</dd></div>
        <div><dt>Runs in the last day</dt><dd>{stats.runsToday}</dd></div>
        <div><dt><Link href="/admin/users">Players</Link></dt><dd>{stats.users}</dd></div>
        <div><dt><Link href="/admin/users?filter=banned">Banned</Link></dt><dd>{stats.banned}</dd></div>
      </dl>

      <section className="stack" aria-labelledby="runs-heading">
        <h2 id="runs-heading">Runs</h2>
        <p className="muted">
          Reported runs are hidden from leaderboards until you decide. <strong>Verify</strong> puts a run back and clears its reports;{" "}
          <strong>Reject</strong> keeps it hidden and tells the runner (open the run to add a reason).
        </p>
        <div className="row wrap spread">
          <nav aria-label="Run status">
            <ul className="segmented">
              {FILTERS.map((s) => (
                <li key={s}>
                  <Link href={href(s)} aria-current={filter === s ? "true" : undefined}>
                    {LABEL[s]}{s === "flagged" && stats.flagged > 0 ? ` (${stats.flagged})` : ""}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <form role="search" className="search" action="/admin">
            <input type="hidden" name="status" value={filter} />
            <Search aria-hidden size={18} />
            <input type="search" name="q" defaultValue={q} placeholder="Item or player" aria-label="Search runs" />
            <button type="submit">Search</button>
          </form>
        </div>

        {runs.length === 0 ? (
          <div className="panel"><p className="muted">{filter === "flagged" && !q ? "Nothing to review. Nice." : "No runs match."}</p></div>
        ) : (
          <>
            <ActionForm id="bulk-form" action={bulkReview} submitLabel="Apply to selected" className="row wrap bulk-bar" successMessage="Done." resetOnSuccess>
              <label className="row">
                With selected runs:
                <select name="status" defaultValue={filter === "flagged" ? "verified" : "rejected"}>
                  <option value="verified">Verify (put back on leaderboards)</option>
                  <option value="rejected">Reject (hide)</option>
                  <option value="flagged">Flag for review</option>
                </select>
              </label>
            </ActionForm>
            <div className="table-wrap"><table>
              <thead>
                <tr><th><span className="sr-only">Select</span></th><th>Item</th><th>Player</th><th>Time</th><th>Seed</th><th>Reports</th><th>Submitted</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {runs.map(({ run, block, player }) => (
                  <tr key={run.id}>
                    {/* Joins the bulk form above through its form attribute. */}
                    <td><input type="checkbox" name="runIds" value={run.id} form="bulk-form" aria-label={`Select ${block.name} run by ${player ? displayName(player) : run.playerName}`} /></td>
                    <td>
                      <span className="row">
                        <BlockImage src={block.imageUrl} name={block.name} size="sm" />
                        <Link className="player" href={`/blocks/${block.id}`}>{block.name}</Link>
                      </span>
                    </td>
                    <td>{player ? <Link href={`/profile/${player.id}`}>{displayName(player)}</Link> : run.playerName}</td>
                    <td><Link href={`/runs/${run.id}`} className="time">{formatTime(run.timeMs)}</Link></td>
                    <td>{run.seedType === "random" ? "Random" : "Set"}</td>
                    <td>
                      {run.reportCount > 0 ? (
                        <details className="disclosure">
                          <summary>{run.reportCount}</summary>
                          <ul className="report-list">
                            {(reports.get(run.id) ?? []).map((r) => (
                              <li key={r.id}><strong>{displayName(r.reporter)}:</strong> {r.reason}</li>
                            ))}
                          </ul>
                        </details>
                      ) : (
                        <span className="faint">0</span>
                      )}
                      {run.status === "rejected" && run.reviewNote && <small className="faint">Rejected: {run.reviewNote}</small>}
                    </td>
                    <td>{formatDate(run.createdAt)}</td>
                    <td>
                      <span className="row">
                        {/* An obsolete run is already off the board; "Verify" would only make it obsolete again. */}
                        {REVIEW_STATUSES.filter((s) => s !== run.status && !(s === "verified" && run.status === "obsolete")).map((s) => (
                          <form key={s} action={setRunStatus.bind(null, run.id, s)}>
                            <button className="btn-sm">{s === "verified" ? "Verify" : s === "flagged" ? "Flag" : "Reject"}</button>
                          </form>
                        ))}
                        <form action={deleteRun.bind(null, run.id, null)}>
                          <ConfirmButton label="Delete" confirm="Delete this run? This cannot be undone." />
                        </form>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          </>
        )}
      </section>
    </div>
  );
}
