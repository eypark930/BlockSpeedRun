/**
 * Applies new migrations to the database at DATABASE_URL. Cloudflare runs it just before each
 * deploy, so the live database is never behind the code (see "Deploying" in README.md).
 *
 *   npm run db:migrate:deploy
 *
 * Unlike `npm run db:migrate`, it never reads .env and has no local default: without
 * DATABASE_URL it fails, which stops the deploy, instead of updating the wrong database.
 */
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";

async function main() {
  const url = process.env.DATABASE_URL;
  const authToken = process.env.DATABASE_AUTH_TOKEN;
  if (!url || (!url.startsWith("file:") && !authToken)) {
    throw new Error("Set DATABASE_URL and DATABASE_AUTH_TOKEN. In Cloudflare they are build secrets, under Settings → Builds.");
  }

  const client = createClient({ url, authToken });
  try {
    // The table doesn't exist yet in an empty database.
    const recorded = () =>
      client.execute("SELECT count(*) AS n FROM __drizzle_migrations").then(
        (r) => Number(r.rows[0].n),
        () => 0,
      );
    const before = await recorded();
    await migrate(drizzle(client), { migrationsFolder: "drizzle" });
    console.log(`Database up to date: ${(await recorded()) - before} migration(s) applied.`);
  } finally {
    // Closing before exit matters on Windows, where exiting with an open database crashes Node.
    client.close();
  }
}

main().catch((e) => {
  const cause = e instanceof Error && e.cause instanceof Error ? `\n${e.cause.message}` : "";
  console.error(`${e instanceof Error ? e.message : e}${cause}`);
  process.exitCode = 1;
});
