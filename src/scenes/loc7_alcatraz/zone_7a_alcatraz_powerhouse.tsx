import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { CameraNodeTransform, HotspotAnchor3D, WalkBoundsDefinition, ZoneSceneParts } from "../types.js";
import { buildPointLightPoolEntries, eulerYawPitchToQuaternion } from "./kit.js";
import { PowerhouseProps, powerhousePropsGpu } from "./alcatraz_level_props.js";
import { ARRIVAL_7A, alcatrazFindAnchor } from "./AlcatrazFinds.js";

const ZONE_ID = "zone_7a_alcatraz_powerhouse" as const;

const CAMERA_NODES_7A: readonly CameraNodeTransform[] = [
  {
    nodeId: "node_7a_dock_landing",
    position: [0, 1.7, -8.2],
    quaternion: eulerYawPitchToQuaternion(0, -0.04),
    panBounds: { yaw: [-1.2, 1.2], pitch: [-0.45, 0.5] },
    neighbors: {
      north: "node_7a_powerhouse_threshold",
      west: "node_7a_radar_helm",
      east: "node_7a_cliff_guard_walk",
    },
  },
  {
    nodeId: "node_7a_radar_helm",
    position: [-4.5, 1.75, -10.4],
    quaternion: eulerYawPitchToQuaternion(-0.35, -0.05),
    panBounds: { yaw: [-1.35, 1.35], pitch: [-0.4, 0.55] },
    neighbors: {
      east: "node_7a_dock_landing",
      north: "node_7a_culprit_ribs",
    },
  },
  {
    nodeId: "node_7a_culprit_ribs",
    position: [-7.2, 1.65, -7.8],
    quaternion: eulerYawPitchToQuaternion(0.45, -0.08),
    panBounds: { yaw: [-1.1, 1.1], pitch: [-0.45, 0.45] },
    neighbors: {
      south: "node_7a_radar_helm",
      east: "node_7a_powerhouse_threshold",
    },
  },
  {
    nodeId: "node_7a_powerhouse_threshold",
    position: [0, 1.7, -1.6],
    quaternion: eulerYawPitchToQuaternion(0, 0),
    panBounds: { yaw: [-1.25, 1.25], pitch: [-0.4, 0.48] },
    neighbors: {
      south: "node_7a_dock_landing",
      west: "node_7a_culprit_ribs",
      north: "node_7a_switchgear_hall",
      east: "node_7a_cliff_guard_walk",
    },
  },
  {
    nodeId: "node_7a_switchgear_hall",
    position: [0, 1.7, 3.4],
    quaternion: eulerYawPitchToQuaternion(0, 0.03),
    panBounds: { yaw: [-1.15, 1.15], pitch: [-0.42, 0.48] },
    neighbors: {
      south: "node_7a_powerhouse_threshold",
      west: "node_7a_steam_manifold",
      east: "node_7a_cliff_guard_walk",
    },
  },
  {
    nodeId: "node_7a_steam_manifold",
    position: [-4.8, 1.7, 3.0],
    quaternion: eulerYawPitchToQuaternion(1.1, -0.02),
    panBounds: { yaw: [-1.05, 1.05], pitch: [-0.4, 0.45] },
    neighbors: {
      east: "node_7a_switchgear_hall",
      south: "node_7a_culprit_ribs",
    },
  },
  {
    nodeId: "node_7a_cliff_guard_walk",
    position: [6.8, 2.0, 4.4],
    quaternion: eulerYawPitchToQuaternion(-0.85, 0.04),
    panBounds: { yaw: [-1.1, 1.1], pitch: [-0.4, 0.45] },
    neighbors: {
      west: "node_7a_switchgear_hall",
      south: "node_7a_powerhouse_threshold",
      east: "node_7a_road_foot",
    },
  },
  // The island road up to the cellhouse forecourt, one node per landing (the foot of each flight),
  // so Classic can walk to the cellhouse door and back (level FLIGHTS f1-f4). Each looks up the
  // road toward the next landing.
  {
    nodeId: "node_7a_road_foot",
    position: [19.5, 2.06, 8.0],
    quaternion: eulerYawPitchToQuaternion(-2.203, 0.06),
    panBounds: { yaw: [-1.3, 1.3], pitch: [-0.4, 0.5] },
    neighbors: {
      west: "node_7a_cliff_guard_walk",
      north: "node_7a_road_l1",
    },
  },
  {
    nodeId: "node_7a_road_l1",
    position: [32.5, 4.22, 17.5],
    quaternion: eulerYawPitchToQuaternion(2.047, 0.06),
    panBounds: { yaw: [-1.3, 1.3], pitch: [-0.4, 0.5] },
    neighbors: {
      south: "node_7a_road_foot",
      north: "node_7a_road_l2",
    },
  },
  {
    nodeId: "node_7a_road_l2",
    position: [14.5, 6.38, 26.8],
    quaternion: eulerYawPitchToQuaternion(-1.922, 0.06),
    panBounds: { yaw: [-1.3, 1.3], pitch: [-0.4, 0.5] },
    neighbors: {
      south: "node_7a_road_l1",
      north: "node_7a_road_l3",
    },
  },
  {
    nodeId: "node_7a_road_l3",
    position: [38.5, 8.54, 35.6],
    quaternion: eulerYawPitchToQuaternion(2.643, 0.06),
    panBounds: { yaw: [-1.3, 1.3], pitch: [-0.4, 0.5] },
    neighbors: {
      south: "node_7a_road_l2",
      north: "node_7a_cellhouse_forecourt",
    },
  },
  {
    nodeId: "node_7a_cellhouse_forecourt",
    position: [32, 10.7, 47.5],
    quaternion: eulerYawPitchToQuaternion(Math.PI, 0),
    panBounds: { yaw: [-1.25, 1.25], pitch: [-0.4, 0.5] },
    neighbors: {
      south: "node_7a_road_l3",
    },
  },
];

