/**
 * Pure, deterministic procedural PBR texture generator (no DOM, no WebGL, no downloads).
 *
 * Every surface is defined over one seamless tile in [0, 1)² and baked into three square,
 * power-of-two RGBA8 buffers:
 *  - `albedo`: sRGB-encoded colour detail (mostly luminance; the material colour tints it)
 *  - `normal`: tangent-space OpenGL normal map derived from the height field
 *  - `orm`: R = micro-cavity AO when requested (255 otherwise), G = roughness, B = metalness (three.js channel convention)
 *
 * `materials.ts` turns these buffers into cached `THREE.DataTexture`s. Keep this module free
 * of three.js imports so it stays trivially unit-testable.
 */
import { clamp01, hash2, mix, smoothstep, tileableFbm } from "./noise.js";
import * as furnishing from "./surfaces-furnishing.js";
import * as outdoor from "./surfaces-outdoor.js";

export const SURFACE_KINDS = [
  "varnishedWood",
  "woodFloor",
  "wallpaper",
  "plaster",
  "redBrick",
  "brass",
  "wroughtIron",
  "pierPlanks",
  "concrete",
  "paintedTimber",
  "rug",
  "rock",
  "foliage",
  "copper",
  "waterNormal",
  // Interior furnishing kinds (Phase 3b; names are a contract with tools/blender).
  "bookSpines",
  "paintingLandscape",
  "paintingPortrait",
  "paintingSeascape",
  "leather",
  "velvet",
  "linen",
  "porcelain",
  "castIron",
  "tile",
  "sootBrick",
  // Outdoor kinds for the next landmarks.
  "grass",
  "sand",
  "asphalt",
  "stucco",
  "rustedSteel",
  // Phase 4c outdoor look: tree bark, dressed stone setts, alpha-cutout leaf sprays.
  "bark",
  "paving",
  "foliageCard",
  // Geometry spec A4: horizontal lap siding (0.15 m laps) for timber sheds and houses.
  "siding",
  // Wayfarer vehicle (docs/13): smooth automotive paint, no grain.
  "carPaint",
] as const;

export type SurfaceKind = (typeof SURFACE_KINDS)[number];

/**
 * How a surface expects its UVs:
 *  - `world`: 1 UV unit = 1 m (world-UV pass / Blender box projection); tiles both ways.
 *  - `meshRow`: the mesh's own UVs; U repeats with 1.0 = 1 m, V 0..1 spans one row (clamped).
 *  - `meshCanvas`: the mesh's own UVs, 0..1 across the quad, clamped both ways (never tiled).
 * Mesh-UV surfaces are never rewritten by the world-UV pass.
 */
export type SurfaceUvMode = "world" | "meshRow" | "meshCanvas";

export interface SurfaceSpec {
  /** UV convention (defaults to `world`). */
  readonly uv?: SurfaceUvMode;
  /** World size of one texture tile in meters, [u, v]. */
  readonly tileMeters: readonly [u: number, v: number];
  /** Default material colour (sRGB hex) multiplied with the albedo detail. */
  readonly baseColor: string;
  /** Fallback roughness/metalness when the roughness-metalness map is skipped (Mobile). */
  readonly roughness: number;
  readonly metalness: number;
  /** Physical relief depth of the height field, in meters (drives normal-map slope). */
  readonly reliefMeters: number;
  /** Fixed generator seed so every build produces identical pixels. */
  readonly seed: number;
  /** The albedo alpha channel carries a cutout mask (alpha-tested, double-sided material). */
  readonly cutout?: boolean;
}

