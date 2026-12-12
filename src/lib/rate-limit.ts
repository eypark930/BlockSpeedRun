import { and, count, eq, gt, min, type SQL } from "drizzle-orm";
import type { SQLiteColumn, SQLiteTable } from "drizzle-orm/sqlite-core";
import { db } from "@/db";
import { comment, report, run } from "@/db/schema";

/*
 * Per-user rate limits, counted from the rows a user has already written.
 * Keeping the count in the database means the limits hold across every server
 * instance (Cloudflare runs many) without a separate store such as KV.
 */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

type Rule = { max: number; windowMs: number };
type Limit = { did: string; rules: Rule[]; table: SQLiteTable; userId: SQLiteColumn; createdAt: SQLiteColumn };

export const RATE_LIMITS = {
  submission: {
    did: "submitted {n} runs",
    rules: [
      { max: 5, windowMs: 10 * MINUTE },
      { max: 30, windowMs: DAY },
    ],
    table: run,
    userId: run.userId,
    createdAt: run.createdAt,
  },
  comment: {
    did: "posted {n} comments",
    rules: [
      { max: 5, windowMs: MINUTE },
      { max: 60, windowMs: HOUR },
    ],
    table: comment,
    userId: comment.userId,
    createdAt: comment.createdAt,
  },
  report: {
    did: "sent {n} reports",
    rules: [
      { max: 10, windowMs: HOUR },
      { max: 30, windowMs: DAY },
    ],
    table: report,
    userId: report.reporterId,
    createdAt: report.createdAt,
  },
} satisfies Record<string, Limit>;

export type RateLimitKind = keyof typeof RATE_LIMITS;

function describeWindow(ms: number) {
  if (ms >= DAY) return ms === DAY ? "day" : `${Math.round(ms / DAY)} days`;
  if (ms >= HOUR) return ms === HOUR ? "hour" : `${Math.round(ms / HOUR)} hours`;
  return ms === MINUTE ? "minute" : `${Math.round(ms / MINUTE)} minutes`;
}

function describeWait(ms: number) {
  const seconds = Math.max(1, Math.ceil(ms / 1000));
  if (seconds < 60) return seconds === 1 ? "1 second" : `${seconds} seconds`;
  const minutes = Math.ceil(seconds / 60);
  if (minutes < 60) return minutes === 1 ? "1 minute" : `${minutes} minutes`;
  const hours = Math.ceil(minutes / 60);
  return hours === 1 ? "1 hour" : `${hours} hours`;
}

/**
 * Returns an error message when the user has hit a limit for this kind of
 * action, or null when they can go ahead. Admins are never limited.
 */
export async function rateLimitError(
  kind: RateLimitKind,
  me: { id: string; role?: string | null },
): Promise<string | null> {
  if (me.role === "admin") return null;
  const limit: Limit = RATE_LIMITS[kind];
  const now = Date.now();

  for (const rule of limit.rules) {
    const since = new Date(now - rule.windowMs);
    const where: SQL | undefined = and(eq(limit.userId, me.id), gt(limit.createdAt, since));
    const [row] = await db
      .select({ n: count(), oldest: min(limit.createdAt) })
      .from(limit.table)
      .where(where);
    if (!row || row.n < rule.max) continue;

    // The limit lifts once the oldest row in the window falls out of it.
    const oldest = row.oldest instanceof Date ? row.oldest.getTime() : Number(row.oldest);
    const wait = Number.isFinite(oldest) ? oldest + rule.windowMs - now : rule.windowMs;
    return `You've ${limit.did.replace("{n}", String(rule.max))} in the last ${describeWindow(rule.windowMs)}. Try again in ${describeWait(wait)}.`;
  }
  return null;
}
