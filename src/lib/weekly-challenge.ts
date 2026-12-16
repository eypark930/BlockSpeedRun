import "server-only";
import { asc, desc, eq, gte, lt } from "drizzle-orm";
import { cache } from "react";
import { db } from "@/db";
import { block, weeklyChallenge, type SeedType } from "@/db/schema";
import { getRunsBetween, getTopThree, itemColumns, utcDate, type DailyItem } from "@/lib/daily-challenge";
import { getSetting } from "@/lib/queries";

/*
 * The home page's weekly challenge. A week runs from Monday 00:00 UTC to the next Monday 00:00 UTC.
 * The bounty goes to the fastest verified Random Seed run on the item when the week ends, however
 * long ago it was submitted, but only if the item got enough runs that week (getWeeklyMinRuns).
 * Admins schedule weeks and set that minimum (Manage → Weekly); a week without an item has no
 * challenge.
 */

/** Shown on the site. Paying the winner happens outside it. */
export const WEEKLY_BOUNTY = "$10";
export const WEEKLY_SEED_TYPE: SeedType = "random";

/** The `setting` row that holds the bounty's minimum number of runs. */
export const WEEKLY_MIN_RUNS_KEY = "weekly_min_runs";
/** The minimum until an admin changes it. */
export const DEFAULT_WEEKLY_MIN_RUNS = 10;
export const MAX_WEEKLY_MIN_RUNS = 1000;

/**
 * How many runs the week's item needs, submitted that week, for the bounty to pay out. Each
 * player's best run counts once, the same runs getWeekRuns returns. One number for every week.
 */
export const getWeeklyMinRuns = cache(async () => {
  const n = Number(await getSetting(WEEKLY_MIN_RUNS_KEY));
  return Number.isInteger(n) && n >= 1 && n <= MAX_WEEKLY_MIN_RUNS ? n : DEFAULT_WEEKLY_MIN_RUNS;
});

/** "1 run", "10 runs". */
export const runsLabel = (n: number) => `${n} ${n === 1 ? "run" : "runs"}`;

const DAY_MS = 24 * 60 * 60 * 1000;

/** The Monday (UTC, YYYY-MM-DD) of the week `offset` weeks from this one. */
export function weekStart(offset = 0, now = Date.now()) {
  const daysSinceMonday = (new Date(now).getUTCDay() + 6) % 7;
  return utcDate(offset * 7 - daysSinceMonday, now);
}

/** When a week ends: the next Monday 00:00 UTC (ms). */
export function weekEnd(week: string) {
  return Date.parse(`${week}T00:00:00Z`) + 7 * DAY_MS;
}

/** "3 days 4 hours", "4 hours 12 minutes" or "12 minutes" until the week ends. */
export function timeLeft(week: string, now = Date.now()) {
  const minutes = Math.max(1, Math.ceil((weekEnd(week) - now) / 60_000));
  const unit = (n: number, name: string) => `${n} ${name}${n === 1 ? "" : "s"}`;
  const days = Math.floor(minutes / (24 * 60));
  const hours = Math.floor(minutes / 60) % 24;
  if (days > 0) return `${unit(days, "day")} ${unit(hours, "hour")}`;
  if (hours > 0) return `${unit(hours, "hour")} ${unit(minutes % 60, "minute")}`;
  return unit(minutes, "minute");
}

/**
 * A week's three fastest players. Runs sent in after the week ended are left out, so a finished
 * week's winner isn't replaced by a later run.
 */
export const getWeeklyTopThree = (week: string, blockId: string) =>
  getTopThree(blockId, WEEKLY_SEED_TYPE, weekEnd(week));

const weekColumns = { week: weeklyChallenge.week, item: itemColumns };

/**
 * Scheduled weeks from `from` on, with their item (null if the item has since been deleted).
 * Returns [] if the table doesn't exist yet (migration not applied), so pages still load.
 */
export async function getWeeklySchedule(from: string) {
  try {
    return await db
      .select(weekColumns)
      .from(weeklyChallenge)
      .leftJoin(block, eq(block.id, weeklyChallenge.blockId))
      .where(gte(weeklyChallenge.week, from))
      .orderBy(asc(weeklyChallenge.week));
  } catch (e) {
    console.error("Couldn't read the weekly challenge schedule.", e);
    return [];
  }
}

/** The most recent finished weeks, newest first, so admins can see who won. */
export function getPastWeeks(limit = 4) {
  return db
    .select(weekColumns)
    .from(weeklyChallenge)
    .leftJoin(block, eq(block.id, weeklyChallenge.blockId))
    .where(lt(weeklyChallenge.week, weekStart()))
    .orderBy(desc(weeklyChallenge.week))
    .limit(limit);
}

export type WeeklyChallenge = { week: string; item: DailyItem };

/** This week's challenge, or null if nobody scheduled one. Read once per request. */
export const getWeeklyChallenge = cache(async (): Promise<WeeklyChallenge | null> => {
  const week = weekStart();
  const saved = (await getWeeklySchedule(week)).find((w) => w.week === week);
  return saved?.item?.id ? { week, item: saved.item } : null;
});

/** Each player's best Random Seed run on the week's item among the runs submitted that week. */
export function getWeekRuns(week: string, blockId: string) {
  return getRunsBetween(blockId, WEEKLY_SEED_TYPE, Date.parse(`${week}T00:00:00Z`), weekEnd(week));
}