const WALK_BOUNDS_7A: WalkBoundsDefinition = {
  spawn: [0, 0, -6.5],
  floors: [
    {
      min: [-9.5, -0.5, -12.5],
      max: [9.5, 3.0, 8.6],
    },
  ],
  obstacles: [
    {
      min: [-3.5, -0.2, 5.1],
      max: [3.5, 3.9, 6.6],
    },
    {
      min: [-8.8, -0.2, 1.8],
      max: [-4.0, 3.5, 4.6],
    },
    {
      min: [-9.0, -0.5, -11.8],
      max: [-6.2, 1.8, -7.4],
    },
  ],
};

/**
 * Re-anchored on the objects themselves (docs/specs/alcatraz-finds-manifest.md): every marker sits
 * at least 15 mm outside every collider and answers only from the object's front. Retired: the
 * replay-only Puzzle 24 helm (the crossing is played at Pier 43), the radar-shoal fail gag (it
 * plays on a failed crossing) and the floating phone narrator (the phone UI places that call).
 */
const HOTSPOTS_7A: readonly HotspotAnchor3D[] = [
  {
    hotspotId: "hotspot_7a_lighthouse_sweep",
    position: [-10.2, 5.2, -12.0],
    interactionRadiusMeters: 4.0,
    target: { kind: "bark", barkId: "act5_bark_dock_beacon_fog" },
    // Toward the lighthouse (level (-52, 32.5, -46)) from the dock's east edge.
    facing: { normal: [0.74, 0, 0.67], halfAngleDeg: 80 },
    condition: ARRIVAL_7A.condition,
  },
  {
    hotspotId: "hotspot_7a_culprit_speedboats",
    ...alcatrazFindAnchor("alcatraz_culprit_ribs"),
    target: { kind: "exhibit", id: "alcatraz_culprit_ribs" },
  },
  {
    // On the empty copper clips in front of the porcelain base (PowerhouseFuseClips).
    hotspotId: "hotspot_7a_400a_fuse_block",
    position: [-2.2, 1.35, 5.10],
    markerPosition: [-2.2, 1.35, 5.10],
    interactionRadiusMeters: 2.0,
    facing: { normal: [0, 0, -1], halfAngleDeg: 70 },
    target: { kind: "bark", barkId: "act5_bark_powerhouse_empty_fuse_clip" },
    condition: {
      forbiddenFlags: ["solved_puzzle_06_alcatraz_powerhouse"],
    },
  },
  {
    hotspotId: "hotspot_7a_westinghouse_synchroscope",
    ...alcatrazFindAnchor("alcatraz_synchroscope"),
    target: { kind: "exhibit", id: "alcatraz_synchroscope" },
  },
  {
    hotspotId: "hotspot_7a_citadel_conduit_plaque",
    ...alcatrazFindAnchor("alcatraz_feeder_conduit_plaque"),
    target: { kind: "exhibit", id: "alcatraz_feeder_conduit_plaque" },
  },
  {
    // The fuse the culprits dropped on the dock timbers (act5_recover_dropped_powerhouse_fuse).
    hotspotId: "hotspot_7a_item_synchroscope_fuse",
    ...alcatrazFindAnchor("item_powerhouse_synchroscope_fuse"),
    target: { kind: "item", itemId: "item_powerhouse_synchroscope_fuse" },
  },
  {
    // The centre panel of the switchboard (the manifold board mounts on its face).
    hotspotId: "hotspot_7a_puzzle_06_powerhouse_manifold",
    position: [0, 1.45, 5.10],
    markerPosition: [0, 1.45, 5.10],
    interactionRadiusMeters: 2.4,
    facing: { normal: [0, 0, -1], halfAngleDeg: 70 },
    target: {
      kind: "puzzle",
      puzzleId: "puzzle_06_alcatraz_powerhouse_manifold",
    },
    condition: {
      requiredFlags: ["arrived_alcatraz_midnight"],
      requiredItems: ["item_powerhouse_synchroscope_fuse"],
    },
  },
  {
    hotspotId: "hotspot_7a_dialogue_radar_and_powerhouse",
    position: [-1.2, 1.3, -8.4],
    interactionRadiusMeters: 2.6,
    target: {
      kind: "dialogue",
      treeId: "tree_act5_alcatraz_radar_and_powerhouse",
    },
    condition: {
      requiredFlags: ["solved_puzzle_24_midnight_radar"],
    },
  },
  {
    hotspotId: "hotspot_7a_transition_cellhouse_broadway",
    position: [8.2, 1.4, 4.8],
    interactionRadiusMeters: 2.6,
    // The cellhouse door faces the forecourt (the markers place it at level (-32, 10.3, -49.9)).
    facing: { normal: [0, 0, -1], halfAngleDeg: 70 },
    target: {
      kind: "transition",
      targetZoneId: "zone_7b_cellhouse_broadway",
    },
    condition: {
      requiredFlags: ["solved_puzzle_06_alcatraz_powerhouse"],
    },
  },
];

