import { Box3, Matrix4, Quaternion, Vector3 } from "three";
import { projectDeviceRect, type ProjectionView } from "../presentation/inspection-meta.js";
import { defaultFrameInsets, subFrameInArea, wholeDeviceFrame, type FrameInsets, type ModelBounds } from "./framing.js";
import { readGlbJson } from "./glb.js";
import { MIN_TOUCH_TARGET_PX } from "./input.js";
import { mountToWorld, subFramePose } from "./mount.js";
import type { PuzzleMount, Vec3, WorldSubFrame, WorldViewManifest } from "./types.js";

/**
 * Check B4 (docs/12 section 3.6): at the framed pose on a 390 x 844 screen every `HIT_` box
 * projects to at least 44 CSS px on its shorter side, or belongs to a sub-frame where it does.
 * Pure geometry, shared by the fixture test and the per-puzzle capture scripts.
 */

export const B4_VIEWPORT = { width: 390, height: 844 } as const;
/** The game camera (GameViewport `CAMERA_FOV_DEGREES` and `CAMERA_NEAR`). */
export const GAME_CAMERA = { fov: 62, near: 0.08 } as const;

/** A `HIT_` box in model space (metres, model origin at the back plate, +Z out of the face). */
export interface HitBox {
  readonly id: string;
  readonly min: Vec3;
  readonly max: Vec3;
}

export interface HitProjection {
  readonly id: string;
  readonly widthPx: number;
  readonly heightPx: number;
  readonly pass: boolean;
  /** "main" or the sub-frame id the box was judged in. */
  readonly frame: string;
  /** The whole box is inside the screen area the HUD leaves free (only with `insets`). */
  readonly onScreen?: boolean;
}

/**
 * The tier A planner's straight-on framing (`planInspection`): distance
 * `max(R / (0.85 sin(min(betaV, betaH))), R + near + 0.05)` along the face normal.
 */
export function framedView(
  mount: PuzzleMount,
  boundsRadius: number,
  viewport: { readonly width: number; readonly height: number } = B4_VIEWPORT,
): ProjectionView {
  const aspect = viewport.width / viewport.height;
  const betaV = (GAME_CAMERA.fov * Math.PI) / 360;
  const betaH = Math.atan(aspect * Math.tan(betaV));
  const distance = Math.max(boundsRadius / (0.85 * Math.sin(Math.min(betaV, betaH))), boundsRadius + GAME_CAMERA.near + 0.05);
  const eye = mountToWorld(mount, [0, 0, distance]);
  // Looking down model -Z: the mount rotation itself (a camera looks down its local -Z).
  return {
    eye: new Vector3(...eye),
    quaternion: new Quaternion(...mount.quaternion),
    fov: GAME_CAMERA.fov,
    aspect,
    near: GAME_CAMERA.near,
  };
}

/**
 * The phone strip in CSS px at 390 x 844 (WorldPuzzleStrip, measured in the browser: the panel,
 * its 12 px inset and the 52 px kept for the rotate hint). B4 judges controls at the framing
 * the host actually uses, above this strip.
 */
export const B4_STRIP_PX = 265;

/** The host's whole-device framing (`wholeDeviceFrame`) as a projection view. */
export function hostFramedView(
  mount: PuzzleMount,
  bounds: ModelBounds,
  options: {
    readonly mountOffset?: Vec3;
    readonly viewport?: { readonly width: number; readonly height: number };
    readonly stripPx?: number;
  } = {},
): ProjectionView & { readonly insets: FrameInsets } {
  const viewport = options.viewport ?? B4_VIEWPORT;
  const insets = defaultFrameInsets(viewport, options.stripPx ?? B4_STRIP_PX);
  const pose = wholeDeviceFrame({
    mount,
    ...(options.mountOffset ? { mountOffset: options.mountOffset } : {}),
    bounds,
    viewport,
    insets,
    camera: GAME_CAMERA,
  });
  return {
    eye: new Vector3(...pose.eye),
    quaternion: new Quaternion(...pose.quaternion),
    fov: GAME_CAMERA.fov,
    aspect: viewport.width / viewport.height,
    near: GAME_CAMERA.near,
    insets,
  };
}

/**
 * Visible model bounds read from a GLB with no WebGL (`HIT_` nodes skipped): each mesh node's
 * POSITION accessor box through its node transforms, as `visibleBounds` measures the loaded model.
 */
