/**
 * Copies a local SQLite database into a new, empty remote one (Turso), from any OS: the tables,
 * every row, the indexes and the migration history. It all happens in one transaction, so a copy
 * that fails partway leaves the target empty. Used once, to give production its starting data.
 *
 *   $env:DATABASE_URL = "libsql://…"; $env:DATABASE_AUTH_TOKEN = "…"   (PowerShell)
 *   npm run db:copy                    copies data/demo.db: items, categories, runs, no accounts
 *   npm run db:copy -- data/local.db   copies another file instead
 *
 * DATABASE_URL and DATABASE_AUTH_TOKEN come from the shell only, never from .env, so the copy
 * can't target the local database by accident. A target that already has tables is refused.
 */
import { existsSync } from "node:fs";
import path from "node:path";
import { type Client, createClient, type InValue } from "@libsql/client";

/** Rows sent per request. */
const BATCH = 500;

const quote = (name: string) => `"${name.replaceAll('"', '""')}"`;

type SchemaObject = { type: string; name: string; sql: string };

async function main() {
  const sourceFile = path.resolve(process.argv[2] ?? "data/demo.db");
  if (!existsSync(sourceFile)) throw new Error(`No database at ${sourceFile}.`);
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("Set DATABASE_URL and DATABASE_AUTH_TOKEN to the database to copy into, then run this again.");
  }
  if (url.startsWith("file:") && path.resolve(url.slice("file:".length)) === sourceFile) {
    throw new Error("DATABASE_URL points at the file being copied.");
  }

  const source = createClient({ url: `file:${sourceFile}`, intMode: "bigint" });
  const target = createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN || undefined, intMode: "bigint" });
  try {
    await copy(source, target, sourceFile, url);
  } finally {
    // Closing before exit matters on Windows, where exiting with an open database crashes Node.
    source.close();
    target.close();
  }
}

async function copy(source: Client, target: Client, sourceFile: string, url: string) {
  const existing = await target
    .execute("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
    .catch((e: unknown) => {
      const reason = e instanceof Error ? e.message : String(e);
      throw new Error(`Couldn't reach the database at DATABASE_URL (${reason}). Check the URL and DATABASE_AUTH_TOKEN.`);
    });
  if (existing.rows.length) {
    const names = existing.rows.map((r) => r.name).join(", ");
    throw new Error(`The target database already has tables (${names}). Copy into a new, empty database.`);
  }

  // Internal objects (sqlite_*) and automatic indexes (no sql) are recreated by SQLite itself.
  const schema = (
    await source.execute(
      "SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY rowid",
    )
  ).rows as unknown as SchemaObject[];
  const tables = schema.filter((o) => o.type === "table");
  // Indexes, views and triggers are created after the rows are in: faster, and triggers don't fire.
  const rest = schema.filter((o) => o.type !== "table");

  console.log(`Copying ${path.relative(process.cwd(), sourceFile)} to ${new URL(url).host || url}…`);
  const tx = await target.transaction("write");
  try {
    try {
      // Check foreign keys at commit rather than per row, so table order doesn't matter.
      await tx.execute("PRAGMA defer_foreign_keys = ON");
    } catch {
      // Not every server allows it; rows then go in table creation order, parents first.
    }
    await tx.batch(tables.map((t) => t.sql));
    for (const { name } of tables) {
      const rs = await source.execute(`SELECT * FROM ${quote(name)}`);
      const insert = `INSERT INTO ${quote(name)} (${rs.columns.map(quote).join(", ")}) VALUES (${rs.columns
        .map(() => "?")
        .join(", ")})`;
      for (let i = 0; i < rs.rows.length; i += BATCH) {
        await tx.batch(
          rs.rows.slice(i, i + BATCH).map((row) => ({
            sql: insert,
            args: rs.columns.map((_, j) => row[j] as InValue),
          })),
        );
      }
      console.log(`  ${name}: ${rs.rows.length} rows`);
    }
    if (rest.length) await tx.batch(rest.map((o) => o.sql));
    await tx.commit();
  } catch (e) {
    await tx.rollback().catch(() => {});
    throw new Error(`Copy failed, so nothing was written; fix the problem and run it again. ${e instanceof Error ? e.message : e}`);
  } finally {
    tx.close();
  }

  // Check every table arrived whole.
  for (const { name } of tables) {
    const count = async (db: Client) =>
      (await db.execute(`SELECT count(*) AS n FROM ${quote(name)}`)).rows[0].n;
    const [from, to] = [await count(source), await count(target)];
    if (from !== to) throw new Error(`${name}: ${from} rows in the source but ${to} in the target.`);
  }
  console.log(`Done: ${tables.length} tables and ${rest.length} indexes copied, row counts match.`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
