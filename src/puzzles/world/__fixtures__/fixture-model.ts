import { boxGeometry, cylinderGeometry, writeGlb, type WriteNode } from "../glb.js";
import type { HitBox } from "../projection.js";

/**
 * The fixture's hero model, built in code (a real puzzle's model comes from
 * `tools/blender/puzzles/<puzzleId>.py`). Same node rules: face toward +Z, origin at the centre
 * of the back plate, `PART_` pivots at the node origin, `HIT_` boxes per control.
 */

const BLADE_AT: [number, number, number] = [-0.12, 0, 0.03];
const WHEEL_AT: [number, number, number] = [0.11, -0.07, 0.035];
const GAUGE_AT: [number, number, number] = [0.11, 0.11, 0.025];

/** `HIT_` boxes in model space (what the B4 check projects). */
export const FIXTURE_HITS: readonly HitBox[] = [
  { id: "blade", min: [BLADE_AT[0] - 0.065, -0.13, 0], max: [BLADE_AT[0] + 0.065, 0.13, 0.13] },
  { id: "wheel", min: [WHEEL_AT[0] - 0.08, WHEEL_AT[1] - 0.08, 0], max: [WHEEL_AT[0] + 0.08, WHEEL_AT[1] + 0.08, 0.07] },
];

function hitNode(box: HitBox): WriteNode {
  const size: [number, number, number] = [box.max[0] - box.min[0], box.max[1] - box.min[1], box.max[2] - box.min[2]];
  const centre: [number, number, number] = [(box.max[0] + box.min[0]) / 2, (box.max[1] + box.min[1]) / 2, (box.max[2] + box.min[2]) / 2];
  return { name: `HIT_${box.id}`, translation: centre, geometry: boxGeometry(size), color: "#ff00ff" };
}

export function fixtureModelNodes(): WriteNode[] {
  const brass = { color: "#b8913f", metallic: 0.85, roughness: 0.38 };
  const porcelain = { color: "#e9e4d8", metallic: 0, roughness: 0.3 };
  return [
    {
      name: "fixture_mechanism",
      children: [
        { name: "back_plate", geometry: boxGeometry([0.5, 0.4, 0.02], [0, 0, 0.01]), color: "#2f3433", roughness: 0.85 },
        { name: "switch_base", geometry: boxGeometry([0.09, 0.2, 0.02], [BLADE_AT[0], 0, 0.03]), ...porcelain },
        {
          // Hinged at its root; the blade stands straight out (+Z) at rest and tips up or down.
          name: "PART_blade",
          translation: BLADE_AT,
          geometry: boxGeometry([0.03, 0.012, 0.1], [0, 0, 0.05]),
          ...brass,
          children: [{ name: "blade_handle", geometry: boxGeometry([0.05, 0.022, 0.025], [0, 0, 0.105]), color: "#2a1d14", roughness: 0.6 }],
        },
        {
          name: "PART_wheel",
          translation: WHEEL_AT,
          geometry: cylinderGeometry(0.065, 0.012, 28),
          ...brass,
          children: [
            { name: "wheel_spoke_h", geometry: boxGeometry([0.12, 0.012, 0.016], [0, 0, 0.01]), ...brass },
            { name: "wheel_spoke_v", geometry: boxGeometry([0.012, 0.12, 0.016], [0, 0, 0.01]), ...brass },
            { name: "wheel_knob", geometry: cylinderGeometry(0.01, 0.03, 10, [0.05, 0, 0.025]), color: "#2a1d14", roughness: 0.6 },
          ],
        },
        { name: "gauge_face", geometry: cylinderGeometry(0.06, 0.012, 28, [GAUGE_AT[0], GAUGE_AT[1], 0.02]), ...porcelain },
        {
          name: "PART_needle",
          translation: [GAUGE_AT[0], GAUGE_AT[1], 0.028],
          geometry: boxGeometry([0.004, 0.05, 0.003], [0, 0.022, 0]),
          color: "#1a1a1a",
          roughness: 0.5,
        },
        ...FIXTURE_HITS.map(hitNode),
      ],
    },
  ];
}

export function buildFixtureModel(): Uint8Array {
  return writeGlb(fixtureModelNodes());
}
