import type { PartPose } from "../types.js";

/**
 * Shared parts as pure functions of logic state (docs/12 section 3.1 "Shared parts"). Each
 * returns a `PartPose` relative to the part's rest transform in the model, so the same math
 * serves the fuse box, the powerhouse manifold and the dynamo balancer. Axis conventions follow
 * the model rules in README.md: face toward +Z, +Y up; "clockwise" is as the player sees it.
 */

const TAU = Math.PI * 2;

/** Knife switch throw: -1 (up, position A), 0 (off, level), +1 (down, position B). */
export type KnifeThrow = -1 | 0 | 1;

/**
 * A double-throw knife switch blade hinged about its local X axis. Rest (0) is the blade
 * standing straight out of the board (+Z); A (-1) tips the free end up (+Y), B (+1) down.
 * A rotation of +x about X carries +Z toward -Y, so the angle has the throw's own sign.
 */
export function knifeSwitchPose(position: KnifeThrow, throwRadians = 0.62): PartPose {
  return { rotation: [position === 0 ? 0 : position * throwRadians, 0, 0] };
}

/** Map a named position onto the three-way throw (e.g. fuse box `Throw`: "a" | "off" | "b"). */
export function knifeThrowOf<T extends string>(value: T, up: T, down: T): KnifeThrow {
  return value === up ? -1 : value === down ? 1 : 0;
}

/**
 * A needle on a dial face, turning about its local Z axis. `value` at `min` points to the left
 * end of the sweep, `max` to the right end; the sweep is centred on straight up. Values outside
 * the range pin against the stops.
 */
export function needleGaugePose(
  value: number,
  min: number,
  max: number,
  sweepRadians = (250 * Math.PI) / 180,
): PartPose {
  const span = max - min;
  const t = span !== 0 && Number.isFinite(value) ? Math.min(1, Math.max(0, (value - min) / span)) : 0;
  return { rotation: [0, 0, sweepRadians / 2 - t * sweepRadians] };
}

/**
 * A handwheel or valve wheel turning about its local Z axis, `detent` steps from rest,
 * `detentsPerTurn` per revolution, clockwise positive. `travelPerTurn` (metres) moves the wheel
 * along its stem (+Z, toward the player) as it turns.
 */
export function handwheelPose(detent: number, detentsPerTurn: number, travelPerTurn = 0): PartPose {
  const turns = detentsPerTurn > 0 ? detent / detentsPerTurn : 0;
  return {
    rotation: [0, 0, -turns * TAU],
    ...(travelPerTurn !== 0 ? { offset: [0, 0, turns * travelPerTurn] as const } : {}),
  };
}

/**
 * A combination dial with `detents` numbers, showing `position` under a fixed top index.
 * Turning the dial clockwise as the player sees it (a clockwise drag, `step` +1) brings the
 * next higher number under the index, as on a real lock: number n is engraved n steps
 * anticlockwise from the top, and position n is the dial turned n steps clockwise (-Z).
 * The angle is in (-2 pi, 0]; eased poses take the short way across the wrap.
 */
export function dialDetentPose(position: number, detents: number): PartPose {
  const step = detents > 0 ? TAU / detents : 0;
  const wrapped = detents > 0 ? ((position % detents) + detents) % detents : 0;
  return { rotation: [0, 0, wrapped === 0 ? 0 : -wrapped * step] };
}

export interface GlassFuseState {
  /** In a socket (false: carried or lifted out for a swap). */
  readonly seated: boolean;
  /** Lifted while selected for a swap. */
  readonly lifted?: boolean;
}

/** A screw-in glass fuse: unscrews out of its socket (+Z) with a quarter turn when lifted. */
export function glassFusePose(state: GlassFuseState, liftMetres = 0.035): PartPose {
  if (!state.seated) return { visible: false };
  return state.lifted ? { offset: [0, 0, liftMetres], rotation: [0, 0, Math.PI / 2], visible: true } : { visible: true };
}

/** Look of a glass fuse: clear, or blackened once blown. */
export function glassFuseLook(blown: boolean): { readonly glass: string; readonly opacity: number } {
  return blown ? { glass: "#1d1a17", opacity: 0.92 } : { glass: "#d9e6e3", opacity: 0.45 };
}
