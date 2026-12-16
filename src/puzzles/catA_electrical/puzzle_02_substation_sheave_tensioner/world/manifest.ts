import { lever, press, rotary } from "../../../world/device-controls.js";
import type { WorldViewManifest } from "../../../world/types.js";
import { PULLEY_IDS } from "../logic.js";

export const manifest: WorldViewManifest = {
  puzzleId: "puzzle_02_substation_sheave_tensioner",
  modelUrl: "/assets/puzzles/puzzle_02.glb",
  budget: { triangles: 7000, drawCalls: 20 },
  controls: [
    ...[1, 2, 3, 4].map((n) => lever("relay_" + n, "Relay position " + n)),
    ...PULLEY_IDS.map((id) => lever("arm_" + id.toLowerCase(), "Idler " + id)),
    rotary("counterweight", "Counterweight"),
    press("clutch", "Clutch"),
  ],
  displayParts: ["bus_lamp", "weights", "tension_needle"],
};
