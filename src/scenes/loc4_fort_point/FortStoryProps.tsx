import "@react-three/fiber";
import * as THREE from "three";
import {
  RACK_QUOINS_GATE, RELIQUARY_OPENED, RELIQUARY_SEALED, MAGAZINE_TRAPPED,
} from "../../data/finds/fort-point.js";
import { useGameStore } from "../../state/index.js";
import { storyGateOpen } from "../../state/hotspots.js";
import { conditionMet } from "../../state/progression.js";
import { Pbr } from "../shared/materials.js";
import { WaterSurface, waterPresetForTimeOfDay } from "../shared/water.js";
import type { MergePart } from "../shared/world-uv.js";
import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { StoryGate, ZoneSceneProps } from "../types.js";
import { MergedMesh, box, countTriangles, cylinder, placed, span, torus } from "../loc1_victorian/merged-props.js";
import { FortFinds, fortFindsGpu } from "./FortFinds.js";

/**
 * Story-reactive Fort Point props, mounted by `level_4_fort_point` under each zone's origin
 * (zone-local metres, the legacy frame). Everything static (walls, vaults, the copper bench, the
 * keg racks, the grate's jambs and keepers, the reliquary pedestal, the quoin rack, the gun's two
 * poses and the escape rig, which are glb story nodes) is in the glb; only what the story changes
 * lives here, with the gates in src/data/finds/fort-point.ts:
 *  - 4B: the iron munition grate (open, or slammed shut with its drop bar wedged during the
 *        magazine trap) and the graded oak quoins on the Tier II rack, iron ring pulls in their
 *        thick ends and a brass scale on each (shown once the story sends the sleuth for them);
 *  - 4D: the brass reliquary on the niche pedestal: closed under an unbroken red War Department
 *        seal until the Bastion Ring is taken, then opened for good (lid off beside it, the seal
 *        broken into wax pieces), so the ring's engraving can be reread there.
 * The courtyard ordnance cart carries no quoins: the only set is on the Tier II rack (act2_fort_002).
 * Each zone also mounts its painted decal cards (`FortFinds`, Laptop and Ultra).
 */

type Vec3 = readonly [number, number, number];

/**
 * The bay water around the fort (level space y = -2.6): a 2-triangle animated plane, as in the
 * Presidio level. Every Fort Point zone's props carry it, but a zone draws it only while it is the
 * current zone, so exactly one plane is ever mounted (no stacked, flickering copies on Laptop, where
 * all zones' props stay mounted). Positions are converted from level space into the zone's local
 * frame (origins as in level_4_fort_point.markers.json; tests/phase4-fort-point.test.ts checks them).
 */
export const WATER_LEVEL_Y = -2.6;
export const FORT_ZONE_ORIGINS = {
  zone_4a_fort_courtyard: { position: [0, 0, 0], yawQuarterTurns: 0 },
  zone_4b_powder_magazine: { position: [0.3, 3.6, -18.6], yawQuarterTurns: 0 },
  zone_4c_barbette_roof: { position: [1.0, 10.8, -17.9], yawQuarterTurns: 0 },
  zone_4d_counterscarp_gallery: { position: [9.8, -2.4, -23.5], yawQuarterTurns: 3 },
} as const;
type FortZoneId = keyof typeof FORT_ZONE_ORIGINS;

/** Level-space point -> the zone's local frame (inverse of the origin translation + yaw). */
export function levelToZoneLocal(zoneId: FortZoneId, p: Vec3): Vec3 {
  const { position: o, yawQuarterTurns: q } = FORT_ZONE_ORIGINS[zoneId];
  const th = (-q * Math.PI) / 2;
  const x = p[0] - o[0];
  const z = p[2] - o[2];
  return [x * Math.cos(th) + z * Math.sin(th), p[1] - o[1], -x * Math.sin(th) + z * Math.cos(th)];
}

function FortWater({ zoneId, graphicsTier, timeOfDay }: { readonly zoneId: FortZoneId } & Pick<ZoneSceneProps, "graphicsTier" | "timeOfDay">) {
  const current = useGameStore((state) => state.progress.zoneId === zoneId);
  if (!current) return null;
  return (
    <WaterSurface bayView="fort"
      tier={graphicsTier}
      preset={waterPresetForTimeOfDay(timeOfDay)}
      position={levelToZoneLocal(zoneId, [0, WATER_LEVEL_Y, 0])}
      size={[900, 900]}
    />
  );
}

