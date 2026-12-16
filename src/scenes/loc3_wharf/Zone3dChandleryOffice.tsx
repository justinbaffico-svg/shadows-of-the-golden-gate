import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { CameraNodeTransform, HotspotAnchor3D, WalkBoundsDefinition, ZoneSceneParts } from "../types.js";
import { makeCameraNode, makePointLightPoolEntries } from "./kit.js";
import { PAINTING_OPEN_GATE, Zone3dChandleryOfficeProps, zone3dChandleryOfficePropsGpu } from "./WharfStoryProps.js";
import { wharfFindAnchor } from "./WharfFindCards.js";

export const ZONE_ID = "zone_3d_chandlery_office" as const;

const POINT_LIGHT_POOL = makePointLightPoolEntries(ZONE_ID, 6, 5.5);

export const ZONE_3D_CAMERA_NODES: readonly CameraNodeTransform[] = [
  makeCameraNode({
    nodeId: "node_3d_office_threshold",
    position: [-1.8, 1.65, 4.6],
    yawRad: -0.25,
    pitchRad: -0.03,
    neighbors: {
      north: "node_3d_ais_chart_center",
      east: "node_3d_shanghai_trapdoor_corner",
      west: "node_3d_ship_telegraphs_west",
    },
  }),
  makeCameraNode({
    nodeId: "node_3d_ais_chart_center",
    position: [0, 1.68, 1.4],
    yawRad: 0,
    pitchRad: -0.14,
    neighbors: {
      south: "node_3d_office_threshold",
      north: "node_3d_clipper_painting_north",
      west: "node_3d_ship_telegraphs_west",
      east: "node_3d_shanghai_trapdoor_corner",
    },
  }),
  makeCameraNode({
    nodeId: "node_3d_ship_telegraphs_west",
    position: [-2.0, 1.65, -2.6],
    yawRad: 1.15,
    pitchRad: -0.04,
    neighbors: {
      east: "node_3d_ais_chart_center",
      north: "node_3d_clipper_painting_north",
      south: "node_3d_office_threshold",
    },
  }),
  makeCameraNode({
    nodeId: "node_3d_clipper_painting_north",
    position: [1.6, 1.68, -4.2],
    yawRad: -0.2,
    pitchRad: 0.02,
    neighbors: {
      south: "node_3d_ais_chart_center",
      north: "node_3d_wall_safe_closeup",
      west: "node_3d_ship_telegraphs_west",
    },
  }),
  makeCameraNode({
    nodeId: "node_3d_wall_safe_closeup",
    position: [2.2, 1.65, -5.3],
    yawRad: 0,
    pitchRad: 0.01,
    neighbors: {
      south: "node_3d_clipper_painting_north",
      east: "node_3d_shanghai_trapdoor_corner",
    },
  }),
  makeCameraNode({
    nodeId: "node_3d_shanghai_trapdoor_corner",
    position: [2.6, 1.6, 1.2],
    yawRad: -2.65,
    pitchRad: -0.22,
    neighbors: {
      west: "node_3d_ais_chart_center",
      south: "node_3d_office_threshold",
      north: "node_3d_wall_safe_closeup",
    },
  }),
];

export const ZONE_3D_WALK_BOUNDS: WalkBoundsDefinition = {
  spawn: [0, 0, 4.4],
  floors: [
    {
      min: [-6.4, -0.2, -6.4],
      max: [6.4, 0.4, 6.4],
    },
  ],
  obstacles: [
    // Backlit SF Bay AIS Chart Table
    {
      min: [-1.5, 0, -2.2],
      max: [1.5, 1.2, -0.2],
    },
    // Brass Ship Engine-Order Telegraphs
    {
      min: [-4.4, 0, -4.0],
      max: [-2.8, 1.8, -2.8],
    },
  ],
};

