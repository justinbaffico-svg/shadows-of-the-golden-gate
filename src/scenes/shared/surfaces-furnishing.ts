/**
 * Surface functions for the furnishing and outdoor kinds (book spines, paintings, upholstery,
 * porcelain, cast iron, tile, soot brick, grass, sand, asphalt, stucco, rusted steel).
 *
 * Same contract as the originals in `texture-gen.ts`: pure, deterministic, authored in
 * perceptual (display) values over [0, 1)². World-scale kinds tile seamlessly; `bookSpines`
 * tiles in U only and the paintings are single, non-tiling canvases. All art is original.
 */
import { clamp01, hash2, mix, smoothstep, tileableFbm, tileableValueNoise } from "./noise.js";
import type { SurfaceFn, Texel } from "./texture-gen.js";

function setGrey(out: Texel, lum: number, warmth = 0): void {
  out.r = lum * (1 + warmth * 0.06);
  out.g = lum;
  out.b = lum * (1 - warmth * 0.08);
}

/** Non-tiling value noise (huge period) for canvases and strokes. */
function vnoise(u: number, v: number, seed: number): number {
  return tileableValueNoise(u, v, 1 << 20, 1 << 20, seed);
}

function fbm(u: number, v: number, octaves: number, seed: number): number {
  let total = 0;
  let norm = 0;
  let amp = 1;
  let f = 1;
  for (let o = 0; o < octaves; o += 1) {
    total += vnoise(u * f, v * f, seed + o * 131) * amp;
    norm += amp;
    amp *= 0.5;
    f *= 2;
  }
  return total / norm;
}

// ---------------------------------------------------------------------------------------
// Book spines (one shelf row; U repeats every metre, V = bottom..top of the row)
// ---------------------------------------------------------------------------------------

interface Book {
  readonly start: number;
  readonly end: number;
  /** Visible spine extent inside the slot (a leaning book is narrower than its slot). */
  readonly bookWidth: number;
  /** Lean: horizontal shift of the spine per unit of V (0 for upright books). */
  readonly lean: number;
  readonly height: number;
  readonly r: number;
  readonly g: number;
  readonly b: number;
  /** 0 = cloth, 1 = leather (gloss and grain). */
  readonly leather: number;
  readonly gilt: number;
  readonly label: number;
  readonly tone: number;
}

const BOOK_PALETTE: readonly (readonly [number, number, number])[] = [
  [0.42, 0.13, 0.1], // oxblood
  [0.16, 0.27, 0.18], // forest
  [0.14, 0.17, 0.3], // navy
  [0.55, 0.4, 0.25], // tan calf
  [0.35, 0.22, 0.13], // brown
  [0.55, 0.45, 0.2], // mustard cloth
  [0.13, 0.12, 0.11], // black
  [0.38, 0.11, 0.16], // burgundy
  [0.35, 0.35, 0.2], // olive
  [0.3, 0.32, 0.34], // slate
  [0.68, 0.62, 0.48], // vellum
  [0.24, 0.3, 0.33], // teal-grey
];

const bookLayouts = new Map<number, readonly Book[]>();

function bookLayout(seed: number): readonly Book[] {
  const cached = bookLayouts.get(seed);
  if (cached) return cached;
  // Widths in metres (2-6.5 cm), then scaled so the row sums to exactly one metre.
  const widths: number[] = [];
  let total = 0;
  for (let i = 0; total < 1 - 0.03; i += 1) {
    const w = 0.02 + 0.045 * Math.pow(hash2(i, 1, seed), 1.4);
    widths.push(w);
    total += w;
  }
  const scale = 1 / total;
  const books: Book[] = [];
  let x = 0;
  widths.forEach((w, i) => {
    const slot = w * scale;
    const leaning = hash2(i, 2, seed) > 0.93 && i > 0;
    const short = hash2(i, 3, seed) > 0.85;
    const colour = BOOK_PALETTE[Math.floor(hash2(i, 4, seed) * BOOK_PALETTE.length)]!;
    const tone = 0.8 + 0.35 * hash2(i, 5, seed);
    const bookWidth = leaning ? slot * 0.55 : slot - 0.0025;
    books.push({
      start: x,
      end: x + slot,
      bookWidth,
      lean: leaning ? (slot - bookWidth) * 0.9 : 0,
      height: short ? 0.55 + 0.12 * hash2(i, 6, seed) : 0.76 + 0.2 * hash2(i, 6, seed),
      r: colour[0] * tone,
      g: colour[1] * tone,
      b: colour[2] * tone,
      leather: hash2(i, 7, seed) > 0.45 ? 1 : 0,
      gilt: hash2(i, 8, seed) > 0.4 ? 1 : 0,
      label: hash2(i, 9, seed) > 0.7 ? 1 : 0,
      tone: hash2(i, 10, seed),
    });
    x += slot;
  });
  bookLayouts.set(seed, books);
  return books;
}