function useStoryGate(gate: StoryGate): boolean {
  return useGameStore((state) => storyGateOpen(state.progress, gate));
}

/** The grate is barred from outside: from the ambush until Puzzle 10 lifts the drop bar. */
function useMagazineTrapped(): boolean {
  return useGameStore((state) => conditionMet(state.progress, MAGAZINE_TRAPPED));
}

// ---------------------------------------------------------------------------------- 4B quoins
/**
 * The Tier II quoin rack (glb `quoin_rack`): open to the west, front edge at x 1.98, back board
 * at x 2.49; top board at y 1.10 and middle shelf at y 0.56, both spanning z 1.1 to 2.5.
 * Nine graded oak wedges, 1.0 to 5.0 degrees in half degrees (act2_fort_005): the five smallest
 * along the top, the four largest on the middle shelf. Thick end to the aisle.
 */
const RACK_FRONT_X = 2.02;
const QUOIN_LENGTH = 0.27;
const QUOIN_WIDTH = 0.1;
const QUOIN_TIP = 0.012;
export const QUOIN_ROWS = [
  { y: 1.1, z: [1.42, 1.6, 1.78, 1.96, 2.14] },
  { y: 0.56, z: [1.51, 1.69, 1.87, 2.05] },
] as const;

interface QuoinSlot { readonly index: number; readonly y: number; readonly z: number; readonly thick: number }
function quoinSlots(): QuoinSlot[] {
  const slots: QuoinSlot[] = [];
  let index = 0;
  for (const row of QUOIN_ROWS) {
    for (const z of row.z) {
      slots.push({ index, y: row.y, z, thick: 0.036 + index * 0.007 });
      index += 1;
    }
  }
  return slots;
}

/** One wedge lying on its shelf: thick end west (toward the aisle), tapering east. */
function wedge(slot: QuoinSlot): MergePart {
  const geometry = new THREE.BoxGeometry(QUOIN_LENGTH, slot.thick, QUOIN_WIDTH);
  const position = geometry.getAttribute("position");
  for (let i = 0; i < position.count; i += 1) {
    // The far (east) end's upper edge drops to the thin tip.
    if (position.getX(i) > 0 && position.getY(i) > 0) position.setY(i, -slot.thick / 2 + QUOIN_TIP);
  }
  geometry.computeVertexNormals();
  return { geometry, position: [RACK_FRONT_X + QUOIN_LENGTH / 2, slot.y + slot.thick / 2, slot.z] };
}

/** The wedge's sloping top at `along` metres from the thick end. */
function quoinTop(slot: QuoinSlot, along: number): number {
  return slot.y + slot.thick - (slot.thick - QUOIN_TIP) * (along / QUOIN_LENGTH);
}

export function buildQuoinWood(): MergePart[] {
  return quoinSlots().map(wedge);
}

/** Forged ring pulls hanging from the thick ends, facing the aisle. */
export function buildQuoinRings(): MergePart[] {
  return quoinSlots().map((slot) =>
    torus(0.017, 0.0035, 4, 8, [RACK_FRONT_X - 0.006, slot.y + 0.017 + 0.004, slot.z], [0, Math.PI / 2, 0]));
}

/** A brass scale plate let into each sloping top, by the thick end. */
export function buildQuoinScales(): MergePart[] {
  return quoinSlots().map((slot) => {
    const slope = Math.atan2(slot.thick - QUOIN_TIP, QUOIN_LENGTH);
    const along = 0.05;
    return box([0.06, 0.0025, 0.05], [RACK_FRONT_X + along, quoinTop(slot, along) + 0.0008, slot.z], [0, 0, -slope]);
  });
}

// ---------------------------------------------------------------------------------- 4B grate
// 4B grate: the opening spans x -1.8..1.8; the cross wall's gallery face is at z -2.15.
const GRATE_HINGE_X = 1.68;
const GRATE_Z = -1.97;
const LEAF_W = 1.64;
const LEAF_H = 2.24;

