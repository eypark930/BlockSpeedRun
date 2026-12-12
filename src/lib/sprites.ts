import "server-only";
import { itemNameKeys } from "./item-name";
// Written by `npm run sprites` alongside the icons in public/sprites. Bundled rather than read from
// disk so icon lookups also work on hosts without a filesystem (Cloudflare Workers).
import spriteIndex from "./sprite-index.json";

const items: Record<string, string> = spriteIndex.items;

/** The icon for an item by its in-game name, e.g. "Oak Log" → "/sprites/oak_log.png". */
export function spriteFor(name: string): string | null {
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
  if (block.imageUrl?.startsWith("/uploads/") || block.imageUrl?.startsWith("/media/")) return block.imageUrl;
  return spriteFor(block.name) ?? block.imageUrl;
}
