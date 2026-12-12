import Link from "next/link";
import { Suspense } from "react";
import { LuckySpin } from "./lucky-spin";
import { UserNav } from "./user-nav";

const discordUrl = process.env.NEXT_PUBLIC_DISCORD_INVITE_URL;

export function SiteHeader() {
  return (
    <header className="site-header">
      <nav aria-label="Main" className="row wrap">
        <Link href="/" className="brand">BlockRun</Link>
        {discordUrl && <a href={discordUrl} target="_blank" rel="noreferrer">Discord</a>}
        <Link href="/">Leaderboards</Link>
        <details className="beta">
          <summary>BETA</summary>
          <p>
            This website is in beta. If you run into bugs or problems, please report them in the
            {discordUrl ? <> <a href={discordUrl}>Discord</a></> : " Discord"}.
          </p>
        </details>
        <Link href="/feed">Feed</Link>
        <Link href="/rules">Rules</Link>
        <Link href="/tips">Tips</Link>
        <Link href="/players">Players</Link>
        <LuckySpin />
        <Suspense fallback={<span aria-hidden>…</span>}>
          <UserNav />
        </Suspense>
      </nav>
    </header>
  );
}
