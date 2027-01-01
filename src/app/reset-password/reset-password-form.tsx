"use client";

import Link from "@/components/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";

export function ResetPasswordForm() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordFormInner />
    </Suspense>
  );
}

function ResetPasswordFormInner() {
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get("token");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (!token || params.get("error")) {
    return (
      <div className="stack">
        <p role="alert" className="notice notice-danger">This reset link is invalid or has expired.</p>
        <Link className="link" href="/forgot-password">Send a new link</Link>
      </div>
    );
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const newPassword = String(fd.get("password"));
    if (newPassword !== String(fd.get("confirm"))) return setError("The passwords don’t match.");
    setError(null);
    setPending(true);
    const { error } = await authClient.resetPassword({ newPassword, token: token! });
    setPending(false);
    if (error) return setError(error.message ?? "Something went wrong. Please try again.");
    router.push("/login?reset=1");
  }

  return (
    <form onSubmit={onSubmit} className="stack">
      <label>New password<input type="password" name="password" required minLength={8} autoComplete="new-password" /></label>
      <label>Type it again<input type="password" name="confirm" required minLength={8} autoComplete="new-password" /></label>
      {error && <p role="alert" className="notice notice-danger">{error}</p>}
      <button type="submit" className="btn-primary" disabled={pending} style={{ justifySelf: "start" }}>
        {pending ? "Saving…" : "Save new password"}
      </button>
    </form>
  );
}
