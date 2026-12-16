/**
 * Outdoor surface functions (Phase 4c): rock, grass, asphalt, concrete, bark, stone paving and
 * the alpha-cutout foliage card.
 *
 * Same contract as `texture-gen.ts`: pure, deterministic, authored in perceptual values over
 * one seamless tile in [0, 1)². These replace the first-pass outdoor kinds, whose
 * hard-thresholded low-frequency patches read as camouflage blotches ("crazy paving") once a
 * surface covered more than a few metres. Rules followed here:
 *  - low frequencies stay low contrast and are never thresholded (the engine adds world-space
 *    macro variation in the shader instead, so tiles do not repeat visibly);
 *  - structure comes from the material itself: bedding planes, blades, aggregate, furrows, setts;
 *  - cracks and joints are thin and sparse, masked to a fraction of the tile.
 * World kinds expect cube-projected UVs with V up on vertical faces (Blender kit / world-UV pass).
 */
import { clamp01, createRng, hash2, smoothstep, tileableFbm } from "./noise.js";
import type { SurfaceFn, Texel } from "./texture-gen.js";

function setGrey(out: Texel, lum: number, warmth = 0): void {
  out.r = lum * (1 + warmth * 0.06);
  out.g = lum;
  out.b = lum * (1 - warmth * 0.08);
}

/** Signed noise in [-1, 1]. */
function sfbm(x: number, y: number, baseX: number, baseY: number, octaves: number, seed: number): number {
  return tileableFbm(x, y, baseX, baseY, octaves, seed) * 2 - 1;
}

/**
 * Bedded stone: undulating horizontal strata, mid-scale facets, fine grain and a few thin
 * joints. Reads as rock on cliffs and boulders and as plain dressed stone on kerbs and plinths.
 */
export const rock: SurfaceFn = (x, y, seed, out) => {
  const warp = sfbm(x, y, 3, 3, 3, seed + 1);
  const yy = y + warp * 0.035;
  const strata = sfbm(x, yy, 2, 22, 3, seed + 3);
  const beds = sfbm(x, yy, 1, 7, 2, seed + 4);
  const facet = sfbm(x, y, 11, 11, 3, seed + 7);
  const grain = sfbm(x, y, 56, 56, 2, seed + 5);
  const jointField = Math.abs(sfbm(x + warp * 0.02, y, 9, 3, 3, seed + 11));
  const jointMask = smoothstep(0.5, 0.66, tileableFbm(x, y, 3, 3, 2, seed + 13));
  const joint = (1 - smoothstep(0.008, 0.03, jointField)) * jointMask * 0.6;
  // A dark line under each harder bed: the shadow of a ledge.
  const ledge = 1 - smoothstep(0.0, 0.16, Math.abs(strata - 0.18));
  const lum = (0.8 + 0.06 * strata + 0.035 * beds + 0.05 * facet + 0.045 * grain) * (1 - 0.2 * joint) * (1 - 0.07 * ledge);
  out.r = lum * (1 + 0.025 * beds);
  out.g = lum;
  out.b = lum * (1 - 0.035 * beds - 0.015 * facet);
  out.height = 0.5 + 0.22 * strata + 0.16 * facet + 0.1 * grain - 0.5 * joint - 0.12 * ledge;
  out.roughness = 0.9 + 0.05 * grain - 0.04 * joint;
  out.metalness = 0;
};

/** Mown or rough turf: crossed blade streaks over soft clumps, with a gentle dry/green drift. */
export const grass: SurfaceFn = (x, y, seed, out) => {
  const clump = sfbm(x, y, 16, 16, 3, seed);
  const bladesA = sfbm(x, y, 110, 34, 2, seed + 3);
  const bladesB = sfbm(x, y, 34, 110, 2, seed + 4);
  const drift = sfbm(x, y, 3, 3, 3, seed + 5);
  const blades = (bladesA + bladesB) * 0.5;
  const lum = 0.76 + 0.075 * clump + 0.085 * blades + 0.03 * drift;
  const dry = 0.05 * drift + 0.03 * clump;
  out.r = lum * (0.95 + dry);
  out.g = lum;
  out.b = lum * (0.88 - 0.6 * dry);
  out.height = 0.5 + 0.3 * clump + 0.2 * blades;
  out.roughness = 0.9 + 0.05 * blades;
  out.metalness = 0;
};

/** Road asphalt: stone aggregate in dark binder, faint wheel-polish drift, a few hairline cracks. */
export const asphalt: SurfaceFn = (x, y, seed, out) => {
  const low = sfbm(x, y, 5, 5, 3, seed);
  const cell = 220;
  const speck = hash2(Math.floor(x * cell), Math.floor(y * cell), seed + 3);
  const aggregate = smoothstep(0.8, 0.95, speck);
  const fine = sfbm(x, y, 90, 90, 2, seed + 5);
  const crackField = Math.abs(sfbm(x, y, 5, 5, 3, seed + 7));
  const crackMask = smoothstep(0.66, 0.8, tileableFbm(x, y, 2, 2, 2, seed + 9));
  const crack = (1 - smoothstep(0.006, 0.02, crackField)) * crackMask * 0.6;
  const polish = sfbm(x, y, 2, 6, 2, seed + 11);
  setGrey(out, (0.78 + 0.04 * low + 0.2 * aggregate + 0.05 * fine + 0.025 * polish) * (1 - 0.3 * crack), 0.05);
  out.height = 0.5 + 0.35 * aggregate + 0.12 * fine - 0.6 * crack;
  out.roughness = 0.88 + 0.07 * (1 - aggregate) - 0.05 * polish;
  out.metalness = 0;
};

