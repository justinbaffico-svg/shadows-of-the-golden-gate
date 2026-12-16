import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { CameraNodeTransform, HotspotAnchor3D, WalkBoundsDefinition, ZoneSceneParts } from "../types.js";
import { makeCameraNode, makePointLightPoolEntries } from "./kit.js";
import { Zone3cPennyArcadeProps, zone3cPennyArcadePropsGpu } from "./WharfOracle.js";
import { wharfFindAnchor } from "./WharfFindCards.js";

/** The Oracle's glass front (zone-local z -2.546): eye and throat markers sit just proud of it. */
const ORACLE_GLASS_Z = -2.54;
/** The Oracle's mahogany apron (collider face z -2.4): apron and drawer markers sit just proud of it. */
const ORACLE_FRONT: { normal: readonly [number, number, number]; halfAngleDeg: number } = { normal: [0, 0, 1], halfAngleDeg: 70 };

export const ZONE_ID = "zone_3c_penny_arcade" as const;

const POINT_LIGHT_POOL = makePointLightPoolEntries(ZONE_ID, 6, 5.5);

export const ZONE_3C_CAMERA_NODES: readonly CameraNodeTransform[] = [
  makeCameraNode({
    nodeId: "node_3c_arcade_door_entry",
    position: [0, 1.68, 6.2],
    yawRad: 0,
    pitchRad: -0.02,
    // No one-way step west to the calliope (it had no step back); the promenade reaches it.
    neighbors: {
      north: "node_3c_central_promenade",
      east: "node_3c_mutoscope_row",
    },
  }),
  makeCameraNode({
    nodeId: "node_3c_central_promenade",
    position: [0, 1.68, 1.8],
    yawRad: 0,
    pitchRad: -0.02,
    neighbors: {
      south: "node_3c_arcade_door_entry",
      north: "node_3c_oracle_booth_front",
      west: "node_3c_steam_calliope_alcove",
      east: "node_3c_mutoscope_row",
    },
  }),
  makeCameraNode({
    nodeId: "node_3c_oracle_booth_front",
    position: [0, 1.68, -1.2],
    yawRad: 0,
    pitchRad: 0.02,
    neighbors: {
      south: "node_3c_central_promenade",
      north: "node_3c_oracle_apron_closeup",
      west: "node_3c_steam_calliope_alcove",
      east: "node_3c_back_baseboard_conduit",
    },
  }),
  makeCameraNode({
    nodeId: "node_3c_oracle_apron_closeup",
    position: [0, 1.35, -2.0],
    yawRad: 0,
    pitchRad: -0.14,
    neighbors: {
      south: "node_3c_oracle_booth_front",
      east: "node_3c_back_baseboard_conduit",
    },
  }),
  makeCameraNode({
    nodeId: "node_3c_steam_calliope_alcove",
    position: [-3.2, 1.68, -2.2],
    yawRad: 1.25,
    pitchRad: -0.02,
    neighbors: {
      east: "node_3c_oracle_booth_front",
      south: "node_3c_central_promenade",
    },
  }),
  makeCameraNode({
    nodeId: "node_3c_mutoscope_row",
    position: [3.2, 1.68, -1.6],
    yawRad: -1.25,
    pitchRad: -0.04,
    neighbors: {
      west: "node_3c_central_promenade",
      north: "node_3c_back_baseboard_conduit",
      south: "node_3c_arcade_door_entry",
    },
  }),
  makeCameraNode({
    nodeId: "node_3c_back_baseboard_conduit",
    position: [3.8, 1.45, -0.4],
    yawRad: -1.1,
    pitchRad: -0.22,
    neighbors: {
      south: "node_3c_mutoscope_row",
      west: "node_3c_oracle_booth_front",
      // The step back to the apron close-up (which steps east to here).
      north: "node_3c_oracle_apron_closeup",
    },
  }),
];

export const ZONE_3C_WALK_BOUNDS: WalkBoundsDefinition = {
  spawn: [0, 0, 5.8],
  floors: [
    {
      min: [-7.8, -0.2, -7.8],
      max: [7.8, 0.4, 7.8],
    },
  ],
  obstacles: [
    // Centerpiece 1907 Golden Gate Oracle Booth
    {
      min: [-1.1, 0, -4.1],
      max: [1.1, 2.8, -2.3],
    },
    // 1903 Steam Calliope
    {
      min: [-6.3, 0, -3.3],
      max: [-4.1, 2.6, -1.7],
    },
    // 1905 Mutoscope Stand
    {
      min: [4.1, 0, -2.5],
      max: [5.5, 1.9, -1.1],
    },
  ],
};

