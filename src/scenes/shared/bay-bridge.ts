import { Color } from "three";
import { type BayGeometry, type Point, polar } from "./bay-geometry.js";

export interface BridgeLayer {
  readonly kind: "bridge";
  /** Tower bases in plan, [compass bearing, distance]. Heights are above the water. */
  readonly towers: readonly [readonly [number, number], readonly [number, number]];
  readonly height: number;
  readonly water: number;
  readonly style: "gate" | "bay" | "fort";
  readonly haze: number;
}

// These same tower positions drive the single-pass water reflections.
export const BAY_SPANS = {
  presidio: {
    kind: "bridge",
    style: "gate",
    towers: [
      [-38, 94],
      [-2, 184],
    ],
    height: 39,
    water: -3,
    haze: 0.078,
  },
  fort: {
    kind: "bridge",
    style: "fort",
    towers: [
      [0, 156],
      [0, 210],
    ],
    height: 88,
    water: -2.6,
    haze: 0.21,
  },
  wharf: {
    kind: "bridge",
    style: "gate",
    towers: [
      [-61, 161],
      [-42, 199],
    ],
    height: 24,
    water: -3.6,
    haze: 0.175,
  },
  landsEnd: {
    kind: "bridge",
    style: "gate",
    towers: [
      [62, 152],
      [43, 192],
    ],
    height: 27,
    water: -3,
    haze: 0.185,
  },
  alcatraz: {
    kind: "bridge",
    style: "gate",
    towers: [
      [-122, 166],
      [-102, 195],
    ],
    height: 25,
    water: -1.4,
    haze: 0.13,
  },
} as const satisfies Record<string, BridgeLayer>;

export type BayView = keyof typeof BAY_SPANS;
export const ISLAND_CENTRE: Point = [-15, 0, -35];

export function deckHeight(span: BridgeLayer): number {
  return span.style === "fort" ? 34.75 - span.water : span.height * 0.294;
}

export function spanFootprint(spec: BridgeLayer) {
  const [ax, , az] = polar(...spec.towers[0], spec.water);
  const [bx, , bz] = polar(...spec.towers[1], spec.water);
  return [ax, az, bx, bz] as const;
}

/**
 * Project the span in a straight line between the towers. It has its own local
 * along/across axes, independent of the curved sky. Two equal compass bearings
 * are fine at Fort Point because the towers are at different depths.
 */
