import { Matrix4, Quaternion, Vector3 } from "three";
import { mountToWorld } from "./mount.js";
import type { PuzzleMount, Quat, Vec3, WorldSubFrame } from "./types.js";

/**
 * Tier B camera framing. The host frames the mechanism itself instead of trusting the tier A
 * inspection pose: that pose is planned for a centred panel, and it is missing altogether when
 * the rig refuses the inspection (hotspot not eligible, no valid stand point) or a dialogue
 * opens the puzzle, which left the camera wherever the player stood (on a phone, 1.2 m from
 * the safe with the dial half off screen).
 *
 * Both framings place the device inside the part of the screen the HUD leaves free (below the
 * top bar, above the strip) and centre it there. Pure math; GameViewport calls it every frame
 * and the tests call it with no WebGL.
 */

/** CSS px of the viewport covered by HUD on each side (the strip at the bottom). */
export interface FrameInsets {
  readonly top: number;
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
}

/** Visible model bounds in model space (metres; origin at the back plate, +Z out of the face). */
export interface ModelBounds {
  readonly min: Vec3;
  readonly max: Vec3;
}

export interface FrameCamera {
  /** Vertical field of view in degrees. */
  readonly fov: number;
  readonly near: number;
}

export interface CameraPose {
  readonly eye: Vec3;
  readonly quaternion: Quat;
}

/** Fraction of the free area left empty around the device (each side shares it). */
export const FRAME_MARGIN = 0.1;

/** Default insets when the strip has not been measured yet (first frames of a session). */
export function defaultFrameInsets(viewport: { readonly width: number; readonly height: number }, stripPx?: number): FrameInsets {
  const phone = viewport.width <= 640;
  // The top HUD row (location plate, toolbar); taller on a phone, where the buttons are 44 px.
  const top = phone ? 72 : Math.min(76, Math.max(52, viewport.height * 0.085));
  const bottom = stripPx !== undefined && stripPx > 0 ? stripPx : viewport.height * (phone ? 0.3 : 0.2);
  const side = phone ? 8 : Math.max(16, viewport.width * 0.04);
  return { top, bottom: bottom + (phone ? 6 : 10), left: side, right: side };
}

/** Centre (NDC) and half extents (NDC) of the free area. */
function freeArea(viewport: { readonly width: number; readonly height: number }, insets: FrameInsets) {
  const w = Math.max(1, viewport.width);
  const h = Math.max(1, viewport.height);
  const top = 1 - (2 * Math.max(0, insets.top)) / h;
  const bottom = -1 + (2 * Math.max(0, insets.bottom)) / h;
  const left = -1 + (2 * Math.max(0, insets.left)) / w;
  const right = 1 - (2 * Math.max(0, insets.right)) / w;
  // Never let insets swallow the screen: keep at least a third of each axis.
  const halfY = Math.max(1 / 3, (top - bottom) / 2);
  const halfX = Math.max(1 / 3, (right - left) / 2);
  const centreY = Math.min(1 - halfY, Math.max(-1 + halfY, (top + bottom) / 2));
  const centreX = Math.min(1 - halfX, Math.max(-1 + halfX, (left + right) / 2));
  return { centreX, centreY, halfX, halfY };
}

function tangents(camera: FrameCamera, viewport: { readonly width: number; readonly height: number }) {
  const tanV = Math.tan((camera.fov * Math.PI) / 360);
  const aspect = Math.max(1e-3, viewport.width / Math.max(1, viewport.height));
  return { tanV, tanH: tanV * aspect };
}

/**
 * The whole-device frame: looking straight at the face (down model -Z), far enough that the
 * front of the model fits the free area with `margin` to spare, shifted so the device's centre
 * sits at the free area's centre.
 */
export function wholeDeviceFrame(options: {
  readonly mount: PuzzleMount;
  readonly mountOffset?: Vec3;
  readonly bounds: ModelBounds;
  readonly viewport: { readonly width: number; readonly height: number };
  readonly insets: FrameInsets;
  readonly camera: FrameCamera;
  readonly margin?: number;
}): CameraPose & { readonly distance: number } {
  const { bounds, camera } = options;
  const offset = options.mountOffset ?? [0, 0, 0];
  const margin = Math.min(0.6, Math.max(0, options.margin ?? FRAME_MARGIN));
  const area = freeArea(options.viewport, options.insets);
  const { tanV, tanH } = tangents(camera, options.viewport);
  const halfW = Math.max(1e-3, (bounds.max[0] - bounds.min[0]) / 2);
  const halfH = Math.max(1e-3, (bounds.max[1] - bounds.min[1]) / 2);
  const cx = (bounds.max[0] + bounds.min[0]) / 2 + offset[0];
  const cy = (bounds.max[1] + bounds.min[1]) / 2 + offset[1];
  const front = bounds.max[2] + offset[2];
  const fill = 1 - margin;
  // Distance from the front plane: the front corners are the nearest, so they project largest.
  const distance = Math.max(
    halfH / (tanV * area.halfY * fill),
    halfW / (tanH * area.halfX * fill),
    camera.near + 0.15,
  );
  // A straight-on camera at (ex, ey) puts the device centre at NDC ((cx-ex)/(d tanH), (cy-ey)/(d tanV)).
  const local: Vec3 = [cx - area.centreX * distance * tanH, cy - area.centreY * distance * tanV, front + distance];
  return { eye: mountToWorld(options.mount, local), quaternion: options.mount.quaternion, distance };
}

/**
 * A sub-frame's camera pose, looking from its eye toward its target, slid sideways in the
 * camera's own plane so the target sits at the centre of the free area (with no insets this is
 * exactly `subFramePose`).
 */
export function subFrameInArea(options: {
  readonly mount: PuzzleMount;
  readonly frame: WorldSubFrame;
  readonly viewport: { readonly width: number; readonly height: number };
  readonly insets: FrameInsets;
  readonly camera: FrameCamera;
}): CameraPose {
  const eye = new Vector3(...mountToWorld(options.mount, options.frame.eye));
  const target = new Vector3(...mountToWorld(options.mount, options.frame.target));
  const rotation = new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(eye, target, new Vector3(0, 1, 0)));
  const distance = eye.distanceTo(target);
  const area = freeArea(options.viewport, options.insets);
  const { tanV, tanH } = tangents(options.camera, options.viewport);
  const right = new Vector3(1, 0, 0).applyQuaternion(rotation);
  const up = new Vector3(0, 1, 0).applyQuaternion(rotation);
  eye.addScaledVector(right, -area.centreX * distance * tanH).addScaledVector(up, -area.centreY * distance * tanV);
  return { eye: [eye.x, eye.y, eye.z], quaternion: [rotation.x, rotation.y, rotation.z, rotation.w] };
}