/** Cast concrete: trowel grain, air pits and soft water staining (no hard-edged patches). */
export const concrete: SurfaceFn = (x, y, seed, out) => {
  const low = sfbm(x, y, 4, 4, 4, seed);
  const fine = sfbm(x, y, 64, 64, 2, seed + 3);
  const pit = hash2(Math.floor(x * 96), Math.floor(y * 96), seed + 9) > 0.985 ? 1 : 0;
  // Streaks run down vertical faces (V up) and read as soft wear on floors.
  const streak = smoothstep(0.35, 0.95, tileableFbm(x, y, 9, 2, 3, seed + 13));
  setGrey(out, (0.82 + 0.045 * low + 0.04 * fine) * (1 - 0.3 * pit) * (1 - 0.07 * streak), 0.1);
  out.height = 0.5 + 0.3 * fine + 0.2 * low - pit * 0.6;
  out.roughness = 0.88 + 0.04 * fine - 0.05 * streak;
  out.metalness = 0;
};

/** Furrowed bark: deep vertical fissures between plated ridges (V up along the trunk). */
export const bark: SurfaceFn = (x, y, seed, out) => {
  const warp = sfbm(x, y, 3, 4, 2, seed + 1);
  const ridge = Math.abs(sfbm(x + warp * 0.03, y, 13, 2, 3, seed));
  const furrow = 1 - smoothstep(0.04, 0.34, ridge);
  const plate = sfbm(x, y, 18, 7, 3, seed + 3);
  const fine = sfbm(x, y, 64, 64, 2, seed + 5);
  const lum = (0.84 + 0.07 * plate + 0.04 * fine) * (1 - 0.27 * furrow);
  out.r = lum * 1.03;
  out.g = lum;
  out.b = lum * 0.93;
  out.height = 0.75 * (1 - furrow) + 0.15 * (plate * 0.5 + 0.5) + 0.1 * (fine * 0.5 + 0.5);
  out.roughness = 0.93 + 0.04 * furrow;
  out.metalness = 0;
};

const PAVING_COLS = 4;
const PAVING_ROWS = 6;

/** Dressed stone setts in a half-bond: 0.6 m x 0.4 m units with recessed joints and worn faces. */
export const paving: SurfaceFn = (x, y, seed, out) => {
  const rowF = y * PAVING_ROWS;
  const row = Math.floor(rowF) % PAVING_ROWS;
  const colF = x * PAVING_COLS + (row % 2) * 0.5;
  const col = ((Math.floor(colF) % PAVING_COLS) + PAVING_COLS) % PAVING_COLS;
  const fx = colF - Math.floor(colF);
  const fy = rowF - Math.floor(rowF);
  // Distance to the nearest joint, in metres (tile 2.4 m: setts 0.6 x 0.4).
  const edge = Math.min(Math.min(fx, 1 - fx) * 0.6, Math.min(fy, 1 - fy) * 0.4);
  const joint = 1 - smoothstep(0.006, 0.022, edge);
  const shade = hash2(col, row, seed) * 2 - 1;
  const hue = hash2(col, row, seed + 17) * 2 - 1;
  const grain = sfbm(x, y, 56, 56, 2, seed + 3);
  const wear = sfbm(x, y, 7, 7, 3, seed + 5);
  const lum = (0.82 + 0.055 * shade + 0.05 * grain + 0.035 * wear) * (1 - 0.34 * joint);
  out.r = lum * (1 + 0.02 * hue);
  out.g = lum;
  out.b = lum * (1 - 0.03 * hue);
  out.height = 0.75 * (1 - joint) + 0.06 * shade + 0.12 * (grain * 0.5 + 0.5);
  out.roughness = 0.86 + 0.06 * grain + 0.06 * joint;
  out.metalness = 0;
};

// ---------------------------------------------------------------------------------------
// Foliage card: one spray of leaves on a transparent quad (mesh UVs 0..1, alpha cutout).
// ---------------------------------------------------------------------------------------

interface Leaf {
  readonly cx: number;
  readonly cy: number;
  readonly cos: number;
  readonly sin: number;
  readonly halfLength: number;
  readonly halfWidth: number;
  readonly shade: number;
  readonly hue: number;
}

const FOLIAGE_LOBES = 7;
const FOLIAGE_LEAVES_PER_LOBE = 64;
const FOLIAGE_GRID = 24;

