/**
 * Seeds the local database with the site's categories, a few sample blocks and placeholder
 * rules/tips. Safe to re-run: existing rows are left alone.
 *   npm run db:seed
 */
import { db } from "../src/db";
import { block, category, setting } from "../src/db/schema";

const CATEGORIES = [
  "Building",
  "Colored",
  "Natural",
  "Functional",
  "Redstone",
  "Tools & Utilities",
  "Combat",
  "Food & Drinks",
  "Ingredients",
];

const SAMPLE_BLOCKS: [string, string][] = [
  ["Oak Log", "Building"],
  ["Crafting Table", "Functional"],
  ["Diamond", "Ingredients"],
  ["Diamond Pickaxe", "Tools & Utilities"],
  ["Bread", "Food & Drinks"],
  ["Dandelion", "Natural"],
  ["Red Terracotta", "Colored"],
  ["Redstone Torch", "Redstone"],
  ["Golden Horse Armor", "Combat"],
];

async function main() {
  await db
    .insert(category)
    .values(CATEGORIES.map((name, order) => ({ name, order })))
    .onConflictDoNothing();

  const existing = await db.select({ id: block.id }).from(block).limit(1);
  if (existing.length === 0) {
    await db.insert(block).values(SAMPLE_BLOCKS.map(([name, cat]) => ({ name, category: cat })));
  }

  await db
    .insert(setting)
    .values([
      { key: "rules", value: "Rules go here. An admin can edit this page from Manage → Rules." },
      { key: "tips", value: "Tips go here. An admin can edit this page from Manage → Tips." },
    ])
    .onConflictDoNothing();

  console.log("Seeded categories, sample blocks and settings.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
