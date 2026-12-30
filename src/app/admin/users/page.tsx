import { Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/link";
import { Suspense } from "react";
import { banUser, deleteUserAccount, restoreUserRuns, revokeUserSessions, setUserRole, unbanUser } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { listUsersForAdmin } from "@/lib/queries";
import { displayName, requireAdmin } from "@/lib/session";
import { USER_ROLES } from "@/db/schema";
import { formatDate } from "@/lib/time";

export const metadata: Metadata = { title: "Manage players" };

const FILTERS = [
  { value: "", label: "Everyone" },
  { value: "admins", label: "Admins" },
  { value: "moderators", label: "Moderators" },
  { value: "banned", label: "Banned" },
] as const;

const ROLE_LABEL = { user: "Player", moderator: "Moderator", admin: "Admin" };

export default function AdminUsersPage({ searchParams }: PageProps<"/admin/users">) {
  return (
    <Suspense fallback={<p className="muted">Loading players…</p>}>
      <UserManager searchParams={searchParams} />
    </Suspense>
  );
}

async function UserManager({ searchParams }: Pick<PageProps<"/admin/users">, "searchParams">) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const filter = sp.filter === "admins" || sp.filter === "moderators" || sp.filter === "banned" ? sp.filter : undefined;
  const selectedId = typeof sp.user === "string" ? sp.user : undefined;
  const [users, [selected]] = await Promise.all([
    listUsersForAdmin({ q: q || undefined, filter }),
    selectedId ? listUsersForAdmin({ id: selectedId, limit: 1 }) : [],
  ]);
  const query = (extra: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (filter) p.set("filter", filter);
    for (const [k, v] of Object.entries(extra)) if (v) p.set(k, v);
    const s = p.toString();
    return `/admin/users${s ? `?${s}` : ""}`;
  };

  return (
    <div className="stack-lg">
      {selected && (
        // Keyed so what was picked or typed for one player never carries over to the next.
        <section key={selected.id} className="panel stack" aria-labelledby="user-heading">
          <div className="row spread wrap">
            <h2 id="user-heading">{displayName(selected)}</h2>
            <Link className="link" href={query({})}>Close</Link>
          </div>
          <dl className="facts">
            <div><dt>Email</dt><dd>{selected.email}</dd></div>
            <div><dt>Display name</dt><dd>{selected.name}</dd></div>
            <div><dt>Role</dt><dd>{selected.role}</dd></div>
            <div><dt>Runs</dt><dd>{selected.runCount}</dd></div>
            <div><dt>Joined</dt><dd>{formatDate(selected.createdAt)}</dd></div>
            {selected.banned && (
              <div>
                <dt>Banned</dt>
                <dd>
                  {selected.banReason ?? "No reason given"}
                  {selected.banExpires ? ` (until ${formatDate(selected.banExpires)})` : " (permanent)"}
                </dd>
              </div>
            )}
          </dl>
          <div className="row wrap">
            <Link className="btn btn-sm" href={`/profile/${selected.id}`}>View profile</Link>
            <Link className="btn btn-sm" href={`/admin?status=all&q=${encodeURIComponent(selected.username ?? selected.name)}`}>Their runs</Link>
          </div>

          {selected.id === me.id ? (
            <p className="faint">This is you. Another admin has to change your role, ban or delete your account.</p>
          ) : (
            <div className="admin-actions">
              <ActionForm action={setUserRole} submitLabel="Save role" successMessage="Role updated.">
                <h3>Role</h3>
                <input type="hidden" name="userId" value={selected.id} />
                <label>
                  Role
                  <select name="role" defaultValue={selected.role}>
                    {USER_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                  </select>
                </label>
                <p className="faint">
                  Moderators can only see members (never emails), ban them, and see reported runs, edit them, and delete them once inspected. Admins can do everything,
                  including giving out roles.
                </p>
              </ActionForm>

              {selected.banned ? (
                <form action={unbanUser.bind(null, selected.id)} className="stack">
                  <h3>Ban</h3>
                  <p className="faint">Lifting the ban lets them log in again. Their rejected runs stay hidden until you restore them.</p>
                  <button className="btn-primary" style={{ justifySelf: "start" }}>Lift ban</button>
                </form>
              ) : (
                <ActionForm action={banUser} submitLabel="Ban player" successMessage="Player banned.">
                  <h3>Ban</h3>
                  <input type="hidden" name="userId" value={selected.id} />
                  <label>Reason<input name="reason" maxLength={300} placeholder="Shown to admins only" /></label>
                  <label>Days<input name="days" type="number" min={1} max={3650} placeholder="Leave empty for a permanent ban" /></label>
                  <label className="row"><input type="checkbox" name="rejectRuns" value="1" /> Also hide all of their runs</label>
                  <p className="faint">They are logged out everywhere and can&rsquo;t log back in.</p>
                </ActionForm>
              )}

              <div className="stack">
                <h3>Runs and sessions</h3>
                <form action={restoreUserRuns.bind(null, selected.id)}>
                  <button className="btn-sm">Restore their rejected runs</button>
                </form>
                <form action={revokeUserSessions.bind(null, selected.id)}>
                  <button className="btn-sm">Log them out everywhere</button>
                </form>
              </div>

              <ActionForm action={deleteUserAccount} submitLabel="Delete account">
                <h3>Delete</h3>
                <input type="hidden" name="userId" value={selected.id} />
                <label className="row"><input type="checkbox" name="deleteRuns" value="1" /> Also delete all of their runs</label>
                <label className="row"><input type="checkbox" required /> I understand this can&rsquo;t be undone</label>
                <p className="faint">Without the first box, their runs stay on the leaderboards under their name.</p>
              </ActionForm>
            </div>
          )}
        </section>
      )}

      <section className="stack" aria-labelledby="users-heading">
        <h2 id="users-heading">Players <span className="faint">{users.length}{users.length === 100 ? "+" : ""}</span></h2>
        <div className="row wrap spread">
          <nav aria-label="Filter players">
            <ul className="segmented">
              {FILTERS.map((f) => (
                <li key={f.value}>
                  <Link
                    href={`/admin/users${f.value ? `?filter=${f.value}` : ""}${q ? `${f.value ? "&" : "?"}q=${encodeURIComponent(q)}` : ""}`}
                    aria-current={(filter ?? "") === f.value ? "true" : undefined}
                  >
                    {f.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <form role="search" className="search" action="/admin/users">
            {filter && <input type="hidden" name="filter" value={filter} />}
            <Search aria-hidden size={18} />
            <input type="search" name="q" defaultValue={q} placeholder="Name, username or email" aria-label="Search players" />
            <button type="submit">Search</button>
          </form>
        </div>
        {users.length === 0 ? (
          <div className="panel"><p className="muted">No players match.</p></div>
        ) : (
          <div className="table-wrap"><table>
            <thead><tr><th>Player</th><th>Email</th><th>Runs</th><th>Joined</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} aria-current={u.id === selectedId ? "true" : undefined}>
                  <td><Link className="player" href={`/profile/${u.id}`}>{displayName(u)}</Link></td>
                  <td className="faint">{u.email}</td>
                  <td>{u.runCount}</td>
                  <td>{formatDate(u.createdAt)}</td>
                  <td>
                    <span className="row">
                      {u.role === "admin" && <span className="badge badge-grass">Admin</span>}
                      {u.role === "moderator" && <span className="badge badge-grass">Moderator</span>}
                      {u.banned && <span className="badge badge-danger">Banned</span>}
                    </span>
                  </td>
                  <td><Link className="btn btn-sm" href={query({ user: u.id })}>Manage</Link></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </section>
    </div>
  );
}
