"use server";

import { and, asc, eq, inArray, isNotNull, isNull, lte, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import {
  block,
  category,
  comment,
  dailyChallenge,
  follow,
  notification,
  report,
  run,
  REVIEW_STATUSES,
  SEED_TYPES,
  session,
  setting,
  user,
  USER_ROLES,
  weeklyChallenge,
  type NotificationType,
  type ReviewStatus,
  type SeedType,
} from "@/db/schema";
import { goalNoun, goalVersionProblem } from "@/lib/advancements";
import { auth } from "@/lib/auth";
import { DATE_PATTERN, utcDate } from "@/lib/daily-challenge";
import { announceWorldRecord } from "@/lib/discord";
import { settleObsoleteRuns } from "@/lib/obsolete-runs";
import { getFollowerIds, getWorldRecordHolder, listSpinItems } from "@/lib/queries";
import { clearQueryCache } from "@/lib/query-cache";
import { canDeleteRun, canEditRun, displayName, getCurrentUser, requireAdmin, requireModerator, type CurrentUser } from "@/lib/session";
import { blockArt } from "@/lib/sprites";
import { accountLabel, applyTransfer, findAccount } from "@/lib/transfer-runs";
import { rateLimitError } from "@/lib/rate-limit";
import { versionProblem } from "@/lib/minecraft-version";
import { getOpenChallenge, markFirstRun } from "@/lib/referrals";
import { CHALLENGE_COOKIE } from "@/lib/share-links";
import { safePath } from "@/lib/safe-path";
import { saveImage } from "@/lib/storage";
import { toMs } from "@/lib/time";
import { usernameError } from "@/lib/username";
import { isHttpUrl } from "@/lib/video";
import { MAX_WEEKLY_MIN_RUNS, WEEKLY_MIN_RUNS_KEY, weekStart } from "@/lib/weekly-challenge";

export type FormState = { error?: string; ok?: boolean } | undefined;

/**
 * Everything on the site is rendered per request, so a mutation refreshes all routes. On its own
 * this is only for changes no cached query reads: comments, follows, notifications, sessions and
 * inspections. Anything else goes through refreshSite.
 */
const refreshPages = () => revalidatePath("/", "layout");

/** Also clears the cached leaderboards and lists, so the change shows straight away. */
async function refreshSite() {
  await clearQueryCache();
  refreshPages();
}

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

async function notify(rows: { userId: string; type: NotificationType; actorId?: string | null; runId?: string | null }[]) {
  if (rows.length) await db.insert(notification).values(rows);
}

// ---------- Runs ----------

const runFields = z
  .object({
    hours: timePart(),
    minutes: timePart(59),
    seconds: timePart(59),
    milliseconds: timePart(999),
    videoUrl: z.string().trim().max(500).refine(isHttpUrl, "Add a link to your video (YouTube, Twitch, Medal…)."),
    minecraftVersion: z
      .string()
      .trim()
      .min(1, "Enter the Minecraft version you played on.")
      .max(20)
      .regex(/^[0-9a-zA-Z.\- ]+$/, "Versions look like 1.16.1 or 1.21.11."),
    seedType: z.enum(SEED_TYPES),
    seed: optionalText(64),
    notes: optionalText(1000),
  })
  .refine((v) => v.seedType !== "set" || v.seed, { message: "Set seed runs need the world seed.", path: ["seed"] });

/** Parses the time and details of a run from the submit or edit form. */
function parseRunFields(formData: FormData) {
  const parsed = runFields.safeParse(fields(formData));
  if (!parsed.success) return { error: firstError(parsed.error) } as const;
  // 0.000 is a valid time, but a form with every time box empty is a forgotten time, not a zero.
  const filledIn = ["hours", "minutes", "seconds", "milliseconds"].some((name) => String(formData.get(name) ?? "").trim() !== "");
  if (!filledIn) return { error: "Enter your time." } as const;
  const { hours, minutes, seconds, milliseconds, minecraftVersion, ...rest } = parsed.data;
  const timeMs = toMs({ hours, minutes, seconds, milliseconds });
  // Keep version labels consistent ("v1.16.1" and "1.16.1" are the same version).
  const version = minecraftVersion.replace(/^v/i, "");
  const problem = versionProblem(version);
  if (problem) return { error: problem } as const;
  return { values: { ...rest, minecraftVersion: version, timeMs } } as const;
}

/**
 * When a run becomes the world record on its board, tells the previous holder on the site and
 * announces it in Discord. `before` is the record just before the run was submitted or edited.
 * Returns the previous holder's id if they were told.
 */
async function reportNewRecord(before: Awaited<ReturnType<typeof getWorldRecordHolder>>, runId: string, actorId: string) {
  const [newRun] = await db
    .select({ id: run.id, blockId: run.blockId, seedType: run.seedType, userId: run.userId, playerName: run.playerName, timeMs: run.timeMs })
    .from(run)
    .where(eq(run.id, runId))
    .limit(1);
  // Correcting the time of a run that already was the record isn't a new record.
  if (!newRun || before?.id === runId || (before && newRun.timeMs >= before.timeMs)) return null;
  const now = await getWorldRecordHolder(newRun.blockId, newRun.seedType);
  if (now?.id !== runId) return null;
  const told = before?.userId && before.userId !== actorId ? before.userId : null;
  if (told) await notify([{ userId: told, type: "record_beaten", actorId, runId }]);
  // Once the page has been sent, so the player isn't kept waiting on Discord.
  after(() => announceWorldRecord(newRun, before));
  return told;
}

/**
 * Tells players whose links led to a run: the one whose challenge it answers, and the one who
 * recruited the runner if it's their first. Returns the ids of everyone told.
 */
async function reportSharedLinks(
  me: CurrentUser,
  newRun: { id: string; blockId: string; seedType: SeedType; timeMs: number },
  formerHolder: string | null,
) {
  const [challenge, recruiterId] = await Promise.all([
    getOpenChallenge(newRun.blockId, newRun.seedType, me.id),
    markFirstRun(me.id),
  ]);
  const about = { actorId: me.id, runId: newRun.id };
  const rows: Parameters<typeof notify>[0] = [];
  if (challenge) {
    const beaten = newRun.timeMs < challenge.run.timeMs;
    // Losing a world record already says their time was beaten.
    if (challenge.player.id !== formerHolder) {
      rows.push({ userId: challenge.player.id, type: beaten ? "challenge_beaten" : "challenge_answered", ...about });
    }
    // Until it's beaten the challenge stays open, so a faster run later still reaches them.
    if (beaten) (await cookies()).delete(CHALLENGE_COOKIE);
  }
  if (recruiterId) rows.push({ userId: recruiterId, type: "recruit_run", ...about });
  await notify(rows);
  return rows.map((r) => r.userId);
}

/** The player's verified runs on one board (item + seed type), fastest first. */
function playerBoardRuns(userId: string, blockId: string, seedType: (typeof SEED_TYPES)[number]) {
  return db
    .select({ id: run.id, timeMs: run.timeMs })
    .from(run)
    .where(and(eq(run.userId, userId), eq(run.blockId, blockId), eq(run.seedType, seedType), eq(run.status, "verified")))
    .orderBy(asc(run.timeMs), asc(run.createdAt));
}

export async function submitRun(_: FormState, formData: FormData): Promise<FormState> {
  const me = await getCurrentUser();
  if (!me) return { error: "You must be logged in to submit a run." };
  const blockId = String(formData.get("blockId") ?? "");
  const parsed = parseRunFields(formData);
  if ("error" in parsed) return { error: parsed.error };
  const values = parsed.values;

  const [target] = await db.select({ advancementId: block.advancementId }).from(block).where(eq(block.id, blockId)).limit(1);
  if (!target) return { error: "Pick an item or advancement to submit a run for." };
  const wrongVersion = goalVersionProblem(target, values.minecraftVersion);
  if (wrongVersion) return { error: wrongVersion };

  // The same video on the same item is almost always a double submit.
  const [duplicate] = await db
    .select({ id: run.id })
    .from(run)
    .where(and(eq(run.blockId, blockId), eq(run.videoUrl, values.videoUrl), eq(run.userId, me.id)))
    .limit(1);
  if (duplicate) return { error: `You've already submitted a run with this video for this ${goalNoun(target)}.` };

  // One run per player per board: a faster run replaces the old one on the leaderboard (the old
  // one stays on their profile as obsolete), a slower one isn't kept.
  const [best] = await playerBoardRuns(me.id, blockId, values.seedType).limit(1);
  if (best && values.timeMs >= best.timeMs) {
    return { error: `You already have a run on this ${goalNoun(target)} that's as fast or faster. Only a faster time replaces it.` };
  }

  const recordBefore = await getWorldRecordHolder(blockId, values.seedType);

  // Runs publish immediately (verified); community reports flag them for review.
  const [created] = await db
    .insert(run)
    .values({ blockId, userId: me.id, playerName: displayName(me), status: "verified", ...values })
    .returning({ id: run.id });
  await settleObsoleteRuns(blockId);

  const formerHolder = await reportNewRecord(recordBefore, created.id, me.id);
  const told = await reportSharedLinks(me, { id: created.id, blockId, ...values }, formerHolder);
  // Followers who just heard about this run through their own link don't need to hear it twice.
  const followerIds = (await getFollowerIds(me.id)).filter((id) => !told.includes(id));
  await notify(followerIds.map((userId) => ({ userId, type: "new_run" as const, actorId: me.id, runId: created.id })));

  await refreshSite();
  redirect(`/runs/${created.id}?submitted=1`);
}

async function runForEditing(me: CurrentUser, runId: string) {
  const [target] = await db.select().from(run).where(eq(run.id, runId)).limit(1);
  return target && canEditRun(me, target) ? target : null;
}

export async function updateRun(_: FormState, formData: FormData): Promise<FormState> {
  const me = await getCurrentUser();
  if (!me) return { error: "You must be logged in." };
  const runId = String(formData.get("runId") ?? "");
  const target = await runForEditing(me, runId);
  if (!target) return { error: me.role === "moderator" ? "You can only edit your own runs and reported runs." : "You can only edit your own runs." };
  const parsed = parseRunFields(formData);
  if ("error" in parsed) return { error: parsed.error };
  const values = parsed.values;
  const [goal] = await db.select({ advancementId: block.advancementId }).from(block).where(eq(block.id, target.blockId)).limit(1);
  const wrongVersion = goal && goalVersionProblem(goal, values.minecraftVersion);
  if (wrongVersion) return { error: wrongVersion };

  const recordBefore = await getWorldRecordHolder(target.blockId, values.seedType);
  // An inspection covered the run as it was before the edit, so moderators have to look again.
  // A moderator's right to edit ends if an admin settles the report in the meantime.
  const onlyIfReported = target.userId !== me.id && me.role !== "admin" ? eq(run.status, "flagged") : undefined;
  const updated = await db
    .update(run)
    .set({ ...values, editedAt: new Date(), inspectedAt: null })
    .where(and(eq(run.id, runId), onlyIfReported))
    .returning({ id: run.id });
  if (!updated.length) return { error: "This run is no longer waiting for review, so it wasn't changed." };
  // A new time can change which of the player's runs is their best, and so which are obsolete.
  await settleObsoleteRuns(target.blockId);
  if (target.status === "verified" || target.status === "obsolete") await reportNewRecord(recordBefore, runId, target.userId ?? me.id);

  await refreshSite();
  redirect(`/runs/${runId}?edited=1`);
}

export async function deleteRun(runId: string, returnTo: string | null) {
  const me = await signedInUser();
  const [target] = await db
    .select({ userId: run.userId, blockId: run.blockId, status: run.status, inspectedAt: run.inspectedAt })
    .from(run)
    .where(eq(run.id, runId))
    .limit(1);
  if (!target) return;
  if (!canDeleteRun(me, target)) throw new Error("Not allowed.");
  // A moderator's right to delete ends if an admin settles the report or the runner edits the run in the meantime.
  const onlyIfInspected =
    target.userId !== me.id && me.role !== "admin" ? and(eq(run.status, "flagged"), isNotNull(run.inspectedAt)) : undefined;
  await db.delete(run).where(and(eq(run.id, runId), onlyIfInspected));
  // Deleting a player's best puts their next best back on the leaderboard.
  await settleObsoleteRuns(target.blockId);
  await refreshSite();
  if (returnTo) redirect(safePath(returnTo, `/blocks/${target.blockId}`));
}

/** Records that a moderator has checked a reported run, so moderators can delete it (see canDeleteRun). */
export async function markRunInspected(runId: string) {
  await requireModerator();
  await db
    .update(run)
    .set({ inspectedAt: new Date() })
    .where(and(eq(run.id, runId), eq(run.status, "flagged"), isNull(run.inspectedAt)));
  refreshPages();
}

/** Records an admin decision on a run and tells the runner when it affects them. */
async function applyReview(admin: CurrentUser, runId: string, status: ReviewStatus, note: string | null) {
  const [target] = await db.select({ status: run.status, userId: run.userId, blockId: run.blockId }).from(run).where(eq(run.id, runId)).limit(1);
  if (!target) return;
  await db
    .update(run)
    .set({
      status,
      reviewNote: status === "rejected" ? note : null,
      reviewedBy: admin.id,
      reviewedAt: new Date(),
      // If the run is reported again later, moderators inspect it again.
      inspectedAt: null,
      // Clearing a flag also clears its report count, so the run starts fresh.
      ...(status === "verified" ? { reportCount: 0 } : {}),
    })
    .where(eq(run.id, runId));
  if (status === "verified") await db.delete(report).where(eq(report.runId, runId));
  // Taking a player's best off the board brings back their next best; putting it back (or
  // verifying a slower run) makes the slower one obsolete again.
  await settleObsoleteRuns(target.blockId);

  if (target.userId && target.userId !== admin.id && target.status !== status) {
    if (status === "rejected") await notify([{ userId: target.userId, type: "run_rejected", actorId: admin.id, runId }]);
    if (status === "verified") {
      // A cleared run the player has since beaten is obsolete, not back on the leaderboard: nothing to tell them.
      const [now] = await db.select({ status: run.status }).from(run).where(eq(run.id, runId)).limit(1);
      if (now?.status === "verified") await notify([{ userId: target.userId, type: "run_restored", actorId: admin.id, runId }]);
    }
  }
}

export async function setRunStatus(runId: string, status: ReviewStatus) {
  const admin = await requireAdmin();
  z.enum(REVIEW_STATUSES).parse(status);
  await applyReview(admin, runId, status, null);
  await refreshSite();
}

const reviewSchema = z.object({
  runId: z.string().min(1),
  status: z.enum(REVIEW_STATUSES),
  note: optionalText(500),
});

/** Verify, flag or reject a run, with an optional note the runner sees when it's rejected. */
export async function reviewRun(_: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const parsed = reviewSchema.safeParse(fields(formData));
  if (!parsed.success) return { error: firstError(parsed.error) };
  await applyReview(admin, parsed.data.runId, parsed.data.status, parsed.data.note ?? null);
  await refreshSite();
  return { ok: true };
}

const reportSchema = z.object({
  runId: z.string().min(1),
  reason: z
    .string()
    .trim()
    .min(30, "Describe what the player did, at what time in the video, and why you believe it was cheated (at least 30 characters).")
    .max(1000, "Keep the description under 1,000 characters."),
});

export async function reportRun(_: FormState, formData: FormData): Promise<FormState> {
  const me = await getCurrentUser();
  if (!me) return { error: "You must be logged in to report a run." };
  const parsed = reportSchema.safeParse(fields(formData));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { runId, reason } = parsed.data;

  const [target] = await db.select({ userId: run.userId, status: run.status, blockId: run.blockId }).from(run).where(eq(run.id, runId)).limit(1);
  if (!target) return { error: "That run no longer exists." };
  if (target.userId === me.id) return { error: "You can't report your own run. Edit or delete it instead." };
  if (target.status === "rejected") return { error: "An admin has already rejected this run." };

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
  // While a player's best is under review, their next best stands in for it on the leaderboard.
  await settleObsoleteRuns(target.blockId);
  await refreshSite();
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
  const [target] = await db.select({ userId: run.userId }).from(run).where(eq(run.id, parsed.data.runId)).limit(1);
  if (!target) return { error: "That run no longer exists." };
  const limited = await rateLimitError("comment", me);
  if (limited) return { error: limited };
  await db.insert(comment).values({ ...parsed.data, userId: me.id });
  if (target.userId && target.userId !== me.id) {
    await notify([{ userId: target.userId, type: "new_comment", actorId: me.id, runId: parsed.data.runId }]);
  }
  refreshPages();
  return { ok: true };
}

export async function deleteComment(commentId: string) {
  const me = await signedInUser();
  const [target] = await db.select({ userId: comment.userId }).from(comment).where(eq(comment.id, commentId));
  if (!target) return;
  if (target.userId !== me.id && me.role !== "admin") throw new Error("Not allowed.");
  await db.delete(comment).where(eq(comment.id, commentId));
  refreshPages();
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
    await db.insert(follow).values({ followerId: me.id, followingId: targetId }).onConflictDoNothing();
    await notify([{ userId: targetId, type: "new_follower", actorId: me.id }]);
  }
  refreshPages();
}

