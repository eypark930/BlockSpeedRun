import "server-only";
import { and, asc, count, desc, eq, inArray, like, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  block,
  category,
  comment,
  follow,
  notification,
  run,
  setting,
  user,
  type RunStatus,
  type SeedType,
} from "@/db/schema";

const publicUser = {
  id: user.id,
  name: user.name,
  username: user.username,
  image: user.image,
};

// ---------- Blocks ----------

export async function getSiteStats() {
  const [[blocks], [runs]] = await Promise.all([
    db.select({ n: count() }).from(block),
    db.select({ n: count() }).from(run).where(eq(run.status, "verified")),
  ]);
  return { blocks: blocks.n, runs: runs.n };
}

export function listCategories() {
  return db.select().from(category).orderBy(asc(category.order), asc(category.name));
}

/** Blocks for the home grid with their verified run count and fastest time, busiest first. */
type BlockFilter = { q?: string; category?: string };

export async function listBlocks(filter: BlockFilter) {
  return blockListQuery(blockWhere(filter));
}

/**
 * One page of the item list, most-run first. A page past the end is clamped to the last page, so
 * an old link still lands somewhere useful.
 */
export async function listBlocksPage(filter: BlockFilter & { page: number; pageSize: number }) {
  const where = blockWhere(filter);
  const [{ total }] = await db.select({ total: count() }).from(block).where(where);
  const pages = Math.max(1, Math.ceil(total / filter.pageSize));
  const page = Math.min(Math.max(1, Math.floor(filter.page) || 1), pages);
  const items = await blockListQuery(where)
    .limit(filter.pageSize)
    .offset((page - 1) * filter.pageSize);
  return { items, total, page, pages };
}

function blockWhere({ q, category: cat }: BlockFilter) {
  const filters = [];
  if (q) filters.push(like(block.name, `%${q}%`));
  if (cat) filters.push(eq(block.category, cat));
  return filters.length ? and(...filters) : undefined;
}

function blockListQuery(where: ReturnType<typeof blockWhere>) {
  const stats = db
    .select({
      blockId: run.blockId,
      runCount: count().as("run_count"),
      bestMs: sql<number>`min(${run.timeMs})`.as("best_ms"),
    })
    .from(run)
    .where(eq(run.status, "verified"))
    .groupBy(run.blockId)
    .as("stats");

  return db
    .select({
      id: block.id,
      name: block.name,
      category: block.category,
      imageUrl: block.imageUrl,
      runCount: sql<number>`coalesce(${stats.runCount}, 0)`,
      bestMs: stats.bestMs,
    })
    .from(block)
    .leftJoin(stats, eq(stats.blockId, block.id))
    .where(where)
    .orderBy(desc(sql`coalesce(${stats.runCount}, 0)`), asc(block.name))
    .$dynamic();
}

export async function getBlock(id: string) {
  const [row] = await db.select().from(block).where(eq(block.id, id)).limit(1);
  return row ?? null;
}

export async function getAllBlockIdsAndNames() {
  return db.select({ id: block.id, name: block.name }).from(block).orderBy(asc(block.name));
}

// ---------- Runs ----------

/** Every verified run on a block for one seed type, fastest first (players can appear more than once). */
export function getBlockLeaderboard(blockId: string, seedType: SeedType) {
  return db
    .select({ run, player: publicUser })
    .from(run)
    .leftJoin(user, eq(user.id, run.userId))
    .where(and(eq(run.blockId, blockId), eq(run.status, "verified"), eq(run.seedType, seedType)))
    .orderBy(asc(run.timeMs), asc(run.createdAt));
}

export async function getRun(id: string) {
  const [row] = await db
    .select({ run, block, player: publicUser })
    .from(run)
    .innerJoin(block, eq(block.id, run.blockId))
    .leftJoin(user, eq(user.id, run.userId))
    .where(eq(run.id, id))
    .limit(1);
  return row ?? null;
}

export async function getRunRank(r: { blockId: string; seedType: SeedType; timeMs: number; status: RunStatus }) {
  if (r.status !== "verified") return null;
  const [row] = await db
    .select({ faster: count() })
    .from(run)
    .where(
      and(
        eq(run.blockId, r.blockId),
        eq(run.seedType, r.seedType),
        eq(run.status, "verified"),
        sql`${run.timeMs} < ${r.timeMs}`,
      ),
    );
  return row.faster + 1;
}

export function getComments(runId: string) {
  return db
    .select({ comment, author: publicUser })
    .from(comment)
    .innerJoin(user, eq(user.id, comment.userId))
    .where(eq(comment.runId, runId))
    .orderBy(desc(comment.createdAt));
}

export function listRunsForAdmin(status?: RunStatus) {
  return db
    .select({ run, block: { id: block.id, name: block.name }, player: publicUser })
    .from(run)
    .innerJoin(block, eq(block.id, run.blockId))
    .leftJoin(user, eq(user.id, run.userId))
    .where(status ? eq(run.status, status) : undefined)
    .orderBy(desc(run.reportCount), desc(run.createdAt))
    .limit(200);
}

// ---------- World records ----------

type WorldRecordRow = {
  run_id: string;
  block_id: string;
  block_name: string;
  block_category: string;
  block_image_url: string | null;
  time_ms: number;
  seed_type: SeedType;
  minecraft_version: string | null;
  created_at: number;
  player_name: string;
  user_id: string | null;
  username: string | null;
  user_name: string | null;
};