interface LeafField {
  /** Leaf indices per grid cell, in painting order (later leaves lie on top). */
  readonly cells: readonly (readonly number[])[];
  readonly leaves: readonly Leaf[];
}

const leafCache = new Map<number, LeafField>();

/**
 * A spray is a handful of overlapping twigs (lobes), each a tuft of small pointed leaves that
 * fan out from the twig. The silhouette is therefore ragged, never a disc, and the leaves stay
 * small enough to read as foliage when the card is two metres across.
 */
function leafFieldFor(seed: number): LeafField {
  let field = leafCache.get(seed);
  if (!field) {
    const rng = createRng(seed * 7919 + 13);
    const leaves: Leaf[] = [];
    for (let lobe = 0; lobe < FOLIAGE_LOBES; lobe += 1) {
      const lobeAngle = (lobe / FOLIAGE_LOBES) * Math.PI * 2 + rng() * 0.7;
      const lobeReach = lobe === 0 ? 0 : 0.2 + 0.11 * rng();
      const lx = 0.5 + Math.cos(lobeAngle) * lobeReach;
      const ly = 0.5 + Math.sin(lobeAngle) * lobeReach;
      const lobeRadius = lobe === 0 ? 0.2 : 0.13 + 0.05 * rng();
      const depth = lobe / FOLIAGE_LOBES;
      for (let i = 0; i < FOLIAGE_LEAVES_PER_LOBE; i += 1) {
        const radius = lobeRadius * Math.pow(rng(), 0.6);
        const angle = rng() * Math.PI * 2;
        const heading = angle + (rng() - 0.5) * 1.6;
        const size = 0.024 + 0.02 * rng();
        leaves.push({
          cx: lx + Math.cos(angle) * radius,
          cy: ly + Math.sin(angle) * radius,
          cos: Math.cos(heading),
          sin: Math.sin(heading),
          halfLength: size,
          halfWidth: size * (0.34 + 0.14 * rng()),
          // Inner twigs and early leaves sit underneath: darker.
          shade: 0.3 + 0.4 * depth + 0.3 * (i / FOLIAGE_LEAVES_PER_LOBE) + 0.14 * (rng() - 0.5),
          hue: rng() - 0.5,
        });
      }
    }
    const cells: number[][] = Array.from({ length: FOLIAGE_GRID * FOLIAGE_GRID }, () => []);
    leaves.forEach((leaf, index) => {
      const x0 = Math.max(0, Math.floor((leaf.cx - leaf.halfLength) * FOLIAGE_GRID));
      const x1 = Math.min(FOLIAGE_GRID - 1, Math.floor((leaf.cx + leaf.halfLength) * FOLIAGE_GRID));
      const y0 = Math.max(0, Math.floor((leaf.cy - leaf.halfLength) * FOLIAGE_GRID));
      const y1 = Math.min(FOLIAGE_GRID - 1, Math.floor((leaf.cy + leaf.halfLength) * FOLIAGE_GRID));
      for (let gy = y0; gy <= y1; gy += 1) for (let gx = x0; gx <= x1; gx += 1) cells[gy * FOLIAGE_GRID + gx]!.push(index);
    });
    field = { cells, leaves };
    leafCache.set(seed, field);
  }
  return field;
}

export const foliageCard: SurfaceFn = (x, y, seed, out) => {
  const field = leafFieldFor(seed);
  const gx = Math.min(FOLIAGE_GRID - 1, Math.max(0, Math.floor(x * FOLIAGE_GRID)));
  const gy = Math.min(FOLIAGE_GRID - 1, Math.max(0, Math.floor(y * FOLIAGE_GRID)));
  const cell = field.cells[gy * FOLIAGE_GRID + gx]!;
  let alpha = 0;
  let shade = 0.5;
  let hue = 0;
  let rib = 0;
  let relief = 0;
  for (let i = 0; i < cell.length; i += 1) {
    const leaf = field.leaves[cell[i]!]!;
    const dx = x - leaf.cx;
    const dy = y - leaf.cy;
    const along = (dx * leaf.cos + dy * leaf.sin) / leaf.halfLength;
    if (along < -1 || along > 1) continue;
    const across = (-dx * leaf.sin + dy * leaf.cos) / leaf.halfWidth;
    // Pointed leaf: the width tapers to both tips.
    const taper = 1 - along * along;
    if (Math.abs(across) > taper) continue;
    alpha = 1;
    shade = leaf.shade;
    hue = leaf.hue;
    rib = 1 - smoothstep(0.0, 0.2, Math.abs(across));
    relief = taper * (1 - Math.abs(across) / Math.max(taper, 1e-3));
  }
  const lum = clamp01(0.42 + 0.5 * clamp01(shade) + 0.06 * rib);
  out.r = lum * (0.92 + 0.14 * hue);
  out.g = lum;
  out.b = lum * (0.82 - 0.1 * hue);
  out.height = alpha * (0.3 + 0.5 * relief + 0.2 * rib);
  out.roughness = 0.82;
  out.metalness = 0;
  out.alpha = alpha;
};