export const bookSpines: SurfaceFn = (x, y, seed, out) => {
  const books = bookLayout(seed);
  let lo = 0;
  let hi = books.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (books[mid]!.start <= x) lo = mid;
    else hi = mid - 1;
  }
  const book = books[lo]!;
  // Dark shelf back / gaps between books.
  const shelfShade = 0.05 + 0.03 * tileableFbm(x, y, 8, 2, 2, seed + 41);
  const left = book.start + book.lean * y;
  const t = (x - left) / book.bookWidth;
  const inside = t >= 0 && t <= 1 && y <= book.height;
  if (!inside) {
    // Shadow deepens toward the bottom-back of the shelf.
    setGrey(out, shelfShade * mix(0.7, 1.1, y), 0.3);
    out.height = 0;
    out.roughness = 0.9;
    out.metalness = 0;
    return;
  }
  const v = y / book.height; // 0..1 up the spine
  const round = 0.62 + 0.38 * Math.sin(Math.PI * clamp01(t)); // rounded spine catches light in the middle
  const edge = smoothstep(0, 0.06, t) * smoothstep(0, 0.06, 1 - t);
  const grain = tileableFbm(x, y, 120, 40, 2, seed + 3);
  const wear = tileableFbm(x, y, 24, 6, 3, seed + 5);
  const topWear = smoothstep(0.9, 1, v) * 0.25;
  let r = book.r;
  let g = book.g;
  let b = book.b;
  let roughness = book.leather ? 0.5 + 0.15 * grain : 0.82 + 0.08 * grain;
  let metalness = 0;
  // Raised bands (leather) or printed bands (cloth), plus gilt rules.
  const bands = [0.1, 0.16, 0.84, 0.9];
  let gilt = 0;
  if (book.gilt) {
    for (const band of bands) gilt = Math.max(gilt, 1 - smoothstep(0.006, 0.012, Math.abs(v - band)));
  }
  // Title label panel on some books.
  const label = book.label * smoothstep(0.62, 0.635, v) * (1 - smoothstep(0.775, 0.79, v)) * smoothstep(0.12, 0.2, t) * (1 - smoothstep(0.8, 0.88, t));
  const labelMix = label * 0.85;
  r = mix(r, 0.12 + 0.5 * book.tone * 0.2, labelMix);
  g = mix(g, 0.1 + 0.4 * book.tone * 0.2, labelMix);
  b = mix(b, 0.08, labelMix);
  const shade = round * edge * (0.9 + 0.12 * grain) * (1 - 0.18 * wear) * (1 + topWear);
  r *= shade;
  g *= shade;
  b *= shade;
  if (gilt > 0) {
    const gold = 0.55 + 0.25 * round;
    r = mix(r, 0.82 * gold, gilt);
    g = mix(g, 0.64 * gold, gilt);
    b = mix(b, 0.32 * gold, gilt);
    roughness = mix(roughness, 0.38, gilt);
    metalness = mix(0, 0.8, gilt);
  }
  // Base of the book sits in contact shadow on the shelf.
  const contact = mix(0.7, 1, smoothstep(0, 0.04, y));
  out.r = r * contact;
  out.g = g * contact;
  out.b = b * contact;
  out.height = (0.55 + 0.45 * Math.sin(Math.PI * clamp01(t))) * edge + 0.1 * gilt + 0.05 * grain;
  out.roughness = roughness;
  out.metalness = metalness;
};

// ---------------------------------------------------------------------------------------
// Paintings (painterly procedural canvases, UV 0..1, never tiled)
// ---------------------------------------------------------------------------------------

