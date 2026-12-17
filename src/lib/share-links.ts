import type { SeedType } from "@/db/schema";

/**
 * Invite and challenge links. Opening one leaves a cookie (set in src/proxy.ts), which is how a
 * later sign-up or run is traced back to the player who shared it (see src/lib/referrals.ts).
 * Links use ids rather than names, so they keep working when a player changes username.
 */

/** Holds the id of the player whose link was opened last. */
export const REFERRER_COOKIE = "referrer";
/** Holds the challenge opened last, as "<player id>.<item id>.<seed type>". */
export const CHALLENGE_COOKIE = "challenge";

export const SHARE_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 30 * 24 * 60 * 60,
} as const;

export const invitePath = (userId: string) => `/invite/${userId}`;

/** Points at the player's best run on the board, not one run, so it survives them improving it. */
export const challengePath = (userId: string, blockId: string, seedType: SeedType) =>
  `/challenge/${userId}/${blockId}/${seedType}`;

const ID = "[A-Za-z0-9_-]{1,64}";
const INVITE = new RegExp(`^/invite/(${ID})/?$`);
const CHALLENGE = new RegExp(`^/challenge/(${ID})/(${ID})/(random|set)/?$`);
const CHALLENGE_VALUE = new RegExp(`^(${ID})\\.(${ID})\\.(random|set)$`);

export const parseInvitePath = (pathname: string) => INVITE.exec(pathname)?.[1] ?? null;

export type ChallengeKey = { userId: string; blockId: string; seedType: SeedType };

const toKey = (m: RegExpExecArray | null): ChallengeKey | null =>
  m && { userId: m[1], blockId: m[2], seedType: m[3] as SeedType };

export const parseChallengePath = (pathname: string) => toKey(CHALLENGE.exec(pathname));
export const parseChallengeCookie = (value: string | undefined) => toKey(CHALLENGE_VALUE.exec(value ?? ""));
export const challengeCookie = (c: ChallengeKey) => `${c.userId}.${c.blockId}.${c.seedType}`;
