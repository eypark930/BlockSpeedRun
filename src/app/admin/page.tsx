import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { deleteRun, setRunStatus } from "@/app/actions";
import { ConfirmButton } from "@/components/action-form";
import { RUN_STATUSES, type RunStatus } from "@/db/schema";
import { listRunsForAdmin } from "@/lib/queries";
import { displayName, requireAdmin } from "@/lib/session";
import { formatDate, formatTime } from "@/lib/time";

export const metadata: Metadata = { title: "Manage runs" };

export default function AdminRunsPage({ searchParams }: PageProps<"/admin">) {
  return (
    <Suspense fallback={<p className="muted">Loading runs…</p>}>
      <RunTable searchParams={searchParams} />
    </Suspense>
  );
}

async function RunTable({ searchParams }: Pick<PageProps<"/admin">, "searchParams">) {
  await requireAdmin();
  const sp = await searchParams;
  const status = RUN_STATUSES.find((s) => s === sp.status) as RunStatus | undefined;
  const runs = await listRunsForAdmin(status ?? "flagged");

  return (
    <section className="stack" aria-labelledby="runs-heading">
      <h2 id="runs-heading">Runs</h2>
      <nav aria-label="Run status">
        <ul className="segmented">
          {RUN_STATUSES.map((s) => (
            <li key={s}>
              <Link style={{ textTransform: "capitalize" }} href={`/admin?status=${s}`} aria-current={(status ?? "flagged") === s ? "true" : undefined}>{s}</Link>
            </li>
          ))}
        </ul>
      </nav>
      {runs.length === 0 ? (
        <div className="panel"><p className="muted">No {status ?? "flagged"} runs.</p></div>
      ) : (
        <div className="table-wrap"><table>
          <thead>
            <tr><th>Block</th><th>Player</th><th>Time</th><th>Seed</th><th>Reports</th><th>Date</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {runs.map(({ run, block, player }) => (
              <tr key={run.id}>
                <td><Link className="player" href={`/blocks/${block.id}`}>{block.name}</Link></td>
                <td>{player ? displayName(player) : run.playerName}</td>
                <td><Link href={`/runs/${run.id}`} className="time">{formatTime(run.timeMs)}</Link></td>
                <td>{run.seedType}</td>
                <td>{run.reportCount}</td>
                <td>{formatDate(run.createdAt)}</td>
                <td className="row">
                  {RUN_STATUSES.filter((s) => s !== run.status).map((s) => (
                    <form key={s} action={setRunStatus.bind(null, run.id, s)}>
                      <button className="btn-sm">{s === "verified" ? "Verify" : s === "flagged" ? "Flag" : "Reject"}</button>
                    </form>
                  ))}
                  <form action={deleteRun.bind(null, run.id)}>
                    <ConfirmButton label="Delete" confirm="Delete this run? This cannot be undone." />
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
    </section>
  );
}
