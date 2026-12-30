import "server-only";
import { and, asc, count, desc, eq, inArray, isNull, like, lte, sql } from "drizzle-orm";
import { cache } from "react";
import { db } from "@/db";
import {
  block,
  category,
  comment,
  follow,
  notification,
  report,
  run,
  setting,
  user,
  type RunStatus,
  type SeedType,
} from "@/db/schema";
import type { Standing } from "@/lib/places";
import { cached } from "@/lib/query-cache";

const publicUser = {
  id: user.id,
  name: user.name,
  username: user.username,
  image: user.image,
};

// ---------- Blocks ----------

export const getSiteStats = cached("site-stats", async () => {
  const [[blocks], [runs]] = await Promise.all([
    db.select({ all: count(), advancements: count(block.advancementId) }).from(block),
    db.select({ n: count() }).from(run).where(eq(run.status, "verified")),
  ]);
  return { items: blocks.all - blocks.advancements, advancements: blocks.advancements, runs: runs.n };
});

export function listCategories() {
  return db.select().from(category).orderBy(asc(category.order), asc(category.name));
}

type BlockFilter = { q?: string; category?: string; seedType?: SeedType };

/** Blocks with their verified run count and fastest time, busiest first, straight from the database. */
export async function listBlocks({ q }: { q?: string }) {
  return blockListQuery().where(q ? like(block.name, `%${q}%`) : undefined);
}

/** The most-run blocks on a seed type's boards. */
export const getPopularBlocks = cached("popular-blocks", (seedType: SeedType, limit: number) =>
  blockListQuery(seedType).limit(limit),
);

const getAllBlocks = cached("all-blocks", (seedType?: SeedType) => blockListQuery(seedType));

/**
 * One page of the item list, most-run first. A page past the end is clamped to the last page, so
 * an old link still lands somewhere useful. Filters the cached list here instead of in SQL, so
 * searching and paging don't scan the tables.
 */
export async function listBlocksPage(filter: BlockFilter & { page: number; pageSize: number }) {
  const q = filter.q?.toLowerCase();
  const matches = (await getAllBlocks(filter.seedType)).filter(
    (b) => (!q || b.name.toLowerCase().includes(q)) && (!filter.category || b.category === filter.category),
  );
  const total = matches.length;
  const pages = Math.max(1, Math.ceil(total / filter.pageSize));
  const page = Math.min(Math.max(1, Math.floor(filter.page) || 1), pages);
  return { items: matches.slice((page - 1) * filter.pageSize, page * filter.pageSize), total, page, pages };
}

