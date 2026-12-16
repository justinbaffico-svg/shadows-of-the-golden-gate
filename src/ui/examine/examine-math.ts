/**
 * Pure maths for the Examine overlay (docs/12 section 1.3): rotation and zoom limits, zoom
 * about a point, pan clamping, face selection, detail discoverability, the fake lighting and
 * the object's fitted size. The React component only wires device events to these.
 */

export type ExamineShapeKind = "sheet" | "cutout";
export type ExamineFaceSide = "front" | "back";

export interface ExamineView {
  readonly yawDeg: number;
  readonly pitchDeg: number;
  readonly zoom: number;
  /** Object centre offset from the stage centre, in screen px. */
  readonly panX: number;
  readonly panY: number;
}

export interface Size2 {
  readonly w: number;
  readonly h: number;
}

export const INITIAL_VIEW: ExamineView = { yawDeg: 0, pitchDeg: 0, zoom: 1, panX: 0, panY: 0 };

export const ROTATE_DEG_PER_PX = 0.4;
export const KEY_ROTATE_DEG = 15;
export const ZOOM_STEP = 1.15;
export const STICK_DEG_PER_S = 180;
/** Left-stick pan speed at full tilt, screen px per second. */
export const STICK_PAN_PX_PER_S = 700;
/** Full trigger pull zooms by this factor per second. */
export const TRIGGER_ZOOM_PER_S = 2.2;
export const STICK_DEADZONE = 0.15;
export const FLIP_MS = 350;
export const FLIP_REDUCED_MS = 150;
export const INERTIA_MS = 250;
export const DEFAULT_MAX_ZOOM = 3;
export const SHEET_PITCH_LIMIT_DEG = 80;
export const CUTOUT_LIMIT_DEG = 65;
/** A detail is discoverable when its face normal is within this angle of the view. */
export const DISCOVER_ANGLE_DEG = 60;
/** Share of the (zoomed) object that panning must keep on screen. */
export const MIN_ON_SCREEN = 0.25;

const RAD = Math.PI / 180;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
/** Cosines at exact quarter turns come out as +-1e-16; treat those as zero. */
const cosDeg = (deg: number) => {
  const value = Math.cos(deg * RAD);
  return Math.abs(value) < 1e-9 ? 0 : value;
};

/** Angle in (-180, 180]. */
export function normalizeDeg(deg: number): number {
  const wrapped = ((((deg + 180) % 360) + 360) % 360) - 180;
  return wrapped === -180 ? 180 : wrapped;
}

/** Front while `cos(yaw) >= 0` (docs/12 1.3). */
export function faceForYaw(yawDeg: number): ExamineFaceSide {
  return cosDeg(yawDeg) >= 0 ? "front" : "back";
}

/** The yaw at which the current face looks straight at the viewer (keeps whole turns). */
export function faceCentreYaw(yawDeg: number): number {
  return faceForYaw(yawDeg) === "front"
    ? Math.round(yawDeg / 360) * 360
    : Math.round((yawDeg - 180) / 360) * 360 + 180;
}

/** Rotation limits: sheet pitch in [-80, 80] and free yaw; cutout yaw and pitch within 65 of its face. */
export function clampRotation(
  yawDeg: number,
  pitchDeg: number,
  shape: ExamineShapeKind,
): { readonly yawDeg: number; readonly pitchDeg: number } {
  if (shape === "sheet") {
    return { yawDeg, pitchDeg: clamp(pitchDeg, -SHEET_PITCH_LIMIT_DEG, SHEET_PITCH_LIMIT_DEG) };
  }
  const centre = faceCentreYaw(yawDeg);
  return {
    yawDeg: centre + clamp(yawDeg - centre, -CUTOUT_LIMIT_DEG, CUTOUT_LIMIT_DEG),
    pitchDeg: clamp(pitchDeg, -CUTOUT_LIMIT_DEG, CUTOUT_LIMIT_DEG),
  };
}

export function clampZoom(zoom: number, maxZoom: number = DEFAULT_MAX_ZOOM): number {
  return clamp(zoom, 1, Math.max(1, maxZoom));
}