export const SURFACE_SPECS: Readonly<Record<SurfaceKind, SurfaceSpec>> = {
  varnishedWood: { tileMeters: [1, 1], baseColor: "#5a2a16", roughness: 0.38, metalness: 0, reliefMeters: 0.0008, seed: 11 },
  woodFloor: { tileMeters: [2, 1.2], baseColor: "#6a3a1e", roughness: 0.48, metalness: 0, reliefMeters: 0.0008, seed: 23 },
  wallpaper: { tileMeters: [0.9, 0.9], baseColor: "#7a4a3a", roughness: 0.7, metalness: 0, reliefMeters: 0.0003, seed: 37 },
  plaster: { tileMeters: [2, 2], baseColor: "#cdbfae", roughness: 0.88, metalness: 0, reliefMeters: 0.002, seed: 41 },
  // 6 stretchers x 12 courses: brick 0.215 m, course 0.075 m at 1 UV = 1 m.
  redBrick: { tileMeters: [1.29, 0.9], baseColor: "#ffffff", roughness: 0.86, metalness: 0, reliefMeters: 0.01, seed: 53 },
  brass: { tileMeters: [0.5, 0.5], baseColor: "#c9a043", roughness: 0.3, metalness: 1, reliefMeters: 0.0002, seed: 67 },
  wroughtIron: { tileMeters: [0.5, 0.5], baseColor: "#3a3634", roughness: 0.6, metalness: 0.8, reliefMeters: 0.0015, seed: 71 },
  pierPlanks: { tileMeters: [2.4, 1.2], baseColor: "#8a7660", roughness: 0.86, metalness: 0, reliefMeters: 0.006, seed: 83 },
  concrete: { tileMeters: [1, 1], baseColor: "#8c8a85", roughness: 0.9, metalness: 0, reliefMeters: 0.0025, seed: 97 },
  paintedTimber: { tileMeters: [1.2, 1.2], baseColor: "#e8dcc4", roughness: 0.58, metalness: 0, reliefMeters: 0.0006, seed: 101 },
  rug: { tileMeters: [0.6, 0.6], baseColor: "#ffffff", roughness: 0.95, metalness: 0, reliefMeters: 0.0012, seed: 113 },
  rock: { tileMeters: [4, 4], baseColor: "#5c5f5a", roughness: 0.9, metalness: 0, reliefMeters: 0.035, seed: 131 },
  foliage: { tileMeters: [1.5, 1.5], baseColor: "#33503c", roughness: 0.92, metalness: 0, reliefMeters: 0.02, seed: 137 },
  copper: { tileMeters: [0.6, 0.6], baseColor: "#ffffff", roughness: 0.4, metalness: 1, reliefMeters: 0.0004, seed: 139 },
  waterNormal: { tileMeters: [8, 8], baseColor: "#ffffff", roughness: 0.1, metalness: 0, reliefMeters: 0.12, seed: 127 },
  // Mesh-UV kinds: tileMeters stays [1, 1] so texture.repeat is 1 and the mesh UVs map directly.
  bookSpines: { uv: "meshRow", tileMeters: [1, 1], baseColor: "#ffffff", roughness: 0.72, metalness: 0, reliefMeters: 0.004, seed: 151 },
  paintingLandscape: { uv: "meshCanvas", tileMeters: [1, 1], baseColor: "#ffffff", roughness: 0.42, metalness: 0, reliefMeters: 0.0005, seed: 157 },
  paintingPortrait: { uv: "meshCanvas", tileMeters: [1, 1], baseColor: "#ffffff", roughness: 0.42, metalness: 0, reliefMeters: 0.0005, seed: 163 },
  paintingSeascape: { uv: "meshCanvas", tileMeters: [1, 1], baseColor: "#ffffff", roughness: 0.42, metalness: 0, reliefMeters: 0.0005, seed: 167 },
  leather: { tileMeters: [0.5, 0.5], baseColor: "#5e3624", roughness: 0.55, metalness: 0, reliefMeters: 0.0004, seed: 173 },
  velvet: { tileMeters: [0.8, 0.8], baseColor: "#5a1f2a", roughness: 0.95, metalness: 0, reliefMeters: 0.0002, seed: 179 },
  linen: { tileMeters: [0.25, 0.25], baseColor: "#ddd5c4", roughness: 0.86, metalness: 0, reliefMeters: 0.00025, seed: 181 },
  porcelain: { tileMeters: [1, 1], baseColor: "#f1efe8", roughness: 0.08, metalness: 0, reliefMeters: 0.0001, seed: 191 },
  castIron: { tileMeters: [0.6, 0.6], baseColor: "#3a3735", roughness: 0.62, metalness: 0.55, reliefMeters: 0.0006, seed: 193 },
  tile: { tileMeters: [0.4, 0.4], baseColor: "#e9e5da", roughness: 0.14, metalness: 0, reliefMeters: 0.0015, seed: 197 },
  sootBrick: { tileMeters: [0.9, 0.6], baseColor: "#ffffff", roughness: 0.9, metalness: 0, reliefMeters: 0.012, seed: 199 },
  grass: { tileMeters: [3, 3], baseColor: "#56703a", roughness: 0.92, metalness: 0, reliefMeters: 0.012, seed: 211 },
  sand: { tileMeters: [2, 2], baseColor: "#c9b48c", roughness: 0.95, metalness: 0, reliefMeters: 0.004, seed: 223 },
  asphalt: { tileMeters: [3, 3], baseColor: "#3d3c3a", roughness: 0.9, metalness: 0, reliefMeters: 0.003, seed: 227 },
  stucco: { tileMeters: [1.5, 1.5], baseColor: "#d6c9ae", roughness: 0.92, metalness: 0, reliefMeters: 0.003, seed: 229 },
  rustedSteel: { tileMeters: [1, 1], baseColor: "#ffffff", roughness: 0.7, metalness: 0.5, reliefMeters: 0.002, seed: 233 },
  bark: { tileMeters: [1.2, 1.8], baseColor: "#5a4a3c", roughness: 0.94, metalness: 0, reliefMeters: 0.014, seed: 239 },
  paving: { tileMeters: [2.4, 2.4], baseColor: "#8d887e", roughness: 0.88, metalness: 0, reliefMeters: 0.008, seed: 241 },
  // One leaf spray per quad: mesh UVs 0..1, alpha cutout (see `SurfaceTextureData.cutout`).
  // 8 laps of 0.15 m and one 2.4 m board length per tile; V is up on walls, so each lap's thick lower edge shades the lap below.
  siding: { tileMeters: [2.4, 1.2], baseColor: "#8a9a8a", roughness: 0.62, metalness: 0, reliefMeters: 0.012, seed: 257 },
  // Glossy body paint for vehicles: near-flat albedo, a faint orange-peel ripple, roughness about 0.30.
  carPaint: { tileMeters: [1, 1], baseColor: "#ece9e2", roughness: 0.3, metalness: 0, reliefMeters: 0.00006, seed: 263 },
  foliageCard: { uv: "meshCanvas", cutout: true, tileMeters: [1, 1], baseColor: "#4e6a3a", roughness: 0.82, metalness: 0, reliefMeters: 0.004, seed: 251 },
};

