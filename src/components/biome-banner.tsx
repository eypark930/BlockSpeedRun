"use client";

import { useEffect, useRef } from "react";
import { BiomeScene, SCENE_H, SCENE_W } from "@/lib/biome-scene";

const FRAME_MS = 1000 / 15; // a low frame rate keeps the motion calm and pixel-like

/** The home-page banner: a pixel-art scene drawn in code, alive but quiet. */
export function BiomeBanner() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const scene = new BiomeScene();
    const image = ctx.createImageData(SCENE_W, SCENE_H);
    const paint = () => {
      image.data.set(scene.render());
      ctx.putImageData(image, 0, 0);
    };

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    let last = 0;
    let onScreen = true;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (last && now - last < FRAME_MS) return;
      scene.step(last ? Math.min((now - last) / 1000, 0.1) : FRAME_MS / 1000);
      last = now;
      paint();
    };
    const start = () => {
      if (raf || !onScreen || reducedMotion.matches) return;
      last = 0;
      raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const onMotionChange = () => (reducedMotion.matches ? stop() : start());

    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      if (onScreen) start();
      else stop();
    });

    paint();
    observer.observe(canvas);
    reducedMotion.addEventListener("change", onMotionChange);
    start();

    return () => {
      stop();
      observer.disconnect();
      reducedMotion.removeEventListener("change", onMotionChange);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="biome-banner"
      width={SCENE_W}
      height={SCENE_H}
      role="img"
      aria-label="Pixel art of three players in three worlds: a cherry blossom grove at sunset, a lava cavern, and floating islands in a starry void."
    />
  );
}
