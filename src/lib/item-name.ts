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
};

/**
 * The normalized names an item may go by, best match first: its own name, a known alias, and
 * "block of x" for "x block" ("Diamond Block" is called "Block of Diamond" in game).
 */
export function itemNameKeys(name: string): string[] {
  const key = normalizeItemName(name);
  const keys = [key];
  if (ALIASES[key]) keys.push(ALIASES[key]);
  if (key.endsWith(" block")) keys.push(`block of ${key.slice(0, -" block".length)}`);
  return keys;
}
