import { Quaternion, Vector3 } from "three";
import type { PuzzleId } from "../../contracts/puzzles.js";
import type { ZoneId } from "../../contracts/zones.js";
import type { InspectionMeta } from "../../engine/camera/transitions.js";
import { ZONE_SCENES } from "../../scenes/index.js";
import type { HotspotAnchor3D } from "../../scenes/types.js";
import {
  DEFAULT_FACE_SIZE,
  PUZZLE_PRESENTATION,
  type PuzzleDeviceAnchor,
} from "./presentation-data.js";

/**
 * Pure geometry for tier A (docs/12 section 2.3 and 2.4): device anchor -> `InspectionMeta`
 * for the camera planner, the four corners of the device face, and the face's on-screen
 * rectangle that the panel scales in from.
 */

type Tuple3 = readonly [number, number, number];

/** Bounding sphere padding over the face's half diagonal. */
export const BOUNDS_PADDING = 1.15;

/** An anchor resolved against its hotspot, in the hotspot's (level) space. */
export interface ResolvedDeviceAnchor {
  readonly puzzleId: PuzzleId;
  readonly hotspotId: string;
  readonly focus: Tuple3;
  readonly faceNormal?: Tuple3;
  readonly faceSize: readonly [number, number];
  readonly boundsRadius: number;
  readonly targetColliderIds: readonly string[];
}

/** On-screen rectangle in client CSS pixels. */
export interface DeviceRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export function boundsRadiusFor(faceSize: readonly [number, number] = DEFAULT_FACE_SIZE): number {
  return 0.5 * Math.hypot(faceSize[0], faceSize[1]) * BOUNDS_PADDING;
}

export function resolveAnchor(
  puzzleId: PuzzleId,
  anchor: PuzzleDeviceAnchor,
  hotspot: Pick<HotspotAnchor3D, "position" | "markerPosition">,
): ResolvedDeviceAnchor {
  const base = hotspot.markerPosition ?? hotspot.position;
  const offset = anchor.focusOffset ?? [0, 0, 0];
  const faceSize = anchor.faceSize ?? DEFAULT_FACE_SIZE;
  return {
    puzzleId,
    hotspotId: anchor.hotspotId,
    focus: [base[0] + offset[0], base[1] + offset[1], base[2] + offset[2]],
    ...(anchor.faceNormal ? { faceNormal: anchor.faceNormal } : {}),
    faceSize,
    boundsRadius: boundsRadiusFor(faceSize),
    targetColliderIds: anchor.targetColliderIds ?? [],
  };
}

/** docs/12 section 2.3 derivation table. */
export function toInspectionMeta(
  anchor: PuzzleDeviceAnchor,
  hotspot: Pick<HotspotAnchor3D, "position" | "markerPosition">,
): InspectionMeta {
  const focus = (hotspot.markerPosition ?? hotspot.position);
  const offset = anchor.focusOffset ?? [0, 0, 0];
  const faceSize = anchor.faceSize ?? DEFAULT_FACE_SIZE;
  const normal = anchor.faceNormal;
  return {
    focus: new Vector3(focus[0] + offset[0], focus[1] + offset[1], focus[2] + offset[2]),
    boundsRadius: boundsRadiusFor(faceSize),
    ...(normal ? { preferredViewDirection: new Vector3(-normal[0], -normal[1], -normal[2]) } : {}),
    targetColliderIds: [...(anchor.targetColliderIds ?? [])],
  };
}

/** The hotspot of `zoneId` with this id, if the zone has it. */
export function zoneHotspot(zoneId: string, hotspotId: string): HotspotAnchor3D | undefined {
  return ZONE_SCENES[zoneId as ZoneId]?.hotspots.find((hotspot) => hotspot.hotspotId === hotspotId);
}

/** Every device anchor whose hotspot belongs to `zoneId`, as camera metadata keyed by hotspot id. */
export function metasForZone(zoneId: string): Readonly<Record<string, InspectionMeta>> {
  const metas: Record<string, InspectionMeta> = {};
  for (const spec of Object.values(PUZZLE_PRESENTATION)) {
    for (const anchor of spec.anchors) {
      const hotspot = zoneHotspot(zoneId, anchor.hotspotId);
      if (hotspot) metas[anchor.hotspotId] = toInspectionMeta(anchor, hotspot);
    }
  }
  return metas;
}

/** The anchor of `puzzleId` owned by `hotspotId` in `zoneId`, resolved. */
export function anchorForHotspot(
  puzzleId: PuzzleId,
  zoneId: string,
  hotspotId: string,
): ResolvedDeviceAnchor | undefined {
  const anchor = PUZZLE_PRESENTATION[puzzleId].anchors.find((entry) => entry.hotspotId === hotspotId);
  const hotspot = anchor ? zoneHotspot(zoneId, hotspotId) : undefined;
  return anchor && hotspot ? resolveAnchor(puzzleId, anchor, hotspot) : undefined;
}

/**
 * The anchor to use when something other than its hotspot opened the puzzle (a dialogue): the
 * first listed anchor whose hotspot is in `zoneId`.
 */
