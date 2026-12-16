import type { InputModality } from "../../contracts/puzzles.js";
import type { WorldControlDrag, WorldControlSpec, WorldInput, WorldInputSource } from "./types.js";

/**
 * Pure input mapping for tier B (docs/12 section 3.1 "Input"). The stage turns pointer and
 * touch gestures on `HIT_` boxes into `WorldInput`s with these functions; the strip turns
 * keyboard and DualSense into the same inputs. No DOM and no three.js here, so every rule is
 * unit-tested.
 */

/** A press that moves less than this (CSS px) is a tap or click, never a drag. */
export const TAP_SLOP_PX = 8;
/** Wheel delta (CSS px) per detent, as the kit's `useRotate`. */
export const WHEEL_NOTCH_PX = 40;
/** Touch rule (check B4). */
export const MIN_TOUCH_TARGET_PX = 44;

export interface DragTrack {
  readonly controlId: string;
  readonly drag: WorldControlDrag;
  readonly source: WorldInputSource;
  /** Control centre on screen (rotary). */
  readonly centre: { readonly x: number; readonly y: number };
  readonly startX: number;
  readonly startY: number;
  /** Last pointer position accounted for in steps. */
  readonly lastX: number;
  readonly lastY: number;
  /** Rotary: unspent degrees; linear: unspent px. */
  readonly carried: number;
  readonly travelPx: number;
  /** At least one step was sent, so release is not a tap. */
  readonly stepped: boolean;
}

export function beginDrag(
  control: Pick<WorldControlSpec, "id" | "drag">,
  source: WorldInputSource,
  x: number,
  y: number,
  centre: { readonly x: number; readonly y: number },
): DragTrack {
  return {
    controlId: control.id,
    drag: control.drag,
    source,
    centre,
    startX: x,
    startY: y,
    lastX: x,
    lastY: y,
    carried: 0,
    travelPx: 0,
    stepped: false,
  };
}

/** Signed angle (degrees) from a to b around `centre`, clockwise on screen positive. */
export function screenAngleDelta(
  centre: { readonly x: number; readonly y: number },
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const a = Math.atan2(ay - centre.y, ax - centre.x);
  const b = Math.atan2(by - centre.y, bx - centre.x);
  let delta = ((b - a) * 180) / Math.PI;
  if (delta > 180) delta -= 360;
  if (delta < -180) delta += 360;
  // Screen y grows downward, so a positive atan2 delta is already clockwise as seen.
  return delta;
}

/**
 * Advance a drag to (x, y). Returns the new track and the steps it produced, one `WorldInput`
 * per detent crossed, in order.
 */
export function moveDrag(track: DragTrack, x: number, y: number): { track: DragTrack; inputs: WorldInput[] } {
  const travelPx = Math.max(track.travelPx, Math.hypot(x - track.startX, y - track.startY));
  const inputs: WorldInput[] = [];
  let carried = track.carried;
  const { drag } = track;
  if (drag.kind === "rotary" && drag.detentDegrees > 0) {
    // Ignore jitter right on top of the centre, where the angle is meaningless.
    if (Math.hypot(x - track.centre.x, y - track.centre.y) >= 6) {
      carried += screenAngleDelta(track.centre, track.lastX, track.lastY, x, y);
    }
    while (Math.abs(carried) >= drag.detentDegrees) {
      const delta: -1 | 1 = carried > 0 ? 1 : -1;
      carried -= delta * drag.detentDegrees;
      inputs.push({ kind: "step", controlId: track.controlId, delta, source: track.source });
    }
  } else if (drag.kind === "linear" && drag.detentPx > 0) {
    carried += drag.axis === "x" ? x - track.lastX : y - track.lastY;
    while (Math.abs(carried) >= drag.detentPx) {
      const delta: -1 | 1 = carried > 0 ? 1 : -1;
      carried -= delta * drag.detentPx;
      inputs.push({ kind: "step", controlId: track.controlId, delta, source: track.source });
    }
  }
  return {
    track: { ...track, lastX: x, lastY: y, carried, travelPx, stepped: track.stepped || inputs.length > 0 },
    inputs,
  };
}

/** Release: a tap (`activate`) unless the press travelled or stepped. */
export function endDrag(
  track: DragTrack,
  at?: { readonly u: number; readonly v: number },
): WorldInput | null {
  if (track.stepped || track.travelPx >= TAP_SLOP_PX) return null;
  return { kind: "activate", controlId: track.controlId, source: track.source, ...(at ? { at } : {}) };
}

/** Accumulate wheel delta; one step per notch, down = +1. Only rotary and linear controls take the wheel. */
export function wheelSteps(
  control: Pick<WorldControlSpec, "id" | "drag">,
  carried: number,
  deltaY: number,
): { carried: number; inputs: WorldInput[] } {
  if (control.drag.kind === "press") return { carried: 0, inputs: [] };
  let rest = carried + deltaY;
  const inputs: WorldInput[] = [];
  while (Math.abs(rest) >= WHEEL_NOTCH_PX) {
    const delta: -1 | 1 = rest > 0 ? 1 : -1;
    rest -= delta * WHEEL_NOTCH_PX;
    inputs.push({ kind: "step", controlId: control.id, delta, source: "wheel" });
  }
  return { carried: rest, inputs };
}

/** Hit point in a `HIT_` box's local space -> (u, v) in -1..1, +v up. */
export function hitUv(
  local: { readonly x: number; readonly y: number },
  box: { readonly min: { readonly x: number; readonly y: number }; readonly max: { readonly x: number; readonly y: number } },
): { u: number; v: number } {
  const span = (value: number, min: number, max: number) =>
    max - min > 1e-9 ? Math.max(-1, Math.min(1, ((value - min) / (max - min)) * 2 - 1)) : 0;
  return { u: span(local.x, box.min.x, box.max.x), v: span(local.y, box.min.y, box.max.y) };
}

/** The source tag for strip input (Enter, Cross, `[`, L1 ...) from the live modality. */
export function sourceForModality(modality: InputModality): WorldInputSource {
  if (modality === "ps5_dualsense") return "gamepad";
  if (modality === "mobile_touch") return "touch";
  return "keyboard";
}

/** The control a step without a focused control goes to: the first rotary or linear one. */
export function defaultStepControl(controls: readonly WorldControlSpec[]): WorldControlSpec | undefined {
  return controls.find((control) => control.drag.kind !== "press");
}
