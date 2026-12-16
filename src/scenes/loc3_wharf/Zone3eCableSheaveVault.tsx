import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { CameraNodeTransform, HotspotAnchor3D, WalkBoundsDefinition, ZoneSceneParts } from "../types.js";
import { makeCameraNode, makePointLightPoolEntries } from "./kit.js";
import { Zone3eCableSheaveVaultProps, zone3eCableSheaveVaultPropsGpu } from "./WharfStoryProps.js";
import { FOG_BELL_SNOOP_NODE, wharfFindAnchor } from "./WharfFindCards.js";

export const ZONE_ID = "zone_3e_cable_sheave_vault" as const;

const POINT_LIGHT_POOL = makePointLightPoolEntries(ZONE_ID, 6, 5.5);

export const ZONE_3E_CAMERA_NODES: readonly CameraNodeTransform[] = [
  makeCameraNode({
    nodeId: "node_3e_manhole_ladder_landing",
    position: [-1.6, 1.68, -5.8],
    yawRad: 3.14159,
    pitchRad: -0.06,
    neighbors: {
      south: "node_3e_sheave_gallery_center",
      west: "node_3e_600v_busbar_rack",
      east: "node_3e_hydraulic_tensioner_rig",
    },
  }),
  makeCameraNode({
    nodeId: "node_3e_sheave_gallery_center",
    position: [-0.2, 1.72, 0.8],
    yawRad: 0,
    pitchRad: -0.12,
    neighbors: {
      north: "node_3e_manhole_ladder_landing",
      west: "node_3e_600v_busbar_rack",
      east: "node_3e_hydraulic_tensioner_rig",
      south: "node_3e_tidal_slip_mooring",
    },
  }),
  makeCameraNode({
    nodeId: "node_3e_600v_busbar_rack",
    position: [-4.4, 1.65, -1.8],
    yawRad: 1.57,
    pitchRad: -0.02,
    neighbors: {
      east: "node_3e_sheave_gallery_center",
      north: "node_3e_manhole_ladder_landing",
      south: "node_3e_lora_wiretap_closeup",
    },
  }),
  makeCameraNode({
    nodeId: "node_3e_lora_wiretap_closeup",
    // 0.15 m east of the tensioner's collider, as the level markers place it.
    position: [-4.9, 1.42, -0.8],
    yawRad: 1.57,
    pitchRad: -0.06,
    // No one-way step east to the gallery centre (it had no step back); the busbar rack reaches it.
    neighbors: {
      north: "node_3e_600v_busbar_rack",
    },
  }),
  makeCameraNode({
    nodeId: "node_3e_hydraulic_tensioner_rig",
    position: [4.2, 1.65, -1.6],
    yawRad: -1.35,
    pitchRad: -0.08,
    neighbors: {
      west: "node_3e_sheave_gallery_center",
      north: "node_3e_manhole_ladder_landing",
      south: "node_3e_shanghai_trapdoor_ladder",
    },
  }),
  makeCameraNode({
    nodeId: "node_3e_tidal_slip_mooring",
    position: [1.8, 1.55, 3.4],
    yawRad: -2.6,
    pitchRad: -0.1,
    neighbors: {
      north: "node_3e_sheave_gallery_center",
      east: "node_3e_shanghai_trapdoor_ladder",
    },
  }),
  makeCameraNode({
    nodeId: "node_3e_shanghai_trapdoor_ladder",
    position: [4.6, 1.65, 2.8],
    yawRad: -1.85,
    pitchRad: 0.14,
    neighbors: {
      west: "node_3e_tidal_slip_mooring",
      north: "node_3e_hydraulic_tensioner_rig",
    },
  }),
];

export const ZONE_3E_WALK_BOUNDS: WalkBoundsDefinition = {
  spawn: [-1.5, 0, -5.6],
  floors: [
    {
      min: [-7.8, -0.2, -7.2],
      max: [7.8, 0.4, 3.8],
    },
  ],
  obstacles: [
    // Spinning 12-Foot Haulage Sheave A (West)
    {
      min: [-4.5, 0, -4.1],
      max: [-0.7, 1.5, -0.3],
    },
    // Spinning 12-Foot Haulage Sheave B (East)
    {
      min: [0.3, 0, -4.1],
      max: [4.1, 1.5, -0.3],
    },
    // 600V DC Copper Busbar & Relay Rack
    {
      min: [-6.8, 0, -3.5],
      max: [-5.4, 2.6, -0.1],
    },
  ],
};