/** One axis of the pan clamp: keep `MIN_ON_SCREEN` of the zoomed object inside the viewport. */
export function maxPanFor(objectPx: number, zoom: number, viewportPx: number): number {
  if (zoom <= 1) return 0;
  const shown = objectPx * zoom;
  const keep = Math.min(MIN_ON_SCREEN * shown, viewportPx);
  return Math.max(0, viewportPx / 2 + shown / 2 - keep);
}

/** Pan only exists above zoom 1, and never pushes more than 75 percent of the object off screen. */
export function clampPan(
  panX: number,
  panY: number,
  zoom: number,
  object: Size2,
  viewport: Size2,
): { readonly panX: number; readonly panY: number } {
  const mx = maxPanFor(object.w, zoom, viewport.w);
  const my = maxPanFor(object.h, zoom, viewport.h);
  return { panX: clamp(panX, -mx, mx) || 0, panY: clamp(panY, -my, my) || 0 };
}

export interface ClampContext {
  readonly shape: ExamineShapeKind;
  readonly maxZoom: number;
  readonly object: Size2;
  readonly viewport: Size2;
}

/** Every limit at once. */
export function clampView(view: ExamineView, context: ClampContext): ExamineView {
  const rotation = clampRotation(view.yawDeg, view.pitchDeg, context.shape);
  const zoom = clampZoom(view.zoom, context.maxZoom);
  const pan = clampPan(view.panX, view.panY, zoom, context.object, context.viewport);
  return { ...rotation, zoom, ...pan };
}

/**
 * Zoom by `factor` keeping the object point under `point` (screen px from the stage centre)
 * fixed, then clamp. Zooming back to 1 recentres.
 */
export function zoomAbout(
  view: ExamineView,
  factor: number,
  point: { readonly x: number; readonly y: number },
  context: ClampContext,
): ExamineView {
  const zoom = clampZoom(view.zoom * factor, context.maxZoom);
  const ratio = zoom / view.zoom;
  const panX = point.x - ratio * (point.x - view.panX);
  const panY = point.y - ratio * (point.y - view.panY);
  return clampView({ ...view, zoom, panX, panY }, context);
}

/** Drag rotation: 0.4 degrees per pixel; dragging down tips the top edge toward the viewer. */
export function rotateByDrag(view: ExamineView, dxPx: number, dyPx: number, context: ClampContext): ExamineView {
  return clampView(
    { ...view, yawDeg: view.yawDeg + dxPx * ROTATE_DEG_PER_PX, pitchDeg: view.pitchDeg - dyPx * ROTATE_DEG_PER_PX },
    context,
  );
}

export function panBy(view: ExamineView, dxPx: number, dyPx: number, context: ClampContext): ExamineView {
  if (view.zoom <= 1) return view;
  return clampView({ ...view, panX: view.panX + dxPx, panY: view.panY + dyPx }, context);
}

/** Flip target: half a turn from where the object is now. */
export function flipTargetYaw(yawDeg: number): number {
  return yawDeg + 180;
}

/** Eased yaw during a flip, `t` in ms since it started. Ease-in-out so the edge-on pass is quick. */
export function flipYawAt(startYaw: number, elapsedMs: number, durationMs: number = FLIP_MS): number {
  const u = clamp(elapsedMs / durationMs, 0, 1);
  const eased = 0.5 - Math.cos(u * Math.PI) / 2;
  return startYaw + 180 * eased;
}

/** Milliseconds a flip spends within `marginDeg` of edge-on (90 degrees off the viewer). */
export function flipEdgeOnMs(marginDeg: number, durationMs: number = FLIP_MS): number {
  // Eased progress p(u) = (1 - cos(pi u)) / 2 passes 90 - m .. 90 + m of 180 symmetric about u = 0.5.
  const pLow = (90 - marginDeg) / 180;
  const uLow = Math.acos(1 - 2 * pLow) / Math.PI;
  return (1 - 2 * uLow) * durationMs;
}

/** Drag inertia: the release velocity decays linearly to zero over 250 ms. */
export function inertiaVelocity(releaseVelocity: number, elapsedMs: number): number {
  if (elapsedMs >= INERTIA_MS) return 0;
  return releaseVelocity * (1 - Math.max(0, elapsedMs) / INERTIA_MS);
}

