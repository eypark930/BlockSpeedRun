import type { Metadata } from "next";
import Link from "@/components/link";
import { Suspense } from "react";
import { transferRuns } from "@/app/actions";
import { ConfirmButton } from "@/components/action-form";
import { requireAdmin } from "@/lib/session";
import { formatDate, formatTime } from "@/lib/time";
import { accountLabel, findAccount, listAccountsForSuggestions, listUnclaimedNames, previewTransfer } from "@/lib/transfer-runs";

export const metadata: Metadata = { title: "Transfer old runs" };

export default function AdminTransferPage({ searchParams }: PageProps<"/admin/transfer">) {
  return (
    <Suspense fallback={<p className="muted">Loading…</p>}>
      <TransferManager searchParams={searchParams} />
    </Suspense>
  );
}

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v.trim() : "");

async function TransferManager({ searchParams }: Pick<PageProps<"/admin/transfer">, "searchParams">) {
  await requireAdmin();
  const sp = await searchParams;
  const name = one(sp.name);
  const accountRef = one(sp.account);
  const moved = one(sp.moved);
  const movedTo = one(sp.to);

  const [names, accounts] = await Promise.all([
    listUnclaimedNames(),
    listAccountsForSuggestions(),
  ]);

  return (
    <div className="stack-lg">
      {moved !== "" && movedTo && (
        <p role="status" className="success">
          {Number(moved) === 0
            ? `No runs moved to ${movedTo}: none were left without an account.`
            : `Moved ${moved} ${Number(moved) === 1 ? "run" : "runs"} to ${movedTo}.`}
        </p>
      )}

      <section className="stack panel" aria-labelledby="transfer-heading">
        <h2 id="transfer-heading">Move old runs to an account</h2>
        <p className="faint">
          Runs imported from the old site only have a player name. Pick that name and the account it belongs to; the runs
          move over and then show the account&apos;s name. Only runs with no account yet are moved, so runs already on an
          account are never touched. You see exactly what will move before anything changes.
        </p>
        <form method="get" action="/admin/transfer" className="row wrap daily-form">
          <label className="grow">
            Old player name
            <input name="name" list="transfer-names" required autoComplete="off" placeholder="Name on the old site" defaultValue={name} />
          </label>
          <label className="grow">
            Account
            <input name="account" list="transfer-accounts" required autoComplete="off" placeholder="Username, email or id" defaultValue={accountRef} />
          </label>
          <button type="submit" className="btn-primary" style={{ alignSelf: "end" }}>Preview</button>
        </form>
        <datalist id="transfer-names">
          {names.map((n) => (
            <option key={n.name} value={n.name} label={`${n.runs} ${Number(n.runs) === 1 ? "run" : "runs"}`} />
          ))}
        </datalist>
        <datalist id="transfer-accounts">
          {accounts.map((a) => (
            <option key={a.email} value={a.username || a.email} label={`${a.name} · ${a.email}`} />
          ))}
        </datalist>
      </section>

      {name && accountRef && <Preview name={name} accountRef={accountRef} />}
    </div>
  );
}

async function Preview({ name, accountRef }: { name: string; accountRef: string }) {
  const found = await findAccount(accountRef);
  if ("error" in found) return <p role="alert" className="notice notice-danger">{found.error}</p>;
  const { account } = found;
  const label = accountLabel(account);

  const { runs, owners } = await previewTransfer(name);
  const ownedCount = owners.reduce((n, o) => n + Number(o.runs), 0);
  const elsewhere = owners.filter((o) => o.id !== account.id);

  return (
    <section className="stack panel" aria-labelledby="preview-heading">
      <h2 id="preview-heading">
        {runs.length} {runs.length === 1 ? "run" : "runs"} to move to {label}
      </h2>
      <p className="faint">
        Account: <Link className="link" href={`/profile/${account.id}`}>{label}</Link> · {account.email}
      </p>

      {elsewhere.length > 0 && (
        <p role="alert" className="notice notice-danger">
          Other runs under this name already belong to {elsewhere.map((o) => `${accountLabel(o)} (${o.runs})`).join(", ")}, not
          to {label}. Check you have the right account before moving these.
        </p>
      )}
      {ownedCount > 0 && elsewhere.length === 0 && (
        <p className="faint">{ownedCount} more {ownedCount === 1 ? "run" : "runs"} under this name already belong to {label} and stay as they are.</p>
      )}

      {runs.length === 0 ? (
        <p className="muted">No runs under &ldquo;{name}&rdquo; are left without an account, so there is nothing to move.</p>
      ) : (
        <>
          <form action={transferRuns.bind(null, name, account.id)}>
            <ConfirmButton
              label={`Move ${runs.length} ${runs.length === 1 ? "run" : "runs"} to ${label}`}
              confirm={`Move ${runs.length} ${runs.length === 1 ? "run" : "runs"} by "${name}" to ${label}? This can't be undone from here.`}
            />
          </form>
          <ul className="rows">
            {runs.map((r) => (
              <li key={r.id} className="row wrap panel">
                <strong className="grow">{r.item}</strong>
                <span>{formatTime(r.timeMs)}</span>
                <span className="faint">{formatDate(r.createdAt)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
