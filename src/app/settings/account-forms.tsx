"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";

const LABELS: Record<string, string> = { google: "Google", discord: "Discord" };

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
}: {
  email: string;
  hasPassword: boolean;
  linked: string[];
  available: ("google" | "discord")[];
}) {
  const router = useRouter();
  const [pw, setPw] = useStatus();
  const [del, setDel] = useStatus();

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
          <div><dt>Password</dt><dd>{hasPassword ? "Set" : "None (you log in with " + linked.map((p) => LABELS[p] ?? p).join(" or ") + ")"}</dd></div>
          {linked.length > 0 && <div><dt>Linked</dt><dd>{linked.map((p) => LABELS[p] ?? p).join(", ")}</dd></div>}
        </dl>
        {available.length > 0 && (
          <div className="row wrap">
            {available.map((p) => (
              <button key={p} type="button" className="btn-sm" onClick={() => authClient.linkSocial({ provider: p, callbackURL: "/settings" })}>
                Link {LABELS[p]}
              </button>
            ))}
          </div>
        )}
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