export function applyDeadzone(value: number, deadzone: number = STICK_DEADZONE): number {
  const magnitude = Math.abs(value);
  if (magnitude <= deadzone) return 0;
  return (Math.sign(value) * (magnitude - deadzone)) / (1 - deadzone);
}

/** Cosine of the angle between a face's outward normal and the direction to the viewer. */
export function faceFacing(side: ExamineFaceSide, yawDeg: number, pitchDeg: number): number {
  const front = cosDeg(yawDeg) * cosDeg(pitchDeg);
  return side === "front" ? front : -front;
}

export interface DiscoverableDetail {
  readonly minZoom: number;
}

/**
 * A detail can be found when its face is toward the viewer (under 60 degrees), the zoom has
 * reached its `minZoom`, and its story condition passes.
 */
export function isDetailDiscoverable(
  detail: DiscoverableDetail,
  side: ExamineFaceSide,
  view: Pick<ExamineView, "yawDeg" | "pitchDeg" | "zoom">,
  conditionPasses: boolean = true,
): boolean {
  if (!conditionPasses) return false;
  if (view.zoom + 1e-6 < detail.minZoom) return false;
  return faceFacing(side, view.yawDeg, view.pitchDeg) > Math.cos(DISCOVER_ANGLE_DEG * RAD) + 1e-9;
}

export function rectInUnitSquare(rect: readonly [number, number, number, number]): boolean {
  const [x, y, w, h] = rect;
  return [x, y, w, h].every(Number.isFinite) && x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= 1 + 1e-9 && y + h <= 1 + 1e-9;
}

/**
 * The object's on-screen size at zoom 1: the largest box with the object's aspect inside 80
 * percent of the stage width and 78 percent of its height. Cutouts are square, like their art.
 */
export function fitObject(shape: ExamineShapeKind, sizeCm: readonly [number, number], stage: Size2): Size2 {
  const aspect = shape === "cutout" ? 1 : Math.max(0.05, sizeCm[0] / Math.max(0.01, sizeCm[1]));
  const boxW = Math.max(40, stage.w * 0.8);
  const boxH = Math.max(40, stage.h * 0.78);
  const w = Math.min(boxW, boxH * aspect);
  return { w: Math.round(w), h: Math.round(w / aspect) };
}

/** Drawn sheet thickness: true to scale, but never thinner than 3 px so the edge reads when turned. */
export function sheetThicknessPx(thicknessMm: number, sizeCm: readonly [number, number], objectWidthPx: number): number {
  const pxPerMm = objectWidthPx / Math.max(0.1, sizeCm[0] * 10);
  return Math.min(12, Math.max(3, thicknessMm * pxPerMm));
}

/** Fake lighting: a specular sweep whose angle and strength follow the rotation. */
export function sheenFor(view: Pick<ExamineView, "yawDeg" | "pitchDeg">): { readonly angleDeg: number; readonly opacity: number } {
  const yaw = normalizeDeg(view.yawDeg);
  const tilt = Math.abs(Math.sin(yaw * RAD)) * 0.7 + Math.abs(Math.sin(view.pitchDeg * RAD)) * 0.3;
  return { angleDeg: Math.round(115 + yaw * 0.5 - view.pitchDeg * 0.35), opacity: Math.round((0.1 + 0.3 * tilt) * 1000) / 1000 };
}

/** The drop shadow slides opposite to the tilt (light from the upper left). */
export function shadowFor(view: Pick<ExamineView, "yawDeg" | "pitchDeg">): { readonly x: number; readonly y: number; readonly scale: number } {
  const yaw = normalizeDeg(view.yawDeg);
  const sinYaw = Math.sin(yaw * RAD);
  const sinPitch = Math.sin(view.pitchDeg * RAD);
  return {
    x: Math.round(14 - sinYaw * 22),
    y: Math.round(18 + sinPitch * 16),
    scale: Math.round((1 - Math.abs(sinYaw) * 0.25) * 1000) / 1000,
  };
}
