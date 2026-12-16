import { lever, press, rotary } from "../../../world/device-controls.js";
import type { WorldViewManifest } from "../../../world/types.js";
import { SWITCH_IDS, SWITCH_NAME, VALVE_IDS, VALVE_NAME } from "../logic.js";

export const manifest: WorldViewManifest = {
  puzzleId: "puzzle_06_alcatraz_powerhouse_manifold",
  modelUrl: "/assets/puzzles/puzzle_06.glb",
  budget: { triangles: 7000, drawCalls: 20 },
  controls: [
    press("fuse", "400 A fuse"),
    ...VALVE_IDS.map((id) => rotary("wheel_" + id, VALVE_NAME[id])),
    ...SWITCH_IDS.map((id) => lever("blade_" + id, SWITCH_NAME[id])),
    press("sync_button", "Close at twelve"),
  ],
  displayParts: [
    "scope_needle",
    "gauge_needle_a",
    "gauge_needle_b",
    "breaker",
    "exciter_lamp",
    "route_lamp",
    "lift_lamp",
  ],
};