/** UV convention of a surface (see `SurfaceUvMode`). */
export function surfaceUvMode(kind: SurfaceKind): SurfaceUvMode {
  return SURFACE_SPECS[kind].uv ?? "world";
}

export interface SurfaceTextureData {
  readonly kind: SurfaceKind;
  readonly size: number;
  readonly albedo: Uint8Array;
  readonly normal: Uint8Array;
  readonly orm: Uint8Array;
}

/** Per-texel sample written by a surface function (reused object, no per-pixel allocation). */
export interface Texel {
  r: number;
  g: number;
  b: number;
  height: number;
  roughness: number;
  metalness: number;
  /** Cutout coverage in [0, 1] (cutout kinds only; reset to 1 before every texel). */
  alpha?: number;
}

export type SurfaceFn = (x: number, y: number, seed: number, out: Texel) => void;

function setGrey(out: Texel, lum: number, warmth = 0): void {
  out.r = lum * (1 + warmth * 0.06);
  out.g = lum;
  out.b = lum * (1 - warmth * 0.08);
}

const varnishedWood: SurfaceFn = (x, y, seed, out) => {
  const grain = tileableFbm(x, y, 2, 24, 4, seed);
  const warp = tileableFbm(x, y, 3, 6, 3, seed + 7);
  const rings = 0.5 + 0.5 * Math.sin((y * 36 + warp * 5) * Math.PI * 2);
  const ring3 = rings * rings * rings;
  setGrey(out, 0.8 + 0.12 * grain + 0.08 * ring3, 0.15);
  out.height = grain * 0.6 + ring3 * 0.4;
  out.roughness = 0.3 + 0.14 * tileableFbm(x, y, 4, 4, 3, seed + 13);
  out.metalness = 0;
};

const woodFloor: SurfaceFn = (x, y, seed, out) => {
  const rows = 8;
  const rowF = y * rows;
  const row = Math.floor(rowF);
  const inRow = rowF - row;
  const offset = hash2(row, 0, seed);
  const boardF = (x + offset) * 2; // two boards per tile length
  const board = Math.floor(boardF);
  const inBoard = boardF - board;
  const boardTone = hash2(row, ((board % 2) + 2) % 2, seed + 3);
  const grain = tileableFbm(x, y, 2, 48, 4, seed + row * 17);
  const figure = 0.5 + 0.5 * Math.sin((y * 48 + tileableFbm(x, y, 4, 8, 2, seed + 5) * 3) * Math.PI * 2);
  // Hairline joints (~2 mm) and gentle board-to-board variation: no "barcode" at grazing angles.
  const seamY = smoothstep(0, 0.012, inRow) * smoothstep(0, 0.012, 1 - inRow);
  const seamX = smoothstep(0, 0.004, inBoard) * smoothstep(0, 0.004, 1 - inBoard);
  const seam = seamY * seamX;
  const lum = (0.8 + 0.08 * boardTone + 0.09 * grain + 0.03 * figure) * mix(0.62, 1, seam);
  setGrey(out, lum, 0.15);
  out.height = seam * 0.8 + grain * 0.2;
  out.roughness = mix(0.7, 0.4 + 0.12 * grain, seam);
  out.metalness = 0;
};

