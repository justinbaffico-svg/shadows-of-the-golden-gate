import { findAnchor, FindCards, findCardsGpu } from "./FindCards.js";
import { Pbr } from "../shared/materials.js";
import { useGameStore } from "../../state/index.js";
import { CellarDumbwaiterProps, DUMBWAITER_PROPS_DRAW_CALLS, DUMBWAITER_PROPS_TRIANGLES } from "./CellarDumbwaiterProps.js";
import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { CameraNodeTransform, HotspotAnchor3D, WalkBoundsDefinition, ZoneSceneParts, ZoneSceneProps } from "../types.js";
import { buildVictorianPointLightPool, eulerToQuaternion } from "./kit.js";

const ZONE_ID = "zone_1d_cellar_workshop" as const;

const CELLAR_INSTANCED_MESHES = [
  {
    meshId: "Seismic brick pier courses",
    instanceCount: 60,
    trianglesPerInstance: 12,
    drawCalls: 1,
  },
  {
    meshId: "Porcelain knob-and-tube insulators",
    instanceCount: 28,
    trianglesPerInstance: 32,
    drawCalls: 1,
  },
] as const;

const CELLAR_LIGHT_POOL = buildVictorianPointLightPool(ZONE_ID, 6);
/** The legacy Scene's closed hoist box (one 12-triangle box) became the props rig. */
const LEGACY_RIG_TRIANGLES = DUMBWAITER_PROPS_TRIANGLES - 12;
const LEGACY_RIG_DRAW_CALLS = DUMBWAITER_PROPS_DRAW_CALLS - 1;

export const zone1dCellarWorkshopGpu: ZoneGpuDescriptor = {
  mobile: {
    pointLights: CELLAR_LIGHT_POOL.slice(0, 2),
    nonInstancedTriangles: 3_572 + LEGACY_RIG_TRIANGLES,
    nonInstancedDrawCalls: 18 + LEGACY_RIG_DRAW_CALLS,
    instancedMeshes: [...CELLAR_INSTANCED_MESHES],
    shadowCasterCount: 0,
    shadowPassTrianglesPerLight: 0,
  },
  laptop: {
    pointLights: CELLAR_LIGHT_POOL.slice(0, 4),
    nonInstancedTriangles: 7_276 + LEGACY_RIG_TRIANGLES,
    nonInstancedDrawCalls: 25 + LEGACY_RIG_DRAW_CALLS,
    instancedMeshes: [...CELLAR_INSTANCED_MESHES],
    shadowCasterCount: 1,
    shadowPassTrianglesPerLight: 9660,
  },
  ultra: {
    pointLights: CELLAR_LIGHT_POOL.slice(0, 6),
    nonInstancedTriangles: 11_228 + LEGACY_RIG_TRIANGLES,
    nonInstancedDrawCalls: 31 + LEGACY_RIG_DRAW_CALLS,
    instancedMeshes: [...CELLAR_INSTANCED_MESHES],
    shadowCasterCount: 2,
    shadowPassTrianglesPerLight: 18604,
  },
};

export const zone1dCellarWorkshopCameraNodes: readonly CameraNodeTransform[] = [
  {
    nodeId: "cellar_stair_foot",
    position: [0.0, 1.62, 3.2],
    quaternion: eulerToQuaternion(0.0, 0.0, 0),
    panBounds: { yaw: [-0.95, 0.95], pitch: [-0.4, 0.35] },
    neighbors: {
      north: "cellar_center_aisle",
      west: "cellar_stained_glass_table",
      east: "cellar_tradesman_door",
    },
  },
  {
    nodeId: "cellar_center_aisle",
    position: [0.0, 1.62, 0.4],
    quaternion: eulerToQuaternion(-0.05, 0.0, 0),
    panBounds: { yaw: [-1.45, 1.45], pitch: [-0.45, 0.4] },
    neighbors: {
      north: "cellar_dumbwaiter_hoist",
      south: "cellar_stair_foot",
      west: "cellar_stained_glass_table",
      east: "cellar_fuse_box_wall",
    },
  },
  {
    nodeId: "cellar_stained_glass_table",
    position: [-0.55, 1.55, -0.5],
    quaternion: eulerToQuaternion(-0.22, 1.25, 0),
    panBounds: { yaw: [-0.9, 0.9], pitch: [-0.5, 0.3] },
    neighbors: {
      east: "cellar_center_aisle",
      north: "cellar_dumbwaiter_hoist",
      south: "cellar_stair_foot",
    },
  },
  {
    nodeId: "cellar_fuse_box_wall",
    // Clear of the glb bare-bulb pendant at (1.94, 1.60, -1.59): from there its cord blew out the view.
    position: [1.65, 1.55, -1.05],
    quaternion: eulerToQuaternion(-0.08, -1.35, 0),
    panBounds: { yaw: [-0.85, 0.85], pitch: [-0.45, 0.35] },
    neighbors: {
      west: "cellar_center_aisle",
      south: "cellar_tradesman_door",
      north: "cellar_dumbwaiter_hoist",
    },
  },
  {
    nodeId: "cellar_dumbwaiter_hoist",
    position: [-1.8, 1.6, -2.1],
    quaternion: eulerToQuaternion(-0.06, 0.55, 0),
    panBounds: { yaw: [-0.9, 0.9], pitch: [-0.45, 0.35] },
    neighbors: {
      south: "cellar_stained_glass_table",
      east: "cellar_fuse_box_wall",
    },
  },
  {
    nodeId: "cellar_tradesman_door",
    position: [2.3, 1.6, 2.3],
    quaternion: eulerToQuaternion(-0.06, -1.1, 0),
    panBounds: { yaw: [-0.85, 0.85], pitch: [-0.4, 0.35] },
    neighbors: {
      west: "cellar_stair_foot",
      north: "cellar_fuse_box_wall",
    },
  },
];

