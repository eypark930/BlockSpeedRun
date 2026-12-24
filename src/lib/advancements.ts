import data from "../../scripts/advancements.json";

/*
 * Advancements share the `block` table with items, marked by `advancementId`: the in-game id
 * ("minecraft:story/mine_diamond"), "achievement.…" for the achievements Minecraft had before 1.12,
 * or "all:…" for a board that takes every advancement in one world. The list of advancements grows
 * between Minecraft versions, so there is one "all" board for each group of versions with the same list.
 */

type Goal = { advancementId: string | null };

const boards = new Map(data.boards.map((b) => [b.id, b]));

const isAll = (id: string | null) => id?.startsWith("all:") ?? false;

/** "Obtain" for an item, "Complete" for an advancement. */
export const goalVerb = (goal: Goal) => (goal.advancementId ? "Complete" : "Obtain");

/** "got" for an item, "completed" for an advancement, as in "Steve got Diamond in 1:02.500". */
export const goalPast = (goal: Goal) => (goal.advancementId ? "completed" : "got");

/** "item" or "advancement", for text about one board. */
export const goalNoun = (goal: Goal) => (goal.advancementId ? "advancement" : "item");

/** What stops the clock on this board, as in "Both end when …". */
export function goalEnd(goal: Goal) {
  if (!goal.advancementId) return "the item is in your inventory";
  if (!isAll(goal.advancementId)) return "you complete the advancement";
  const board = boards.get(goal.advancementId);
  return `you complete the last of ${board ? `the ${board.count}` : "the"} ${listNoun(goal.advancementId)} in that world`;
}

/** Minecraft called them achievements before 1.12. */
const listNoun = (id: string) => (compareVersions(boards.get(id)?.from ?? "1.12", "1.12") < 0 ? "achievements" : "advancements");

function compareVersions(a: string, b: string) {
  const [x, y] = [a, b].map((v) => v.split(".").map(Number));
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const diff = (x[i] ?? 0) - (y[i] ?? 0);
    if (diff) return diff;
  }
  return 0;
}

/**
 * Says why a run on this board can't have been played on `version` (an official release such as
 * "1.21.11"), or returns null when it can.
 */
export function goalVersionProblem({ advancementId }: Goal, version: string): string | null {
  if (!advancementId) return null;
  if (isAll(advancementId)) {
    const board = boards.get(advancementId);
    if (!board || (compareVersions(version, board.from) >= 0 && compareVersions(version, board.to) <= 0)) return null;
    const range = board.from === board.to ? board.from : `${board.from} to ${board.to}`;
    const right = data.boards.find((b) => compareVersions(version, b.from) >= 0 && compareVersions(version, b.to) <= 0);
    return `This board is for Minecraft ${range}. ${right ? `Submit a ${version} run to ${right.name} instead.` : `There's no board for ${version}.`}`;
  }
  const old = advancementId.startsWith("achievement.");
  const before112 = compareVersions(version, "1.12") < 0;
  if (old && !before112) return "Minecraft 1.12 replaced achievements with advancements, so this board only takes runs on 1.11.2 or older.";
  if (!old && before112) return "Advancements were added in Minecraft 1.12. Older versions have achievements, which have their own boards.";
  return null;
}
