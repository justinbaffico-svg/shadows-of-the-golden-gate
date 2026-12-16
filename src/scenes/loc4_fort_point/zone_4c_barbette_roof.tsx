import "@react-three/fiber";
import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { CameraNodeTransform, HotspotAnchor3D, WalkBoundsDefinition, ZoneSceneParts } from "../types.js";
import { buildFortPointLightPool, makeLookAtQuaternion } from "./kit.js";
import { COLUMBIAD_NODE, FORT_STORY_NODES, QUOINS_NODE } from "../../data/finds/fort-point.js";
import { Zone4cStoryProps, zone4cStoryPropsGpu } from "./FortStoryProps.js";

export const LIGHT_POOL_4C = buildFortPointLightPool("zone_4c_barbette_roof", 6, 5.5);

export const ZONE_4C_GPU_DESCRIPTOR: ZoneGpuDescriptor = {
  // Include the fully lit night panorama in each tier.
  mobile: {
    pointLights: LIGHT_POOL_4C.slice(0, 2),
    nonInstancedTriangles: 2330,
    nonInstancedDrawCalls: 28,
    instancedMeshes: [
      {
        meshId: "fort_4c_gg_bridge_steel_truss_rivets",
        instanceCount: 80,
        trianglesPerInstance: 120,
        drawCalls: 1,
      },
      {
        meshId: "fort_4c_iron_cannon_traverse_rail_plates",
        instanceCount: 36,
        trianglesPerInstance: 128,
        drawCalls: 1,
      },
      {
        meshId: "fort_4c_barbette_parapet_granite_copings",
        instanceCount: 28,
        trianglesPerInstance: 192,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 0,
    shadowPassTrianglesPerLight: 0,
  },
  laptop: {
    pointLights: LIGHT_POOL_4C.slice(0, 4),
    nonInstancedTriangles: 2874,
    nonInstancedDrawCalls: 32,
    instancedMeshes: [
      {
        meshId: "fort_4c_gg_bridge_steel_truss_rivets",
        instanceCount: 140,
        trianglesPerInstance: 120,
        drawCalls: 1,
      },
      {
        meshId: "fort_4c_iron_cannon_traverse_rail_plates",
        instanceCount: 54,
        trianglesPerInstance: 128,
        drawCalls: 1,
      },
      {
        meshId: "fort_4c_barbette_parapet_granite_copings",
        instanceCount: 42,
        trianglesPerInstance: 192,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 1,
    shadowPassTrianglesPerLight: 32_918,
  },
  ultra: {
    pointLights: LIGHT_POOL_4C.slice(0, 6),
    nonInstancedTriangles: 3138,
    nonInstancedDrawCalls: 38,
    instancedMeshes: [
      {
        meshId: "fort_4c_gg_bridge_steel_truss_rivets",
        instanceCount: 220,
        trianglesPerInstance: 120,
        drawCalls: 1,
      },
      {
        meshId: "fort_4c_iron_cannon_traverse_rail_plates",
        instanceCount: 72,
        trianglesPerInstance: 128,
        drawCalls: 1,
      },
      {
        meshId: "fort_4c_barbette_parapet_granite_copings",
        instanceCount: 56,
        trianglesPerInstance: 192,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 2,
    shadowPassTrianglesPerLight: 47_774,
  },
};

export const ZONE_4C_CAMERA_NODES: readonly CameraNodeTransform[] = [
  {
    nodeId: "node_4c_barbette_stair_head",
    position: [-5.8, 1.7, 5.2],
    quaternion: makeLookAtQuaternion([-5.8, 1.7, 5.2], [0, 1.6, -2.4]),
    panBounds: {
      yaw: [-1.15, 1.15],
      pitch: [-0.45, 0.75],
    },
    neighbors: {
      north: "node_4c_foghorn_parapet_west",
      east: "node_4c_courtyard_parapet_lookdown",
    },
  },
  {
    nodeId: "node_4c_courtyard_parapet_lookdown",
    position: [0, 1.7, 5.6],
    quaternion: makeLookAtQuaternion([0, 1.7, 5.6], [0, 1.4, -2.4]),
    panBounds: {
      yaw: [-1.35, 1.35],
      pitch: [-0.6, 0.75],
    },
    neighbors: {
      west: "node_4c_barbette_stair_head",
      north: "node_4c_columbiad_breech_sight",
      east: "node_4c_bridge_belly_truss_view",
    },
  },
  {
    nodeId: "node_4c_columbiad_breech_sight",
    position: [0.4, 1.7, 0.4],
    quaternion: makeLookAtQuaternion([0.4, 1.7, 0.4], [-1.2, 1.45, -3.2]),
    panBounds: {
      yaw: [-1.25, 1.25],
      pitch: [-0.5, 0.75],
    },
    neighbors: {
      south: "node_4c_courtyard_parapet_lookdown",
      west: "node_4c_foghorn_parapet_west",
      east: "node_4c_traverse_rail_arc",
      north: "node_4c_north_strait_overlook",
    },
  },
  {
    nodeId: "node_4c_traverse_rail_arc",
    position: [3.6, 1.7, -1.2],
    quaternion: makeLookAtQuaternion([3.6, 1.7, -1.2], [0, 0.9, -2.4]),
    panBounds: {
      yaw: [-1.15, 1.15],
      pitch: [-0.55, 0.7],
    },
    neighbors: {
      west: "node_4c_columbiad_breech_sight",
      south: "node_4c_bridge_belly_truss_view",
      north: "node_4c_north_strait_overlook",
    },
  },
  {
    nodeId: "node_4c_foghorn_parapet_west",
    position: [-5.2, 1.7, -3.8],
    quaternion: makeLookAtQuaternion([-5.2, 1.7, -3.8], [-6.8, 1.6, -5.8]),
    panBounds: {
      yaw: [-1.2, 1.2],
      pitch: [-0.45, 0.75],
    },
    neighbors: {
      south: "node_4c_barbette_stair_head",
      east: "node_4c_columbiad_breech_sight",
      north: "node_4c_north_strait_overlook",
    },
  },
  {
    nodeId: "node_4c_bridge_belly_truss_view",
    position: [4.8, 1.7, 3.2],
    quaternion: makeLookAtQuaternion([4.8, 1.7, 3.2], [0, 8.2, -1.5]),
    panBounds: {
      yaw: [-1.3, 1.3],
      pitch: [-0.45, 0.95],
    },
    neighbors: {
      west: "node_4c_courtyard_parapet_lookdown",
      north: "node_4c_traverse_rail_arc",
    },
  },
  {
    nodeId: "node_4c_north_strait_overlook",
    position: [0, 1.7, -5.8],
    quaternion: makeLookAtQuaternion([0, 1.7, -5.8], [-2.5, 1.5, -12.0]),
    panBounds: {
      yaw: [-1.35, 1.35],
      pitch: [-0.5, 0.75],
    },
    neighbors: {
      south: "node_4c_columbiad_breech_sight",
      west: "node_4c_foghorn_parapet_west",
      east: "node_4c_traverse_rail_arc",
    },
  },
];

export const ZONE_4C_WALK_BOUNDS: WalkBoundsDefinition = {
  spawn: [0, 0, 5.8],
  floors: [
    {
      min: [-11.5, -0.2, -9.5],
      max: [11.5, 0.5, 9.5],
    },
  ],
  obstacles: [
    // 10-inch Civil War Columbiad cannon carriage & traverse pivot
    {
      min: [-1.6, 0, -4.2],
      max: [1.6, 2.4, -0.8],
    },
    // Spiral granite stair hood on barbette tier
    {
      min: [-8.8, 0, 3.2],
      max: [-5.8, 2.8, 6.2],
    },
    // Acoustic foghorn & Helmholtz rangefinder pedestal
    {
      min: [-6.9, 0, -6.2],
      max: [-5.3, 1.8, -4.6],
    },
  ],
};

export const ZONE_4C_HOTSPOTS: readonly HotspotAnchor3D[] = [
  // The gun-tier hub conversation is retired: Puzzle 9's own beat opens the passage and gives the
  // bearing clue. The roof Columbiad is two glb story nodes (FortColumbiadStowed until Puzzle 9,
  // FortColumbiadSighted after); every hotspot on the gun follows the pose it sits on.
  // Puzzle 08: Golden Gate Foghorn Acoustic Rangefinder (the station's brass horn mouth, clear of
  // its collider), once the quoins are in hand as the beat requires.
  {
    hotspotId: "hotspot_4c_puzzle_foghorn_rangefinder",
    position: [-6.1, 1.5, -5.15],
    interactionRadiusMeters: 2.3,
    target: {
      kind: "puzzle",
      puzzleId: "puzzle_08_foghorn_acoustic_rangefinder",
    },
    condition: {
      requiredItems: ["item_helmholtz_resonator_gauge"],
      requiredClues: ["clue_battery_azimuth_plaque"],
      forbiddenFlags: ["solved_puzzle_08_foghorn_rangefinder"],
    },
    requiredNodeIds: [QUOINS_NODE],
  },
  // Puzzle 09: the traverse crank and elevation screw at the breech of the untrained gun.
  {
    hotspotId: "hotspot_4c_puzzle_columbiad_cannon_sight",
    position: [1.04, 1.25, -1.87],
    markerPosition: [1.04, 1.25, -1.87],
    facing: { normal: [0.87, 0, 0.5], halfAngleDeg: 80 },
    interactionRadiusMeters: 2.4,
    target: {
      kind: "puzzle",
      puzzleId: "puzzle_09_columbiad_cannon_sight",
    },
    condition: {
      requiredFlags: ["solved_puzzle_08_foghorn_rangefinder"],
      requiredItems: ["item_wooden_elevation_quoins"],
      requiredClues: ["clue_battery_azimuth_plaque"],
      forbiddenFlags: ["solved_puzzle_09_columbiad_sight"],
    },
  },
  // Clue on the brass bore-sight of the trained gun (act2_fort_010); reread from its close-up.
  {
    hotspotId: "hotspot_4c_clue_foghorn_triangulation_bearing",
    position: [0.5, 1.92, -1.95],
    interactionRadiusMeters: 2.2,
    target: {
      kind: "clue",
      clueId: "clue_foghorn_triangulation_bearing",
    },
    condition: {
      requiredFlags: ["solved_puzzle_09_columbiad_sight"],
    },
    requiredNodeIds: [COLUMBIAD_NODE],
  },
  // The foundry stamp on the trunnion end (bark_act2_fort_007): the stamp moves with the gun, so
  // there is one spot per pose, each live only while its pose is drawn.
  {
    hotspotId: "hotspot_4c_ten_inch_columbiad",
    position: [-0.2001, 1.45, -1.7535],
    markerPosition: [-0.2001, 1.45, -1.7535],
    facing: { normal: [-0.5, 0, 0.866] },
    interactionRadiusMeters: 2.5,
    target: { kind: "exhibit", id: "fort_columbiad_stamp" },
    retireWhen: FORT_STORY_NODES.FortColumbiadStowed.retireWhen,
  },
  {
    hotspotId: "hotspot_4c_ten_inch_columbiad_sighted",
    position: [-0.3302, 1.45, -1.8092],
    markerPosition: [-0.3302, 1.45, -1.8092],
    facing: { normal: [-0.6691, 0, 0.7431] },
    interactionRadiusMeters: 2.5,
    target: { kind: "exhibit", id: "fort_columbiad_stamp" },
    condition: FORT_STORY_NODES.FortColumbiadSighted.condition,
  },
  // The chiselled degree notches and numerals on the granite traverse circle (bark_act2_fort_008).
  {
    hotspotId: "hotspot_4c_iron_traverse_arc",
    position: [2.34, 0.06, -0.44],
    interactionRadiusMeters: 2.3,
    target: { kind: "exhibit", id: "fort_traverse_graduations" },
  },
  // Adjacent walkable transitions from CANONICAL_ZONES.zone_4c_barbette_roof
  {
    hotspotId: "hotspot_4c_transition_to_4a_fort_courtyard",
    position: [-7.2, 1.4, 4.8],
    interactionRadiusMeters: 2.3,
    target: {
      kind: "transition",
      targetZoneId: "zone_4a_fort_courtyard",
    },
  },
  {
    hotspotId: "hotspot_4c_transition_to_4b_powder_magazine",
    position: [-7.2, 1.1, 3.8],
    interactionRadiusMeters: 2.3,
    target: {
      kind: "transition",
      targetZoneId: "zone_4b_powder_magazine",
    },
  },
];

export const zone_4c_barbette_roof: ZoneSceneParts<"zone_4c_barbette_roof"> = {
  zoneId: "zone_4c_barbette_roof",
  cameraNodes: ZONE_4C_CAMERA_NODES,
  walkBounds: ZONE_4C_WALK_BOUNDS,
  hotspots: ZONE_4C_HOTSPOTS,
  gpu: ZONE_4C_GPU_DESCRIPTOR,
  // level_4_fort_point mounts these props (the bay water) under the zone origin
  Props: Zone4cStoryProps,
  propsGpu: zone4cStoryPropsGpu,
};
