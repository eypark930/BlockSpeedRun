/**
 * Attaches one old-site player's runs to their account on this site. Imported runs only carry a
 * player name (see import:runs), so each player is matched to an account by hand, one at a time.
 *
 *   npm run transfer:runs -- "<player name>" <account>            preview: changes nothing
 *   npm run transfer:runs -- "<player name>" <account> --apply    attach the runs
 *
 * <account> is the account's email, username or id. The player name is matched ignoring case, and
 * only runs with no account yet are touched: a run already on an account is never moved. The runs
 * then show the account's name (username, else name), the way editing a profile renames them.
 *
 * Which database it changes comes from DATABASE_URL / DATABASE_AUTH_TOKEN in the shell, never from
 * .env, so a local `.env` can't point it at production (or the other way round) by accident. With
 * neither set it uses the local file data/local.db. The database is printed before anything runs,
 * and without --apply nothing is written, so preview first, check the list, then apply.
 */
import { and, eq, isNull, or, sql } from "drizzle-orm";
import { db } from "../src/db";
import { block, run, user } from "../src/db/schema";
import { formatDate, formatTime } from "../src/lib/time";

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const [playerName, accountRef] = args.filter((a) => a !== "--apply");
if (!playerName?.trim() || !accountRef?.trim() || args.some((a) => a.startsWith("--") && a !== "--apply")) {
  console.error('Usage: npm run transfer:runs -- "<player name>" <email|username|id> [--apply]');
  process.exit(1);
}

/** The target database without its credentials. */
function target() {
  const url = process.env.DATABASE_URL ?? "file:./data/local.db";
  try {
    const u = new URL(url);
    return u.protocol === "file:" ? url : `${u.protocol}//${u.host}`;
  } catch {
    return url.replace(/\/\/.*@/, "//");
  }
}

async function main() {
  console.log(`Database: ${target()}`);

  const accounts = await db
    .select({ id: user.id, name: user.name, username: user.username, email: user.email })
    .from(user)
    .where(or(eq(user.id, accountRef), eq(sql`lower(${user.email})`, accountRef.toLowerCase()), eq(sql`lower(${user.username})`, accountRef.toLowerCase())));
  if (accounts.length === 0) throw new Error(`No account matches "${accountRef}" (email, username or id).`);
  if (accounts.length > 1) throw new Error(`"${accountRef}" matches ${accounts.length} accounts; use the email or id.`);
  const account = accounts[0];
  const shownName = account.username || account.name;
  console.log(`Account:  ${shownName} <${account.email}> (${account.id})`);

  const unclaimed = and(isNull(run.userId), eq(sql`lower(${run.playerName})`, playerName.trim().toLowerCase()));
  const runs = await db
    .select({ id: run.id, playerName: run.playerName, item: block.name, timeMs: run.timeMs, createdAt: run.createdAt })
    .from(run)
    .innerJoin(block, eq(block.id, run.blockId))
    .where(unclaimed)
    .orderBy(block.name, run.timeMs);

  const alreadyOwned = await db
    .select({ n: sql<number>`count(*)` })
    .from(run)
    .where(and(sql`${run.userId} is not null`, eq(sql`lower(${run.playerName})`, playerName.trim().toLowerCase())));

  if (runs.length === 0) {
    console.log(`No runs by "${playerName}" without an account.`);
    if (alreadyOwned[0].n) console.log(`(${alreadyOwned[0].n} runs under that name already belong to an account; they are left alone.)`);
    return;
  }

  const spellings = [...new Set(runs.map((r) => r.playerName))];
  console.log(`\n${runs.length} runs as ${spellings.map((s) => `"${s}"`).join(", ")}:`);
  for (const r of runs) console.log(`  ${r.item.padEnd(28)} ${formatTime(r.timeMs).padStart(10)}   ${formatDate(r.createdAt)}`);
  if (alreadyOwned[0].n) console.log(`\n${alreadyOwned[0].n} more runs under that name already belong to an account and stay as they are.`);

  if (!apply) {
    console.log(`\nPreview only. Nothing changed. Re-run with --apply to attach these ${runs.length} runs to ${shownName}.`);
    return;
  }

  // Same condition as the preview, so a run claimed in the meantime is not taken over.
  const updated = await db.update(run).set({ userId: account.id, playerName: shownName }).where(unclaimed).returning({ id: run.id });
  console.log(`\nAttached ${updated.length} runs to ${shownName}.`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
