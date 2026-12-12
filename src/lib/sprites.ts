import "server-only";
// Written by `npm run sprites`, which runs before dev, build and typecheck. Imported rather than
// read from disk so it is bundled into the server: on Cloudflare the public folder isn't on disk.
import spriteIndex from "../../public/sprites/index.json";
import { itemNameKeys } from "./item-name";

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
  // /media/ holds images uploaded to the database while this feature was in development.
  if (block.imageUrl?.startsWith("/uploads/") || block.imageUrl?.startsWith("/media/")) return block.imageUrl;
  return spriteFor(block.name) ?? block.imageUrl;
}