export async function markNotificationsRead() {
  const me = await signedInUser();
  await db.update(notification).set({ read: true }).where(eq(notification.userId, me.id));
  refreshPages();
}

export async function clearNotifications() {
  const me = await signedInUser();
  await db.delete(notification).where(eq(notification.userId, me.id));
  refreshPages();
}

const profileSchema = z.object({
  username: z.string().trim().max(32),
  name: z.string().trim().min(1, "Display name is required.").max(64),
  bio: optionalText(300),
  removeAvatar: z.string().optional(),
});

export async function updateProfile(_: FormState, formData: FormData): Promise<FormState> {
  const me = await getCurrentUser();
  if (!me) return { error: "You must be logged in." };
  const parsed = profileSchema.safeParse(fields(formData));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { name, bio, removeAvatar } = parsed.data;
  const username = parsed.data.username || null;

  if (username && username !== me.username) {
    const problem = usernameError(username);
    if (problem) return { error: problem };
    const [taken] = await db
      .select({ id: user.id })
      .from(user)
      .where(sql`lower(${user.username}) = ${username.toLowerCase()}`)
      .limit(1);
    if (taken && taken.id !== me.id) return { error: "This username is already taken. Please choose a different one." };
  }

  let image: string | null | undefined = removeAvatar ? null : undefined;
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
    .set({ username, name, bio, ...(image !== undefined ? { image } : {}) })
    .where(eq(user.id, me.id));
  // Keep the name shown on the player's existing runs in step with their profile.
  await db
    .update(run)
    .set({ playerName: username || name })
    .where(eq(run.userId, me.id));
  await refreshSite();
  return { ok: true };
}

