import { createClient, type Client } from "@libsql/client";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

// Local dev uses a SQLite file; production can point DATABASE_URL at Turso/libSQL.
const url = process.env.DATABASE_URL ?? "file:./data/local.db";

const connect = () => createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN });

const requestClients = new WeakMap<object, Client>();
let sharedClient: Client | undefined;

/**
 * The database client for the request being handled. On Cloudflare each request needs its own: a
 * client runs at most 20 queries at once and queues the rest, and a request that is cut off never
 * gives its places back. Sharing one client let those lost places pile up until other visitors'
 * queries waited forever ("the Worker's code had hung"). Outside a Worker (next dev, scripts)
 * there is one client for the whole process.
 */
function currentClient(): Client {
  let request: object;
  try {
    request = getCloudflareContext().ctx;
  } catch {
    // Not running in a Cloudflare Worker.
    return (sharedClient ??= connect());
  }
  let client = requestClients.get(request);
  if (!client) {
    client = connect();
    requestClients.set(request, client);
  }
  return client;
}

/** Looks like one client, but every call goes to the current request's. */
const client = new Proxy({} as Client, {
  get(_, property) {
    const target = currentClient();
    const value = Reflect.get(target, property, target);
    return typeof value === "function" ? value.bind(target) : value;
  },
});

export const db = drizzle({ client, schema });

export { schema };