const pierPlanks: SurfaceFn = (x, y, seed, out) => {
  const rows = 6;
  const rowF = y * rows;
  const row = Math.floor(rowF);
  const inRow = rowF - row;
  const offset = hash2(row, 0, seed);
  const boardF = x + offset; // one board per tile length
  const inBoard = boardF - Math.floor(boardF);
  const tone = hash2(row, 1, seed + 9);
  const grain = tileableFbm(x, y, 3, 36, 5, seed + row * 13);
  const weather = tileableFbm(x, y, 4, 4, 4, seed + 31);
  const crack = smoothstep(0.82, 0.9, tileableFbm(x, y, 6, 72, 3, seed + 51));
  const gap = smoothstep(0, 0.07, inRow) * smoothstep(0, 0.07, 1 - inRow);
  const butt = smoothstep(0, 0.006, inBoard) * smoothstep(0, 0.006, 1 - inBoard);
  const solid = gap * butt;
  // Galvanized nail heads near each board end.
  const nailU = Math.min(inBoard, 1 - inBoard) * 2.4; // meters along board (tile is 2.4m)
  const nailV = Math.abs(inRow - 0.5) * 0.2; // meters across board
  const nail = 1 - smoothstep(0.004, 0.008, Math.hypot(nailU - 0.05, Math.min(Math.abs(nailV - 0.05), nailV + 0.05)));
  let lum = (0.62 + 0.18 * tone + 0.16 * grain - 0.12 * weather) * (1 - crack * 0.45);
  lum = mix(0.12, lum, solid);
  out.r = mix(lum, 0.55, nail * 0.7);
  out.g = mix(lum * 0.97, 0.56, nail * 0.7);
  out.b = mix(lum * 0.9, 0.58, nail * 0.7);
  out.height = solid * (0.75 + 0.25 * grain - 0.4 * crack);
  out.roughness = mix(0.95, 0.78 + 0.15 * weather, solid) * (1 - nail * 0.4);
  out.metalness = nail * 0.8;
};

const wallpaper: SurfaceFn = (x, y, seed, out) => {
  // Half-drop damask: 2 × 2 motifs per tile.
  const cellsX = 2;
  const cellsY = 2;
  const cx = x * cellsX;
  const col = Math.floor(cx);
  const cy = y * cellsY + (col % 2) * 0.5;
  const lx = (cx - col) * 2 - 1;
  const ly = (cy - Math.floor(cy)) * 2 - 1;
  const angle = Math.atan2(ly, lx * 1.35);
  const radius = Math.hypot(lx * 1.35, ly);
  const petals = 0.5 + 0.5 * Math.cos(angle * 6);
  const lobe = 0.38 + 0.2 * petals + 0.06 * Math.cos(angle * 2);
  const motif = 1 - smoothstep(lobe - 0.04, lobe + 0.02, radius);
  const ring = 1 - smoothstep(0.02, 0.05, Math.abs(radius - 0.72));
  const stripe = 1 - smoothstep(0.015, 0.03, Math.abs(lx));
  const fibre = tileableFbm(x, y, 64, 64, 2, seed);
  const pattern = Math.max(motif, ring * 0.6, stripe * 0.25 * (1 - motif));
  // Subtle damask: tiny value change, read mainly as a satin sheen on the motif.
  setGrey(out, (0.96 - 0.035 * pattern) * (0.985 + 0.02 * fibre), 0.1);
  out.height = pattern * 0.6 + fibre * 0.4;
  out.roughness = mix(0.82, 0.5, pattern);
  out.metalness = 0;
};

const plaster: SurfaceFn = (x, y, seed, out) => {
  const low = tileableFbm(x, y, 3, 3, 4, seed);
  const fine = tileableFbm(x, y, 48, 48, 3, seed + 5);
  const trowel = tileableFbm(x, y, 8, 5, 3, seed + 9);
  setGrey(out, 0.86 + 0.08 * low + 0.05 * fine, 0.25);
  out.height = 0.5 * fine + 0.5 * trowel;
  out.roughness = 0.84 + 0.1 * fine - 0.08 * trowel;
  out.metalness = 0;
};

/**
 * Domain warp shared by the fine-grained kinds. Plain value noise is bilinear inside each
 * lattice cell, so thresholded or high-contrast layers show the lattice as squares (the audit's
 * "square speckles" and "blocky rust"). Offsetting the lookup by a slower noise field bends the
 * cells out of alignment. The offsets are periodic over the tile, so the result still tiles.
 */
const warp = { x: 0, y: 0 };
function warpPoint(x: number, y: number, cells: number, amount: number, seed: number): void {
  warp.x = x + (tileableFbm(x, y, cells, cells, 2, seed) - 0.5) * amount;
  warp.y = y + (tileableFbm(x, y, cells, cells, 2, seed + 57) - 0.5) * amount;
}

const BRICK_COURSES = 12;
const BRICKS_PER_ROW = 6;

/**
 * Running-bond brick, 6 stretchers by 12 courses per tile (0.215 m x 0.075 m with 10 mm
 * joints). The face colour averages `#8a4a3c`; each brick varies by about 15 percent in value
 * with a slight hue drift, so a wall reads as laid units rather than a red sheet.
 */