// ---------- Admin: users ----------

/** Runs a Better Auth admin endpoint as the signed-in admin, turning its errors into form errors. */
async function asAdmin(task: (h: Headers) => Promise<unknown>): Promise<FormState> {
  await requireAdmin();
  try {
    await task(await headers());
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Something went wrong." };
  }
  await refreshSite();
  return { ok: true };
}

const userTarget = z.object({ userId: z.string().min(1) });

async function guardSelf(formData: FormData, what: string): Promise<{ userId: string } | { error: string }> {
  const me = await requireAdmin();
  const parsed = userTarget.safeParse(fields(formData));
  if (!parsed.success) return { error: "Missing user." };
  if (parsed.data.userId === me.id) return { error: `You can't ${what} your own account.` };
  return parsed.data;
}

export async function setUserRole(_: FormState, formData: FormData): Promise<FormState> {
  const target = await guardSelf(formData, "change the role of");
  if ("error" in target) return target;
  const role = z.enum(USER_ROLES).safeParse(formData.get("role"));
  if (!role.success) return { error: "Pick a role." };
  return asAdmin((h) => auth.api.setRole({ headers: h, body: { userId: target.userId, role: role.data } }));
}

const banSchema = z.object({
  reason: optionalText(300),
  days: z.preprocess((v) => (v === "" || v == null ? undefined : v), z.coerce.number().int().min(1).max(3650).optional()),
  rejectRuns: z.string().optional(),
});

