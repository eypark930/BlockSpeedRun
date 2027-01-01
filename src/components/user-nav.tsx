import { Plus, Settings, Shield } from "lucide-react";
import Link from "@/components/link";
import type { NotificationType } from "@/db/schema";
import { getNotifications } from "@/lib/queries";
import { displayName, getCurrentUser } from "@/lib/session";
import { formatTime } from "@/lib/time";
import { NotificationBell, type NotificationItem } from "./notification-bell";
import { SignOutButton } from "./sign-out-button";

function describe(type: NotificationType, blockName: string | null, timeMs: number | null) {
  const on = blockName ? ` on ${blockName}` : "";
  switch (type) {
    case "new_follower":
      return "started following you";
    case "new_run":
      return `submitted a new run${on}`;
    case "new_comment":
      return `commented on your run${on}`;
    case "record_beaten":
      return `took your world record${on}${timeMs != null ? ` with ${formatTime(timeMs)}` : ""}`;
    case "run_rejected":
      return `rejected your run${on}. Open it to see why.`;
    case "run_restored":
      return `reviewed your run${on} and put it back on the leaderboard`;
    case "challenge_beaten":
      return `beat your challenge${on}${timeMs != null ? ` with ${formatTime(timeMs)}` : ""}`;
    case "challenge_answered":
      return `took on your challenge${on}${timeMs != null ? ` and got ${formatTime(timeMs)}` : ""}`;
    case "recruit_run":
      return `joined through your link and submitted their first run${on}`;
  }
}

export async function UserNav() {
  const me = await getCurrentUser();
  if (!me) return <Link href="/login" className="btn btn-primary">Log in</Link>;

  const rows = await getNotifications(me.id);
  const items: NotificationItem[] = rows.map(({ notification: n, actor, run, blockName }) => ({
    id: n.id,
    read: n.read,
    createdAt: n.createdAt.toISOString(),
    // Moderation notices come from "An admin" rather than a named person.
    actorName: n.type === "run_rejected" || n.type === "run_restored" ? "An admin" : displayName(actor),
    actorId: actor?.id ?? null,
    text: describe(n.type, blockName, run?.timeMs ?? null),
    href: run ? `/runs/${run.id}` : actor ? `/profile/${actor.id}` : "/",
  }));

  return (
    <>
      <Link href="/submit" className="btn btn-primary">
        <Plus aria-hidden size={16} /> Submit run
      </Link>
      {me.role === "admin" && (
        <Link href="/admin" className="btn btn-ghost">
          <Shield aria-hidden size={16} /> Manage
        </Link>
      )}
      {me.role === "moderator" && (
        <Link href="/moderation" className="btn btn-ghost">
          <Shield aria-hidden size={16} /> Moderate
        </Link>
      )}
      <NotificationBell items={items} />
      <Link href={`/profile/${me.id}`} className="btn btn-ghost">{displayName(me)}</Link>
      <Link href="/settings" className="btn-ghost icon-btn btn" aria-label="Account settings" title="Account settings">
        <Settings aria-hidden size={18} />
      </Link>
      <SignOutButton />
    </>
  );
}