const redBrick: SurfaceFn = (x, y, seed, out) => {
  const rowF = y * BRICK_COURSES;
  const row = Math.floor(rowF);
  const inRow = rowF - row;
  const bx = x * BRICKS_PER_ROW + (row % 2) * 0.5;
  const brick = Math.floor(bx);
  const inBrick = bx - brick;
  const edgeV = smoothstep(0.066, 0.13, Math.min(inRow, 1 - inRow));
  const edgeU = smoothstep(0.023, 0.046, Math.min(inBrick, 1 - inBrick));
  const isBrick = edgeV * edgeU;
  const wrappedBrick = ((brick % BRICKS_PER_ROW) + BRICKS_PER_ROW) % BRICKS_PER_ROW;
  const tone = hash2(wrappedBrick, row, seed);
  const hue = hash2(wrappedBrick, row, seed + 1);
  warpPoint(x, y, 24, 0.012, seed + 21);
  const grit = tileableFbm(warp.x, warp.y, 96, 72, 3, seed + 3);
  const weather = tileableFbm(x, y, 3, 2, 3, seed + 7);
  // 0.85 .. 1.15 per brick, a little fine grit, very soft large-scale weathering.
  const value = (0.85 + 0.3 * tone) * (0.94 + 0.12 * grit) * (0.96 + 0.08 * weather);
  const br = 0.541 * value * (1 + 0.05 * (hue - 0.5));
  const bg = 0.29 * value * (1 - 0.1 * (hue - 0.5));
  const bb = 0.235 * value * (1 - 0.14 * (hue - 0.5));
  const mortar = 0.5 + 0.08 * grit;
  out.r = mix(mortar, br, isBrick);
  out.g = mix(mortar * 0.95, bg, isBrick);
  out.b = mix(mortar * 0.88, bb, isBrick);
  out.height = isBrick * (0.82 + 0.18 * grit);
  out.roughness = mix(0.96, 0.8 + 0.12 * grit, isBrick);
  out.metalness = 0;
};

/**
 * Cast concrete: fine aggregate (about 4 to 8 mm), sparse soft-edged air pits and faint
 * streaks. No per-cell hash and no thresholded low frequency, so nothing reads as a square.
 * One tile is 1 m: 512 px per metre on Laptop and Ultra, 256 on Mobile.
 */
const concrete: SurfaceFn = (x, y, seed, out) => {
  warpPoint(x, y, 16, 0.02, seed + 17);
  const aggregate = tileableFbm(warp.x, warp.y, 128, 128, 2, seed + 3) * 2 - 1;
  const mottle = tileableFbm(warp.x, warp.y, 14, 14, 3, seed + 5) * 2 - 1;
  const low = tileableFbm(x, y, 3, 3, 2, seed) * 2 - 1;
  const pit = smoothstep(0.78, 0.88, tileableFbm(warp.x, warp.y, 96, 96, 2, seed + 9));
  // Streaks run down vertical faces (V up) and read as soft wear on floors.
  const streak = smoothstep(0.4, 0.95, tileableFbm(x, y, 11, 2, 2, seed + 13));
  const lum = (0.83 + 0.03 * aggregate + 0.028 * mottle + 0.018 * low) * (1 - 0.1 * pit) * (1 - 0.05 * streak);
  out.r = lum * 1.006;
  out.g = lum;
  out.b = lum * 0.992;
  out.height = 0.5 + 0.28 * aggregate + 0.14 * mottle - 0.35 * pit;
  out.roughness = 0.88 + 0.04 * aggregate - 0.04 * streak;
  out.metalness = 0;
};

/**
 * Weathered steel: rust blooms with feathered, warped edges, drips that run down (V up) and a
 * fine pitted grain. One tile is 1 m (512 px per metre on Laptop and Ultra).
 */
const rustedSteel: SurfaceFn = (x, y, seed, out) => {
  warpPoint(x, y, 7, 0.09, seed + 17);
  const bloom = tileableFbm(warp.x, warp.y, 5, 5, 4, seed);
  const drip = tileableFbm(warp.x, y, 18, 2, 3, seed + 3);
  const rustMask = smoothstep(0.36, 0.66, bloom * 0.62 + drip * 0.38);
  const grain = tileableFbm(warp.x, warp.y, 120, 120, 2, seed + 7);
  const scale = smoothstep(0.5, 0.82, tileableFbm(warp.x, warp.y, 30, 30, 3, seed + 11));
  const steel = 0.34 + 0.06 * grain;
  const shade = 0.88 + 0.2 * grain;
  const rr = mix(0.4, 0.56, scale) * shade;
  const rg = mix(0.21, 0.31, scale) * shade;
  const rb = mix(0.11, 0.16, scale) * shade;
  out.r = mix(steel, rr, rustMask);
  out.g = mix(steel * 1.01, rg, rustMask);
  out.b = mix(steel * 1.03, rb, rustMask);
  out.height = rustMask * (0.55 + 0.35 * grain) + scale * 0.2;
  out.roughness = mix(0.44 + 0.1 * grain, 0.92, rustMask);
  out.metalness = mix(0.9, 0.08, rustMask);
};

