import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { CameraNodeTransform, HotspotAnchor3D, WalkBoundsDefinition, ZoneSceneParts } from "../types.js";
import { buildPointLightPoolEntries, eulerYawPitchToQuaternion } from "./kit.js";
import { CellhouseProps, cellhousePropsGpu } from "./alcatraz_level_props.js";
import { alcatrazFindAnchor } from "./AlcatrazFinds.js";

const ZONE_ID = "zone_7b_cellhouse_broadway" as const;

const CAMERA_NODES_7B: readonly CameraNodeTransform[] = [
  {
    nodeId: "node_7b_south_entry",
    position: [0, 1.7, -11.6],
    quaternion: eulerYawPitchToQuaternion(0, 0),
    panBounds: { yaw: [-1.15, 1.15], pitch: [-0.4, 0.55] },
    neighbors: {
      north: "node_7b_broadway_south_aisle",
      west: "node_7b_utility_cutoff_niche",
    },
  },
  {
    nodeId: "node_7b_utility_cutoff_niche",
    position: [-2.1, 1.7, -5.8],
    quaternion: eulerYawPitchToQuaternion(0.95, -0.04),
    panBounds: { yaw: [-1.1, 1.1], pitch: [-0.42, 0.48] },
    neighbors: {
      south: "node_7b_south_entry",
      east: "node_7b_broadway_south_aisle",
      north: "node_7b_citadel_floor_grate",
    },
  },
  {
    nodeId: "node_7b_broadway_south_aisle",
    position: [0, 1.7, -5.2],
    quaternion: eulerYawPitchToQuaternion(0, 0.02),
    panBounds: { yaw: [-1.25, 1.25], pitch: [-0.45, 0.55] },
    neighbors: {
      south: "node_7b_south_entry",
      west: "node_7b_utility_cutoff_niche",
      east: "node_7b_cell_14d_front",
      north: "node_7b_citadel_floor_grate",
    },
  },
  {
    nodeId: "node_7b_cell_14d_front",
    position: [1.8, 1.7, -2.5],
    quaternion: eulerYawPitchToQuaternion(-1.35, -0.03),
    panBounds: { yaw: [-1.1, 1.1], pitch: [-0.4, 0.45] },
    neighbors: {
      west: "node_7b_broadway_south_aisle",
      north: "node_7b_citadel_floor_grate",
    },
  },
  {
    nodeId: "node_7b_citadel_floor_grate",
    position: [0, 1.65, -1.8],
    quaternion: eulerYawPitchToQuaternion(0, -0.32),
    panBounds: { yaw: [-1.35, 1.35], pitch: [-0.65, 0.45] },
    neighbors: {
      south: "node_7b_broadway_south_aisle",
      east: "node_7b_cell_14d_front",
      west: "node_7b_utility_cutoff_niche",
      north: "node_7b_broadway_north_aisle",
    },
  },
  {
    nodeId: "node_7b_broadway_north_aisle",
    position: [0, 1.7, 5.4],
    quaternion: eulerYawPitchToQuaternion(0, 0.04),
    panBounds: { yaw: [-1.2, 1.2], pitch: [-0.42, 0.52] },
    neighbors: {
      south: "node_7b_citadel_floor_grate",
      north: "node_7b_times_square_clock",
    },
  },
  {
    nodeId: "node_7b_times_square_clock",
    position: [0, 1.7, 10.6],
    quaternion: eulerYawPitchToQuaternion(0, 0.12),
    panBounds: { yaw: [-1.15, 1.15], pitch: [-0.4, 0.55] },
    neighbors: {
      south: "node_7b_broadway_north_aisle",
    },
  },
];

const WALK_BOUNDS_7B: WalkBoundsDefinition = {
  spawn: [0, 0, -11.2],
  floors: [
    {
      min: [-3.0, -0.4, -13.0],
      max: [3.0, 3.0, 12.6],
    },
  ],
  obstacles: [
    {
      min: [-1.75, -0.4, -1.75],
      max: [1.75, 0.45, 1.75],
    },
    {
      min: [-3.4, -0.2, -6.3],
      max: [-2.7, 2.4, -5.3],
    },
  ],
};

/**
 * Re-anchored on the objects themselves (docs/specs/alcatraz-finds-manifest.md). Retired: the
 * hatch key on the grate (the curator drops it during the double-cross and the same choice hands
 * it over, act5_broadway_013, so it has no world object) and the second Puzzle 06 entry on the
 * relay box (Broadway is only reachable once the powerhouse is synchronised).
 */
