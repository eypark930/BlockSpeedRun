import { Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/link";
import { Suspense } from "react";
import { banMember } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { listMembersForModerators } from "@/lib/queries";
import { requireModerator } from "@/lib/session";
import { formatDate } from "@/lib/time";

export const metadata: Metadata = { title: "Members" };

export default function ModerationMembersPage({ searchParams }: PageProps<"/moderation/members">) {
  return (
    <Suspense fallback={<p className="muted">Loading members…</p>}>
      <Members searchParams={searchParams} />
    </Suspense>
  );
}

async function Members({ searchParams }: Pick<PageProps<"/moderation/members">, "searchParams">) {
  await requireModerator();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const selectedId = typeof sp.user === "string" ? sp.user : undefined;
  const [members, [selected]] = await Promise.all([
    listMembersForModerators({ q: q || undefined }),
    selectedId ? listMembersForModerators({ id: selectedId, limit: 1 }) : [],
  ]);
  const href = (userId?: string) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (userId) p.set("user", userId);
    const s = p.toString();
    return `/moderation/members${s ? `?${s}` : ""}`;
  };

  return (
    <div className="stack-lg">
      {selected && (
        // Keyed so a reason typed for one member never carries over to the next.
        <section key={selected.id} className="panel stack" aria-labelledby="member-heading">
          <div className="row spread wrap">
            <h2 id="member-heading">{selected.role === "user" && !selected.banned ? "Ban " : ""}{selected.shownName}</h2>
            <Link className="link" href={href()}>Close</Link>
          </div>
          {selected.role !== "user" ? (
            <p className="muted">Admins and moderators can only be banned by an admin.</p>
          ) : selected.banned ? (
            <p className="muted">
              Banned{selected.banExpires ? ` until ${formatDate(selected.banExpires)}` : " permanently"}. Only an admin can change or lift a ban.
            </p>
          ) : (
            <ActionForm action={banMember} submitLabel="Ban member">
              <input type="hidden" name="userId" value={selected.id} />
              <label>Reason<input name="reason" maxLength={300} placeholder="Shown to admins only" /></label>
              <label>Days<input name="days" type="number" min={1} max={3650} placeholder="Leave empty for a permanent ban" /></label>
              <p className="faint">They are logged out everywhere and can&rsquo;t log back in. Only an admin can lift the ban.</p>
            </ActionForm>
          )}
        </section>
      )}

      <section className="stack" aria-labelledby="members-heading">
        <div className="row wrap spread">
          <h2 id="members-heading">Members <span className="faint">{members.length}{members.length === 100 ? "+" : ""}</span></h2>
          <form role="search" className="search" action="/moderation/members">
            <Search aria-hidden size={18} />
            <input type="search" name="q" defaultValue={q} placeholder="Player name" aria-label="Search members" />
            <button type="submit">Search</button>
          </form>
        </div>
        {members.length === 0 ? (
          <div className="panel"><p className="muted">No members match.</p></div>
        ) : (
          <div className="table-wrap"><table>
            <thead><tr><th>Player</th><th>Runs</th><th>Joined</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.id} aria-current={m.id === selectedId ? "true" : undefined}>
                  <td><Link className="player" href={`/profile/${m.id}`}>{m.shownName}</Link></td>
                  <td>{m.runCount}</td>
                  <td>{formatDate(m.createdAt)}</td>
                  <td>
                    <span className="row">
                      {m.role === "admin" && <span className="badge badge-grass">Admin</span>}
                      {m.role === "moderator" && <span className="badge badge-grass">Moderator</span>}
                      {m.banned && <span className="badge badge-danger">Banned</span>}
                    </span>
                  </td>
                  <td>{m.role === "user" && !m.banned && <Link className="btn btn-sm" href={href(m.id)}>Ban</Link>}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </section>
    </div>
  );
}
