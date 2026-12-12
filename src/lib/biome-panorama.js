/**
 * Minecraft Biome Live-Wallpaper Pixel-Art Banner (Any-Item Speedrun Edition)
 * Self-contained zero-dependency HTML5 Canvas renderer (480x128 logical pixel grid).
 *
 * Biomes (left -> right) with smooth Bayer-dithered sky, grounded earthy terrain,
 * and subtle Minecraft any-item speedrunning player artifacts:
 *   1. Snowy Taiga (Dawn)      — Spruce cabin, smelting furnace & crafting table
 *   2. Oak Plains (Day)        — Wooden boat on stream, bee, grazing sheep
 *   3. Cherry Grove (Afternoon)— Torch-lit underground mineshaft with mining player
 *   4. Golden Mesa (Sunset)    — Desert pyramid, loot chest, player throwing Eye of Ender
 *   5. Twilight Ruins (Dusk)   — Bucket-cast lava/portal prep, gold-helmet player, fireflies
 */
// Ported from the standalone banner as an ES module; the drawing code is unchanged.
/* eslint-disable @typescript-eslint/no-unused-vars -- kept as ported */


const W = 480;
const H = 128;
const TILE = 8;
const COLS = W / TILE; // 60
const ROWS = H / TILE; // 16

const BAYER4 = [
  [0 / 16, 8 / 16, 2 / 16, 10 / 16],
  [12 / 16, 4 / 16, 14 / 16, 6 / 16],
  [3 / 16, 11 / 16, 1 / 16, 9 / 16],
  [15 / 16, 7 / 16, 13 / 16, 5 / 16],
];

function hash2(x, y) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpColor(c1, c2, t) {
  return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
}

function scaleHex(hex, factor) {
  const r = clamp(Math.round(((hex >> 16) & 255) * factor), 0, 255);
  const g = clamp(Math.round(((hex >> 8) & 255) * factor), 0, 255);
  const b = clamp(Math.round((hex & 255) * factor), 0, 255);
  return (r << 16) | (g << 8) | b;
}

function getBiomeWeights(u) {
  const b1 = smoothstep(0.12, 0.28, u);
  const b2 = smoothstep(0.32, 0.48, u);
  const b3 = smoothstep(0.52, 0.68, u);
  const b4 = smoothstep(0.70, 0.89, u);

  const w0 = 1 - b1;
  const w1 = b1 * (1 - b2);
  const w2 = b2 * (1 - b3);
  const w3 = b3 * (1 - b4);
  const w4 = b4;

  const sum = w0 + w1 + w2 + w3 + w4 || 1;
  return [w0 / sum, w1 / sum, w2 / sum, w3 / sum, w4 / sum];
}

const BIOMES = [
  {
    name: 'Snowy Taiga',
    skyTop: [62, 106, 166],
    skyMid: [122, 170, 216],
    skyHor: [208, 232, 246],
    farMtn: [138, 174, 210],
    farMtnHi: [224, 240, 252],
    midHill: [92, 128, 162],
    midHillTop: [194, 220, 238],
    cloudTop: [242, 248, 255],
    cloudBot: [190, 212, 234],
  },
  {
    name: 'Oak Plains',
    skyTop: [72, 146, 235],
    skyMid: [128, 190, 248],
    skyHor: [196, 230, 255],
    farMtn: [128, 178, 214],
    farMtnHi: [158, 204, 232],
    midHill: [90, 152, 110],
    midHillTop: [116, 178, 122],
    cloudTop: [252, 254, 255],
    cloudBot: [202, 224, 244],
  },
  {
    name: 'Cherry Grove',
    skyTop: [104, 148, 224],
    skyMid: [176, 192, 238],
    skyHor: [246, 216, 230],
    farMtn: [164, 158, 204],
    farMtnHi: [216, 194, 224],
    midHill: [122, 160, 130],
    midHillTop: [216, 166, 194],
    cloudTop: [255, 242, 248],
    cloudBot: [220, 194, 218],
  },
  {
    name: 'Golden Mesa',
    skyTop: [108, 96, 170],
    skyMid: [220, 138, 104],
    skyHor: [252, 204, 124],
    farMtn: [188, 114, 86],
    farMtnHi: [228, 150, 102],
    midHill: [176, 110, 72],
    midHillTop: [212, 152, 94],
    cloudTop: [255, 224, 172],
    cloudBot: [208, 134, 106],
  },
  {
    name: 'Twilight Ruins',
    skyTop: [18, 22, 54],
    skyMid: [34, 34, 82],
    skyHor: [74, 52, 110],
    farMtn: [42, 36, 76],
    farMtnHi: [66, 54, 106],
    midHill: [32, 42, 68],
    midHillTop: [46, 62, 88],
    cloudTop: [96, 86, 140],
    cloudBot: [52, 46, 88],
  },
];

function blendProp(weights, key) {
  let r = 0, g = 0, b = 0;
  for (let i = 0; i < 5; i++) {
    const c = BIOMES[i][key];
    const w = weights[i];
    r += c[0] * w;
    g += c[1] * w;
    b += c[2] * w;
  }
  return [r, g, b];
}

// 60-column surface elevation (higher row = lower on screen)
const SURFACE_ROW = [
  // Snowy Taiga (cols 0..11)
  10, 10, 10, 10, 11, 11, 11, 11, 11, 12, 12, 12,
  // Oak Plains & Calm Stream (cols 12..23) -> water basin cols 16..20
  12, 12, 12, 12, 14, 15, 15, 15, 14, 12, 12, 12,
  // Cherry Grove Bluff (cols 24..35) -> ample depth underneath for mineshaft!
  12, 11, 11, 10, 10, 10, 10, 10, 11, 11, 11, 12,
  // Golden Desert & Mesa Edge (cols 36..47) -> flat desert basin cols 39..43
  12, 12, 12, 13, 13, 13, 13, 13, 12, 12, 11, 11,
  // Twilight Ruins & Portal Clearing (cols 48..59)
  11, 11, 11, 11, 12, 12, 12, 12, 11, 11, 11, 10,
];
const WATER_LEVEL = 13;

// Underground Mineshaft region (cols 25..33, rows 13..14 -> y = 104..119)
const MINE_X0 = 25 * TILE + 2; // 202
const MINE_X1 = 33 * TILE - 2; // 262
const MINE_Y0 = 13 * TILE - 1; // 103
const MINE_Y1 = 15 * TILE - 1; // 119

function getColumnSurfaceType(col) {
  if (col <= 10) return 'snow_grass';
  if (col === 11) return 'frost_grass';
  if (col === 12) return 'snow_grass';
  if (col === 13) return 'frost_grass';
  if (col <= 15) return 'plains_grass';
  if (col >= 16 && col <= 20) return 'riverbed';
  if (col <= 22) return 'plains_grass';
  if (col === 23) return 'cherry_edge';
  if (col === 24) return 'plains_grass';
  if (col === 25) return 'cherry_edge';
  if (col <= 32) return 'cherry_grass';
  if (col === 33) return 'cherry_edge';
  if (col === 34) return 'savanna_grass';
  if (col === 35) return 'coarse_dirt';
  if (col === 36) return 'savanna_grass';
  if (col <= 42) return 'sand';
  if (col <= 45) return 'red_sand';
  if (col === 46) return 'terracotta_top';
  if (col === 47) return 'moss_stone';
  if (col === 48) return 'twilight_edge';
  if (col === 49) return 'moss_stone';
  return 'twilight_grass';
}

// Smoothly blended underground strata (soft, cohesive, muted tones; no harsh column cuts)
function getUndergroundColor(px, py, col, row, depth, surfType) {
  const h = hash2(px, py);
  const blockH = hash2(col * 19 + 5, row * 29 + 11);
  const u = px / (W - 1);

  // Subtle organic strata wave so horizontal rock bands feel natural, not rigid grid stripes
  const wave = Math.sin(px * 0.05) * 2.5 + Math.cos(px * 0.13) * 1.2;
  const soilDepth = 10 + wave; // ~1.25 blocks of smooth soil before bedrock/stone

  // Smooth horizontal biome rock blending (cool slate -> earthy stone -> warm sandstone/terracotta -> deep slate)
  const tDesert = smoothstep(0.56, 0.67, u) * (1 - smoothstep(0.75, 0.85, u));
  const tTwilight = smoothstep(0.76, 0.88, u);
  const tSnow = 1 - smoothstep(0.14, 0.26, u);

  // Smooth local surface height across neighboring columns so the soil-to-stone boundary flows organically
  const prevRow = SURFACE_ROW[clamp(col - 1, 0, COLS - 1)];
  const nextRow = SURFACE_ROW[clamp(col + 1, 0, COLS - 1)];
  const frac = (px % TILE) / TILE;
  const smoothRow = frac < 0.5
    ? lerp(prevRow, SURFACE_ROW[col], frac + 0.5)
    : lerp(SURFACE_ROW[col], nextRow, frac - 0.5);
  const surfaceY = smoothRow * TILE;
  const dyFromSurf = py - surfaceY;

  // Gentle vertical depth darkening toward the bottom edge of the banner
  const depthFade = 1 - clamp((py - 84) / 86, 0, 0.42);

  // 1. Sub-surface soil layer (soft, low-noise earthy tones)
  if (dyFromSurf < soilDepth) {
    let baseDirt = [104, 76, 56]; // calm warm overworld dirt
    if (tSnow > 0.01) baseDirt = lerpColor(baseDirt, [92, 74, 62], tSnow);
    if (tDesert > 0.01) baseDirt = lerpColor(baseDirt, [190, 152, 102], tDesert);
    if (tTwilight > 0.01) baseDirt = lerpColor(baseDirt, [58, 54, 76], tTwilight);

    // Gentle 2-tone pixel texture (low contrast so it's never visually noisy)
    const grain = h < 0.22 ? 0.90 : h > 0.82 ? 1.07 : 1.0;
    // Subtle 1px ambient occlusion right below the grass overhang
    const ao = dyFromSurf === 3 ? 0.86 : 1.0;
    return [
      baseDirt[0] * grain * ao * depthFade,
      baseDirt[1] * grain * ao * depthFade,
      baseDirt[2] * grain * ao * depthFade,
    ];
  }

  // 2. Deep stone / sandstone / terracotta / deepslate layer
  let baseRock = [84, 88, 100]; // calm muted blue-gray Minecraft stone
  if (tSnow > 0.01) baseRock = lerpColor(baseRock, [78, 86, 102], tSnow);
  if (tDesert > 0.01) {
    // Soft warm layered sandstone & terracotta strata
    const strata = (Math.floor((py + wave * 0.4) / 4) % 4);
    const mesaBands = [
      [168, 128, 88],
      [152, 98, 70],
      [176, 140, 98],
      [138, 84, 62],
    ];
    baseRock = lerpColor(baseRock, mesaBands[strata], tDesert);
  }
  if (tTwilight > 0.01) baseRock = lerpColor(baseRock, [50, 52, 72], tTwilight);

  // Subtle stone fracture lines (very gentle contrast so texture reads cleanly as pixel art)
  const dx = px % TILE;
  const dy = py % TILE;
  const subtleCrack =
    (dy === 3 && dx > 1 && dx < 6 && blockH > 0.45) ||
    (dy === 7 && (dx < 3 || dx > 5) && blockH < 0.55);

  const grain = subtleCrack ? 0.86 : h < 0.2 ? 0.92 : h > 0.84 ? 1.06 : 1.0;
  return [
    baseRock[0] * grain * depthFade,
    baseRock[1] * grain * depthFade,
    baseRock[2] * grain * depthFade,
  ];
}