interface Rgb {
  r: number;
  g: number;
  b: number;
}

type CanvasScene = (x: number, y: number, seed: number, c: Rgb) => void;
/** Preferred stroke angle (radians) at a point. */
type StrokeAngle = (x: number, y: number) => number;

function setRgb(c: Rgb, r: number, g: number, b: number): void {
  c.r = r;
  c.g = g;
  c.b = b;
}

function lerpRgb(c: Rgb, r: number, g: number, b: number, t: number): void {
  c.r = mix(c.r, r, t);
  c.g = mix(c.g, g, t);
  c.b = mix(c.b, b, t);
}

const dabColour: Rgb = { r: 0, g: 0, b: 0 };
const warpColour: Rgb = { r: 0, g: 0, b: 0 };

/**
 * Oil-paint treatment of a scene: colour is sampled once per jittered brush dab (so flat
 * areas break into strokes), blended with a slightly warped continuous sample, then
 * modulated by a directional bristle streak; impasto + canvas weave drive the height.
 */
function painterly(x: number, y: number, seed: number, scene: CanvasScene, angleAt: StrokeAngle, out: Texel): void {
  const cells = 56;
  const cx = x * cells;
  const cy = y * cells * 0.8;
  const ix = Math.floor(cx);
  const iy = Math.floor(cy);
  // Nearest of the 3x3 jittered dab centres (soft-edged Voronoi dabs).
  let best = 1e9;
  let bx = 0;
  let by = 0;
  let bh = 0;
  for (let oy = -1; oy <= 1; oy += 1) {
    for (let ox = -1; ox <= 1; ox += 1) {
      const gx = ix + ox;
      const gy = iy + oy;
      const jx = gx + 0.5 + (hash2(gx, gy, seed) - 0.5) * 0.9;
      const jy = gy + 0.5 + (hash2(gx, gy, seed + 1) - 0.5) * 0.9;
      // Elongated dabs along the stroke direction.
      const a = angleAt(jx / cells, jy / (cells * 0.8)) + (hash2(gx, gy, seed + 2) - 0.5) * 0.7;
      const dx = cx - jx;
      const dy = cy - jy;
      const along = dx * Math.cos(a) + dy * Math.sin(a);
      const across = -dx * Math.sin(a) + dy * Math.cos(a);
      const d = along * along * 0.35 + across * across * 1.6;
      if (d < best) {
        best = d;
        bx = jx / cells;
        by = jy / (cells * 0.8);
        bh = a;
      }
    }
  }
  scene(clamp01(bx), clamp01(by), seed, dabColour);
  const wx = x + (fbm(x * 14, y * 14, 2, seed + 9) - 0.5) * 0.012;
  const wy = y + (fbm(x * 14, y * 14, 2, seed + 19) - 0.5) * 0.012;
  scene(clamp01(wx), clamp01(wy), seed, warpColour);
  const dabMix = 0.55;
  let r = mix(warpColour.r, dabColour.r, dabMix);
  let g = mix(warpColour.g, dabColour.g, dabMix);
  let b = mix(warpColour.b, dabColour.b, dabMix);
  // Bristle streaks along the dab's stroke direction.
  const su = x * Math.cos(bh) + y * Math.sin(bh);
  const sv = -x * Math.sin(bh) + y * Math.cos(bh);
  const streak = vnoise(su * 30, sv * 420, seed + 23);
  const bristle = 0.92 + 0.16 * streak;
  r *= bristle;
  g *= bristle;
  b *= bristle;
  // Aged varnish: a warm cast and gentle darkening toward the edges.
  const ex = Math.min(x, 1 - x);
  const ey = Math.min(y, 1 - y);
  const grime = mix(0.8, 1, smoothstep(0, 0.12, Math.min(ex, ey)));
  out.r = r * grime;
  out.g = g * 0.97 * grime;
  out.b = b * 0.86 * grime;
  const weave = 0.5 + 0.5 * Math.sin(x * Math.PI * 2 * 96) * Math.sin(y * Math.PI * 2 * 96);
  const impasto = smoothstep(0.1, 1.2, best) * 0.4 + streak * 0.6;
  out.height = impasto * 0.7 + weave * 0.3;
  out.roughness = 0.34 + 0.14 * streak + 0.1 * (1 - grime);
  out.metalness = 0;
}

