/**
 * Copies Minecraft item icons from the `minecraft-textures` package into public/sprites and
 * writes public/sprites/index.json, which maps each item's in-game name to its icon file.
 * Runs automatically before `npm run dev` and `npm run build`; the output is gitignored
 * because the artwork belongs to Mojang.
 *   npm run sprites
 */
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { normalizeItemName } from "../src/lib/item-name";

const require = createRequire(import.meta.url);
const pkgDir = path.dirname(require.resolve("minecraft-textures/package.json"));
const outDir = path.join(process.cwd(), "public", "sprites");

type Manifest = { version: string; items: Record<string, { readable: string; texture: string }> };

async function main() {
  const index = JSON.parse(await readFile(path.join(pkgDir, "dist/textures/manifest/index.json"), "utf8")) as {
    latestVersion?: string;
  };
  const version = index.latestVersion;
  if (!version) throw new Error("minecraft-textures: could not find the latest version.");
  const manifest = JSON.parse(
    await readFile(path.join(pkgDir, `dist/textures/manifest/${version}.id.json`), "utf8"),
  ) as Manifest;

  await mkdir(outDir, { recursive: true });
  const byName: Record<string, string> = {};
  for (const [id, item] of Object.entries(manifest.items)) {
    const file = `${id.replace(/^minecraft:/, "")}.png`;
    await copyFile(path.join(pkgDir, "dist/textures/assets", item.texture), path.join(outDir, file));
    byName[normalizeItemName(item.readable)] = file;
  }
  await writeFile(path.join(outDir, "index.json"), JSON.stringify({ version, items: byName }));
  // Also bundled into the app (src/lib/sprites.ts), so icon lookups need no filesystem at runtime
  // (Cloudflare Workers has none). Committed; it only changes when minecraft-textures is upgraded.
  const sorted = Object.fromEntries(Object.entries(byName).sort(([a], [b]) => a.localeCompare(b)));
  await writeFile(path.join("src", "lib", "sprite-index.json"), JSON.stringify({ version, items: sorted }, null, 0) + "\n");
  console.log(`Sprites: ${Object.keys(byName).length} item icons for Minecraft ${version}.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
