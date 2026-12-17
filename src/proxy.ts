import { NextResponse, type NextRequest } from "next/server";
import {
  CHALLENGE_COOKIE,
  challengeCookie,
  parseChallengePath,
  parseInvitePath,
  REFERRER_COOKIE,
  SHARE_COOKIE_OPTIONS,
} from "@/lib/share-links";

/**
 * Keeps links to the old Base44 site working (e.g. /BlockLeaderboard?id=… → /blocks/…).
 * Done here rather than with next.config redirects because those match paths
 * case-insensitively, so "/Feed" → "/feed" would redirect to itself forever.
 */
const LEGACY: Record<string, (id: string | null) => string | null> = {
  "/Home": () => "/",
  "/BlockLeaderboard": (id) => (id ? `/blocks/${id}` : "/"),
  "/RunDetails": (id) => (id ? `/runs/${id}` : "/"),
  "/Profile": (id) => (id ? `/profile/${id}` : "/profile"),
  "/Feed": () => "/feed",
  "/Rules": () => "/rules",
  "/Tips": () => "/rules",
  "/tips": () => "/rules",
  "/PlayerLeaderboard": () => "/players",
  "/ManageRuns": () => "/admin",
};

export function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  // Invite and challenge links: remember who shared them. Pages can't set cookies, so it's done here.
  const inviter = parseInvitePath(pathname);
  if (inviter) {
    const response = NextResponse.redirect(new URL("/", request.url), 307);
    response.cookies.set(REFERRER_COOKIE, inviter, SHARE_COOKIE_OPTIONS);
    return response;
  }
  const challenge = parseChallengePath(pathname);
  if (challenge) {
    const response = NextResponse.next();
    response.cookies.set(REFERRER_COOKIE, challenge.userId, SHARE_COOKIE_OPTIONS);
    response.cookies.set(CHALLENGE_COOKIE, challengeCookie(challenge), SHARE_COOKIE_OPTIONS);
    return response;
  }

  const target = LEGACY[pathname]?.(searchParams.get("id"));
  if (!target) return NextResponse.next();
  return NextResponse.redirect(new URL(target, request.url), 308);
}

export const config = {
  matcher: ["/Home", "/BlockLeaderboard", "/RunDetails", "/Profile", "/Feed", "/Rules", "/Tips", "/tips", "/PlayerLeaderboard", "/ManageRuns", "/invite/:id", "/challenge/:path*"],
};