export async function banUser(_: FormState, formData: FormData): Promise<FormState> {
  const target = await guardSelf(formData, "ban");
  if ("error" in target) return target;
  const parsed = banSchema.safeParse(fields(formData));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { reason, days, rejectRuns } = parsed.data;
  const result = await asAdmin((h) =>
    auth.api.banUser({
      headers: h,
      body: { userId: target.userId, banReason: reason ?? undefined, banExpiresIn: days ? days * 24 * 60 * 60 : undefined },
    }),
  );
  if (result?.error) return result;
  // Banning revokes the player's sessions; this also hides their runs if the admin asked.
  if (rejectRuns) {
    const admin = await requireAdmin();
    await db
      .update(run)
      .set({ status: "rejected", reviewNote: reason ?? "Account banned", reviewedBy: admin.id, reviewedAt: new Date(), inspectedAt: null })
      .where(eq(run.userId, target.userId));
  }
  await refreshSite();
  return { ok: true };
}

/**
 * The ban moderators can give. Written straight to the database because Better Auth's ban endpoint
 * is admin-only (see src/lib/auth.ts). It reaches ordinary members only, never staff, and leaves an
 * existing ban alone so a moderator can't shorten one an admin gave.
 */
export async function banMember(_: FormState, formData: FormData): Promise<FormState> {
  const me = await requireModerator();
  const parsed = userTarget.extend(banSchema.omit({ rejectRuns: true }).shape).safeParse(fields(formData));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { userId, reason, days } = parsed.data;
  const now = new Date();
  const [banned] = await db
    .update(user)
    .set({
      banned: true,
      // Admins see this on the account, so they know who to ask about it.
      banReason: `${reason ?? "No reason given"} (banned by ${displayName(me)})`,
      banExpires: days ? new Date(now.getTime() + days * 24 * 60 * 60 * 1000) : null,
    })
    .where(
      and(
        eq(user.id, userId),
        eq(user.role, "user"),
        or(isNull(user.banned), eq(user.banned, false), lte(user.banExpires, now)),
      ),
    )
    .returning({ id: user.id });
  if (!banned) return { error: "You can't ban this account. It's an admin or moderator, or it's already banned." };
  await db.delete(session).where(eq(session.userId, userId));
  await refreshSite();
  return { ok: true };
}

