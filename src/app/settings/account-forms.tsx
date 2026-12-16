"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";

const LABELS: Record<string, string> = { google: "Google", discord: "Discord" };

/** Why linking failed, by the code Better Auth sends back to this page (`?error=`). */
const LINK_ERRORS: Record<string, string> = {
  "account_already_linked_to_different_user": "That account is already linked to another BlockSpeedRun account. Unlink it there first.",
  "access_denied": "Linking was cancelled.",
};

type Status = { error?: string; ok?: string; pending?: boolean };

function useStatus() {
  const [status, setStatus] = useState<Status>({});
  return [status, setStatus] as const;
}

function Feedback({ status }: { status: Status }) {
  if (status.error) return <p role="alert" className="notice notice-danger">{status.error}</p>;
  if (status.ok) return <p role="status" className="success">{status.ok}</p>;
  return null;
}

export function AccountForms({
  email,
  hasPassword,
  linked,
  available,
  linkError,
}: {
  email: string;
  hasPassword: boolean;
  linked: { id: string; providerId: string }[];
  available: ("google" | "discord")[];
  linkError?: string;
}) {
  const router = useRouter();
  const [pw, setPw] = useStatus();
  const [del, setDel] = useStatus();
  const [link, setLink] = useState<Status>(
    linkError ? { error: LINK_ERRORS[linkError] ?? "Couldn’t link that account. Please try again." } : {},
  );
  const linkedNames = linked.map((a) => LABELS[a.providerId] ?? a.providerId);
  // Without a password, the last linked account is the only way to log in, so it has to stay.
  const canUnlink = hasPassword || linked.length > 1;

  async function linkProvider(provider: "google" | "discord") {
    setLink({ pending: true });
    const { error } = await authClient.linkSocial({ provider, callbackURL: "/settings", errorCallbackURL: "/settings" });
    // On success the browser is already on its way to the provider.
    if (error) setLink({ error: error.message ?? "Couldn’t link that account. Please try again." });
  }

  async function unlinkProvider(accountId: string, label: string) {
    if (!window.confirm(`Unlink ${label}? You won't be able to log in with it any more.`)) return;
    setLink({ pending: true });
    const { error } = await authClient.unlinkAccount({ accountId });
    if (error) {
      return setLink({
        error:
          error.code === "SESSION_NOT_FRESH"
            ? "For your security, log out and log back in, then try again."
            : (error.message ?? `Couldn’t unlink ${label}.`),
      });
    }
    setLink({ ok: `${label} unlinked.` });
    router.refresh();
  }

  async function changePassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const newPassword = String(fd.get("newPassword"));
    if (newPassword !== String(fd.get("confirm"))) return setPw({ error: "The new passwords don’t match." });
    setPw({ pending: true });
    const { error } = await authClient.changePassword({
      currentPassword: String(fd.get("currentPassword")),
      newPassword,
      revokeOtherSessions: true,
    });
    if (error) return setPw({ error: error.message ?? "Couldn’t change your password." });
    form.reset();
    setPw({ ok: "Password changed. You’ve been logged out on your other devices." });
  }

  async function deleteAccount(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!window.confirm("Delete your account for good? Your runs stay on the leaderboards under your current name, but you won't be able to edit them.")) return;
    const fd = new FormData(e.currentTarget);
    setDel({ pending: true });
    const { error } = await authClient.deleteUser(hasPassword ? { password: String(fd.get("password")) } : {});
    if (error) {
      return setDel({
        error:
          error.status === 400 && !hasPassword
            ? "For your security, log out and log back in, then try again."
            : (error.message ?? "Couldn’t delete your account."),
      });
    }
    router.push("/");
    router.refresh();
  }

  return (
    <>
      <section className="panel stack" aria-labelledby="login-heading">
        <h2 id="login-heading">Login</h2>
        <dl className="facts">
          <div><dt>Email</dt><dd>{email}</dd></div>
          <div><dt>Password</dt><dd>{hasPassword ? "Set" : "None (you log in with " + linkedNames.join(" or ") + ")"}</dd></div>
          {linked.length > 0 && <div><dt>Linked</dt><dd>{linkedNames.join(", ")}</dd></div>}
        </dl>
        {available.includes("discord") && (
          <p className="muted">
            Link Discord and we&rsquo;ll ping you in our server&rsquo;s #new-world-records channel when you set a world record, or when someone beats yours.
          </p>
        )}
        {linkedNames.includes("Discord") && (
          <p className="muted">You get pinged in our Discord&rsquo;s #new-world-records channel when you set a world record, or when someone beats yours.</p>
        )}
        {(available.length > 0 || (canUnlink && linked.length > 0)) && (
          <div className="row wrap">
            {available.map((p) => (
              <button key={p} type="button" className="btn-sm" disabled={link.pending} onClick={() => linkProvider(p)}>
                Link {LABELS[p]}
              </button>
            ))}
            {canUnlink && linked.map((a, i) => (
              <button key={a.id} type="button" className="btn-sm btn-ghost" disabled={link.pending} onClick={() => unlinkProvider(a.id, linkedNames[i])}>
                Unlink {linkedNames[i]}
              </button>
            ))}
          </div>
        )}
        <Feedback status={link} />
      </section>

      {hasPassword && (
        <section className="panel stack" aria-labelledby="password-heading">
          <h2 id="password-heading">Change password</h2>
          <form onSubmit={changePassword} className="stack">
            <label>Current password<input type="password" name="currentPassword" required autoComplete="current-password" /></label>
            <label>New password<input type="password" name="newPassword" required minLength={8} autoComplete="new-password" /></label>
            <label>Type the new password again<input type="password" name="confirm" required minLength={8} autoComplete="new-password" /></label>
            <Feedback status={pw} />
            <button type="submit" className="btn-primary" disabled={pw.pending} style={{ justifySelf: "start" }}>
              {pw.pending ? "Saving…" : "Change password"}
            </button>
          </form>
        </section>
      )}

      <section className="panel stack danger-zone" aria-labelledby="delete-heading">
        <h2 id="delete-heading">Delete account</h2>
        <p className="muted">
          This removes your account, follows, comments and notifications. Your runs stay on the leaderboards under your current
          name so records aren&rsquo;t lost. To have your runs removed as well, delete them first or ask an admin.
        </p>
        <form onSubmit={deleteAccount} className="stack">
          {hasPassword && <label>Password<input type="password" name="password" required autoComplete="current-password" /></label>}
          <Feedback status={del} />
          <button type="submit" className="btn-danger" disabled={del.pending} style={{ justifySelf: "start" }}>
            {del.pending ? "Deleting…" : "Delete my account"}
          </button>
        </form>
      </section>
    </>
  );
}
