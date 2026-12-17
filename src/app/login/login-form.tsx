"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { USERNAME_HINT } from "@/lib/username";

const LABELS = { google: "Google", discord: "Discord" } as const;

export function LoginForm(props: { socialProviders: (keyof typeof LABELS)[] }) {
  return (
    <Suspense fallback={null}>
      <LoginFormInner {...props} />
    </Suspense>
  );
}

function LoginFormInner({ socialProviders }: { socialProviders: (keyof typeof LABELS)[] }) {
  const router = useRouter();
  const params = useSearchParams();
  const rawNext = params.get("next") ?? "/";
  // Only allow same-site redirects after login.
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/";
  const [mode, setMode] = useState<"signIn" | "signUp">(params.get("signup") ? "signUp" : "signIn");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setPending(true);
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email")).trim();
    const password = String(fd.get("password"));
    const { error } =
      mode === "signIn"
        ? await authClient.signIn.email({ email, password })
        : await authClient.signUp.email({
            email,
            password,
            username: String(fd.get("username")),
            // The display name starts as the username; it can be changed on the profile.
            name: String(fd.get("username")),
          });
    setPending(false);
    if (error) return setError(error.message ?? "Something went wrong. Please try again.");
    router.push(next);
    router.refresh();
  }

  return (
    <div className="stack">
      {socialProviders.map((p) => (
        <button key={p} type="button" style={{ width: "100%" }} onClick={() => authClient.signIn.social({ provider: p, callbackURL: next })}>
          Continue with {LABELS[p]}
        </button>
      ))}

      {params.get("reset") && <p role="status" className="notice notice-success">Password changed. Log in with your new password.</p>}
      <form onSubmit={onSubmit} className="stack">
        {mode === "signUp" && (
          <label>
            Username
            <input name="username" required minLength={3} maxLength={32} pattern="[a-zA-Z0-9_\-]+" autoComplete="username" />
            <small className="faint">Shown on leaderboards. {USERNAME_HINT}</small>
          </label>
        )}
        {mode === "signIn" ? (
          <label>
            Email or username
            <input name="email" required autoComplete="username" autoCapitalize="none" spellCheck={false} />
          </label>
        ) : (
          <label>Email<input type="email" name="email" required autoComplete="email" /></label>
        )}
        <label>
          Password
          <input type="password" name="password" required minLength={8} autoComplete={mode === "signIn" ? "current-password" : "new-password"} />
        </label>
        {mode === "signIn" && (
          <Link className="link faint" href="/forgot-password" style={{ justifySelf: "start" }}>Forgot your password?</Link>
        )}
        {error && <p role="alert" className="notice notice-danger">{error}</p>}
        <button type="submit" className="btn-primary" disabled={pending}>
          {pending ? "Working…" : mode === "signIn" ? "Log in" : "Create account"}
        </button>
      </form>

      <button type="button" className="btn-ghost" onClick={() => { setMode(mode === "signIn" ? "signUp" : "signIn"); setError(null); }}>
        {mode === "signIn" ? "Need an account? Sign up" : "Have an account? Log in"}
      </button>
    </div>
  );
}
