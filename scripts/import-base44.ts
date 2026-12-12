/**
 * Imports data exported from the old Base44 app.
 *
 * Export each entity from the Base44 dashboard (Data → <Entity> → Export) as CSV or JSON and
 * save it as data/base44/<Entity>.csv or .json, e.g. data/base44/Block.csv. Then run:
 *   npm run import:base44            (or pass another folder: npm run import:base44 -- path/to/dir)
 *
 * Original ids are kept, so links redirected from the old URLs keep pointing at the same pages.
 * Re-running is safe: rows that already exist are skipped. Missing files are skipped too.
 * Players are matched to runs by the email in each run's `created_by`. Imported players have no
 * password; they get into their account by signing in with Google/Discord on the same email.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { inArray } from "drizzle-orm";
import { db } from "../src/db";
import { block, category, comment, follow, report, run, setting, user } from "../src/db/schema";
import { itemNameKeys } from "../src/lib/item-name";

type Row = Record<string, string | number | boolean | null | undefined>;

const dir = path.resolve(process.argv[2] ?? "data/base44");

function load(entity: string): Row[] {
  for (const ext of [".json", ".csv"]) {
    const file = path.join(dir, entity + ext);
    if (!existsSync(file)) continue;
    const text = readFileSync(file, "utf8").replace(/^﻿/, "");
    const rows = ext === ".json" ? (JSON.parse(text) as Row[]) : parseCsv(text);
    console.log(`${entity}: ${rows.length} rows from ${path.basename(file)}`);
    return rows;
  }
  console.log(`${entity}: no export found, skipped`);
  return [];
}

/** Minimal RFC 4180 CSV parser (quoted fields, escaped quotes, newlines inside quotes). */
function parseCsv(text: string): Row[] {
  const records: string[][] = [];
  let field = "";
  let record: string[] = [];
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      record.push(field);
      field = "";
    }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      record.push(field);
      records.push(record);
      record = [];
      field = "";
    } else field += c;
  }
  if (field || record.length) {
    record.push(field);
    records.push(record);
  }
  const [header, ...body] = records.filter((r) => r.some((v) => v !== ""));
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h.trim(), r[i] ?? ""])));
}

const str = (v: unknown) => (v == null || v === "" ? null : String(v));
const num = (v: unknown, fallback = 0) => (v == null || v === "" || isNaN(Number(v)) ? fallback : Number(v));
const date = (v: unknown) => {
  const d = v ? new Date(String(v)) : new Date();
  return isNaN(d.getTime()) ? new Date() : d;
};

async function insertAll<T>(label: string, rows: T[], insert: (chunk: T[]) => Promise<unknown>) {
  for (let i = 0; i < rows.length; i += 200) await insert(rows.slice(i, i + 200));
  if (rows.length) console.log(`  → ${label}: ${rows.length} processed (ids already in the database are skipped)`);
}

/**
 * `npm run db:seed` adds every Minecraft item under a new id. When an imported block is the same
 * item (same name, an alias, or "Diamond Block"/"Block of Diamond"), drop the seeded copy so the
 * imported one, with its original id, takes its place. Seeded blocks that already have runs stay.
 */
async function replaceSeededDuplicates(blocks: Row[]) {
  const incomingIds = new Set(blocks.map((b) => String(b.id)));
  const incomingKeys = new Set(blocks.flatMap((b) => (str(b.name) ? itemNameKeys(String(b.name)) : [])));
  const withRuns = new Set((await db.selectDistinct({ blockId: run.blockId }).from(run)).map((r) => r.blockId));
  const duplicates = (await db.select({ id: block.id, name: block.name }).from(block))
    .filter((b) => !incomingIds.has(b.id) && !withRuns.has(b.id) && itemNameKeys(b.name).some((k) => incomingKeys.has(k)))
    .map((b) => b.id);
  for (let i = 0; i < duplicates.length; i += 200) await db.delete(block).where(inArray(block.id, duplicates.slice(i, i + 200)));
  if (duplicates.length) console.log(`  → replaced ${duplicates.length} seeded blocks with their imported versions`);
}

