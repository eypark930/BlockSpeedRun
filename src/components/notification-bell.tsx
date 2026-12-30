"use client";

import { Bell } from "lucide-react";
import Link from "@/components/link";
import { useTransition } from "react";
import { clearNotifications, markNotificationsRead } from "@/app/actions";

export type NotificationItem = {
  id: string;
  read: boolean;
  createdAt: string;
  actorName: string;
  actorId: string | null;
  text: string;
  href: string;
};

export function NotificationBell({ items }: { items: NotificationItem[] }) {
  const unread = items.filter((n) => !n.read).length;
  const [, startTransition] = useTransition();

  return (
    <details
      className="menu"
      onToggle={(e) => {
        if ((e.currentTarget as HTMLDetailsElement).open && unread > 0) {
          startTransition(() => markNotificationsRead());
        }
      }}
    >
      <summary className="btn btn-ghost icon-btn" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}>
        <Bell aria-hidden size={18} />
        {unread > 0 && <span className="badge badge-count">{unread}</span>}
      </summary>
      <div className="menu-panel">
        {items.length === 0 ? (
          <p className="empty">No notifications yet. Follow players to hear about their new runs, and we’ll tell you when someone comments on yours, takes your record or answers your challenge.</p>
        ) : (
          <ul>
            {items.map((n) => (
              <li key={n.id} className={n.read ? undefined : "unread"}>
                <Link href={n.href}>
                  <strong>{n.actorName}</strong> {n.text}
                  <br />
                  <small className="faint">{new Date(n.createdAt).toLocaleString()}</small>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {items.length > 0 && (
          <form action={clearNotifications} className="menu-footer">
            <button type="submit" className="btn-ghost btn-sm">Clear all</button>
          </form>
        )}
      </div>
    </details>
  );
}
