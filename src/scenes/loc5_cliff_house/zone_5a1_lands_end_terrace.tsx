import { BINOCULARS_USED, CULVERT_WHEEL_GATE } from "../../data/finds/lands-end.js";
import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { CameraNodeTransform, HotspotAnchor3D, WalkBoundsDefinition, ZoneSceneParts } from "../types.js";
import { buildPointLightPool } from "./kit_2026_sutro.js";
import { LandsEndTerraceProps, landsEndTerracePropsGpu } from "./lands_end_level_props.js";

export const POINT_LIGHT_POOL = buildPointLightPool("zone_5a1_lands_end_terrace", 6);

/** `[minX, maxX]` of the gap in the cliff parapet at the Sutro stairhead (the stair is 2.8 m wide). */
export const SUTRO_STAIR_OPENING = [-6.9, -4.1] as const;

export const zone_5a1_lands_end_terrace_gpu: ZoneGpuDescriptor = {
  // Include the fully lit night panorama in each tier.
  mobile: {
    pointLights: POINT_LIGHT_POOL.slice(0, 2),
    nonInstancedTriangles: 2126,
    nonInstancedDrawCalls: 29,
    instancedMeshes: [
      {
        meshId: "cypress_windbreak_trees",
        instanceCount: 18,
        trianglesPerInstance: 192,
        drawCalls: 1,
      },
      {
        meshId: "concrete_balustrade_posts",
        instanceCount: 36,
        trianglesPerInstance: 140,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 0,
    shadowPassTrianglesPerLight: 0,
  },
  laptop: {
    pointLights: POINT_LIGHT_POOL.slice(0, 4),
    nonInstancedTriangles: 2796,
    nonInstancedDrawCalls: 34,
    instancedMeshes: [
      {
        meshId: "cypress_windbreak_trees",
        instanceCount: 24,
        trianglesPerInstance: 560,
        drawCalls: 1,
      },
      {
        meshId: "concrete_balustrade_posts",
        instanceCount: 48,
        trianglesPerInstance: 384,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 1,
    shadowPassTrianglesPerLight: 33000,
  },
  ultra: {
    pointLights: POINT_LIGHT_POOL.slice(0, 6),
    nonInstancedTriangles: 3162,
    nonInstancedDrawCalls: 39,
    instancedMeshes: [
      {
        meshId: "cypress_windbreak_trees",
        instanceCount: 32,
        trianglesPerInstance: 1120,
        drawCalls: 1,
      },
      {
        meshId: "concrete_balustrade_posts",
        instanceCount: 64,
        trianglesPerInstance: 864,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 2,
    shadowPassTrianglesPerLight: 92500,
  },
};

export const zone_5a1_lands_end_terrace_cameraNodes: readonly CameraNodeTransform[] = [
  {
    nodeId: "node_5a1_arrival_curb",
    position: [3.6, 1.68, 5.2],
    quaternion: [0, 0.3007058, 0, 0.95371695],
    panBounds: {
      yaw: [-0.85, 0.85],
      pitch: [-0.35, 0.32],
    },
    neighbors: {
      north: "node_5a1_terrace_center",
      west: "node_5a1_cliff_house_facade",
    },
  },
  {
    nodeId: "node_5a1_terrace_center",
    position: [0.0, 1.68, 0.8],
    quaternion: [0, 0, 0, 1],
    panBounds: {
      yaw: [-1.1, 1.1],
      pitch: [-0.38, 0.35],
    },
    neighbors: {
      north: "node_5a1_seal_rocks_parapet",
      south: "node_5a1_arrival_curb",
      west: "node_5a1_cypress_culvert",
      east: "node_5a1_cliff_house_facade",
    },
  },
  {
    nodeId: "node_5a1_seal_rocks_parapet",
    position: [-0.6, 1.68, -5.8],
    quaternion: [-0.06975647, 0, 0, 0.99756405],
    panBounds: {
      yaw: [-1.05, 1.05],
      pitch: [-0.45, 0.28],
    },
    neighbors: {
      south: "node_5a1_terrace_center",
      west: "node_5a1_sutro_stairhead",
      east: "node_5a1_cliff_house_facade",
    },
  },
  {
    nodeId: "node_5a1_cliff_house_facade",
    position: [4.8, 1.68, -1.6],
    quaternion: [0, -0.70710678, 0, 0.70710678],
    panBounds: {
      yaw: [-0.78, 0.78],
      pitch: [-0.3, 0.42],
    },
    neighbors: {
      west: "node_5a1_terrace_center",
      north: "node_5a1_seal_rocks_parapet",
      south: "node_5a1_arrival_curb",
    },
  },
  {
    nodeId: "node_5a1_cypress_culvert",
    position: [-5.8, 1.68, -1.2],
    quaternion: [0, 0.70710678, 0, 0.70710678],
    panBounds: {
      yaw: [-0.82, 0.82],
      pitch: [-0.42, 0.3],
    },
    neighbors: {
      east: "node_5a1_terrace_center",
      north: "node_5a1_sutro_stairhead",
    },
  },
  {
    nodeId: "node_5a1_sutro_stairhead",
    position: [-5.6, 1.45, -6.8],
    quaternion: [0, 0.3007058, 0, 0.95371695],
    panBounds: {
      yaw: [-0.9, 0.9],
      pitch: [-0.48, 0.25],
    },
    neighbors: {
      east: "node_5a1_seal_rocks_parapet",
      south: "node_5a1_cypress_culvert",
    },
  },
];

export const zone_5a1_lands_end_terrace_walkBounds: WalkBoundsDefinition = {
  spawn: [0.0, 0.0, 4.2],
  floors: [
    {
      min: [-9.2, -0.2, -7.4],
      max: [9.2, 0.4, 7.2],
    },
    // Sutro stair envelope: the stairhead landing through the parapet opening and the six
    // stone steps descending north (treads are authored in the engine's navigation sidecar).
    {
      min: [-7.4, -2.2, -10.9],
      max: [-3.6, 0.2, -7.0],
    },
  ],
  obstacles: [
    // Concrete cliff parapet wall, east of the Sutro stair opening
    {
      min: [SUTRO_STAIR_OPENING[1], 0.0, -8.1],
      max: [9.2, 1.35, -7.35],
    },
    // Shuttered Cliff House historic facade on east edge
    {
      min: [6.4, 0.0, -6.8],
      max: [9.4, 6.2, 2.8],
    },
    // Bronze timeline monument plinth & coin binocular mount
    {
      min: [-1.8, 0.0, -6.5],
      max: [1.8, 1.5, -5.2],
    },
    // Cypress windbreak drainage culvert bed
    {
      min: [-9.2, 0.0, -4.5],
      max: [-6.8, 3.8, 4.5],
    },
    // Concrete cliff parapet wall, west of the Sutro stair opening
    {
      min: [-9.2, 0.0, -8.1],
      max: [SUTRO_STAIR_OPENING[0], 1.35, -7.35],
    },
  ],
};

export const zone_5a1_lands_end_terrace_hotspots: readonly HotspotAnchor3D[] = [
  {
    hotspotId: "hotspot_5a1_tide_table_plaque",
    position: [-2.4, 0.68, -7.316],
    markerPosition: [-2.4, 0.72, -7.27],
    facing: { normal: [0, 0, 1], halfAngleDeg: 75 },
    interactionRadiusMeters: 1.85,
    target: { kind: "clue", clueId: "clue_sutro_1896_tide_table" },
    requiredNodeIds: ["act2_puzzle_10_magazine_escape"],
  },
  {
    hotspotId: "hotspot_5a1_rusted_valve_wheel",
    position: [-6.68, 0.27, -2.10],
    markerPosition: [-6.55, 0.36, -2.06],
    facing: { normal: [0.707, 0.707, 0], halfAngleDeg: 85 },
    interactionRadiusMeters: 1.9,
    target: { kind: "item", itemId: "item_rusted_sluice_valve_wheel" },
    ...CULVERT_WHEEL_GATE,
  },
  {
    hotspotId: "hotspot_5a1_terrace_discovery_dialogue",
    position: [1.1, 1.38, -6.8],
    markerPosition: [1.1, 1.38, -6.45],
    facing: { normal: [0, 0, 1], halfAngleDeg: 80 },
    interactionRadiusMeters: 2.2,
    target: { kind: "dialogue", treeId: "act3_lands_end_terrace_discovery" },
    requiredNodeIds: ["act3_lands_end_terrace_survey"],
    condition: {
      requiredItems: ["item_silver_wharf_quarters"],
      forbiddenFlags: [BINOCULARS_USED],
      timeOfDay: "day",
    },
  },
  {
    hotspotId: "hotspot_lands_end_seal_rocks_overlook",
    position: [0, 1.12, -7.30],
    markerPosition: [0, 1.17, -7.22],
    facing: { normal: [0, 0, 1], halfAngleDeg: 85 },
    interactionRadiusMeters: 2.2,
    target: { kind: "bark", barkId: "bark_act3_2026_terrace_seal_rocks" },
  },
  {
    hotspotId: "hotspot_lands_end_coin_binoculars",
    position: [1.1, 1.38, -6.8],
    markerPosition: [1.1, 1.38, -6.45],
    facing: { normal: [0, 0, 1], halfAngleDeg: 80 },
    interactionRadiusMeters: 1.75,
    target: { kind: "bark", barkId: "bark_act3_2026_terrace_binoculars_unpaid" },
    retireWhen: [{ requiredItems: ["item_silver_wharf_quarters"], requiredClues: ["clue_sutro_1896_tide_table"] }],
  },
  {
    hotspotId: "hotspot_cliff_house_timeline_plaque",
    position: [6.366, 1.45, -2.2],
    markerPosition: [6.31, 1.45, -2.2],
    facing: { normal: [-1, 0, 0], halfAngleDeg: 75 },
    interactionRadiusMeters: 2,
    target: { kind: "exhibit", id: "lands_end_cliff_house_timeline" },
  },
  {
    hotspotId: "hotspot_5a1_sutro_monument_tablet",
    position: [-1.65, 1.018, -5.793],
    markerPosition: [-1.65, 1.15, -5.77],
    facing: { normal: [0, 0.9805807, 0.1961161], halfAngleDeg: 85 },
    interactionRadiusMeters: 2.15,
    target: { kind: "exhibit", id: "lands_end_sutro_monument_tablet" },
  },
  {
    hotspotId: "hotspot_lands_end_wayfarer_curb",
    position: [5.53, 1.15, 6.549],
    markerPosition: [5.53, 1.15, 6.50],
    facing: { normal: [0, 0, -1], halfAngleDeg: 85 },
    interactionRadiusMeters: 2.3,
    target: { kind: "bark", barkId: "bark_act3_2026_terrace_wayfarer_dropoff" },
  },
  {
    hotspotId: "hotspot_5a1_to_sutro_baths_stairs",
    position: [-5.5, 1.35, -7.0],
    markerPosition: [-5.5, 1.35, -6.96],
    facing: { normal: [0, 0, 1], halfAngleDeg: 89 },
    interactionRadiusMeters: 2.4,
    target: { kind: "transition", targetZoneId: "zone_5a2_sutro_baths_ruins" },
  },
  {
    hotspotId: "hotspot_5a1_transit_to_mansion",
    position: [5.87, 1.15, 6.549],
    markerPosition: [5.87, 1.15, 6.50],
    facing: { normal: [0, 0, -1], halfAngleDeg: 85 },
    interactionRadiusMeters: 2.4,
    target: { kind: "transition", targetZoneId: "zone_1a_parlor" },
    condition: { requiredItems: ["item_sf_clipper_transit_pass"] },
  },
];

export const zone_5a1_lands_end_terrace: ZoneSceneParts<"zone_5a1_lands_end_terrace"> = {
  zoneId: "zone_5a1_lands_end_terrace",
  cameraNodes: zone_5a1_lands_end_terrace_cameraNodes,
  walkBounds: zone_5a1_lands_end_terrace_walkBounds,
  hotspots: zone_5a1_lands_end_terrace_hotspots,
  gpu: zone_5a1_lands_end_terrace_gpu,
  /** Phase 4 (`level_5a_lands_end`): story-reactive props and the level water (the legacy room is in the .legacy.tsx sibling). */
  Props: LandsEndTerraceProps,
  propsGpu: landsEndTerracePropsGpu,
};
