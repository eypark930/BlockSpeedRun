/**
 * The home-page banner, drawn pixel by pixel in code: a cherry grove at dusk that
 * smoulders into a lava cavern, which crumbles into a starry void. One traveller
 * stands in each territory. Everything that doesn't move is generated once into a
 * background buffer; each frame copies it and draws the few living details on top.
 */

export const SCENE_W = 320;
export const SCENE_H = 80;
const W = SCENE_W;
const H = SCENE_H;

type RGB = readonly [number, number, number];

/* ---------- Small math and colour helpers ---------- */

const hex = (h: string): RGB => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mix = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const smoothstep = (e0: number, e1: number, x: number) => {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Ordered-dither offset in roughly -0.5..0.5, the classic pixel-art way to fake gradients. */
const bayer = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.47;
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const hash2 = (x: number, y: number) => hash(x * 157.31 + y * 113.97);
const noise = (x: number, seed: number) => {
  const i = Math.floor(x);
  const f = x - i;
  return lerp(hash(i + seed * 71.7), hash(i + 1 + seed * 71.7), f * f * (3 - 2 * f));
};
const fbm = (x: number, seed: number) =>
  noise(x, seed) * 0.6 + noise(x * 2.03, seed + 1) * 0.28 + noise(x * 4.1, seed + 2) * 0.12;
const pick = <T,>(list: readonly T[], r: number) => list[Math.min(list.length - 1, Math.floor(r * list.length))];

/* ---------- Territories ---------- */

/** How much each territory owns column x. The blends are what make the borders smooth. */
const wCherry = (x: number) => 1 - smoothstep(100, 170, x);
const wVoid = (x: number) => smoothstep(205, 262, x);
const wLava = (x: number) => 1 - wCherry(x) - wVoid(x);

/* ---------- Palette ---------- */

const C = {
  grassTop: hex("#86a05a"),
  grass: hex("#4f6b3c"),
  dirt: hex("#4a312d"),
  dirtDark: hex("#3a2624"),
  stone: hex("#5c4a4a"),
  charTop: hex("#5a3a30"),
  char: hex("#3a2422"),
  trunk: hex("#3b2430"),
  trunkLit: hex("#6a4250"),
  ember: hex("#ff8a3a"),
  lavaLight: hex("#c2552c"),
  rock: hex("#3a1a1c"),
  rockTop: hex("#6a2e26"),
  voidStone: hex("#5b5085"),
  voidStoneTop: hex("#cfc4ee"),
  silhouette: hex("#160f18"),
};
const BLOSSOM = ["#ffd6e5", "#f7a8c6", "#e47fa6", "#bf5b86", "#8f3f68"].map(hex);
const VOID_BLOSSOM = ["#f3e2ff", "#d1a3ff", "#a874f0", "#7a4ccc", "#563296"].map(hex);
const PETALS = ["#ffc4da", "#f49abd", "#e9799f"].map(hex);
const LAVA = ["#fff3a6", "#ffcc45", "#ff9424", "#e9581b", "#b83a18"].map(hex);

type Stops = [number, RGB][];
const stops = (s: [number, string][]): Stops => s.map(([y, h]) => [y, hex(h)]);
const ramp = (s: Stops, y: number): RGB => {
  if (y <= s[0][0]) return s[0][1];
  for (let i = 1; i < s.length; i++) {
    const [y1, c1] = s[i];
    if (y <= y1) {
      const [y0, c0] = s[i - 1];
      return mix(c0, c1, (y - y0) / (y1 - y0));
    }
  }
  return s[s.length - 1][1];
};
const SKY_CHERRY = stops([[0, "#2f3160"], [26, "#7c5486"], [46, "#d48690"], [60, "#f4b394"], [80, "#ffd9a8"]]);
const SKY_LAVA = stops([[0, "#1d1016"], [26, "#361619"], [56, "#64211a"], [80, "#b0401a"]]);
const SKY_VOID = stops([[0, "#06050d"], [40, "#110c22"], [80, "#24173d"]]);

function skyColor(x: number, y: number): RGB {
  const c = wCherry(x);
  const v = wVoid(x);
  const l = 1 - c - v;
  const a = ramp(SKY_CHERRY, y);
  const b = ramp(SKY_LAVA, y);
  const d = ramp(SKY_VOID, y);
  return [a[0] * c + b[0] * l + d[0] * v, a[1] * c + b[1] * l + d[1] * v, a[2] * c + b[2] * l + d[2] * v];
}

/** Snaps a smooth colour to a coarse ladder with ordered dithering, so gradients read as pixel bands. */
function posterize(c: RGB, x: number, y: number, step = 9): RGB {
  const d = bayer(x, y);
  const q = (v: number) => clamp(Math.round(v / step + d) * step, 0, 255);
  return [q(c[0]), q(c[1]), q(c[2])];
}

/* ---------- Pixel buffer ---------- */

class Pixels {
  readonly data: Uint8ClampedArray;
  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.data = new Uint8ClampedArray(w * h * 4);
  }
  set(x: number, y: number, c: RGB, a = 1) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h || a <= 0) return;
    const d = this.data;
    const i = (y * this.w + x) * 4;
    if (a >= 1 || d[i + 3] === 0) {
      d[i] = c[0];
      d[i + 1] = c[1];
      d[i + 2] = c[2];
      d[i + 3] = Math.min(1, a) * 255;
      return;
    }
    d[i] += (c[0] - d[i]) * a;
    d[i + 1] += (c[1] - d[i + 1]) * a;
    d[i + 2] += (c[2] - d[i + 2]) * a;
    d[i + 3] = Math.max(d[i + 3], a * 255);
  }
  get(x: number, y: number): RGB {
    const i = (Math.round(y) * this.w + Math.round(x)) * 4;
    return [this.data[i], this.data[i + 1], this.data[i + 2]];
  }
  blit(src: Pixels, ox: number, oy: number) {
    for (let y = 0; y < src.h; y++)
      for (let x = 0; x < src.w; x++) {
        const i = (y * src.w + x) * 4;
        const a = src.data[i + 3];
        if (a) this.set(ox + x, oy + y, [src.data[i], src.data[i + 1], src.data[i + 2]], a / 255);
      }
  }
  /** A soft light drawn as stepped rings, the way hand-made pixel art fakes a glow. */
  glow(cx: number, cy: number, r: number, c: RGB, strength: number) {
    const R = Math.ceil(r);
    for (let y = -R; y <= R; y++)
      for (let x = -R; x <= R; x++) {
        const d = Math.hypot(x, y);
        if (d > r) continue;
        const px = Math.round(cx + x);
        const py = Math.round(cy + y);
        const band = clamp(Math.round((1 - d / r) * 3 + bayer(px, py) * 0.9) / 3);
        this.set(px, py, c, band * strength);
      }
  }
}