const brass: SurfaceFn = (x, y, seed, out) => {
  const streak = tileableFbm(x, y, 1, 96, 3, seed);
  const tarnish = smoothstep(0.58, 0.8, tileableFbm(x, y, 3, 3, 4, seed + 3));
  setGrey(out, (0.88 + 0.12 * streak) * (1 - 0.18 * tarnish), 0.2);
  out.height = streak;
  out.roughness = 0.26 + 0.08 * streak + 0.28 * tarnish;
  out.metalness = 1 - 0.25 * tarnish;
};

const wroughtIron: SurfaceFn = (x, y, seed, out) => {
  const hammer = tileableFbm(x, y, 10, 10, 3, seed);
  const rust = smoothstep(0.6, 0.78, tileableFbm(x, y, 4, 4, 5, seed + 5));
  const lum = 0.72 + 0.2 * hammer;
  out.r = mix(lum, 0.95, rust);
  out.g = mix(lum, 0.55, rust);
  out.b = mix(lum, 0.36, rust);
  out.height = hammer + rust * 0.4;
  out.roughness = mix(0.5 + 0.15 * hammer, 0.92, rust);
  out.metalness = mix(0.85, 0.15, rust);
};

/**
 * Painted joinery (trim, sashes, doors, counters, panels): a smooth paint film with faint
 * brush drag and wood grain along V and a few small worn spots. No board grooves: the old
 * 0.15 m groove grid read as square tile on long walls. Boarded walls use `siding`.
 */
const paintedTimber: SurfaceFn = (x, y, seed, out) => {
  warpPoint(x, y, 6, 0.03, seed + 17);
  const brush = tileableFbm(warp.x, y, 96, 3, 3, seed + 3);
  const grain = tileableFbm(warp.x, y, 28, 2, 3, seed + 7);
  const film = tileableFbm(x, y, 3, 3, 2, seed);
  const worn = smoothstep(0.8, 0.9, tileableFbm(warp.x, warp.y, 18, 18, 3, seed + 19)) * 0.35;
  const paint = 0.93 + 0.022 * brush + 0.02 * grain + 0.02 * film;
  out.r = mix(paint, 0.72, worn);
  out.g = mix(paint, 0.66, worn);
  out.b = mix(paint, 0.58, worn);
  out.height = 0.5 + 0.3 * brush + 0.2 * grain - worn * 0.4;
  out.roughness = mix(0.52 + 0.08 * brush, 0.8, worn);
  out.metalness = 0;
};

const SIDING_LAPS = 8;

/**
 * Horizontal lap siding, 8 laps of 0.15 m per tile. V is up on walls: each board is thickest at
 * its lower edge and casts a thin shadow on the board below; butt joints are sparse and
 * staggered per lap. Painted, with grain running along the board.
 */
const siding: SurfaceFn = (x, y, seed, out) => {
  const lapF = y * SIDING_LAPS;
  const lap = Math.floor(lapF);
  const inLap = lapF - lap;
  const tone = hash2(lap, 0, seed);
  // One 2.4 m board per tile length, joint position shifted per lap.
  const boardF = x + hash2(lap, 1, seed + 5);
  const inBoard = boardF - Math.floor(boardF);
  const butt = 1 - smoothstep(0.0008, 0.002, Math.min(inBoard, 1 - inBoard));
  const grain = tileableFbm(x, y, 6, 64, 3, seed + lap * 13);
  const film = tileableFbm(x, y, 4, 4, 2, seed + 3);
  // Shadow under the lap above (top of this board) and a lit lower edge.
  const shadow = smoothstep(0.86, 0.99, inLap);
  const lip = 1 - smoothstep(0, 0.06, inLap);
  const lum = (0.9 + 0.035 * tone + 0.03 * grain + 0.02 * film) * (1 - 0.34 * shadow) * (1 + 0.03 * lip) * (1 - 0.3 * butt);
  out.r = lum;
  out.g = lum;
  out.b = lum;
  out.height = (1 - inLap) * (1 - smoothstep(0.96, 1, inLap)) + 0.06 * grain - 0.3 * butt;
  out.roughness = 0.56 + 0.08 * grain + 0.2 * shadow;
  out.metalness = 0;
};

/**
 * Automotive paint (docs/13 Wayfarer): a clear-coated solid colour. Albedo is almost flat (the
 * material colour carries the hue); a very fine orange-peel ripple in the height and roughness
 * keeps highlights from looking like plastic. No grain, no seams, no wear.
 */
const carPaint: SurfaceFn = (x, y, seed, out) => {
  const peel = tileableFbm(x, y, 40, 40, 2, seed);
  const drift = tileableFbm(x, y, 2, 2, 2, seed + 5);
  const lum = 0.965 + 0.012 * drift + 0.004 * peel;
  out.r = lum;
  out.g = lum;
  out.b = lum;
  out.height = 0.7 * peel + 0.3 * drift;
  out.roughness = 0.28 + 0.04 * peel;
  out.metalness = 0;
};

