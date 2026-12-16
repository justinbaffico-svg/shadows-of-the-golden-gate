import { SLOTS, type ShapeClass, type SlotSpec } from "./logic.js";

/**
 * Puzzle 15 — fanlight geometry (pure; no DOM).
 *
 * Turns the ring data in `logic.ts` into polygons in "window units": a 208 × 110 transom whose
 * fan is centred on the sill at (104, 104) with an outer radius of 100. The same polygons draw
 * the glass, clip the slot buttons' hit areas and outline the lead came, so the three can never
 * drift apart.
 */

export const WINDOW = { width: 208, height: 110, cx: 104, cy: 104, frame: 4 } as const;

export type Point = readonly [number, number];

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Fan polar → window units. 0° is the left end of the sill, 90° the crown, 180° the right end. */
export function fanPoint(radius: number, degrees: number): Point {
  const radians = (degrees * Math.PI) / 180;
  return [WINDOW.cx - radius * Math.cos(radians), WINDOW.cy - radius * Math.sin(radians)];
}

function arc(radius: number, from: number, to: number, stepDeg: number): Point[] {
  const steps = Math.max(1, Math.ceil(Math.abs(to - from) / stepDeg));
  return Array.from({ length: steps + 1 }, (_, index) => fanPoint(radius, from + ((to - from) * index) / steps));
}

/** Outline of a channel, clockwise, with arcs flattened every `stepDeg` degrees. */
export function slotPolygon(slot: SlotSpec, stepDeg = 3): Point[] {
  if (slot.shape === "spandrel") {
    const left = slot.a0 < 90;
    const edge = left ? WINDOW.frame : WINDOW.width - WINDOW.frame;
    const corner: Point[] = [
      [edge, WINDOW.cy],
      [edge, WINDOW.frame],
      [WINDOW.cx, WINDOW.frame],
    ];
    return [...corner, ...arc(slot.r0, 90, left ? 0 : 180, stepDeg).slice(1, -1)];
  }
  const outer = arc(slot.r1, slot.a0, slot.a1, stepDeg);
  if (slot.r0 <= 0) return outer; // The rosette: its sill edge closes the half-disc.
  return [...outer, ...arc(slot.r0, slot.a1, slot.a0, stepDeg)];
}

