"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";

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
  const [mode, setMode] = useState<"signIn" | "signUp">("signIn");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setPending(true);
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email"));
    const password = String(fd.get("password"));
    const { error } =
      mode === "signIn"
        ? await authClient.signIn.email({ email, password })
        : await authClient.signUp.email({ email, password, name: String(fd.get("name")) });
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

      <form onSubmit={onSubmit} className="stack">
        {mode === "signUp" && <label>Display name<input name="name" required maxLength={64} autoComplete="nickname" /></label>}
        <label>Email<input type="email" name="email" required autoComplete="email" /></label>
        <label>
          Password
          <input type="password" name="password" required minLength={8} autoComplete={mode === "signIn" ? "current-password" : "new-password"} />
        </label>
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
