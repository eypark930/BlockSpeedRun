import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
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

export const isAdmin = (user: CurrentUser | null) => user?.role === "admin";

/** The name shown for a player everywhere on the site. */
export function displayName(
  u: { username?: string | null; name?: string | null } | null | undefined,
  fallback = "Unknown player",
) {
  return u?.username || u?.name || fallback;
}
