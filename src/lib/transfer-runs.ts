/**
 * Attaching an old-site player's runs to an account. Imported runs only carry a player name, so an
 * admin matches each name to the right account by hand. Shared by the Manage → Transfer page and
 * `npm run transfer:runs`. Has no `server-only` import so the script can load it too.
 */
import { and, desc, eq, isNull, or, sql } from "drizzle-orm";
import { db } from "../db";
import { block, run, user } from "../db/schema";
import { settleObsoleteRuns } from "./obsolete-runs";

export type TransferAccount = { id: string; name: string; username: string | null; email: string };

/** The name shown for an account everywhere on the site (see displayName in session.ts). */
export const accountLabel = (a: { username: string | null; name: string }) => a.username || a.name;

const lowered = (name: string) => name.trim().toLowerCase();

/** Runs with this player name (ignoring case) that belong to no account yet. */
const unclaimed = (name: string) => and(isNull(run.userId), eq(sql`lower(${run.playerName})`, lowered(name)));

/** An account by email, username or id. Exact match, ignoring case; never a guess. */
export async function findAccount(ref: string): Promise<{ account: TransferAccount } | { error: string }> {
  const r = ref.trim();
  if (!r) return { error: "Enter the account's username, email or id." };
  const matches = await db
    .select({ id: user.id, name: user.name, username: user.username, email: user.email })
    .from(user)
    .where(or(eq(user.id, r), eq(sql`lower(${user.email})`, r.toLowerCase()), eq(sql`lower(${user.username})`, r.toLowerCase())))
    .limit(2);
  if (matches.length === 0) return { error: `No account matches "${r}" (username, email or id).` };
  if (matches.length > 1) return { error: `"${r}" matches more than one account. Use the email or id.` };
  return { account: matches[0] };
}

/** What a transfer would move, and who already owns other runs under the same name. */
export async function previewTransfer(playerName: string) {
  const [runs, owners] = await Promise.all([
    db
      .select({ id: run.id, playerName: run.playerName, item: block.name, timeMs: run.timeMs, createdAt: run.createdAt })
      .from(run)
      .innerJoin(block, eq(block.id, run.blockId))
      .where(unclaimed(playerName))
      .orderBy(block.name, run.timeMs),
    db
      .select({ id: user.id, name: user.name, username: user.username, runs: sql<number>`count(*)` })
      .from(run)
      .innerJoin(user, eq(user.id, run.userId))
      .where(eq(sql`lower(${run.playerName})`, lowered(playerName)))
      .groupBy(user.id),
  ]);
  return { runs, owners };
}

/**
 * Attaches the name's unclaimed runs to the account and renames them to its display name, the way
 * editing a profile does. Re-checks "no account yet" as it writes, so a run claimed since the
 * preview isn't taken over. Returns how many runs moved.
 */
export async function applyTransfer(playerName: string, account: TransferAccount) {
  const moved = await db
    .update(run)
    .set({ userId: account.id, playerName: accountLabel(account) })
    .where(unclaimed(playerName))
    .returning({ id: run.id });
  // The account may already have runs on the same boards: only the fastest of each stays live.
  if (moved.length) await settleObsoleteRuns();
  return moved.length;
}

/** Player names that still have runs without an account, most runs first, for suggestions. */
export async function listUnclaimedNames(limit = 1000) {
  return db
    .select({ name: sql<string>`min(${run.playerName})`, runs: sql<number>`count(*)` })
    .from(run)
    .where(isNull(run.userId))
    .groupBy(sql`lower(${run.playerName})`)
    .orderBy(sql`count(*) desc`, sql`lower(${run.playerName})`)
    .limit(limit);
}

/** Accounts, newest first, for suggestions in the account field. */
export async function listAccountsForSuggestions(limit = 1000) {
  return db
    .select({ name: user.name, username: user.username, email: user.email })
    .from(user)
    .orderBy(desc(user.createdAt))
    .limit(limit);
}
