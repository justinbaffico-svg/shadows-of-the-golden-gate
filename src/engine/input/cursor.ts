import { Matrix4, Vector2, Vector4, type PerspectiveCamera } from "three";
import type { CanvasRect, Vector2Like } from "./types.js";

/**
 * NDC / CSS-pixel projection and the Magnetic Sleuth Cursor
 * (docs/specs/step3a-camera-and-capsule-math.md §5).
 *
 * All screen quantities are CSS pixels in the same client origin as the canvas
 * rectangle. Device pixel ratio never enters these formulas.
 */

export const MAGNETIC_CURSOR = {
  speedPxPerSecond: 700,
  captureRadiusPx: 48,
  releaseRadiusPx: 64,
  pushAwayMagnitude: 0.65,
  maxDamping: 0.65,
  lambdaPerSecond: 18,
  minHitTargetPx: 44,
} as const;

export interface CursorState {
  readonly position: Vector2Like;
  readonly velocity: Vector2Like;
  readonly targetId?: string;
}

export interface CursorTarget {
  readonly id: string;
  readonly cssPosition: Vector2Like;
  /** Visibility, occlusion and story eligibility are decided by the caller. */
  readonly eligible: boolean;
}

type WorldPoint =
  | readonly [x: number, y: number, z: number]
  | { readonly x: number; readonly y: number; readonly z: number }
  | { readonly position: readonly [x: number, y: number, z: number] };

function toTuple(point: WorldPoint): readonly [number, number, number] {
  if (Array.isArray(point)) {
    return point as readonly [number, number, number];
  }
  if ("position" in point) {
    return point.position;
  }
  const p = point as { x: number; y: number; z: number };
  return [p.x, p.y, p.z];
}

const scratchView = new Matrix4();
const scratchClip = new Vector4();

/**
 * Projects a world point to client CSS pixels even when it lies outside the view frustum (only
 * points behind the camera return `null`). For extents such as a standee's feet and head,
 * where one end may be off screen while the figure is plainly in view.
 */
export function projectPointUnclipped(
  target: readonly [number, number, number],
  camera: PerspectiveCamera,
  canvasRect: CanvasRect,
): Vector2 | null {
  const [x, y, z] = target;
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return null;
  camera.updateMatrixWorld();
  scratchView.copy(camera.matrixWorld).invert();
  const clip = scratchClip.set(x, y, z, 1).applyMatrix4(scratchView).applyMatrix4(camera.projectionMatrix);
  if (!(clip.w > 1e-4)) return null;
  return new Vector2(
    canvasRect.left + ((clip.x / clip.w + 1) * canvasRect.width) / 2,
    canvasRect.top + ((1 - clip.y / clip.w) * canvasRect.height) / 2,
  );
}

/**
 * Projects a world anchor to client CSS pixels. Returns `null` when the anchor is
 * behind the camera (`c.w <= 0`) or outside the standard WebGL clip volume.
 * Occlusion is not tested here.
 */
export function projectHotspot(
  target: WorldPoint,
  camera: PerspectiveCamera,
  canvasRect: CanvasRect,
): Vector2 | null {
  const [x, y, z] = toTuple(target);
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
    return null;
  }
  camera.updateMatrixWorld();
  scratchView.copy(camera.matrixWorld).invert();
  const clip = scratchClip.set(x, y, z, 1).applyMatrix4(scratchView).applyMatrix4(camera.projectionMatrix);
  if (!(clip.w > 0)) {
    return null;
  }
  if (Math.abs(clip.x) > clip.w || Math.abs(clip.y) > clip.w || Math.abs(clip.z) > clip.w) {
    return null;
  }
  const ndcX = clip.x / clip.w;
  const ndcY = clip.y / clip.w;
  return new Vector2(
    canvasRect.left + ((ndcX + 1) * canvasRect.width) / 2,
    canvasRect.top + ((1 - ndcY) * canvasRect.height) / 2,
  );
}

/** Client CSS-pixel cursor → NDC for ray picking (same origin as `projectHotspot`). */
export function cursorToNdc(cursor: Vector2Like, canvasRect: CanvasRect): Vector2 {
  const width = canvasRect.width > 0 ? canvasRect.width : 1;
  const height = canvasRect.height > 0 ? canvasRect.height : 1;
  return new Vector2(
    (2 * (cursor.x - canvasRect.left)) / width - 1,
    1 - (2 * (cursor.y - canvasRect.top)) / height,
  );
}