const HOTSPOTS_7B: readonly HotspotAnchor3D[] = [
  {
    // Aimed at the east tier-2 gallery's top rail, read from the aisle in front of the east block.
    hotspotId: "hotspot_7b_three_tier_gallery",
    position: [-2.4, 1.6, -4.0],
    markerPosition: [-2.15, 3.93, -4.0],
    interactionRadiusMeters: 3.2,
    facing: { normal: [0.8, -0.6, 0], halfAngleDeg: 75 },
    target: { kind: "bark", barkId: "act5_bark_broadway_cellblock_tiers" },
  },
  {
    hotspotId: "hotspot_7b_citadel_iron_grating",
    position: [0, 0.15, 0],
    // Just south of the hatch lock, clear of the hatch's solid (level z -64.3).
    markerPosition: [-0.6, 0.24, -1.72],
    interactionRadiusMeters: 2.5,
    facing: { normal: [0, 0.8, -0.6], halfAngleDeg: 80 },
    target: { kind: "bark", barkId: "act5_bark_broadway_floor_hatch_locked" },
    condition: {
      forbiddenFlags: ["passage_7b_alcatraz_citadel_hatch_open"],
    },
  },
  {
    hotspotId: "hotspot_7b_broadway_painted_stencil",
    ...alcatrazFindAnchor("alcatraz_times_square_sign"),
    target: { kind: "exhibit", id: "alcatraz_times_square_sign" },
  },
  {
    // In front of Cell 14-D's bars (the founder waits behind them after the hatch opens).
    hotspotId: "hotspot_7b_cell_14d_bars",
    position: [3.10, 1.45, -2.5],
    markerPosition: [3.10, 1.45, -2.5],
    interactionRadiusMeters: 2.4,
    facing: { normal: [-1, 0, 0], halfAngleDeg: 70 },
    target: { kind: "bark", barkId: "act5_bark_broadway_mira_cell_14d" },
    condition: {
      requiredFlags: ["rescued_mira_from_casemate"],
    },
  },
  {
    // The curator at the iron grate forcing the 1859 lock (act5_broadway_004), on the hatch's east lip;
    // the founder's figure in Cell 14-D carries the same talk (character-presence.ts).
    hotspotId: "hotspot_7b_dialogue_broadway_double_cross",
    position: [-1.35, 1.4, -1.2],
    interactionRadiusMeters: 2.8,
    target: {
      kind: "dialogue",
      treeId: "tree_act5_broadway_double_cross",
    },
    condition: {
      requiredFlags: ["solved_puzzle_06_alcatraz_powerhouse"],
    },
  },
  {
    hotspotId: "hotspot_7b_transition_powerhouse",
    position: [0, 1.2, -12.8],
    interactionRadiusMeters: 2.5,
    facing: { normal: [0, 0, 1], halfAngleDeg: 75 },
    target: {
      kind: "transition",
      targetZoneId: "zone_7a_alcatraz_powerhouse",
    },
  },
  {
    hotspotId: "hotspot_7b_transition_brick_citadel_vault",
    position: [0, 0.2, -0.3],
    interactionRadiusMeters: 2.4,
    target: {
      kind: "transition",
      targetZoneId: "zone_7c_brick_citadel_vault",
    },
    condition: {
      requiredFlags: ["passage_7b_alcatraz_citadel_hatch_open"],
    },
  },
];

const GPU_7B: ZoneGpuDescriptor = {
  mobile: {
    pointLights: buildPointLightPoolEntries(ZONE_ID, 2, 5.5),
    nonInstancedTriangles: 22556,
    nonInstancedDrawCalls: 24,
    instancedMeshes: [
      {
        meshId: "three_tier_steel_cell_bars",
        instanceCount: 48,
        trianglesPerInstance: 32,
        drawCalls: 1,
      },
      {
        meshId: "concrete_catwalk_brackets",
        instanceCount: 24,
        trianglesPerInstance: 12,
        drawCalls: 1,
      },
      {
        meshId: "cellblock_sliding_doors",
        instanceCount: 18,
        trianglesPerInstance: 12,
        drawCalls: 1,
      },
      {
        meshId: "overhead_skylight_girders",
        instanceCount: 12,
        trianglesPerInstance: 12,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 0,
    shadowPassTrianglesPerLight: 0,
  },
  laptop: {
    pointLights: buildPointLightPoolEntries(ZONE_ID, 4, 5.5),
    nonInstancedTriangles: 35688,
    nonInstancedDrawCalls: 26,
    instancedMeshes: [
      {
        meshId: "three_tier_steel_cell_bars",
        instanceCount: 48,
        trianglesPerInstance: 48,
        drawCalls: 1,
      },
      {
        meshId: "concrete_catwalk_brackets",
        instanceCount: 24,
        trianglesPerInstance: 12,
        drawCalls: 1,
      },
      {
        meshId: "cellblock_sliding_doors",
        instanceCount: 18,
        trianglesPerInstance: 12,
        drawCalls: 1,
      },
      {
        meshId: "overhead_skylight_girders",
        instanceCount: 12,
        trianglesPerInstance: 12,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 1,
    shadowPassTrianglesPerLight: 4472,
  },
  ultra: {
    pointLights: buildPointLightPoolEntries(ZONE_ID, 6, 5.5),
    nonInstancedTriangles: 50108,
    nonInstancedDrawCalls: 29,
    instancedMeshes: [
      {
        meshId: "three_tier_steel_cell_bars",
        instanceCount: 48,
        trianglesPerInstance: 64,
        drawCalls: 1,
      },
      {
        meshId: "concrete_catwalk_brackets",
        instanceCount: 24,
        trianglesPerInstance: 12,
        drawCalls: 1,
      },
      {
        meshId: "cellblock_sliding_doors",
        instanceCount: 18,
        trianglesPerInstance: 12,
        drawCalls: 1,
      },
      {
        meshId: "overhead_skylight_girders",
        instanceCount: 12,
        trianglesPerInstance: 12,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 2,
    shadowPassTrianglesPerLight: 5240,
  },
};

export const zone7bCellhouseBroadwayModule: ZoneSceneParts<"zone_7b_cellhouse_broadway"> = {
  zoneId: ZONE_ID,
  cameraNodes: CAMERA_NODES_7B,
  walkBounds: WALK_BOUNDS_7B,
  hotspots: HOTSPOTS_7B,
  gpu: GPU_7B,
  // Phase 4 (level_7_alcatraz): story-reactive parts mounted by LevelScene under the zone origin.
  Props: CellhouseProps,
  propsGpu: cellhousePropsGpu,
};
