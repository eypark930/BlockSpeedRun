"use client";

import Link from "@/components/link";
import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";

export function ForgotPasswordForm() {
  const [state, setState] = useState<"idle" | "pending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setState("pending");
    const email = String(new FormData(e.currentTarget).get("email"));
    const { error } = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
    if (error) {
      setState("idle");
      return setError(error.message ?? "Something went wrong. Please try again.");
    }
    setState("sent");
  }

  if (state === "sent") {
    return (
      <div className="stack">
        <p role="status" className="notice notice-success">
          If an account uses that email, a reset link is on its way. Check your inbox (and spam folder). The link works for one hour.
        </p>
        <p className="muted">
          Signed up with Google or Discord? You don&rsquo;t have a password here: use that button on the <Link className="link" href="/login">login page</Link> instead.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="stack">
      <label>Email<input type="email" name="email" required autoComplete="email" /></label>
      {error && <p role="alert" className="notice notice-danger">{error}</p>}
      <button type="submit" className="btn-primary" disabled={state === "pending"} style={{ justifySelf: "start" }}>
        {state === "pending" ? "Sending…" : "Send reset link"}
      </button>
      <Link className="link faint" href="/login">Back to login</Link>
    </form>
  );
}
