"use client";

import Link from "next/link";
import { useTransition } from "react";
import { markNotificationsRead } from "@/app/actions";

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
  const [pending, startTransition] = useTransition();

  return (
    <details
      className="menu"
      onToggle={(e) => {
        if ((e.currentTarget as HTMLDetailsElement).open && unread > 0) {
          startTransition(() => markNotificationsRead());
        }
      }}
    >
      <summary aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}>
        Notifications{unread > 0 && ` (${unread})`}
      </summary>
      <div className="menu-panel">
        {items.length === 0 ? (
          <p>No notifications yet.</p>
        ) : (
          <ul className="stack">
            {items.map((n) => (
              <li key={n.id} className={n.read || pending ? undefined : "unread"}>
                <Link href={n.href}>
                  <strong>{n.actorName}</strong> {n.text}
                </Link>
                <br />
                <small>{new Date(n.createdAt).toLocaleString()}</small>
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
  );
}
