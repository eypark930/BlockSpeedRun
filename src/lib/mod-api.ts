import "server-only";
import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { block, run, user, type SeedType } from "@/db/schema";
import { itemNameKeys, normalizeItemName } from "@/lib/item-name";
import { sharedPlaces } from "@/lib/places";
import { cached } from "@/lib/query-cache";
import { formatTime } from "@/lib/time";
import catalog from "../../scripts/catalog.json";

/**
 * Read-only data for the BlockSpeedRun Minecraft mod (`/api/v1/...`). Items on the site are stored
 * by name, so each one is matched to its in-game id (`minecraft:clay_ball`) through the catalog,
 * the same way names are matched on import. Advancements carry their in-game id themselves.
 */

const itemIdByName = new Map<string, string>();
for (const item of catalog.items) {
  const key = normalizeItemName(item.name);
  if (!itemIdByName.has(key)) itemIdByName.set(key, item.id);
}

/** The Minecraft item id for a site item name, or null when the catalog doesn't know it. */
export function itemIdFor(name: string): string | null {
  for (const key of itemNameKeys(name)) {
    const id = itemIdByName.get(key);
    if (id) return id;
  }
  return null;
}

/** Every site item the catalog knows, by its Minecraft item id. If two share an id, the older one has it. */
const getBlocksByItemId = cached("blocks-by-item-id", async () => {
  const blocks = await db
    .select({ id: block.id, name: block.name, category: block.category, advancementId: block.advancementId })
    .from(block)
    .where(isNull(block.advancementId))
    .orderBy(asc(block.createdAt));
  const byItemId: Record<string, (typeof blocks)[number]> = {};
  for (const b of blocks) {
    const itemId = itemIdFor(b.name);
    if (itemId) byItemId[itemId] ??= b;
  }
  return byItemId;
});

/** The site item for a Minecraft item id (e.g. "minecraft:clay_ball"), if the site lists it. */
export async function findBlockByItemId(itemId: string) {
  const wanted = itemId.includes(":") ? itemId : `minecraft:${itemId}`;
  const blocks = await getBlocksByItemId();
  return Object.hasOwn(blocks, wanted) ? blocks[wanted] : null;
}

/** The site board for an advancement id, e.g. "minecraft:story/mine_diamond" or "all:1.16". */
export async function findBlockByAdvancementId(advancementId: string) {
  const [row] = await db.select().from(block).where(eq(block.advancementId, advancementId)).limit(1);
  return row ?? null;
}

/** A block row's in-game id: an item id or an advancement id, never both. */
const gameIds = (b: { name: string; advancementId: string | null }) => ({
  itemId: b.advancementId ? null : itemIdFor(b.name),
  advancementId: b.advancementId,
});

export async function findBlockById(id: string) {
  const [row] = await db.select().from(block).where(eq(block.id, id)).limit(1);
  return row ?? null;
}

const playerName = (r: { username: string | null; userName: string | null; playerName: string }) =>
  r.username || r.userName || r.playerName;

export type ApiRun = {
  id: string;
  /** Equal times share a rank, e.g. 1, 1, 3. */
  rank?: number;
  player: string;
  timeMs: number;
  time: string;
  seedType: SeedType;
  minecraftVersion: string | null;
  submittedAt: number;
  url: string;
};

function toApiRun(
  origin: string,
  r: {
    id: string;
    timeMs: number;
    seedType: SeedType;
    minecraftVersion: string | null;
    createdAt: Date;
    playerName: string;
    username: string | null;
    userName: string | null;
  },
): ApiRun {
  return {
    id: r.id,
    player: playerName(r),
    timeMs: r.timeMs,
    time: formatTime(r.timeMs),
    seedType: r.seedType,
    minecraftVersion: r.minecraftVersion,
    submittedAt: r.createdAt.getTime(),
    url: `${origin}/runs/${r.id}`,
  };
}

const runFields = {
  id: run.id,
  timeMs: run.timeMs,
  seedType: run.seedType,
  minecraftVersion: run.minecraftVersion,
  createdAt: run.createdAt,
  playerName: run.playerName,
  username: user.username,
  userName: user.name,
};

/** How many of each board's best times the item list includes. The mod's recap goes up to the top 10. */
const TOP_TIMES = 10;

/**
 * Every site item with its in-game id, run counts, world record and best times per seed type.
 * Advancements are listed apart, so versions of the mod from before them still get only items.
 */
