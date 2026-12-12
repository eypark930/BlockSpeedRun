import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

// Local dev uses a SQLite file; production can point DATABASE_URL at Turso/libSQL.
const url = process.env.DATABASE_URL ?? "file:./data/local.db";

export const db = drizzle({
  connection: { url, authToken: process.env.DATABASE_AUTH_TOKEN },
  schema,
});

export { schema };
