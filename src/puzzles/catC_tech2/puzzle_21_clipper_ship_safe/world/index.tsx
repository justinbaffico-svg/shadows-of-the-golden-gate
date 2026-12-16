import { useEffect, useRef, useState } from "react";
import { useSettings } from "../../../../state/settings.js";
import {
  useModelMachine,
  usePartPoses,
  useWorldFeedback,
  useWorldInput,
  useWorldModel,
  useWorldStatus,
} from "../../../world/hooks.js";
import { dialDetentPose } from "../../../world/parts/poses.js";
import type { PartPose, WorldFeedbackCue, WorldInput, WorldPuzzleViewProps } from "../../../world/types.js";
import { WATCH_ENTRIES, initialSafe, rotateSafe, seatSafe, watchHour, type SafeState } from "../model.js";
import { useIndexWindow } from "./index-window.js";
import { DIAL_DETENTS } from "./manifest.js";

/**
 * Tier B view of puzzle 21: the clipper ship's strongbox in the chandlery wall. State lives in
 * React exactly as in the DOM view and only ever changes through `model.ts` (`rotateSafe`,
 * `seatSafe`, `initialSafe`). Everything below the view component is pure and exported, so the
 * tests drive the real rules through the same input mapping with no WebGL.
 *
 * Direction: a clockwise turn as the player sees it (drag, wheel down, R1, `]`) is
 * `rotateSafe(+1)`, "starboard / right"; anticlockwise is `rotateSafe(-1)`, "port / left", as on
 * a real combination lock. The dial is engraved so that clockwise brings the next higher number
 * under the index (see the Blender script).
 */

const SOLVED_STAGE = 3;
/** A tap this far off the dial's centre line turns it toward that side. */
const TAP_SIDE_THRESHOLD = 0.25;
/** The lever is pulled down this far (radians, clockwise as seen) before it recoils. */
const LEVER_PULL = 0.95;
const LEVER_HOLD_MS = 190;
/** One seat per pull: a long drag or a fast wheel on the lever must not seat twice. */
const LEVER_REARM_MS = 420;
/** Pins drop this far (metres, model -Y) when their stage seats. */
const PIN_DROP = 0.034;
/** The door swings open about its hinge (glTF +Y), outward toward the player. */
const DOOR_OPEN = (-70 * Math.PI) / 180;
const DOOR_DELAY_MS = 450;
/** Ease time constants (s): the dial settles into each detent; the door swings slowly. */
const DIAL_EASE = 0.085;
const DOOR_EASE = 0.42;

export type SafeCommand = { readonly kind: "turn"; readonly direction: -1 | 1 } | { readonly kind: "seat" };

/** Input -> model commands. Never anything but `rotateSafe` and `seatSafe`. */
export function toCommands(state: SafeState, input: WorldInput, msSinceSeat = Infinity): SafeCommand[] {
  if (state.stage >= SOLVED_STAGE) return [];
  if (input.controlId === "dial") {
    if (input.kind === "step") return [{ kind: "turn", direction: input.delta }];
    if (input.at && Math.abs(input.at.u) >= TAP_SIDE_THRESHOLD) {
      return [{ kind: "turn", direction: input.at.u > 0 ? 1 : -1 }];
    }
    // Enter, Cross or a tap on the hub: one more detent the way it was last turned (the DOM
    // view's tap rule), port first.
    return [{ kind: "turn", direction: state.direction > 0 ? 1 : -1 }];
  }
  if (input.controlId === "lever") {
    // Pull (drag down, wheel down, R1, `]`), click, tap, Enter or Cross; pushing up does nothing.
    if (input.kind === "step") {
      // Coalesce repeat detents from one pull. A press or a newly dialled number is a fresh submission.
      if (input.delta < 0 || (state.travel === 0 && msSinceSeat < LEVER_REARM_MS)) return [];
    }
    return [{ kind: "seat" }];
  }
  return [];
}

export function applyCommand(state: SafeState, command: SafeCommand): SafeState {
  return command.kind === "turn" ? rotateSafe(state, command.direction) : seatSafe(state);
}

/** One input through the view's mapping and the model (the `replayModelInputs` step). */
export function applyInput(state: SafeState, input: WorldInput): SafeState {
  return toCommands(state, input).reduce(applyCommand, state);
}

/** Sound and rumble for one command, from the states before and after it. */
export function feedbackFor(before: SafeState, after: SafeState, command: SafeCommand): WorldFeedbackCue | null {
  if (after === before) return null;
  if (command.kind === "turn") return { cue: "sfx_safe_tumbler_click", rumble: "brass_tumbler_click" };
  if (after.stage >= SOLVED_STAGE) return { cue: "sfx_brass_key_unlock", rumble: "heavy_knife_switch_clunk" };
  if (after.stage > before.stage) return { cue: "sfx_knife_switch_clunk", rumble: "heavy_knife_switch_clunk" };
  return { cue: "sfx_locked_latch_rattle", rumble: "heavy_knife_switch_clunk" };
}