export const listItemsForMod = cached("mod-items", async (origin: string) => {
  const [blocks, records] = await Promise.all([
    db.select({ id: block.id, name: block.name, category: block.category, advancementId: block.advancementId }).from(block).orderBy(asc(block.name)),
    db.all<{
      block_id: string;
      seed_type: SeedType;
      time_ms: number;
      player_name: string;
      username: string | null;
      user_name: string | null;
      runs: number;
    }>(sql`
      with ranked as (
        select r.block_id, r.seed_type, r.time_ms, r.player_name, r.user_id,
          row_number() over (partition by r.block_id, r.seed_type order by r.time_ms asc, r.created_at asc, r.id asc) as pos,
          count(*) over (partition by r.block_id, r.seed_type) as runs
        from ${run} r
        where r.status = 'verified'
      )
      select ranked.block_id, ranked.seed_type, ranked.time_ms, ranked.player_name, ranked.runs,
        u.username, u.name as user_name
      from ranked
      left join ${user} u on u.id = ranked.user_id
      where ranked.pos <= ${TOP_TIMES}
      order by ranked.block_id, ranked.seed_type, ranked.pos`),
  ]);

  /** `topTimes` starts with the record itself, fastest first. */
  type WorldRecord = { timeMs: number; time: string; player: string; runs: number; topTimes: number[] };
  const byBlock = new Map<string, Partial<Record<SeedType, WorldRecord>>>();
  for (const r of records) {
    const entry = byBlock.get(r.block_id) ?? {};
    // Rows come fastest first, so a board's first one is its record.
    const record = entry[r.seed_type];
    if (record) {
      record.topTimes.push(r.time_ms);
      continue;
    }
    entry[r.seed_type] = {
      timeMs: r.time_ms,
      time: formatTime(r.time_ms),
      player: r.username || r.user_name || r.player_name,
      runs: Number(r.runs),
      topTimes: [r.time_ms],
    };
    byBlock.set(r.block_id, entry);
  }

  const entries = blocks.map((b) => {
    const rec = byBlock.get(b.id) ?? {};
    return {
      id: b.id,
      name: b.name,
      ...gameIds(b),
      category: b.category,
      url: `${origin}/blocks/${b.id}`,
      records: { random: rec.random ?? null, set: rec.set ?? null },
    };
  });
  return { items: entries.filter((b) => !b.advancementId), advancements: entries.filter((b) => b.advancementId) };
});

/** The ranked leaderboard (fastest first) and the newest runs for one item or advancement and seed type. */
export async function getLeaderboardForMod(
  origin: string,
  b: { id: string; name: string; category: string; advancementId: string | null },
  seedType: SeedType,
  limit: number,
) {
  const where = and(eq(run.blockId, b.id), eq(run.status, "verified"), eq(run.seedType, seedType));
  const [ranked, recent, [{ total }]] = await Promise.all([
    db
      .select(runFields)
      .from(run)
      .leftJoin(user, eq(user.id, run.userId))
      .where(where)
      .orderBy(asc(run.timeMs), asc(run.createdAt), asc(run.id))
      .limit(limit),
    db
      .select(runFields)
      .from(run)
      .leftJoin(user, eq(user.id, run.userId))
      .where(where)
      .orderBy(desc(run.createdAt))
      .limit(10),
    db.select({ total: sql<number>`count(*)` }).from(run).where(where),
  ]);

  const places = sharedPlaces(ranked.map((r) => r.timeMs));
  const runs = ranked.map((r, i) => ({ ...toApiRun(origin, r), rank: places[i] }));
  return {
    item: {
      id: b.id,
      name: b.name,
      ...gameIds(b),
      category: b.category,
      url: `${origin}/blocks/${b.id}?seed=${seedType}`,
    },
    seedType,
    total: Number(total),
    worldRecord: runs[0] ?? null,
    runs,
    recent: recent.map((r) => toApiRun(origin, r)),
  };
}

/** The newest verified runs across every item and advancement. */
export const getRecentRunsForMod = cached("mod-recent", async (origin: string, limit: number, seedType?: SeedType) => {
  const rows = await db
    .select({ ...runFields, blockId: block.id, blockName: block.name, advancementId: block.advancementId })
    .from(run)
    .innerJoin(block, eq(block.id, run.blockId))
    .leftJoin(user, eq(user.id, run.userId))
    .where(and(eq(run.status, "verified"), seedType ? eq(run.seedType, seedType) : undefined))
    .orderBy(desc(run.createdAt))
    .limit(limit);
  return rows.map((r) => ({
    ...toApiRun(origin, r),
    item: { id: r.blockId, name: r.blockName, ...gameIds({ name: r.blockName, advancementId: r.advancementId }) },
  }));
});

// ---------- Request helpers ----------

export function parseSeed(value: string | null): SeedType {
  return value === "set" ? "set" : "random";
}

export function parseLimit(value: string | null, fallback: number, max: number) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 1 ? Math.min(Math.floor(n), max) : fallback;
}

/**
 * JSON the mod and browsers may keep for a moment. Cloudflare doesn't keep it for other players: a
 * Worker runs on every request, so what saves database reads is src/lib/query-cache.ts.
 */
export function apiJson(body: unknown, init?: { status?: number; maxAge?: number }) {
  const maxAge = init?.maxAge ?? 30;
  return Response.json(body, {
    status: init?.status ?? 200,
    headers: {
      "Cache-Control": `public, max-age=${maxAge}, s-maxage=${maxAge}, stale-while-revalidate=300`,
      "Access-Control-Allow-Origin": "*",
    },
  });
}
