import type { WorldControlSpec, WorldViewManifest } from "../../../world/types.js";
import { LOADS, LOAD_IDS, SOCKET_IDS, type LoadId, type SocketId } from "../logic.js";

/**
 * Puzzle 01 world view manifest (docs/12 section 3.3). Pure data: the host, the strip, the
 * input layer and `scripts/verify-puzzle-models.ts` read it.
 *
 * Model: `tools/blender/puzzles/puzzle_01.py` -> `public/assets/puzzles/puzzle_01.glb`.
 * The box is 0.8 x 1.0 m (the tier A anchor's `faceSize`), so at the 390 x 844 framing every
 * control is under 44 px; two closer sub-frames (fuses, switches) carry the touch rule (B4).
 */

export const FUSE_BOX_MODEL_FILE = "public/assets/puzzles/puzzle_01.glb";

export const socketControlId = (socket: SocketId): string => `socket_${socket}`;
export const bladeControlId = (load: LoadId): string => `blade_${load}`;

const SOCKET_LABEL: Readonly<Record<SocketId, string>> = {
  riser_a: "Riser A fuse",
  riser_b: "Riser B fuse",
  rack_1: "Spare fuse 1",
  rack_2: "Spare fuse 2",
  rack_3: "Spare fuse 3",
  rack_4: "Spare fuse 4",
};

/** Focus order: the two riser sockets, the spare rack, then the five switches left to right. */
const controls: WorldControlSpec[] = [
  ...SOCKET_IDS.map(
    (socket): WorldControlSpec => ({
      id: socketControlId(socket),
      label: SOCKET_LABEL[socket],
      // Twist a riser fuse to run it through the spare rack (cycle_fuse); a rack fuse only taps.
      drag: socket === "riser_a" || socket === "riser_b" ? { kind: "rotary", detentDegrees: 60 } : { kind: "press" },
      subFrame: "fuses",
    }),
  ),
  ...LOAD_IDS.map(
    (load): WorldControlSpec => ({
      id: bladeControlId(load),
      label: `${LOADS[load].name} switch`,
      drag: { kind: "linear", axis: "y", detentPx: 22 },
      subFrame: "switches",
    }),
  ),
];

export const fuseBoxManifest: WorldViewManifest = {
  puzzleId: "puzzle_01_victorian_fuse_box",
  modelUrl: "/assets/puzzles/puzzle_01.glb",
  budget: { triangles: 9000, drawCalls: 14 },
  controls,
  displayParts: ["needle_a", "needle_b", "fuse", "blade", "lamp"],
  subFrames: [
    // Eye and target in mount space (+Z out of the face), looking straight on at the middle of
    // each group of controls; the host centres the target in the space above the strip.
    { id: "fuses", label: "Fuses and ammeters", eye: [0, 0.215, 1.05], target: [0, 0.215, -0.1] },
    { id: "switches", label: "Knife switches", eye: [0, -0.125, 1.3], target: [0, -0.125, 0] },
  ],
  // The level's stand-in, the glb porcelain fuse board named `PZLSTAND_puzzle_01_victorian_fuse_box`
  // (its five knife switches included), is hidden while the box is mounted, so the cabinet's back (0.207 m behind the model origin) goes 1 cm off the oak
  // backboard, 0.41 m behind the anchor focus.
  mountOffset: [0, 0, -0.19],
};
