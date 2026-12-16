import { type JSX } from "react";
import { TAKE_RING_NODE } from "../../data/finds/cliff-house-1907.js";
import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { CameraNodeTransform, HotspotAnchor3D, WalkBoundsDefinition, ZoneSceneParts, ZoneSceneProps } from "../types.js";
import { Cliff1907FindCards, cliff1907CardsGpu, cliff1907FindAnchor } from "./Cliff1907Finds.js";
import { GoldenGateOracle1907Booth, ORACLE_1907_POSITION, PARLOR_SATCHEL, oracle1907BatchGpuStats } from "./kit_1907_gingerbread.js";
import { buildPointLightPool } from "./kit_2026_sutro.js";

export const POINT_LIGHT_POOL = buildPointLightPool("zone_5b1_1907_ocean_parlor", 6);

const ORACLE_STATS = {
  mobile: oracle1907BatchGpuStats("mobile"),
  laptop: oracle1907BatchGpuStats("laptop"),
  ultra: oracle1907BatchGpuStats("ultra"),
};
// The legacy scene mounts the same prop, replacing its original 708 triangles and 11 draws.
const LEGACY_ORACLE_TRIANGLES = 708;
const LEGACY_ORACLE_DRAWS = 11;
const CARDS = cliff1907CardsGpu("5b1");