/** `seedType` narrows the run count, fastest time and so the order to that board. */
function blockListQuery(seedType?: SeedType) {
  const time = seedType ? sql`case when ${run.seedType} = ${seedType} then ${run.timeMs} end` : sql`${run.timeMs}`;
  const stats = db
    .select({
      blockId: run.blockId,
      runCount: count(time).as("run_count"),
      bestMs: sql<number | null>`min(${time})`.as("best_ms"),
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
    .orderBy(desc(sql`coalesce(${stats.runCount}, 0)`), asc(block.name))
    .$dynamic();
}

export async function getBlock(id: string) {
  const [row] = await db.select().from(block).where(eq(block.id, id)).limit(1);
  return row ?? null;
}

/** Every block and item for the Lucky Spin wheel. Advancements aren't in it. */
export const listSpinItems = cached("spin-items", () =>
  db.select({ id: block.id, name: block.name, imageUrl: block.imageUrl }).from(block).where(isNull(block.advancementId)),
);

export async function getAllBlockIdsAndNames() {
  return db.select({ id: block.id, name: block.name }).from(block).orderBy(asc(block.name));
}

// ---------- Runs ----------

/** The world record on one seed type for each of the given blocks. */
export function getPopularRecords(blockIds: string[], seedType: SeedType) {
  const ranked = db
    .select({
      blockId: run.blockId,
      timeMs: run.timeMs,
      playerName: run.playerName,
      username: user.username,
      name: user.name,
      place: sql<number>`row_number() over (
        partition by ${run.blockId} order by ${run.timeMs}, ${run.createdAt}, ${run.id}
      )`.as("place"),
    })
    .from(run)
    .leftJoin(user, eq(user.id, run.userId))
    .where(and(eq(run.status, "verified"), eq(run.seedType, seedType), inArray(run.blockId, blockIds)))
    .as("ranked");
  return db.select().from(ranked).where(eq(ranked.place, 1));
}

/**
 * Every verified run on a block for one seed type, fastest first. Each player has one: their slower
 * runs there are obsolete (see src/lib/obsolete-runs.ts).
 */
export function getBlockLeaderboard(blockId: string, seedType: SeedType) {
  return db
    .select({ run, player: publicUser })
    .from(run)
    .leftJoin(user, eq(user.id, run.userId))
    .where(and(eq(run.blockId, blockId), eq(run.status, "verified"), eq(run.seedType, seedType)))
    .orderBy(asc(run.timeMs), asc(run.createdAt), asc(run.id));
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

/**
 * The run that replaced an obsolete one: the same player's live run on the same item and seed
 * type. Null if there is none, e.g. while that run is under review.
 */
export async function getReplacingRun(r: { blockId: string; seedType: SeedType; userId: string | null; playerName: string }) {
  const samePlayer = r.userId
    ? eq(run.userId, r.userId)
    : and(sql`${run.userId} is null`, sql`lower(${run.playerName}) = ${r.playerName.toLowerCase()}`);
  const [row] = await db
    .select({ id: run.id, timeMs: run.timeMs })
    .from(run)
    .where(and(eq(run.blockId, r.blockId), eq(run.seedType, r.seedType), eq(run.status, "verified"), samePlayer))
    .orderBy(asc(run.timeMs), asc(run.createdAt), asc(run.id))
    .limit(1);
  return row ?? null;
}

/**
 * Where a verified run stands on its board; null for any other run. Equal times share a place, but
 * the world record itself stays with whoever set it first.
 */
export async function getRunStanding(r: {
  id: string;
  blockId: string;
  seedType: SeedType;
  timeMs: number;
  createdAt: Date;
  status: RunStatus;
}): Promise<Standing | null> {
  if (r.status !== "verified") return null;
  const submittedEarlier = sql`(${run.createdAt}, ${run.id}) < (${r.createdAt.getTime()}, ${r.id})`;
  const [row] = await db
    .select({
      faster: sql<number>`count(*) filter (where ${run.timeMs} < ${r.timeMs})`,
      tiedEarlier: sql<number>`count(*) filter (where ${run.timeMs} = ${r.timeMs} and ${submittedEarlier})`,
    })
    .from(run)
    .where(
      and(
        eq(run.blockId, r.blockId),
        eq(run.seedType, r.seedType),
        eq(run.status, "verified"),
        lte(run.timeMs, r.timeMs),
      ),
    );
  return { place: row.faster + 1, tiedRecord: row.faster === 0 && row.tiedEarlier > 0 };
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

/**
 * Verified runs ranked per block and seed type. `pos` 1 is the world record: the fastest run, and
 * the earliest of them if several tie. `place` is shared by ties, so a run with `place` 1 but a
 * later `pos` tied the record.
 */
const worldRecordsCte = sql`
  with ranked as (
    select r.*, row_number() over (
      partition by r.block_id, r.seed_type order by r.time_ms asc, r.created_at asc, r.id asc
    ) as pos, rank() over (
      partition by r.block_id, r.seed_type order by r.time_ms asc
    ) as place
    from ${run} r
    where r.status = 'verified'
  )`;

/**
 * The first recorded run on each block and seed type: the earliest submitted that still stands, so
 * the first world record there. It keeps the title once beaten, even by its own player (obsolete).
 * Reported and rejected runs don't count.
 */
const firstRunsCte = sql`
  first_runs as (
    select id, user_id, player_name from (
      select r.id, r.user_id, r.player_name, row_number() over (
        partition by r.block_id, r.seed_type order by r.created_at asc, r.id asc
      ) as n
      from ${run} r
      where r.status in ('verified', 'obsolete')
    )
    where n = 1
  )`;

/** The id of the first recorded run on a block and seed type, if it has any. */
export async function getFirstRunId(blockId: string, seedType: SeedType) {
  const [row] = await db
    .select({ id: run.id })
    .from(run)
    .where(and(eq(run.blockId, blockId), eq(run.seedType, seedType), inArray(run.status, ["verified", "obsolete"])))
    .orderBy(asc(run.createdAt), asc(run.id))
    .limit(1);
  return row?.id ?? null;
}

/**
 * Newest verified runs first, for the feed. `is_wr` marks a run that is the current world record
 * on its item and seed type, `is_tied_wr` one that tied it later, `is_og` the first recorded run
 * there; `wrOnly` keeps just the current records.
 */
async function getRecentRuns({ q, wrOnly = false, limit = 100 }: { q?: string; wrOnly?: boolean; limit?: number }) {
  const search = q ? sql`and b.name like ${`%${q}%`}` : sql``;
  const onlyWr = wrOnly ? sql`and ranked.pos = 1` : sql``;
  return db.all<WorldRecordRow & { is_wr: number; is_tied_wr: number; is_og: number }>(sql`
    ${worldRecordsCte}, ${firstRunsCte}
    select ranked.id as run_id, b.id as block_id, b.name as block_name, b.category as block_category,
      b.image_url as block_image_url, ranked.time_ms, ranked.seed_type, ranked.minecraft_version,
      ranked.created_at, ranked.player_name, u.id as user_id, u.username, u.name as user_name,
      (ranked.pos = 1) as is_wr, (ranked.place = 1 and ranked.pos > 1) as is_tied_wr,
      ranked.id in (select id from first_runs) as is_og
    from ranked
    join ${block} b on b.id = ranked.block_id
    left join ${user} u on u.id = ranked.user_id
    where 1 = 1 ${onlyWr} ${search}
    order by ranked.created_at desc, ranked.id
    limit ${limit}`);
}

/** The feed's runs, with where each places on its board. The World records tab has no use for places: every run there beats everyone. */
async function loadFeed({ q, wrOnly }: { q?: string; wrOnly: boolean }) {
  const runs = await getRecentRuns({ q, wrOnly });
  return { runs, standings: wrOnly ? [] : await getRunStandings(runs.map((r) => r.run_id)) };
}

const getCachedFeed = cached("feed", (wrOnly: boolean) => loadFeed({ wrOnly }));

/** Only the plain feed is cached, since a search can be any text. */
export function getFeed(filter: { q?: string; wrOnly: boolean }) {
  return filter.q ? loadFeed(filter) : getCachedFeed(filter.wrOnly);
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
export const getPlayerLeaderboard = cached("player-leaderboard", (board: PlayerBoard) => {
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
});

// ---------- Profiles ----------

type FirstPlaceRow = { run_id: string; pos: number; user_id: string | null; player_name: string };
type FirstRunRow = { id: string; user_id: string | null; player_name: string };

/** Every world record and tied record, and every first recorded run. Profiles pick out one player's. */
const getAllFirsts = cached("firsts", async () => {
  const [places, runs] = await Promise.all([
    db.all<FirstPlaceRow>(sql`
      ${worldRecordsCte}
      select ranked.id as run_id, ranked.pos, ranked.user_id, ranked.player_name from ranked where ranked.place = 1`),
    db.all<FirstRunRow>(sql`with ${firstRunsCte} select id, user_id, player_name from first_runs`),
  ]);
  return { places, runs };
});

/** A player's first places: the world records they hold, and the ones they only tied (not counted as records). */
function splitFirstPlaces(rows: FirstPlaceRow[]) {
  const ids = (some: FirstPlaceRow[]) => new Set(some.map((r) => r.run_id));
  return {
    worldRecordRunIds: ids(rows.filter((r) => r.pos === 1)),
    tiedRecordRunIds: ids(rows.filter((r) => r.pos > 1)),
  };
}

/** Read once per request: the page and its metadata both need it. */
export const getUserProfile = cache(async (id: string) => {
  const [u] = await db
    .select({ ...publicUser, bio: user.bio, role: user.role, banned: user.banned, createdAt: user.createdAt })
    .from(user)
    .where(eq(user.id, id))
    .limit(1);
  if (!u) return null;

  const [runs, obsoleteRuns, [followers], [following], firsts] = await Promise.all([
    db
      .select({ run, block: { id: block.id, name: block.name, category: block.category, imageUrl: block.imageUrl } })
      .from(run)
      .innerJoin(block, eq(block.id, run.blockId))
      .where(and(eq(run.userId, id), eq(run.status, "verified")))
      .orderBy(desc(run.createdAt)),
    listObsoleteRuns(eq(run.userId, id)),
    db.select({ n: count() }).from(follow).where(eq(follow.followingId, id)),
    db.select({ n: count() }).from(follow).where(eq(follow.followerId, id)),
    getAllFirsts(),
  ]);

  return {
    user: u,
    runs,
    obsoleteRuns,
    ...splitFirstPlaces(firsts.places.filter((r) => r.user_id === id)),
    firstRunIds: new Set(firsts.runs.filter((r) => r.user_id === id).map((r) => r.id)),
    followers: followers.n,
    following: following.n,
  };
});

/**
 * A player without an account, known only by the name on their runs (most imported runs).
 * Matches the Players leaderboard, which groups these runs by name ignoring case. Read once per
 * request, like getUserProfile.
 */
export const getNamedPlayerProfile = cache(async (name: string) => {
  const samePlayer = and(sql`${run.userId} is null`, sql`lower(${run.playerName}) = ${name.toLowerCase()}`);
  const [runs, obsoleteRuns, firsts] = await Promise.all([
    db
      .select({ run, block: { id: block.id, name: block.name, category: block.category, imageUrl: block.imageUrl } })
      .from(run)
      .innerJoin(block, eq(block.id, run.blockId))
      .where(and(samePlayer, eq(run.status, "verified")))
      .orderBy(desc(run.createdAt)),
    listObsoleteRuns(samePlayer),
    getAllFirsts(),
  ]);
  if (runs.length === 0) return null;
  const theirs = (r: { user_id: string | null; player_name: string }) =>
    r.user_id === null && r.player_name.toLowerCase() === name.toLowerCase();
  return {
    name: runs[0].run.playerName,
    runs,
    obsoleteRuns,
    ...splitFirstPlaces(firsts.places.filter(theirs)),
    firstRunIds: new Set(firsts.runs.filter(theirs).map((r) => r.id)),
  };
});

/** A player's obsolete runs: ones they have since beaten on the same item and seed type. Newest first. */
function listObsoleteRuns(samePlayer: ReturnType<typeof and>) {
  return db
    .select({ run, block: { id: block.id, name: block.name, imageUrl: block.imageUrl } })
    .from(run)
    .innerJoin(block, eq(block.id, run.blockId))
    .where(and(samePlayer, eq(run.status, "obsolete")))
    .orderBy(desc(run.createdAt));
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

// ---------- Sitemap ----------

/** Everything with a public page of its own: items, verified runs and the players who have runs. */
export const getSitemapData = cached("sitemap", async () => {
  const [blocks, runs, users, names] = await Promise.all([
    db.select({ id: block.id }).from(block).orderBy(asc(block.name)),
    db.select({ id: run.id, blockId: run.blockId, createdAtMs: sql<number>`${run.createdAt}` }).from(run).where(eq(run.status, "verified")),
    db
      .selectDistinct({ id: user.id })
      .from(run)
      .innerJoin(user, eq(user.id, run.userId))
      .where(and(eq(run.status, "verified"), sql`coalesce(${user.banned}, 0) = 0`)),
    db
      .select({ name: sql<string>`min(${run.playerName})` })
      .from(run)
      .where(and(sql`${run.userId} is null`, eq(run.status, "verified")))
      .groupBy(sql`lower(${run.playerName})`),
  ]);
  return { blocks, runs, userIds: users.map((u) => u.id), playerNames: names.map((n) => n.name) };
});

// ---------- Settings (rules) ----------

export async function getSetting(key: string) {
  const [row] = await db.select().from(setting).where(eq(setting.key, key)).limit(1);
  return row?.value ?? "";
}

// ---------- Players ----------

/** Players whose username or display name matches, most world records first. */
export async function searchUsers(q: string, limit = 30) {
  const pattern = `%${q}%`;
  return db
    .select({ ...publicUser, bio: user.bio })
    .from(user)
    .where(and(sql`(${user.username} like ${pattern} or ${user.name} like ${pattern})`, sql`coalesce(${user.banned}, 0) = 0`))
    .orderBy(asc(sql`lower(coalesce(${user.username}, ${user.name}))`))
    .limit(limit);
}

/** Names on runs without an account (e.g. imported runs) that match, with how many runs each has. */
export function searchRunNames(q: string, limit = 30) {
  return db
    .select({ name: sql<string>`min(${run.playerName})`, runs: count() })
    .from(run)
    .where(and(sql`${run.userId} is null`, eq(run.status, "verified"), like(run.playerName, `%${q}%`)))
    .groupBy(sql`lower(${run.playerName})`)
    .orderBy(asc(sql`lower(${run.playerName})`))
    .limit(limit);
}

/** The people following a player, or the people a player follows, newest first. */
export function listConnections(userId: string, which: "followers" | "following") {
  const [match, other] = which === "followers" ? [follow.followingId, follow.followerId] : [follow.followerId, follow.followingId];
  return db
    .select({ ...publicUser, bio: user.bio })
    .from(follow)
    .innerJoin(user, eq(user.id, other))
    .where(eq(match, userId))
    .orderBy(desc(follow.createdAt));
}

/** A player's runs that are hidden from leaderboards (flagged or rejected), for their own profile. Obsolete runs are listed apart. */
export function listHiddenRuns(userId: string) {
  return db
    .select({ run, block: { id: block.id, name: block.name, imageUrl: block.imageUrl } })
    .from(run)
    .innerJoin(block, eq(block.id, run.blockId))
    .where(and(eq(run.userId, userId), inArray(run.status, ["flagged", "rejected"])))
    .orderBy(desc(run.createdAt));
}

// ---------- Reports ----------

/** Every report on a set of runs, with who sent it, oldest first. */
export async function getReportsForRuns(runIds: string[]) {
  if (!runIds.length) return new Map<string, { id: string; reason: string; createdAt: Date; reporter: { id: string; name: string; username: string | null } }[]>();
  const rows = await db
    .select({ id: report.id, runId: report.runId, reason: report.reason, createdAt: report.createdAt, reporter: { id: user.id, name: user.name, username: user.username } })
    .from(report)
    .innerJoin(user, eq(user.id, report.reporterId))
    .where(inArray(report.runId, runIds))
    .orderBy(asc(report.createdAt));
  const byRun = new Map<string, { id: string; reason: string; createdAt: Date; reporter: { id: string; name: string; username: string | null } }[]>();
  for (const { runId, ...r } of rows) byRun.set(runId, [...(byRun.get(runId) ?? []), r]);
  return byRun;
}

export async function hasReported(runId: string, userId: string) {
  const [row] = await db
    .select({ id: report.id })
    .from(report)
    .where(and(eq(report.runId, runId), eq(report.reporterId, userId)))
    .limit(1);
  return Boolean(row);
}

// ---------- Admin ----------

export async function getAdminStats() {
  const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
  const [[flagged], [users], [banned], [runsToday], [rejected]] = await Promise.all([
    db.select({ n: count() }).from(run).where(eq(run.status, "flagged")),
    db.select({ n: count() }).from(user),
    db.select({ n: count() }).from(user).where(eq(user.banned, true)),
    db.select({ n: count() }).from(run).where(sql`${run.createdAt} >= ${dayAgo}`),
    db.select({ n: count() }).from(run).where(eq(run.status, "rejected")),
  ]);
  return { flagged: flagged.n, users: users.n, banned: banned.n, runsToday: runsToday.n, rejected: rejected.n };
}

/** Runs for the admin queue, filtered by status and an item or player search. */
export function searchRunsForAdmin({ status, q, limit = 100 }: { status?: RunStatus; q?: string; limit?: number }) {
  const filters = [];
  if (status) filters.push(eq(run.status, status));
  if (q) {
    const pattern = `%${q}%`;
    filters.push(sql`(${block.name} like ${pattern} or ${run.playerName} like ${pattern} or ${user.username} like ${pattern} or ${user.name} like ${pattern})`);
  }
  return db
    .select({ run, block: { id: block.id, name: block.name, imageUrl: block.imageUrl }, player: publicUser })
    .from(run)
    .innerJoin(block, eq(block.id, run.blockId))
    .leftJoin(user, eq(user.id, run.userId))
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(desc(run.reportCount), desc(run.createdAt))
    .limit(limit);
}

/** Accounts for the admin user list, with run counts; newest first. */
export function listUsersForAdmin({ q, filter, id, limit = 100 }: { q?: string; filter?: "admins" | "moderators" | "banned"; id?: string; limit?: number }) {
  const runs = db
    .select({ userId: run.userId, n: count().as("n") })
    .from(run)
    .groupBy(run.userId)
    .as("runs");
  const filters = [];
  if (q) {
    const pattern = `%${q}%`;
    filters.push(sql`(${user.username} like ${pattern} or ${user.name} like ${pattern} or ${user.email} like ${pattern})`);
  }
  if (filter === "admins") filters.push(eq(user.role, "admin"));
  if (filter === "moderators") filters.push(eq(user.role, "moderator"));
  if (filter === "banned") filters.push(eq(user.banned, true));
  if (id) filters.push(eq(user.id, id));
  return db
    .select({
      id: user.id,
      name: user.name,
      username: user.username,
      email: user.email,
      image: user.image,
      role: user.role,
      banned: user.banned,
      banReason: user.banReason,
      banExpires: user.banExpires,
      createdAt: user.createdAt,
      runCount: sql<number>`coalesce(${runs.n}, 0)`,
    })
    .from(user)
    .leftJoin(runs, eq(runs.userId, user.id))
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(desc(user.createdAt))
    .limit(limit);
}

// ---------- Moderators ----------
// Moderators must never see personal information, so these pick their columns one by one: no email,
// no ban reason (admins' own notes) and not who sent a report.

/** Runs waiting on a report, most reported first, with what each report says. */
export async function listReportedRuns(limit = 100) {
  const runs = await db
    .select({
      id: run.id,
      timeMs: run.timeMs,
      seedType: run.seedType,
      playerName: run.playerName,
      reportCount: run.reportCount,
      userId: run.userId,
      status: run.status,
      inspectedAt: run.inspectedAt,
      createdAt: run.createdAt,
      block: { id: block.id, name: block.name, imageUrl: block.imageUrl },
      player: { id: user.id, name: user.name, username: user.username },
    })
    .from(run)
    .innerJoin(block, eq(block.id, run.blockId))
    .leftJoin(user, eq(user.id, run.userId))
    .where(eq(run.status, "flagged"))
    .orderBy(desc(run.reportCount), desc(run.createdAt))
    .limit(limit);
  const reports = await getReportsForRuns(runs.map((r) => r.id));
  return runs.map((r) => ({ ...r, reports: (reports.get(r.id) ?? []).map(({ id, reason }) => ({ id, reason })) }));
}

/** Members for moderators, newest first. The search covers only the name shown on the site, never the email. */
export function listMembersForModerators({ q, id, limit = 100 }: { q?: string; id?: string; limit?: number }) {
  const shownName = sql<string>`coalesce(nullif(${user.username}, ''), ${user.name})`;
  const runs = db
    .select({ userId: run.userId, n: count().as("n") })
    .from(run)
    .groupBy(run.userId)
    .as("runs");
  return db
    .select({
      id: user.id,
      shownName,
      role: user.role,
      // A ban that has run out stays on the account until its next login, but no longer counts.
      banned: sql<number>`coalesce(${user.banned}, 0) and (${user.banExpires} is null or ${user.banExpires} > ${Date.now()})`.mapWith(Boolean),
      banExpires: user.banExpires,
      createdAt: user.createdAt,
      runCount: sql<number>`coalesce(${runs.n}, 0)`,
    })
    .from(user)
    .leftJoin(runs, eq(runs.userId, user.id))
    .where(and(q ? sql`${shownName} like ${`%${q}%`}` : undefined, id ? eq(user.id, id) : undefined))
    .orderBy(desc(user.createdAt))
    .limit(limit);
}

/** The current world record run for a block and seed type, if any. */
export async function getWorldRecordHolder(blockId: string, seedType: SeedType) {
  const [row] = await db
    .select({ id: run.id, userId: run.userId, playerName: run.playerName, timeMs: run.timeMs })
    .from(run)
    .where(and(eq(run.blockId, blockId), eq(run.seedType, seedType), eq(run.status, "verified")))
    .orderBy(asc(run.timeMs), asc(run.createdAt), asc(run.id))
    .limit(1);
  return row ?? null;
}

export type PlayerStanding = {
  /** The user id, or "name:" + the lowercased run name for a player without an account. */
  player_key: string;
  user_id: string | null;
  username: string | null;
  user_name: string | null;
  player_name: string;
  /** The average share (0 to 1) of other players they beat, over the boards they share with someone. */
  score: number;
  /** How many item and seed type boards that average covers. */
  boards: number;
};

/**
 * Every player's average standing, for the profile's "how this player compares" curve. On each
 * item and seed type, each player's best verified run beats some share of the other players there
 * (ties count half); a player's score is that share averaged over every board where they have
 * company. Boards with a single player don't count, and players with no such board are left out.
 * With a seed type, only that seed type's leaderboards count; with a category, only its items'.
 */
export const getPlayerStandings = cached("player-standings", (seedType?: SeedType, categoryName?: string) =>
  db.all<PlayerStanding>(sql`
    with best as (
      select r.block_id, r.seed_type,
        coalesce(r.user_id, 'name:' || lower(r.player_name)) as player_key,
        max(r.user_id) as user_id, max(r.player_name) as player_name, min(r.time_ms) as t
      from ${run} r
      where r.status = 'verified' ${seedType ? sql`and r.seed_type = ${seedType}` : sql``}
        ${categoryName ? sql`and r.block_id in (select b.id from ${block} b where b.category = ${categoryName})` : sql``}
      group by r.block_id, r.seed_type, player_key
    ),
    placed as (
      select player_key, user_id, player_name,
        count(*) over (partition by block_id, seed_type) - 1 as others,
        rank() over (partition by block_id, seed_type order by t desc) - 1 as slower,
        count(*) over (partition by block_id, seed_type, t) - 1 as ties
      from best
    )
    select p.player_key, max(p.user_id) as user_id, u.username, u.name as user_name,
      max(p.player_name) as player_name,
      avg((p.slower + p.ties / 2.0) / p.others) as score, count(*) as boards
    from placed p
    left join ${user} u on u.id = p.user_id
    where p.others > 0
    group by p.player_key`),
);

/**
 * Where each of these runs places on its own item and seed type: how many other players' best
 * verified times it is faster than (`slower`), equal to (`ties`), out of `others`. The run's own
 * player is left out, as on the run page. Runs with no one else on their leaderboard are left out.
 */
function getRunStandings(runIds: string[]) {
  if (runIds.length === 0) return Promise.resolve([]);
  return db.all<{ run_id: string; slower: number; ties: number; others: number }>(sql`
    with best as (
      select r.block_id, r.seed_type, coalesce(r.user_id, 'name:' || lower(r.player_name)) as player_key,
        min(r.time_ms) as t
      from ${run} r
      where r.status = 'verified'
      group by r.block_id, r.seed_type, player_key
    ),
    target as (
      select r.id, r.block_id, r.seed_type, r.time_ms,
        coalesce(r.user_id, 'name:' || lower(r.player_name)) as player_key
      from ${run} r
      where r.id in (${sql.join(runIds.map((id) => sql`${id}`), sql`, `)})
    )
    select t.id as run_id, sum(b.t > t.time_ms) as slower, sum(b.t = t.time_ms) as ties, count(*) as others
    from target t
    join best b on b.block_id = t.block_id and b.seed_type = t.seed_type and b.player_key <> t.player_key
    group by t.id`);
}