const GPU_7A: ZoneGpuDescriptor = {
  mobile: {
    pointLights: buildPointLightPoolEntries(ZONE_ID, 2, 5.5),
    nonInstancedTriangles: 19620,
    nonInstancedDrawCalls: 36,
    instancedMeshes: [
      {
        meshId: "industrial_brick_window_bays",
        instanceCount: 12,
        trianglesPerInstance: 12,
        drawCalls: 1,
      },
      {
        meshId: "steam_manifold_flanges",
        instanceCount: 24,
        trianglesPerInstance: 32,
        drawCalls: 1,
      },
      {
        meshId: "switchgear_gauges",
        instanceCount: 16,
        trianglesPerInstance: 32,
        drawCalls: 1,
      },
      {
        meshId: "boiler_tubes_and_insulators",
        instanceCount: 30,
        trianglesPerInstance: 32,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 0,
    shadowPassTrianglesPerLight: 0,
  },
  laptop: {
    pointLights: buildPointLightPoolEntries(ZONE_ID, 4, 5.5),
    nonInstancedTriangles: 27206,
    nonInstancedDrawCalls: 38,
    instancedMeshes: [
      {
        meshId: "industrial_brick_window_bays",
        instanceCount: 12,
        trianglesPerInstance: 12,
        drawCalls: 1,
      },
      {
        meshId: "steam_manifold_flanges",
        instanceCount: 24,
        trianglesPerInstance: 56,
        drawCalls: 1,
      },
      {
        meshId: "switchgear_gauges",
        instanceCount: 16,
        trianglesPerInstance: 56,
        drawCalls: 1,
      },
      {
        meshId: "boiler_tubes_and_insulators",
        instanceCount: 30,
        trianglesPerInstance: 56,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 1,
    shadowPassTrianglesPerLight: 5904,
  },
  ultra: {
    pointLights: buildPointLightPoolEntries(ZONE_ID, 6, 5.5),
    nonInstancedTriangles: 34474,
    nonInstancedDrawCalls: 41,
    instancedMeshes: [
      {
        meshId: "industrial_brick_window_bays",
        instanceCount: 12,
        trianglesPerInstance: 12,
        drawCalls: 1,
      },
      {
        meshId: "steam_manifold_flanges",
        instanceCount: 24,
        trianglesPerInstance: 80,
        drawCalls: 1,
      },
      {
        meshId: "switchgear_gauges",
        instanceCount: 16,
        trianglesPerInstance: 80,
        drawCalls: 1,
      },
      {
        meshId: "boiler_tubes_and_insulators",
        instanceCount: 30,
        trianglesPerInstance: 80,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 2,
    shadowPassTrianglesPerLight: 7504,
  },
};

export const zone7aAlcatrazPowerhouseModule: ZoneSceneParts<"zone_7a_alcatraz_powerhouse"> = {
  zoneId: ZONE_ID,
  cameraNodes: CAMERA_NODES_7A,
  walkBounds: WALK_BOUNDS_7A,
  hotspots: HOTSPOTS_7A,
  gpu: GPU_7A,
  // Phase 4 (level_7_alcatraz): story-reactive parts mounted by LevelScene under the zone origin.
  Props: PowerhouseProps,
  propsGpu: powerhousePropsGpu,
};