export const ZONE_3C_HOTSPOTS: readonly HotspotAnchor3D[] = [
  // Act II Inspection Barks (matching src/data/scripts/act2/barks.ts hotspotIds 1:1)
  // The calliope's brass nameplate and the mutoscope's reel card, both on the aisle side.
  {
    hotspotId: "hotspot_3c_steam_calliope",
    position: [-5.2, 1.5, -1.92],
    markerPosition: [-5.2, 1.5, -1.92],
    interactionRadiusMeters: 2.0,
    facing: { normal: [0, 0, 1], halfAngleDeg: 80 },
    target: { kind: "bark", barkId: "act2_bark_arcade_calliope" },
  },
  {
    hotspotId: "hotspot_3c_cliff_house_mutoscope",
    position: [4.8, 1.45, -1.5],
    markerPosition: [4.8, 1.45, -1.5],
    interactionRadiusMeters: 1.9,
    facing: { normal: [0, 0, 1], halfAngleDeg: 80 },
    target: { kind: "bark", barkId: "act2_bark_arcade_mutoscope_reel" },
  },
  {
    hotspotId: "hotspot_3c_oracle_glass_eye",
    position: [-0.07, 1.95, -2.5],
    markerPosition: [-0.13, 1.964, ORACLE_GLASS_Z],
    interactionRadiusMeters: 1.75,
    facing: ORACLE_FRONT,
    condition: {
      requiredFlags: ["witnessed_oracle_cloned_voice"],
    },
    target: { kind: "bark", barkId: "act2_bark_arcade_oracle_pinhole_eye" },
  },
  // The new coax leaves the Oracle's back and runs along the floor to the north baseboard.
  {
    hotspotId: "hotspot_3c_floorboard_coax_cable",
    position: [6.8, 0.06, -4.13],
    markerPosition: [6.8, 0.06, -4.13],
    interactionRadiusMeters: 1.85,
    target: { kind: "bark", barkId: "act2_bark_arcade_spliced_conduit" },
  },

  // Act III Inspection Barks (matching src/data/scripts/act3/barks.ts hotspotIds 1:1)
  {
    hotspotId: "hotspot_oracle_left_eye_pinhole",
    position: [-0.08, 2.01, -2.48],
    markerPosition: [-0.065, 2.017, ORACLE_GLASS_Z],
    interactionRadiusMeters: 1.75,
    facing: ORACLE_FRONT,
    condition: {
      requiredFlags: ["finished_1907_throwback"],
      forbiddenFlags: ["solved_puzzle_18_hacked_oracle"],
    },
    target: { kind: "bark", barkId: "bark_act3_2026_arcade_pinhole_ir_glint" },
  },
  {
    hotspotId: "hotspot_oracle_brass_cam_housing",
    position: [0, 0.55, -2.38],
    markerPosition: [0, 0.55, -2.36],
    interactionRadiusMeters: 1.75,
    facing: ORACLE_FRONT,
    condition: {
      requiredFlags: ["finished_1907_throwback"],
    },
    target: { kind: "bark", barkId: "bark_act3_2026_arcade_1907_cam_spindles" },
  },
  {
    hotspotId: "hotspot_oracle_restored_fortune_slot",
    position: [0.35, 1.05, -2.39],
    markerPosition: [0.355, 1.037, -2.39],
    interactionRadiusMeters: 1.75,
    facing: ORACLE_FRONT,
    condition: {
      requiredFlags: ["solved_puzzle_18_hacked_oracle"],
    },
    target: { kind: "bark", barkId: "bark_act3_2026_arcade_restored_oracle" },
  },

  // Dialogue Trees in Zone 3C
  {
    hotspotId: "hotspot_3c_dialogue_oracle_and_otis_act2",
    position: [0, 1.5, -2.35],
    interactionRadiusMeters: 2.2,
    facing: { normal: [0, 0, 1], halfAngleDeg: 80 },
    target: { kind: "dialogue", treeId: "act2_penny_arcade_oracle_and_otis" },
  },
  {
    hotspotId: "hotspot_3c_dialogue_otis_1907_diary_act3",
    position: [-1.8, 1.4, -2.2],
    interactionRadiusMeters: 2.1,
    condition: {
      requiredFlags: ["finished_1907_throwback"],
    },
    target: { kind: "dialogue", treeId: "act3_otis_1907_diary_confrontation" },
  },
  {
    hotspotId: "hotspot_3c_dialogue_hacked_oracle_override_act3",
    position: [0.4, 1.45, -2.35],
    interactionRadiusMeters: 2.0,
    facing: { normal: [0, 0, 1], halfAngleDeg: 80 },
    condition: {
      requiredFlags: ["finished_1907_throwback"],
    },
    target: { kind: "dialogue", treeId: "act3_hacked_oracle_ai_override" },
  },

  // Diegetic Puzzle (#18: Hacked 1907 Cliff House Automaton: 'The Golden Gate Oracle')
  {
    hotspotId: "hotspot_3c_puzzle_hacked_golden_gate_oracle",
    position: [0, 0.95, -2.4],
    markerPosition: [0, 0.95, -2.412],
    interactionRadiusMeters: 2.0,
    facing: ORACLE_FRONT,
    condition: {
      requiredFlags: ["finished_1907_throwback"],
      requiredItems: ["item_otis_cabinet_hex_key", "item_infrared_prism_mirror"],
    },
    target: { kind: "puzzle", puzzleId: "puzzle_18_hacked_golden_gate_oracle" },
  },

  // Inventory Items found in Zone 3C: the hex key on the stool beside the Oracle (glb WharfOtisHexKey)
  // and the Sea-Cliff Ring in the velvet drawer Puzzle 18 springs open (WharfOracle).
  {
    hotspotId: "hotspot_3c_item_otis_cabinet_hex_key",
    ...wharfFindAnchor("item_otis_cabinet_hex_key"),
    target: { kind: "item", itemId: "item_otis_cabinet_hex_key" },
  },
  {
    hotspotId: "hotspot_3c_item_artifact_sea_cliff_ring",
    ...wharfFindAnchor("item_artifact_sea_cliff_ring"),
    target: { kind: "item", itemId: "item_artifact_sea_cliff_ring" },
  },

  // Clues in Zone 3C: the brass voice horn at her throat, the neural board beside the cam train.
  {
    hotspotId: "hotspot_3c_clue_automaton_cloned_voice",
    ...wharfFindAnchor("clue_automaton_cloned_voice_warning"),
    target: { kind: "clue", clueId: "clue_automaton_cloned_voice_warning" },
  },
  {
    hotspotId: "hotspot_3c_clue_oracle_edge_ai_board_serial",
    ...wharfFindAnchor("clue_oracle_edge_ai_board_serial"),
    target: { kind: "clue", clueId: "clue_oracle_edge_ai_board_serial" },
  },

  // Walkable Transition back to Pier 43 Boardwalk (Zone 3B)
  {
    hotspotId: "hotspot_3c_to_3b_pier43_boardwalk",
    position: [0, 1.1, 7.2],
    interactionRadiusMeters: 2.3,
    facing: { normal: [0, 0, -1], halfAngleDeg: 85 },
    target: { kind: "transition", targetZoneId: "zone_3b_pier43_boardwalk" },
  },
];

