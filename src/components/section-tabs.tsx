"use client";

import Link from "@/components/link";
import { usePathname } from "next/navigation";

type Props = { label: string; tabs: { href: string; label: string }[] };

/** Reads the URL, so it renders inside <Suspense> with plain <SectionTabList /> as the fallback. */
export function SectionTabs(props: Props) {
  return <SectionTabList {...props} pathname={usePathname()} />;
}

/** The tabs of the admin or moderation section, with the current one marked. */
export function SectionTabList({ label, tabs, pathname }: Props & { pathname?: string }) {
  return (
    <nav aria-label={label}>
      <ul className="tabs">
        {tabs.map((t) => (
          <li key={t.href}>
            <Link className="tab" href={t.href} aria-current={pathname === t.href ? "page" : undefined}>{t.label}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