function ridge(x: number, base: number, amp: number, freq: number, seed: number): number {
  return base + amp * (fbm(x * freq, 0.5, 4, seed) - 0.5) * 2;
}

const landscapeScene: CanvasScene = (x, y, seed, c) => {
  // Sky: warm cream at the horizon to soft blue-grey overhead, with drifting clouds.
  const skyT = smoothstep(0.5, 1, y);
  setRgb(c, mix(0.86, 0.46, skyT), mix(0.78, 0.56, skyT), mix(0.6, 0.66, skyT));
  const cloud = smoothstep(0.52, 0.72, fbm(x * 3.2, y * 6, 4, seed + 31));
  lerpRgb(c, 0.92, 0.88, 0.78, cloud * 0.8 * smoothstep(0.55, 0.7, y));
  // Far hills: hazy blue.
  const far = ridge(x, 0.56, 0.05, 2.2, seed + 41);
  if (y < far) setRgb(c, 0.5, 0.55, 0.58);
  // Mid hills: olive green, lit along their crests.
  const midH = 0.44 + 0.06 * Math.sin(x * 4.2 + 1.3) + 0.03 * (fbm(x * 5, 0.2, 3, seed + 43) - 0.5);
  if (y < midH) {
    const crest = smoothstep(midH - 0.06, midH, y);
    setRgb(c, mix(0.3, 0.52, crest), mix(0.38, 0.52, crest), mix(0.2, 0.3, crest));
  }
  // Foreground field with a winding ochre path.
  const fore = 0.24 + 0.05 * Math.sin(x * 5.5 + 0.4);
  if (y < fore) {
    setRgb(c, 0.24, 0.26, 0.13);
    lerpRgb(c, 0.32, 0.3, 0.14, fbm(x * 8, y * 8, 3, seed + 47) * 0.6);
  }
  const pathX = 0.42 + 0.2 * Math.sin(y * 7) * (1 - y * 1.5) + (0.3 - y) * 0.5;
  const pathW = 0.012 + (0.32 - y) * 0.16;
  if (y < midH - 0.01 && Math.abs(x - pathX) < pathW) lerpRgb(c, 0.66, 0.54, 0.34, 0.8);
  // A copse of trees on the right-hand hill.
  const tx = (x - 0.73) / 0.11;
  const ty = (y - 0.47) / 0.09;
  const crown = tx * tx + ty * ty < 1 + 0.4 * (fbm(x * 18, y * 18, 2, seed + 53) - 0.5);
  if (crown) setRgb(c, mix(0.12, 0.24, smoothstep(-0.6, 0.8, ty - tx * 0.4)), mix(0.17, 0.28, smoothstep(-0.6, 0.8, ty)), 0.1);
  if (Math.abs(x - 0.735) < 0.006 && y > 0.36 && y < 0.42) setRgb(c, 0.16, 0.11, 0.07);
};

const portraitScene: CanvasScene = (x, y, _seed, c) => {
  // Umber ground with a soft glow behind the sitter.
  const glow = Math.exp(-((x - 0.55) ** 2 + (y - 0.66) ** 2) / 0.05);
  setRgb(c, mix(0.14, 0.32, glow), mix(0.1, 0.24, glow), mix(0.06, 0.15, glow));
  // Bust: a dark coat with a pale collar.
  const bx = (x - 0.5) / 0.36;
  const by = (y - 0.12) / 0.38;
  if (bx * bx + by * by < 1 && y < 0.52) {
    const lit = smoothstep(0.75, 0.2, x);
    setRgb(c, mix(0.08, 0.16, lit), mix(0.08, 0.15, lit), mix(0.1, 0.17, lit));
    // Pale shirt front: a V opening upward between the lapels.
    const shirt = y > 0.3 && Math.abs(x - 0.5) < (y - 0.3) * 0.32;
    if (shirt) setRgb(c, mix(0.46, 0.64, lit), mix(0.43, 0.6, lit), mix(0.38, 0.52, lit));
  }
  // Neck and a featureless, dimly lit head: no likeness, just form and light.
  if (Math.abs(x - 0.5) < 0.045 && y > 0.46 && y < 0.56) setRgb(c, 0.4, 0.3, 0.22);
  const hx = (x - 0.5) / 0.105;
  const hy = (y - 0.655) / 0.135;
  const head = hx * hx + hy * hy;
  if (head < 1) {
    const light = smoothstep(0.9, -0.6, hx + hy * 0.3);
    setRgb(c, mix(0.3, 0.6, light), mix(0.21, 0.46, light), mix(0.15, 0.34, light));
    // Hair mass on the crown and back of the head.
    if (hy > 0.35 - 0.25 * hx * hx || hx > 0.75) setRgb(c, 0.13, 0.09, 0.06);
  }
  // Painted oval spandrels.
  const ox = (x - 0.5) / 0.44;
  const oy = (y - 0.52) / 0.47;
  const oval = smoothstep(0.92, 1.04, ox * ox + oy * oy);
  lerpRgb(c, 0.06, 0.045, 0.03, oval);
};