export async function unbanUser(userId: string) {
  await asAdmin((h) => auth.api.unbanUser({ headers: h, body: { userId } }));
}

/** Puts back every run an admin rejected for a player (e.g. after lifting a ban). */
export async function restoreUserRuns(userId: string) {
  const admin = await requireAdmin();
  await db
    .update(run)
    .set({ status: "verified", reviewNote: null, reportCount: 0, reviewedBy: admin.id, reviewedAt: new Date() })
    .where(and(eq(run.userId, userId), eq(run.status, "rejected")));
  await settleObsoleteRuns();
  await refreshSite();
}

export async function deleteUserAccount(_: FormState, formData: FormData): Promise<FormState> {
  const target = await guardSelf(formData, "delete");
  if ("error" in target) return target;
  // Removing the account detaches its runs, so note them first and delete them only once it's gone.
  const runIds = formData.get("deleteRuns")
    ? (await db.select({ id: run.id }).from(run).where(eq(run.userId, target.userId))).map((r) => r.id)
    : [];
  const result = await asAdmin((h) => auth.api.removeUser({ headers: h, body: { userId: target.userId } }));
  if (result?.error) return result;
  if (runIds.length) await db.delete(run).where(inArray(run.id, runIds));
  // Runs it kept now go by their run name, so they may share a board with other runs under it.
  else await settleObsoleteRuns();
  await refreshSite();
  redirect("/admin/users");
}