function buildLeaf(): MergePart[] {
  const parts: MergePart[] = [
    span([0, 0.03, -0.02], [LEAF_W, 0.12, 0.02]),
    span([0, 1.06, -0.02], [LEAF_W, 1.13, 0.02]),
    span([0, LEAF_H - 0.09, -0.02], [LEAF_W, LEAF_H, 0.02]),
    span([0, 0.03, -0.025], [0.06, LEAF_H, 0.025]),
    span([LEAF_W - 0.06, 0.03, -0.02], [LEAF_W, LEAF_H, 0.02]),
  ];
  for (let x = 0.14; x < LEAF_W - 0.1; x += 0.12) {
    parts.push(cylinder(0.016, 0.016, LEAF_H - 0.2, 6, [x, LEAF_H / 2, 0]));
  }
  return parts;
}

export function buildGrate(trapped: boolean): MergePart[] {
  const swing = trapped ? 0 : (95 * Math.PI) / 180;
  const left = placed(buildLeaf(), [-GRATE_HINGE_X, 0, GRATE_Z], -swing);
  // the right leaf is the left one mirrored: built along -x from its hinge
  const right = placed(
    buildLeaf().map((part) => ({ ...part, position: [-(part.position?.[0] ?? 0), part.position?.[1] ?? 0, part.position?.[2] ?? 0] as const })),
    [GRATE_HINGE_X, 0, GRATE_Z],
    swing,
  );
  const parts = [...left, ...right];
  if (trapped) {
    // the outer drop bar dropped into its keepers across both leaves, and the wedge driven under it
    parts.push(span([-2.1, 1.07, -1.9], [2.1, 1.19, -1.8]));
    parts.push(box([0.12, 0.07, 0.16], [0.35, 1.02, -1.84], [0, 0, 0.35]));
  } else {
    // the bar lies along the wall beside the opening
    parts.push(span([2.25, 0.0, -2.08], [4.45, 0.12, -1.96]));
  }
  return parts;
}

/** The magazine's one cast-iron draw: the grate, plus the quoins' ring pulls while they are on the rack. */
export function buildMagazineIron(trapped: boolean, quoinsShown: boolean): MergePart[] {
  return [...buildGrate(trapped), ...(quoinsShown ? buildQuoinRings() : [])];
}

// ---------------------------------------------------------------------------------- 4D reliquary
const PEDESTAL_TOP = 1.13;
export const RELIQUARY_CENTRE: Vec3 = [0, PEDESTAL_TOP, -5.5];
const BODY_RADIUS = 0.16;
const BODY_HEIGHT = 0.22;
const LINING_RADIUS = 0.148;
const LID_RADIUS = 0.175;
const LID_HEIGHT = 0.03;
const SEAL_RADIUS = 0.06;
const SEAL_HEIGHT = 0.018;
/** The lid, lifted off and laid on the cast-iron cap beside the cylinder (cap spans x +-0.5, z -5.12 to -5.88). */
const LID_ASIDE: Vec3 = [0.315, PEDESTAL_TOP + LID_HEIGHT / 2, -5.63];

/** Reverse a geometry's faces so it is seen from inside (the reliquary's lining). */
function insideOut(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const geometry = source.index ? source.toNonIndexed() : source.clone();
  source.dispose();
  for (const name of ["position", "normal", "uv"] as const) {
    const attribute = geometry.getAttribute(name);
    const size = attribute.itemSize;
    const array = attribute.array as Float32Array;
    for (let i = 0; i < attribute.count; i += 3) {
      for (let c = 0; c < size; c += 1) {
        const a = (i + 1) * size + c;
        const b = (i + 2) * size + c;
        [array[a], array[b]] = [array[b]!, array[a]!];
      }
    }
  }
  const normal = geometry.getAttribute("normal");
  for (let i = 0; i < normal.count; i += 1) normal.setXYZ(i, -normal.getX(i), -normal.getY(i), -normal.getZ(i));
  return geometry;
}

/** Closed: the brass cylinder and its lid. */
export function buildSealedReliquary(): MergePart[] {
  const [x, y, z] = RELIQUARY_CENTRE;
  return [
    cylinder(BODY_RADIUS, BODY_RADIUS, BODY_HEIGHT, 16, [x, y + BODY_HEIGHT / 2, z]),
    cylinder(LID_RADIUS, LID_RADIUS, LID_HEIGHT, 16, [x, y + BODY_HEIGHT + LID_HEIGHT / 2, z]),
  ];
}

