/**
 * Seeds the local database with the site's categories, every obtainable Minecraft item from
 * scripts/catalog.json, and placeholder rules/tips.
 * Safe to re-run: existing rows are left alone, and items are matched by name (aliases and
 * "Diamond Block"/"Block of Diamond" count as the same item), so nothing is added twice.
 *   npm run db:seed              categories, items, settings
 *   npm run db:seed -- --demo    also adds demo players ("demo_…") and runs, for local design work
 */
import { inArray, like } from "drizzle-orm";
import { db } from "../src/db";
import { block, category, run, setting, user } from "../src/db/schema";
import { itemNameKeys, normalizeItemName } from "../src/lib/item-name";
import { CATEGORIES, loadCatalog } from "./item-catalog";

const catalog = loadCatalog();

/** Items the demo players get runs on. */
const DEMO_ITEMS = [
  "Oak Log", "Cobblestone", "Crafting Table", "Furnace", "Diamond", "Iron Ingot", "Gold Ingot", "Emerald",
  "Diamond Pickaxe", "Iron Pickaxe", "Shield", "Bow", "Bread", "Steak", "Golden Apple", "White Wool",
  "Poppy", "Sugar Cane", "Piston", "Observer", "Bucket", "Flint and Steel", "Obsidian", "Ender Pearl",
];

const DEMO_PLAYERS = ["demo_ender", "demo_creeperfan", "demo_quickmine", "demo_pickaxe", "demo_lavaswim"];

async function seedBase() {
  await db
    .insert(category)
    .values(CATEGORIES.map((name, order) => ({ name, order })))
    .onConflictDoNothing();

  const existing = new Set((await db.select({ name: block.name }).from(block)).flatMap((b) => itemNameKeys(b.name)));
  const items = catalog.items
    .filter((item) => item.obtainable && !existing.has(normalizeItemName(item.name)))
    .map((item) => ({ name: item.name, category: item.category }));
  for (let i = 0; i < items.length; i += 200) await db.insert(block).values(items.slice(i, i + 200));

  await db
    .insert(setting)
    .values([
      { key: "rules", value: "Rules go here. An admin can edit this page from Manage → Rules." },
      { key: "tips", value: "Tips go here. An admin can edit this page from Manage → Tips." },
    ])
    .onConflictDoNothing();
  console.log(`Seeded categories, ${items.length} new items (Minecraft ${catalog.version}) and settings.`);
}

/** Fake players and runs, clearly marked, so leaderboards have something to show locally. */
async function seedDemo() {
  const already = await db.select({ id: user.id }).from(user).where(like(user.username, "demo_%")).limit(1);
  if (already.length) return console.log("Demo data already present.");

  const players = await db
    .insert(user)
    .values(DEMO_PLAYERS.map((username) => ({ id: crypto.randomUUID(), name: username, username, email: `${username}@demo.invalid` })))
    .returning({ id: user.id, username: user.username });

  const blocks = await db.select({ id: block.id, name: block.name }).from(block).where(inArray(block.name, DEMO_ITEMS));

  // Deterministic pseudo-random numbers, so every reseed looks the same.
  let seed = 42;
  const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);

  const runs = blocks.flatMap((b, bi) => {
    const count = 1 + Math.floor(rand() * 6);
    const base = 800 + Math.floor(rand() * 40_000);
    return Array.from({ length: count }, (_, i) => {
      const p = players[(bi + i) % players.length];
      return {
        blockId: b.id,
        userId: p.id,
        playerName: p.username ?? "demo",
        timeMs: base + Math.floor(rand() * base * 1.5),
        videoUrl: "https://www.youtube.com/watch?v=demo",
        minecraftVersion: rand() > 0.3 ? "1.16.1" : "1.21.4",
        seedType: rand() > 0.25 ? ("random" as const) : ("set" as const),
        notes: "Demo data for local development.",
        createdAt: new Date(Date.now() - Math.floor(rand() * 60) * 86_400_000),
      };
    });
  });
  await db.insert(run).values(runs);
  console.log(`Added ${players.length} demo players and ${runs.length} demo runs.`);
}

async function main() {
  await seedBase();
  if (process.argv.includes("--demo")) await seedDemo();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
