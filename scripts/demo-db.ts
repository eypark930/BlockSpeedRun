/**
 * The demo database: data/demo.db is committed to the repository so a fresh checkout shows the
 * real item catalog and the runs imported from the old site, without seeding or importing.
 *
 *   npm run db:demo:ensure   (runs before dev and build) creates the local database from
 *                            data/demo.db when there isn't one yet; an existing one is left alone
 *   npm run db:demo          replaces the local database with data/demo.db, keeping a backup
 *   npm run db:snapshot      writes data/demo.db from the local database, without any accounts
 *
 * The repository is public, so the snapshot keeps only public data: categories, items, runs and
 * site settings. Accounts, sessions, follows, referrals, comments, reports and notifications are removed, and
 * runs are detached from accounts (their player names stay).
 * Only a local SQLite DATABASE_URL (file:...) is touched; a remote libSQL/Turso database is left alone.
 */
import { copyFileSync, existsSync, rmSync } from "node:fs";
import path from "node:path";
import { createClient } from "@libsql/client";

const DEMO = path.resolve("data/demo.db");
const url = process.env.DATABASE_URL ?? "file:./data/local.db";
const local = url.startsWith("file:") ? path.resolve(url.slice("file:".length)) : null;

/** Tables holding accounts or what people did with them; emptied in the snapshot. */
const PRIVATE_TABLES = ["notification", "referral", "report", "comment", "follow", "session", "account", "verification", "user"];

function ensure() {
  if (!local) return console.log("Database: remote DATABASE_URL, demo database not used.");
  if (existsSync(local)) return;
  if (!existsSync(DEMO)) return console.log("Database: no data/demo.db; run npm run db:migrate and npm run db:seed.");
  copyFileSync(DEMO, local);
  console.log(`Database: created ${path.relative(process.cwd(), local)} from data/demo.db.`);
}

function restore() {
  if (!local) throw new Error("DATABASE_URL is not a local file: database; nothing to replace.");
  if (existsSync(local)) {
    copyFileSync(local, `${local}.bak`);
    console.log(`Backed up the current database to ${path.relative(process.cwd(), local)}.bak`);
  }
  copyFileSync(DEMO, local);
  console.log(`Replaced ${path.relative(process.cwd(), local)} with data/demo.db.`);
}

async function snapshot() {
  if (!local || !existsSync(local)) throw new Error("No local database to snapshot.");
  const tmp = `${DEMO}.tmp`;
  rmSync(tmp, { force: true });
  const source = createClient({ url: `file:${local}` });
  // VACUUM INTO writes a consistent copy even while the dev server has the database open.
  await source.execute({ sql: "VACUUM INTO ?", args: [tmp] });
  source.close();

  const work = createClient({ url: `file:${tmp}` });
  await work.execute("PRAGMA foreign_keys = OFF");
  await work.execute("UPDATE run SET user_id = NULL");
  for (const table of PRIVATE_TABLES) await work.execute(`DELETE FROM "${table}"`);
  const counts = await Promise.all(
    ["category", "block", "run", "user"].map(async (t) => `${t} ${(await work.execute(`SELECT count(*) AS n FROM "${t}"`)).rows[0].n}`),
  );
  // Rewrite from the cleaned copy so no deleted rows linger in free pages of the committed file.
  rmSync(DEMO, { force: true });
  await work.execute({ sql: "VACUUM INTO ?", args: [DEMO] });
  work.close();
  console.log(`Wrote data/demo.db (${counts.join(", ")}).`);

  // Windows can hold the scratch copy open a moment after close; it is gitignored either way.
  for (let attempt = 0; attempt < 10 && existsSync(tmp); attempt++) {
    try {
      rmSync(tmp);
    } catch {
      await new Promise((r) => setTimeout(r, 200));
    }
  }
}

const mode = process.argv[2];
const run = mode === "ensure" ? async () => ensure() : mode === "restore" ? async () => restore() : mode === "snapshot" ? snapshot : null;
if (!run) {
  console.error("Usage: tsx scripts/demo-db.ts ensure | restore | snapshot");
  process.exit(1);
}
run().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