/** Closed: the unbroken red War Department seal on the lid (the painted seal card sits on it). */
export function buildSealedWax(): MergePart[] {
  const [x, y, z] = RELIQUARY_CENTRE;
  return [cylinder(SEAL_RADIUS, SEAL_RADIUS, SEAL_HEIGHT, 16, [x, y + BODY_HEIGHT + LID_HEIGHT + SEAL_HEIGHT / 2, z])];
}

/** Opened: the empty cylinder (wall, lining, floor and rim) with its lid laid beside it. */
export function buildOpenedReliquary(): MergePart[] {
  const [x, y, z] = RELIQUARY_CENTRE;
  const top = y + BODY_HEIGHT;
  const floor = y + 0.02;
  return [
    cylinder(BODY_RADIUS, BODY_RADIUS, BODY_HEIGHT, 16, [x, y + BODY_HEIGHT / 2, z], undefined, true),
    { geometry: insideOut(new THREE.CylinderGeometry(LINING_RADIUS, LINING_RADIUS, top - floor, 16, 1, true)), position: [x, (top + floor) / 2, z] },
    { geometry: new THREE.CircleGeometry(LINING_RADIUS, 16), position: [x, floor, z], rotation: [-Math.PI / 2, 0, 0] },
    { geometry: new THREE.RingGeometry(LINING_RADIUS, BODY_RADIUS, 16, 1), position: [x, top, z], rotation: [-Math.PI / 2, 0, 0] },
    cylinder(LID_RADIUS, LID_RADIUS, LID_HEIGHT, 16, LID_ASIDE),
  ];
}

function waxChip(radius: number, position: Vec3, yaw: number): MergePart {
  const geometry = new THREE.TetrahedronGeometry(radius).scale(1.3, 0.45, 1);
  return { geometry, position, rotation: [0, yaw, 0] };
}

/** Opened: the seal snapped in two on the lid, and wax chips on the cap and the rim. */
export function buildBrokenWax(): MergePart[] {
  const [x, y, z] = RELIQUARY_CENTRE;
  const lidTop = LID_ASIDE[1] + LID_HEIGHT / 2;
  const half = (yaw: number, dx: number, dz: number): MergePart => ({
    geometry: new THREE.CylinderGeometry(SEAL_RADIUS, SEAL_RADIUS, SEAL_HEIGHT * 0.8, 8, 1, false, 0, Math.PI),
    position: [LID_ASIDE[0] + dx, lidTop + SEAL_HEIGHT * 0.4, LID_ASIDE[2] + dz],
    rotation: [0, yaw, 0],
  });
  return [
    half(0.4, -0.012, 0.01),
    half(0.4 + Math.PI + 0.25, 0.014, -0.012),
    waxChip(0.014, [x + 0.19, y + 0.004, z + 0.16], 0.6),
    waxChip(0.01, [x - 0.2, y + 0.003, z + 0.12], 1.9),
    waxChip(0.008, [x + 0.05, y + 0.003, z + 0.24], 2.7),
    waxChip(0.009, [x + 0.1, y + BODY_HEIGHT + 0.002, z + 0.12], 0.2),
  ];
}

// ---------------------------------------------------------------------------------- zones
export function Zone4aStoryProps({ graphicsTier, timeOfDay }: ZoneSceneProps) {
  return (
    <group name="zone_4a_fort_courtyard_props">
      <FortWater zoneId="zone_4a_fort_courtyard" graphicsTier={graphicsTier} timeOfDay={timeOfDay} />
      <FortFinds zone="4a" graphicsTier={graphicsTier} />
    </group>
  );
}

/** 4C: the gun's two poses are glb story nodes; its props are the bay water and the painted cards. */
export function Zone4cStoryProps({ graphicsTier, timeOfDay }: ZoneSceneProps) {
  return (
    <group name="zone_4c_barbette_roof_props">
      <FortWater zoneId="zone_4c_barbette_roof" graphicsTier={graphicsTier} timeOfDay={timeOfDay} />
      <FortFinds zone="4c" graphicsTier={graphicsTier} />
    </group>
  );
}

