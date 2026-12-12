/** "Bottle o' Enchanting" and "bottle o enchanting" both become "bottle o enchanting". */
export function normalizeItemName(name: string) {
  return name
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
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
  "glistening melon slice": "glistering melon slice",
  "firework": "firework rocket",
  "fireworks": "firework rocket",
  "bamboo boat": "bamboo raft",
  "bamboo boat with chest": "bamboo raft with chest",
  // The icon package names the wheat item after its crop.
  "wheat": "wheat crops",
};

/**
 * The normalized names an item may go by, best match first: its own name, a known alias,
 * "block of x" for "x block" ("Diamond Block" is called "Block of Diamond" in game), and the full
 * name of a trim template ("Wild Armor Trim" is "Wild Armor Trim Smithing Template"), "golden x"
 * for "gold x" ("Gold Sword"; "Gold Ingot" still matches itself first), and the catalog's
 * "x disc" for "music disc x".
 */
export function itemNameKeys(name: string): string[] {
  const key = normalizeItemName(name);
  const keys = [key];
  if (ALIASES[key]) keys.push(ALIASES[key]);
  if (key.endsWith(" block")) keys.push(`block of ${key.slice(0, -" block".length)}`);
  if (key.endsWith(" armor trim")) keys.push(`${key} smithing template`);
  if (key.startsWith("gold ")) keys.push(`golden ${key.slice("gold ".length)}`);
  if (key.startsWith("music disc ")) keys.push(`${key.slice("music disc ".length)} disc`);
  return keys;
}
