import { relations, sql } from "drizzle-orm";
import { blob, index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { user } from "./auth-schema";

export * from "./auth-schema";

// Text ids so records imported from Base44 keep their original ids (and old links keep working).
const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const createdAt = () =>
  integer("created_at", { mode: "timestamp_ms" })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .notNull();

export const SEED_TYPES = ["random", "set"] as const;
export type SeedType = (typeof SEED_TYPES)[number];

/** What an admin can set a run to. */
export const REVIEW_STATUSES = ["verified", "flagged", "rejected"] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];
/**
 * "obsolete": a verified run that the same player has since beaten on the same item and seed type.
 * It's off the leaderboards but stays on their profile, in case the faster run is ever rejected
 * (see src/lib/obsolete-runs.ts).
 */
export const RUN_STATUSES = [...REVIEW_STATUSES, "obsolete"] as const;
export type RunStatus = (typeof RUN_STATUSES)[number];

export const category = sqliteTable("category", {
  id: id(),
  name: text("name").notNull().unique(),
  order: integer("order").notNull().default(0),
  createdAt: createdAt(),
});

// A block or item people race to obtain, or an advancement they race to complete. `category` stores
// the category name, as Base44 did.
export const block = sqliteTable(
  "block",
  {
    id: id(),
    name: text("name").notNull(),
    category: text("category").notNull().default(""),
    imageUrl: text("image_url"),
    description: text("description"),
    // Null for blocks and items. An advancement's in-game id ("minecraft:story/mine_diamond",
    // "achievement.diamonds" before 1.12), or "all:<version>" for an All Advancements board
    // (see scripts/advancements.json).
    advancementId: text("advancement_id"),
    createdAt: createdAt(),
  },
  (t) => [
    index("block_category_idx").on(t.category),
    index("block_name_idx").on(t.name),
    uniqueIndex("block_advancement_idx").on(t.advancementId),
  ],
);

export const run = sqliteTable(
  "run",
  {
    id: id(),
    blockId: text("block_id")
      .notNull()
      .references(() => block.id, { onDelete: "cascade" }),
    // Null for imported runs whose player never had an account here.
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    playerName: text("player_name").notNull(),
    timeMs: integer("time_ms").notNull(),
    videoUrl: text("video_url").notNull(),
    minecraftVersion: text("minecraft_version"),
    seed: text("seed"),
    seedType: text("seed_type", { enum: SEED_TYPES }).notNull().default("random"),
    notes: text("notes"),
    // Runs publish as verified straight away; reports flag them for admin review. A player's
    // slower runs on the same board are "obsolete".
    status: text("status", { enum: RUN_STATUSES }).notNull().default("verified"),
    reportCount: integer("report_count").notNull().default(0),
    // Set when an admin verifies or rejects a run; the note tells the runner why it was rejected.
    reviewNote: text("review_note"),
    reviewedBy: text("reviewed_by").references(() => user.id, { onDelete: "set null" }),
    reviewedAt: integer("reviewed_at", { mode: "timestamp_ms" }),
    // Set when a moderator has checked a reported run, which lets moderators delete it. Cleared by an
    // edit or an admin's decision, so it only ever covers the run and the reports as they are now.
    inspectedAt: integer("inspected_at", { mode: "timestamp_ms" }),
    // Set when the runner (or an admin) edits the run after submitting it.
    editedAt: integer("edited_at", { mode: "timestamp_ms" }),
    createdAt: createdAt(),
  },
  (t) => [
    index("run_block_idx").on(t.blockId, t.status, t.seedType, t.timeMs),
    index("run_user_idx").on(t.userId, t.createdAt),
    index("run_created_idx").on(t.createdAt),
    // Players without an account, who are looked up by their run name ignoring case.
    index("run_named_player_idx").on(sql`lower(${t.playerName})`, t.createdAt),
  ],
);

