/**
 * Puts every block in the category scripts/catalog.json gives it, and sets up the category tabs in
 * the order of CATEGORIES (scripts/item-catalog.ts). Run it after changing either, and after
 * `npm run import:base44`, whose blocks arrive with the old site's categories.
 *   npm run db:categories
 * Safe to re-run, but it resets catalog items an admin moved by hand. Blocks that aren't in the
 * catalog, advancements included, keep their category. Categories outside the list are removed once no block uses them.
 */
import { inArray, isNull } from "drizzle-orm";
import { db } from "../src/db";
import { block, category } from "../src/db/schema";
import { itemNameKeys, normalizeItemName } from "../src/lib/item-name";
import { CATEGORIES, loadCatalog } from "./item-catalog";

async function main() {
  for (const [order, name] of CATEGORIES.entries()) {
    await db.insert(category).values({ name, order }).onConflictDoUpdate({ target: category.name, set: { order } });
  }

  const categoryOf = new Map(loadCatalog().items.map((item) => [normalizeItemName(item.name), item.category]));
  const moves = new Map<string, string[]>();
  const unmatched: { name: string; category: string }[] = [];
  for (const b of await db.select({ id: block.id, name: block.name, category: block.category }).from(block).where(isNull(block.advancementId))) {
    const target = itemNameKeys(b.name)
      .map((key) => categoryOf.get(key))
      .find(Boolean);
    if (!target) unmatched.push(b);
    else if (target !== b.category) moves.set(target, [...(moves.get(target) ?? []), b.id]);
  }
  for (const [name, ids] of moves) {
    for (let i = 0; i < ids.length; i += 200) {
      await db.update(block).set({ category: name }).where(inArray(block.id, ids.slice(i, i + 200)));
    }
  }

  const used = new Set((await db.selectDistinct({ category: block.category }).from(block)).map((r) => r.category));
  const extra = (await db.select().from(category)).filter((c) => !CATEGORIES.includes(c.name));
  const unused = extra.filter((c) => !used.has(c.name));
  if (unused.length) await db.delete(category).where(inArray(category.id, unused.map((c) => c.id)));

  const moved = [...moves.values()].reduce((n, ids) => n + ids.length, 0);
  console.log(`Categories: ${CATEGORIES.length} tabs, ${moved} blocks moved, ${unused.length} old categories removed.`);
  const stranded = unmatched.filter((b) => !CATEGORIES.includes(b.category));
  if (stranded.length) {
    const many = stranded.length !== 1;
    console.log(
      `${stranded.length} block${many ? "s" : ""} ${many ? "aren't" : "isn't"} in the catalog and sit${many ? "" : "s"} outside the tabs; move ${many ? "them" : "it"} in Manage → Blocks:`,
    );
    for (const b of stranded) console.log(`  ${b.name} (${b.category || "no category"})`);
  }
  const kept = extra.filter((c) => used.has(c.name));
  if (kept.length) console.log(`Kept old categories that blocks still use: ${kept.map((c) => c.name).join(", ")}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
