import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { RunStatus } from "@/db/schema";
import { auth } from "./auth";

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  username: string | null;
  role: string;
};

/** The signed-in user, or null. Reads request headers, so call it inside a <Suspense> boundary. */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const u = session.user as typeof session.user & { username?: string | null; role?: string | null };
  // Banning revokes sessions, but a cached session cookie could outlive that by a moment.
  if (session.user.banned) return null;
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    image: u.image ?? null,
    username: u.username ?? null,
    role: u.role ?? "user",
  };
}

export async function requireUser(next = "/"): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser("/admin");
  if (user.role !== "admin") redirect("/");
  return user;
}

/**
 * Moderators see reported runs and members, inspect, edit and delete reported runs and ban members: nothing else.
 * Admins can do all of that too. Only select public columns for anything shown behind this check.
 */
export async function requireModerator(): Promise<CurrentUser> {
  const user = await requireUser("/moderation");
  if (user.role !== "moderator" && user.role !== "admin") redirect("/");
  return user;
}

/** Players edit their own runs, moderators any run that's reported right now (to correct a time, say), admins every run. */
export function canEditRun(me: CurrentUser | null, run: { userId: string | null; status: RunStatus }) {
  if (!me) return false;
  return run.userId === me.id || me.role === "admin" || (me.role === "moderator" && run.status === "flagged");
}

type DeletableRun = { userId: string | null; status: RunStatus; inspectedAt: Date | null };

/** Players delete their own runs, moderators any run that's reported right now and inspected, admins every run. */
export function canDeleteRun(me: CurrentUser | null, run: DeletableRun) {
  if (!me) return false;
  return (
    run.userId === me.id ||
    me.role === "admin" ||
    (me.role === "moderator" && run.status === "flagged" && run.inspectedAt !== null)
  );
}

export const isAdmin = (user: CurrentUser | null) => user?.role === "admin";

/** The name shown for a player everywhere on the site. */
export function displayName(
  u: { username?: string | null; name?: string | null } | null | undefined,
  fallback = "Unknown player",
) {
  return u?.username || u?.name || fallback;
}