export const follow = sqliteTable(
  "follow",
  {
    id: id(),
    followerId: text("follower_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    followingId: text("following_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("follow_pair_idx").on(t.followerId, t.followingId),
    index("follow_following_idx").on(t.followingId),
  ],
);

export const NOTIFICATION_TYPES = [
  "new_run", // someone you follow submitted a run
  "new_follower",
  "new_comment", // someone commented on your run
  "record_beaten", // someone took a world record you held
  "run_rejected", // an admin rejected your run
  "run_restored", // an admin cleared the reports on your run
  "challenge_beaten", // someone opened your challenge link and beat your time
  "challenge_answered", // someone opened your challenge link and submitted a slower run
  "recruit_run", // someone who signed up through your link submitted their first run
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const notification = sqliteTable(
  "notification",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    type: text("type", { enum: NOTIFICATION_TYPES }).notNull(),
    actorId: text("actor_id").references(() => user.id, { onDelete: "cascade" }),
    runId: text("run_id").references(() => run.id, { onDelete: "cascade" }),
    read: integer("read", { mode: "boolean" }).notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("notification_user_idx").on(t.userId, t.createdAt)],
);

// Who brought a player here: set at sign-up when they came through an invite or challenge link.
// See src/lib/referrals.ts for when a recruit counts toward the Recruiter badge.
export const referral = sqliteTable(
  "referral",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    referrerId: text("referrer_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    // When the recruit first submitted a run. Kept here because a faster run replaces the old row.
    firstRunAt: integer("first_run_at", { mode: "timestamp_ms" }),
    createdAt: createdAt(),
  },
  (t) => [index("referral_referrer_idx").on(t.referrerId, t.createdAt)],
);

export const comment = sqliteTable(
  "comment",
  {
    id: id(),
    runId: text("run_id")
      .notNull()
      .references(() => run.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("comment_run_idx").on(t.runId), index("comment_user_idx").on(t.userId, t.createdAt)],
);

export const report = sqliteTable(
  "report",
  {
    id: id(),
    runId: text("run_id")
      .notNull()
      .references(() => run.id, { onDelete: "cascade" }),
    reporterId: text("reporter_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    reason: text("reason").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("report_once_idx").on(t.runId, t.reporterId),
    index("report_reporter_idx").on(t.reporterId, t.createdAt),
  ],
);

// Uploaded images (avatars, block art). Kept in the database so uploads work on any host,
// including serverless ones without a disk (Cloudflare Workers, Vercel); served by /media/[id].
export const upload = sqliteTable("upload", {
  id: id(),
  contentType: text("content_type").notNull(),
  data: blob("data", { mode: "buffer" }).notNull(),
  uploadedBy: text("uploaded_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: createdAt(),
});

// Admin-editable site copy, e.g. key "rules" (plain text). Old "tips" rows are unused.
export const setting = sqliteTable("setting", {
  key: text("key").primaryKey(),
  value: text("value").notNull().default(""),
  updatedAt: createdAt(),
});

export const blockRelations = relations(block, ({ many }) => ({ runs: many(run) }));
export const runRelations = relations(run, ({ one, many }) => ({
  block: one(block, { fields: [run.blockId], references: [block.id] }),
  user: one(user, { fields: [run.userId], references: [user.id] }),
  comments: many(comment),
}));
export const commentRelations = relations(comment, ({ one }) => ({
  run: one(run, { fields: [comment.runId], references: [run.id] }),
  user: one(user, { fields: [comment.userId], references: [user.id] }),
}));
export const notificationRelations = relations(notification, ({ one }) => ({
  actor: one(user, { fields: [notification.actorId], references: [user.id] }),
  run: one(run, { fields: [notification.runId], references: [run.id] }),
}));

// The home page's daily challenge, planned ahead by admins. `date` is the UTC day (YYYY-MM-DD).
// A day with no row, or a row with no block, gets an item picked at random for that day.
export const dailyChallenge = sqliteTable("daily_challenge", {
  date: text("date").primaryKey(),
  blockId: text("block_id").references(() => block.id, { onDelete: "set null" }),
  seedType: text("seed_type", { enum: SEED_TYPES }).notNull().default("random"),
  updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .notNull(),
});

// The home page's weekly challenge, with a bounty for the fastest run submitted that week.
// `week` is the Monday (YYYY-MM-DD, UTC) it starts on. Admins plan weeks ahead; a week without a
// row, or whose item has been deleted, has no challenge and no bounty.
export const weeklyChallenge = sqliteTable("weekly_challenge", {
  week: text("week").primaryKey(),
  blockId: text("block_id").references(() => block.id, { onDelete: "set null" }),
  updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .notNull(),
});