export const ZONE_3D_HOTSPOTS: readonly HotspotAnchor3D[] = [
  // The office is reached only once the fog bell has drawn its owner onto the pier
  // (act4_snoop_trigger_dante_fog_bell). The exterior deadbolt and porthole barks are read from
  // Pier 43 (Zone3bPier43Boardwalk). The night-search narration, the caught-snooping fail scene
  // and the duplicate launch spots left the room: each find below is its own object.

  // Act IV Interior Snoop Inspection Barks (matching src/data/scripts/act4/barks.ts hotspotIds 1:1)
  {
    hotspotId: "hotspot_3d_flying_cloud_painting",
    position: [2.2, 1.65, -6.34],
    markerPosition: [2.2, 1.65, -6.34],
    interactionRadiusMeters: 1.9,
    facing: { normal: [0, 0, 1], halfAngleDeg: 75 },
    // Once the log beside it is read, the painting swings aside and the safe takes the spot.
    retireWhen: [PAINTING_OPEN_GATE.condition!],
    target: { kind: "bark", barkId: "act4_bark_chandlery_clipper_painting" },
  },
  {
    hotspotId: "hotspot_3d_ais_chart_plotter",
    position: [-0.335, 1.0, -0.9],
    markerPosition: [-0.335, 0.96, -1.0],
    interactionRadiusMeters: 2.0,
    facing: { normal: [0, 0, 1], halfAngleDeg: 85 },
    target: { kind: "bark", barkId: "act4_bark_chandlery_ais_table" },
  },

  // Diegetic Puzzles (#19: AIS Transponder Spoofing & Bay Chart Trace; #21: Gold Rush Clipper Ship Safe)
  {
    hotspotId: "hotspot_3d_puzzle_ais_spoof_trace",
    position: [-0.35, 1.05, -1.1],
    interactionRadiusMeters: 2.0,
    condition: {
      requiredFlags: ["snoop_dante_fog_bell_active"],
      requiredItems: ["item_rogue_lora_transceiver"],
    },
    target: { kind: "puzzle", puzzleId: "puzzle_19_ais_transponder_spoof_trace" },
  },
  // The safe is behind the painting, which swings aside once the watch-bell log has been read.
  {
    hotspotId: "hotspot_3d_puzzle_clipper_ship_safe",
    position: [2.2, 1.65, -6.45],
    interactionRadiusMeters: 1.85,
    facing: { normal: [0, 0, 1], halfAngleDeg: 70 },
    condition: {
      requiredFlags: ["snoop_dante_fog_bell_active"],
      requiredItems: ["item_brass_bell_charm"],
      requiredClues: PAINTING_OPEN_GATE.condition!.requiredClues!,
    },
    retireWhen: [{ requiredFlags: ["solved_puzzle_21_clipper_safe"] }],
    target: { kind: "puzzle", puzzleId: "puzzle_21_clipper_ship_safe" },
  },

  // Inventory Item found in Zone 3D: the harbor dispatch tape on the open safe's shelf.
  {
    hotspotId: "hotspot_3d_item_cloned_voicemail_microcassette",
    ...wharfFindAnchor("item_cloned_voicemail_microcassette"),
    target: { kind: "item", itemId: "item_cloned_voicemail_microcassette" },
  },

  // Clues found in Zone 3D (they stay on the table and the wall after the search ends).
  {
    hotspotId: "hotspot_3d_clue_ais_marina_sdr_spoofer_log",
    ...wharfFindAnchor("clue_ais_marina_sdr_spoofer_log"),
    target: { kind: "clue", clueId: "clue_ais_marina_sdr_spoofer_log" },
  },
  {
    hotspotId: "hotspot_3d_clue_ship_watch_bells_cipher",
    ...wharfFindAnchor("clue_ship_watch_bells_cipher"),
    target: { kind: "clue", clueId: "clue_ship_watch_bells_cipher" },
  },

  // Walkable Transitions (Pier 43 Boardwalk & Shanghaiing Trapdoor to Zone 3E): always open from inside.
  {
    hotspotId: "hotspot_3d_to_3b_pier43_boardwalk",
    position: [-2.0, 1.1, 6.0],
    interactionRadiusMeters: 2.2,
    target: { kind: "transition", targetZoneId: "zone_3b_pier43_boardwalk" },
  },
  {
    hotspotId: "hotspot_3d_to_3e_sheave_vault_trapdoor",
    position: [3.4, 0.25, 2.6],
    interactionRadiusMeters: 1.9,
    target: { kind: "transition", targetZoneId: "zone_3e_cable_sheave_vault" },
  },
];

export const ZONE_3D_GPU_DESCRIPTOR: ZoneGpuDescriptor = {
  mobile: {
    pointLights: POINT_LIGHT_POOL.slice(0, 2),
    nonInstancedTriangles: 1_622,
    nonInstancedDrawCalls: 28,
    instancedMeshes: [
      {
        meshId: "nautical_chart_tubes",
        instanceCount: 32,
        trianglesPerInstance: 96,
        drawCalls: 1,
      },
      {
        meshId: "brass_cleat_hooks",
        instanceCount: 24,
        trianglesPerInstance: 120,
        drawCalls: 1,
      },
      {
        meshId: "coiled_hemp_hawsers",
        instanceCount: 18,
        trianglesPerInstance: 360,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 0,
    shadowPassTrianglesPerLight: 0,
  },
  laptop: {
    pointLights: POINT_LIGHT_POOL.slice(0, 4),
    nonInstancedTriangles: 3_456,
    nonInstancedDrawCalls: 31,
    instancedMeshes: [
      {
        meshId: "nautical_chart_tubes",
        instanceCount: 48,
        trianglesPerInstance: 192,
        drawCalls: 1,
      },
      {
        meshId: "brass_cleat_hooks",
        instanceCount: 36,
        trianglesPerInstance: 224,
        drawCalls: 1,
      },
      {
        meshId: "coiled_hemp_hawsers",
        instanceCount: 28,
        trianglesPerInstance: 672,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 1,
    shadowPassTrianglesPerLight: 36_944,
  },
  ultra: {
    pointLights: POINT_LIGHT_POOL.slice(0, 6),
    nonInstancedTriangles: 6_154,
    nonInstancedDrawCalls: 34,
    instancedMeshes: [
      {
        meshId: "nautical_chart_tubes",
        instanceCount: 64,
        trianglesPerInstance: 396,
        drawCalls: 1,
      },
      {
        meshId: "brass_cleat_hooks",
        instanceCount: 48,
        trianglesPerInstance: 440,
        drawCalls: 1,
      },
      {
        meshId: "coiled_hemp_hawsers",
        instanceCount: 36,
        trianglesPerInstance: 1_152,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 2,
    shadowPassTrianglesPerLight: 89_104,
  },
};

export const zone3dChandleryOfficeModule: ZoneSceneParts<"zone_3d_chandlery_office"> = {
  zoneId: ZONE_ID,
  cameraNodes: ZONE_3D_CAMERA_NODES,
  walkBounds: ZONE_3D_WALK_BOUNDS,
  hotspots: ZONE_3D_HOTSPOTS,
  gpu: ZONE_3D_GPU_DESCRIPTOR,
  // Level hosting (level_3_wharf): story-reactive props mounted under the zone origin.
  Props: Zone3dChandleryOfficeProps,
  propsGpu: zone3dChandleryOfficePropsGpu,
};
