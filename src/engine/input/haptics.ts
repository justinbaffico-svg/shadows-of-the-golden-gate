import type { HapticPatternId, HapticPulse } from "./types.js";

/**
 * DualSense rumble envelopes for every `TriInputSpec.hapticFeedbackPattern`
 * plus two HUD-level cues. Magnitudes and timings are chosen engine values tuned
 * for the Web Gamepad `dual-rumble` effect (`strong` = low-frequency left motor,
 * `weak` = high-frequency right motor); they are not device measurements.
 */
export const HAPTIC_PATTERNS: Readonly<Record<HapticPatternId, readonly HapticPulse[]>> = {
  // Crisp double tick of a safe tumbler seating.
  brass_tumbler_click: [
    { durationMs: 22, weak: 0.85, strong: 0.1, gapMs: 45 },
    { durationMs: 18, weak: 0.55, strong: 0.05 },
  ],
  // Heavy porcelain knife-switch: one deep thunk with a short settle.
  heavy_knife_switch_clunk: [
    { durationMs: 90, weak: 0.25, strong: 1.0, gapMs: 30 },
    { durationMs: 45, weak: 0.1, strong: 0.4 },
  ],
  // Electric shock buzz: rapid high-frequency chatter.
  electric_arc_buzz: [
    { durationMs: 40, weak: 1.0, strong: 0.2, gapMs: 20 },
    { durationMs: 40, weak: 0.9, strong: 0.15, gapMs: 20 },
    { durationMs: 40, weak: 1.0, strong: 0.2, gapMs: 20 },
    { durationMs: 60, weak: 0.7, strong: 0.1 },
  ],
  // Struck brass cable-car bell: sharp attack, ringing decay.
  cable_bell_resonance: [
    { durationMs: 35, weak: 1.0, strong: 0.45, gapMs: 10 },
    { durationMs: 120, weak: 0.5, strong: 0.2, gapMs: 10 },
    { durationMs: 160, weak: 0.22, strong: 0.08 },
  ],
  // Columbiad traverse gear: slow uneven grinding teeth.
  cannon_gear_grind: [
    { durationMs: 70, weak: 0.3, strong: 0.75, gapMs: 55 },
    { durationMs: 70, weak: 0.35, strong: 0.8, gapMs: 55 },
    { durationMs: 70, weak: 0.3, strong: 0.75, gapMs: 55 },
    { durationMs: 90, weak: 0.2, strong: 0.6 },
  ],
  // Foghorn bass pulse: swelling low-frequency boom.
  foghorn_bass_swell: [
    { durationMs: 220, weak: 0.0, strong: 0.35 },
    { durationMs: 420, weak: 0.05, strong: 0.8 },
    { durationMs: 320, weak: 0.0, strong: 0.45 },
  ],
  // Sutro sluice: sustained watery rumble.
  water_sluice_rumble: [
    { durationMs: 260, weak: 0.3, strong: 0.5 },
    { durationMs: 260, weak: 0.4, strong: 0.6 },
    { durationMs: 260, weak: 0.25, strong: 0.45 },
  ],
  // Classic-mode brass lock click (docs/05 haptics row).
  brass_lock_click: [{ durationMs: 28, weak: 0.7, strong: 0.25 }],
  // "Second Chance" rewind thud.
  second_chance_thud: [
    { durationMs: 140, weak: 0.4, strong: 1.0, gapMs: 90 },
    { durationMs: 220, weak: 0.15, strong: 0.5 },
  ],
};

export function hapticPatternDurationMs(pattern: HapticPatternId): number {
  return HAPTIC_PATTERNS[pattern].reduce(
    (total, pulse) => total + pulse.durationMs + (pulse.gapMs ?? 0),
    0,
  );
}

interface DualRumbleActuator {
  playEffect?: (
    type: "dual-rumble",
    params: { startDelay: number; duration: number; weakMagnitude: number; strongMagnitude: number },
  ) => Promise<unknown> | void;
  reset?: () => Promise<unknown> | void;
}

interface LegacyHapticActuator {
  pulse?: (value: number, durationMs: number) => Promise<unknown> | void;
}

export type HapticScheduler = (callback: () => void, delayMs: number) => unknown;

/**
 * Plays a pattern on a gamepad's `vibrationActuator` (Chromium/Safari `dual-rumble`),
 * falling back to Firefox's `hapticActuators[0].pulse`. Returns a cancel function.
 * A gamepad without haptics is a silent no-op.
 */
export function playHapticPattern(
  gamepad: Gamepad | null | undefined,
  pattern: HapticPatternId,
  schedule: HapticScheduler = (callback, delayMs) => setTimeout(callback, delayMs),
): () => void {
  const noop = () => undefined;
  if (!gamepad) return noop;
  const actuator = (gamepad as { vibrationActuator?: DualRumbleActuator | null }).vibrationActuator;
  const legacy = (gamepad as { hapticActuators?: readonly LegacyHapticActuator[] }).hapticActuators?.[0];
  const canRumble = typeof actuator?.playEffect === "function";
  const canPulse = typeof legacy?.pulse === "function";
  if (!canRumble && !canPulse) return noop;

  let cancelled = false;
  const swallow = (result: Promise<unknown> | void) => {
    if (result && typeof (result as Promise<unknown>).catch === "function") {
      (result as Promise<unknown>).catch(() => undefined);
    }
  };
  const pulses = HAPTIC_PATTERNS[pattern];
  const playAt = (index: number) => {
    const pulse = pulses[index];
    if (cancelled || !pulse) return;
    try {
      if (canRumble) {
        swallow(actuator!.playEffect!("dual-rumble", {
          startDelay: 0,
          duration: pulse.durationMs,
          weakMagnitude: pulse.weak,
          strongMagnitude: pulse.strong,
        }));
      } else {
        swallow(legacy!.pulse!(Math.max(pulse.weak, pulse.strong), pulse.durationMs));
      }
    } catch {
      cancelled = true;
      return;
    }
    if (index + 1 < pulses.length) {
      schedule(() => playAt(index + 1), pulse.durationMs + (pulse.gapMs ?? 0));
    }
  };
  playAt(0);

  return () => {
    if (cancelled) return;
    cancelled = true;
    try {
      swallow(actuator?.reset?.());
    } catch {
      // Ignore actuators that reject a reset.
    }
  };
}
