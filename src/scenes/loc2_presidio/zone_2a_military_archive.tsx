import { presidioFinds, PresidioFinds, presidioPropsGpu } from "./PresidioFinds.js";
import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { CameraNodeTransform, HotspotAnchor3D, WalkBoundsDefinition, ZoneSceneParts } from "../types.js";
import { buildPresidioPointLightPool, quatFromYawPitch } from "./kit.js";

export const ZONE_ID = "zone_2a_military_archive" as const;

const POINT_LIGHT_POOL_6 = buildPresidioPointLightPool(ZONE_ID, 6, 5.5);

const ARCHIVE_CAMERA_NODES: readonly CameraNodeTransform[] = [
  {
    nodeId: "node_2a_entry_vestibule",
    position: [0.0, 1.65, 5.1],
    quaternion: quatFromYawPitch(0, -0.04),
    panBounds: {
      yaw: [-0.85, 0.85],
      pitch: [-0.35, 0.35],
    },
    neighbors: {
      north: "node_2a_harbor_relief_center",
      west: "node_2a_curator_desk_view",
      east: "node_2a_telegraph_exhibit_view",
    },
  },
  {
    nodeId: "node_2a_harbor_relief_center",
    position: [0.0, 1.65, 1.35],
    quaternion: quatFromYawPitch(0, -0.14),
    panBounds: {
      yaw: [-1.25, 1.25],
      pitch: [-0.45, 0.35],
    },
    neighbors: {
      south: "node_2a_entry_vestibule",
      west: "node_2a_curator_desk_view",
      east: "node_2a_telegraph_exhibit_view",
      north: "node_2a_ordnance_catalog_wall",
    },
  },
  {
    nodeId: "node_2a_curator_desk_view",
    position: [-2.85, 1.65, 1.1],
    quaternion: quatFromYawPitch(Math.PI / 2, -0.08),
    panBounds: {
      yaw: [-0.95, 0.95],
      pitch: [-0.4, 0.35],
    },
    neighbors: {
      east: "node_2a_harbor_relief_center",
      south: "node_2a_entry_vestibule",
      north: "node_2a_wigwag_flag_alcove",
    },
  },
  {
    nodeId: "node_2a_telegraph_exhibit_view",
    position: [2.85, 1.65, 0.95],
    quaternion: quatFromYawPitch(-Math.PI / 2, -0.1),
    panBounds: {
      yaw: [-0.95, 0.95],
      pitch: [-0.42, 0.35],
    },
    neighbors: {
      west: "node_2a_harbor_relief_center",
      south: "node_2a_entry_vestibule",
      north: "node_2a_battery_terrace_door",
    },
  },
  {
    nodeId: "node_2a_wigwag_flag_alcove",
    position: [-2.9, 1.65, -2.4],
    quaternion: quatFromYawPitch(0.45, -0.06),
    panBounds: {
      yaw: [-0.9, 0.9],
      pitch: [-0.35, 0.35],
    },
    neighbors: {
      south: "node_2a_curator_desk_view",
      east: "node_2a_ordnance_catalog_wall",
    },
  },
  {
    nodeId: "node_2a_ordnance_catalog_wall",
    position: [0.0, 1.65, -2.95],
    quaternion: quatFromYawPitch(0, -0.06),
    panBounds: {
      yaw: [-1.05, 1.05],
      pitch: [-0.38, 0.35],
    },
    neighbors: {
      south: "node_2a_harbor_relief_center",
      west: "node_2a_wigwag_flag_alcove",
      east: "node_2a_battery_terrace_door",
    },
  },
  {
    nodeId: "node_2a_battery_terrace_door",
    position: [2.95, 1.65, -2.65],
    quaternion: quatFromYawPitch(-0.38, -0.05),
    panBounds: {
      yaw: [-0.9, 0.9],
      pitch: [-0.35, 0.35],
    },
    neighbors: {
      south: "node_2a_telegraph_exhibit_view",
      west: "node_2a_ordnance_catalog_wall",
    },
  },
] as const;