const seascapeScene: CanvasScene = (x, y, seed, c) => {
  const horizon = 0.47;
  // Fog-bound sky with a pale sun glow.
  const sun = Math.exp(-((x - 0.3) ** 2 * 2 + (y - 0.76) ** 2 * 4) / 0.03);
  const skyT = smoothstep(horizon, 1, y);
  setRgb(c, mix(0.76, 0.6, skyT), mix(0.76, 0.63, skyT), mix(0.72, 0.63, skyT));
  lerpRgb(c, 0.92, 0.86, 0.7, sun * 0.7);
  lerpRgb(c, 0.82, 0.82, 0.79, smoothstep(0.45, 0.75, fbm(x * 2.5, y * 7, 4, seed + 61)) * 0.5);
  // Sea: grey-green, darker toward the viewer, broken by horizontal swells.
  if (y < horizon) {
    const depth = smoothstep(horizon, 0, y);
    setRgb(c, mix(0.5, 0.17, depth), mix(0.56, 0.24, depth), mix(0.56, 0.26, depth));
    const swell = smoothstep(0.55, 0.8, fbm(x * 4, y * 40, 3, seed + 67));
    lerpRgb(c, 0.66, 0.7, 0.68, swell * (0.25 + 0.4 * (1 - depth)));
    lerpRgb(c, 0.9, 0.86, 0.7, sun * 0.3 * Math.exp(-((x - 0.3) ** 2) / 0.01));
  }
  // Headland on the right, receding into the fog; its foot meets the sea along the surf line.
  const land = horizon + smoothstep(0.55, 0.88, x) * 0.2 + 0.035 * (fbm(x * 9, 0.3, 3, seed + 71) - 0.5) * smoothstep(0.55, 0.7, x);
  const foot = horizon - 0.02 - Math.max(0, x - 0.6) * 0.35;
  if (y < land && y > foot && x > 0.5) {
    const near = smoothstep(0.55, 0.95, x);
    setRgb(c, mix(0.5, 0.18, near), mix(0.52, 0.19, near), mix(0.52, 0.18, near));
    lerpRgb(c, 0.27, 0.3, 0.2, near * smoothstep(land - 0.04, land, y) * 0.5);
  }
  // Surf breaking at the foot of the headland.
  if (x > 0.6 && Math.abs(y - foot) < 0.01 + 0.012 * fbm(x * 30, y * 30, 2, seed + 73) && y < land) lerpRgb(c, 0.9, 0.9, 0.86, 0.8);
};

const horizontalStrokes: StrokeAngle = (_x, y) => (y > 0.5 ? 0.15 : 0.05);
const portraitStrokes: StrokeAngle = (x, y) => Math.atan2(y - 0.6, x - 0.5) + Math.PI / 2;

export const paintingLandscape: SurfaceFn = (x, y, seed, out) => painterly(x, y, seed, landscapeScene, horizontalStrokes, out);
export const paintingPortrait: SurfaceFn = (x, y, seed, out) => painterly(x, y, seed, portraitScene, portraitStrokes, out);
export const paintingSeascape: SurfaceFn = (x, y, seed, out) => painterly(x, y, seed, seascapeScene, horizontalStrokes, out);