/* ---------- Static layout ---------- */

const CLIFF = 144; // last column of the cherry grove's ground
const SEA_TOP = 71; // lava surface
const SEA_END = 228; // last lava column before the rock lip crumbles into the void

function groundY(x: number) {
  return Math.round(
    66 +
      1.6 * Math.sin(x / 15) +
      1.2 * Math.sin(x / 6.1 + 1.3) -
      4.5 * Math.exp(-(((x - 74) / 11) ** 2)) +
      smoothstep(116, CLIFF, x) * 6,
  );
}

const TREES = [
  { x: 22, size: 13, sparse: 0, scorch: 0 },
  { x: 52, size: 5, sparse: 0, scorch: 0 },
  { x: 102, size: 8.5, sparse: 0, scorch: 0 },
  { x: 128, size: 6, sparse: 0.4, scorch: 0.45 },
];

const FAR_PILLARS = [
  { x: 112, w: 3 },
  { x: 124, w: 4 },
  { x: 136, w: 5 },
  { x: 150, w: 6 },
  { x: 171, w: 5 },
  { x: 196, w: 5 },
  { x: 216, w: 6 },
  { x: 229, w: 4 },
  { x: 242, w: 3 },
];
const MID_PILLARS = [
  { x: 159, w: 8 },
  { x: 204, w: 6 },
];
const FALLS = [
  { x: 167, w: 2, top: 20 },
  { x: 202, w: 2, top: 6 },
];
const LEDGE = { x0: 174, x1: 199, top: 54 };
const ISLAND = { x: 256, y: 46, w: 52, h: 34, surface: 11 };
const FRAGMENTS = [
  { x: 226, y: 58, w: 3 },
  { x: 233, y: 49, w: 4 },
  { x: 241, y: 61, w: 3 },
  { x: 247, y: 44, w: 2 },
  { x: 243, y: 70, w: 5 },
  { x: 236, y: 66, w: 2 },
];

/* ---------- Travellers ---------- */

// k = body (gets rim light on the lit side), a = accent cloth, t = torch handle.
const SCARF_A = [".kkk.", ".kkk.", ".kkk.", "aaaa.", "akkk.", ".kkk.", ".kkk.", ".k.k.", ".k.k.", ".k.k."];
const SCARF_B = [".kkk.", ".kkk.", "akkk.", "aaaa.", ".kkk.", ".kkk.", ".kkk.", ".k.k.", ".k.k.", ".k.k."];
const TORCH = [".kkk..", ".kkk.t", ".kkk.t", ".kkkkt", ".kkk..", ".kkk..", ".kkk..", ".k.k..", ".k.k..", ".k.k.."];
const CAPE_A = [".kkk.", ".kkk.", ".kkk.", "akkk.", "akkk.", "akkk.", "akkk.", ".k.k.", ".k.k.", ".k.k."];
const CAPE_B = [".kkk.", ".kkk.", ".kkk.", "akkk.", "akkk.", "akkk.", ".kkk.", "ak.k.", ".k.k.", ".k.k."];