export const zone_5b1_1907_ocean_parlor_gpu: ZoneGpuDescriptor = {
  mobile: {
    pointLights: POINT_LIGHT_POOL.slice(0, 2),
    nonInstancedTriangles: 1194 - LEGACY_ORACLE_TRIANGLES + ORACLE_STATS.mobile.triangles + CARDS.mobile.nonInstancedTriangles,
    nonInstancedDrawCalls: 26 - LEGACY_ORACLE_DRAWS + ORACLE_STATS.mobile.drawCalls + CARDS.mobile.nonInstancedDrawCalls,
    instancedMeshes: [
      {
        meshId: "gingerbread_fretwork_brackets_1907",
        instanceCount: 24,
        trianglesPerInstance: 320,
        drawCalls: 1,
      },
      {
        meshId: "gasolier_globes_1907",
        instanceCount: 18,
        trianglesPerInstance: 264,
        drawCalls: 1,
      },
      {
        meshId: "timber_scaffolding_clamps_1907",
        instanceCount: 18,
        trianglesPerInstance: 96,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 0,
    shadowPassTrianglesPerLight: 0,
  },
  laptop: {
    pointLights: POINT_LIGHT_POOL.slice(0, 4),
    nonInstancedTriangles: 1558 - LEGACY_ORACLE_TRIANGLES + ORACLE_STATS.laptop.triangles + CARDS.laptop.nonInstancedTriangles,
    nonInstancedDrawCalls: 30 - LEGACY_ORACLE_DRAWS + ORACLE_STATS.laptop.drawCalls + CARDS.laptop.nonInstancedDrawCalls,
    instancedMeshes: [
      {
        meshId: "gingerbread_fretwork_brackets_1907",
        instanceCount: 32,
        trianglesPerInstance: 896,
        drawCalls: 1,
      },
      {
        meshId: "gasolier_globes_1907",
        instanceCount: 24,
        trianglesPerInstance: 760,
        drawCalls: 1,
      },
      {
        meshId: "timber_scaffolding_clamps_1907",
        instanceCount: 24,
        trianglesPerInstance: 240,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 1,
    shadowPassTrianglesPerLight: 29000,
  },
  ultra: {
    pointLights: POINT_LIGHT_POOL.slice(0, 6),
    nonInstancedTriangles: 1922 - LEGACY_ORACLE_TRIANGLES + ORACLE_STATS.ultra.triangles + CARDS.ultra.nonInstancedTriangles,
    nonInstancedDrawCalls: 34 - LEGACY_ORACLE_DRAWS + ORACLE_STATS.ultra.drawCalls + CARDS.ultra.nonInstancedDrawCalls,
    instancedMeshes: [
      {
        meshId: "gingerbread_fretwork_brackets_1907",
        instanceCount: 48,
        trianglesPerInstance: 1920,
        drawCalls: 1,
      },
      {
        meshId: "gasolier_globes_1907",
        instanceCount: 36,
        trianglesPerInstance: 1512,
        drawCalls: 1,
      },
      {
        meshId: "timber_scaffolding_clamps_1907",
        instanceCount: 36,
        trianglesPerInstance: 504,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 2,
    shadowPassTrianglesPerLight: 92500,
  },
};

export const zone_5b1_1907_ocean_parlor_cameraNodes: readonly CameraNodeTransform[] = [
  {
    nodeId: "node_5b1_parlor_entry",
    position: [0.0, 1.65, 4.8],
    quaternion: [0, 0, 0, 1],
    panBounds: {
      yaw: [-0.95, 0.95],
      pitch: [-0.35, 0.35],
    },
    neighbors: {
      north: "node_5b1_grand_gasolier_center",
      west: "node_5b1_drafting_scaffolding",
      east: "node_5b1_arcade_promenade",
    },
  },
  {
    nodeId: "node_5b1_grand_gasolier_center",
    position: [0.0, 1.65, 0.2],
    quaternion: [0, 0, 0, 1],
    panBounds: {
      yaw: [-1.1, 1.1],
      pitch: [-0.38, 0.42],
    },
    neighbors: {
      south: "node_5b1_parlor_entry",
      north: "node_5b1_storm_bay_windows",
      west: "node_5b1_drafting_scaffolding",
      east: "node_5b1_arcade_promenade",
    },
  },
  {
    nodeId: "node_5b1_storm_bay_windows",
    position: [0.0, 1.65, -4.8],
    quaternion: [0, 0, 0, 1],
    panBounds: {
      yaw: [-1.0, 1.0],
      pitch: [-0.35, 0.35],
    },
    neighbors: {
      south: "node_5b1_grand_gasolier_center",
      west: "node_5b1_turret_spiral_stair",
      east: "node_5b1_oracle_alcove",
    },
  },
  {
    nodeId: "node_5b1_drafting_scaffolding",
    position: [-4.6, 1.65, -0.8],
    quaternion: [0, 0.70710678, 0, 0.70710678],
    panBounds: {
      yaw: [-0.88, 0.88],
      pitch: [-0.4, 0.35],
    },
    neighbors: {
      east: "node_5b1_grand_gasolier_center",
      south: "node_5b1_parlor_entry",
      north: "node_5b1_turret_spiral_stair",
    },
  },
  {
    nodeId: "node_5b1_turret_spiral_stair",
    position: [-6.2, 1.65, -4.6],
    quaternion: [0, 0.3007058, 0, 0.95371695],
    panBounds: {
      yaw: [-0.82, 0.82],
      pitch: [-0.35, 0.42],
    },
    neighbors: {
      south: "node_5b1_drafting_scaffolding",
      east: "node_5b1_storm_bay_windows",
    },
  },
  {
    nodeId: "node_5b1_arcade_promenade",
    position: [4.4, 1.65, 0.8],
    quaternion: [0, -0.70710678, 0, 0.70710678],
    panBounds: {
      yaw: [-0.92, 0.92],
      pitch: [-0.38, 0.35],
    },
    neighbors: {
      west: "node_5b1_grand_gasolier_center",
      south: "node_5b1_parlor_entry",
      north: "node_5b1_oracle_alcove",
    },
  },
  {
    nodeId: "node_5b1_oracle_alcove",
    // Round 5: 0.3 m toward the room, out of the alcove post (it overlapped obstacle:125).
    position: [4.85, 1.65, -2.75],
    quaternion: [0, -0.3007058, 0, 0.95371695],
    panBounds: {
      yaw: [-0.9, 0.9],
      pitch: [-0.4, 0.35],
    },
    neighbors: {
      south: "node_5b1_arcade_promenade",
      west: "node_5b1_storm_bay_windows",
    },
  },
];

export const zone_5b1_1907_ocean_parlor_walkBounds: WalkBoundsDefinition = {
  spawn: [0.0, 0.0, 5.2],
  floors: [
    {
      min: [-8.4, -0.2, -6.8],
      max: [8.4, 0.4, 6.6],
    },
  ],
  obstacles: [
    // 1907 electrical renovation scaffolding & drafting trestle table
    {
      min: [-7.4, 0.0, -2.8],
      max: [-3.2, 3.6, 1.2],
    },
    // Brass NCR register & reception counter
    {
      min: [-2.2, 0.0, 2.2],
      max: [1.4, 1.3, 3.4],
    },
    // Golden Gate Oracle 1907 cabinet in eastern arcade alcove
    {
      min: [5.2, 0.0, -4.6],
      max: [6.8, 2.5, -3.2],
    },
    // Packed drayage shipping crates along east arcade wall
    {
      min: [5.6, 0.0, 1.2],
      max: [7.8, 1.8, 4.4],
    },
  ],
};

const SOUTH = [0, 0, 1] as const;
const facing = (normal: readonly [number, number, number]) => ({ normal, halfAngleDeg: 75 });
const SATCHEL_FRONT = [PARLOR_SATCHEL.base[0], PARLOR_SATCHEL.base[1] + 0.09, PARLOR_SATCHEL.base[2] + PARLOR_SATCHEL.size[2] / 2 + 0.008] as const;

/**
 * Round 5 (Cliff House 1907 find standard): every hotspot sits on its object, faces the side the
 * player stands on and shares its object's story gate (`Cliff1907Finds.tsx`, `src/data/finds/cliff-house-1907.ts`).
 * Retired: the cam-ratio clue spot in front of the booth (the code is reread from the notebook), the
 * 2026 Puzzle 18 escapement (not a 1907 puzzle) and the dead return portal (the Oracle hand-off is the
 * only way home, P0-1).
 */
export const zone_5b1_1907_ocean_parlor_hotspots: readonly HotspotAnchor3D[] = [
  {
    hotspotId: "hotspot_5b1_commutator_brush_set_item",
    ...cliff1907FindAnchor("item_1907_commutator_brush_set"),
    target: {
      kind: "item",
      itemId: "item_1907_commutator_brush_set",
    },
  },
  {
    // Ada's leather satchel on the reception counter: her plan for the night.
    hotspotId: "hotspot_5b1_parlor_arrival_dialogue",
    position: SATCHEL_FRONT,
    markerPosition: SATCHEL_FRONT,
    interactionRadiusMeters: 2.3,
    facing: facing(SOUTH),
    target: {
      kind: "dialogue",
      treeId: "act3_1907_parlor_arrival_and_plan",
    },
  },
  {
    // The opened apron and its five cams; the hand-off is played once the ring is in hand.
    hotspotId: "hotspot_5b1_oracle_ring_hide_dialogue",
    ...cliff1907FindAnchor("clue_1907_oracle_cam_tooth_ratios"),
    requiredNodeIds: [TAKE_RING_NODE],
    target: {
      kind: "dialogue",
      treeId: "act3_1907_oracle_ring_hide_and_exit",
    },
  },
  {
    // The oak storm-bar across the centre shutters (act3_1907_parlor_003).
    hotspotId: "hotspot_1907_west_veranda_shutters",
    position: [0.0, 1.2, -6.84],
    markerPosition: [0.0, 1.2, -6.84],
    interactionRadiusMeters: 2.1,
    facing: facing(SOUTH),
    target: {
      kind: "bark",
      barkId: "bark_act3_1907_parlor_storm_shutters",
    },
  },
  {
    // The gasolier's brass column, gas mantles and incandescent loops on one fixture.
    hotspotId: "hotspot_1907_hybrid_gasolier",
    position: [0.0, 3.2, -0.15],
    markerPosition: [0.0, 3.2, -0.15],
    interactionRadiusMeters: 2.4,
    target: {
      kind: "bark",
      barkId: "bark_act3_1907_parlor_gas_and_arc_clash",
    },
  },
  {
    hotspotId: "hotspot_1907_drafting_trestle",
    ...cliff1907FindAnchor("cliff1907_blueprints"),
    target: { kind: "exhibit", id: "cliff1907_blueprints" },
  },
  {
    // The register's amount window and NO SALE flag over the open till drawer.
    hotspotId: "hotspot_1907_brass_ncr_register",
    position: [0.05, 1.45, 2.8],
    markerPosition: [0.05, 1.45, 2.8],
    interactionRadiusMeters: 1.9,
    facing: facing(SOUTH),
    target: {
      kind: "bark",
      barkId: "bark_act3_1907_parlor_cash_register",
    },
  },
  {
    hotspotId: "hotspot_1907_dray_wagon_tags",
    ...cliff1907FindAnchor("cliff1907_dray_tag"),
    target: { kind: "exhibit", id: "cliff1907_dray_tag" },
  },
  {
    // The booth's front glass, until Puzzle 11 opens the apron below it.
    hotspotId: "hotspot_1907_golden_gate_oracle",
    position: [ORACLE_1907_POSITION[0], 1.63, ORACLE_1907_POSITION[2] + 0.41],
    markerPosition: [ORACLE_1907_POSITION[0], 1.63, ORACLE_1907_POSITION[2] + 0.41],
    interactionRadiusMeters: 2.0,
    facing: facing(SOUTH),
    target: {
      kind: "bark",
      barkId: "bark_act3_1907_arcade_oracle_cabinet_unsealed",
    },
    condition: {
      forbiddenFlags: ["solved_puzzle_11_1907_camera_obscura"],
    },
  },
  {
    hotspotId: "hotspot_5b1_to_camera_obscura_stair",
    position: [-6.8, 1.1, -5.8],
    interactionRadiusMeters: 2.3,
    target: {
      kind: "transition",
      targetZoneId: "zone_5b2_1907_camera_obscura",
    },
  },
  {
    hotspotId: "hotspot_5b1_to_edison_dynamo_stair",
    position: [6.8, 1.0, -5.8],
    interactionRadiusMeters: 2.3,
    target: {
      kind: "transition",
      targetZoneId: "zone_5b3_1907_edison_dynamo",
    },
  },
  {
    hotspotId: "hotspot_5b1_exhibit_barbary_note",
    ...cliff1907FindAnchor("cliff1907_barbary_note"),
    target: { kind: "exhibit", id: "cliff1907_barbary_note" },
  },
  {
    hotspotId: "hotspot_5b1_exhibit_oracle_schematic",
    ...cliff1907FindAnchor("cliff1907_oracle_apron"),
    target: { kind: "exhibit", id: "cliff1907_oracle_apron" },
  },
];

/**
 * Story-reactive parlor props (zone-local metres): the 1907 "Golden Gate Oracle" booth in the glb
 * oracle alcove (its apron opens after Puzzle 11), Ada's satchel and the case-knife over the Barbary
 * note (folded into the booth's batches) and the room's painted cards. Mounted by the legacy `Scene`
 * above and, in the 1907 Cliff House level, by `LevelScene` (canopy, rug and the cabinet's collision
 * are in the glb).
 */
export function Zone5b1OceanParlorProps(props: ZoneSceneProps): JSX.Element {
  return (
    <group name="zone_5b1_1907_ocean_parlor_props">
      <GoldenGateOracle1907Booth graphicsTier={props.graphicsTier} />
      <Cliff1907FindCards zone="5b1" graphicsTier={props.graphicsTier} />
    </group>
  );
}

/** Oracle batches (worst case: apron open, tray out) counted from the exact merged tier geometry, plus the cards. */
const OCEAN_PARLOR_PROPS_TIER = (tier: "mobile" | "laptop" | "ultra") => {
  const stats = ORACLE_STATS[tier];
  return {
    pointLights: [],
    nonInstancedTriangles: stats.triangles + CARDS[tier].nonInstancedTriangles,
    nonInstancedDrawCalls: stats.drawCalls + CARDS[tier].nonInstancedDrawCalls,
    instancedMeshes: [],
    shadowCasterCount: 0,
    shadowPassTrianglesPerLight: 0,
  };
};

export const zone5b1OceanParlorPropsGpu: ZoneGpuDescriptor = {
  mobile: OCEAN_PARLOR_PROPS_TIER("mobile"),
  laptop: OCEAN_PARLOR_PROPS_TIER("laptop"),
  ultra: OCEAN_PARLOR_PROPS_TIER("ultra"),
};

export const zone_5b1_1907_ocean_parlor: ZoneSceneParts<"zone_5b1_1907_ocean_parlor"> = {
  zoneId: "zone_5b1_1907_ocean_parlor",
  cameraNodes: zone_5b1_1907_ocean_parlor_cameraNodes,
  walkBounds: zone_5b1_1907_ocean_parlor_walkBounds,
  hotspots: zone_5b1_1907_ocean_parlor_hotspots,
  gpu: zone_5b1_1907_ocean_parlor_gpu,
  Props: Zone5b1OceanParlorProps,
  propsGpu: zone5b1OceanParlorPropsGpu,
};