export function glbVisibleBounds(bytes: Uint8Array): ModelBounds | null {
  type Node = {
    name?: string;
    mesh?: number;
    children?: number[];
    translation?: number[];
    rotation?: number[];
    scale?: number[];
    matrix?: number[];
  };
  const json = readGlbJson(bytes) as unknown as {
    scene?: number;
    scenes?: { nodes?: number[] }[];
    nodes?: Node[];
    meshes?: { primitives: { attributes: Record<string, number> }[] }[];
    accessors?: { min?: number[]; max?: number[] }[];
  };
  const box = new Box3();
  const part = new Box3();
  const local = (node: Node) => {
    if (node.matrix) return new Matrix4().fromArray(node.matrix);
    const t = node.translation ?? [0, 0, 0];
    const r = node.rotation ?? [0, 0, 0, 1];
    const s = node.scale ?? [1, 1, 1];
    return new Matrix4().compose(new Vector3(t[0], t[1], t[2]), new Quaternion(r[0], r[1], r[2], r[3]), new Vector3(s[0], s[1], s[2]));
  };
  const visit = (index: number, parent: Matrix4) => {
    const node = json.nodes?.[index];
    if (!node || node.name?.startsWith("HIT_")) return;
    const world = parent.clone().multiply(local(node));
    for (const primitive of node.mesh !== undefined ? (json.meshes?.[node.mesh]?.primitives ?? []) : []) {
      const accessor = json.accessors?.[primitive.attributes.POSITION ?? -1];
      if (!accessor?.min || !accessor.max) continue;
      part.set(new Vector3(accessor.min[0], accessor.min[1], accessor.min[2]), new Vector3(accessor.max[0], accessor.max[1], accessor.max[2]));
      box.union(part.applyMatrix4(world));
    }
    for (const child of node.children ?? []) visit(child, world);
  };
  for (const root of json.scenes?.[json.scene ?? 0]?.nodes ?? []) visit(root, new Matrix4());
  if (box.isEmpty()) return null;
  return { min: [box.min.x, box.min.y, box.min.z], max: [box.max.x, box.max.y, box.max.z] };
}

function boxCorners(mount: PuzzleMount, box: HitBox, offset: Vec3): Vector3[] {
  const corners: Vector3[] = [];
  for (const x of [box.min[0], box.max[0]]) {
    for (const y of [box.min[1], box.max[1]]) {
      for (const z of [box.min[2], box.max[2]]) {
        corners.push(new Vector3(...mountToWorld(mount, [x + offset[0], y + offset[1], z + offset[2]])));
      }
    }
  }
  return corners;
}

/** Projected size of each hit box from `view`; a box in a sub-frame is judged from that sub-frame. */
export function hitProjectionReport(options: {
  readonly mount: PuzzleMount;
  readonly manifest: Pick<WorldViewManifest, "controls" | "subFrames" | "mountOffset">;
  readonly hits: readonly HitBox[];
  readonly view: ProjectionView;
  readonly viewport?: { readonly width: number; readonly height: number };
  /** The host's HUD insets: sub-frames are then judged as the host shows them (`subFrameInArea`). */
  readonly insets?: FrameInsets;
}): HitProjection[] {
  const viewport = options.viewport ?? B4_VIEWPORT;
  const rect = { left: 0, top: 0, width: viewport.width, height: viewport.height };
  const offset = options.manifest.mountOffset ?? [0, 0, 0];
  const frames = new Map<string, WorldSubFrame>((options.manifest.subFrames ?? []).map((frame) => [frame.id, frame]));
  return options.hits.map((hit) => {
    const control = options.manifest.controls.find((entry) => entry.id === hit.id);
    const frame = control?.subFrame ? frames.get(control.subFrame) : undefined;
    let view = options.view;
    if (frame) {
      const pose = options.insets
        ? subFrameInArea({ mount: options.mount, frame, viewport, insets: options.insets, camera: GAME_CAMERA })
        : subFramePose(options.mount, frame);
      view = { ...view, eye: new Vector3(...pose.eye), quaternion: new Quaternion(...pose.quaternion) };
    }
    const projected = projectDeviceRect(boxCorners(options.mount, hit, offset), view, rect);
    const widthPx = projected?.width ?? 0;
    const heightPx = projected?.height ?? 0;
    const insets = options.insets;
    return {
      id: hit.id,
      widthPx,
      heightPx,
      pass: Math.min(widthPx, heightPx) >= MIN_TOUCH_TARGET_PX,
      frame: frame ? frame.id : "main",
      ...(insets && projected
        ? {
            onScreen:
              projected.left >= insets.left - 0.5 &&
              projected.top >= insets.top - 0.5 &&
              projected.left + projected.width <= viewport.width - insets.right + 0.5 &&
              projected.top + projected.height <= viewport.height - insets.bottom + 0.5,
          }
        : {}),
    };
  });
}