type SpriteOpts = { flip: boolean; rimSide: -1 | 1; rim: RGB; accent?: RGB; rimTop?: boolean; rimBoth?: boolean };

function drawSprite(px: Pixels, rows: string[], x0: number, feetY: number, o: SpriteOpts) {
  const w = rows[0].length;
  const top = feetY - rows.length + 1;
  const at = (r: number, c: number) => (r < 0 || c < 0 || c >= w || r >= rows.length ? "." : rows[r][o.flip ? w - 1 - c : c]);
  for (let r = 0; r < rows.length; r++)
    for (let c = 0; c < w; c++) {
      const ch = at(r, c);
      if (ch === ".") continue;
      let color = C.silhouette;
      if (ch === "a" && o.accent) color = o.accent;
      else if (ch === "t") color = hex("#6b4a2a");
      else if (
        at(r, c + o.rimSide) === "." ||
        (o.rimBoth && at(r, c - o.rimSide) === ".") ||
        (o.rimTop && at(r - 1, c) === ".")
      )
        color = o.rim;
      px.set(x0 + c, top + r, color);
    }
}

/* ---------- Particles ---------- */

type Particle = { x: number; y: number; vx: number; vy: number; age: number; life: number; seed: number; tint: RGB };

export class BiomeScene {
  private readonly bg = new Pixels(W, H);
  private readonly frame = new Pixels(W, H);
  private readonly island = new Pixels(ISLAND.w, ISLAND.h);
  private readonly solid = new Uint8Array(W * H);
  private readonly canopy: [number, number][] = [];
  private readonly saplingCanopy: [number, number][] = [];
  private readonly stars: { x: number; y: number; phase: number; speed: number; big: boolean }[] = [];
  private readonly petals: Particle[] = [];
  private readonly embers: Particle[] = [];
  private readonly motes: Particle[] = [];
  private t = 0;

  constructor() {
    this.paintSky();
    this.paintFar();
    this.paintMid();
    this.paintGround();
    for (const tree of TREES) this.paintCherryTree(tree.x, tree.size, tree.sparse, tree.scorch);
    this.paintLavaRock();
    this.paintIsland();
    for (const f of FALLS) this.bg.glow(f.x + f.w / 2, (f.top + H) / 2, 5, LAVA[2], 0.18);

    for (let i = 0; i < 36; i++) this.petals.push(this.spawnPetal());
    for (let i = 0; i < 18; i++) this.embers.push(this.spawnEmber());
    for (let i = 0; i < 14; i++) this.motes.push(this.spawnMote());
    // Let the particles drift for a while so the first frame doesn't start empty.
    for (let i = 0; i < 160; i++) this.step(1 / 15);
  }

  /* ----- Background generation ----- */

  private paintSky() {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) this.bg.set(x, y, posterize(skyColor(x, y), x, y));

    // Setting sun over the grove.
    this.bg.glow(60, 44, 17, hex("#ffc89a"), 0.22);
    for (let y = -9; y <= 9; y++)
      for (let x = -9; x <= 9; x++) {
        const d = Math.hypot(x, y);
        if (d > 9) continue;
        const c = d > 7.6 + bayer(x, y) ? hex("#ffd2a6") : hex("#ffeccb");
        this.bg.set(60 + x, 44 + y, c);
      }

