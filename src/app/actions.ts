"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import {
  block,
  category,
  comment,
  follow,
  notification,
  report,
  run,
  RUN_STATUSES,
  SEED_TYPES,
  setting,
  user,
} from "@/db/schema";
import { getFollowerIds } from "@/lib/queries";
import { displayName, getCurrentUser, requireAdmin } from "@/lib/session";
import { blockArt } from "@/lib/sprites";
import { saveImage } from "@/lib/storage";
import { toMs } from "@/lib/time";
import { isHttpUrl } from "@/lib/video";

export type FormState = { error?: string; ok?: boolean } | undefined;

/** Everything on the site is rendered per request, so a mutation refreshes all routes. */
const refreshSite = () => revalidatePath("/", "layout");

const firstError = (e: z.ZodError) => e.issues[0]?.message ?? "Invalid input.";
const fields = (fd: FormData) => Object.fromEntries(fd.entries());
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => v || null)
    .optional();
const timePart = (max?: number) => {
  const n = z.coerce.number().int().min(0);
  return z.preprocess((v) => (v === "" || v == null ? 0 : v), max ? n.max(max) : n);
};

async function signedInUser() {
  const me = await getCurrentUser();
  if (!me) throw new Error("You must be logged in.");
  return me;
}

// ---------- Runs ----------

const runSchema = z.object({
  blockId: z.string().min(1),
  hours: timePart(),
  minutes: timePart(59),
  seconds: timePart(59),
  milliseconds: timePart(999),
  videoUrl: z.string().trim().refine(isHttpUrl, "Please provide a valid video URL."),
  minecraftVersion: optionalText(20),
  seed: optionalText(64),
  seedType: z.enum(SEED_TYPES),
  notes: optionalText(1000),
});

export async function submitRun(_: FormState, formData: FormData): Promise<FormState> {
  const me = await getCurrentUser();
  if (!me) return { error: "You must be logged in to submit a run." };

  const parsed = runSchema.safeParse(fields(formData));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { hours, minutes, seconds, milliseconds, blockId, ...rest } = parsed.data;
  const timeMs = toMs({ hours, minutes, seconds, milliseconds });
  if (timeMs <= 0) return { error: "Enter your time." };

  const [target] = await db.select({ id: block.id }).from(block).where(eq(block.id, blockId)).limit(1);
  if (!target) return { error: "That block no longer exists." };

  // Runs publish immediately (verified); community reports flag them for review.
  const [created] = await db
    .insert(run)
    .values({ blockId, userId: me.id, playerName: displayName(me), timeMs, status: "verified", ...rest })
    .returning({ id: run.id });

  const followerIds = await getFollowerIds(me.id);
  if (followerIds.length) {
    await db
      .insert(notification)
      .values(followerIds.map((userId) => ({ userId, type: "new_run" as const, actorId: me.id, runId: created.id })));
  }

  refreshSite();
  return { ok: true };
}

export async function deleteRun(runId: string) {
  const me = await signedInUser();
  const [target] = await db.select({ userId: run.userId }).from(run).where(eq(run.id, runId)).limit(1);
  if (!target) return;
  if (target.userId !== me.id && me.role !== "admin") throw new Error("Not allowed.");
  await db.delete(run).where(eq(run.id, runId));
  refreshSite();
}

export async function setRunStatus(runId: string, status: (typeof RUN_STATUSES)[number]) {
  await requireAdmin();
  z.enum(RUN_STATUSES).parse(status);
  // Clearing a flag also clears its report count, so the run starts fresh.
  await db
    .update(run)
    .set(status === "verified" ? { status, reportCount: 0 } : { status })
    .where(eq(run.id, runId));
  if (status === "verified") await db.delete(report).where(eq(report.runId, runId));
  refreshSite();
}

const reportSchema = z.object({
  runId: z.string().min(1),
  reason: z.string().trim().min(3, "Tell us what's wrong with this run.").max(500),
});

export async function reportRun(_: FormState, formData: FormData): Promise<FormState> {
  const me = await getCurrentUser();
  if (!me) return { error: "You must be logged in to report a run." };
  const parsed = reportSchema.safeParse(fields(formData));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { runId, reason } = parsed.data;

  const inserted = await db
    .insert(report)
    .values({ runId, reporterId: me.id, reason })
    .onConflictDoNothing()
    .returning({ id: report.id });
  if (!inserted.length) return { error: "You've already reported this run." };

  await db
    .update(run)
    .set({ reportCount: sql`${run.reportCount} + 1`, status: "flagged" })
    .where(eq(run.id, runId));
  refreshSite();
  return { ok: true };
}

// ---------- Comments ----------

const commentSchema = z.object({
  runId: z.string().min(1),
  text: z.string().trim().min(1, "Write a comment first.").max(1000),
});

export async function addComment(_: FormState, formData: FormData): Promise<FormState> {
  const me = await getCurrentUser();
  if (!me) return { error: "You must be logged in to comment." };
  const parsed = commentSchema.safeParse(fields(formData));
  if (!parsed.success) return { error: firstError(parsed.error) };
  await db.insert(comment).values({ ...parsed.data, userId: me.id });
  refreshSite();
  return { ok: true };
}