export const ZONE_3C_GPU_DESCRIPTOR: ZoneGpuDescriptor = {
  mobile: {
    pointLights: POINT_LIGHT_POOL.slice(0, 2),
    nonInstancedTriangles: 2_308,
    nonInstancedDrawCalls: 43,
    instancedMeshes: [
      {
        meshId: "mahogany_penny_arcade_cabinets",
        instanceCount: 16,
        trianglesPerInstance: 320,
        drawCalls: 1,
      },
      {
        meshId: "marquee_incandescent_bulbs",
        instanceCount: 48,
        trianglesPerInstance: 112,
        drawCalls: 1,
      },
      {
        meshId: "brass_coin_slots",
        instanceCount: 16,
        trianglesPerInstance: 104,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 0,
    shadowPassTrianglesPerLight: 0,
  },
  laptop: {
    pointLights: POINT_LIGHT_POOL.slice(0, 4),
    nonInstancedTriangles: 4_542,
    nonInstancedDrawCalls: 46,
    instancedMeshes: [
      {
        meshId: "mahogany_penny_arcade_cabinets",
        instanceCount: 24,
        trianglesPerInstance: 720,
        drawCalls: 1,
      },
      {
        meshId: "marquee_incandescent_bulbs",
        instanceCount: 72,
        trianglesPerInstance: 180,
        drawCalls: 1,
      },
      {
        meshId: "brass_coin_slots",
        instanceCount: 24,
        trianglesPerInstance: 252,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 1,
    shadowPassTrianglesPerLight: 24_896,
  },
  ultra: {
    pointLights: POINT_LIGHT_POOL.slice(0, 6),
    nonInstancedTriangles: 7_896,
    nonInstancedDrawCalls: 49,
    instancedMeshes: [
      {
        meshId: "mahogany_penny_arcade_cabinets",
        instanceCount: 32,
        trianglesPerInstance: 1_280,
        drawCalls: 1,
      },
      {
        meshId: "marquee_incandescent_bulbs",
        instanceCount: 112,
        trianglesPerInstance: 308,
        drawCalls: 1,
      },
      {
        meshId: "brass_coin_slots",
        instanceCount: 32,
        trianglesPerInstance: 416,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 2,
    shadowPassTrianglesPerLight: 56_816,
  },
};

export const zone3cPennyArcadeModule: ZoneSceneParts<"zone_3c_penny_arcade"> = {
  zoneId: ZONE_ID,
  cameraNodes: ZONE_3C_CAMERA_NODES,
  walkBounds: ZONE_3C_WALK_BOUNDS,
  hotspots: ZONE_3C_HOTSPOTS,
  gpu: ZONE_3C_GPU_DESCRIPTOR,
  // Level hosting (level_3_wharf): story-reactive props mounted under the zone origin.
  Props: Zone3cPennyArcadeProps,
  propsGpu: zone3cPennyArcadePropsGpu,
};
