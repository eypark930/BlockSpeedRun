import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import { normalizeItemName } from "./item-name";

let items: Record<string, string> | null = null;

function load() {
  if (items) return items;
  try {
    const file = path.join(process.cwd(), "public", "sprites", "index.json");
    items = (JSON.parse(readFileSync(file, "utf8")) as { items: Record<string, string> }).items;
  } catch {
    // Sprites not built yet (`npm run sprites`); blocks fall back to their stored image.
    items = {};
  }
  return items;
}

/** Common names that differ from the in-game item name. */
const ALIASES: Record<string, string> = {
  "cooked beef": "steak",
  "beef": "raw beef",
  "lapis": "lapis lazuli",
  "redstone": "redstone dust",
  "xp bottle": "bottle o enchanting",
  "bottle of enchanting": "bottle o enchanting",
  "wood planks": "oak planks",
};

/** The icon for an item by its in-game name, e.g. "Oak Log" → "/sprites/oak_log.png". */
export function spriteFor(name: string): string | null {
  const items = load();
  const key = normalizeItemName(name);
  // "Diamond Block" is called "Block of Diamond" in game.
  const blockOf = key.endsWith(" block") ? `block of ${key.slice(0, -" block".length)}` : null;
  const file = items[key] ?? items[ALIASES[key] ?? ""] ?? (blockOf ? items[blockOf] : undefined);
  return file ? `/sprites/${file}` : null;
}

/**
 * Which image to show for a block: an admin upload wins, then the game icon matched by name,
 * then any other stored URL (e.g. art imported from Base44).
 */
export function blockArt(block: { name: string; imageUrl: string | null }) {
  if (block.imageUrl?.startsWith("/uploads/")) return block.imageUrl;
  return spriteFor(block.name) ?? block.imageUrl;
}
