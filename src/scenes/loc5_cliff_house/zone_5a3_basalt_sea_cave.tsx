import { CHEST_CONTENTS_GATE, CHEST_OPENED, DIARY, DIARY_PAGE_TOP, DIARY_Z, STEREOSCOPE, STEREOSCOPE_GATE } from "../../data/finds/lands-end.js";
import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { CameraNodeTransform, HotspotAnchor3D, WalkBoundsDefinition, ZoneSceneParts } from "../types.js";
import { buildPointLightPool } from "./kit_2026_sutro.js";
import { SeaCaveProps, seaCavePropsGpu } from "./lands_end_level_props.js";

export const POINT_LIGHT_POOL = buildPointLightPool("zone_5a3_basalt_sea_cave", 5);

export const zone_5a3_basalt_sea_cave_gpu: ZoneGpuDescriptor = {
  mobile: {
    pointLights: POINT_LIGHT_POOL.slice(0, 2),
    nonInstancedTriangles: 1578,
    nonInstancedDrawCalls: 23,
    instancedMeshes: [
      {
        meshId: "fractured_basalt_rock_columns",
        instanceCount: 28,
        trianglesPerInstance: 180,
        drawCalls: 1,
      },
      {
        meshId: "iron_survey_ringbolts",
        instanceCount: 16,
        trianglesPerInstance: 320,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 0,
    shadowPassTrianglesPerLight: 0,
  },
  laptop: {
    pointLights: POINT_LIGHT_POOL.slice(0, 3),
    nonInstancedTriangles: 1762,
    nonInstancedDrawCalls: 26,
    instancedMeshes: [
      {
        meshId: "fractured_basalt_rock_columns",
        instanceCount: 40,
        trianglesPerInstance: 360,
        drawCalls: 1,
      },
      {
        meshId: "iron_survey_ringbolts",
        instanceCount: 20,
        trianglesPerInstance: 896,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 1,
    shadowPassTrianglesPerLight: 15000,
  },
  ultra: {
    pointLights: POINT_LIGHT_POOL.slice(0, 5),
    nonInstancedTriangles: 2128,
    nonInstancedDrawCalls: 31,
    instancedMeshes: [
      {
        meshId: "fractured_basalt_rock_columns",
        instanceCount: 56,
        trianglesPerInstance: 600,
        drawCalls: 1,
      },
      {
        meshId: "iron_survey_ringbolts",
        instanceCount: 28,
        trianglesPerInstance: 1920,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 1,
    shadowPassTrianglesPerLight: 34000,
  },
};

export const zone_5a3_basalt_sea_cave_cameraNodes: readonly CameraNodeTransform[] = [
  {
    nodeId: "node_5a3_cave_mouth_threshold",
    position: [0.0, 1.62, 6.8],
    quaternion: [0, 0, 0, 1],
    panBounds: {
      yaw: [-0.75, 0.75],
      pitch: [-0.35, 0.3],
    },
    neighbors: {
      north: "node_5a3_tidal_channel_walkway",
    },
  },
  {
    nodeId: "node_5a3_tidal_channel_walkway",
    position: [0.0, 1.62, 1.4],
    quaternion: [0, 0, 0, 1],
    panBounds: {
      yaw: [-0.92, 0.92],
      pitch: [-0.38, 0.32],
    },
    neighbors: {
      south: "node_5a3_cave_mouth_threshold",
      west: "node_5a3_west_surf_blowhole",
      east: "node_5a3_benchmark_wall",
      north: "node_5a3_stereoscope_shelf",
    },
  },
  {
    nodeId: "node_5a3_west_surf_blowhole",
    position: [-2.1, 1.58, -1.8],
    quaternion: [0, 0.70710678, 0, 0.70710678],
    panBounds: {
      yaw: [-0.8, 0.8],
      pitch: [-0.35, 0.35],
    },
    neighbors: {
      east: "node_5a3_tidal_channel_walkway",
      north: "node_5a3_stereoscope_shelf",
    },
  },
  {
    nodeId: "node_5a3_benchmark_wall",
    position: [1.9, 1.58, -2.4],
    quaternion: [0, -0.70710678, 0, 0.70710678],
    panBounds: {
      yaw: [-0.82, 0.82],
      pitch: [-0.35, 0.38],
    },
    neighbors: {
      west: "node_5a3_tidal_channel_walkway",
      north: "node_5a3_stereoscope_shelf",
    },
  },
  {
    nodeId: "node_5a3_stereoscope_shelf",
    position: [0.0, 1.65, -4.8],
    quaternion: [-0.06975647, 0, 0, 0.99756405],
    panBounds: {
      yaw: [-0.88, 0.88],
      pitch: [-0.42, 0.28],
    },
    neighbors: {
      south: "node_5a3_tidal_channel_walkway",
      west: "node_5a3_west_surf_blowhole",
      east: "node_5a3_benchmark_wall",
    },
  },
];

export const zone_5a3_basalt_sea_cave_walkBounds: WalkBoundsDefinition = {
  spawn: [0.0, 0.0, 7.2],
  floors: [
    {
      min: [-2.8, -0.2, -7.8],
      max: [2.8, 0.4, 8.0],
    },
  ],
  obstacles: [
    // Western basalt column wall
    {
      min: [-4.5, 0.0, -9.0],
      max: [-2.85, 4.2, 8.5],
    },
    // Eastern basalt column wall & collapsed 1907 stair rubble
    {
      min: [2.85, 0.0, -9.0],
      max: [4.5, 4.2, 8.5],
    },
    // Dry wave-cut basalt shelf holding the 1907 copper chest
    {
      min: [-1.1, 0.0, -6.9],
      max: [1.1, 1.35, -5.6],
    },
  ],
};

export const zone_5a3_basalt_sea_cave_hotspots: readonly HotspotAnchor3D[] = [
  {
    hotspotId: "hotspot_5a3_ada_1907_diary",
    position: [-0.18, DIARY_PAGE_TOP, DIARY_Z],
    markerPosition: [-0.18, 1.34, -5.92],
    facing: { normal: [0, 0, 1], halfAngleDeg: 80 },
    interactionRadiusMeters: 1.85,
    target: { kind: "clue", clueId: DIARY },
    ...CHEST_CONTENTS_GATE,
  },
  {
    hotspotId: "hotspot_5a3_copper_stereoscope",
    position: [0.18, 1.25, -6.16],
    markerPosition: [0.18, 1.36, -5.90],
    facing: { normal: [0, 0, 1], halfAngleDeg: 80 },
    interactionRadiusMeters: 1.85,
    target: { kind: "item", itemId: STEREOSCOPE },
    ...STEREOSCOPE_GATE,
  },
  {
    hotspotId: "hotspot_5a3_open_copper_chest",
    position: [0, 1.16, -5.923],
    markerPosition: [0, 1.22, -5.86],
    facing: { normal: [0, 0, 1], halfAngleDeg: 75 },
    interactionRadiusMeters: 2.1,
    target: { kind: "dialogue", treeId: "act3_sea_cave_stereoscope_transition" },
    condition: {
      requiredFlags: ["passage_5a3_point_lobos_cave_open"],
      forbiddenFlags: [CHEST_OPENED],
      requiredItems: ["item_artifact_bastion_ring"],
    },
  },
  {
    hotspotId: "hotspot_5a3_stereoscope_dialogue",
    position: [0, 1.38, -5.92],
    markerPosition: [0, 1.42, -5.84],
    facing: { normal: [0, 0, 1], halfAngleDeg: 80 },
    interactionRadiusMeters: 2.1,
    target: { kind: "dialogue", treeId: "act3_sea_cave_stereoscope_transition" },
    condition: { requiredFlags: [CHEST_OPENED], requiredItems: [STEREOSCOPE], requiredClues: [DIARY] },
    retireWhen: [{ requiredFlags: ["act3_1907_started"], forbiddenFlags: ["finished_1907_throwback"] }],
  },
  {
    hotspotId: "hotspot_seacave_1896_benchmark",
    position: [2.816, 1.32, -2.6],
    markerPosition: [2.75, 1.32, -2.6],
    facing: { normal: [-1, 0, 0], halfAngleDeg: 80 },
    interactionRadiusMeters: 1.9,
    target: { kind: "exhibit", id: "lands_end_sutro_datum_benchmark" },
  },
  {
    hotspotId: "hotspot_seacave_copper_chest_latch",
    position: [0, 1.16, -5.923],
    markerPosition: [0, 1.15, -5.88],
    facing: { normal: [0, 0, 1], halfAngleDeg: 75 },
    interactionRadiusMeters: 1.85,
    target: { kind: "bark", barkId: "bark_act3_2026_seacave_locked_copper_box" },
    condition: { forbiddenFlags: [CHEST_OPENED] },
    retireWhen: [{ requiredItems: ["item_artifact_bastion_ring"] }],
  },
  {
    hotspotId: "hotspot_seacave_collapsed_1907_stair",
    position: [2.35, 1.65, -4.8],
    markerPosition: [2.28, 1.65, -4.8],
    facing: { normal: [-1, 0, 0], halfAngleDeg: 85 },
    interactionRadiusMeters: 2,
    target: { kind: "bark", barkId: "bark_act3_2026_seacave_collapsed_cliff_stair" },
  },
  {
    hotspotId: "hotspot_seacave_west_surf_window",
    position: [-2.65, 1.4, -1.8],
    markerPosition: [-2.59, 1.4, -1.8],
    facing: { normal: [1, 0, 0], halfAngleDeg: 85 },
    interactionRadiusMeters: 2.1,
    target: { kind: "bark", barkId: "bark_act3_2026_seacave_ocean_blowhole" },
  },
  {
    hotspotId: "hotspot_5a3_to_sutro_baths_ruins",
    position: [0, 1.35, 7.6],
    markerPosition: [0, 1.35, 7.55],
    facing: { normal: [0, 0, -1], halfAngleDeg: 85 },
    interactionRadiusMeters: 2.3,
    target: { kind: "transition", targetZoneId: "zone_5a2_sutro_baths_ruins" },
  },
  {
    hotspotId: "hotspot_5a3_flashback_to_1907_parlor",
    position: [0, 1.38, -5.92],
    markerPosition: [0, 1.42, -5.84],
    facing: { normal: [0, 0, 1], halfAngleDeg: 80 },
    interactionRadiusMeters: 2.1,
    target: { kind: "transition", targetZoneId: "zone_5b1_1907_ocean_parlor" },
    condition: {
      requiredFlags: ["act3_1907_started"],
      forbiddenFlags: ["finished_1907_throwback"],
      requiredItems: [STEREOSCOPE],
      requiredClues: [DIARY],
    },
  },
];

export const zone_5a3_basalt_sea_cave: ZoneSceneParts<"zone_5a3_basalt_sea_cave"> = {
  zoneId: "zone_5a3_basalt_sea_cave",
  cameraNodes: zone_5a3_basalt_sea_cave_cameraNodes,
  walkBounds: zone_5a3_basalt_sea_cave_walkBounds,
  hotspots: zone_5a3_basalt_sea_cave_hotspots,
  gpu: zone_5a3_basalt_sea_cave_gpu,
  /** Phase 4 (`level_5a_lands_end`): story-reactive props and the level water (the legacy room is in the .legacy.tsx sibling). */
  Props: SeaCaveProps,
  propsGpu: seaCavePropsGpu,
};
