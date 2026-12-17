import "server-only";
import { and, asc, count, desc, eq, isNull, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { db } from "@/db";
import { block, referral, run, user, type SeedType } from "@/db/schema";
import { CHALLENGE_COOKIE, parseChallengeCookie } from "./share-links";

/*
 * Recruits and challenges, the two things that reward players for sharing the site.
 *
 * A recruit is a player who signed up after opening someone's invite or challenge link. They count
 * toward that player's Recruiter badge RECRUIT_WAIT_DAYS after their first run, as long as they
 * have a verified run and aren't banned. Runs publish without review, so the wait gives the
 * community time to report fake ones. It is worked out when shown, so a recruit whose runs are
 * later reported or rejected stops counting.
 */

export const RECRUIT_WAIT_DAYS = 3;
const WAIT_MS = RECRUIT_WAIT_DAYS * 24 * 60 * 60 * 1000;

const hasVerifiedRun = sql<number>`exists (select 1 from ${run} where ${run.userId} = ${user.id} and ${run.status} = 'verified')`;
const notBanned = sql<number>`coalesce(${user.banned}, 0) = 0`;

/** Remembers who brought a new player. Never throws: it mustn't get in the way of signing up. */
export async function recordReferral(userId: string, referrerId: string) {
  if (userId === referrerId) return;
  try {
    // The id comes from a cookie, so it may not be a real player.
    const [referrer] = await db.select({ id: user.id }).from(user).where(eq(user.id, referrerId)).limit(1);
    if (referrer) await db.insert(referral).values({ userId, referrerId }).onConflictDoNothing();
  } catch (e) {
    console.error("Couldn't record who referred a new player.", e);
  }
}

/** Marks a recruit's first run. Returns who recruited them, or null if this isn't their first or nobody did. */
export async function markFirstRun(userId: string) {
  const [row] = await db
    .update(referral)
    .set({ firstRunAt: new Date() })
    .where(and(eq(referral.userId, userId), isNull(referral.firstRunAt)))
    .returning({ referrerId: referral.referrerId });
  return row?.referrerId ?? null;
}

/** How many recruits count toward a player's Recruiter badge. */
export async function countRecruits(referrerId: string) {
  const [row] = await db
    .select({ n: count() })
    .from(referral)
    .innerJoin(user, eq(user.id, referral.userId))
    .where(and(eq(referral.referrerId, referrerId), sql`${referral.firstRunAt} <= ${Date.now() - WAIT_MS}`, notBanned, hasVerifiedRun));
  return row.n;
}

/** Everyone who signed up through a player's links, newest first, and whether they count yet. */
export async function listRecruits(referrerId: string) {
  const rows = await db
    .select({
      id: user.id,
      name: user.name,
      username: user.username,
      joinedAt: referral.createdAt,
      firstRunAt: referral.firstRunAt,
      eligible: sql<number>`(${notBanned} and ${hasVerifiedRun})`,
    })
    .from(referral)
    .innerJoin(user, eq(user.id, referral.userId))
    .where(eq(referral.referrerId, referrerId))
    .orderBy(desc(referral.createdAt));
  const now = Date.now();
  return rows.map(({ firstRunAt, eligible, ...player }) => {
    const countsAt = firstRunAt && new Date(firstRunAt.getTime() + WAIT_MS);
    const status = !countsAt ? "no-run" : !eligible ? "not-eligible" : countsAt.getTime() <= now ? "counted" : "waiting";
    return { ...player, countsAt, status } as const;
  });
}

/** The run a challenge is about: the player's best verified run on that item and seed type. */
export async function getChallenge(userId: string, blockId: string, seedType: SeedType) {
  const [row] = await db
    .select({
      run,
      block,
      player: { id: user.id, name: user.name, username: user.username, image: user.image },
    })
    .from(run)
    .innerJoin(block, eq(block.id, run.blockId))
    .innerJoin(user, eq(user.id, run.userId))
    .where(and(eq(run.userId, userId), eq(run.blockId, blockId), eq(run.seedType, seedType), eq(run.status, "verified"), notBanned))
    .orderBy(asc(run.timeMs), asc(run.createdAt))
    .limit(1);
  return row ?? null;
}

/** The challenge this visitor opened, if it's on this board and isn't their own. */
export async function getOpenChallenge(blockId: string, seedType: SeedType, myId: string | undefined) {
  const key = parseChallengeCookie((await cookies()).get(CHALLENGE_COOKIE)?.value);
  if (!key || key.blockId !== blockId || key.seedType !== seedType || key.userId === myId) return null;
  return getChallenge(key.userId, blockId, seedType);
}
