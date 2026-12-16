/**
 * Unit-correct input conversions (docs/specs/step3a-camera-and-capsule-math.md §5).
 *
 * - Pointer/touch look deltas are DISPLACEMENTS in CSS pixels; never multiply by dt.
 * - Gamepad axes are RATES; multiply by dt after the radial dead zone.
 * - Positive yaw turns left (toward −X), positive pitch looks up.
 */

export const STICK_DEAD_ZONE = 0.15;
export const STICK_CURVE_EXPONENT = 1.5;
/** Radians of look per full viewport width/height of pointer travel. */
export const POINTER_LOOK_GAIN = 2.4;
/** Right-stick look rates in radians per second at full deflection. */
export const STICK_YAW_RATE = 2.2;
export const STICK_PITCH_RATE = 1.6;
/**
 * Radians of look per raw pointer-lock `movementX/Y` pixel (mouse sensitivity 1.0). Raw mouse
 * counts are not tied to the viewport size, so locked look uses a fixed gain (≈ 0.10°/count)
 * instead of the drag gain's per-viewport normalisation.
 */
export const POINTER_LOCK_RADIANS_PER_PX = 0.0018;
/**
 * Largest single pointer-lock movement event accepted. Some browsers report one huge
 * spurious delta right after the lock engages; real hand motion never comes close.
 */
export const POINTER_LOCK_MAX_EVENT_PX = 400;
/** Longest frame the stick integrators will accept (matches the physics accumulator clamp). */
export const MAX_INPUT_DT_SECONDS = 0.1;

function finite(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

/**
 * Radial dead zone with the spec's 1.5-power response curve:
 * `g(a) = 0` for `|a| <= d`, otherwise `(a/|a|) * ((min(|a|,1) − d) / (1 − d))^1.5`.
 */
export function radialDeadZone(
  x: number,
  y: number,
  deadZone: number = STICK_DEAD_ZONE,
): { x: number; y: number } {
  const ax = finite(x);
  const ay = finite(y);
  const d = Math.min(Math.max(finite(deadZone), 0), 0.99);
  const magnitude = Math.hypot(ax, ay);
  if (magnitude <= d || magnitude === 0) {
    return { x: 0, y: 0 };
  }
  const scaled = Math.pow((Math.min(magnitude, 1) - d) / (1 - d), STICK_CURVE_EXPONENT);
  return { x: (ax / magnitude) * scaled, y: (ay / magnitude) * scaled };
}

/** Pointer displacement (CSS px) → look radians. Movement right looks right; up looks up. */
export function pointerLookDelta(
  dxPx: number,
  dyPx: number,
  viewport: { width: number; height: number },
): { yaw: number; pitch: number } {
  const width = viewport.width > 0 ? viewport.width : 1;
  const height = viewport.height > 0 ? viewport.height : 1;
  // `+ 0` normalises −0 so a zero displacement is exactly 0.
  return {
    yaw: (-POINTER_LOOK_GAIN * finite(dxPx)) / width + 0,
    pitch: (-POINTER_LOOK_GAIN * finite(dyPx)) / height + 0,
  };
}

/** Raw pointer-lock movement (device px) → look radians. Same sign convention as drag look. */
export function lockedLookDelta(dxPx: number, dyPx: number): { yaw: number; pitch: number } {
  return {
    yaw: -POINTER_LOCK_RADIANS_PER_PX * finite(dxPx) + 0,
    pitch: -POINTER_LOCK_RADIANS_PER_PX * finite(dyPx) + 0,
  };
}

/** Dead-zoned right stick (rate) × dt → look radians. */
export function stickLookDelta(
  g: { x: number; y: number },
  dtSeconds: number,
): { yaw: number; pitch: number } {
  const dt = Math.min(Math.max(finite(dtSeconds), 0), MAX_INPUT_DT_SECONDS);
  return {
    yaw: -STICK_YAW_RATE * g.x * dt + 0,
    pitch: -STICK_PITCH_RATE * g.y * dt + 0,
  };
}

/** Dead-zoned left stick → walk intent (`forward = −g.y`, `strafe = g.x`). */
export function stickWalk(g: { x: number; y: number }): { forward: number; strafe: number } {
  return { forward: -g.y + 0, strafe: g.x + 0 };
}

/** Radial normalisation so diagonals are never faster than a cardinal direction. */
export function normalizeWalk(forward: number, strafe: number): { forward: number; strafe: number } {
  const f = finite(forward);
  const s = finite(strafe);
  const magnitude = Math.hypot(f, s);
  if (magnitude <= 1) {
    return { forward: f + 0, strafe: s + 0 };
  }
  return { forward: f / magnitude, strafe: s / magnitude };
}