    // Stars and an eclipse in the void.
    for (let y = 0; y < H; y++)
      for (let x = 180; x < W; x++) {
        const v = wVoid(x);
        if (hash2(x, y) > 0.982 && hash2(y, x) < v) {
          const b = hash2(x + 3, y);
          this.bg.set(x, y, mix(skyColor(x, y), hex("#e4dcff"), 0.35 + b * 0.5));
          if (v > 0.6) this.stars.push({ x, y, phase: b * 6.28, speed: 0.8 + b * 2.2, big: b > 0.85 });
        }
      }
    const [ex, ey] = [296, 16];
    this.bg.glow(ex, ey, 11, hex("#9b7be0"), 0.3);
    for (let y = -7; y <= 7; y++)
      for (let x = -7; x <= 7; x++) {
        const d = Math.hypot(x, y);
        if (d <= 5.4) this.bg.set(ex + x, ey + y, hex("#05040a"));
        else if (d <= 6.4) this.bg.set(ex + x, ey + y, x + y < 0 ? hex("#efe4ff") : hex("#a98ae8"));
      }
  }

  private paintFar() {
    // Distant mountains behind the grove.
    for (let x = 0; x < W; x++) {
      const wc = wCherry(x);
      if (wc < 0.02) continue;
      const top = Math.round(39 + 10 * fbm(x / 19, 3) + (1 - wc) * 28);
      for (let y = top; y < H; y++) {
        const base = mix(hex("#5d4677"), skyColor(x, y), 0.35);
        this.bg.set(x, y, y === top ? mix(base, hex("#c08aa0"), 0.6) : base);
      }
    }

    // Rock spires that rise out of the dusk, become cavern pillars, then break apart in the void.
    for (const p of FAR_PILLARS) {
      const mid = p.x + p.w / 2;
      const minY = wCherry(mid) > 0.05 ? Math.round(lerp(H, 0, clamp(wLava(mid) * 1.6))) : 0;
      const maxY = wVoid(mid) > 0.05 ? Math.round(lerp(H, 12, clamp(wVoid(mid) * 1.8))) : H;
      for (let x = p.x; x < p.x + p.w; x++) {
        const edge = x === p.x || x === p.x + p.w - 1;
        const jagTop = minY + (edge ? 2 : 0) + Math.floor(hash(x) * 2);
        const jagBottom = maxY - Math.floor(hash(x + 9) * 5);
        for (let y = jagTop; y < jagBottom; y++) {
          let c = mix(skyColor(x, y), hex("#1a0b0e"), 0.62);
          if (edge) c = mix(c, hex("#7a2c1c"), smoothstep(30, 80, y) * 0.7);
          if (hash2(x, y) > 0.94) c = mix(c, hex("#0d0507"), 0.5);
          this.bg.set(x, y, c);
        }
      }
    }

    // Faraway islands drifting in the void.
    for (const isl of [
      { cx: 247, y: 28, w: 7 },
      { cx: 309, y: 40, w: 8 },
      { cx: 268, y: 21, w: 4 },
    ]) {
      for (let r = 0, w = isl.w; w > 0; r++, w -= 2)
        for (let x = 0; x < w; x++) {
          const px = Math.round(isl.cx - w / 2 + x);
          const c = r === 0 ? hex("#4b3f73") : hex("#2a2145");
          this.bg.set(px, isl.y + r, mix(c, skyColor(px, isl.y + r), 0.35));
        }
    }
  }

  private paintMid() {
    // Rolling hills dotted with small cherry trees.
    const tops: number[] = [];
    for (let x = 0; x < W; x++) {
      const wc = wCherry(x);
      tops[x] = Math.round(54 + 4 * fbm(x / 13, 7) + (1 - wc) * 30);
      if (wc < 0.02) continue;
      for (let y = tops[x]; y < H; y++) {
        const base = mix(hex("#4c3f5c"), skyColor(x, y), 0.15);
        this.bg.set(x, y, y === tops[x] ? hex("#8a5f80") : base);
      }
    }
    for (const tx of [6, 18, 35, 46, 66, 84, 95, 113]) {
      const x = tx + Math.round(hash(tx) * 3);
      const top = tops[x];
      const fade = wCherry(x);
      this.bg.set(x, top - 1, mix(hex("#3b2430"), skyColor(x, top), 0.3));
      for (let y = -2; y <= 2; y++)
        for (let dx = -2; dx <= 2; dx++) {
          if (Math.hypot(dx, y) > 2.3) continue;
          const c = dx + y < -1 ? hex("#d68aa8") : dx + y > 1 ? hex("#8a4d6e") : hex("#b56a8e");
          this.bg.set(x + dx, top - 4 + y, mix(c, skyColor(x, top - 4), 0.25 + (1 - fade) * 0.6));
        }
    }

    // Cavern pillars standing in the lava, lit from below.
    for (const p of MID_PILLARS)
      for (let x = p.x; x < p.x + p.w; x++)
        for (let y = 0; y < H; y++) {
          const lit = smoothstep(36, 80, y) + bayer(x, y) * 0.3;
          let c = mix(C.rock, hex("#9a3f26"), clamp(lit) * 0.55);
          if (x === p.x + p.w - 1 || x === p.x) c = mix(c, C.lavaLight, 0.25 + clamp(lit) * 0.4);
          if (hash2(Math.floor(x / 3), y) > 0.9 && x % 3 !== 0) c = mix(c, hex("#1c0b0c"), 0.5);
          this.bg.set(x, y, c);
          this.solid[y * W + x] = 1;
        }
  }

  private paintGround() {
    for (let x = 0; x <= CLIFF; x++) {
      const gy = groundY(x);
      const char = smoothstep(100, CLIFF, x);
      for (let y = gy; y < H; y++) {
        const d = y - gy;
        let c: RGB;
        if (d === 0) c = mix(C.grassTop, C.charTop, char);
        else if (d === 1 || (d === 2 && bayer(x, y) > 0)) c = mix(C.grass, C.char, char);
        else {
          const h = hash2(x, y);
          c = h > 0.82 ? C.dirtDark : h < 0.05 ? C.stone : C.dirt;
        }
        c = mix(c, C.lavaLight, smoothstep(66, 80, y) * char * 0.5);
        if (x >= CLIFF - 1) c = mix(c, C.lavaLight, x === CLIFF ? 0.6 : 0.3);
        this.bg.set(x, y, c);
        this.solid[y * W + x] = 1;
      }

      // Fallen petals carpet the grass, thickest under the trees, turning to embers near the heat.
      const density = 0.12 + TREES.reduce((s, t) => s + Math.exp(-(((x - t.x) / (t.size * 1.7)) ** 2)) * 0.7, 0);
      const petal = mix(pick(PETALS, hash2(x, 11)), C.ember, char * 0.9);
      if (hash2(x, 3) < density) this.bg.set(x, gy, petal);
      if (hash2(x, 5) < density * 0.4) this.bg.set(x, gy - 1, petal);
      else if (hash2(x, 7) > 0.82 && char < 0.6) this.bg.set(x, gy - 1, mix(C.grassTop, hex("#3d5530"), 0.4));
    }
  }

  private paintCherryTree(cx: number, size: number, sparse: number, scorch: number) {
    const base = groundY(cx);
    const trunkH = Math.round(size * 1.35);
    const top = base - trunkH;
    const trunkX = (y: number) => cx + Math.round(Math.sin(((base - y) / trunkH) * 2.2) * size * 0.15);
    const tw = size >= 9 ? 3 : 2;
    for (let y = base; y >= top; y--) {
      const flare = y >= base - 1 ? 1 : 0;
      for (let i = -flare; i < tw + flare; i++) this.bg.set(trunkX(y) + i - (tw >> 1), y, i <= 0 ? C.trunkLit : C.trunk);
    }

    const tx = trunkX(top);
    const tips = [
      [-0.95, -0.35],
      [0.85, -0.5],
      [0.05, -0.95],
      [-0.4, -0.75],
      [0.5, -0.85],
    ].map(([dx, dy]) => [tx + dx * size, top + dy * size] as const);
    const branch: [number, number][] = [];
    for (const [bx, by] of tips.slice(0, 3)) {
      const n = Math.ceil(Math.hypot(bx - tx, by - top));
      for (let i = 0; i <= n; i++) {
        const p: [number, number] = [Math.round(lerp(tx, bx, i / n)), Math.round(lerp(top, by, i / n))];
        branch.push(p);
        this.bg.set(p[0], p[1], C.trunk);
      }
    }

    const clusters = tips.map(([x, y], i) => ({ x, y, r: size * (i < 3 ? 0.62 : 0.52) }));
    const centerY = top - size * 0.6;
    const R = Math.ceil(size * 1.8);
    const inside = new Set<number>();
    const palette = cx > 250 ? VOID_BLOSSOM : BLOSSOM;
    for (let y = Math.floor(top - R); y <= top + size * 0.4; y++)
      for (let x = tx - R; x <= tx + R; x++) {
        let best = -1;
        let nx = 0;
        let ny = 0;
        for (const c of clusters) {
          const d = Math.hypot(x - c.x, y - c.y) / c.r + (hash2(x, y) - 0.5) * 0.28;
          if (1 - d > best) {
            best = 1 - d;
            nx = (x - c.x) / c.r;
            ny = (y - c.y) / c.r;
          }
        }
        if (best <= 0) continue;
        if (sparse && hash2(Math.floor(x / 2), Math.floor(y / 2) + 40) < sparse) continue;
        const s = -0.6 * nx - 0.8 * ny - ((y - centerY) / size) * 0.3 + (hash2(x, y) - 0.5) * 0.5 + bayer(x, y) * 0.4;
        const idx = s > 0.75 ? 0 : s > 0.2 ? 1 : s > -0.35 ? 2 : s > -0.85 ? 3 : 4;
        let c = palette[idx];
        if (scorch) c = mix(c, hash2(x + 1, y) > 0.85 ? C.ember : hex("#a0503a"), scorch * (0.4 + hash2(y, x) * 0.4));
        this.bg.set(x, y, c);
        inside.add(y * W + x);
        if (W > x && x >= 0) this.canopy.push([x, y]);
      }

    // Branches peeking through, and blossoms hanging below the canopy edge.
    for (const [x, y] of branch) if (inside.has(y * W + x) && hash2(x, y + 5) > 0.72) this.bg.set(x, y, C.trunk);
    for (const key of inside) {
      const x = key % W;
      const y = Math.floor(key / W);
      if (!inside.has(key + W) && hash2(x, y + 2) > 0.78) {
        this.bg.set(x, y + 1, palette[2]);
        if (hash2(x, y + 4) > 0.6) this.bg.set(x, y + 2, palette[3]);
      }
    }
  }

  private paintLavaRock() {
    // The ledge the torch-bearer stands on.
    for (let y = LEDGE.top; y < H; y++) {
      const d = y - LEDGE.top;
      let x0 = Math.round(LEDGE.x0 + d * 0.9 + hash(y) * 1.5);
      let x1 = Math.round(LEDGE.x1 - d * 0.6 - hash(y + 4) * 1.5);
      if (d > 8) {
        const flare = Math.max(0, y - 66);
        x0 = Math.round(183 - flare * 0.8 + hash(y * 2) * 1.2);
        x1 = Math.round(190 + flare * 0.5 - hash(y * 3) * 1.2);
      }
      for (let x = x0; x <= x1; x++) {
        const lit = smoothstep(56, 80, y);
        let c = d === 0 ? C.rockTop : mix(C.rock, hex("#9a3f26"), lit * 0.6);
        if (x === x0 || x === x1) c = mix(c, C.lavaLight, 0.35 + lit * 0.3);
        if (d > 0 && d <= 8 && (y + 1 - LEDGE.top) * 0.9 + LEDGE.x0 > x + 1) c = mix(c, C.lavaLight, 0.5);
        if (hash2(x, y) > 0.9) c = mix(c, hex("#1c0b0c"), 0.4);
        this.bg.set(x, y, c);
        this.solid[y * W + x] = 1;
      }
    }

    // The rock lip at the edge of the lava sea, cooling from cavern rock into void stone.
    for (let y = SEA_TOP - 2; y < H; y++) {
      const x1 = Math.round(241 - (y - SEA_TOP) * 0.7 - hash(y) * 2);
      for (let x = SEA_END + 1; x <= x1; x++) {
        const v = wVoid(x);
        let c = mix(C.rock, C.voidStone, v);
        if (y === SEA_TOP - 2 || x === SEA_END + 1) c = mix(c, C.lavaLight, 0.6 * (1 - v));
        if (x === x1) c = mix(c, hex("#8d82b5"), 0.5);
        this.bg.set(x, y, c);
        this.solid[y * W + x] = 1;
      }
    }
  }

  private paintIsland() {
    const isl = this.island;
    const { w, surface } = ISLAND;
    for (let cx = 0; cx < w; cx++) {
      const u = (cx - (w - 1) / 2) / ((w - 1) / 2);
      const top = surface + (Math.abs(u) > 0.86 ? 1 : 0);
      const depth = Math.round(3 + 17 * Math.pow(1 - u * u, 1.6) * (0.75 + 0.5 * noise(cx / 3, 11)));
      for (let d = 0; d <= depth; d++) {
        let c =
          d === 0 ? C.voidStoneTop : d === 1 ? hex("#a196cc") : mix(C.voidStone, hex("#2c2448"), clamp(d / depth));
        if (d > 1 && hash2(cx, d + 30) > 0.88) c = mix(c, hex("#241c3c"), 0.5);
        if (d === depth) c = hex("#251d3d");
        if (cx < 6) c = mix(c, hex("#e07a50"), 0.25 * (1 - cx / 6));
        isl.set(cx, top + d, c);
      }
    }

    // Crystal spires.
    for (const s of [
      { cx: 38, h: 10 },
      { cx: 44, h: 6 },
      { cx: 41, h: 4 },
    ])
      for (let k = 0; k < s.h; k++) {
        const width = Math.max(1, Math.round(3 * (1 - k / s.h) + 0.4));
        for (let i = 0; i < width; i++) {
          const c = i === 0 ? hex("#efe4ff") : i === width - 1 && width > 1 ? hex("#6e4bd1") : hex("#b18cff");
          isl.set(s.cx - (width >> 1) + i, surface - 1 - k, c);
        }
      }

    // A small cherry sapling that blooms violet out here.
    const sx = 12;
    for (let k = 1; k <= 4; k++) isl.set(sx, surface - k, hex("#2a2140"));
    for (let y = -3; y <= 3; y++)
      for (let x = -4; x <= 4; x++) {
        const d = Math.hypot(x * 0.85, y) + (hash2(x + 60, y) - 0.5) * 0.5;
        if (d > 3.2) continue;
        const s = (-x - y) / 4 + bayer(x + 2, y + 2) * 0.5;
        const c = VOID_BLOSSOM[s > 0.6 ? 0 : s > 0 ? 1 : s > -0.6 ? 2 : 3];
        isl.set(sx + x, surface - 7 + y, c);
        this.saplingCanopy.push([sx + x, surface - 7 + y]);
      }
  }

  /* ----- Particles ----- */

  private spawnPetal(): Particle {
    const [x, y] = this.canopy.length ? pick(this.canopy, Math.random()) : [Math.random() * 120, 30];
    return {
      x,
      y,
      vx: 2.5 + Math.random() * 3.5,
      vy: 2.6 + Math.random() * 2.4,
      age: 0,
      life: 30,
      seed: Math.random(),
      tint: pick(PETALS, Math.random()),
    };
  }

  private spawnEmber(): Particle {
    return {
      x: CLIFF + 3 + Math.random() * (SEA_END - CLIFF - 6),
      y: SEA_TOP,
      vx: (Math.random() - 0.5) * 2,
      vy: -(4 + Math.random() * 6),
      age: 0,
      life: 2 + Math.random() * 3,
      seed: Math.random(),
      tint: LAVA[1],
    };
  }

  private spawnMote(): Particle {
    return {
      x: 236 + Math.random() * 82,
      y: 24 + Math.random() * 56,
      vx: (Math.random() - 0.5) * 0.8,
      vy: -(1 + Math.random() * 1.6),
      age: 0,
      life: 3 + Math.random() * 4,
      seed: Math.random(),
      tint: Math.random() > 0.6 ? hex("#efe4ff") : hex("#b48cff"),
    };
  }

  step(dt: number) {
    this.t += dt;
    const t = this.t;
    for (let i = 0; i < this.petals.length; i++) {
      const p = this.petals[i];
      p.age += dt;
      p.x += (p.vx + Math.sin(t * 2.2 + p.seed * 6.28) * 2.2) * dt;
      p.y += p.vy * dt;
      const landed = p.x <= CLIFF ? p.y >= groundY(p.x) : p.y >= SEA_TOP;
      if (landed || wLava(p.x) > 0.8 || p.x >= W) this.petals[i] = this.spawnPetal();
    }
    for (let i = 0; i < this.embers.length; i++) {
      const p = this.embers[i];
      p.age += dt;
      p.x += (p.vx + Math.sin(t * 3 + p.seed * 6.28) * 1.2) * dt;
      p.y += p.vy * dt;
      if (p.age >= p.life) this.embers[i] = this.spawnEmber();
    }
    for (let i = 0; i < this.motes.length; i++) {
      const p = this.motes[i];
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.age >= p.life) this.motes[i] = this.spawnMote();
    }
  }

  /* ----- Per-frame drawing ----- */

  render(): Uint8ClampedArray {
    const f = this.frame;
    const t = this.t;
    f.data.set(this.bg.data);

    // Two slow clouds over the grove.
    for (const cl of [
      { base: 10, y: 14, speed: 0.9, rows: ["...xxx.....", ".xxxxxxx.x.", "xxxxxxxxxxx"] },
      { base: 95, y: 25, speed: 0.6, rows: ["..xx...", "xxxxxx."] },
    ]) {
      const x0 = ((((cl.base + t * cl.speed) % 170) + 170) % 170) - 25;
      cl.rows.forEach((row, r) =>
        [...row].forEach((ch, c) => {
          if (ch !== "x") return;
          const x = Math.round(x0 + c);
          const col = r === 0 ? hex("#ffd9c9") : r === cl.rows.length - 1 ? hex("#c58597") : hex("#e9a5a8");
          f.set(x, cl.y + r, col, wCherry(x) * 0.85);
        }),
      );
    }

    // Twinkling stars.
    for (const s of this.stars) {
      const k = 0.5 + 0.5 * Math.sin(t * s.speed + s.phase);
      if (k < 0.7) continue;
      f.set(s.x, s.y, hex("#f6f2ff"), (k - 0.7) / 0.3);
      if (s.big && k > 0.92) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) f.set(s.x + dx, s.y + dy, hex("#b9a6f0"), 0.55);
    }

    // Lavafalls pouring off the pillars.
    for (const fall of FALLS) {
      for (let y = fall.top; y < H; y++)
        for (let i = 0; i < fall.w; i++) {
          const x = fall.x + i;
          if (this.solid[y * W + x]) continue;
          const k = (((Math.floor(y * 0.35 - t * 5 + i * 0.9 + hash(x) * 3) % 4) + 4) % 4);
          let c = [LAVA[0], LAVA[1], LAVA[2], LAVA[1]][k];
          if (i === fall.w - 1) c = mix(c, LAVA[3], 0.45);
          f.set(x, y, c);
        }
      f.set(fall.x - 1, fall.top, LAVA[2]);
      f.set(fall.x + fall.w, fall.top, LAVA[3]);
      if (Math.sin(t * 7 + fall.x) > 0) f.set(fall.x - 1, SEA_TOP - 1, LAVA[0]);
      if (Math.sin(t * 6 + fall.x * 2) > 0.3) f.set(fall.x + fall.w, SEA_TOP - 2, LAVA[1]);
    }

    // The lava sea.
    for (let x = CLIFF + 1; x <= SEA_END; x++) {
      const surf = SEA_TOP + Math.round(Math.sin(x * 0.35 + t * 1.4) * 0.6);
      for (let y = surf; y < H; y++) {
        if (this.solid[y * W + x]) continue;
        const v = (Math.sin(x * 0.45 + t * 1.3) + Math.sin(y * 0.9 - t * 0.7 + x * 0.13) + Math.sin((x + y) * 0.27 + t)) / 3;
        const level = (y - surf) * 0.2 - v * 0.5 + bayer(x, y) * 0.4;
        const idx = level < 0.15 ? 0 : level < 0.45 ? 1 : level < 0.85 ? 2 : level < 1.3 ? 3 : 4;
        f.set(x, y, LAVA[idx]);
      }
    }

    // Rock fragments drifting from the cavern into the void.
    FRAGMENTS.forEach((fr, i) => {
      const bob = Math.round(Math.sin(t * 0.9 + i * 1.7));
      const v = wVoid(fr.x);
      for (let r = 0, w = fr.w; w > 0; r++, w--)
        for (let x = 0; x < w; x++) {
          const c = r === 0 ? mix(C.rockTop, C.voidStoneTop, v * 0.8) : mix(C.rock, C.voidStone, v);
          f.set(fr.x + x + Math.floor(r / 2), fr.y + r + bob, c);
        }
    });

    // The floating island, bobbing gently, with its glowing crystals.
    const bob = Math.round(Math.sin(t * 0.6) * 1.2);
    f.blit(this.island, ISLAND.x, ISLAND.y + bob);
    const pulse = 0.12 + 0.06 * Math.sin(t * 1.7);
    f.glow(ISLAND.x + 40, ISLAND.y + ISLAND.surface - 5 + bob, 8, hex("#b48cff"), pulse);

    // The torch-bearer's light.
    const flicker = Math.sin(t * 9) * 0.6 + Math.sin(t * 23) * 0.4;
    const torchX = LEDGE.x0 + 10 + 5;
    const torchY = LEDGE.top - 10 + 1;
    f.glow(torchX, torchY - 1, 11 + flicker, hex("#ffa24a"), 0.2);

    // The travellers.
    const lookBack = t % 11 > 9.4;
    drawSprite(f, Math.sin(t * 3.1) + Math.sin(t * 1.3) > 0.4 ? SCARF_B : SCARF_A, 72, groundY(74) - 1, {
      flip: lookBack,
      rimSide: -1,
      rim: hex("#ffcf9e"),
      accent: hex("#ff6f9f"),
    });
    drawSprite(f, TORCH, LEDGE.x0 + 10, LEDGE.top - 1, { flip: false, rimSide: 1, rim: hex("#ffab52"), rimTop: true });
    f.set(torchX, torchY - 1, flicker > -0.2 ? LAVA[1] : LAVA[2]);
    if (flicker > -0.5) f.set(torchX, torchY - 2, flicker > 0.3 ? LAVA[0] : LAVA[1]);
    if (flicker > 0.6) f.set(torchX + (Math.sin(t * 17) > 0 ? 1 : -1), torchY - 2, LAVA[2]);
    f.glow(ISLAND.x + 24, ISLAND.y + ISLAND.surface - 5 + bob, 7, hex("#8f6ae6"), 0.14);
    drawSprite(f, Math.sin(t * 2.3) + Math.sin(t * 0.9) > 0.6 ? CAPE_B : CAPE_A, ISLAND.x + 22, ISLAND.y + ISLAND.surface - 1 + bob, {
      flip: true,
      rimSide: 1,
      rimBoth: true,
      rimTop: true,
      rim: hex("#c4a8ff"),
      accent: hex("#7c4fd9"),
    });

    // Drifting petals (they warm into embers as they blow toward the cavern), rising embers, void motes.
    for (const p of this.petals) {
      const c = mix(p.tint, C.ember, wLava(p.x) * 1.2);
      f.set(p.x, p.y, c);
      if (Math.sin(t * 3 + p.seed * 20) > 0.4) f.set(p.x + 1, p.y, mix(c, BLOSSOM[3], 0.4));
    }
    for (const p of this.embers) {
      const k = p.age / p.life;
      f.set(p.x, p.y, k < 0.4 ? LAVA[0] : k < 0.7 ? LAVA[2] : LAVA[3], 1 - k * k);
    }
    for (const p of this.motes) f.set(p.x, p.y, p.tint, Math.sin((p.age / p.life) * Math.PI) * 0.9);
    // An occasional violet petal from the sapling.
    if (this.saplingCanopy.length) {
      const k = (t * 0.25) % 1;
      const [sx, sy] = this.saplingCanopy[Math.floor(t * 0.25) % this.saplingCanopy.length];
      f.set(ISLAND.x + sx - k * 14, ISLAND.y + sy + bob + k * 18 + Math.sin(t * 2) * 1.5, VOID_BLOSSOM[1], 1 - k);
    }

    return f.data;
  }
}
