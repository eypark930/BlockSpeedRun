import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import { itemNameKeys } from "./item-name";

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

/** The icon for an item by its in-game name, e.g. "Oak Log" → "/sprites/oak_log.png". */
export function spriteFor(name: string): string | null {
  const items = load();
  const file = itemNameKeys(name)
    .map((key) => items[key])
    .find(Boolean);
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