class PixelBuffer {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.data = new Uint8ClampedArray(w * h * 4);
  }

  set(x, y, r, g, b, a = 255) {
    const ix = x | 0;
    const iy = y | 0;
    if (ix < 0 || ix >= this.w || iy < 0 || iy >= this.h) return;
    const idx = (iy * this.w + ix) * 4;
    if (a >= 255) {
      this.data[idx] = clamp(r, 0, 255);
      this.data[idx + 1] = clamp(g, 0, 255);
      this.data[idx + 2] = clamp(b, 0, 255);
      this.data[idx + 3] = 255;
    } else if (a > 0) {
      const inv = 255 - a;
      this.data[idx] = (clamp(r, 0, 255) * a + this.data[idx] * inv) / 255;
      this.data[idx + 1] = (clamp(g, 0, 255) * a + this.data[idx + 1] * inv) / 255;
      this.data[idx + 2] = (clamp(b, 0, 255) * a + this.data[idx + 2] * inv) / 255;
      this.data[idx + 3] = 255;
    }
  }

  setHex(x, y, hex, a = 255) {
    this.set(x, y, (hex >> 16) & 255, (hex >> 8) & 255, hex & 255, a);
  }

  rect(x, y, w, h, r, g, b, a = 255) {
    for (let py = y; py < y + h; py++) {
      for (let px = x; px < x + w; px++) this.set(px, py, r, g, b, a);
    }
  }

  rectHex(x, y, w, h, hex, a = 255) {
    this.rect(x, y, w, h, (hex >> 16) & 255, (hex >> 8) & 255, hex & 255, a);
  }

  copyFrom(other) {
    this.data.set(other.data);
  }
}

function ditherChannel(val, bayerVal, step) {
  return clamp(Math.floor(val / step + (bayerVal - 0.5)) * step, 0, 255);
}

// Draw crisp surface turf/cap (top 2-3px of each surface block) seamlessly over calm underground soil
function drawSurfaceCap(buf, col, topRow, type) {
  const bx = col * TILE;
  const by = topRow * TILE;
  for (let dx = 0; dx < TILE; dx++) {
    const px = bx + dx;
    const hEdge = hash2(px, topRow * 17);
    const overhangDepth = (type === 'sand' || type === 'red_sand' || type === 'riverbed' || type === 'coarse_dirt')
      ? 4
      : ((dx + col) % 2 === 0 || hEdge > 0.48) ? 3 : 2;

    for (let dy = 0; dy < overhangDepth; dy++) {
      const py = by + dy;
      const h = hash2(px, py);
      let c = null;

      if (type === 'snow_grass') {
        if (dy === 0) c = h > 0.3 ? 0xf2f8ff : 0xe2eef8;
        else if (dy === 1) c = h > 0.4 ? 0xddebf7 : 0xc6dcf0;
        else c = 0xb2cde6;
      } else if (type === 'frost_grass') {
        if (dy === 0) c = h > 0.48 ? 0xd8e8f4 : 0x72a67a;
        else if (dy === 1) c = 0x588a64;
        else c = 0x477352;
      } else if (type === 'plains_grass') {
        if (dy === 0) c = h > 0.4 ? 0x7ac04e : 0x89cc5a;
        else if (dy === 1) c = h > 0.5 ? 0x5da13b : 0x69ad44;
        else c = 0x49822e;
      } else if (type === 'cherry_edge' || type === 'cherry_grass') {
        if (dy === 0) {
          if (type === 'cherry_grass' && h > 0.76) c = 0xf6b4d0;
          else if (type === 'cherry_edge' && h > 0.88) c = 0xf6b4d0;
          else c = h > 0.4 ? 0x76bf54 : 0x88cf62;
        } else if (dy === 1) c = 0x599c3e;
        else c = 0x467f30;
      } else if (type === 'savanna_grass') {
        if (dy === 0) c = h > 0.45 ? 0xb0aa54 : 0xbdb760;
        else if (dy === 1) c = 0x918b40;
        else c = 0x777134;
      } else if (type === 'coarse_dirt') {
        if (dy <= 1) c = h > 0.5 ? 0x9c7856 : 0x876546;
      } else if (type === 'sand') {
        if (dy === 0) c = h > 0.35 ? 0xebd394 : 0xf4e0a8;
        else if (dy === 1) c = 0xdec484;
        else if (dy === 2) c = 0xd1b576;
      } else if (type === 'red_sand') {
        if (dy === 0) c = h > 0.35 ? 0xd4834c : 0xe0915a;
        else if (dy === 1) c = 0xc2723e;
        else if (dy === 2) c = 0xb36436;
      } else if (type === 'terracotta_top') {
        if (dy === 0) c = 0xc98252;
        else if (dy === 1) c = 0xb06a42;
      } else if (type === 'moss_stone') {
        if (dy === 0) c = h > 0.35 ? 0x466d58 : 0x575d72;
        else if (dy === 1) c = h > 0.55 ? 0x385848 : 0x4a5064;
      } else if (type === 'twilight_edge' || type === 'twilight_grass') {
        if (dy === 0) c = h > 0.42 ? 0x396c60 : 0x478070;
        else if (dy === 1) c = 0x2b534c;
        else c = 0x22413d;
      } else if (type === 'riverbed') {
        if (dy <= 2) c = h > 0.45 ? 0xa39878 : 0x8e8466;
      }

      if (c !== null) buf.setHex(px, py, c);
    }
  }
}

// Draw sparse, subtle buried ore vein flecks in underground stone
function drawBuriedOre(buf, bx, by, oreType) {
  const spots = [[2, 2], [3, 2], [2, 3], [5, 4], [6, 4], [5, 5]];
  const colors = {
    coal: [0x2a2d36, 0x373b46],
    iron: [0xc7a88c, 0xa8866a],
    gold: [0xe8c448, 0xc29328],
    diamond: [0x5ee0da, 0x32b5b2],
    emerald: [0x46d470, 0x22a34c],
    amethyst: [0xb474eb, 0x8244bf],
  };
  const pal = colors[oreType];
  if (!pal) return;
  spots.forEach(([dx, dy], i) => {
    buf.setHex(bx + dx, by + dy, pal[i % 2], 225);
  });
}