/** Signs a player out everywhere (e.g. if their account may be compromised). */
export async function revokeUserSessions(userId: string) {
  await requireAdmin();
  await db.delete(session).where(eq(session.userId, userId));
  refreshPages();
}

/** Admins reject many runs at once from the review queue. */
export async function bulkReview(_: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const ids = formData.getAll("runIds").map(String).filter(Boolean);
  const status = z.enum(REVIEW_STATUSES).safeParse(formData.get("status"));
  if (!ids.length) return { error: "Select at least one run." };
  if (!status.success) return { error: "Pick what to do with the selected runs." };
  const existing = await db.select({ id: run.id }).from(run).where(inArray(run.id, ids));
  for (const { id } of existing) await applyReview(admin, id, status.data, null);
  await refreshSite();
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
  await refreshSite();
  return { ok: true };
}

export async function deleteBlock(id: string) {
  await requireAdmin();
  await db.delete(block).where(eq(block.id, id));
  await refreshSite();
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
  await refreshSite();
  return { ok: true };
}

export async function deleteCategory(id: string) {
  await requireAdmin();
  await db.delete(category).where(eq(category.id, id));
  await refreshSite();
}

// ---------- Admin: daily and weekly challenges ----------

/** The id of the item or advancement with this name, ignoring case. */
async function blockIdByName(name: string) {
  const [found] = await db
    .select({ id: block.id })
    .from(block)
    .where(sql`lower(${block.name}) = ${name.toLowerCase()}`)
    .limit(1);
  return found?.id ?? null;
}