const rug: SurfaceFn = (x, y, seed, out) => {
  // Allover "gul" lozenge lattice on a madder-red field with navy and cream accents.
  const weave = 0.5 + 0.25 * Math.sin(x * Math.PI * 2 * 220) * Math.sin(y * Math.PI * 2 * 220);
  const cx = x * 2;
  const cy = y * 2;
  const lx = (cx - Math.floor(cx)) * 2 - 1;
  const ly = (cy - Math.floor(cy)) * 2 - 1;
  const diamond = Math.abs(lx) + Math.abs(ly);
  const outer = 1 - smoothstep(0.78, 0.82, diamond);
  const inner = 1 - smoothstep(0.46, 0.5, diamond);
  const core = 1 - smoothstep(0.16, 0.2, diamond);
  const outline = 1 - smoothstep(0.02, 0.05, Math.abs(diamond - 0.64));
  const wear = tileableFbm(x, y, 6, 6, 4, seed);
  let r = 0.44;
  let g = 0.15;
  let b = 0.12; // muted madder field
  if (outer > 0.5) { r = 0.16; g = 0.18; b = 0.27; } // faded indigo lozenge
  if (inner > 0.5) { r = 0.5; g = 0.2; b = 0.15; }
  if (core > 0.5) { r = 0.6; g = 0.52; b = 0.4; } // ivory centre
  if (outline > 0.5) { r = 0.56; g = 0.44; b = 0.26; } // saffron outline
  const shade = (0.78 + 0.3 * weave) * (0.9 + 0.15 * wear);
  out.r = r * shade;
  out.g = g * shade;
  out.b = b * shade;
  out.height = weave * 0.7 + wear * 0.3;
  out.roughness = 0.92 + 0.06 * weave;
  out.metalness = 0;
};

const foliage: SurfaceFn = (x, y, seed, out) => {
  // Layered needle clumps: bright tips over darker gaps, slight yellow-green variation.
  const clumps = tileableFbm(x, y, 10, 10, 3, seed);
  const needles = tileableFbm(x, y, 2, 80, 2, seed + 3);
  const tint = tileableFbm(x, y, 3, 3, 3, seed + 5);
  const lit = smoothstep(0.35, 0.75, clumps);
  const lum = 0.72 + 0.2 * lit + 0.08 * needles;
  out.r = lum * (0.94 + 0.12 * tint);
  out.g = lum;
  out.b = lum * (0.9 - 0.06 * tint);
  out.height = clumps * 0.8 + needles * 0.2;
  out.roughness = 0.9 + 0.08 * (1 - lit);
  out.metalness = 0;
};

const copper: SurfaceFn = (x, y, seed, out) => {
  // Hammered copper with verdigris collecting in streaks and hollows.
  const hammer = tileableFbm(x, y, 12, 12, 3, seed);
  const streak = tileableFbm(x, y, 3, 1, 4, seed + 3);
  const patina = smoothstep(0.55, 0.78, streak * 0.7 + (1 - hammer) * 0.3);
  out.r = mix(0.78 + 0.1 * hammer, 0.38, patina);
  out.g = mix(0.46 + 0.06 * hammer, 0.62, patina);
  out.b = mix(0.32 + 0.04 * hammer, 0.52, patina);
  out.height = hammer;
  out.roughness = mix(0.32 + 0.1 * hammer, 0.85, patina);
  out.metalness = mix(1, 0.1, patina);
};

const waterNormal: SurfaceFn = (x, y, seed, out) => {
  const swell = tileableFbm(x, y, 3, 3, 3, seed, 0.55);
  const chop = tileableFbm(x, y, 12, 12, 3, seed + 3, 0.5);
  out.r = 0.5;
  out.g = 0.5;
  out.b = 1;
  out.height = swell * 0.7 + chop * 0.3;
  out.roughness = 0.08;
  out.metalness = 0;
};

const SURFACE_FNS: Readonly<Record<SurfaceKind, SurfaceFn>> = {
  varnishedWood,
  woodFloor,
  wallpaper,
  plaster,
  redBrick,
  brass,
  wroughtIron,
  pierPlanks,
  concrete,
  paintedTimber,
  rug,
  rock: outdoor.rock,
  foliage,
  copper,
  waterNormal,
  bookSpines: furnishing.bookSpines,
  paintingLandscape: furnishing.paintingLandscape,
  paintingPortrait: furnishing.paintingPortrait,
  paintingSeascape: furnishing.paintingSeascape,
  leather: furnishing.leather,
  velvet: furnishing.velvet,
  linen: furnishing.linen,
  porcelain: furnishing.porcelain,
  castIron: furnishing.castIron,
  tile: furnishing.tile,
  sootBrick: furnishing.sootBrick,
  grass: outdoor.grass,
  sand: furnishing.sand,
  asphalt: outdoor.asphalt,
  stucco: furnishing.stucco,
  rustedSteel,
  bark: outdoor.bark,
  paving: outdoor.paving,
  foliageCard: outdoor.foliageCard,
  siding,
  carPaint,
};

