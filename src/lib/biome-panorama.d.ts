/** Types for the pixel-art biome panorama in biome-panorama.js. */
export interface BiomePanoramaOptions {
  /** "still" freezes the scene; reduced-motion users get "still" unless ignoreReducedMotion is set. */
  motion?: "subtle" | "breezy" | "still";
  /** Start without animating; the first frame is still drawn. */
  paused?: boolean;
  /** Shift the scene slightly toward the pointer. Default true. */
  interactive?: boolean;
  ignoreReducedMotion?: boolean;
}

export default class MinecraftBiomeBanner {
  static readonly WIDTH: number;
  static readonly HEIGHT: number;
  static readonly BIOMES: string[];
  constructor(canvas: HTMLCanvasElement, options?: BiomePanoramaOptions);
  readonly paused: boolean;
  setMotion(mode: NonNullable<BiomePanoramaOptions["motion"]>): void;
  setPaused(paused: boolean): void;
  start(): void;
  destroy(): void;
}
