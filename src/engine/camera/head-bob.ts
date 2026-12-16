/**
 * Free-Roam locomotion feel: walk / run speeds, the stride clock, and the head bob that rides
 * on it. Pure functions of ground speed and time, so the camera rig, the footstep audio and
 * the tests all read the same stride phase.
 *
 * Stride phase is measured in steps: every integer crossing is a footfall. The vertical bob is
 * lowest at a footfall (weight landing) and highest mid-step; the lateral sway completes one
 * cycle per two steps (left foot, right foot).
 */

/** Free-Roam walking ground speed in m/s. */
export const WALK_SPEED_MPS = 3.2;
/** Free-Roam run ("brisk") ground speed in m/s (Shift / L2·R2 / full touch-stick deflection). */
export const BRISK_SPEED_MPS = 5.0;

export const HEAD_BOB = {
  /** Peak-to-peak vertical travel at full walk speed (m). */
  verticalMeters: 0.025,
  /** Peak-to-peak side-to-side sway at full walk speed (m). */
  lateralMeters: 0.016,
  /** Envelope gain at run speed relative to walk (slightly stronger, never doubled). */
  maxEnvelope: 1.2,
  /** Exponential fade rate of the envelope (1/s): ≈ 0.15 s to settle in or out. */
  fadeRate: 7,
  /** Below this ground speed (m/s) the stride clock stops and no footfalls occur. */
  minSpeed: 0.35,
} as const;

/** Length of one step (m) at a ground speed: longer strides when running, as people do. */
export function strideLengthMeters(speed: number): number {
  return 0.95 + 0.11 * Math.max(0, speed);
}

export interface HeadBobState {
  /** Continuous stride phase in steps; integer crossings are footfalls. */
  readonly phase: number;
  /** 0 = no bob, 1 = full walk bob (up to `maxEnvelope` when running). */
  readonly envelope: number;
}

export const HEAD_BOB_REST: HeadBobState = Object.freeze({ phase: 0, envelope: 0 });

export interface HeadBobAdvance {
  readonly state: HeadBobState;
  /** Footfalls crossed during this advance (0, 1, rarely 2 on a long frame). */
  readonly footfalls: number;
  /** Index of the last footfall crossed (even = left, odd = right), when any. */
  readonly lastFootfall: number;
}

function finite(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

/**
 * Advances the stride clock by `dt` at `groundSpeed`. The clock (and so footsteps) runs whether
 * or not the visual bob is enabled; `bobEnabled` only steers the envelope toward zero.
 */
export function advanceHeadBob(
  state: HeadBobState,
  groundSpeed: number,
  dtSeconds: number,
  bobEnabled: boolean,
): HeadBobAdvance {
  const dt = Math.max(0, finite(dtSeconds));
  const speed = Math.max(0, finite(groundSpeed));
  const moving = speed > HEAD_BOB.minSpeed;
  const goal = bobEnabled && moving ? Math.min(HEAD_BOB.maxEnvelope, speed / WALK_SPEED_MPS) : 0;
  const blend = 1 - Math.exp(-HEAD_BOB.fadeRate * dt);
  let envelope = state.envelope + (goal - state.envelope) * blend;
  if (Math.abs(envelope) < 1e-4 && goal === 0) envelope = 0;

  let phase = state.phase;
  let footfalls = 0;
  let lastFootfall = -1;
  if (moving && dt > 0) {
    const before = phase;
    phase = before + (dt * speed) / strideLengthMeters(speed);
    const firstCrossed = Math.floor(before) + 1;
    const lastCrossed = Math.floor(phase);
    if (lastCrossed >= firstCrossed) {
      footfalls = lastCrossed - firstCrossed + 1;
      lastFootfall = lastCrossed;
    }
  }
  // Keep the number small over a long session without moving the next footfall.
  if (phase > 1e6) phase -= 1e6;
  return { state: { phase, envelope }, footfalls, lastFootfall };
}

/** Eye offset (m) for a bob state: `vertical` along world up, `lateral` along the view's right. */
export function headBobOffset(state: HeadBobState): { vertical: number; lateral: number } {
  if (state.envelope === 0) return { vertical: 0, lateral: 0 };
  const p = state.phase;
  return {
    vertical: -0.5 * HEAD_BOB.verticalMeters * state.envelope * Math.cos(2 * Math.PI * p) + 0,
    lateral: 0.5 * HEAD_BOB.lateralMeters * state.envelope * Math.sin(Math.PI * p) + 0,
  };
}
