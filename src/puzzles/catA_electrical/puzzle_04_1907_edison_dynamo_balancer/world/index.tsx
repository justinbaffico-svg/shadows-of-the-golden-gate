import { createPortal, useFrame } from "@react-three/fiber";
import { useTicker } from "../../kit/machine.js";
import { useDevice } from "../../../world/use-device.js";
import { direction } from "../../../world/device-controls.js";
import { handwheelPose, needleGaugePose } from "../../../world/parts/poses.js";
import { SparkSprite } from "../../../world/parts/SparkSprite.js";
import type { PartPose, WorldInput, WorldPuzzleViewProps } from "../../../world/types.js";
import {
  DYNAMO_IDS,
  TRIM_PARTS,
  VOLT_SCALE_MAX,
  dynamoBalancerLogic,
  isArmed,
  sparkLevel,
  speedFraction,
  voltsOf,
  type DynamoState,
  type DynamoAction,
} from "../logic.js";
import { settingsStore } from "../../../../state/settings.js";

const control = { governor: "governor", field: "rheostat", brush: "rocker" } as const;

export function toAction(_state: DynamoState, input: WorldInput): DynamoAction | undefined {
  if (input.kind === "activate" && input.controlId === "brush_set") return { type: "seat_brushes" };
  if (input.kind === "activate" && input.controlId === "parallel_switch") return { type: "throw" };
  for (const dynamo of DYNAMO_IDS)
    for (const part of TRIM_PARTS) {
      if (input.controlId === control[part] + "_" + dynamo)
        return { type: "trim", dynamo, part, direction: direction(input) };
    }
}

export function describe(s: DynamoState): Record<string, string> {
  const result: Record<string, string> = {
    brush_set: s.brushesSeated ? "Seated" : "Fit to right commutator",
    parallel_switch: isArmed(s) ? "Needles in band" : "Bring both to 115 V",
  };
  for (const id of DYNAMO_IDS)
    for (const part of TRIM_PARTS) {
      result[control[part] + "_" + id] = `Notch ${s.trims[id][part]}, ${Math.round(voltsOf(s, id))} V`;
    }
  return result;
}

export function poses(s: DynamoState): Record<string, PartPose> {
  const result: Record<string, PartPose> = {
    brush_set: { offset: [0, s.brushesSeated ? 0 : 0.075, 0] },
    parallel_switch: { rotation: [s.status === "solved" ? 0 : 1 + (0.45 * s.kickMs) / 650, 0, 0] },
  };
  for (const id of DYNAMO_IDS) {
    for (const part of TRIM_PARTS)
      result[control[part] + "_" + id] = handwheelPose(s.trims[id][part], part === "field" ? 41 : 24);
    result["volt_needle_" + id] = needleGaugePose(voltsOf(s, id), 0, VOLT_SCALE_MAX, 4.2);
  }
  return result;
}

export default function DynamoView(props: WorldPuzzleViewProps) {
  const { state, dispatch, model } = useDevice(props, dynamoBalancerLogic, {
    toAction,
    poses,
    describe,
    intro: "Seat the brushes. Trim both machines to 115 V and throw the centre switch.",
    solvedDelayMs: 1900,
  });
  useTicker(props.interactive && state.status === "open", (dtMs) => dispatch({ type: "tick", dtMs }));
  const reduced = settingsStore.getState().reduceMotion;
  useFrame((_, dt) => {
    if (reduced) return;
    for (const id of DYNAMO_IDS) {
      const rotor = model.parts.get("armature_" + id);
      if (rotor) rotor.rotation.z -= speedFraction(state, id) * Math.min(dt, 0.05) * 8;
    }
  });
  return createPortal(
    <>
      {DYNAMO_IDS.map((id) => (
        <SparkSprite
          key={id}
          position={[id === "a" ? -0.24 : 0.32, 0.095, 0.17]}
          size={0.032 + 0.009 * sparkLevel(state, id)}
          trigger={reduced || !sparkLevel(state, id) ? 0 : Math.floor(state.elapsedMs / 580)}
        />
      ))}
    </>,
    model.root,
  );
}