// Carve the cozy torch-lit underground mineshaft (cols 25..33, beneath Cherry Grove hill)
function drawUndergroundMineshaft(buf) {
  // 1. Stone rim framing the carved tunnel
  for (let x = MINE_X0 - 2; x <= MINE_X1 + 2; x++) {
    buf.setHex(x, MINE_Y0 - 1, 0x36394a, 220);
    buf.setHex(x, MINE_Y1 + 1, 0x323544, 230);
  }

  // 2. Dark warm-slate tunnel interior
  for (let y = MINE_Y0; y <= MINE_Y1; y++) {
    for (let x = MINE_X0; x <= MINE_X1; x++) {
      // Taper the far-left entrance slightly so it looks carved organically
      if (x < MINE_X0 + 3 && (y === MINE_Y0 || y === MINE_Y1)) continue;
      const h = hash2(x * 5, y * 7);
      const col = h < 0.25 ? 0x161722 : h < 0.78 ? 0x1d1f2e : 0x24273a;
      buf.setHex(x, y, col);
    }
  }

  // 3. Wooden mineshaft oak support beams & fence posts
  for (const bx of [MINE_X0 + 9, MINE_X0 + 27, MINE_X0 + 45]) {
    // Horizontal oak plank beam across ceiling
    buf.rectHex(bx - 4, MINE_Y0, 9, 2, 0x7c5734);
    buf.rectHex(bx - 4, MINE_Y0 + 1, 9, 1, 0x5c3e24);
    // Vertical support post
    buf.rectHex(bx - 4, MINE_Y0 + 2, 1, MINE_Y1 - MINE_Y0 - 1, 0x634328);
    buf.rectHex(bx + 4, MINE_Y0 + 2, 1, MINE_Y1 - MINE_Y0 - 1, 0x543820);
  }

  // 4. Tiny Minecraft rails along the mine floor
  for (let x = MINE_X0 + 2; x < MINE_X1 - 12; x++) {
    buf.setHex(x, MINE_Y1, x % 3 === 0 ? 0x785536 : 0x6b7280);
  }

  // 5. Tiny Crafting Table + Wooden Chest tucked inside the mine behind the player
  const ctX = MINE_X0 + 12;
  const floorY = MINE_Y1;
  // Crafting table (5x5 px)
  buf.rectHex(ctX, floorY - 5, 5, 1, 0x9e6c3d); // grid top
  buf.setHex(ctX + 1, floorY - 5, 0x5c3c20);
  buf.setHex(ctX + 3, floorY - 5, 0x5c3c20);
  buf.rectHex(ctX, floorY - 4, 5, 4, 0x7d5430);
  buf.rectHex(ctX + 1, floorY - 3, 3, 2, 0x5e3d21); // saw/tools panel

  // Wooden chest next to crafting table (6x5 px)
  const chX = ctX + 7;
  buf.rectHex(chX, floorY - 5, 6, 5, 0x9e6b2c);
  buf.rectHex(chX, floorY - 3, 6, 1, 0x452d14); // lid seam
  buf.rectHex(chX + 2, floorY - 3, 2, 2, 0xd8dce2); // metal latch

  // 6. Wall Torch mounted on the central beam (flame animated dynamically)
  const torchX = MINE_X0 + 36;
  const torchY = MINE_Y0 + 8;
  buf.rectHex(torchX, torchY, 1, 3, 0x704c2b);

  // 7. Rich Diamond Ore vein embedded naturally into the right mining face
  const faceX = MINE_X1 + 1;
  const faceY = MINE_Y1 - 7;
  for (let dy = 0; dy < 7; dy++) {
    for (let dx = 0; dx < 7; dx++) {
      const h = hash2(faceX + dx, faceY + dy);
      buf.setHex(faceX + dx, faceY + dy, h < 0.35 ? 0x383c4a : 0x424656);
    }
  }
  buf.setHex(faceX + 1, faceY + 1, 0x62f2ec);
  buf.setHex(faceX + 2, faceY + 1, 0x35c7c4);
  buf.setHex(faceX + 1, faceY + 2, 0x35c7c4);
  buf.setHex(faceX + 4, faceY + 3, 0x62f2ec);
  buf.setHex(faceX + 5, faceY + 3, 0x62f2ec);
  buf.setHex(faceX + 4, faceY + 4, 0x35c7c4);
  buf.setHex(faceX + 2, faceY + 5, 0x52e5df);
}

// Draw small iconic Minecraft player-built props (crafting table, furnace, chest)
function drawFurnaceAndCrafting(buf, x, groundY) {
  // Stone Furnace (6x6 px) — glowing hearth animated dynamically
  buf.rectHex(x, groundY - 6, 6, 6, 0x6d727d);
  buf.rectHex(x, groundY - 6, 6, 1, 0x868c99);
  buf.rectHex(x + 1, groundY - 4, 4, 1, 0x363942); // upper vent
  buf.rectHex(x + 1, groundY - 2, 4, 2, 0x262830); // firebox

  // Crafting table right beside it (5x5 px)
  const cx = x + 7;
  buf.rectHex(cx, groundY - 5, 5, 1, 0xa87442);
  buf.setHex(cx + 1, groundY - 5, 0x5c3c20);
  buf.setHex(cx + 3, groundY - 5, 0x5c3c20);
  buf.rectHex(cx, groundY - 4, 5, 4, 0x805632);
  buf.rectHex(cx + 1, groundY - 3, 3, 2, 0x5e3d21);
}

function drawChest(buf, x, groundY) {
  buf.rectHex(x, groundY - 5, 6, 5, 0xa87230);
  buf.rectHex(x, groundY - 5, 6, 1, 0xc28a42);
  buf.rectHex(x, groundY - 3, 6, 1, 0x452d14);
  buf.rectHex(x + 2, groundY - 3, 2, 2, 0xd8dce2);
}

// Simple, clean, unmistakable pixel-art Minecraft player sprite (~5x9 px)
// Styles: 'steve' (cyan tunic), 'alex' (green tunic), 'gold' (gold helmet speedrunner)
function drawMiniPlayer(buf, x, feetY, facing, style, armSwing) {
  const dir = facing >= 0 ? 1 : -1;
  // Legs (2px tall)
  const legCol = style === 'alex' ? 0x4f4338 : 0x354a8a;
  buf.rectHex(x - 1, feetY - 2, 1, 2, legCol);
  buf.rectHex(x + 1, feetY - 2, 1, 2, scaleHex(legCol, 0.85));

  // Torso (3x3 px)
  const shirt = style === 'alex' ? 0x62a844 : style === 'gold' ? 0x3498a6 : 0x2ea6b8;
  buf.rectHex(x - 1, feetY - 5, 3, 3, shirt);
  buf.setHex(x - dir, feetY - 5, scaleHex(shirt, 0.82));

  // Head (3x3 px)
  buf.rectHex(x - 1, feetY - 8, 3, 3, 0xd8a884);
  // Hair or Gold Speedrun Helmet
  if (style === 'gold') {
    buf.rectHex(x - 1, feetY - 8, 3, 1, 0xf7d244);
    buf.setHex(x - dir, feetY - 7, 0xd9a826);
  } else if (style === 'alex') {
    buf.rectHex(x - 1, feetY - 8, 3, 1, 0xc96b2c);
    buf.setHex(x - dir, feetY - 7, 0xb05822);
  } else {
    buf.rectHex(x - 1, feetY - 8, 3, 1, 0x4a3121);
  }
  // Tiny eye facing forward
  buf.setHex(x + dir, feetY - 7, 0x242028);

  // Front arm (optionally swinging forward for mining/throwing)
  const armY = armSwing ? feetY - 6 : feetY - 5;
  buf.setHex(x + dir * 2, armY, shirt);
  buf.setHex(x + dir * 2, armY + 1, 0xd8a884);
}

// Tiny 3x3 floating Minecraft dropped item (for Any-Item speedrunning flavor!)
function drawFloatingItem(buf, cx, cy, kind) {
  if (kind === 'diamond') {
    buf.setHex(cx, cy - 1, 0x9cfcf8);
    buf.setHex(cx - 1, cy, 0x52e5df);
    buf.setHex(cx, cy, 0x6cf6f0);
    buf.setHex(cx + 1, cy, 0x2db8b4);
    buf.setHex(cx, cy + 1, 0x269e9c);
  } else if (kind === 'gapple') {
    buf.setHex(cx, cy - 2, 0x6b4b28); // stem
    buf.setHex(cx - 1, cy - 1, 0xffe46b);
    buf.setHex(cx, cy - 1, 0xf7c93b);
    buf.setHex(cx + 1, cy - 1, 0xe0a624);
    buf.setHex(cx - 1, cy, 0xf7c93b);
    buf.setHex(cx, cy, 0xffe885);
    buf.setHex(cx + 1, cy, 0xc98c1c);
    buf.setHex(cx, cy + 1, 0xd4961e);
  } else if (kind === 'pearl') {
    buf.setHex(cx, cy - 1, 0x3fd6b8);
    buf.setHex(cx - 1, cy, 0x1d7a72);
    buf.setHex(cx, cy, 0x8efae2);
    buf.setHex(cx + 1, cy, 0x26a694);
    buf.setHex(cx, cy + 1, 0x145452);
  }
}

function drawSpruceTree(buf, cx, groundY, height, snowy) {
  for (let y = groundY - 6; y < groundY; y++) {
    buf.setHex(cx - 1, y, 0x3f2a1d);
    buf.setHex(cx, y, 0x523726);
    buf.setHex(cx + 1, y, 0x362318);
  }
  const topY = groundY - height;
  const tiers = height >= 26 ? 4 : 3;
  const canopyH = height - 4;
  for (let dy = 0; dy < canopyH; dy++) {
    const y = topY + dy;
    const t = dy / canopyH;
    const tierPhase = (t * tiers) % 1;
    const half = Math.min(Math.floor(1 + t * (height * 0.32) + tierPhase * 2.2), Math.floor(height * 0.36));
    for (let dx = -half; dx <= half; dx++) {
      const px = cx + dx;
      const h = hash2(px * 3, y * 5);
      if (Math.abs(dx) === half && h > 0.72 && dy > 2) continue;
      let col;
      if (snowy && (tierPhase < 0.24 || dy <= 1) && (dx <= 1 || h > 0.42)) col = dx < 0 ? 0xf0f7ff : 0xcce0f2;
      else if (dx < -half * 0.25) col = h > 0.45 ? 0x3b695c : 0x2f584d;
      else if (dx > half * 0.35) col = h > 0.45 ? 0x1f3f39 : 0x264b43;
      else col = h > 0.5 ? 0x2d574c : 0x366457;
      buf.setHex(px, y, col);
    }
  }
  buf.setHex(cx, topY - 1, snowy ? 0xf2f8ff : 0x3d6e60);
}

