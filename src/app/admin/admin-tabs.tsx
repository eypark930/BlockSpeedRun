"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/admin", label: "Runs" },
  { href: "/admin/users", label: "Players" },
  { href: "/admin/transfer", label: "Transfer" },
  { href: "/admin/blocks", label: "Items" },
  { href: "/admin/categories", label: "Categories" },
  { href: "/admin/daily", label: "Daily" },
  { href: "/admin/weekly", label: "Weekly" },
  { href: "/rules/edit", label: "Rules" },
];

/** Reads the URL, so it renders inside <Suspense> with plain <AdminTabList /> as the fallback. */
export function AdminTabs() {
  return <AdminTabList pathname={usePathname()} />;
}

/** The admin section's tabs, with the current one marked. */
export function AdminTabList({ pathname }: { pathname?: string }) {
  return (
    <nav aria-label="Admin">
      <ul className="tabs">
        {TABS.map((t) => (
          <li key={t.href}>
            <Link className="tab" href={t.href} aria-current={pathname === t.href ? "page" : undefined}>{t.label}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