async function main() {
  if (!existsSync(dir)) throw new Error(`Folder not found: ${dir}`);

  const categories = load("Category");
  await insertAll(
    "categories",
    categories.filter((c) => str(c.name)).map((c) => ({ id: String(c.id), name: String(c.name), order: num(c.order), createdAt: date(c.created_date) })),
    (chunk) => db.insert(category).values(chunk).onConflictDoNothing(),
  );

  const blocks = load("Block");
  await replaceSeededDuplicates(blocks);
  await insertAll(
    "blocks",
    blocks.filter((b) => str(b.name)).map((b) => ({
      id: String(b.id),
      name: String(b.name),
      category: str(b.category) ?? "",
      imageUrl: str(b.image_url),
      description: str(b.description),
      createdAt: date(b.created_date),
    })),
    (chunk) => db.insert(block).values(chunk).onConflictDoNothing(),
  );

  const users = load("User").filter((u) => str(u.email));
  await insertAll(
    "users",
    users.map((u) => ({
      id: String(u.id),
      email: String(u.email).toLowerCase(),
      name: str(u.full_name) ?? str(u.username) ?? String(u.email).split("@")[0],
      username: str(u.username),
      image: str(u.profile_picture),
      role: u.role === "admin" ? "admin" : "user",
      emailVerified: true,
      createdAt: date(u.created_date),
      updatedAt: date(u.updated_date ?? u.created_date),
    })),
    (chunk) => db.insert(user).values(chunk).onConflictDoNothing(),
  );

  // Map emails to the ids now in the database (an account may already exist with another id).
  const idByEmail = new Map((await db.select({ id: user.id, email: user.email }).from(user)).map((u) => [u.email.toLowerCase(), u.id]));
  const userIds = new Set(idByEmail.values());
  const knownUser = (id: unknown) => (str(id) && userIds.has(String(id)) ? String(id) : null);
  const blockIds = new Set((await db.select({ id: block.id }).from(block)).map((b) => b.id));

  const runs = load("SpeedRun");
  await insertAll(
    "runs",
    runs
      .filter((r) => blockIds.has(String(r.block_id)) && num(r.time_ms, -1) >= 0)
      .map((r) => {
        const status = r.status === "flagged" || r.status === "rejected" ? r.status : "verified";
        return {
          id: String(r.id),
          blockId: String(r.block_id),
          userId: str(r.created_by) ? (idByEmail.get(String(r.created_by).toLowerCase()) ?? null) : null,
          playerName: str(r.player_name) ?? "Unknown player",
          timeMs: num(r.time_ms),
          videoUrl: str(r.video_url) ?? "",
          minecraftVersion: str(r.minecraft_version),
          seed: str(r.seed),
          seedType: r.seed_type === "set" ? ("set" as const) : ("random" as const),
          notes: str(r.notes),
          status: status as "verified" | "flagged" | "rejected",
          reportCount: num(r.report_count),
          createdAt: date(r.created_date),
        };
      }),
    (chunk) => db.insert(run).values(chunk).onConflictDoNothing(),
  );
  const runIds = new Set((await db.select({ id: run.id }).from(run)).map((r) => r.id));

  await insertAll(
    "follows",
    load("Follow")
      .map((f) => ({ id: String(f.id), followerId: knownUser(f.follower_id), followingId: knownUser(f.following_id), createdAt: date(f.created_date) }))
      .filter((f): f is typeof f & { followerId: string; followingId: string } => Boolean(f.followerId && f.followingId)),
    (chunk) => db.insert(follow).values(chunk).onConflictDoNothing(),
  );

  await insertAll(
    "comments",
    load("Comment")
      .map((c) => ({ id: String(c.id), runId: String(c.run_id), userId: knownUser(c.user_id), text: str(c.text) ?? "", createdAt: date(c.created_date) }))
      .filter((c): c is typeof c & { userId: string } => Boolean(c.userId && runIds.has(c.runId) && c.text)),
    (chunk) => db.insert(comment).values(chunk).onConflictDoNothing(),
  );

  await insertAll(
    "reports",
    load("Report")
      .map((r) => ({ id: String(r.id), runId: String(r.run_id), reporterId: knownUser(r.reporter_id), reason: str(r.reason) ?? "", createdAt: date(r.created_date) }))
      .filter((r): r is typeof r & { reporterId: string } => Boolean(r.reporterId && runIds.has(r.runId))),
    (chunk) => db.insert(report).values(chunk).onConflictDoNothing(),
  );

  await insertAll(
    "settings",
    load("Settings")
      .filter((s) => str(s.key))
      .map((s) => ({ key: String(s.key), value: str(s.value) ?? "", updatedAt: date(s.updated_date ?? s.created_date) })),
    (chunk) => db.insert(setting).values(chunk).onConflictDoNothing(),
  );

  // Notifications are not imported: they are short-lived and refer to past activity.
  console.log("Done.");
}

main().catch((e) => {
  console.error(e.message ?? e);
  process.exit(1);
});