export const ZONE_3E_HOTSPOTS: readonly HotspotAnchor3D[] = [
  // Inspection Barks (matching src/data/scripts/act2/barks.ts hotspotIds 1:1)
  {
    hotspotId: "hotspot_3e_twelve_foot_sheaves",
    position: [-0.2, 0.75, -2.2],
    interactionRadiusMeters: 2.3,
    target: { kind: "bark", barkId: "act2_bark_vault_spinning_sheaves" },
  },
  // The red-and-white danger sign on the busbar cage, until Puzzle 02 isolates the bus.
  {
    hotspotId: "hotspot_3e_600v_busbar_cage",
    position: [-5.28, 1.7, -1.8],
    markerPosition: [-5.28, 1.7, -1.8],
    interactionRadiusMeters: 1.9,
    facing: { normal: [1, 0, 0], halfAngleDeg: 75 },
    condition: {
      forbiddenFlags: ["solved_puzzle_02_substation_sheave"],
    },
    target: { kind: "bark", barkId: "act2_bark_vault_live_busbar_warning" },
  },
  // Bolted from the office side until the fog bell has drawn its owner out.
  {
    hotspotId: "hotspot_3e_tidal_slip_trapdoor",
    position: [5.2, 1.4, 3.5],
    interactionRadiusMeters: 2.1,
    retireWhen: [{ requiredFlags: ["snoop_dante_fog_bell_active"] }, { requiredFlags: ["snooped_dante_chandlery_office"] }],
    target: { kind: "bark", barkId: "act2_bark_vault_shanghai_trapdoor" },
  },

  // Diegetic Puzzle (#02: 600V Substation Sheave Tensioner). The midnight launch moors at Pier 43 (3b).
  {
    hotspotId: "hotspot_3e_puzzle_substation_sheave_tensioner",
    position: [-5.6, 1.45, -1.5],
    interactionRadiusMeters: 2.1,
    condition: {
      requiredFlags: ["passage_3e_wharf_sheave_vault_open"],
      requiredItems: ["item_otis_substation_wrench"],
    },
    target: { kind: "puzzle", puzzleId: "puzzle_02_substation_sheave_tensioner" },
  },

  // Inventory Items found in Zone 3E: glb story nodes there on arrival, handed over by Puzzle 02.
  {
    hotspotId: "hotspot_3e_item_rogue_lora_transceiver",
    ...wharfFindAnchor("item_rogue_lora_transceiver"),
    target: { kind: "item", itemId: "item_rogue_lora_transceiver" },
  },
  {
    hotspotId: "hotspot_3e_item_pier43_fog_bell_mallet",
    ...wharfFindAnchor("item_pier43_fog_bell_mallet"),
    target: { kind: "item", itemId: "item_pier43_fog_bell_mallet" },
  },

  // Clue in Zone 3E: the tap's clamp and splice on feeder #402-DC stay after the radio is unclipped.
  {
    hotspotId: "hotspot_3e_clue_substation_lora_wiretap",
    ...wharfFindAnchor("clue_substation_lora_wiretap"),
    target: { kind: "clue", clueId: "clue_substation_lora_wiretap" },
  },

  // Walkable & Transit Zone Transitions
  {
    hotspotId: "hotspot_3e_to_3a_cable_turnaround_hatch",
    position: [-1.8, 1.8, -6.4],
    interactionRadiusMeters: 2.1,
    target: { kind: "transition", targetZoneId: "zone_3a_cable_turnaround" },
  },
  // Up the stair to the chandlery: bolted until the fog-bell snoop (`canEnterZone` agrees).
  {
    hotspotId: "hotspot_3e_to_3d_chandlery_office_trapdoor",
    position: [5.4, 1.8, 3.6],
    interactionRadiusMeters: 2.1,
    requiredNodeIds: [FOG_BELL_SNOOP_NODE],
    target: { kind: "transition", targetZoneId: "zone_3d_chandlery_office" },
  },
];

export const ZONE_3E_GPU_DESCRIPTOR: ZoneGpuDescriptor = {
  mobile: {
    pointLights: POINT_LIGHT_POOL.slice(0, 2),
    nonInstancedTriangles: 1_378,
    nonInstancedDrawCalls: 27,
    instancedMeshes: [
      {
        meshId: "idler_pulley_sheaves",
        instanceCount: 16,
        trianglesPerInstance: 180,
        drawCalls: 1,
      },
      {
        meshId: "600v_porcelain_busbar_standoffs",
        instanceCount: 32,
        trianglesPerInstance: 120,
        drawCalls: 1,
      },
      {
        meshId: "granite_vault_blocks",
        instanceCount: 64,
        trianglesPerInstance: 104,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 0,
    shadowPassTrianglesPerLight: 0,
  },
  laptop: {
    pointLights: POINT_LIGHT_POOL.slice(0, 4),
    nonInstancedTriangles: 2_956,
    nonInstancedDrawCalls: 30,
    instancedMeshes: [
      {
        meshId: "idler_pulley_sheaves",
        instanceCount: 24,
        trianglesPerInstance: 392,
        drawCalls: 1,
      },
      {
        meshId: "600v_porcelain_busbar_standoffs",
        instanceCount: 48,
        trianglesPerInstance: 252,
        drawCalls: 1,
      },
      {
        meshId: "granite_vault_blocks",
        instanceCount: 96,
        trianglesPerInstance: 188,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 1,
    shadowPassTrianglesPerLight: 21_864,
  },
  ultra: {
    pointLights: POINT_LIGHT_POOL.slice(0, 6),
    nonInstancedTriangles: 5_398,
    nonInstancedDrawCalls: 33,
    instancedMeshes: [
      {
        meshId: "idler_pulley_sheaves",
        instanceCount: 32,
        trianglesPerInstance: 880,
        drawCalls: 1,
      },
      {
        meshId: "600v_porcelain_busbar_standoffs",
        instanceCount: 64,
        trianglesPerInstance: 432,
        drawCalls: 1,
      },
      {
        meshId: "granite_vault_blocks",
        instanceCount: 144,
        trianglesPerInstance: 332,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 2,
    shadowPassTrianglesPerLight: 56_232,
  },
};

export const zone3eCableSheaveVaultModule: ZoneSceneParts<"zone_3e_cable_sheave_vault"> = {
  zoneId: ZONE_ID,
  cameraNodes: ZONE_3E_CAMERA_NODES,
  walkBounds: ZONE_3E_WALK_BOUNDS,
  hotspots: ZONE_3E_HOTSPOTS,
  gpu: ZONE_3E_GPU_DESCRIPTOR,
  // Level hosting (level_3_wharf): story-reactive props mounted under the zone origin.
  Props: Zone3eCableSheaveVaultProps,
  propsGpu: zone3eCableSheaveVaultPropsGpu,
};