function drawOakTree(buf, cx, groundY, trunkH, isBirch) {
  for (let y = groundY - trunkH; y < groundY; y++) {
    if (isBirch) {
      buf.setHex(cx - 1, y, hash2(cx - 1, y) > 0.74 ? 0x383a3e : 0xebe9e1);
      buf.setHex(cx, y, 0xd8d5ca);
      buf.setHex(cx + 1, y, hash2(cx + 1, y) > 0.76 ? 0x383a3e : 0xbab6aa);
    } else {
      buf.setHex(cx - 1, y, 0x735034);
      buf.setHex(cx, y, 0x5c3e26);
      buf.setHex(cx + 1, y, 0x452d1b);
    }
  }
  const layers = isBirch
    ? [6, 7, 8, 8, 8, 8, 7, 6, 5, 5, 4, 3]
    : [8, 9, 10, 10, 10, 10, 9, 7, 7, 6, 5, 4, 3];
  const baseY = groundY - trunkH + 1;
  for (let i = 0; i < layers.length; i++) {
    const halfW = layers[i];
    const y = baseY - i;
    for (let dx = -halfW; dx <= halfW; dx++) {
      const px = cx + dx;
      const h = hash2(px * 3, y * 5);
      if (Math.abs(dx) === halfW && (i === 0 || i === 6) && h > 0.4) continue;
      if (Math.abs(dx) >= halfW - 1 && h > 0.88) continue;
      const shade = (1 - i / layers.length) * 0.85 + (dx / (halfW * 2.4));
      let col;
      if (isBirch) {
        col = shade < 0.25 ? (h > 0.4 ? 0x92d65c : 0x7ec44c) : shade < 0.68 ? (h > 0.45 ? 0x6ab03f : 0x5c9e35) : (h > 0.4 ? 0x457c29 : 0x396821);
      } else {
        col = shade < 0.25 ? (h > 0.4 ? 0x74be45 : 0x62aa38) : shade < 0.68 ? (h > 0.45 ? 0x4f9430 : 0x438228) : (h > 0.4 ? 0x336620 : 0x285418);
      }
      buf.setHex(px, y, col);
    }
  }
}

function drawCherryTree(buf, cx, groundY, scale) {
  const h = Math.round(22 * scale);
  for (let i = 0; i < Math.round(11 * scale); i++) {
    const y = groundY - 1 - i;
    const bend = i > Math.round(5 * scale) ? 1 : 0;
    buf.setHex(cx - 1 + bend, y, 0x4a2a33);
    buf.setHex(cx + bend, y, 0x3b2028);
    if (i < 4) buf.setHex(cx + 1 + bend, y, 0x2e181f);
  }
  const branchY = groundY - Math.round(9 * scale);
  buf.setHex(cx - 2, branchY, 0x3b2028);
  buf.setHex(cx - 3, branchY - 1, 0x3b2028);
  buf.setHex(cx + 2, branchY - 1, 0x3b2028);

  const puffs = [
    { ox: -Math.round(5 * scale), oy: -Math.round(13 * scale), rx: Math.round(6 * scale), ry: Math.round(4 * scale) },
    { ox: Math.round(5 * scale), oy: -Math.round(14 * scale), rx: Math.round(6 * scale), ry: Math.round(4 * scale) },
    { ox: 0, oy: -Math.round(17 * scale), rx: Math.round(8 * scale), ry: Math.round(5 * scale) },
  ];
  for (const p of puffs) {
    const pcx = cx + p.ox, pcy = groundY + p.oy;
    for (let dy = -p.ry; dy <= p.ry; dy++) {
      for (let dx = -p.rx; dx <= p.rx; dx++) {
        const d = (dx * dx) / (p.rx * p.rx + 0.5) + (dy * dy) / (p.ry * p.ry + 0.5);
        const r = hash2(pcx + dx, pcy + dy);
        if (d > 1.05 || (d > 0.78 && r > 0.6)) continue;
        const shade = dy / p.ry + dx / (p.rx * 3);
        const col = shade < -0.35 ? (r > 0.45 ? 0xffedf5 : 0xffd5e7) : shade < 0.2 ? (r > 0.4 ? 0xf7b2d1 : 0xf09ec4) : (r > 0.45 ? 0xdc7aa9 : 0xc46192);
        buf.setHex(pcx + dx, pcy + dy, col);
      }
    }
  }
  for (let dx = -Math.round(8 * scale); dx <= Math.round(8 * scale); dx += 3) {
    if (hash2(cx + dx, h) > 0.45) {
      const hy = groundY - Math.round(10 * scale);
      buf.setHex(cx + dx, hy, 0xf2a4c8);
      if (hash2(cx + dx, h + 7) > 0.5) buf.setHex(cx + dx, hy + 1, 0xd879a8);
    }
  }
}

function drawCactus(buf, cx, groundY, height, leftArm, rightArm, hasFlower) {
  for (let y = groundY - height; y < groundY; y++) {
    buf.setHex(cx - 1, y, 0x5c9c44);
    buf.setHex(cx, y, 0x457d34);
    buf.setHex(cx + 1, y, 0x2f5e24);
    if ((y - groundY) % 3 === 0) {
      buf.setHex(cx - 2, y, 0x2a4f20);
      buf.setHex(cx + 2, y, 0x26471d);
    }
  }
  if (leftArm) {
    const ay = groundY - Math.floor(height * 0.55);
    buf.rectHex(cx - 4, ay, 3, 2, 0x457d34);
    buf.rectHex(cx - 5, ay - 4, 2, 5, 0x569440);
    buf.rectHex(cx - 4, ay - 4, 1, 4, 0x3b6e2d);
  }
  if (rightArm) {
    const ay = groundY - Math.floor(height * 0.42);
    buf.rectHex(cx + 2, ay, 3, 2, 0x3b6e2d);
    buf.rectHex(cx + 4, ay - 4, 2, 5, 0x457d34);
    buf.rectHex(cx + 5, ay - 4, 1, 4, 0x2d5822);
  }
  if (hasFlower) {
    buf.setHex(cx, groundY - height - 1, 0xf7b854);
    buf.setHex(cx - 1, groundY - height - 1, 0xe86b78);
  }
}

function drawDarkOakTree(buf, cx, groundY) {
  for (let y = groundY - 12; y < groundY; y++) {
    buf.setHex(cx - 2, y, 0x342429);
    buf.setHex(cx - 1, y, 0x2a1c22);
    buf.setHex(cx, y, 0x23171d);
    buf.setHex(cx + 1, y, 0x1b1218);
  }
  buf.setHex(cx - 3, groundY - 1, 0x2b1d23);
  buf.setHex(cx + 2, groundY - 1, 0x1b1218);
  const layers = [9, 11, 11, 11, 10, 9, 8, 6, 5];
  const baseY = groundY - 11;
  for (let i = 0; i < layers.length; i++) {
    const halfW = layers[i], y = baseY - i;
    for (let dx = -halfW; dx <= halfW; dx++) {
      const px = cx + dx, h = hash2(px * 5, y * 7);
      if (Math.abs(dx) === halfW && h > 0.72) continue;
      const shade = (1 - i / layers.length) * 0.85 + (dx / (halfW * 2.6));
      const col = shade < 0.25 ? (h > 0.45 ? 0x3d6e64 : 0x325c55) : shade < 0.65 ? (h > 0.45 ? 0x264846 : 0x1f3c3c) : (h > 0.45 ? 0x172b32 : 0x122129);
      buf.setHex(px, y, col);
    }
  }
  for (const vx of [-8, -5, 6, 9]) {
    const len = 3 + Math.floor(hash2(cx + vx, groundY) * 4);
    for (let vy = 1; vy <= len; vy++) buf.setHex(cx + vx, baseY + vy, vy % 2 === 0 ? 0x2e5c53 : 0x234743);
  }
}

function drawTaigaCabin(buf, x, groundY) {
  buf.rectHex(x, groundY - 2, 16, 2, 0x646b78);
  for (let py = groundY - 10; py < groundY - 2; py++) {
    buf.rectHex(x + 1, py, 14, 1, py % 2 === 0 ? 0x6b4730 : 0x573824);
    buf.setHex(x, py, 0x452b1b);
    buf.setHex(x + 15, py, 0x3d2618);
  }
  for (let step = 0; step < 6; step++) {
    const rx = x - 2 + step, rw = 20 - step * 2, ry = groundY - 10 - step;
    buf.rectHex(rx, ry, rw, 1, 0x4a3122);
    buf.rectHex(rx, ry - 1, rw, 1, step > 2 ? 0xf2f8ff : 0xddebf8);
  }
  buf.rectHex(x + 11, groundY - 17, 3, 5, 0x5c6472);
  buf.rectHex(x + 11, groundY - 17, 2, 1, 0x7b8391);
  buf.rectHex(x + 3, groundY - 7, 3, 5, 0x3e2618);
  buf.setHex(x + 5, groundY - 5, 0xc8a464);
  buf.rectHex(x + 8, groundY - 8, 4, 3, 0xffc864);
  buf.rectHex(x + 9, groundY - 7, 2, 1, 0xfff0b2);
}

function drawDesertPyramid(buf, cx, baseY) {
  buf.rectHex(cx - 14, baseY - 1, 29, 2, 0xc8a46a);
  for (let h = 0; h < 13; h++) {
    const half = 14 - h, y = baseY - 1 - h;
    for (let dx = -half; dx <= half; dx++) {
      const lit = dx < 2;
      buf.setHex(cx + dx, y, h % 3 === 0 ? (lit ? 0xd6b072 : 0xb38b56) : (lit ? 0xe0be82 : 0xc09860));
    }
  }
  for (const side of [-12, 8]) {
    const tx = cx + side;
    buf.rectHex(tx, baseY - 12, 5, 12, side < 0 ? 0xdcb87c : 0xc29962);
    buf.rectHex(tx + 1, baseY - 10, 3, 1, 0xc86432);
    buf.rectHex(tx + 2, baseY - 8, 1, 2, 0xc86432);
    buf.rectHex(tx + 1, baseY - 6, 3, 1, 0xc86432);
    buf.setHex(tx, baseY - 13, 0xe8c98e);
    buf.setHex(tx + 2, baseY - 13, 0xe8c98e);
    buf.setHex(tx + 4, baseY - 13, 0xd4ad70);
  }
  buf.rectHex(cx - 2, baseY - 6, 5, 6, 0x6b4b32);
  buf.rectHex(cx - 1, baseY - 5, 3, 5, 0x3b271c);
}

