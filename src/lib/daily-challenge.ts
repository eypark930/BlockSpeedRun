import "server-only";
import { asc, count, eq, gte, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { block, dailyChallenge, run, user, type SeedType } from "@/db/schema";
import { cached } from "@/lib/query-cache";

/*
 * The home page's daily challenge. Days run on UTC so everyone sees the same item.
 * Admins can plan days ahead (Manage → Daily); any day they haven't planned, or set to
 * random, gets an item picked from the date itself, so it's the same all day for everyone.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** The UTC date `offset` days from today, as YYYY-MM-DD. */
export function utcDate(offset = 0, now = Date.now()) {
  return new Date(now + offset * DAY_MS).toISOString().slice(0, 10);
}

/** "Sat, Dec 13" for a YYYY-MM-DD date. */
export function formatDay(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** `advancementId` is null for a block or item (see src/lib/advancements.ts). */
export type DailyItem = { id: string; name: string; imageUrl: string | null; advancementId: string | null };
export type DailyChallenge = { date: string; item: DailyItem; seedType: SeedType; scheduled: boolean };

/** FNV-1a, so a date always maps to the same number. */
function hash(text: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export const itemColumns = { id: block.id, name: block.name, imageUrl: block.imageUrl, advancementId: block.advancementId };

/**
 * The item a random day gets. Stays the same unless items are added or removed. Never an
 * advancement: those are challenges only when an admin picks one.
 */
export const randomItemFor = cached("random-item", async (date: string): Promise<DailyItem | null> => {
  const [{ n }] = await db.select({ n: count() }).from(block).where(isNull(block.advancementId));
  if (n === 0) return null;
  const [item] = await db
    .select(itemColumns)
    .from(block)
    .where(isNull(block.advancementId))
    .orderBy(asc(block.id))
    .limit(1)
    .offset(hash(`daily:${date}`) % n);
  return item ?? null;
});

/**
 * Planned days from `from` on, with their item (null when the day is set to random).
 * Returns [] if the table doesn't exist yet (migration not applied), so pages still load.
 */
export async function getSchedule(from: string) {
  try {
    return await db
      .select({ date: dailyChallenge.date, seedType: dailyChallenge.seedType, item: itemColumns })
      .from(dailyChallenge)
      .leftJoin(block, eq(block.id, dailyChallenge.blockId))
      .where(gte(dailyChallenge.date, from))
      .orderBy(asc(dailyChallenge.date));
  } catch (e) {
    console.error("Couldn't read the daily challenge schedule; falling back to random items.", e);
    return [];
  }
}

/** The challenge for one day: the planned item, or a random one. */
export async function getDailyChallenge(date = utcDate()): Promise<DailyChallenge | null> {
  const [planned] = (await getSchedule(date)).filter((d) => d.date === date);
  if (planned?.item?.id) return { date, item: planned.item, seedType: planned.seedType, scheduled: true };
  const item = await randomItemFor(date);
  return item ? { date, item, seedType: planned?.seedType ?? "random", scheduled: false } : null;
}

/**
 * The three fastest players on an item and seed type (each player's best run only).
 * `submittedBefore` (ms timestamp) leaves out runs sent in from then on. Obsolete runs count, so a
 * week's winner who later beats their own time still holds that week.
 */
export function getTopThree(blockId: string, seedType: SeedType, submittedBefore?: number) {
  const inTime = submittedBefore ? sql`and r.created_at < ${submittedBefore}` : sql``;
  return db.all<{
    run_id: string;
    time_ms: number;
    player_name: string;
    user_id: string | null;
    username: string | null;
    user_name: string | null;
    edited_at: number | null;
  }>(sql`
    with best as (
      select r.id, r.time_ms, r.created_at, r.edited_at, r.player_name, r.user_id,
        row_number() over (
          partition by coalesce(r.user_id, 'name:' || lower(r.player_name))
          order by r.time_ms, r.created_at, r.id
        ) as n
      from ${run} r
      where r.block_id = ${blockId} and r.seed_type = ${seedType} and r.status in ('verified', 'obsolete') ${inTime}
    )
    select best.id as run_id, best.time_ms, best.player_name, best.edited_at,
      u.id as user_id, u.username, u.name as user_name
    from best
    left join ${user} u on u.id = best.user_id
    where best.n = 1
    order by best.time_ms, best.created_at, best.id
    limit 3`);
}

export type DayRun = {
  run_id: string;
  time_ms: number;
  player_name: string;
  user_id: string | null;
  username: string | null;
  user_name: string | null;
};

/**
 * Each player's best run on an item and seed type among the runs submitted from `start` up to
 * `end` (ms timestamps), fastest first. This is who a "how you compare" curve counts. Obsolete runs
 * count: they were the player's best when they were sent in.
 */
export function getRunsBetween(blockId: string, seedType: SeedType, start: number, end: number) {
  return db.all<DayRun>(sql`
    with best as (
      select r.id, r.time_ms, r.created_at, r.player_name, r.user_id,
        row_number() over (
          partition by coalesce(r.user_id, 'name:' || lower(r.player_name))
          order by r.time_ms, r.created_at, r.id
        ) as n
      from ${run} r
      where r.block_id = ${blockId} and r.seed_type = ${seedType} and r.status in ('verified', 'obsolete')
        and r.created_at >= ${start} and r.created_at < ${end}
    )
    select best.id as run_id, best.time_ms, best.player_name, u.id as user_id, u.username, u.name as user_name
    from best
    left join ${user} u on u.id = best.user_id
    where best.n = 1
    order by best.time_ms, best.created_at, best.id`);
}

/** Each player's best run on an item and seed type among the runs submitted on one UTC day. */
export function getDayRuns(blockId: string, seedType: SeedType, date: string) {
  const start = Date.parse(`${date}T00:00:00Z`);
  return getRunsBetween(blockId, seedType, start, start + DAY_MS);
}
