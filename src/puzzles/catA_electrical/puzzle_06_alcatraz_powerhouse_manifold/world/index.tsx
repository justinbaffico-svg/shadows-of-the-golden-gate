import { usePartPoses } from "../../../world/hooks.js";
import { createPortal } from "@react-three/fiber";
import { useTicker } from "../../kit/machine.js";
import { direction } from "../../../world/device-controls.js";
import { useDevice } from "../../../world/use-device.js";
import { handwheelPose, needleGaugePose } from "../../../world/parts/poses.js";
import { SparkSprite } from "../../../world/parts/SparkSprite.js";
import type { PartPose, WorldInput, WorldPuzzleViewProps } from "../../../world/types.js";
import {
  SWITCH_IDS,
  VALVE_IDS,
  LINE_IDS,
  PRESSURE_MAX,
  isScopeLive,
  isRouteClear,
  powerhouseLogic,
  type PowerhouseAction,
  type PowerhouseState,
} from "../logic.js";

export function toAction(_state: PowerhouseState, input: WorldInput): PowerhouseAction | undefined {
  const valve = VALVE_IDS.find((id) => input.controlId === "wheel_" + id);
  if (valve) return { type: "turn_valve", valve, direction: direction(input) };
  const id = SWITCH_IDS.find((key) => input.controlId === "blade_" + key);
  if (id) return { type: "pull_switch", id };
  if (input.kind === "activate" && input.controlId === "fuse") return { type: "seat_fuse" };
  if (input.kind === "activate" && input.controlId === "sync_button") return { type: "press_sync" };
}

export function poses(s: PowerhouseState): Record<string, PartPose> {
  const result: Record<string, PartPose> = {
    fuse: { offset: [0, s.fuseSeated ? 0 : -0.024, s.fuseSeated ? 0 : 0.035] },
    exciter_lamp: { visible: isScopeLive(s) },
    route_lamp: { visible: isRouteClear(s) },
    lift_lamp: { visible: s.status === "solved" },
    breaker: { rotation: [s.tripMs / 900, 0, 0] },
    sync_button: { offset: [0, 0, s.status === "solved" ? -0.023 : 0] },
  };
  for (const id of VALVE_IDS) result["wheel_" + id] = handwheelPose(s.valveTurns[id], 9);
  for (const id of SWITCH_IDS) result["blade_" + id] = { rotation: [s.closed[id] ? 0 : 1.15, 0, 0] };
  for (const id of LINE_IDS) result["gauge_needle_" + id] = needleGaugePose(s.pressure[id], 0, PRESSURE_MAX, 4.2);
  return result;
}

export function describe(s: PowerhouseState): Record<string, string> {
  const psi = `A ${s.pressure.a} / B ${s.pressure.b} psi`;
  const result: Record<string, string> = {
    fuse: s.fuseSeated ? "Seated" : "Loose in clips",
    sync_button: isScopeLive(s) ? "Watch the centre needle" : "Scope dead",
  };
  for (const id of VALVE_IDS) result["wheel_" + id] = psi;
  for (const id of SWITCH_IDS)
    result["blade_" + id] = (s.closed[id] ? "Closed" : "Open") + (s.seized[id] ? ", seized" : "");
  return result;
}

export default function PowerhouseView(props: WorldPuzzleViewProps) {
  const { state, dispatch, model } = useDevice(props, powerhouseLogic, {
    toAction,
    poses,
    describe,
    intro: "Seat the fuse. Balance both lines at 100 to 120 psi, route the lift and close the breaker at twelve.",
    solvedDelayMs: 1900,
  });
  useTicker(props.interactive && state.status === "open", (dtMs) => dispatch({ type: "tick", dtMs }));
  // The timing needle must show the actual acceptance angle without visual easing.
  usePartPoses(model, { scope_needle: { rotation: [0, 0, (-state.phaseDeg * Math.PI) / 180] } }, 0);
  return createPortal(<SparkSprite position={[0, -0.33, 0.16]} trigger={state.trips} />, model.root);
}