// ---------------------------------------------------------------------------------------
// Upholstery, china, iron, tile, soot brick
// ---------------------------------------------------------------------------------------

export const leather: SurfaceFn = (x, y, seed, out) => {
  // Pebble grain: inverted ridged noise gives rounded cells with fine creases between them.
  const cell = 1 - Math.abs(tileableFbm(x, y, 90, 90, 2, seed) * 2 - 1);
  const pebble = smoothstep(0.2, 0.9, cell);
  const low = tileableFbm(x, y, 3, 3, 3, seed + 5);
  const crease = smoothstep(0.88, 0.97, 1 - Math.abs(tileableFbm(x, y, 5, 5, 3, seed + 9) * 2 - 1));
  setGrey(out, (0.88 + 0.06 * low + 0.05 * pebble) * (1 - 0.03 * crease), 0.2);
  out.height = pebble * 0.85 - crease * 0.15;
  out.roughness = 0.46 + 0.14 * (1 - pebble) + 0.04 * crease;
  out.metalness = 0;
};

export const velvet: SurfaceFn = (x, y, seed, out) => {
  // Plain pile: only soft, low-frequency nap shading (brushed direction) and fine fibre.
  const nap = tileableFbm(x, y, 3, 2, 3, seed);
  const fibre = tileableFbm(x, y, 128, 128, 2, seed + 3);
  setGrey(out, 0.86 + 0.09 * nap + 0.025 * fibre, 0.05);
  out.height = fibre * 0.5 + nap * 0.5;
  out.roughness = 0.9 + 0.08 * (1 - nap);
  out.metalness = 0;
};

export const linen: SurfaceFn = (x, y, seed, out) => {
  // Plain weave (~3 mm threads at the 25 cm tile) with occasional slubbed threads.
  const threads = 80;
  const wx = Math.sin(x * Math.PI * 2 * threads);
  const wy = Math.sin(y * Math.PI * 2 * threads);
  const weave = 0.5 + 0.5 * wx * wy;
  const rowSlub = hash2(Math.floor(y * threads), 0, seed) > 0.9 ? 1 : 0;
  const colSlub = hash2(Math.floor(x * threads), 1, seed) > 0.92 ? 1 : 0;
  const slub = Math.max(rowSlub, colSlub) * tileableFbm(x, y, 6, 6, 2, seed + 3);
  const low = tileableFbm(x, y, 4, 4, 3, seed + 7);
  setGrey(out, 0.93 + 0.03 * weave + 0.01 * slub + 0.02 * low, 0.15);
  out.height = weave * 0.7 + slub * 0.3;
  out.roughness = 0.82 + 0.08 * weave;
  out.metalness = 0;
};

export const porcelain: SurfaceFn = (x, y, seed, out) => {
  // Near-flat glaze: a faint orange-peel ripple and gentle tone drift.
  const peel = tileableFbm(x, y, 24, 24, 2, seed);
  const drift = tileableFbm(x, y, 2, 2, 3, seed + 3);
  setGrey(out, 0.975 + 0.02 * drift, 0.05);
  out.height = peel * 0.6 + drift * 0.4;
  out.roughness = 0.06 + 0.04 * peel;
  out.metalness = 0;
};

export const castIron: SurfaceFn = (x, y, seed, out) => {
  // Sand-cast surface under stove polish: graphite sheen on the high spots, dull in the pits.
  const sand = tileableFbm(x, y, 48, 48, 3, seed);
  const low = tileableFbm(x, y, 4, 4, 3, seed + 3);
  const rust = smoothstep(0.7, 0.85, tileableFbm(x, y, 5, 5, 4, seed + 7));
  const lum = 0.74 + 0.16 * sand + 0.1 * low;
  out.r = mix(lum, 0.9, rust * 0.3);
  out.g = mix(lum, 0.6, rust * 0.3);
  out.b = mix(lum, 0.45, rust * 0.3);
  out.height = sand * 0.8 + low * 0.2;
  out.roughness = 0.5 + 0.22 * (1 - sand) + 0.2 * rust;
  out.metalness = mix(0.65, 0.2, rust) * (0.75 + 0.25 * sand);
};

