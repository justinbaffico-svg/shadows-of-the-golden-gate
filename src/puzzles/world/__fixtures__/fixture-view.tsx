import { usePuzzleMachine } from "../../catA_electrical/kit/machine.js";
import { usePartPoses, useWorldInput, useWorldModel, useWorldStatus } from "../hooks.js";
import { handwheelPose, knifeSwitchPose, knifeThrowOf, needleGaugePose } from "../parts/poses.js";
import type { PartPose, WorldInput, WorldPuzzleViewProps } from "../types.js";
import {
  PSI_PER_DETENT,
  WHEEL_DETENTS,
  fixtureLogic,
  pressurePsi,
  type FixtureAction,
  type FixtureState,
  type FixtureThrow,
} from "./fixture-logic.js";

/**
 * The B0 fixture world view: the template for a real puzzle's `world/index.tsx`. The pure
 * mappings are named exports so the tests drive them without WebGL.
 */

const THROW_ORDER: readonly FixtureThrow[] = ["a", "off", "b"];
/** Upper or lower third of the blade's hit box picks a side directly. */
const HALF_THRESHOLD = 0.2;

/** Input -> the logic's own actions. Never anything the logic does not define. */
export function toActions(state: FixtureState, input: WorldInput): FixtureAction[] {
  if (input.controlId === "wheel") {
    return input.kind === "step" ? [{ type: "turn", delta: input.delta }] : [];
  }
  if (input.controlId === "blade") {
    if (input.kind === "step") {
      const index = THROW_ORDER.indexOf(state.blade) + input.delta;
      const position = THROW_ORDER[Math.max(0, Math.min(THROW_ORDER.length - 1, index))]!;
      return position === state.blade ? [] : [{ type: "throw", position }];
    }
    if (input.at && Math.abs(input.at.v) >= HALF_THRESHOLD) {
      const position: FixtureThrow = input.at.v > 0 ? "a" : "b";
      return [{ type: "throw", position: position === state.blade ? "off" : position }];
    }
    // Enter, Cross or a tap on the hinge: off -> A -> B -> off.
    const next: FixtureThrow = state.blade === "off" ? "a" : state.blade === "a" ? "b" : "off";
    return [{ type: "throw", position: next }];
  }
  return [];
}

/** The player inputs that produce `action` from `state` (the inverse, for check B1). */
export function inputsFor(state: FixtureState, action: FixtureAction): WorldInput[] {
  if (action.type === "turn") return [{ kind: "step", controlId: "wheel", delta: action.delta, source: "pointer" }];
  const from = THROW_ORDER.indexOf(state.blade);
  const to = THROW_ORDER.indexOf(action.position);
  const delta: -1 | 1 = to > from ? 1 : -1;
  return Array.from({ length: Math.abs(to - from) }, () => ({ kind: "step", controlId: "blade", delta, source: "gamepad" }) as const);
}

/** State -> part poses. */
export function poses(state: FixtureState): Record<string, PartPose> {
  return {
    blade: knifeSwitchPose(knifeThrowOf(state.blade, "a", "b")),
    wheel: handwheelPose(state.wheel, WHEEL_DETENTS),
    needle: needleGaugePose(pressurePsi(state), 0, (WHEEL_DETENTS - 1) * PSI_PER_DETENT),
  };
}

/** State -> the strip's control list text. */
export function describe(state: FixtureState): Record<string, string> {
  const blade = state.blade === "off" ? "Off" : state.blade === "a" ? "Line A" : "Line B";
  return { blade, wheel: `${pressurePsi(state)} psi` };
}

export default function FixtureWorldView(props: WorldPuzzleViewProps) {
  const { state, dispatch, caption } = usePuzzleMachine(fixtureLogic, props);
  const model = useWorldModel();
  useWorldInput((input) => {
    for (const action of toActions(state, input)) dispatch(action);
  });
  useWorldStatus({ controls: describe(state), caption: caption.text });
  usePartPoses(model, poses(state));
  return null;
}
