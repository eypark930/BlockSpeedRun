import Link from "next/link";
import { getNotifications } from "@/lib/queries";
import { displayName, getCurrentUser } from "@/lib/session";
import { NotificationBell, type NotificationItem } from "./notification-bell";
import { SignOutButton } from "./sign-out-button";

export async function UserNav() {
  const me = await getCurrentUser();
  if (!me) return <Link href="/login">Login</Link>;

  const rows = await getNotifications(me.id);
  const items: NotificationItem[] = rows.map(({ notification: n, actor, run, blockName }) => ({
    id: n.id,
    read: n.read,
    createdAt: n.createdAt.toISOString(),
    actorName: displayName(actor),
    actorId: actor?.id ?? null,
    text: n.type === "new_follower" ? "started following you" : `submitted a new run${blockName ? ` on ${blockName}` : ""}`,
    href: n.type === "new_run" && run ? `/runs/${run.id}` : actor ? `/profile/${actor.id}` : "/",
  }));

  return (
    <>
      {me.role === "admin" && <Link href="/admin">Manage</Link>}
      <NotificationBell items={items} />
      <Link href={`/profile/${me.id}`}>{displayName(me)}</Link>
      <SignOutButton />
    </>
  );
}
