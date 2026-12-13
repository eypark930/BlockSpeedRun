"use client";

import { type ReactNode, useEffect, useRef } from "react";
import MinecraftBiomeBanner from "@/lib/biome-panorama";

const W = MinecraftBiomeBanner.WIDTH;
const H = MinecraftBiomeBanner.HEIGHT;
/** Scene pixels it takes the ground to dissolve into the page. */
const FADE_ROWS = 12;
/** The page background (--bg), which the ground fades into. */
const PAGE_BG: [number, number, number] = [19, 22, 27];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/**
 * Continues the scene's bottom row downward, stepping each column toward the page
 * colour through an ordered dither, so the world dissolves into the page in its own
 * pixels instead of ending at a hard edge.
 */
function paintGround(scene: HTMLCanvasElement, ground: HTMLCanvasElement) {
  const src = scene.getContext("2d")?.getImageData(0, H - 1, W, 1).data;
  const ctx = ground.getContext("2d");
  if (!src || !ctx) return;
  const out = ctx.createImageData(W, FADE_ROWS);
  const LEVELS = 4;
  for (let y = 0; y < FADE_ROWS; y++) {
    const t = Math.pow((y + 1) / FADE_ROWS, 0.8);
    for (let x = 0; x < W; x++) {
      const threshold = BAYER[(y & 3) * 4 + (x & 3)] / 16;
      const level = Math.min(LEVELS, Math.floor(t * LEVELS + threshold)) / LEVELS;
      const i = x * 4;
      const o = (y * W + x) * 4;
      for (let c = 0; c < 3; c++) out.data[o + c] = Math.round(src[i + c] + (PAGE_BG[c] - src[i + c]) * level);
      out.data[o + 3] = 255;
    }
  }
  ctx.putImageData(out, 0, 0);
}

/**
 * The home-page hero: five biomes in one pixel-art panorama, from a snowy taiga at
 * dawn to twilight ruins at dusk, running edge to edge under the header. Its ground
 * dissolves into the page, and the children (the page title) sit in that dissolve.
 * It animates only while on screen and stays still for reduced-motion users.
 * An overlay (a site notice) floats over the top of the scene.
 */
export function BiomePanorama({ children, overlay }: { children: ReactNode; overlay?: ReactNode }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const groundRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    // The scene draws its first frame on creation, so a paused banner is still a picture.
    const banner = new MinecraftBiomeBanner(canvas, { paused: true, ignoreReducedMotion: true });
    // The bottom row is solid ground that never moves, so the fade is painted once.
    if (groundRef.current) paintGround(canvas, groundRef.current);

    let onScreen = false;
    const sync = () => {
      const animate = onScreen && !reducedMotion.matches && !document.hidden;
      if (animate === !banner.paused) return;
      banner.setPaused(!animate);
    };
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      sync();
    });
    observer.observe(canvas);
    reducedMotion.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    sync();

    return () => {
      observer.disconnect();
      reducedMotion.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      banner.destroy();
    };
  }, []);

  return (
    <section className="hero">
      <div className="hero-scene">
        {overlay}
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          role="img"
          aria-label="Pixel art of five Minecraft biomes from dawn to dusk: a snowy taiga cabin, oak plains with a stream, a cherry grove above a mineshaft where a player mines diamonds, a desert pyramid where a player throws an Eye of Ender, and twilight ruins with a nether portal."
        />
      </div>
      <div className="hero-ground">
        <canvas ref={groundRef} className="hero-fade" width={W} height={FADE_ROWS} aria-hidden />
        <div className="hero-title">{children}</div>
      </div>
    </section>
  );
}