export const tile: SurfaceFn = (x, y, seed, out) => {
  // 4 x 4 glazed 10 cm tiles per 40 cm texture tile, 3 mm grout.
  const n = 4;
  const fx = x * n;
  const fy = y * n;
  const ix = Math.floor(fx);
  const iy = Math.floor(fy);
  const lx = fx - ix;
  const ly = fy - iy;
  const grout = 0.015;
  const ex = Math.min(lx, 1 - lx);
  const ey = Math.min(ly, 1 - ly);
  const face = smoothstep(grout, grout + 0.02, ex) * smoothstep(grout, grout + 0.02, ey);
  const tone = hash2(((ix % n) + n) % n, ((iy % n) + n) % n, seed);
  const glaze = tileableFbm(x, y, 12, 12, 2, seed + 3);
  const groutDirt = tileableFbm(x, y, 32, 32, 2, seed + 5);
  const tileLum = 0.94 + 0.04 * tone + 0.02 * glaze;
  const groutLum = 0.6 + 0.08 * groutDirt;
  setGrey(out, mix(groutLum, tileLum, face), 0.1);
  out.height = face * (0.9 + 0.1 * glaze);
  out.roughness = mix(0.92, 0.1 + 0.06 * glaze, face);
  out.metalness = 0;
};

export const sootBrick: SurfaceFn = (x, y, seed, out) => {
  // Firebox brick: same coursing as redBrick, darkened by soot but never a black void.
  // Mortar stays lighter than the brick faces so the courses always read under light.
  const courses = 8;
  const bricksPerRow = 4;
  const rowF = y * courses;
  const row = Math.floor(rowF);
  const inRow = rowF - row;
  const bx = x * bricksPerRow + (row % 2) * 0.5;
  const brick = Math.floor(bx);
  const inBrick = bx - brick;
  const edgeV = smoothstep(0.066, 0.13, Math.min(inRow, 1 - inRow));
  const edgeU = smoothstep(0.022, 0.045, Math.min(inBrick, 1 - inBrick));
  const isBrick = edgeV * edgeU;
  const wrapped = ((brick % bricksPerRow) + bricksPerRow) % bricksPerRow;
  const tone = hash2(wrapped, row, seed);
  const speckle = tileableFbm(x, y, 40, 30, 3, seed + 3);
  // Soot is heaviest up the back and in broad plumes.
  const soot = clamp01(0.45 + 0.4 * tileableFbm(x, y, 3, 2, 4, seed + 7) - 0.15 * tone);
  const glaze = smoothstep(0.62, 0.8, tileableFbm(x, y, 6, 6, 3, seed + 11)); // creosote sheen
  // Soot is a grey-black film: blend toward it (keeps brick hue faintly, never pure black).
  const film = Math.min(0.94, 0.66 + 0.32 * soot);
  const sootLum = 0.13 + 0.05 * speckle;
  const br = mix(mix(0.4, 0.55, tone) * (0.85 + 0.25 * speckle), sootLum * 1.08, film);
  const bg = mix(mix(0.2, 0.26, tone) * (0.85 + 0.25 * speckle), sootLum, film);
  const bb = mix(mix(0.15, 0.19, tone) * (0.85 + 0.25 * speckle), sootLum * 0.92, film);
  const mortar = mix(0.46 + 0.08 * speckle, 0.24, soot * 0.8);
  out.r = mix(mortar, br, isBrick);
  out.g = mix(mortar * 0.98, bg, isBrick);
  out.b = mix(mortar * 0.95, bb, isBrick);
  out.height = isBrick * (0.8 + 0.2 * speckle);
  out.roughness = mix(0.95, 0.86 - 0.3 * glaze + 0.06 * speckle, isBrick);
  out.metalness = 0;
};

// ---------------------------------------------------------------------------------------
// Outdoor
// ---------------------------------------------------------------------------------------