export interface SafeMotion {
  /** The lever is held down (a pull just happened). */
  readonly leverDown: boolean;
  /** The door has been released and swings open. */
  readonly doorOpen: boolean;
}

/** State -> part poses (dial, lever and the three pins). */
export function poses(state: SafeState, motion: SafeMotion): Record<string, PartPose> {
  const pin = (index: number): PartPose => ({ offset: [0, state.stage > index ? -PIN_DROP : 0, 0] });
  return {
    // A clockwise turn (+1) as the player sees it brings the next higher number to the index.
    dial: dialDetentPose(state.dial, DIAL_DETENTS),
    lever: { rotation: [0, 0, motion.leverDown ? -LEVER_PULL : 0] },
    pin_1: pin(0),
    pin_2: pin(1),
    pin_3: pin(2),
  };
}

export function doorPose(motion: SafeMotion): Record<string, PartPose> {
  return { door: { rotation: [0, motion.doorOpen ? DOOR_OPEN : 0, 0] } };
}

/** State -> the strip's control list text. */
export function describe(state: SafeState): Record<string, string> {
  const seated = `${state.stage} of 3 tumblers seated`;
  const turning = state.direction < 0 ? ", last turned port (left)" : state.direction > 0 ? ", last turned starboard (right)" : "";
  return {
    dial: `At ${state.dial}${turning}. ${seated}.`,
    lever: state.stage >= SOLVED_STAGE ? "The lock is released." : `Pull to seat tumbler ${state.stage + 1}.`,
  };
}

/**
 * The inputs that open the safe from `initialSafe()` (for check B1): for each watch entry, turn
 * the dial its pennant's way to the bell-count hour, then pull the lever. Sources are mixed so
 * the test covers drag, wheel, L1 / R1 and keyboard steps alike.
 */
export function solutionInputs(): WorldInput[] {
  const sources = ["pointer", "wheel", "gamepad", "touch", "keyboard"] as const;
  const inputs: WorldInput[] = [];
  let dial = initialSafe().dial;
  let n = 0;
  WATCH_ENTRIES.forEach((entry, index) => {
    const target = watchHour(entry);
    const delta = entry.direction < 0 ? -1 : 1;
    do {
      inputs.push({ kind: "step", controlId: "dial", delta, source: sources[n++ % sources.length]! });
      dial = (dial + delta + DIAL_DETENTS) % DIAL_DETENTS;
    } while (dial !== target);
    inputs.push(
      index % 2 === 0
        ? { kind: "activate", controlId: "lever", source: index === 0 ? "pointer" : "keyboard" }
        : { kind: "step", controlId: "lever", delta: 1, source: "gamepad" },
    );
  });
  return inputs;
}

export default function ClipperSafeWorldView(props: WorldPuzzleViewProps) {
  const machine = useModelMachine(props, { create: () => initialSafe(), solved: (s) => s.stage >= SOLVED_STAGE });
  const { state, stateRef, update } = machine;
  const model = useWorldModel();
  useIndexWindow(model.parts.get("door"), state.dial);
  const feedback = useWorldFeedback(props);
  const reduceMotion = useSettings((settings) => settings.reduceMotion);
  const [leverDown, setLeverDown] = useState(false);
  const [doorOpen, setDoorOpen] = useState(false);
  const lastSeat = useRef(-Infinity);
  const leverTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useWorldInput((input) => {
    if (!props.interactive) return;
    const now = performance.now();
    for (const command of toCommands(stateRef.current, input, now - lastSeat.current)) {
      if (command.kind === "seat") {
        lastSeat.current = now;
        setLeverDown(true);
        clearTimeout(leverTimer.current);
        leverTimer.current = setTimeout(() => setLeverDown(false), LEVER_HOLD_MS);
      }
      const before = stateRef.current;
      const after = applyCommand(before, command);
      const cue = feedbackFor(before, after, command);
      update(() => after);
      if (cue) feedback(cue);
    }
  });
  useEffect(() => () => clearTimeout(leverTimer.current), []);

  const solved = state.stage >= SOLVED_STAGE;
  useEffect(() => {
    if (!solved) {
      setDoorOpen(false);
      return undefined;
    }
    if (reduceMotion) {
      setDoorOpen(true);
      return undefined;
    }
    const timer = setTimeout(() => setDoorOpen(true), DOOR_DELAY_MS);
    return () => clearTimeout(timer);
  }, [solved, reduceMotion]);

  useWorldStatus({ controls: describe(state), caption: state.message, solved });
  const motion: SafeMotion = { leverDown, doorOpen };
  usePartPoses(model, poses(state, motion), reduceMotion ? 0 : DIAL_EASE);
  usePartPoses(model, doorPose(motion), reduceMotion ? 0 : DOOR_EASE);
  return null;
}
