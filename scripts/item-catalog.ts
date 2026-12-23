import { readFileSync } from "node:fs";
import path from "node:path";

/** The site's categories, in tab order. Every item in scripts/catalog.json uses one of these. */
export const CATEGORIES = [
  "Wood",
  "Stone",
  "Copper",
  "Colored",
  "Natural",
  "Plants",
  "Ores & Minerals",
  "Functional",
  "Redstone",
  "Tools & Utilities",
  "Combat",
  "Food & Drinks",
  "Ingredients",
  "Collectibles",
  "Advancements",
  "All Advancements",
];

/**
 * One entry per Minecraft item. `category` is the site's category; `creativeTab` is the in-game
 * creative inventory tab, and `source` (how it is usually obtained) and `dimension` (the furthest
 * one that route needs) describe the item for filters. Items that can't be obtained in survival
 * (spawn eggs, command blocks, bedrock…) are listed with `obtainable: false` and never added.
 */
export type CatalogItem = {
  id: string;
  name: string;
  obtainable: boolean;
  category: string;
  creativeTab: string;
  source: string;
  dimension: "overworld" | "nether" | "end";
  version?: string;
  note?: string;
};

export function loadCatalog() {
  return JSON.parse(readFileSync(path.join(process.cwd(), "scripts", "catalog.json"), "utf8")) as {
    version: string;
    items: CatalogItem[];
  };
}