function drawRuinedPortal(buf, x, groundY) {
  buf.rectHex(x - 3, groundY - 2, 22, 2, 0x45495c);
  buf.rectHex(x - 2, groundY - 2, 4, 1, 0x3d6958);
  buf.rectHex(x + 12, groundY - 2, 5, 1, 0x6e2b36);
  buf.rectHex(x + 14, groundY - 3, 2, 1, 0x5c232d);

  const frameW = 16, frameH = 22, topY = groundY - 2 - frameH;
  function drawObsidian(ox, oy, w, h, crying) {
    for (let py = oy; py < oy + h; py++) {
      for (let px = ox; px < ox + w; px++) {
        const r = hash2(px * 7, py * 11);
        let col = r < 0.3 ? 0x141022 : r < 0.72 ? 0x221a38 : 0x352854;
        if (crying && r > 0.82) col = 0x9b4dff;
        buf.setHex(px, py, col);
      }
    }
  }
  drawObsidian(x, groundY - 5, frameW, 3, false);
  drawObsidian(x, topY, 3, frameH, true);
  drawObsidian(x + frameW - 3, topY + 2, 3, frameH - 2, true);
  drawObsidian(x, topY, frameW - 3, 3, true);

  // Classic speedrun bucket-cast lava pool + cobble edge on right of portal
  buf.rectHex(x + frameW + 1, groundY - 1, 6, 2, 0x52576b);
  buf.rectHex(x + frameW + 2, groundY - 1, 4, 1, 0xf26419); // warm lava glint

  // Gold block on portal plinth
  buf.rectHex(x + frameW - 2, groundY - 5, 3, 3, 0xe8b938);
  buf.setHex(x + frameW - 2, groundY - 5, 0xffe478);

  // Hanging lantern on a wooden post
  buf.rectHex(x - 7, groundY - 12, 1, 12, 0x3b2824);
  buf.rectHex(x - 7, groundY - 12, 3, 1, 0x3b2824);
  buf.rectHex(x - 5, groundY - 11, 1, 1, 0x2c3040);
  buf.rectHex(x - 6, groundY - 10, 3, 3, 0x2d3242);
  buf.rectHex(x - 5, groundY - 9, 1, 2, 0xffd26a);
}

function drawFlora(buf) {
  for (const col of [1, 4, 10]) {
    const y = SURFACE_ROW[col] * TILE;
    buf.rectHex(col * TILE + 1, y - 1, 5, 1, 0xeef6ff);
    buf.rectHex(col * TILE + 2, y - 2, 3, 1, 0xf7fbff);
  }

  const plainsFlowers = [
    { x: 102, col: 0xe64848 }, { x: 109, col: 0xf7da48 }, { x: 118, col: 0x5c96f2 },
    { x: 123, col: 0xe64848 }, { x: 171, col: 0xf7da48 }, { x: 190, col: 0xedf4ff }, { x: 196, col: 0xe64848 },
  ];
  for (const f of plainsFlowers) {
    const y = SURFACE_ROW[clamp(Math.floor(f.x / TILE), 0, COLS - 1)] * TILE;
    buf.setHex(f.x, y - 1, 0x45852e);
    buf.setHex(f.x, y - 2, 0x59a33b);
    buf.setHex(f.x, y - 3, f.col);
    buf.setHex(f.x - 1, y - 3, f.col);
  }

  for (const sx of [126, 168, 170]) {
    const y = SURFACE_ROW[Math.floor(sx / TILE)] * TILE;
    for (let i = 1; i <= 7; i++) buf.setHex(sx, y - i, i % 2 === 0 ? 0x8ad65a : 0x6cb842);
  }

  for (let x = 198; x <= 274; x += 5) {
    const y = SURFACE_ROW[Math.floor(x / TILE)] * TILE;
    const h = hash2(x, 99);
    if (h > 0.35) {
      buf.setHex(x, y - 1, h > 0.7 ? 0xffd5e7 : 0xf4a4c8);
      if (h > 0.6) buf.setHex(x + 1, y - 1, 0x72be4d);
    }
  }

  for (const bx of [282, 307, 366]) {
    const y = SURFACE_ROW[Math.floor(bx / TILE)] * TILE;
    buf.setHex(bx, y - 1, 0x8c633b);
    buf.setHex(bx - 1, y - 2, 0x7a5432);
    buf.setHex(bx + 1, y - 2, 0x8c633b);
    buf.setHex(bx - 2, y - 3, 0x704c2c);
    buf.setHex(bx + 1, y - 3, 0x7a5432);
  }

  for (const s of [{ x: 386, cap: 0x4ef0d8 }, { x: 407, cap: 0xd94858 }, { x: 472, cap: 0x9b6eff }]) {
    const y = SURFACE_ROW[Math.floor(s.x / TILE)] * TILE;
    buf.setHex(s.x, y - 1, 0xb8b2c4);
    buf.setHex(s.x - 1, y - 2, s.cap);
    buf.setHex(s.x, y - 2, s.cap);
    buf.setHex(s.x + 1, y - 2, s.cap);
    buf.setHex(s.x, y - 3, s.cap);
  }
}

class MinecraftBiomeBanner {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.canvas.width = W;
    this.canvas.height = H;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.ctx.imageSmoothingEnabled = false;

    this.motion = options.motion || 'subtle';
    this.paused = Boolean(options.paused);
    this.interactive = options.interactive !== false;