const noSuchItem = (name: string) => `There's no item or advancement called “${name}”. Pick one from the list.`;

/** How far ahead admins can plan the daily challenge. */
const DAILY_MAX_DAYS_AHEAD = 366;

const dailySchema = z.object({
  date: z.string().regex(DATE_PATTERN, "Pick a date."),
  // An item or advancement name; empty means a random item that day.
  item: z.string().trim().max(200).default(""),
  seedType: z.enum(SEED_TYPES).default("random"),
});

export async function saveDailyChallenge(_: FormState, formData: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const parsed = dailySchema.safeParse(fields(formData));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { date, item, seedType } = parsed.data;
  if (date < utcDate()) return { error: "That day has already passed. Pick today or a later day." };
  if (date > utcDate(DAILY_MAX_DAYS_AHEAD)) return { error: "You can plan up to a year ahead." };

  let blockId: string | null = null;
  if (item) {
    blockId = await blockIdByName(item);
    if (!blockId) return { error: noSuchItem(item) };
  }

  await db
    .insert(dailyChallenge)
    .values({ date, blockId, seedType, updatedBy: me.id })
    .onConflictDoUpdate({
      target: dailyChallenge.date,
      set: { blockId, seedType, updatedBy: me.id, updatedAt: new Date() },
    });
  await refreshSite();
  return { ok: true };
}

/** Removes a planned day, so it goes back to a random item on random seed. */
export async function clearDailyChallenge(date: string) {
  await requireAdmin();
  if (!DATE_PATTERN.test(date)) return;
  await db.delete(dailyChallenge).where(eq(dailyChallenge.date, date));
  await refreshSite();
}

