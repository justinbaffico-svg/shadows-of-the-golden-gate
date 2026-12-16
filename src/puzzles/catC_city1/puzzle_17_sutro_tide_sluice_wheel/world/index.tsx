import { createPortal, useFrame, useThree } from "@react-three/fiber";
import { Fragment, useRef } from "react";
import type { Group } from "three";
import { settingsStore } from "../../../../state/settings.js";
import { WaterSurface } from "../../../../scenes/shared/water.js";
import { useDevice } from "../../../world/use-device.js";
import type { PartPose, WorldInput, WorldPuzzleViewProps } from "../../../world/types.js";
import {
  CAPACITY_FT,
  GATES,
  GATE_IDS,
  POOL_IDS,
  POOL_NAME,
  formatFeet,
  sutroSluiceLogic,
  tideMarkReading,
  type GateId,
  type PoolId,
  type SluiceAction,
  type SluiceState,
} from "../logic.js";

export function toAction(s: SluiceState, input: WorldInput): SluiceAction | undefined {
  if (input.controlId === "latch" && input.kind === "activate") return { type: "release_latch" };
  const gate = GATE_IDS.find((id) => id === input.controlId);
  if (!gate) return;
  if (input.kind === "step") return { type: "turn", gate, open: input.delta === 1 };
  if (gate === "g4" && !s.wheelFitted) return { type: "fit_wheel" };
  return { type: "turn", gate };
}

export function describe(s: SluiceState): Record<string, string> {
  const result: Record<string, string> = {};
  for (const gate of GATE_IDS) {
    const { from, to } = GATES[gate];
    const reading = s.mode === "amateur" ? formatFeet(s.levels[from]) : tideMarkReading(s.levels[from]);
    const status = gate === "g4" && !s.wheelFitted ? "Bare spindle" : s.open[gate] ? "Open" : "Shut";
    result[gate] = `${status}. ${POOL_NAME[from]} ${reading} to ${POOL_NAME[to]}.`;
  }
  const depth = s.mode === "amateur" ? formatFeet(s.levels.cave) : tideMarkReading(s.levels.cave);
  result.latch = `Cave threshold: ${depth}. Release below 1.5 ft with Gate IV shut.`;
  return result;
}

export function poses(s: SluiceState): Record<string, PartPose> {
  const result: Record<string, PartPose> = {};
  result.latch = { offset: [s.status === "solved" ? .065 : 0, 0, 0] };
  for (const id of GATE_IDS) result[id] = { offset: [0, s.open[id] ? 0.057 : 0, 0] };
  for (const id of POOL_IDS) result["float_" + id] = { offset: [0, (0.224 * s.levels[id]) / CAPACITY_FT[id], 0] };
  return result;
}

const POOL_SIZE = [1, 1] as const;

function PoolSurface({
  state,
  pool,
  tier,
}: {
  state: SluiceState;
  pool: PoolId;
  tier: WorldPuzzleViewProps["graphicsTier"];
}) {
  const ref = useRef<Group>(null);
  const height = (state.levels[pool] / CAPACITY_FT[pool]) * 1.47;
  const initial = useRef(height);
  useFrame((_, dt) => {
    if (!ref.current) return;
    const blend = settingsStore.getState().reduceMotion ? 1 : 1 - Math.exp(-6 * dt);
    ref.current.position.y += (height - ref.current.position.y) * blend;
  });
  return (
    <group ref={ref} position={[0, initial.current, 0]}>
      <WaterSurface tier={tier} preset="tidalSlip" size={POOL_SIZE} />
    </group>
  );
}

export default function SluiceView(props: WorldPuzzleViewProps) {
  const wheelAt = useRef<GateId>("g4");
  const { state } = useDevice(props, sutroSluiceLogic, {
    describe,
    toAction,
    afterAction(before, after, action) {
      if (action.type === "turn" && before.moves !== after.moves) wheelAt.current = action.gate;
    },
    poses: (s) => {
      const gate = s.moves ? wheelAt.current : "g4";
      return {
        ...poses(s),
        wheel: {
          offset: [(GATE_IDS.indexOf(gate) - 3) * 0.264, s.wheelFitted ? (s.open[gate] ? 0.057 : 0) : -0.095, 0.04],
          rotation: [s.wheelFitted ? 0 : 0.57, 0, -s.moves * 0.83],
        },
      };
    },
    intro: "Fit the loose wheel to the right-hand spindle. Lower the cave below 1.5 feet, shut Gate IV and release the cave latch.",
    solvedDelayMs: 2200,
  });
  const scene = useThree((s) => s.scene);
  return (
    <>
      {POOL_IDS.map((id) => {
        const origin = scene.getObjectByName("PZLWATER_" + id);
        if (!origin) return null;
        return (
          <Fragment key={id}>
            {createPortal(<PoolSurface state={state} pool={id} tier={props.graphicsTier} />, origin)}
          </Fragment>
        );
      })}
    </>
  );
}