    if (!options.ignoreReducedMotion && typeof window !== 'undefined' && window.matchMedia) {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        this.motion = 'still';
      }
    }

    this.time = 0;
    this.lastTs = null;
    this.rafId = null;
    this.hoverTargetX = 0;
    this.hoverSmoothX = 0;

    this.skyBuf = new PixelBuffer(W, H);
    this.worldBuf = new PixelBuffer(W, H);
    this.frameBuf = new PixelBuffer(W, H);
    this.imageData = this.ctx.createImageData(W, H);

    this.colWeights = [];
    for (let x = 0; x < W; x++) this.colWeights.push(getBiomeWeights(x / (W - 1)));

    this._buildSkyLayer();
    this._buildStaticWorld();
    this._initParticles();
    this._bindEvents();

    this.renderFrame(0);
    if (!this.paused) this.start();
  }

  _buildSkyLayer() {
    const buf = this.skyBuf;
    for (let x = 0; x < W; x++) {
      const w = this.colWeights[x];
      const cTop = blendProp(w, 'skyTop');
      const cMid = blendProp(w, 'skyMid');
      const cHor = blendProp(w, 'skyHor');

      for (let y = 0; y < H; y++) {
        const ty = clamp(y / 96, 0, 1);
        const rgb = ty < 0.52
          ? lerpColor(cTop, cMid, ty / 0.52)
          : lerpColor(cMid, cHor, (ty - 0.52) / 0.48);

        const b = BAYER4[y & 3][x & 3];
        buf.set(x, y, ditherChannel(rgb[0], b, 6), ditherChannel(rgb[1], b, 6), ditherChannel(rgb[2], b, 6));
      }
    }

    // Square Minecraft Sunset Sun
    const sunX = 334, sunY = 38;
    for (let dy = -17; dy <= 17; dy++) {
      for (let dx = -17; dx <= 17; dx++) {
        const dist = Math.hypot(dx, dy);
        if (dist < 17 && dist > 6) {
          const falloff = 1 - (dist - 6) / 11;
          if (falloff * 0.58 > BAYER4[(sunY + dy) & 3][(sunX + dx) & 3]) {
            buf.set(sunX + dx, sunY + dy, 255, 224, 152, Math.round(falloff * 115));
          }
        }
      }
    }
    buf.rect(sunX - 6, sunY - 6, 12, 12, 255, 232, 162, 210);
    buf.rect(sunX - 5, sunY - 5, 10, 10, 255, 246, 206, 255);
    buf.rect(sunX - 3, sunY - 3, 6, 6, 255, 253, 238, 255);

    // Pixel Crescent Moon
    const moonX = 446, moonY = 19;
    ['  XXXX  ', ' XXXXXX ', 'XXXX    ', 'XXX     ', 'XXX     ', 'XXXX    ', ' XXXXXX ', '  XXXX  '].forEach((row, my) => {
      for (let mx = 0; mx < row.length; mx++) {
        if (row[mx] === 'X') buf.setHex(moonX + mx, moonY + my, mx < 3 ? 0xf6f3ff : 0xdad2f5);
      }
    });
  }

  _buildStaticWorld() {
    const buf = this.worldBuf;
    buf.data.fill(0);

    // 1. Far Voxel Mountains & Badlands Mesas
    for (let x = 0; x < W; x++) {
      const w = this.colWeights[x];
      const qx = Math.floor(x / 3) * 3;
      const hTaiga = 38 + Math.abs(((qx * 0.7) % 36) - 18) * 1.45 + Math.sin(qx * 0.06) * 5;
      const hPlains = 64 + Math.sin(qx * 0.035) * 6 + Math.cos(qx * 0.09) * 3;
      const hCherry = 54 + Math.sin(qx * 0.045 + 1.2) * 8 + Math.cos(qx * 0.11) * 3;
      const hDesert = Math.sin(qx * 0.055) > 0.15 ? 46 : Math.sin(qx * 0.055) > -0.3 ? 58 : 68;
      const hTwilight = 46 + Math.abs(((qx * 0.6) % 28) - 14) * 1.2 + Math.sin(qx * 0.08) * 5;
      const ridgeY = Math.floor(
        (hTaiga * w[0] + hPlains * w[1] + hCherry * w[2] + hDesert * w[3] + hTwilight * w[4]) / 2
      ) * 2;

      const farCol = blendProp(w, 'farMtn');
      const farHi = blendProp(w, 'farMtnHi');
      const horCol = blendProp(w, 'skyHor');
      for (let y = ridgeY; y < H; y++) {
        let col = lerpColor(farCol, horCol, clamp((y - ridgeY) / 48, 0, 1) * 0.28);
        if (w[0] > 0.25 && y < ridgeY + 6 + Math.floor(Math.sin(qx * 0.2) * 2)) col = lerpColor(col, farHi, w[0] * 0.85);
        if (w[3] > 0.25 && (y % 7 === 0 || y % 7 === 1)) col = lerpColor(col, [224, 150, 96], w[3] * 0.55);
        else if (w[3] > 0.25 && y % 11 === 4) col = lerpColor(col, [148, 76, 56], w[3] * 0.45);
        if (y === ridgeY || y === ridgeY + 1) col = lerpColor(col, farHi, 0.35);
        buf.set(x, y, col[0], col[1], col[2], 255);
      }
    }

    // 2. Midground Hills & Distant Silhouettes
    const midHeights = new Int16Array(W);
    for (let x = 0; x < W; x++) {
      const w = this.colWeights[x];
      const qx = Math.floor(x / 2) * 2;
      const midY = Math.floor((72 + Math.sin(qx * 0.032 + 0.5) * 6 + Math.cos(qx * 0.075) * 4) / 2) * 2;
      midHeights[x] = midY;
      const midCol = blendProp(w, 'midHill');
      const midTop = blendProp(w, 'midHillTop');
      for (let y = midY; y < H; y++) {
        const b = BAYER4[y & 3][x & 3];
        const topBlend = y < midY + 2 ? 1 : y < midY + 5 ? (1 - (y - midY - 1) / 4 > b ? 1 : 0) : 0;
        const col = topBlend ? midTop : midCol;
        buf.set(x, y, col[0], col[1], col[2], 255);
      }
    }

    for (let x = 14; x < W - 10; x += 11) {
      if (hash2(x, 77) < 0.42) continue;
      const w = this.colWeights[x];
      if (w[3] > 0.5) continue;
      const my = midHeights[x];
      const silCol = lerpColor(blendProp(w, 'midHill'), blendProp(w, 'midHillTop'), 0.22);
      if (w[0] > 0.45) {
        buf.set(x, my - 5, silCol[0], silCol[1], silCol[2]);
        buf.rect(x - 1, my - 4, 3, 2, silCol[0], silCol[1], silCol[2]);
        buf.rect(x - 2, my - 2, 5, 2, silCol[0], silCol[1], silCol[2]);
      } else {
        const crown = w[2] > 0.45 ? blendProp(w, 'midHillTop') : silCol;
        buf.rect(x - 2, my - 4, 5, 3, crown[0], crown[1], crown[2]);
        buf.rect(x - 1, my - 5, 3, 1, crown[0], crown[1], crown[2]);
        buf.set(x, my - 1, silCol[0], silCol[1], silCol[2]);
      }
    }

    // Midground Iconic Landmarks
    drawTaigaCabin(buf, 52, SURFACE_ROW[7] * TILE + 1);
    drawDesertPyramid(buf, 334, SURFACE_ROW[41] * TILE);

    // 3. Smooth, Cohesive Ground & Underground Cross-Section (calm palette + vertical depth shade)
    for (let col = 0; col < COLS; col++) {
      const topRow = SURFACE_ROW[col];
      const surfType = getColumnSurfaceType(col);

      // Calm Oak Plains water basin (cols 16..20)
      if (col >= 16 && col <= 20) {
        const isEdge = col === 16 || col === 20;
        for (let r = WATER_LEVEL; r < topRow; r++) {
          const wy = r * TILE;
          for (let dy = 0; dy < TILE; dy++) {
            for (let dx = 0; dx < TILE; dx++) {
              const depth = (r - WATER_LEVEL) * TILE + dy;
              const c = depth === 0 ? (isEdge ? 0x9ce2fc : 0x74d2f7) : depth < 4 ? (isEdge ? 0x56bce8 : 0x3ba6dc) : depth < 9 ? 0x2b87c0 : 0x226ea3;
              buf.setHex(col * TILE + dx, wy + dy, c);
            }
          }
        }
      }

      // Smoothly blended underground fill
      for (let py = topRow * TILE; py < H; py++) {
        const row = Math.floor(py / TILE);
        const depth = row - topRow;
        for (let dx = 0; dx < TILE; dx++) {
          const px = col * TILE + dx;
          const rgb = getUndergroundColor(px, py, col, row, depth, surfType);
          buf.set(px, py, rgb[0], rgb[1], rgb[2], 255);
        }
      }

      // Crisp surface turf/snow/sand overhang cap
      drawSurfaceCap(buf, col, topRow, surfType);
    }

    // Subtle, tasteful buried ore glints outside the mineshaft
    drawBuriedOre(buf, 6 * TILE, 14 * TILE, 'iron');
    drawBuriedOre(buf, 11 * TILE, 15 * TILE, 'coal');
    drawBuriedOre(buf, 21 * TILE, 15 * TILE, 'gold');
    drawBuriedOre(buf, 35 * TILE, 14 * TILE, 'emerald');
    drawBuriedOre(buf, 51 * TILE, 14 * TILE, 'amethyst');
    drawBuriedOre(buf, 57 * TILE, 15 * TILE, 'amethyst');

    // 4. Carve the Torch-Lit Underground Mineshaft (beneath Cherry Grove)
    drawUndergroundMineshaft(buf);

    // 5. Foreground Trees, Cacti, Ruins & Speedrun Player Artifacts
    drawSpruceTree(buf, 16, SURFACE_ROW[2] * TILE, 30, true);
    drawSpruceTree(buf, 32, SURFACE_ROW[4] * TILE, 22, true);
    drawSpruceTree(buf, 83, SURFACE_ROW[10] * TILE, 26, true);
    drawSpruceTree(buf, 96, SURFACE_ROW[12] * TILE, 20, false);

    // Taiga speedrun smelting station (furnace + crafting table beside cabin)
    drawFurnaceAndCrafting(buf, 38, SURFACE_ROW[5] * TILE);

    drawOakTree(buf, 114, SURFACE_ROW[14] * TILE, 10, true);
    drawOakTree(buf, 184, SURFACE_ROW[23] * TILE, 11, false);

    drawCherryTree(buf, 212, SURFACE_ROW[26] * TILE, 0.95);
    drawCherryTree(buf, 240, SURFACE_ROW[30] * TILE, 1.12);
    drawCherryTree(buf, 266, SURFACE_ROW[33] * TILE, 0.85);

    drawCactus(buf, 298, SURFACE_ROW[37] * TILE, 15, true, false, true);
    drawCactus(buf, 362, SURFACE_ROW[45] * TILE, 15, true, true, true);
    // Desert Pyramid loot chest cleanly placed on the red-sand ledge beside pyramid
    drawChest(buf, 352, SURFACE_ROW[44] * TILE);

    drawDarkOakTree(buf, 396, SURFACE_ROW[49] * TILE);
    drawRuinedPortal(buf, 424, SURFACE_ROW[53] * TILE);
    // Speedrunner stash chest near Twilight portal
    drawChest(buf, 411, SURFACE_ROW[51] * TILE);
    drawDarkOakTree(buf, 464, SURFACE_ROW[58] * TILE);

    drawFlora(buf);
  }

  _initParticles() {
    this.clouds = [
      { x: 18, y: 14, w: 36, h: 6, speed: 1.8 },
      { x: 108, y: 20, w: 46, h: 7, speed: 2.3 },
      { x: 196, y: 12, w: 40, h: 6, speed: 1.9 },
      { x: 288, y: 22, w: 34, h: 6, speed: 2.5 },
      { x: 374, y: 15, w: 42, h: 6, speed: 2.0 },
      { x: 446, y: 27, w: 28, h: 5, speed: 1.6 },
    ];

    this.snowflakes = Array.from({ length: 18 }, (_, i) => ({
      x: hash2(i, 1) * 112, y: hash2(i, 2) * 92, vx: 1.6 + hash2(i, 3) * 1.4,
      vy: 4.5 + hash2(i, 4) * 3.5, phase: hash2(i, 5) * Math.PI * 2, bright: hash2(i, 6) > 0.45,
    }));
    this.smoke = Array.from({ length: 5 }, (_, i) => ({ offset: i / 5 }));
    this.petals = Array.from({ length: 13 }, (_, i) => ({
      x: 190 + hash2(i, 11) * 96, y: 38 + hash2(i, 12) * 56, vx: 2.2 + hash2(i, 13) * 1.8,
      vy: 3.2 + hash2(i, 14) * 2.4, phase: hash2(i, 15) * Math.PI * 2, light: hash2(i, 16) > 0.45,
    }));
    this.dust = Array.from({ length: 10 }, (_, i) => ({
      x: 288 + hash2(i, 21) * 92, y: 54 + hash2(i, 22) * 44, vx: 3.0 + hash2(i, 23) * 2.5, phase: hash2(i, 24) * Math.PI * 2,
    }));
    this.stars = Array.from({ length: 24 }, (_, i) => ({
      x: Math.floor(372 + hash2(i, 31) * 105), y: Math.floor(5 + hash2(i, 32) * 52),
      phase: hash2(i, 33) * Math.PI * 2, speed: 0.7 + hash2(i, 34) * 0.9, tint: hash2(i, 35) > 0.7 ? 0xd9c8ff : 0xf4f6ff,
    }));
    this.fireflies = Array.from({ length: 9 }, (_, i) => ({
      bx: 388 + hash2(i, 41) * 84, by: 64 + hash2(i, 42) * 28,
      rx: 4 + hash2(i, 43) * 5, ry: 2 + hash2(i, 44) * 3,
      speed: 0.45 + hash2(i, 45) * 0.4, phase: hash2(i, 46) * Math.PI * 2,
    }));
    this.portalSparks = Array.from({ length: 5 }, (_, i) => ({
      offset: i / 5, ox: 4 + hash2(i, 51) * 8, drift: (hash2(i, 52) - 0.5) * 7,
    }));
  }

  _bindEvents() {
    this._onPointerMove = (e) => {
      if (!this.interactive) return;
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width) return;
      this.hoverTargetX = clamp(((e.clientX - rect.left) / rect.width - 0.5) * 2, -1, 1);
    };
    this._onPointerLeave = () => { this.hoverTargetX = 0; };
    this.canvas.addEventListener('pointermove', this._onPointerMove, { passive: true });
    this.canvas.addEventListener('pointerleave', this._onPointerLeave, { passive: true });
  }

  setMotion(mode) {
    this.motion = mode;
    if (mode === 'still') this.renderFrame(this.time);
  }

  setPaused(paused) {
    this.paused = Boolean(paused);
    if (this.paused) {
      if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = null; }
      this.lastTs = null;
    } else {
      this.start();
    }
  }

  start() {
    if (this.rafId) return;
    this.paused = false;
    const tick = (ts) => {
      if (this.paused) return;
      if (this.lastTs === null) this.lastTs = ts;
      const dt = Math.min((ts - this.lastTs) / 1000, 0.1);
      this.lastTs = ts;
      const speedMult = this.motion === 'still' ? 0 : this.motion === 'breezy' ? 1.85 : 1.0;
      this.time += dt * speedMult;
      this.hoverSmoothX += (this.hoverTargetX - this.hoverSmoothX) * Math.min(1, dt * 4);
      this.renderFrame(this.time);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  destroy() {
    this.setPaused(true);
    this.canvas.removeEventListener('pointermove', this._onPointerMove);
    this.canvas.removeEventListener('pointerleave', this._onPointerLeave);
  }

  renderFrame(t) {
    const frame = this.frameBuf;
    frame.copyFrom(this.skyBuf);

    // 1. Subtle pixel aurora in Taiga dawn sky
    for (let x = 8; x < 104; x++) {
      const env = Math.sin(((x - 8) / 96) * Math.PI);
      const waveY = Math.round(13 + Math.sin(x * 0.08 + t * 0.35) * 3);
      const shimmer = 0.6 + 0.4 * Math.sin(x * 0.14 - t * 0.48);
      for (let dy = 0; dy < 9; dy++) {
        const py = waveY + dy;
        const strength = env * (1 - Math.abs(dy - 3) / 6) * shimmer;
        if (strength > BAYER4[py & 3][x & 3] * 0.92) {
          frame.set(x, py, 142, 238, 214, Math.round(strength * 96));
        }
      }
    }

    // 2. Twinkling Twilight Stars
    for (const st of this.stars) {
      const alpha = Math.round(clamp(this.colWeights[st.x][4] * 1.4, 0, 1) * (0.45 + 0.55 * Math.sin(t * st.speed + st.phase)) * 235);
      if (alpha > 32) frame.setHex(st.x, st.y, st.tint, alpha);
    }

    // 3. Slow-drifting biome-tinted clouds
    const parallax = Math.round(this.hoverSmoothX * 2);
    for (const cl of this.clouds) {
      const cx = Math.round(((cl.x + t * cl.speed) % (W + cl.w + 16)) - cl.w - 8) + parallax;
      const w = this.colWeights[clamp(cx + (cl.w >> 1), 0, W - 1)];
      const topC = blendProp(w, 'cloudTop'), botC = blendProp(w, 'cloudBot');
      for (let dy = 0; dy < cl.h; dy++) {
        const inset = dy === 0 ? 4 : dy === 1 ? 2 : 0;
        const isBottom = dy >= cl.h - 2;
        const c = isBottom ? botC : topC, a = isBottom ? 205 : 232;
        for (let px = cx + inset; px < cx + cl.w - inset; px++) frame.set(px, cl.y + dy, c[0], c[1], c[2], a);
      }
    }

    // 4. Composite pre-rendered static world & mineshaft
    const src = this.worldBuf.data, dst = frame.data;
    for (let i = 0; i < src.length; i += 4) {
      if (src[i + 3] !== 0) {
        dst[i] = src[i]; dst[i + 1] = src[i + 1]; dst[i + 2] = src[i + 2]; dst[i + 3] = 255;
      }
    }

    // 5a. Taiga cabin window glow, chimney smoke & smelting furnace ember
    const cabinY = SURFACE_ROW[7] * TILE + 1;
    const flicker = 0.72 + 0.28 * Math.sin(t * 2.4);
    frame.rect(59, cabinY - 9, 6, 5, 255, 198, 96, Math.round(42 * flicker));
    frame.rectHex(60, cabinY - 8, 4, 3, 0xffd06e);
    frame.rectHex(61, cabinY - 7, 2, 1, 0xfff3be);

    // Lit furnace firebox beside cabin (x=38)
    const furY = SURFACE_ROW[5] * TILE;
    const furPulse = 0.7 + 0.3 * Math.sin(t * 3.1 + 0.8);
    frame.rect(38, furY - 3, 6, 4, 255, 138, 46, Math.round(35 * furPulse));
    frame.rectHex(39, furY - 2, 4, 2, 0xff8c2b);
    frame.rectHex(40, furY - 2, 2, 1, 0xffe478);

    for (const sm of this.smoke) {
      const life = (t * 0.14 + sm.offset) % 1;
      const sx = Math.round(64 + life * 6 + Math.sin(life * 5 + t) * 1.2);
      const sy = Math.round(cabinY - 18 - life * 16);
      const a = Math.round((1 - life) * 150);
      frame.set(sx, sy, 224, 232, 240, a);
      if (life > 0.35 && life < 0.8) frame.set(sx + 1, sy, 210, 220, 232, Math.round(a * 0.6));
    }

    // 5b. Oak Plains stream shimmer + Wooden Speedrun Boat with tiny player!
    const waterY = WATER_LEVEL * TILE;
    for (let i = 0; i < 6; i++) {
      const gx = 130 + ((i * 7 + Math.floor(t * 2.2)) % 36), gy = waterY + (i % 3) * 2;
      const pulse = Math.sin(t * 1.8 + i * 1.7);
      if (pulse > 0.15) {
        frame.setHex(gx, gy, 0xc8f2ff, Math.round(pulse * 195));
        frame.setHex(gx + 1, gy, 0x9de4fc, Math.round(pulse * 135));
      }
    }
    // Wooden boat gently bobbing on the Plains stream
    const boatX = 148;
    const boatBob = Math.sin(t * 1.5) > 0.35 ? 1 : 0;
    const boatY = waterY + boatBob;
    // Tiny Alex seated in boat (head + upper torso peeking above hull)
    frame.rectHex(boatX - 1, boatY - 6, 3, 3, 0xd8a884);
    frame.rectHex(boatX - 1, boatY - 6, 3, 1, 0xc96b2c);
    frame.setHex(boatX + 1, boatY - 5, 0x242028);
    frame.rectHex(boatX - 1, boatY - 3, 3, 2, 0x62a844);
    // Oak boat hull
    frame.rectHex(boatX - 5, boatY - 2, 11, 2, 0x9c6e3b);
    frame.rectHex(boatX - 4, boatY, 9, 1, 0x734e28);
    frame.rectHex(boatX - 3, boatY - 2, 7, 1, 0x614120); // interior

    // 5c. Plains bee & grazing sheep
    const beeX = Math.round(115 + Math.sin(t * 0.65) * 6);
    const beeY = Math.round(SURFACE_ROW[14] * TILE - 11 + Math.sin(t * 2.6) * 1.5);
    frame.setHex(beeX, beeY - (Math.floor(t * 12) % 2 === 0 ? 1 : 0), 0xe8f6ff, 215);
    frame.setHex(beeX - 1, beeY, 0xf7cf3b); frame.setHex(beeX, beeY, 0x3b2c1d); frame.setHex(beeX + 1, beeY, 0xf7cf3b);
    frame.setHex(beeX - 1, beeY + 1, 0x3b2c1d); frame.setHex(beeX, beeY + 1, 0xd4a422); frame.setHex(beeX + 1, beeY + 1, 0x3b2c1d);

    const sheepX = 174, sheepY = SURFACE_ROW[22] * TILE;
    const headY = Math.sin(t * 0.45) > 0.65 ? sheepY - 3 : sheepY - 4;
    frame.setHex(sheepX, sheepY - 1, 0xb8967c); frame.setHex(sheepX + 3, sheepY - 1, 0xa8866c);
    frame.rectHex(sheepX - 1, sheepY - 4, 5, 3, 0xf4f6f8);
    frame.rectHex(sheepX - 1, sheepY - 2, 5, 1, 0xd8dee6);
    frame.rectHex(sheepX - 3, headY, 2, 2, 0xd4b69e);
    frame.setHex(sheepX - 3, headY, 0x3a3230);

    // 5d. UNDERGROUND MINESHAFT: Warm flickering torch + Mining Player + Bobbing Diamond Drop!
    const torchX = MINE_X0 + 36;
    const torchY = MINE_Y0 + 7;
    const torchPulse = 0.78 + 0.22 * Math.sin(t * 2.7 + 0.5);
    // Warm dithered torchlight radius inside mineshaft
    for (let dy = -11; dy <= 11; dy++) {
      for (let dx = -16; dx <= 16; dx++) {
        const px = torchX + dx, py = torchY + dy;
        if (px < MINE_X0 || px > MINE_X1 + 2 || py < MINE_Y0 || py > MINE_Y1) continue;
        const dist = Math.hypot(dx * 0.85, dy);
        if (dist < 14) {
          const falloff = (1 - dist / 14) * torchPulse;
          if (falloff * 0.72 > BAYER4[py & 3][px & 3] * 0.85) {
            frame.set(px, py, 255, 184, 84, Math.round(falloff * 74));
          }
        }
      }
    }
    // Torch flame pixel
    frame.setHex(torchX, torchY, 0xffae38);
    frame.setHex(torchX, torchY - 1, 0xfff099);

    // Mining Player standing in tunnel facing right toward the diamond ore vein
    const minerX = MINE_X1 - 6;
    const minerFeetY = MINE_Y1 + 1;
    const swingCycle = (t * 0.9) % 1; // calm ~1.1s swing cycle
    const isStriking = swingCycle > 0.62 && swingCycle < 0.86;
    drawMiniPlayer(frame, minerX, minerFeetY, 1, 'steve', isStriking);

    // Tiny Pixel Iron/Diamond Pickaxe held by miner (subtle 2-position swing)
    if (isStriking) {
      // Swinging forward into the diamond ore wall
      frame.setHex(minerX + 3, minerFeetY - 5, 0x8c6239);
      frame.setHex(minerX + 4, minerFeetY - 6, 0x8c6239);
      frame.setHex(minerX + 5, minerFeetY - 7, 0x5ceae4);
      frame.setHex(minerX + 6, minerFeetY - 6, 0x3ac9c4);
      frame.setHex(minerX + 6, minerFeetY - 5, 0x2da8a6);
      // Tiny subtle mining chip spark on impact
      if (swingCycle > 0.68 && swingCycle < 0.80) {
        frame.setHex(MINE_X1 + 1, minerFeetY - 7, 0xb8fffc, 220);
        frame.setHex(MINE_X1, minerFeetY - 4, 0x8b92a6, 180);
      }
    } else {
      // Resting / raised slightly back
      frame.setHex(minerX + 3, minerFeetY - 6, 0x8c6239);
      frame.setHex(minerX + 4, minerFeetY - 7, 0x8c6239);
      frame.setHex(minerX + 3, minerFeetY - 8, 0x5ceae4);
      frame.setHex(minerX + 4, minerFeetY - 8, 0x3ac9c4);
      frame.setHex(minerX + 5, minerFeetY - 7, 0x2da8a6);
    }

    // Tiny floating Diamond pickup bobbing gently behind the miner (Any-Item speedrun detail!)
    const itemBob1 = Math.round(Math.sin(t * 2.2) * 1);
    drawFloatingItem(frame, MINE_X0 + 28, MINE_Y1 - 4 + itemBob1, 'diamond');

    // 5e. GOLDEN MESA: Speedrunner outside Desert Pyramid + Slow-Rising Eye of Ender + Golden Apple drop!
    const desertPlayerX = 319;
    const desertFeetY = SURFACE_ROW[40] * TILE;
    const eyeCycle = (t * 0.11) % 1; // gentle ~9s cycle (calm, poetic)
    const eyeActive = eyeCycle < 0.58;
    const eyeT = eyeCycle / 0.58;
    drawMiniPlayer(frame, desertPlayerX, desertFeetY, 1, 'steve', eyeActive && eyeT < 0.14);

    // Single subtle Eye of Ender arcing gently upward toward the Twilight portal
    if (eyeActive) {
      const ex = Math.round(desertPlayerX + 3 + eyeT * 52);
      const ey = Math.round(desertFeetY - 8 - Math.sin(eyeT * Math.PI * 0.72) * 40 - eyeT * 10);
      const fade = smoothstep(0, 0.08, eyeT) * (1 - smoothstep(0.76, 1.0, eyeT));
      const a = Math.round(fade * 245);
      if (a > 24) {
        // Soft teal halo
        frame.set(ex - 1, ey, 64, 218, 178, Math.round(a * 0.45));
        frame.set(ex + 2, ey, 64, 218, 178, Math.round(a * 0.45));
        frame.set(ex, ey - 1, 64, 218, 178, Math.round(a * 0.45));
        frame.set(ex, ey + 2, 64, 218, 178, Math.round(a * 0.45));
        // Crisp 2x2 Eye of Ender core
        frame.setHex(ex, ey, 0x9effdf, a);
        frame.setHex(ex + 1, ey, 0x36c49e, a);
        frame.setHex(ex, ey + 1, 0x2aa384, a);
        frame.setHex(ex + 1, ey + 1, 0x164a46, a);
        // 1px trailing sparkle slightly behind
        frame.set(ex - 4, ey + 3, 130, 245, 210, Math.round(a * 0.4));
      }
    }

    // Tiny Golden Apple floating above the Desert Pyramid loot chest
    const itemBob2 = Math.round(Math.sin(t * 2.1 + 1.4) * 1);
    drawFloatingItem(frame, 355, SURFACE_ROW[44] * TILE - 9 + itemBob2, 'gapple');

    // 5f. TWILIGHT RUINS: Gold-Helmet Speedrunner + Ender Pearl drop + Portal Shimmer + Lava Pulse
    const twPlayerX = 419;
    const twFeetY = SURFACE_ROW[52] * TILE;
    drawMiniPlayer(frame, twPlayerX, twFeetY, 1, 'gold', false);

    // Tiny Ender Pearl bobbing softly over the Twilight stash chest
    const itemBob3 = Math.round(Math.sin(t * 2.0 + 2.7) * 1);
    drawFloatingItem(frame, 414, SURFACE_ROW[51] * TILE - 9 + itemBob3, 'pearl');

    // Ruined Nether Portal swirl & subtle lava glow
    const portalX = 424, portalGroundY = SURFACE_ROW[53] * TILE, portalTop = portalGroundY - 21;
    for (let py = portalTop; py < portalGroundY - 5; py++) {
      for (let px = portalX + 3; px < portalX + 13; px++) {
        const swirl = Math.sin(py * 0.45 - t * 1.6 + Math.sin(px * 0.5 + t * 0.9));
        const b = BAYER4[py & 3][px & 3];
        let r = 132, g = 56, bl = 216, a = 150;
        if (swirl > 0.35 + (b - 0.5) * 0.4) { r = 196; g = 118; bl = 255; a = 195; }
        else if (swirl < -0.35 + (b - 0.5) * 0.4) { r = 92; g = 34; bl = 168; a = 135; }
        frame.set(px, py, r, g, bl, a);
      }
    }
    const portalPulse = 0.78 + 0.22 * Math.sin(t * 1.5);
    for (let dy = -3; dy < 19; dy++) {
      for (let dx = -3; dx < 19; dx++) {
        if (dx >= 0 && dx < 16 && dy >= 0 && dy < 16) continue;
        if (((portalX + dx + portalTop + dy) & 1) === 0) {
          frame.set(portalX + dx, portalTop + dy, 168, 86, 245, Math.round(24 * portalPulse));
        }
      }
    }
    // Subtle bucket-cast lava pool glow
    const lavaPulse = 0.75 + 0.25 * Math.sin(t * 2.2);
    frame.rect(portalX + 18, portalGroundY - 2, 4, 2, 255, 130, 36, Math.round(130 * lavaPulse));
    frame.setHex(portalX + 19 + (Math.floor(t * 1.5) % 2), portalGroundY - 1, 0xffdf70);

    // Hanging lantern warm halo
    const lx = portalX - 5, ly = portalGroundY - 9, lanPulse = 0.75 + 0.25 * Math.sin(t * 2.1 + 1.1);
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const d = Math.hypot(dx, dy);
        if (d > 1 && d <= 3.2) frame.set(lx + dx, ly + dy, 255, 200, 96, Math.round((1 - d / 3.5) * 75 * lanPulse));
      }
    }

    // 6. Ambient Biome Particles
    for (const sf of this.snowflakes) {
      const px = Math.round((sf.x + t * sf.vx + Math.sin(t * 0.9 + sf.phase) * 2.5) % 114);
      const py = Math.round((sf.y + t * sf.vy) % 94);
      const a = Math.round((sf.bright ? 220 : 160) * (1 - smoothstep(82, 112, px)));
      if (a > 20) frame.set(px, py, 244, 250, 255, a);
    }
    for (const pt of this.petals) {
      const px = Math.round(190 + ((pt.x - 190 + t * pt.vx + Math.sin(t * 1.1 + pt.phase) * 3) % 96));
      const py = Math.round(36 + ((pt.y - 36 + t * pt.vy) % 62));
      const a = Math.round(215 * smoothstep(190, 206, px) * (1 - smoothstep(268, 286, px)));
      if (a > 20) frame.setHex(px, py, pt.light ? 0xffd9eb : 0xf49ec6, a);
    }
    for (const dm of this.dust) {
      const px = Math.round(288 + ((dm.x - 288 + t * dm.vx) % 96));
      const py = Math.round(dm.y + Math.sin(t * 0.8 + dm.phase) * 2);
      const a = Math.round(115 * smoothstep(288, 306, px) * (1 - smoothstep(366, 384, px)));
      if (a > 16) frame.set(px, py, 255, 224, 152, a);
    }
    for (const ff of this.fireflies) {
      const px = Math.round(ff.bx + Math.sin(t * ff.speed + ff.phase) * ff.rx);
      const py = Math.round(ff.by + Math.cos(t * ff.speed * 1.3 + ff.phase) * ff.ry);
      const a = Math.round((0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * 1.9 + ff.phase * 2), 2)) * 245);
      if (a > 30) {
        frame.set(px, py, 232, 255, 132, a);
        const ha = Math.round(a * 0.28);
        frame.set(px - 1, py, 168, 224, 96, ha); frame.set(px + 1, py, 168, 224, 96, ha);
        frame.set(px, py - 1, 168, 224, 96, ha); frame.set(px, py + 1, 168, 224, 96, ha);
      }
    }
    for (const sp of this.portalSparks) {
      const life = (t * 0.22 + sp.offset) % 1;
      const a = Math.round(Math.sin(life * Math.PI) * 210);
      if (a > 20) frame.set(Math.round(portalX + sp.ox + life * sp.drift), Math.round(portalGroundY - 8 - life * 18), 214, 146, 255, a);
    }

    this.imageData.data.set(frame.data);
    this.ctx.putImageData(this.imageData, 0, 0);
  }
}

MinecraftBiomeBanner.WIDTH = W;
MinecraftBiomeBanner.HEIGHT = H;
MinecraftBiomeBanner.BIOMES = BIOMES.map((b) => b.name);

export default MinecraftBiomeBanner;