/** The current world record (fastest verified run) for every block and seed type. */
const worldRecordsCte = sql`
  with ranked as (
    select r.*, row_number() over (
      partition by r.block_id, r.seed_type order by r.time_ms asc, r.created_at asc
    ) as pos
    from ${run} r
    where r.status = 'verified'
  )`;

/** Newest world records first, for the feed. */
export async function getRecentWorldRecords(q?: string, limit = 100) {
  const search = q ? sql`and b.name like ${`%${q}%`}` : sql``;
  return db.all<WorldRecordRow>(sql`
    ${worldRecordsCte}
    select ranked.id as run_id, b.id as block_id, b.name as block_name, b.category as block_category,
      b.image_url as block_image_url, ranked.time_ms, ranked.seed_type, ranked.minecraft_version,
      ranked.created_at, ranked.player_name, u.id as user_id, u.username, u.name as user_name
    from ranked
    join ${block} b on b.id = ranked.block_id
    left join ${user} u on u.id = ranked.user_id
    where ranked.pos = 1 ${search}
    order by ranked.created_at desc
    limit ${limit}`);
}

/** World record per seed type for a single block. */
export async function getBlockWorldRecords(blockId: string) {
  const rows = await db.all<WorldRecordRow>(sql`
    ${worldRecordsCte}
    select ranked.id as run_id, ranked.block_id, '' as block_name, '' as block_category,
      null as block_image_url, ranked.time_ms, ranked.seed_type, ranked.minecraft_version,
      ranked.created_at, ranked.player_name, u.id as user_id, u.username, u.name as user_name
    from ranked
    left join ${user} u on u.id = ranked.user_id
    where ranked.pos = 1 and ranked.block_id = ${blockId}`);
  return {
    random: rows.find((r) => r.seed_type === "random") ?? null,
    set: rows.find((r) => r.seed_type === "set") ?? null,
  };
}

export type PlayerBoard = "combined" | SeedType;

/** Players ranked by world records held. Players without an account are grouped by their run name. */
export async function getPlayerLeaderboard(board: PlayerBoard) {
  const seedFilter = board === "combined" ? sql`` : sql`and ranked.seed_type = ${board}`;
  return db.all<{
    user_id: string | null;
    username: string | null;
    user_name: string | null;
    image: string | null;
    player_name: string;
    records: number;
  }>(sql`
    ${worldRecordsCte}
    select u.id as user_id, u.username, u.name as user_name, u.image,
      min(ranked.player_name) as player_name, count(*) as records
    from ranked
    left join ${user} u on u.id = ranked.user_id
    where ranked.pos = 1 ${seedFilter}
    group by coalesce(ranked.user_id, 'name:' || lower(ranked.player_name))
    order by records desc, player_name asc`);
}

// ---------- Profiles ----------

export async function getUserProfile(id: string) {
  const [u] = await db
    .select({ ...publicUser, createdAt: user.createdAt })
    .from(user)
    .where(eq(user.id, id))
    .limit(1);
  if (!u) return null;

  const [runs, [followers], [following], wrRows] = await Promise.all([
    db
      .select({ run, block: { id: block.id, name: block.name, category: block.category, imageUrl: block.imageUrl } })
      .from(run)
      .innerJoin(block, eq(block.id, run.blockId))
      .where(and(eq(run.userId, id), eq(run.status, "verified")))
      .orderBy(desc(run.createdAt)),
    db.select({ n: count() }).from(follow).where(eq(follow.followingId, id)),
    db.select({ n: count() }).from(follow).where(eq(follow.followerId, id)),
    db.all<{ run_id: string }>(sql`
      ${worldRecordsCte}
      select ranked.id as run_id from ranked where ranked.pos = 1 and ranked.user_id = ${id}`),
  ]);

  return {
    user: u,
    runs,
    worldRecordRunIds: new Set(wrRows.map((r) => r.run_id)),
    followers: followers.n,
    following: following.n,
  };
}

export async function isFollowing(followerId: string, followingId: string) {
  const [row] = await db
    .select({ id: follow.id })
    .from(follow)
    .where(and(eq(follow.followerId, followerId), eq(follow.followingId, followingId)))
    .limit(1);
  return Boolean(row);
}

export async function getFollowerIds(userId: string) {
  const rows = await db.select({ id: follow.followerId }).from(follow).where(eq(follow.followingId, userId));
  return rows.map((r) => r.id);
}

// ---------- Notifications ----------

export async function getNotifications(userId: string, limit = 20) {
  const rows = await db
    .select({
      notification,
      actor: publicUser,
      run: { id: run.id, timeMs: run.timeMs, blockId: run.blockId },
    })
    .from(notification)
    .leftJoin(user, eq(user.id, notification.actorId))
    .leftJoin(run, eq(run.id, notification.runId))
    .where(eq(notification.userId, userId))
    .orderBy(desc(notification.createdAt))
    .limit(limit);

  const blockIds = [...new Set(rows.map((r) => r.run?.blockId).filter((x): x is string => Boolean(x)))];
  const blocks = blockIds.length
    ? await db.select({ id: block.id, name: block.name }).from(block).where(inArray(block.id, blockIds))
    : [];
  const blockName = new Map(blocks.map((b) => [b.id, b.name]));
  return rows.map((r) => ({ ...r, blockName: r.run ? (blockName.get(r.run.blockId) ?? null) : null }));
}

// ---------- Settings (rules, tips) ----------

export async function getSetting(key: string) {
  const [row] = await db.select().from(setting).where(eq(setting.key, key)).limit(1);
  return row?.value ?? "";
}
