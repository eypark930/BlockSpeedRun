/**
 * Keeps one run per player per leaderboard: where a player has several verified runs on the same
 * item and seed type, only their fastest stays (the earliest submitted wins a tie) and the slower
 * ones are deleted, along with their comments and reports. New submissions already work this way
 * (see submitRun); this cleans up runs that were there before.
 *
 *   npm run dedupe:runs             preview: changes nothing
 *   npm run dedupe:runs -- --apply  delete the slower runs
 *
 * A player is their account, or for imported runs with no account, their name ignoring case (the
 * same rule the site's standings use). Only verified runs are looked at: flagged and rejected runs
 * are never deleted or counted as a player's best.
 *
 * Which database it changes comes from DATABASE_URL / DATABASE_AUTH_TOKEN in the shell, never from
 * .env, so a local `.env` can't point it at production (or the other way round) by accident. With
 * neither set it uses the local file data/local.db. The database is printed before anything runs,
 * and deleted runs can't be brought back, so preview first, check the list, then apply.
 *
 * Like transfer:runs, it can't refresh the site's page cache: after applying against production,
 * leaderboards can look unchanged until their pages refresh.
 */
import { eq, inArray } from "drizzle-orm";
import { db } from "../src/db";
import { block, run } from "../src/db/schema";
import { formatDate, formatTime } from "../src/lib/time";

const args = process.argv.slice(2);
const apply = args.includes("--apply");
if (args.some((a) => a !== "--apply")) {
  console.error("Usage: npm run dedupe:runs [-- --apply]");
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

  const runs = await db
    .select({
      id: run.id,
      blockId: run.blockId,
      item: block.name,
      userId: run.userId,
      playerName: run.playerName,
      seedType: run.seedType,
      timeMs: run.timeMs,
      createdAt: run.createdAt,
    })
    .from(run)
    .innerJoin(block, eq(block.id, run.blockId))
    .where(eq(run.status, "verified"))
    .orderBy(run.timeMs, run.createdAt);

  // Runs come fastest first, so the first one seen for a player on a board is the one to keep.
  const best = new Map<string, (typeof runs)[number]>();
  const slower: { run: (typeof runs)[number]; kept: (typeof runs)[number] }[] = [];
  for (const r of runs) {
    const key = [r.blockId, r.seedType, r.userId ?? `name:${r.playerName.trim().toLowerCase()}`].join("\u0000");
    const kept = best.get(key);
    if (kept) slower.push({ run: r, kept });
    else best.set(key, r);
  }

  if (slower.length === 0) {
    console.log("No player has more than one verified run on the same item and seed type. Nothing to do.");
    return;
  }

  slower.sort((a, b) => a.run.item.localeCompare(b.run.item) || a.run.playerName.localeCompare(b.run.playerName));
  console.log(`\n${slower.length} slower runs to remove (the player's fastest on that item stays):`);
  for (const { run: r, kept } of slower) {
    console.log(
      `  ${r.item.padEnd(28)} ${r.seedType.padEnd(7)} ${r.playerName.padEnd(20)} ` +
        `${formatTime(r.timeMs).padStart(10)} (${formatDate(r.createdAt)})  <  keeps ${formatTime(kept.timeMs)}`,
    );
  }

  if (!apply) {
    console.log(`\nPreview only. Nothing changed. Re-run with --apply to delete these ${slower.length} runs.`);
    return;
  }

  const ids = slower.map((s) => s.run.id);
  for (let i = 0; i < ids.length; i += 100) await db.delete(run).where(inArray(run.id, ids.slice(i, i + 100)));
  console.log(`\nDeleted ${ids.length} slower runs.`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