export function isPowerOfTwo(value: number): boolean {
  return Number.isInteger(value) && value > 0 && (value & (value - 1)) === 0;
}

/**
 * Bakes a seamless, deterministic texture set for `kind` at `size`² texels.
 * `size` must be a power of two (so mipmaps and repeat-wrapping work everywhere).
 */
export function generateSurfaceTextures(kind: SurfaceKind, size: number, seed = SURFACE_SPECS[kind].seed, microAo = false): SurfaceTextureData {
  const rows = generateSurfaceTextureRows(kind, size, seed, microAo);
  for (;;) {
    const step = rows.next();
    if (step.done) return step.value;
  }
}

/** The same bake in row batches, so the no-worker fallback can yield between them. */
export function* generateSurfaceTextureRows(
  kind: SurfaceKind, size: number, seed: number, microAo: boolean,
): Generator<void, SurfaceTextureData> {
  if (!isPowerOfTwo(size)) throw new Error(`Texture size must be a power of two, got ${size}.`);
  const spec = SURFACE_SPECS[kind];
  const fn = SURFACE_FNS[kind];
  const texels = size * size;
  const albedo = new Uint8Array(texels * 4);
  const orm = new Uint8Array(texels * 4);
  const normal = new Uint8Array(texels * 4);
  const heights = new Float32Array(texels);
  const texel: Texel = { r: 0, g: 0, b: 0, height: 0, roughness: 0, metalness: 0 };

  for (let py = 0; py < size; py += 1) {
    const y = (py + 0.5) / size;
    for (let px = 0; px < size; px += 1) {
      const x = (px + 0.5) / size;
      texel.alpha = 1;
      fn(x, y, seed, texel);
      const i = py * size + px;
      const o = i * 4;
      // The surface functions author perceptual (display) values; store them sRGB-encoded so
      // the GPU's sRGB decode returns the intended linear albedo.
      albedo[o] = Math.round(clamp01(texel.r) * 255);
      albedo[o + 1] = Math.round(clamp01(texel.g) * 255);
      albedo[o + 2] = Math.round(clamp01(texel.b) * 255);
      albedo[o + 3] = Math.round(clamp01(texel.alpha ?? 1) * 255);
      orm[o] = 255;
      orm[o + 1] = Math.round(clamp01(texel.roughness) * 255);
      orm[o + 2] = Math.round(clamp01(texel.metalness) * 255);
      orm[o + 3] = 255;
      heights[i] = texel.height;
    }
    if ((py & 3) === 3) yield;
  }

  // Height → tangent-space normal (OpenGL convention, +Y = +v), seamless via wrap-around on
  // tiling axes; clamped (edge-replicated) on axes a mesh-UV surface never repeats.
  const texelMetersU = spec.tileMeters[0] / size;
  const texelMetersV = spec.tileMeters[1] / size;
  const relief = spec.reliefMeters;
  const uvMode = spec.uv ?? "world";
  const wrapU = uvMode !== "meshCanvas";
  const wrapV = uvMode === "world";
  const neighbour = (i: number, wrap: boolean) => (wrap ? (i + size) % size : Math.min(size - 1, Math.max(0, i)));
  const cavityRadius = Math.max(1, size >> 7);
  const cavityStrength = Math.min(1, relief / 0.001);
  for (let py = 0; py < size; py += 1) {
    const cavityUp = neighbour(py + cavityRadius, wrapV) * size;
    const cavityDown = neighbour(py - cavityRadius, wrapV) * size;
    const up = neighbour(py + 1, wrapV) * size;
    const down = neighbour(py - 1, wrapV) * size;
    const row = py * size;
    for (let px = 0; px < size; px += 1) {
      const right = neighbour(px + 1, wrapU);
      const left = neighbour(px - 1, wrapU);
      const dhdu = ((heights[row + right]! - heights[row + left]!) * relief) / (2 * texelMetersU);
      const dhdv = ((heights[up + px]! - heights[down + px]!) * relief) / (2 * texelMetersV);
      const nx = -dhdu;
      const ny = -dhdv;
      const inv = 1 / Math.hypot(nx, ny, 1);
      const o = (row + px) * 4;
      normal[o] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      normal[o + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      normal[o + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      normal[o + 3] = 255;
      if (microAo) {
        const height = heights[row + px]!;
        const surround = (
          heights[row + neighbour(px + cavityRadius, wrapU)]! +
          heights[row + neighbour(px - cavityRadius, wrapU)]! +
          heights[cavityUp + px]! + heights[cavityDown + px]!
        ) / 4;
        const cavity = Math.max(0, surround - height);
        const occlusion = (0.26 * (1 - clamp01(height)) + 0.45 * cavity) * cavityStrength;
        orm[o] = Math.round(clamp01(1 - occlusion) * 255);
      }
    }
    if ((py & 3) === 3) yield;
  }

  return { kind, size, albedo, normal, orm };
}

