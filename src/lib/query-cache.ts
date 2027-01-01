/*
 * Keeps the results of heavy queries that are the same for every visitor (leaderboards, the item
 * list, player rankings) in R2, so a page view doesn't scan whole tables. Turso bills every row a
 * query scans, and once the month's quota is used up it blocks the database and the site goes down.
 *
 * Each result has one R2 object, saved with the data version it was made from. Changing anything
 * these queries read must call clearQueryCache, which sets a new version, so every saved result is
 * remade the next time it's needed. Changes that skip it (scripts, edits in Turso's dashboard) show
 * up once a result is MAX_AGE_MS old, or after the next deploy.
 *
 * Next.js's own unstable_cache can't be cleared here: that needs a tag cache in open-next.config.ts,
 * so another database or Durable Object. Has no `server-only` import because src/lib/auth.ts uses it.
 */
import type { R2Bucket } from "@cloudflare/workers-types";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { eq } from "drizzle-orm";
import { cache } from "react";
import { db } from "@/db";
import { setting } from "@/db/schema";

const MAX_AGE_MS = 60 * 60 * 1000;

/** The `setting` row that holds the data version. */
const VERSION_KEY = "data_version";

/** What survives being saved as JSON. Not Date: it would come back as a string. */
type Json = string | number | boolean | null | Json[] | { [key: string]: Json | undefined };

/** The bucket and request context on Cloudflare. Undefined under `next dev` and in scripts, where nothing is cached. */
function worker() {
  try {
    const { env, ctx } = getCloudflareContext();
    const bucket = (env as { NEXT_INC_CACHE_R2_BUCKET?: R2Bucket }).NEXT_INC_CACHE_R2_BUCKET;
    return bucket && { bucket, ctx };
  } catch {
    // Not running in a Cloudflare Worker.
    return undefined;
  }
}

/** Read once per request. Includes the build, since a deploy can change what a query returns. */
const getVersion = cache(async () => {
  const [row] = await db.select({ value: setting.value }).from(setting).where(eq(setting.key, VERSION_KEY)).limit(1);
  return `${process.env.OPEN_NEXT_BUILD_ID ?? ""}:${row?.value ?? ""}`;
});

async function objectKey(name: string, args: unknown[]) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(args)));
  return `queries/${name}/${Buffer.from(digest).toString("hex")}`;
}

/**
 * Wraps a query so its result is shared between visitors. `name` must be unique. Every set of
 * arguments gets its own saved result, so don't pass free text such as a search.
 */
export function cached<Args extends (Json | undefined)[], Result extends Json>(
  name: string,
  query: (...args: Args) => PromiseLike<Result>,
) {
  return async (...args: Args): Promise<Result> => {
    const cf = worker();
    if (!cf) return query(...args);

    const key = await objectKey(name, args);
    const [version, saved] = await Promise.all([
      getVersion(),
      cf.bucket.get(key).catch((e) => {
        console.error(`Couldn't read the saved ${name} query.`, e);
        return null;
      }),
    ]);
    if (saved) {
      const fresh = saved.customMetadata?.version === version && Date.now() - saved.uploaded.getTime() < MAX_AGE_MS;
      if (fresh) return saved.json<Result>();
      await saved.body.cancel();
    }

    const result = await query(...args);
    cf.ctx.waitUntil(
      cf.bucket
        .put(key, JSON.stringify(result), { customMetadata: { version } })
        .catch((e) => console.error(`Couldn't save the ${name} query.`, e)),
    );
    return result;
  };
}

/**
 * Makes every cached query run again. Call it after the change is saved. If this fails the change
 * itself still stands and shows up within the hour, so it's logged rather than thrown.
 */
export async function clearQueryCache() {
  if (!worker()) return;
  const value = crypto.randomUUID();
  try {
    await db
      .insert(setting)
      .values({ key: VERSION_KEY, value })
      .onConflictDoUpdate({ target: setting.key, set: { value, updatedAt: new Date() } });
  } catch (e) {
    console.error("Couldn't clear the query cache.", e);
  }
}