export function addBridge(mesh: BayGeometry, spec: BridgeLayer, fog: Color, night: boolean) {
  const { water, height: H, style } = spec;
  const [x0, z0, x1, z1] = spanFootprint(spec);
  const dx = x1 - x0,
    dz = z1 - z0,
    length = Math.hypot(dx, dz);
  const at = (t: number, w: number, h: number): Point => [
    x0 + dx * t - (dz * w) / length,
    water + h,
    z0 + dz * t + (dx * w) / length,
  ];
  const fort = style === "fort",
    silver = style === "bay";
  const closeView = fort || spec.towers[0][1] < 100;
  // Match level_4_fort_point.py: the arch deck ends at -156, 28.4 m wide,
  // with its road surface at world height 34.75 m.
  const deck = deckHeight(spec);
  const edge = fort ? 14.2 : H * 0.068,
    leg = fort ? 16.5 : H * 0.091;
  const start = fort ? 0 : -0.37,
    end = fort ? 1.14 : closeView ? 1.2 : 1.32;
  const steel = (hex: string) => {
    const c = new Color(hex).multiplyScalar(night ? 0.29 : 1);
    return c.lerp(fog, spec.haze * (night ? 1.25 : 1));
  };
  const orange = steel(silver ? "#8198a6" : "#c53f21");
  const shade = steel(silver ? "#415365" : "#792a1d");
  const lit = steel(silver ? "#b6bfbd" : "#f77538");
  const road = steel("#45535b"),
    pier = steel("#686562"),
    concrete = steel("#978f7b");
  const lamp = new Color("#ffb160").multiplyScalar(3.1),
    beacon = new Color("#ff3a1c").multiplyScalar(5);
  const thickness = H * 0.036;
  // Deck top, underside and two trussed edges.
  const surface = (h: number, c: Color) =>
    mesh.quad(c, at(start, -edge, h), at(end, -edge, h), at(end, edge, h), at(start, edge, h));
  surface(deck, road);
  surface(deck - thickness, shade);
  const sides = [-1, 1];
  for (const side of sides) {
    const x = side * edge;
    const strip = (a: number, b: number, y: number, z: number, h: number, c: Color) => {
      mesh.quad(c, at(a, x, y), at(b, x, z), at(b, x, z + h), at(a, x, y + h));
    };
    strip(start, end, deck - thickness, deck - thickness, H * 0.009, shade);
    strip(start, end, deck - H * 0.009, deck - H * 0.009, H * 0.015, orange);
    const n = closeView ? 48 : 24;
    for (let i = 0; i < n; i++) {
      const a = start + ((end - start) * i) / n,
        b = start + ((end - start) * (i + 1)) / n;
      const lo = deck - thickness + H * 0.008,
        hi = deck - H * 0.009;
      strip(a, b, i % 2 ? hi : lo, i % 2 ? lo : hi, H * 0.005, orange);
      if (night && i % 2 === 0) mesh.light(at(a, x, deck + H * 0.012), H * (closeView ? 0.006 : 0.009), lamp);
    }
  }

  const box = (
    t: number,
    w: number,
    halfWidth: number,
    depth: number,
    low: number,
    high: number,
    front: Color,
    side: Color,
    taper = 1,
  ) => {
    const section = (h: number, s: number) =>
      [
        at(t - (depth * s) / length, w - halfWidth * s, h),
        at(t - (depth * s) / length, w + halfWidth * s, h),
        at(t + (depth * s) / length, w + halfWidth * s, h),
        at(t + (depth * s) / length, w - halfWidth * s, h),
      ] as const;
    const a = section(low, 1),
      b = section(high, taper);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      mesh.quad(i % 2 ? side : front, a[i]!, a[j]!, b[j]!, b[i]!);
    }
    mesh.quad(front, ...b);
  };

  // Sink the cable anchors into concrete at the ends of both approach spans.
  // Fort Point starts on the existing truss, so it needs no landward end cap.
  if (!fort) {
    for (const t of [start, end]) {
      box(t, 0, leg * 1.47, H * 0.072, -0.45, deck - thickness, concrete, pier, 0.78);
      box(t, 0, leg * 1.19, H * 0.05, deck - thickness, deck + H * 0.035, pier, concrete, 0.85);
      const ramp = t < 0 ? t + 0.115 : t - 0.11;
      box(ramp, 0, edge * 0.94, H * 0.014, -0.45, deck - thickness, concrete, pier, 0.84);
    }
  }
  // Concrete footings, tapering shafts, inset portals and stepped tower crowns.
  for (const t of [0, 1]) {
    box(t, 0, leg * 1.52, H * 0.068, -0.45, H * 0.044, concrete, pier, 0.87);
    box(t, 0, leg * 1.29, H * 0.044, H * 0.044, H * 0.07, pier, concrete);
    for (const s of sides) {
      const x = leg * s;
      box(t, x, H * 0.028, H * 0.028, H * 0.07, deck, orange, shade, 0.86);
      box(t, x, H * 0.024, H * 0.024, deck, H * 0.958, orange, shade, 0.66);
      box(t, x, H * 0.016, H * 0.017, H * 0.958, H, lit, orange, 0.74);
      if (closeView) {
        // Sun-catching ribs on the two outer corners of each tower.
        for (const face of sides) {
          const a = t + (face * H * 0.0241) / length,
            b = t + (face * H * 0.0161) / length;
          mesh.quad(
            lit,
            at(a, x + s * H * 0.023, deck),
            at(a, x + s * H * 0.016, deck),
            at(b, x + s * H * 0.011, H * 0.958),
            at(b, x + s * H * 0.015, H * 0.958),
          );
        }
      }
      if (night) mesh.light(at(t, x, H * 1.009), H * (closeView ? 0.009 : 0.015), beacon);
    }
    for (const f of [0.22, 0.44, 0.644, 0.816, 0.954]) {
      const h = deck + (H - deck) * f;
      box(t, 0, leg, H * 0.012, h - H * 0.027, h, orange, shade);
    }
    for (const h of [deck * 0.52, deck - thickness]) {
      box(t, 0, leg, H * 0.015, h - H * 0.027, h, orange, shade);
    }
  }
  // Face the narrow edge of each wire toward the viewing area. A vertical-only
  // ribbon would disappear on a steep cable or a nearly end-on view.
  const wire = (p: Point, q: Point, width: number, c: Color) => {
    const vx = q[0] - p[0],
      vy = q[1] - p[1],
      vz = q[2] - p[2];
    const nx = vy * p[2] - vz * p[1],
      ny = vz * p[0] - vx * p[2],
      nz = vx * p[1] - vy * p[0];
    const k = width / (2 * Math.max(1e-8, Math.hypot(nx, ny, nz)));
    const off = (v: Point, s: number): Point => [v[0] + s * k * nx, v[1] + s * k * ny, v[2] + s * k * nz];
    mesh.quad(c, off(p, -1), off(q, -1), off(q, 1), off(p, 1));
  };
  const saddle = H * 0.976;
  const cable = (t: number) => {
    if (t < 0 || t > 1) {
      const u = t < 0 ? (t - start) / -start : (end - t) / (end - 1);
      return deck + (saddle - deck) * u * (0.72 + 0.28 * u);
    }
    const low = deck + H * 0.055;
    return low + (saddle - low) * (2 * t - 1) ** 2;
  };
  const sections = [
    [start, 0, closeView ? 9 : 5],
    [0, 1, closeView ? 32 : 18],
    [1, end, closeView ? 9 : 5],
  ] as const;
  for (const s of sides) {
    for (const [a, b, count] of sections) {
      if (a === b) continue;
      for (let i = 0; i < count; i++) {
        const t = a + ((b - a) * i) / count,
          next = a + ((b - a) * (i + 1)) / count;
        const p = at(t, s * edge, cable(t));
        wire(p, at(next, s * edge, cable(next)), H * (closeView ? 0.009 : 0.013), s === 1 ? orange : shade);
        if (i && (closeView || s === 1)) wire(p, at(t, s * edge, deck), H * (closeView ? 0.003 : 0.006), orange);
      }
    }
  }
  // The brick fort sits under the south approach at the bluff.
  if (closeView && !fort) {
    for (const s of sides) {
      const x = s * edge;
      const arch = (u: number) => deck - thickness - H * (0.013 + 0.25 * (2 * u - 1) ** 2);
      for (let i = 0; i < 14; i++) {
        const u = i / 14,
          v = (i + 1) / 14,
          a = start + u * 0.267,
          b = start + v * 0.267;
        mesh.quad(orange, at(a, x, arch(u)), at(b, x, arch(v)), at(b, x, arch(v) - H * 0.018), at(a, x, arch(u) - H * 0.018));
        if (i % 2 === 0) wire(at(a, x, arch(u)), at(a, x, deck - thickness), H * 0.008, shade);
      }
    }
  }
}