export function polygonPath(points: readonly Point[]): string {
  return `${points.map(([x, y], index) => `${index === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`).join(" ")} Z`;
}

export function boundsOf(points: readonly Point[]): Box {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of points) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

export function centreOf(box: Box): Point {
  return [box.x + box.w / 2, box.y + box.h / 2];
}

export function rotatePoints(points: readonly Point[], degrees: number, [ox, oy]: Point): Point[] {
  const radians = (degrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return points.map(([x, y]) => [ox + (x - ox) * cos - (y - oy) * sin, oy + (x - ox) * sin + (y - oy) * cos]);
}

export function scalePoints(points: readonly Point[], factor: number, [ox, oy]: Point): Point[] {
  return points.map(([x, y]) => [ox + (x - ox) * factor, oy + (y - oy) * factor]);
}

export interface SlotShape {
  readonly slot: SlotSpec;
  readonly points: readonly Point[];
  readonly path: string;
  readonly box: Box;
  /** Where the etched colour initial sits. */
  readonly label: Point;
  /** Slightly inset outline for the bevel highlight (null where a simple inset would misfit). */
  readonly bevel: string | null;
  /** Bounding box of the button laid over the channel. */
  readonly hitBox: Box;
  /** `clip-path: polygon(...)` for that button, so its hit area is the channel itself. */
  readonly clip: string;
}

const SPANDREL_HIT = 46;

/**
 * A spandrel tapers to nothing along the top rail and the jamb. Its button covers only the
 * meaty corner, so the button's centre (which the D-Pad focus snap steers by) lies in the glass.
 */
function hitPolygon(slot: SlotSpec, points: readonly Point[]): readonly Point[] {
  if (slot.shape !== "spandrel") return points;
  const left = slot.a0 < 90;
  const minX = left ? WINDOW.frame : WINDOW.width - WINDOW.frame - SPANDREL_HIT;
  const maxX = minX + SPANDREL_HIT;
  const maxY = WINDOW.frame + SPANDREL_HIT;
  return points.map(([x, y]) => [Math.min(maxX, Math.max(minX, x)), Math.min(maxY, y)] as Point);
}

function labelPoint(slot: SlotSpec): Point {
  if (slot.shape === "spandrel") return [slot.a0 < 90 ? 21 : WINDOW.width - 21, 21];
  if (slot.shape === "sunburst") return [WINDOW.cx, WINDOW.cy - 4.2];
  return fanPoint((slot.r0 + slot.r1) / 2, (slot.a0 + slot.a1) / 2);
}

function clipOf(points: readonly Point[], box: Box): string {
  return `polygon(${points
    .map(([x, y]) => `${(((x - box.x) / box.w) * 100).toFixed(2)}% ${(((y - box.y) / box.h) * 100).toFixed(2)}%`)
    .join(", ")})`;
}

export const SLOT_SHAPES: Readonly<Record<string, SlotShape>> = Object.fromEntries(
  SLOTS.map((slot) => {
    const points = slotPolygon(slot);
    const box = boundsOf(points);
    const hit = hitPolygon(slot, points);
    const hitBox = boundsOf(hit);
    const bevel = slot.shape === "spandrel" ? null : polygonPath(scalePoints(points, 0.8, centreOf(box)));
    const shape: SlotShape = {
      slot,
      points,
      path: polygonPath(points),
      box,
      label: labelPoint(slot),
      bevel,
      hitBox,
      clip: clipOf(hit, hitBox),
    };
    return [slot.id, shape];
  }),
);

export interface LooseShape {
  /** The shard lying loose and upright, centred on (0, 0). */
  readonly points: readonly Point[];
  readonly path: string;
  readonly bevel: string | null;
  readonly label: Point;
  /** Radius of the circle that contains it at any rotation. */
  readonly reach: number;
  /** Translation from window units to this loose frame (for art authored in window units). */
  readonly offset: Point;
}

function looseShape(shape: ShapeClass): LooseShape {
  const slot = SLOTS.find((candidate) => candidate.shape === shape) as SlotSpec;
  const raw = slotPolygon(slot);
  // Ring shards rest with their axis vertical; the rosette and spandrels are drawn as cut.
  const tilt = shape === "sunburst" || shape === "spandrel" ? 0 : 90 - (slot.a0 + slot.a1) / 2;
  const pivot: Point = [WINDOW.cx, WINDOW.cy];
  const upright = rotatePoints(raw, tilt, pivot);
  const [cx, cy] = centreOf(boundsOf(upright));
  const points = upright.map(([x, y]) => [x - cx, y - cy] as Point);
  const [lx, ly] = rotatePoints([labelPoint(slot)], tilt, pivot)[0] as Point;
  return {
    points,
    path: polygonPath(points),
    bevel: shape === "spandrel" ? null : polygonPath(scalePoints(points, 0.8, [0, 0])),
    label: [lx - cx, ly - cy],
    reach: Math.max(...points.map(([x, y]) => Math.hypot(x, y))),
    offset: [-cx, -cy],
  };
}

export const LOOSE_SHAPES: Readonly<Record<ShapeClass, LooseShape>> = {
  sunburst: looseShape("sunburst"),
  wedge: looseShape("wedge"),
  pane: looseShape("pane"),
  arch: looseShape("arch"),
  spandrel: looseShape("spandrel"),
};

/** Painted rays of the sunburst, as segments relative to the fan centre (rosette radius 25). */
export const SUN_RAYS: readonly (readonly [Point, Point])[] = [15, 40, 65, 90, 115, 140, 165].map((degrees, index) => {
  const [x0, y0] = fanPoint(6.5, degrees);
  const [x1, y1] = fanPoint(index % 2 === 0 ? 21.5 : 17, degrees);
  return [
    [x0, y0],
    [x1, y1],
  ] as const;
});
