import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Fetcher } from "@cloudflare/workers-types";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { ImageResponse } from "next/og";
import { blockArt, spriteFor } from "@/lib/sprites";
import { uploadsBucket } from "@/lib/storage";

/** The picture shown when a link is shared (Discord, X, iMessage and so on). */

export const SHARE_IMAGE_SIZE = { width: 1200, height: 630 };

// The image renderer can't draw WebP.
const DRAWABLE: Record<string, string> = { ".png": "image/png", ".jpg": "image/jpeg", ".gif": "image/gif" };
const MAX_REMOTE_BYTES = 2 * 1024 * 1024;

function assets(): Fetcher | undefined {
  try {
    return (getCloudflareContext().env as { ASSETS?: Fetcher }).ASSETS;
  } catch {
    // Not running in a Cloudflare Worker.
    return undefined;
  }
}

/** The bytes of an item's image as a data URL, or null if it can't be read or drawn. */
async function dataUrl(src: string): Promise<string | null> {
  try {
    if (/^https?:/.test(src)) {
      const res = await fetch(src, { signal: AbortSignal.timeout(3000) });
      const type = res.headers.get("content-type")?.split(";")[0] ?? "";
      if (!res.ok || !Object.values(DRAWABLE).includes(type)) return null;
      const bytes = await res.arrayBuffer();
      return bytes.byteLength > MAX_REMOTE_BYTES ? null : `data:${type};base64,${Buffer.from(bytes).toString("base64")}`;
    }

    const type = DRAWABLE[path.extname(src).toLowerCase()];
    if (!type || src.includes("..")) return null;
    let bytes: ArrayBuffer | Buffer;
    if (src.startsWith("/uploads/") && uploadsBucket()) {
      const object = await uploadsBucket()!.get(src.slice("/uploads/".length));
      if (!object) return null;
      bytes = await object.arrayBuffer();
    } else if (assets()) {
      // Only the host's path matters to the static assets binding.
      const res = await assets()!.fetch(`https://assets.local${src}`);
      if (!res.ok) return null;
      bytes = await res.arrayBuffer();
    } else {
      bytes = await readFile(path.join(process.cwd(), "public", src));
    }
    return `data:${type};base64,${Buffer.from(bytes as ArrayBuffer).toString("base64")}`;
  } catch {
    // A missing picture shouldn't cost the whole share image.
    return null;
  }
}

/** An item's picture: the one the site shows, or the game icon if that one can't be drawn. */
async function itemArt(item: { name: string; imageUrl: string | null }) {
  const shown = blockArt(item);
  const art = shown ? await dataUrl(shown) : null;
  if (art) return art;
  const sprite = spriteFor(item.name);
  return sprite && sprite !== shown ? dataUrl(sprite) : null;
}

export async function shareImage({
  item,
  label,
  title,
  time,
  player,
  footer,
}: {
  item: { name: string; imageUrl: string | null };
  /** Small heading above the title, e.g. "World record · Random seed". */
  label: string;
  title: string;
  time?: string;
  player?: string;
  footer: string;
}) {
  const art = await itemArt(item);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 64,
          background: "#13161b",
          color: "#e9ebef",
          borderTop: "16px solid #6abf4b",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 32, color: "#a1a9b7" }}>
          <span style={{ color: "#6abf4b" }}>BlockSpeedRun</span>
          <span>Minecraft item speedruns</span>
        </div>

        <div style={{ display: "flex", alignItems: "center" }}>
          {art && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 320,
                height: 320,
                marginRight: 56,
                flexShrink: 0,
                background: "#232832",
                border: "4px solid #434c5c",
                borderRadius: 24,
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- drawn into the picture, not a web page */}
              <img src={art} alt="" width={256} height={256} style={{ imageRendering: "pixelated" }} />
            </div>
          )}
          <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
            <span style={{ fontSize: 34, color: "#f0c050" }}>{label}</span>
            <span style={{ fontSize: title.length > 16 ? 56 : 76, lineHeight: 1.15 }}>{title}</span>
            {time && <span style={{ fontSize: 128, lineHeight: 1.15, color: "#f0c050" }}>{time}</span>}
            {player && <span style={{ fontSize: 40, color: "#a1a9b7" }}>{`by ${player}`}</span>}
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 34 }}>
          <span>{footer}</span>
          <span style={{ color: "#6abf4b" }}>blockspeedrun.com</span>
        </div>
      </div>
    ),
    {
      ...SHARE_IMAGE_SIZE,
      // Records change, so don't let caches keep the picture for the default full year.
      headers: { "cache-control": "public, max-age=300" },
    },
  );
}