export async function deleteComment(commentId: string) {
  const me = await signedInUser();
  const [target] = await db.select({ userId: comment.userId }).from(comment).where(eq(comment.id, commentId));
  if (!target) return;
  if (target.userId !== me.id && me.role !== "admin") throw new Error("Not allowed.");
  await db.delete(comment).where(eq(comment.id, commentId));
  refreshSite();
}

// ---------- Social ----------

export async function toggleFollow(targetId: string) {
  const me = await signedInUser();
  if (me.id === targetId) return;
  const where = and(eq(follow.followerId, me.id), eq(follow.followingId, targetId));
  const [existing] = await db.select({ id: follow.id }).from(follow).where(where).limit(1);
  if (existing) {
    await db.delete(follow).where(eq(follow.id, existing.id));
  } else {
    await db.insert(follow).values({ followerId: me.id, followingId: targetId });
    await db.insert(notification).values({ userId: targetId, type: "new_follower", actorId: me.id });
  }
  refreshSite();
}

export async function markNotificationsRead() {
  const me = await signedInUser();
  await db.update(notification).set({ read: true }).where(eq(notification.userId, me.id));
  refreshSite();
}

const profileSchema = z.object({
  username: z
    .string()
    .trim()
    .max(32)
    .regex(/^[a-zA-Z0-9_-]*$/, "Username can only contain letters, numbers, underscores, and hyphens.")
    .transform((v) => v || null),
  name: z.string().trim().min(1, "Display name is required.").max(64),
});

export async function updateProfile(_: FormState, formData: FormData): Promise<FormState> {
  const me = await getCurrentUser();
  if (!me) return { error: "You must be logged in." };
  const parsed = profileSchema.safeParse(fields(formData));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { username, name } = parsed.data;

  if (username && username.toLowerCase() !== me.username?.toLowerCase()) {
    const [taken] = await db
      .select({ id: user.id })
      .from(user)
      .where(sql`lower(${user.username}) = ${username.toLowerCase()}`)
      .limit(1);
    if (taken && taken.id !== me.id) return { error: "This username is already taken. Please choose a different one." };
  }

  let image: string | undefined;
  const file = formData.get("avatar");
  if (file instanceof File && file.size > 0) {
    try {
      image = await saveImage(file, "avatars");
    } catch (e) {
      return { error: (e as Error).message };
    }
  }

  await db
    .update(user)
    .set({ username, name, ...(image ? { image } : {}) })
    .where(eq(user.id, me.id));
  // Keep the name shown on the player's existing runs in step with their profile.
  await db
    .update(run)
    .set({ playerName: username || name })
    .where(eq(run.userId, me.id));
  refreshSite();
  return { ok: true };
}

// ---------- Admin: blocks & categories ----------

const blockSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "Block name is required.").max(80),
  category: z.string().trim().max(60),
  description: optionalText(500),
  imageUrl: optionalText(500),
});

export async function saveBlock(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = blockSchema.safeParse(fields(formData));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { id, ...values } = parsed.data;

  const file = formData.get("image");
  if (file instanceof File && file.size > 0) {
    try {
      values.imageUrl = await saveImage(file, "blocks");
    } catch (e) {
      return { error: (e as Error).message };
    }
  }

  if (id) await db.update(block).set(values).where(eq(block.id, id));
  else await db.insert(block).values(values);
  refreshSite();
  return { ok: true };
}

export async function deleteBlock(id: string) {
  await requireAdmin();
  await db.delete(block).where(eq(block.id, id));
  refreshSite();
}

const categorySchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "Category name is required.").max(60),
  order: z.coerce.number().int().default(0),
});

export async function saveCategory(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = categorySchema.safeParse(fields(formData));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { id, name, order } = parsed.data;
  try {
    if (id) {
      const [old] = await db.select().from(category).where(eq(category.id, id)).limit(1);
      if (!old) return { error: "Category not found." };
      await db.update(category).set({ name, order }).where(eq(category.id, id));
      // Blocks store the category by name, so a rename carries over to them.
      if (old.name !== name) await db.update(block).set({ category: name }).where(eq(block.category, old.name));
    } else {
      await db.insert(category).values({ name, order });
    }
  } catch {
    return { error: "A category with that name already exists." };
  }
  refreshSite();
  return { ok: true };
}

export async function deleteCategory(id: string) {
  await requireAdmin();
  await db.delete(category).where(eq(category.id, id));
  refreshSite();
}

// ---------- Admin: site copy ----------

const settingSchema = z.object({
  key: z.enum(["rules", "tips"]),
  value: z.string().max(50_000),
});

export async function saveSetting(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = settingSchema.safeParse(fields(formData));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { key, value } = parsed.data;
  await db
    .insert(setting)
    .values({ key, value })
    .onConflictDoUpdate({ target: setting.key, set: { value, updatedAt: new Date() } });
  refreshSite();
  redirect(`/${key}`);
}

// ---------- Lucky Spin ----------

/** A handful of random blocks for the Lucky Spin wheel. */
export async function getSpinBlocks(count = 8) {
  const rows = await db
    .select({ id: block.id, name: block.name, imageUrl: block.imageUrl })
    .from(block)
    .orderBy(sql`random()`)
    .limit(Math.min(Math.max(count, 2), 16));
  return rows.map((b) => ({ id: b.id, name: b.name, art: blockArt(b) }));
}