// ---------- Admin: transfer old runs to an account ----------

/**
 * Attaches the runs imported under an old player name to an account (Manage → Transfer). Only runs
 * with no account yet move, so nothing already on an account is touched.
 */
export async function transferRuns(playerName: string, accountId: string) {
  await requireAdmin();
  const name = playerName.trim();
  if (!name) return;
  const found = await findAccount(accountId);
  if ("error" in found) return;
  const moved = await applyTransfer(name, found.account);
  await refreshSite();
  redirect(`/admin/transfer?moved=${moved}&to=${encodeURIComponent(accountLabel(found.account))}`);
}

/** How far ahead admins can plan the weekly challenge. */
const WEEKLY_MAX_WEEKS_AHEAD = 52;

/** A Monday as YYYY-MM-DD: the day a challenge week starts. */
const isWeekStart = (value: string) => DATE_PATTERN.test(value) && new Date(`${value}T00:00:00Z`).getUTCDay() === 1;

const weeklySchema = z.object({
  week: z.string().refine(isWeekStart, "Pick a week."),
  item: z.string().trim().min(1, "Pick an item or advancement.").max(200),
});

export async function saveWeeklyChallenge(_: FormState, formData: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const parsed = weeklySchema.safeParse(fields(formData));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { week, item } = parsed.data;
  // Finished weeks stay as they were, since they record what each bounty was won on.
  if (week < weekStart()) return { error: "That week has already ended. Pick this week or a later one." };
  if (week > weekStart(WEEKLY_MAX_WEEKS_AHEAD)) return { error: "You can plan up to a year ahead." };

  const blockId = await blockIdByName(item);
  if (!blockId) return { error: noSuchItem(item) };

  await db
    .insert(weeklyChallenge)
    .values({ week, blockId, updatedBy: me.id })
    .onConflictDoUpdate({ target: weeklyChallenge.week, set: { blockId, updatedBy: me.id, updatedAt: new Date() } });
  await refreshSite();
  return { ok: true };
}

/** Removes a planned week, so it has no challenge or bounty. */
export async function clearWeeklyChallenge(week: string) {
  await requireAdmin();
  if (!isWeekStart(week) || week < weekStart()) return;
  await db.delete(weeklyChallenge).where(eq(weeklyChallenge.week, week));
  await refreshSite();
}

const weeklyMinRunsSchema = z.object({
  minRuns: z.coerce
    .number({ error: "Enter a number of runs." })
    .int("Enter a whole number of runs.")
    .min(1, "The minimum has to be at least 1 run.")
    .max(MAX_WEEKLY_MIN_RUNS, `The minimum can be at most ${MAX_WEEKLY_MIN_RUNS} runs.`),
});

/** Sets how many runs a week's item needs for the bounty to pay out. Applies to every week. */
export async function saveWeeklyMinRuns(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = weeklyMinRunsSchema.safeParse(fields(formData));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const value = String(parsed.data.minRuns);
  await db
    .insert(setting)
    .values({ key: WEEKLY_MIN_RUNS_KEY, value })
    .onConflictDoUpdate({ target: setting.key, set: { value, updatedAt: new Date() } });
  await refreshSite();
  return { ok: true };
}

// ---------- Admin: site copy ----------

const settingSchema = z.object({
  key: z.enum(["rules"]),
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
  await refreshSite();
  redirect(`/${key}`);
}

// ---------- Lucky Spin ----------

/** A handful of random blocks for the Lucky Spin wheel. Advancements aren't in it. */
export async function getSpinBlocks(count = 8) {
  const items = [...(await listSpinItems())];
  const picked = [];
  for (let left = Math.min(Math.max(count, 2), 16, items.length); left > 0; left--) {
    picked.push(...items.splice(Math.floor(Math.random() * items.length), 1));
  }
  return picked.map((b) => ({ id: b.id, name: b.name, art: blockArt(b) }));
}