export const grass: SurfaceFn = (x, y, seed, out) => {
  const clumps = tileableFbm(x, y, 8, 8, 3, seed);
  const blades = tileableFbm(x, y, 64, 64, 2, seed + 3);
  const dry = 0.5 * smoothstep(0.6, 0.8, tileableFbm(x, y, 3, 3, 3, seed + 5));
  const lit = smoothstep(0.3, 0.75, clumps);
  const lum = 0.7 + 0.2 * lit + 0.1 * blades;
  out.r = lum * (0.95 + 0.25 * dry);
  out.g = lum * (1 + 0.04 * dry);
  out.b = lum * (0.9 - 0.15 * dry);
  out.height = clumps * 0.6 + blades * 0.4;
  out.roughness = 0.88 + 0.08 * (1 - lit);
  out.metalness = 0;
};

export const sand: SurfaceFn = (x, y, seed, out) => {
  const warp = tileableFbm(x, y, 3, 3, 3, seed);
  const ripple = 0.5 + 0.5 * Math.sin((y * 14 + warp * 2.5) * Math.PI * 2);
  const grain = tileableFbm(x, y, 96, 96, 2, seed + 3);
  const shell = hash2(Math.floor(x * 160), Math.floor(y * 160), seed + 5) > 0.992 ? 1 : 0;
  setGrey(out, (0.88 + 0.05 * ripple + 0.06 * grain) * (1 + 0.1 * shell), 0.25);
  out.height = ripple * 0.6 + grain * 0.4;
  out.roughness = 0.93 + 0.05 * grain;
  out.metalness = 0;
};

export const asphalt: SurfaceFn = (x, y, seed, out) => {
  const low = tileableFbm(x, y, 4, 4, 4, seed);
  const cell = 200;
  const speck = hash2(Math.floor(x * cell), Math.floor(y * cell), seed + 3);
  const aggregate = smoothstep(0.82, 0.95, speck);
  const crackField = Math.abs(tileableFbm(x, y, 3, 3, 4, seed + 7) - 0.5);
  const crack = 1 - smoothstep(0.004, 0.012, crackField);
  const patch = smoothstep(0.66, 0.7, tileableFbm(x, y, 2, 2, 3, seed + 11));
  setGrey(out, (0.76 + 0.1 * low + 0.22 * aggregate) * (1 - 0.35 * crack) * (1 - 0.12 * patch), 0.05);
  out.height = 0.5 * aggregate + 0.3 * low - 0.6 * crack;
  out.roughness = 0.86 + 0.08 * (1 - aggregate) - 0.08 * patch;
  out.metalness = 0;
};

export const stucco: SurfaceFn = (x, y, seed, out) => {
  const blotch = tileableFbm(x, y, 5, 5, 4, seed);
  const bump = tileableFbm(x, y, 40, 40, 3, seed + 3);
  const lace = smoothstep(0.55, 0.75, tileableFbm(x, y, 14, 14, 3, seed + 5)); // knock-down splats
  setGrey(out, 0.86 + 0.07 * blotch + 0.05 * bump + 0.02 * lace, 0.2);
  out.height = bump * 0.5 + lace * 0.5;
  out.roughness = 0.9 + 0.06 * bump - 0.04 * lace;
  out.metalness = 0;
};

export const rustedSteel: SurfaceFn = (x, y, seed, out) => {
  const base = tileableFbm(x, y, 4, 4, 5, seed);
  // Rust runs downward: stretch the noise vertically.
  const streak = tileableFbm(x, y, 12, 2, 4, seed + 3);
  const rustMask = smoothstep(0.42, 0.62, base * 0.6 + streak * 0.4);
  const pit = tileableFbm(x, y, 64, 64, 2, seed + 7);
  const flake = smoothstep(0.7, 0.85, tileableFbm(x, y, 20, 20, 3, seed + 11));
  const steel = 0.36 + 0.08 * pit;
  const rr = mix(0.42, 0.62, flake) * (0.85 + 0.25 * pit);
  const rg = mix(0.2, 0.32, flake) * (0.85 + 0.25 * pit);
  const rb = mix(0.09, 0.14, flake) * (0.85 + 0.25 * pit);
  out.r = mix(steel, rr, rustMask);
  out.g = mix(steel * 1.01, rg, rustMask);
  out.b = mix(steel * 1.03, rb, rustMask);
  out.height = rustMask * (0.6 + 0.4 * pit) + flake * 0.2;
  out.roughness = mix(0.42 + 0.1 * pit, 0.92, rustMask);
  out.metalness = mix(0.9, 0.08, rustMask);
};
