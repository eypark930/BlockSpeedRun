"use client";

import Link from "@/components/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/leaderboards", label: "Leaderboards" },
  { href: "/feed", label: "Feed" },
  { href: "/players", label: "Players" },
  { href: "/rules", label: "Rules" },
  { href: "/mod", label: "Mod" },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  if (href === "/leaderboards") return pathname.startsWith("/leaderboards") || pathname.startsWith("/blocks");
  // Whole segments only: "/moderation" isn't part of "/mod".
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** The main header links, with the current page marked. */
export function NavLinks({ pathname }: { pathname?: string }) {
  return (
    <>
      {LINKS.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          className="nav-link"
          aria-current={pathname && isActive(pathname, l.href) ? "page" : undefined}
        >
          {l.label}
        </Link>
      ))}
    </>
  );
}

/** Reads the URL, so it renders inside <Suspense> with plain <NavLinks /> as the fallback. */
export function ActiveNavLinks() {
  return <NavLinks pathname={usePathname()} />;
}