function distance(a: Vector2Like, b: Vector2Like): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Advances the magnetic cursor by `dt` seconds.
 *
 * `stick` is the already dead-zoned left stick (`InputFrame.cursorStick`). The magnet
 * only damps velocity near a captured target; it never pulls the cursor or selects
 * anything by itself. Target retention is evaluated at the frame's starting position.
 */
export function updateMagneticCursor(
  state: CursorState,
  stick: Vector2Like,
  targets: readonly CursorTarget[],
  dt: number,
  canvasRect: CanvasRect,
): CursorState {
  const { speedPxPerSecond, captureRadiusPx, releaseRadiusPx, pushAwayMagnitude, maxDamping, lambdaPerSecond } =
    MAGNETIC_CURSOR;
  const gx = Number.isFinite(stick.x) ? stick.x : 0;
  const gy = Number.isFinite(stick.y) ? stick.y : 0;
  const magnitude = Math.hypot(gx, gy);
  const position = state.position;

  // Keep the current target until it is ineligible, beyond 64 px, or pushed away from.
  let target: CursorTarget | undefined;
  if (state.targetId !== undefined) {
    const current = targets.find((candidate) => candidate.id === state.targetId);
    if (current && current.eligible) {
      const d = distance(position, current.cssPosition);
      const towardX = current.cssPosition.x - position.x;
      const towardY = current.cssPosition.y - position.y;
      const pushingAway =
        magnitude > pushAwayMagnitude && (d < 1e-6 || gx * towardX + gy * towardY <= 0);
      if (d <= releaseRadiusPx && !pushingAway) {
        target = current;
      }
    }
  }

  // Capture requires a gentle stick (≤ 0.65) and a target within 48 px.
  if (!target && magnitude <= pushAwayMagnitude) {
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const candidate of targets) {
      if (!candidate.eligible) continue;
      const d = distance(position, candidate.cssPosition);
      if (d > captureRadiusPx) continue;
      if (d < bestDistance || (d === bestDistance && target !== undefined && candidate.id < target.id)) {
        bestDistance = d;
        target = candidate;
      }
    }
  }

  const step = Number.isFinite(dt) && dt > 0 ? dt : 0;
  if (step === 0) {
    return target
      ? { position: { ...position }, velocity: { ...state.velocity }, targetId: target.id }
      : { position: { ...position }, velocity: { ...state.velocity } };
  }

  let damping = 0;
  if (target) {
    const d = distance(position, target.cssPosition);
    const closeness = 1 - Math.min(Math.max(d / releaseRadiusPx, 0), 1);
    damping = closeness * closeness;
  }
  const goalScale = speedPxPerSecond * (1 - maxDamping * damping);
  const goalX = gx * goalScale;
  const goalY = gy * goalScale;

  // Exact integration of dv/dt = −λ (v − vGoal) over the frame.
  const decay = Math.exp(-lambdaPerSecond * step);
  const lagX = state.velocity.x - goalX;
  const lagY = state.velocity.y - goalY;
  let velocityX = goalX + lagX * decay;
  let velocityY = goalY + lagY * decay;
  let nextX = position.x + goalX * step + (lagX * (1 - decay)) / lambdaPerSecond;
  let nextY = position.y + goalY * step + (lagY * (1 - decay)) / lambdaPerSecond;

  const minX = canvasRect.left;
  const maxX = canvasRect.left + canvasRect.width;
  const minY = canvasRect.top;
  const maxY = canvasRect.top + canvasRect.height;
  if (nextX <= minX) {
    nextX = minX;
    if (velocityX < 0) velocityX = 0;
  } else if (nextX >= maxX) {
    nextX = maxX;
    if (velocityX > 0) velocityX = 0;
  }
  if (nextY <= minY) {
    nextY = minY;
    if (velocityY < 0) velocityY = 0;
  } else if (nextY >= maxY) {
    nextY = maxY;
    if (velocityY > 0) velocityY = 0;
  }

  const next = { position: { x: nextX, y: nextY }, velocity: { x: velocityX, y: velocityY } };
  return target ? { ...next, targetId: target.id } : next;
}

/** `true` when ✕ may activate `targetId`: the cursor is captured on an eligible target. */
export function cursorCanActivate(state: CursorState, targets: readonly CursorTarget[]): boolean {
  return (
    state.targetId !== undefined &&
    targets.some((candidate) => candidate.id === state.targetId && candidate.eligible)
  );
}
