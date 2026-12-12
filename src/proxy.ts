import { NextResponse, type NextRequest } from "next/server";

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
  const target = LEGACY[pathname]?.(searchParams.get("id"));
  if (!target) return NextResponse.next();
  return NextResponse.redirect(new URL(target, request.url), 308);
}

export const config = {
  matcher: ["/Home", "/BlockLeaderboard", "/RunDetails", "/Profile", "/Feed", "/Rules", "/Tips", "/tips", "/PlayerLeaderboard", "/ManageRuns"],
};
