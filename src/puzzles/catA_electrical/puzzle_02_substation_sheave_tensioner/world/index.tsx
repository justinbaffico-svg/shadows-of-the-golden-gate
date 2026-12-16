import { createPortal } from "@react-three/fiber";
import { useMemo } from "react";
import { CatmullRomCurve3, Vector3 } from "three";
import { direction } from "../../../world/device-controls.js";
import { useDevice } from "../../../world/use-device.js";
import { SparkSprite } from "../../../world/parts/SparkSprite.js";
import { handwheelPose, needleGaugePose } from "../../../world/parts/poses.js";
import type { PartPose, WorldInput, WorldPuzzleViewProps } from "../../../world/types.js";
import {
  PULLEY_IDS,
  PULLEY_RATIO,
  RELAYS,
  relayBoardOrder,
  substationLogic,
  tensionLbs,
  type SubstationAction,
  type SubstationState,
} from "../logic.js";

export function toAction(s: SubstationState, input: WorldInput): SubstationAction | undefined {
  const relay = relayBoardOrder(s.mode).find((_, i) => input.controlId === "relay_" + (i + 1));
  if (relay && (input.kind === "activate" || (input.delta === -1) === s.relays[relay])) return { type: "relay", relay };
  const pulley = PULLEY_IDS.find((id) => input.controlId === "arm_" + id.toLowerCase());
  if (pulley && (input.kind === "activate" || (input.delta === 1) !== s.pulleys[pulley]))
    return { type: "pulley", pulley };
  if (input.controlId === "counterweight") return { type: "trim", direction: direction(input) };
  if (input.controlId === "clutch" && input.kind === "activate") return { type: "clutch" };
}

export function describe(s: SubstationState): Record<string, string> {
  const result: Record<string, string> = {
    counterweight: s.counterweightLbs + " lb",
    clutch: s.mode === "amateur" ? tensionLbs(s) + " lb of 14,500" : "Test the 14,500 lb setting",
  };
  relayBoardOrder(s.mode).forEach((id, i) => {
    result["relay_" + (i + 1)] =
      (s.mode === "amateur" ? RELAYS[id].name : RELAYS[id].wire) + (s.relays[id] ? ", closed" : ", open");
  });
  for (const id of PULLEY_IDS)
    result["arm_" + id.toLowerCase()] = (s.pulleys[id] ? "Engaged" : "Clear") + ", ratio " + PULLEY_RATIO[id];
  return result;
}

export function poses(s: SubstationState): Record<string, PartPose> {
  const steps = (s.counterweightLbs - 3000) / 250;
  const result: Record<string, PartPose> = {
    counterweight: handwheelPose(steps, 16),
    bus_lamp: { visible: s.mode === "amateur" && s.relays.main },
    weights: { offset: [0, steps * 0.005, 0] },
    tension_needle: needleGaugePose(tensionLbs(s), 0, 20000, 4.2),
    clutch: { rotation: [s.status === "solved" ? 0 : 1, 0, 0] },
  };
  relayBoardOrder(s.mode).forEach((id, i) => {
    result["relay_" + (i + 1)] = { rotation: [s.relays[id] ? 0 : 1.24, 0, 0] };
  });
  for (const id of PULLEY_IDS) result["arm_" + id.toLowerCase()] = { offset: [0, s.pulleys[id] ? 0.035 : -0.065, 0] };
  return result;
}

// Wrap the cable around engaged rims. Adjacent wraps alternate sides of the rope.
function ropePath(pulleys: SubstationState["pulleys"]) {
  const points = [new Vector3(-0.535, 0.035, 0.139)];
  let side = 1;
  PULLEY_IDS.forEach((id, i) => {
    if (!pulleys[id]) return;
    const x = (i - 2) * 0.268 * 0.8;
    for (const angle of [-0.55, 0, 0.55]) {
      points.push(new Vector3(x + 0.069 * Math.sin(angle), 0.035 + side * 0.069 * Math.cos(angle), 0.139));
    }
    side *= -1;
  });
  points.push(new Vector3(0.535, 0.035, 0.139));
  return new CatmullRomCurve3(points);
}

export default function SheaveView(props: WorldPuzzleViewProps) {
  const { state, model } = useDevice(props, substationLogic, {
    toAction,
    poses,
    describe,
    intro:
      props.sleuthMode === "amateur"
        ? "Feeders I, II, III, then main. Isolate the bus before rigging the rope."
        : "Wire tags from left: 217-F, 402-DC, 305-F, 151-F. Isolate feeders in ascending wire order before the DC main.",
  });
  const rope = useMemo(() => ropePath(state.pulleys), [state.pulleys]);
  const mainSlot = relayBoardOrder(state.mode).indexOf("main");
  return createPortal(
    <>
      <mesh>
        <tubeGeometry args={[rope, 40, 0.0055, 5, false]} />
        <meshStandardMaterial color="#d6be92" roughness={0.91} />
      </mesh>
      <SparkSprite position={[(mainSlot - 1.5) * 0.24, 0.225, 0.16]} trigger={state.status === "failed" ? 1 : 0} />
    </>,
    model.root,
  );
}
