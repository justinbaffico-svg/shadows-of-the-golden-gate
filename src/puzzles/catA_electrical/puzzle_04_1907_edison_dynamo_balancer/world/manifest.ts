import { press, rotary } from "../../../world/device-controls.js";
import type { WorldViewManifest } from "../../../world/types.js";
import { DYNAMO_IDS, DYNAMO_NAME } from "../logic.js";

export const manifest: WorldViewManifest = {
  puzzleId: "puzzle_04_1907_edison_dynamo_balancer",
  modelUrl: "/assets/puzzles/puzzle_04.glb",
  budget: { triangles: 7000, drawCalls: 18 },
  controls: [
    press("brush_set", "Brush set"),
    ...DYNAMO_IDS.flatMap((id) => [
      rotary("governor_" + id, DYNAMO_NAME[id] + " governor"),
      rotary("rheostat_" + id, DYNAMO_NAME[id] + " field"),
      rotary("rocker_" + id, DYNAMO_NAME[id] + " rocker"),
    ]),
    press("parallel_switch", "Parallel the dynamos"),
  ],
  displayParts: ["volt_needle_a", "volt_needle_b", "armature_a", "armature_b"],
};
