/** "Bottle o' Enchanting" and "bottle o enchanting" both become "bottle o enchanting". */
export function normalizeItemName(name: string) {
  return name
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
