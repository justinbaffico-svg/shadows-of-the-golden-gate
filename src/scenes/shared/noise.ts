/**
 * Deterministic, dependency-free noise helpers used by the procedural texture and backdrop
 * generators. Everything here is pure: the same seed always yields the same numbers, which
 * keeps generated textures stable across reloads, machines and tests.
 */

/** Mulberry32 PRNG. Returns a function producing floats in [0, 1). */
export function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer lattice hash to [0, 1). */
export function hash2(x: number, y: number, seed: number): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

function wrap(value: number, period: number): number {
  const m = value % period;
  return m < 0 ? m + period : m;
}

/**
 * Tileable value noise. `u`/`v` are in lattice units; the pattern repeats every
 * `periodX` × `periodY` lattice cells, so sampling u ∈ [0, periodX) tiles seamlessly.
 */
export function tileableValueNoise(u: number, v: number, periodX: number, periodY: number, seed: number): number {
  const x0 = Math.floor(u);
  const y0 = Math.floor(v);
  const fx = smooth(u - x0);
  const fy = smooth(v - y0);
  const xa = wrap(x0, periodX);
  const xb = wrap(x0 + 1, periodX);
  const ya = wrap(y0, periodY);
  const yb = wrap(y0 + 1, periodY);
  const a = hash2(xa, ya, seed);
  const b = hash2(xb, ya, seed);
  const c = hash2(xa, yb, seed);
  const d = hash2(xb, yb, seed);
  const top = a + (b - a) * fx;
  const bottom = c + (d - c) * fx;
  return top + (bottom - top) * fy;
}

/**
 * Tileable fractal noise over the unit square. `x`,`y` ∈ [0, 1) map onto a base lattice of
 * `baseX` × `baseY` cells; each octave doubles the lattice so every octave tiles too.
 * Returns roughly [0, 1].
 */
export function tileableFbm(
  x: number,
  y: number,
  baseX: number,
  baseY: number,
  octaves: number,
  seed: number,
  gain = 0.5,
): number {
  let amplitude = 1;
  let total = 0;
  let norm = 0;
  let px = baseX;
  let py = baseY;
  for (let octave = 0; octave < octaves; octave += 1) {
    total += tileableValueNoise(x * px, y * py, px, py, seed + octave * 101) * amplitude;
    norm += amplitude;
    amplitude *= gain;
    px *= 2;
    py *= 2;
  }
  return total / norm;
}

export function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

export function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}