const ARCHIVE_WALK_BOUNDS: WalkBoundsDefinition = {
  spawn: [0.0, 0.0, 4.4],
  floors: [
    {
      min: [-5.4, -0.05, -4.6],
      max: [5.4, 0.25, 5.8],
    },
  ],
  obstacles: [
    // Central 1864 San Francisco Harbor Relief Table
    {
      min: [-1.45, 0.0, -0.85],
      max: [1.45, 1.15, 0.85],
    },
    // Chief Curator's Mahogany Desk (flush to West Wall)
    {
      min: [-5.4, 0.0, 0.1],
      max: [-3.45, 1.1, 2.1],
    },
    // Signal Corps Telegraph Lightbox & Cipher Table (East Wall)
    {
      min: [3.45, 0.0, -0.2],
      max: [4.95, 1.2, 2.0],
    },
    // North Wall Mahogany Ordnance Card-Catalog Cabinet Bank
    {
      min: [-3.8, 0.0, -4.55],
      max: [2.1, 2.25, -3.8],
    },
    // Gold Rush Bullion Manifest & Wig-Wag Flag Display Cases
    {
      min: [-4.95, 0.0, -3.4],
      max: [-3.65, 1.85, -1.5],
    },
  ],
};

export const ARCHIVE_HOTSPOTS: readonly HotspotAnchor3D[] = [
  // Clues sourced in zone_2a_military_archive
  {
    hotspotId: "hotspot_2a_clue_wigwag_codeword_bastion",
    position: presidioFinds.tape.position,
    facing: { normal: [-1, 0, 0] },
    interactionRadiusMeters: 1.5,
    target: {
      kind: "clue",
      clueId: "clue_wigwag_codeword_bastion",
    },
    condition: {
      requiredFlags: ["solved_puzzle_07_wigwag_cipher"],
    },
  },
  {
    hotspotId: "hotspot_2a_clue_scorched_1907_archive_scans",
    position: presidioFinds.scan.position,
    facing: { normal: [1, 0, 0] },
    interactionRadiusMeters: 1.55,
    target: {
      kind: "clue",
      clueId: "clue_scorched_1907_archive_scans",
    },
    condition: {
      requiredFlags: ["solved_puzzle_07_wigwag_cipher"],
    },
  },

  // Items found in zone_2a_military_archive
  {
    hotspotId: "hotspot_2a_item_wigwag_cipher_disc",
    position: [-3.7, 0.88, 0.36],
    interactionRadiusMeters: 1.55,
    facing: { normal: [1, 0, 0] },
    target: {
      kind: "item",
      itemId: "item_wigwag_cipher_disc",
    },
    condition: {
      requiredFlags: ["met_tessa_sterling"],
    },
  },
  {
    hotspotId: "hotspot_2a_item_fort_point_ordnance_pass",
    position: [-3.7, 0.96, 1.5],
    interactionRadiusMeters: 1.55,
    facing: { normal: [1, 0, 0] },
    target: {
      kind: "item",
      itemId: "item_fort_point_ordnance_pass",
    },
    condition: {
      requiredFlags: ["solved_puzzle_07_wigwag_cipher"],
    },
  },
  {
    hotspotId: "hotspot_2a_item_crissy_field_ordnance_ledger_key",
    position: [-3.274, .545, 1.72],
    markerPosition: [-3.274, .545, 1.72],
    interactionRadiusMeters: 1.55,
    facing: { normal: [1, 0, 0] },
    target: {
      kind: "item",
      itemId: "item_crissy_field_ordnance_ledger_key",
    },
    condition: {
      requiredFlags: ["snoop_tessa_crissy_field_active"],
    },
  },

  // Diegetic Puzzle in zone_2a_military_archive
  {
    hotspotId: "hotspot_2a_puzzle_07_presidio_wigwag_cipher",
    position: [4.35, .976, 1.58],
    facing: { normal: [-1, 0, 0] },
    interactionRadiusMeters: 1.65,
    retireWhen: [{ requiredFlags: ["solved_puzzle_07_wigwag_cipher"] }],
    target: {
      kind: "puzzle",
      puzzleId: "puzzle_07_presidio_wigwag_cipher",
    },
    condition: {
      requiredFlags: ["met_tessa_sterling"],
      requiredItems: ["item_wigwag_cipher_disc", "item_ordnance_map_half_a"],
    },
  },

  // Dialogue Trees in zone_2a_military_archive — the three curator beats are mutually exclusive
  // so exactly one talk point is live at the curator's desk in every daytime story state.
  {
    hotspotId: "hotspot_2a_dialogue_act1_curator_interrogation",
    position: [-4.22, 1.35, 1.1],
    interactionRadiusMeters: 2.55,
    facing: { normal: [1, 0, 0] },
    target: {
      kind: "dialogue",
      treeId: "act1_presidio_tessa_interrogation",
    },
    condition: {
      timeOfDay: "day",
      forbiddenFlags: ["snoop_tessa_crissy_field_active", "act4_completed"],
    },
    retireWhen: [
      {
        requiredFlags: ["act2_started"],
      },
    ],
  },
  {
    hotspotId: "hotspot_2a_dialogue_act2_curator_followup",
    position: [-4.22, 1.35, 1.1],
    interactionRadiusMeters: 2.55,
    facing: { normal: [1, 0, 0] },
    target: {
      kind: "dialogue",
      treeId: "act2_presidio_tessa_fort_point_followup",
    },
    condition: {
      requiredFlags: ["act2_started"],
      forbiddenFlags: ["snoop_tessa_crissy_field_active", "act4_completed"],
      timeOfDay: "day",
    },
    retireWhen: [
      {
        requiredFlags: ["act4_started"],
        requiredClues: ["clue_lidar_planted_cufflink_proof"],
      },
    ],
  },
  {
    hotspotId: "hotspot_2a_dialogue_act4_bunker_snoop",
    position: [-4.22, 1.35, 1.1],
    interactionRadiusMeters: 2.55,
    facing: { normal: [1, 0, 0] },
    target: {
      kind: "dialogue",
      treeId: "tree_act4_presidio_bunker_snoop",
    },
    condition: {
      requiredFlags: ["act4_started"],
      requiredClues: ["clue_lidar_planted_cufflink_proof"],
      forbiddenFlags: ["snoop_tessa_crissy_field_active", "act4_completed"],
      timeOfDay: "day",
    },
  },
  {
    hotspotId: "hotspot_2a_dialogue_phone_cousins_act4",
    position: [-3.65, 1.0, 1.92],
    interactionRadiusMeters: 1.55,
    facing: { normal: [1, 0, 0] },
    target: {
      kind: "dialogue",
      treeId: "phone_cousins_act4_marina_gala_and_forensics",
    },
    condition: {
      requiredFlags: ["act4_started"],
    },
  },

  // Canonical Voiced Inspection Barks (matching exact bark.hotspotId values)
  {
    hotspotId: "hotspot_2a_1864_harbor_relief_table",
    position: [0, 1.158, .50],
    // Free-standing table: answer from every side.
    interactionRadiusMeters: 1.75,
    target: {
      kind: "bark",
      barkId: "bark_2a_harbor_relief_table",
    },
  },
  {
    hotspotId: "hotspot_2a_telegraph_lightbox",
    position: [4.10, .973, .60],
    facing: { normal: [-1, 0, 0] },
    interactionRadiusMeters: 1.5,
    target: {
      kind: "bark",
      barkId: "bark_2a_signal_corps_lightbox",
    },
    condition: {
      forbiddenFlags: ["solved_puzzle_07_wigwag_cipher"],
    },
  },
  {
    hotspotId: "hotspot_2a_tessa_locked_desk_drawer",
    position: [-3.43, 0.59, 1.72],
    markerPosition: [-3.4, 0.59, 1.72],
    interactionRadiusMeters: 1.55,
    facing: { normal: [1, 0, 0] },
    target: {
      kind: "bark",
      barkId: "bark_2a_locked_ordnance_drawer",
    },
    condition: {
      forbiddenFlags: ["snoop_tessa_crissy_field_active"],
    },
  },
  {
    hotspotId: "hotspot_2a_wigwag_flag_exhibit",
    position: [-3.61, 1.39, -2.42],
    facing: { normal: [1, 0, 0] },
    interactionRadiusMeters: 1.55,
    target: {
      kind: "bark",
      barkId: "bark_2a_wigwag_signal_flags_case",
    },
  },
  {
    hotspotId: "hotspot_2a_gold_rush_ledger_case",
    position: presidioFinds.manifest.position,
    facing: { normal: [0, 0, 1] },
    interactionRadiusMeters: 1.55,
    target: {
      kind: "exhibit",
      id: "presidio_shipping_manifest",
    },
  },

  // Walkable & Transit Zone Transitions
  {
    hotspotId: "hotspot_2a_transition_battery_overlook",
    position: [3.35, 1.1, -4.35],
    interactionRadiusMeters: 1.75,
    target: {
      kind: "transition",
      targetZoneId: "zone_2b_battery_overlook",
    },
  },
  {
    hotspotId: "hotspot_2a_transit_victorian_parlor",
    position: [-1.1, 1.1, 5.55],
    interactionRadiusMeters: 1.75,
    target: {
      kind: "transition",
      targetZoneId: "zone_1a_parlor",
    },
    condition: {
      requiredItems: ["item_sf_clipper_transit_pass"],
    },
  },
  {
    hotspotId: "hotspot_2a_transit_fort_courtyard",
    position: [0.0, 1.1, 5.55],
    interactionRadiusMeters: 1.75,
    target: {
      kind: "transition",
      targetZoneId: "zone_4a_fort_courtyard",
    },
  },
  {
    hotspotId: "hotspot_2a_transit_lagoon_pavilion",
    position: [1.1, 1.1, 5.55],
    interactionRadiusMeters: 1.75,
    target: {
      kind: "transition",
      targetZoneId: "zone_6a_lagoon_pavilion",
    },
    condition: {
      requiredItems: ["item_sf_clipper_transit_pass"],
    },
  },
] as const;

