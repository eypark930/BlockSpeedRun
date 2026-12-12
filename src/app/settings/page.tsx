import { and, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { db } from "@/db";
import { account } from "@/db/schema";
import { enabledSocialProviders } from "@/lib/auth";
import { requireUser } from "@/lib/session";
import { AccountForms } from "./account-forms";

export const metadata: Metadata = { title: "Account settings" };

export default function SettingsPage() {
  return (
    <div className="stack-lg" style={{ maxWidth: "36rem" }}>
      <h1>Account settings</h1>
      <Suspense fallback={<p className="muted">Loading…</p>}>
        <Settings />
      </Suspense>
    </div>
  );
}

async function Settings() {
  const me = await requireUser("/settings");
  const accounts = await db.select({ providerId: account.providerId }).from(account).where(eq(account.userId, me.id));
  const [credential] = await db
    .select({ id: account.id })
    .from(account)
    .where(and(eq(account.userId, me.id), eq(account.providerId, "credential")))
    .limit(1);
  const linked = accounts.map((a) => a.providerId).filter((p) => p !== "credential");

  return (
    <div className="stack-lg">
      <section className="panel stack" aria-labelledby="profile-heading">
        <h2 id="profile-heading">Profile</h2>
        <p className="muted">Your username, display name, bio and picture.</p>
        <Link className="btn" href="/profile/edit" style={{ justifySelf: "start" }}>Edit profile</Link>
      </section>
      <AccountForms
        email={me.email}
        hasPassword={Boolean(credential)}
        linked={linked}
        available={enabledSocialProviders.filter((p) => !linked.includes(p))}
      />
    </div>
  );
}
