import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "@/components/link";
import { Suspense } from "react";
import { db } from "@/db";
import { account } from "@/db/schema";
import { enabledSocialProviders } from "@/lib/auth";
import { requireUser } from "@/lib/session";
import { AccountForms } from "./account-forms";

export const metadata: Metadata = { title: "Account settings" };

export default function SettingsPage({ searchParams }: PageProps<"/settings">) {
  return (
    <div className="stack-lg" style={{ maxWidth: "36rem" }}>
      <h1>Account settings</h1>
      <Suspense fallback={<p className="muted">Loading…</p>}>
        <Settings searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Settings({ searchParams }: Pick<PageProps<"/settings">, "searchParams">) {
  const me = await requireUser("/settings");
  const [{ error }, accounts] = await Promise.all([
    searchParams,
    db.select({ id: account.id, providerId: account.providerId }).from(account).where(eq(account.userId, me.id)),
  ]);
  const linked = accounts.filter((a) => a.providerId !== "credential");

  return (
    <div className="stack-lg">
      <section className="panel stack" aria-labelledby="profile-heading">
        <h2 id="profile-heading">Profile</h2>
        <p className="muted">Your username, display name, bio and picture.</p>
        <Link className="btn" href="/profile/edit" style={{ justifySelf: "start" }}>Edit profile</Link>
      </section>
      <AccountForms
        email={me.email}
        hasPassword={linked.length < accounts.length}
        linked={linked}
        available={enabledSocialProviders.filter((p) => !linked.some((a) => a.providerId === p))}
        linkError={typeof error === "string" ? error : undefined}
      />
    </div>
  );
}
