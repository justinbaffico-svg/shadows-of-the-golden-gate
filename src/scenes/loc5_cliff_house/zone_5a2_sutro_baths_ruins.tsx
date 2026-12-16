import { REFITTED_WHEEL_GATE, SLUICE_SOLVED } from "../../data/finds/lands-end.js";
import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { CameraNodeTransform, HotspotAnchor3D, WalkBoundsDefinition, ZoneSceneParts } from "../types.js";
import { buildPointLightPool } from "./kit_2026_sutro.js";
import { SutroBathsProps, sutroBathsPropsGpu } from "./lands_end_level_props.js";

export const POINT_LIGHT_POOL = buildPointLightPool("zone_5a2_sutro_baths_ruins", 6);

export const zone_5a2_sutro_baths_ruins_gpu: ZoneGpuDescriptor = {
  // Include the fully lit night panorama in each tier.
  mobile: {
    pointLights: POINT_LIGHT_POOL.slice(0, 2),
    nonInstancedTriangles: 2928,
    nonInstancedDrawCalls: 25,
    instancedMeshes: [
      {
        meshId: "ruined_concrete_basin_piers",
        instanceCount: 21,
        trianglesPerInstance: 192,
        drawCalls: 1,
      },
      {
        meshId: "rusted_sluice_gate_teeth",
        instanceCount: 32,
        trianglesPerInstance: 120,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 0,
    shadowPassTrianglesPerLight: 0,
  },
  laptop: {
    pointLights: POINT_LIGHT_POOL.slice(0, 4),
    nonInstancedTriangles: 3598,
    nonInstancedDrawCalls: 30,
    instancedMeshes: [
      {
        meshId: "ruined_concrete_basin_piers",
        instanceCount: 28,
        trianglesPerInstance: 588,
        drawCalls: 1,
      },
      {
        meshId: "rusted_sluice_gate_teeth",
        instanceCount: 48,
        trianglesPerInstance: 320,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 1,
    shadowPassTrianglesPerLight: 33520,
  },
  ultra: {
    pointLights: POINT_LIGHT_POOL.slice(0, 6),
    nonInstancedTriangles: 3964,
    nonInstancedDrawCalls: 35,
    instancedMeshes: [
      {
        meshId: "ruined_concrete_basin_piers",
        instanceCount: 35,
        trianglesPerInstance: 1200,
        drawCalls: 1,
      },
      {
        meshId: "rusted_sluice_gate_teeth",
        instanceCount: 64,
        trianglesPerInstance: 768,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 2,
    shadowPassTrianglesPerLight: 92848,
  },
};

export const zone_5a2_sutro_baths_ruins_cameraNodes: readonly CameraNodeTransform[] = [
  {
    nodeId: "node_5a2_stair_landing",
    position: [-5.2, 1.65, 5.8],
    quaternion: [0, 0, 0, 1],
    panBounds: {
      yaw: [-0.88, 0.88],
      pitch: [-0.38, 0.32],
    },
    neighbors: {
      north: "node_5a2_sluice_gate_1",
      east: "node_5a2_truss_promenade",
    },
  },
  {
    nodeId: "node_5a2_truss_promenade",
    position: [2.4, 1.65, 4.4],
    quaternion: [0, 0.3007058, 0, 0.95371695],
    panBounds: {
      yaw: [-0.95, 0.95],
      pitch: [-0.35, 0.35],
    },
    neighbors: {
      west: "node_5a2_stair_landing",
      north: "node_5a2_sluice_gate_3",
    },
  },
  {
    nodeId: "node_5a2_sluice_gate_1",
    position: [-5.4, 1.55, -0.8],
    quaternion: [0, 0, 0, 1],
    panBounds: {
      yaw: [-1.0, 1.0],
      pitch: [-0.42, 0.3],
    },
    neighbors: {
      south: "node_5a2_stair_landing",
      west: "node_5a2_west_seawall_weir",
      east: "node_5a2_sluice_gate_2",
    },
  },
  {
    nodeId: "node_5a2_west_seawall_weir",
    position: [-7.6, 1.55, -4.4],
    quaternion: [0, 0.70710678, 0, 0.70710678],
    panBounds: {
      yaw: [-0.92, 0.92],
      pitch: [-0.45, 0.28],
    },
    neighbors: {
      east: "node_5a2_sluice_gate_1",
      north: "node_5a2_sluice_gate_2",
    },
  },
  {
    nodeId: "node_5a2_sluice_gate_2",
    position: [-1.8, 1.55, -3.4],
    quaternion: [0, 0, 0, 1],
    panBounds: {
      yaw: [-1.05, 1.05],
      pitch: [-0.42, 0.3],
    },
    neighbors: {
      west: "node_5a2_sluice_gate_1",
      south: "node_5a2_west_seawall_weir",
      east: "node_5a2_sluice_gate_3",
      north: "node_5a2_cave_mouth_arch",
    },
  },
  {
    nodeId: "node_5a2_sluice_gate_3",
    position: [1.8, 1.55, -1.2],
    quaternion: [0, -0.3007058, 0, 0.95371695],
    panBounds: {
      yaw: [-1.0, 1.0],
      pitch: [-0.42, 0.3],
    },
    neighbors: {
      south: "node_5a2_truss_promenade",
      west: "node_5a2_sluice_gate_2",
      east: "node_5a2_sluice_gate_4",
      north: "node_5a2_cave_mouth_arch",
    },
  },
  {
    nodeId: "node_5a2_sluice_gate_4",
    position: [5.4, 1.55, -3.6],
    quaternion: [0, 0, 0, 1],
    panBounds: {
      yaw: [-0.95, 0.95],
      pitch: [-0.45, 0.28],
    },
    neighbors: {
      west: "node_5a2_sluice_gate_3",
      north: "node_5a2_cave_mouth_arch",
    },
  },
  {
    nodeId: "node_5a2_cave_mouth_arch",
    position: [1.8, 1.5, -7.4],
    quaternion: [-0.06975647, 0, 0, 0.99756405],
    panBounds: {
      yaw: [-0.88, 0.88],
      pitch: [-0.38, 0.32],
    },
    neighbors: {
      south: "node_5a2_sluice_gate_3",
      west: "node_5a2_sluice_gate_2",
      east: "node_5a2_sluice_gate_4",
    },
  },
];

export const zone_5a2_sutro_baths_ruins_walkBounds: WalkBoundsDefinition = {
  spawn: [-5.2, 0.0, 5.8],
  floors: [
    {
      min: [-8.8, -0.2, -9.0],
      max: [8.8, 0.4, 7.2],
    },
  ],
  obstacles: [
    // Flooded western tidal basin 1
    {
      min: [-7.2, -1.5, -7.8],
      max: [-3.2, 0.5, -3.4],
    },
    // Flooded central sediment basin 2
    {
      min: [-2.4, -1.5, -7.6],
      max: [0.8, 0.5, -4.4],
    },
    // Flooded eastern lap basin 3
    {
      min: [2.8, -1.5, -7.8],
      max: [7.4, 0.5, -4.8],
    },
    // Western Pacific seawall weir
    {
      min: [-9.2, 0.0, -9.2],
      max: [-8.1, 1.8, 6.8],
    },
  ],
};

export const zone_5a2_sutro_baths_ruins_hotspots: readonly HotspotAnchor3D[] = [
  {
    hotspotId: "hotspot_5a2_sutro_sluice_puzzle",
    position: [1.8, 1.08, -2.35],
    markerPosition: [1.8, 1.22, -2.18],
    facing: { normal: [0, 0, 1], halfAngleDeg: 85 },
    interactionRadiusMeters: 2.3,
    target: { kind: "puzzle", puzzleId: "puzzle_17_sutro_tide_sluice_wheel" },
    condition: {
      requiredItems: ["item_rusted_sluice_valve_wheel"],
      requiredClues: ["clue_sutro_1896_tide_table", "clue_bastion_ring_tidal_coordinates"],
      forbiddenFlags: [SLUICE_SOLVED],
      timeOfDay: "day",
    },
  },
  {
    hotspotId: "hotspot_sutro_sluice_gate_4_stem",
    position: [5.4, 1.08, -4.55],
    markerPosition: [5.4, 1.22, -4.32],
    facing: { normal: [0, 0, 1], halfAngleDeg: 85 },
    interactionRadiusMeters: 1.95,
    target: { kind: "bark", barkId: "bark_act3_2026_sutro_gate4_missing_wheel" },
    condition: { forbiddenFlags: [SLUICE_SOLVED] },
  },
  {
    hotspotId: "hotspot_sutro_west_seawall_weir",
    position: [-8.35, 0.95, -4.2],
    markerPosition: [-8.29, 0.99, -4.2],
    facing: { normal: [1, 0, 0], halfAngleDeg: 85 },
    interactionRadiusMeters: 2.1,
    target: { kind: "bark", barkId: "bark_act3_2026_sutro_west_seawall" },
  },
  {
    hotspotId: "hotspot_sutro_roman_tide_gauge",
    position: [-0.2, 0.95, -5.796],
    markerPosition: [-0.2, 0.95, -5.72],
    facing: { normal: [0, 0, 1], halfAngleDeg: 80 },
    interactionRadiusMeters: 1.9,
    target: { kind: "bark", barkId: "bark_act3_2026_sutro_roman_tide_marks" },
    condition: { forbiddenFlags: [SLUICE_SOLVED] },
  },
  {
    hotspotId: "hotspot_sutro_sea_cave_arch",
    position: [1.8, 1.25, -8.6],
    markerPosition: [1.8, 1.25, -8.53],
    facing: { normal: [0, 0, 1], halfAngleDeg: 85 },
    interactionRadiusMeters: 2.2,
    target: { kind: "bark", barkId: "bark_act3_2026_sutro_flooded_cave_mouth" },
    condition: { forbiddenFlags: ["passage_5a3_point_lobos_cave_open"] },
  },
  {
    hotspotId: "hotspot_sutro_drained_arch_marks",
    position: [1.8, 2.79, -8.616],
    markerPosition: [1.8, 2.79, -8.57],
    facing: { normal: [0, 0, 1], halfAngleDeg: 85 },
    interactionRadiusMeters: 2.35,
    target: { kind: "dialogue", treeId: "act3_sutro_baths_sluice_sequence" },
    ...REFITTED_WHEEL_GATE,
  },
  {
    hotspotId: "hotspot_sutro_rusted_truss_stumps",
    position: [4.2, 0.72, 5.45],
    markerPosition: [4.2, 0.85, 5.35],
    facing: { normal: [0, 0, -1], halfAngleDeg: 85 },
    interactionRadiusMeters: 2,
    target: { kind: "bark", barkId: "bark_act3_2026_sutro_glass_roof_ironwork" },
  },
  {
    hotspotId: "hotspot_5a2_to_lands_end_terrace",
    position: [-5.2, 1.35, 6.6],
    markerPosition: [-5.2, 1.35, 6.55],
    facing: { normal: [0, 0, -1], halfAngleDeg: 89 },
    interactionRadiusMeters: 2.4,
    target: { kind: "transition", targetZoneId: "zone_5a1_lands_end_terrace" },
  },
  {
    hotspotId: "hotspot_5a2_to_basalt_sea_cave",
    position: [1.8, 0.99, -11.4],
    markerPosition: [1.8, 0.99, -11.35],
    facing: { normal: [0, 0, 1], halfAngleDeg: 85 },
    interactionRadiusMeters: 2.4,
    target: { kind: "transition", targetZoneId: "zone_5a3_basalt_sea_cave" },
    condition: { requiredFlags: ["passage_5a3_point_lobos_cave_open"] },
  },
];

export const zone_5a2_sutro_baths_ruins: ZoneSceneParts<"zone_5a2_sutro_baths_ruins"> = {
  zoneId: "zone_5a2_sutro_baths_ruins",
  cameraNodes: zone_5a2_sutro_baths_ruins_cameraNodes,
  walkBounds: zone_5a2_sutro_baths_ruins_walkBounds,
  hotspots: zone_5a2_sutro_baths_ruins_hotspots,
  gpu: zone_5a2_sutro_baths_ruins_gpu,
  /** Phase 4 (`level_5a_lands_end`): story-reactive props and the level water (the legacy room is in the .legacy.tsx sibling). */
  Props: SutroBathsProps,
  propsGpu: sutroBathsPropsGpu,
};
