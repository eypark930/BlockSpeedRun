/* eslint-disable @next/next/no-img-element -- pixel-art logo icon */
import Link from "@/components/link";
import { Suspense } from "react";
import { LuckySpin } from "./lucky-spin";
import { ActiveNavLinks, NavLinks } from "./nav-link";
import { UserNav } from "./user-nav";

const discordUrl = process.env.NEXT_PUBLIC_DISCORD_INVITE_URL;

export function SiteHeader() {
  return (
    <header className="site-header">
      <nav aria-label="Main">
        <Link href="/" className="brand">
          <img src="/sprites/clock.png" alt="" width={26} height={26} />
          BlockSpeedRun
        </Link>
        <details className="menu beta-note">
          <summary className="badge badge-gold">BETA</summary>
          <div className="menu-panel">
            This website is in beta. If you run into bugs or problems, please report them in the{" "}
            {discordUrl ? <a className="link" href={discordUrl} target="_blank" rel="noreferrer">Discord</a> : "Discord"}.
          </div>
        </details>
        <div className="nav-links">
          <Suspense fallback={<NavLinks />}>
            <ActiveNavLinks />
          </Suspense>
          {discordUrl && <a className="nav-link" href={discordUrl} target="_blank" rel="noreferrer">Discord</a>}
        </div>
        <div className="nav-end">
          <LuckySpin />
          <Suspense fallback={null}>
            <UserNav />
          </Suspense>
        </div>
      </nav>
    </header>
  );
}