export function firstAnchorInZone(puzzleId: PuzzleId, zoneId: string): ResolvedDeviceAnchor | undefined {
  for (const anchor of PUZZLE_PRESENTATION[puzzleId].anchors) {
    const hotspot = zoneHotspot(zoneId, anchor.hotspotId);
    if (hotspot) return resolveAnchor(puzzleId, anchor, hotspot);
  }
  return undefined;
}

/**
 * The four corners of the device face. With a face normal: a `faceSize` rectangle in the plane
 * through `focus`, upright when the normal is not vertical. Without one: a camera-facing square
 * of side `2 * boundsRadius`, oriented by `viewQuaternion`.
 */
export function deviceFaceCorners(
  anchor: Pick<ResolvedDeviceAnchor, "focus" | "faceNormal" | "faceSize" | "boundsRadius">,
  viewQuaternion: Quaternion,
): [Vector3, Vector3, Vector3, Vector3] {
  const focus = new Vector3(...anchor.focus);
  let right: Vector3;
  let up: Vector3;
  let halfW: number;
  let halfH: number;
  const normal = anchor.faceNormal ? new Vector3(...anchor.faceNormal) : undefined;
  if (normal && normal.lengthSq() > 1e-10) {
    normal.normalize();
    const worldUp = Math.abs(normal.y) > 0.99 ? new Vector3(0, 0, -1) : new Vector3(0, 1, 0);
    right = new Vector3().crossVectors(worldUp, normal).normalize();
    up = new Vector3().crossVectors(normal, right).normalize();
    halfW = anchor.faceSize[0] / 2;
    halfH = anchor.faceSize[1] / 2;
  } else {
    right = new Vector3(1, 0, 0).applyQuaternion(viewQuaternion);
    up = new Vector3(0, 1, 0).applyQuaternion(viewQuaternion);
    halfW = anchor.boundsRadius;
    halfH = anchor.boundsRadius;
  }
  const corner = (sx: number, sy: number) =>
    focus.clone().addScaledVector(right, sx * halfW).addScaledVector(up, sy * halfH);
  return [corner(-1, 1), corner(1, 1), corner(1, -1), corner(-1, -1)];
}

export interface ProjectionView {
  readonly eye: Vector3;
  readonly quaternion: Quaternion;
  /** Vertical field of view, degrees. */
  readonly fov: number;
  readonly aspect: number;
  readonly near: number;
}

/** Check A5 thresholds (docs/12 section 2.9). */
export const A5_MIN_FILL = 0.35;
export const A5_MAX_CENTRE_OFFSET = 0.1;

export interface A5Judgement {
  /** The view's narrow axis: the dimension the planner fits the device to. */
  readonly limitingAxis: "height" | "width";
  /** Device extent along the limiting axis, as a fraction of the view's extent on that axis. */
  readonly fill: number;
  readonly heightFraction: number;
  readonly widthFraction: number;
  readonly centreOffsetX: number;
  readonly centreOffsetY: number;
  readonly pass: boolean;
}

/**
 * Check A5, judged on the limiting dimension. The planner fits the device's bounding sphere to
 * the narrower half-angle of the view (height on landscape, width on portrait), so A5 measures
 * the device along that same axis: fill >= 35 % and centre within 10 % on both axes.
 */
export function judgeA5(device: DeviceRect, view: DeviceRect): A5Judgement {
  const limitingAxis = view.width < view.height ? "width" : "height";
  const heightFraction = device.height / view.height;
  const widthFraction = device.width / view.width;
  const fill = limitingAxis === "width" ? widthFraction : heightFraction;
  const centreOffsetX = Math.abs(device.left + device.width / 2 - (view.left + view.width / 2)) / view.width;
  const centreOffsetY = Math.abs(device.top + device.height / 2 - (view.top + view.height / 2)) / view.height;
  return {
    limitingAxis,
    fill,
    heightFraction,
    widthFraction,
    centreOffsetX,
    centreOffsetY,
    pass: fill >= A5_MIN_FILL && centreOffsetX <= A5_MAX_CENTRE_OFFSET && centreOffsetY <= A5_MAX_CENTRE_OFFSET,
  };
}

/**
 * Bounding rectangle, in client CSS pixels, of `corners` seen from `view` on a canvas at `rect`.
 * `null` when any corner is at or behind the near plane (the rectangle would be meaningless).
 */
export function projectDeviceRect(
  corners: readonly Vector3[],
  view: ProjectionView,
  rect: DeviceRect,
): DeviceRect | null {
  const inverse = view.quaternion.clone().invert();
  const tanV = Math.tan((view.fov * Math.PI) / 360);
  const tanH = tanV * view.aspect;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const corner of corners) {
    const local = corner.clone().sub(view.eye).applyQuaternion(inverse);
    const depth = -local.z;
    if (!(depth > view.near)) return null;
    const ndcX = local.x / depth / tanH;
    const ndcY = local.y / depth / tanV;
    const x = rect.left + ((ndcX + 1) / 2) * rect.width;
    const y = rect.top + ((1 - ndcY) / 2) * rect.height;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  if (![minX, minY, maxX, maxY].every(Number.isFinite)) return null;
  return { left: minX, top: minY, width: maxX - minX, height: maxY - minY };
}