export function Zone4bStoryProps({ graphicsTier, timeOfDay }: ZoneSceneProps) {
  const quoinsShown = useStoryGate(RACK_QUOINS_GATE);
  const trapped = useMagazineTrapped();
  return (
    <group name="zone_4b_powder_magazine_props">
      <FortWater zoneId="zone_4b_powder_magazine" graphicsTier={graphicsTier} timeOfDay={timeOfDay} />
      <MergedMesh name="fort-4b-munition-grate" build={() => buildMagazineIron(trapped, quoinsShown)} deps={[trapped, quoinsShown]} castShadow>
        <Pbr kind="castIron" />
      </MergedMesh>
      {quoinsShown && (
        <>
          <MergedMesh name="fort-4b-elevation-quoins" build={buildQuoinWood} castShadow>
            <Pbr kind="varnishedWood" color="#a07a50" />
          </MergedMesh>
          <MergedMesh name="fort-4b-quoin-scales" build={buildQuoinScales}>
            <Pbr kind="brass" />
          </MergedMesh>
        </>
      )}
      <FortFinds zone="4b" graphicsTier={graphicsTier} />
    </group>
  );
}

export function Zone4dStoryProps({ graphicsTier, timeOfDay }: ZoneSceneProps) {
  const sealed = useStoryGate(RELIQUARY_SEALED);
  const opened = useStoryGate(RELIQUARY_OPENED);
  // Exactly one state draws: sealed until the ring is taken, opened from then on.
  const open = opened || !sealed;
  return (
    <group name="zone_4d_counterscarp_gallery_props">
      <FortWater zoneId="zone_4d_counterscarp_gallery" graphicsTier={graphicsTier} timeOfDay={timeOfDay} />
      <MergedMesh name="fort-4d-reliquary-brass" build={open ? buildOpenedReliquary : buildSealedReliquary} deps={[open]} castShadow>
        <Pbr kind="brass" />
      </MergedMesh>
      <MergedMesh name="fort-4d-reliquary-wax" build={open ? buildBrokenWax : buildSealedWax} deps={[open]}>
        <meshStandardMaterial color="#8a1c14" roughness={0.6} />
      </MergedMesh>
      <FortFinds zone="4d" graphicsTier={graphicsTier} />
    </group>
  );
}

// ---------------------------------------------------------------------------------- GPU
function tierOf(triangles: number, drawCalls: number): ZoneGpuDescriptor["mobile"] {
  return {
    pointLights: [],
    nonInstancedTriangles: triangles,
    nonInstancedDrawCalls: drawCalls,
    instancedMeshes: [],
    shadowCasterCount: 0,
    shadowPassTrianglesPerLight: 0,
  };
}

/** Worst case story props (the same on every tier), plus the zone's painted cards (Laptop and Ultra). */
function descriptor(zone: "4a" | "4b" | "4c" | "4d", triangles: number, drawCalls: number): ZoneGpuDescriptor {
  return fortFindsGpu(zone, tierOf(triangles, drawCalls));
}

const worst = (...builds: (() => readonly MergePart[])[]) => Math.max(...builds.map((build) => countTriangles(build)));
const MAGAZINE_IRON_TRIANGLES = worst(() => buildMagazineIron(true, true), () => buildMagazineIron(false, true));
const QUOIN_TRIANGLES = countTriangles(buildQuoinWood) + countTriangles(buildQuoinScales);
const RELIQUARY_TRIANGLES = worst(buildSealedReliquary, buildOpenedReliquary) + worst(buildSealedWax, buildBrokenWax);

/** The water plane: 2 triangles, one draw call. */
const WATER_TRIANGLES = 2;

/** 4A: the water only (the courtyard cart's duplicate quoins are gone). */
export const zone4aStoryPropsGpu = descriptor("4a", WATER_TRIANGLES, 1);
/** 4B: water, the iron draw (grate and ring pulls), oak wedges, brass scales. */
export const zone4bStoryPropsGpu = descriptor("4b", WATER_TRIANGLES + MAGAZINE_IRON_TRIANGLES + QUOIN_TRIANGLES, 4);
export const zone4cStoryPropsGpu = descriptor("4c", WATER_TRIANGLES, 1);
/** 4D: water, the reliquary's brass draw and its wax draw (sealed or opened, never both). */
export const zone4dStoryPropsGpu = descriptor("4d", WATER_TRIANGLES + RELIQUARY_TRIANGLES, 3);