export const zone1dCellarWorkshopWalkBounds: WalkBoundsDefinition = {
  spawn: [0.0, 0.0, 3.2],
  floors: [
    {
      min: [-4.2, 0.0, -3.8],
      max: [4.2, 0.2, 3.8],
    },
  ],
  obstacles: [
    // Stained-Glass Transom Sorting Workbench
    {
      min: [-2.8, 0.0, -1.6],
      max: [-0.8, 1.05, 0.6],
    },
    // Porcelain Knob-and-Tube Fuse Box Plinth
    {
      min: [2.4, 0.0, -2.5],
      max: [3.9, 1.9, -0.8],
    },
    // Dumbwaiter Pulley Hoist Housing
    {
      min: [-3.9, 0.0, -3.6],
      max: [-2.4, 2.6, -2.2],
    },
    // South-East Seismic Brick Support Pier
    {
      min: [1.4, 0.0, 1.1],
      max: [2.6, 2.8, 2.2],
    },
  ],
};

export const zone1dCellarWorkshopHotspots: readonly HotspotAnchor3D[] = [
  // Clue
  {
    hotspotId: "hotspot_1d_clue_knob_and_tube_wattage_tags",
    ...findAnchor("clue_knob_and_tube_wattage_tags"),
    target: { kind: "clue", clueId: "clue_knob_and_tube_wattage_tags" },
  },

  // Items
  {
    hotspotId: "hotspot_1d_item_glass_fuses_set",
    // The two loose Edison plugs in the porcelain spare-parts tray (glb SpareGlassFuses).
    ...findAnchor("item_glass_fuses_set"),
    target: { kind: "item", itemId: "item_glass_fuses_set" },
    condition: { requiredFlags: ["solved_puzzle_15_stained_glass"] },
  },
  {
    // In the padlocked spare-parts locker beside the dumbwaiter (CellarDumbwaiterProps).
    hotspotId: "hotspot_1d_item_iron_sash_weights",
    ...findAnchor("item_iron_sash_weights"),
    target: { kind: "item", itemId: "item_iron_sash_weights" },
    // The locker stands open (and the weights show) once the fanlight chore is done.
    condition: { requiredFlags: ["solved_puzzle_15_stained_glass"] },
  },

  // Diegetic Puzzles
  {
    hotspotId: "hotspot_1d_puzzle_15_stained_glass_transom",
    position: [-1.8, 0.98, -0.5],
    interactionRadiusMeters: 1.8,
    target: { kind: "puzzle", puzzleId: "puzzle_15_stained_glass_transom" },
  },
  {
    hotspotId: "hotspot_1d_puzzle_01_victorian_fuse_box",
    position: [3.2, 1.45, -1.6],
    interactionRadiusMeters: 1.8,
    target: { kind: "puzzle", puzzleId: "puzzle_01_victorian_fuse_box" },
    condition: { requiredItems: ["item_glass_fuses_set"] },
  },
  {
    // The cellar half of puzzle 16: same story gate as the parlor gas-sconce entry. Sits on the
    // open car in the hatch; the pulley-housing bark sits up on the wheel.
    hotspotId: "hotspot_1d_puzzle_16_dumbwaiter_car",
    position: [-3.15, 0.95, -2.4],
    interactionRadiusMeters: 1.8,
    target: { kind: "puzzle", puzzleId: "puzzle_16_gas_sconce_dumbwaiter_passage" },
    condition: { requiredFlags: ["solved_puzzle_01_fuse_box"] },
  },

  // Inspection Barks
  {
    hotspotId: "hotspot_1d_stained_glass_bench",
    position: [-2.36, 0.98, 0.06],
    interactionRadiusMeters: 1.8,
    target: { kind: "bark", barkId: "bark_1d_stained_glass_table_unsorted" },
    condition: { forbiddenFlags: ["solved_puzzle_15_stained_glass"] },
  },
  {
    hotspotId: "hotspot_1d_porcelain_fuse_box",
    position: [3.47, 1.78, -1.24],
    markerPosition: [3.47, 1.78, -1.24],
    facing: { normal: [-1, 0, 0], halfAngleDeg: 60 },
    interactionRadiusMeters: 1.37,
    target: { kind: "bark", barkId: "bark_1d_knob_and_tube_panel_dead" },
    condition: { forbiddenFlags: ["solved_puzzle_01_fuse_box"] },
  },
  {
    hotspotId: "hotspot_1d_porcelain_fuse_box_solved",
    position: [3.47, 1.78, -1.24],
    markerPosition: [3.47, 1.78, -1.24],
    facing: { normal: [-1, 0, 0], halfAngleDeg: 60 },
    interactionRadiusMeters: 1.37,
    target: { kind: "bark", barkId: "bark_1d_knob_and_tube_panel_solved" },
    condition: { requiredFlags: ["solved_puzzle_01_fuse_box"] },
  },
  {
    hotspotId: "hotspot_1d_dumbwaiter_hoist",
    position: [-3.15, 2.05, -2.75],
    interactionRadiusMeters: 1.8,
    target: { kind: "bark", barkId: "bark_1d_dumbwaiter_pulley_housing" },
  },
  {
    hotspotId: "hotspot_1d_tradesman_door_sensor",
    // The loose brass reed bracket of the glb magnetic contact above the tradesman door.
    position: [4.46, 2.02, 2.22],
    markerPosition: [4.46, 2.02, 2.22],
    facing: { normal: [-1, 0, 0], halfAngleDeg: 60 },
    interactionRadiusMeters: 1.4,
    target: { kind: "bark", barkId: "bark_1d_tampered_reed_sensor" },
    condition: { requiredFlags: ["cellar_access_granted_by_julian"] },
  },

  // Walkable Zone Transitions
  {
    hotspotId: "hotspot_1d_to_1a_parlor",
    position: [0.0, 1.35, 3.65],
    interactionRadiusMeters: 1.9,
    target: { kind: "transition", targetZoneId: "zone_1a_parlor" },
  },
  {
    hotspotId: "hotspot_1d_to_1e_hidden_staircase",
    position: [-3.1, 1.35, -3.55],
    interactionRadiusMeters: 1.8,
    target: { kind: "transition", targetZoneId: "zone_1e_hidden_staircase" },
    condition: { requiredFlags: ["passage_1e_victorian_staircase_open"] },
  },
];

