/**
 * Imports runs from a CSV export of the old site's run list, with the columns
 *   player_name, block, time_ms, seed_type, seed, minecraft_version, status, video_url, notes, submitted_at
 * and optionally raw_video_field (what the player typed when video_url holds no link). Other
 * columns (time_readable, category, proof_missing) are ignored: times come from time_ms, and
 * categories from the catalog.
 *   npm run import:runs -- path/to/runs.csv
 *
 * Each run is attached to its item by name, so `npm run db:seed` must have added the items first.
 * Names match the way the rest of the site does: aliases and "Diamond Block"/"Block of Diamond"
 * count as the same item. Rows with no item, or an item the site doesn't list, are skipped and
 * reported, never guessed. Re-running is safe: a run already imported (same item, player, time and
 * submission time) is skipped, so a fuller export can be imported over an earlier one.
 * Imported runs belong to no account; leaderboards show the player name from the export.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { db } from "../src/db";
import { block, run, RUN_STATUSES, SEED_TYPES } from "../src/db/schema";
import { itemNameKeys, normalizeItemName } from "../src/lib/item-name";
import { settleObsoleteRuns } from "../src/lib/obsolete-runs";
import { parseCsv } from "./csv";

const file = process.argv[2];
if (!file) {
  console.error("Usage: npm run import:runs -- path/to/runs.csv");
  process.exit(1);
}

const text = (v: unknown) => (v == null ? "" : String(v).trim());
const orNull = (v: unknown) => text(v) || null;

/** The first http(s) link in the field; the old site let people type text around it. */
function videoLink(raw: string) {
  return raw.match(/https?:\/\/\S+/)?.[0] ?? raw;
}

/** Timestamps in the export carry no zone; the old site stored them in UTC. */
function submittedAt(raw: string) {
  const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(raw) ? raw : `${raw}Z`);
  return isNaN(d.getTime()) ? null : d;
}

async function main() {
  const rows = parseCsv(readFileSync(path.resolve(file), "utf8").replace(/^﻿/, ""));
  console.log(`${rows.length} rows in ${path.basename(file)}`);

  const blockByKey = new Map<string, string>();
  for (const b of await db.select({ id: block.id, name: block.name }).from(block)) {
    blockByKey.set(normalizeItemName(b.name), b.id);
  }
  const findBlock = (name: string) =>
    itemNameKeys(name)
      .map((k) => blockByKey.get(k))
      .find(Boolean);

  const runKey = (blockId: string, player: string, timeMs: number, at: Date) =>
    `${blockId}|${player.toLowerCase()}|${timeMs}|${at.getTime()}`;
  const existing = new Set(
    (await db.select({ blockId: run.blockId, playerName: run.playerName, timeMs: run.timeMs, createdAt: run.createdAt }).from(run)).map(
      (r) => runKey(r.blockId, r.playerName, r.timeMs, r.createdAt),
    ),
  );

  const noItem: number[] = [];
  const unknownItems = new Map<string, number>();
  const invalid: string[] = [];
  let duplicates = 0;
  const toInsert: (typeof run.$inferInsert)[] = [];

  rows.forEach((r, i) => {
    const line = i + 2; // header is line 1
    const itemName = text(r.block);
    if (!itemName) return void noItem.push(line);
    const blockId = findBlock(itemName);
    if (!blockId) return void unknownItems.set(itemName, (unknownItems.get(itemName) ?? 0) + 1);

    const player = text(r.player_name);
    const timeMs = Number(text(r.time_ms));
    const at = submittedAt(text(r.submitted_at));
    const seedType = text(r.seed_type).toLowerCase();
    const status = text(r.status).toLowerCase();
    if (!player || !Number.isInteger(timeMs) || timeMs <= 0 || !at) return void invalid.push(`line ${line}`);

    const key = runKey(blockId, player, timeMs, at);
    if (existing.has(key)) return void duplicates++;
    existing.add(key);

    toInsert.push({
      blockId,
      playerName: player,
      timeMs,
      videoUrl: videoLink(text(r.video_url) || text(r.raw_video_field)),
      minecraftVersion: orNull(r.minecraft_version),
      seed: orNull(r.seed),
      seedType: (SEED_TYPES as readonly string[]).includes(seedType) ? (seedType as (typeof SEED_TYPES)[number]) : "random",
      notes: orNull(r.notes),
      status: (RUN_STATUSES as readonly string[]).includes(status) ? (status as (typeof RUN_STATUSES)[number]) : "verified",
      createdAt: at,
    });
  });

  for (let i = 0; i < toInsert.length; i += 200) await db.insert(run).values(toInsert.slice(i, i + 200));
  // The export lists every run a player made; only their fastest on each board stays live.
  if (toInsert.length) await settleObsoleteRuns();

  console.log(`Imported ${toInsert.length} runs. Skipped ${duplicates} already imported.`);
  if (noItem.length) {
    console.log(`Skipped ${noItem.length} rows with no item in the "block" column; they can't go on a leaderboard without one.`);
  }
  if (unknownItems.size) {
    console.log(`Skipped runs on ${unknownItems.size} items the site doesn't list (add them in Manage → Items, then re-run):`);
    for (const [name, n] of unknownItems) console.log(`  ${name} (${n} ${n === 1 ? "run" : "runs"})`);
  }
  if (invalid.length) console.log(`Skipped ${invalid.length} rows with a missing player, time or date: ${invalid.join(", ")}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