const ARCHIVE_GPU_DESCRIPTOR: ZoneGpuDescriptor = {
  mobile: {
    pointLights: POINT_LIGHT_POOL_6.slice(0, 2),
    nonInstancedTriangles: 5_834,
    nonInstancedDrawCalls: 48,
    instancedMeshes: [
      {
        meshId: "instanced_2a_mahogany_catalog_drawers",
        instanceCount: 36,
        trianglesPerInstance: 192,
        drawCalls: 1,
      },
      {
        meshId: "instanced_2a_ordnance_map_moldings",
        instanceCount: 14,
        trianglesPerInstance: 128,
        drawCalls: 1,
      },
      {
        meshId: "instanced_2a_brick_pilasters",
        instanceCount: 12,
        trianglesPerInstance: 180,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 0,
    shadowPassTrianglesPerLight: 0,
  },
  laptop: {
    pointLights: POINT_LIGHT_POOL_6.slice(0, 4),
    nonInstancedTriangles: 13_282,
    nonInstancedDrawCalls: 54,
    instancedMeshes: [
      {
        meshId: "instanced_2a_mahogany_catalog_drawers",
        instanceCount: 64,
        trianglesPerInstance: 300,
        drawCalls: 1,
      },
      {
        meshId: "instanced_2a_ordnance_map_moldings",
        instanceCount: 24,
        trianglesPerInstance: 180,
        drawCalls: 1,
      },
      {
        meshId: "instanced_2a_brick_pilasters",
        instanceCount: 16,
        trianglesPerInstance: 384,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 1,
    shadowPassTrianglesPerLight: 42_500,
  },
  ultra: {
    pointLights: POINT_LIGHT_POOL_6.slice(0, 6),
    nonInstancedTriangles: 29_610,
    nonInstancedDrawCalls: 61,
    instancedMeshes: [
      {
        meshId: "instanced_2a_mahogany_catalog_drawers",
        instanceCount: 96,
        trianglesPerInstance: 432,
        drawCalls: 1,
      },
      {
        meshId: "instanced_2a_ordnance_map_moldings",
        instanceCount: 32,
        trianglesPerInstance: 240,
        drawCalls: 1,
      },
      {
        meshId: "instanced_2a_brick_pilasters",
        instanceCount: 20,
        trianglesPerInstance: 912,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 2,
    shadowPassTrianglesPerLight: 95_808,
  },
};

export const zone2aMilitaryArchiveScene: ZoneSceneParts<"zone_2a_military_archive"> = {
  zoneId: ZONE_ID,
  cameraNodes: ARCHIVE_CAMERA_NODES,
  walkBounds: ARCHIVE_WALK_BOUNDS,
  hotspots: ARCHIVE_HOTSPOTS,
  Props: () => <PresidioFinds room="archive" />,
  propsGpu: presidioPropsGpu("archive"),
  gpu: ARCHIVE_GPU_DESCRIPTOR,
};