export const SORTING_BENCH_POSITION = [-1.8, 0.46, -0.5] as const;

/**
 * Story-reactive cellar props (zone-local metres): the backlit light-table top (puzzle 15), the
 * knife-switch fuse panel (puzzle 01), and the dumbwaiter rig with its sash-weight locker
 * (puzzle 16). Shared by the legacy `Scene` and the Hawthorne House level, where they sit on the
 * glb sorting bench (top 0.92 m) and fuse backboard.
 */
export function Zone1dCellarWorkshopProps({ graphicsTier }: ZoneSceneProps) {
  const lockerOpen = useGameStore((state) => state.progress.flags.includes("solved_puzzle_15_stained_glass"));
  const weightsTaken = useGameStore((state) => state.progress.acquiredItemIds.includes("item_iron_sash_weights"));
  const passageOpen = useGameStore((state) => state.progress.flags.includes("passage_1e_victorian_staircase_open"));
  return (
    <group name="zone_1d_cellar_workshop_props">
      <FindCards zone="1d" graphicsTier={graphicsTier} />
      <CellarDumbwaiterProps lockerOpen={lockerOpen} weightsTaken={weightsTaken} passageOpen={passageOpen} />
      <group name="cellar-light-table" position={SORTING_BENCH_POSITION}>
        <mesh position={[0, 0.48, 0]} receiveShadow>
          <boxGeometry args={[1.35, 0.05, 1.55]} />
          <meshStandardMaterial
            color="#ba813d"
            emissive="#b97a37"
            emissiveIntensity={0.4}
            roughness={0.22}
          />
        </mesh>
      </group>
      {/* Puzzle 01's low-detail stand-in is the glb porcelain fuse board
          (PZLSTAND_puzzle_01_victorian_fuse_box), hidden by name while the 3D fuse box is mounted. */}
    </group>
  );
}

const CELLAR_PROPS_TIER = {
  pointLights: [],
  // Light table (1 box), plus the merged dumbwaiter rig and locker.
  nonInstancedTriangles: 12 + DUMBWAITER_PROPS_TRIANGLES,
  nonInstancedDrawCalls: 1 + DUMBWAITER_PROPS_DRAW_CALLS,
  instancedMeshes: [],
  shadowCasterCount: 0,
  shadowPassTrianglesPerLight: 0,
} as const;

export const zone1dCellarWorkshopPropsGpu: ZoneGpuDescriptor = findCardsGpu("1d", CELLAR_PROPS_TIER);

export const zone1dCellarWorkshopScene: ZoneSceneParts<"zone_1d_cellar_workshop"> = {
  zoneId: ZONE_ID,
  cameraNodes: zone1dCellarWorkshopCameraNodes,
  walkBounds: zone1dCellarWorkshopWalkBounds,
  hotspots: zone1dCellarWorkshopHotspots,
  gpu: zone1dCellarWorkshopGpu,
  Props: Zone1dCellarWorkshopProps,
  propsGpu: zone1dCellarWorkshopPropsGpu,
};
