import { press, rotary } from "../../../world/device-controls.js";
import type { WorldViewManifest } from "../../../world/types.js";
import { GATES, GATE_IDS, POOL_IDS } from "../logic.js";

export const manifest: WorldViewManifest = {
  puzzleId: "puzzle_17_sutro_tide_sluice_wheel",
  modelUrl: "/assets/puzzles/puzzle_17.glb",
  budget: { triangles: 7000, drawCalls: 12 },
  controls: [
    ...GATE_IDS.map((id) => rotary(id, "Gate " + GATES[id].numeral + ", " + GATES[id].name)),
    press("latch", "Release cave latch"),
  ],
  displayParts: ["wheel", ...POOL_IDS.map((id) => "float_" + id)],
  mountOffset: [0, -0.18, 0.4],
};
