import type { ReactElement } from "react";
import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { CameraNodeTransform, HotspotAnchor3D, WalkBoundsDefinition, ZoneSceneParts, ZoneSceneProps } from "../types.js";
import { makeCameraNode, makePointLightPoolEntries } from "./kit.js";
import { FOG_BELL_SNOOP_NODE, Pier43RadarChart, WharfFindCards, addGpu, wharfCardsGpu, wharfFindAnchor } from "./WharfFindCards.js";
import { WHARF_STORY_NODES } from "../../data/finds/wharf.js";

export const ZONE_ID = "zone_3b_pier43_boardwalk" as const;

const POINT_LIGHT_POOL = makePointLightPoolEntries(ZONE_ID, 6, 5.5);

export const ZONE_3B_CAMERA_NODES: readonly CameraNodeTransform[] = [
  makeCameraNode({
    nodeId: "node_3b_boardwalk_south_entry",
    position: [0, 1.7, 6.4],
    yawRad: 0,
    pitchRad: -0.03,
    neighbors: {
      north: "node_3b_boardwalk_center",
      west: "node_3b_chowder_matcha_counter",
      east: "node_3b_charter_boat_booth",
    },
  }),
  makeCameraNode({
    nodeId: "node_3b_boardwalk_center",
    position: [0, 1.72, 1.2],
    yawRad: 0,
    pitchRad: -0.02,
    neighbors: {
      south: "node_3b_boardwalk_south_entry",
      north: "node_3b_ferry_arch_overlook",
      west: "node_3b_chowder_matcha_counter",
      east: "node_3b_charter_boat_booth",
    },
  }),
  makeCameraNode({
    nodeId: "node_3b_chowder_matcha_counter",
    position: [-3.2, 1.68, -1.2],
    yawRad: 1.35,
    pitchRad: -0.04,
    neighbors: {
      east: "node_3b_boardwalk_center",
      south: "node_3b_boardwalk_south_entry",
      north: "node_3b_fog_bell_slip",
    },
  }),
  makeCameraNode({
    nodeId: "node_3b_charter_boat_booth",
    position: [1.1, 1.68, -1.2],
    yawRad: -1.34,
    pitchRad: -0.04,
    neighbors: {
      west: "node_3b_boardwalk_center",
      south: "node_3b_boardwalk_south_entry",
      north: "node_3b_alcatraz_telescope_rail",
    },
  }),
  makeCameraNode({
    nodeId: "node_3b_ferry_arch_overlook",
    position: [0, 1.75, -5.2],
    yawRad: 0,
    pitchRad: 0.04,
    neighbors: {
      south: "node_3b_boardwalk_center",
      west: "node_3b_fog_bell_slip",
      east: "node_3b_alcatraz_telescope_rail",
    },
  }),
  makeCameraNode({
    nodeId: "node_3b_fog_bell_slip",
    position: [-2.75, 1.7, -4.85],
    yawRad: 0.29,
    pitchRad: -0.02,
    neighbors: {
      east: "node_3b_ferry_arch_overlook",
      south: "node_3b_chowder_matcha_counter",
    },
  }),
  makeCameraNode({
    nodeId: "node_3b_alcatraz_telescope_rail",
    position: [2.8, 1.7, -5.4],
    yawRad: -0.35,
    pitchRad: -0.02,
    neighbors: {
      west: "node_3b_ferry_arch_overlook",
      south: "node_3b_charter_boat_booth",
    },
  }),
];

export const ZONE_3B_WALK_BOUNDS: WalkBoundsDefinition = {
  spawn: [0, 0, 6.0],
  floors: [
    {
      min: [-11.5, -0.2, -8.5],
      max: [11.5, 0.4, 8.5],
    },
  ],
  obstacles: [
    // Sourdough Chowder & Startup Matcha Counter
    {
      min: [-7.8, 0, -2.2],
      max: [-3.8, 2.2, 0.2],
    },
    // Charter Boat Booth
    {
      min: [4.2, 0, -3.2],
      max: [7.2, 2.9, -0.8],
    },
    // Pier 43 Ferry Arch West & East Pilasters
    {
      min: [-4.0, 0, -9.0],
      max: [-2.4, 5.8, -7.4],
    },
    {
      min: [2.4, 0, -9.0],
      max: [4.0, 5.8, -7.4],
    },
  ],
};

export const ZONE_3B_HOTSPOTS: readonly HotspotAnchor3D[] = [
  // Inspection Barks (matching src/data/scripts/act2/barks.ts hotspotIds 1:1)
  {
    hotspotId: "hotspot_3b_sea_lion_floats",
    position: [-6.8, 0.9, -7.2],
    interactionRadiusMeters: 2.4,
    target: { kind: "bark", barkId: "act2_bark_wharf_sea_lions" },
  },
  // The chowder stand, front to back: the deck-oven timer labels, the ticket rail, the snack rack, the cork board.
  {
    hotspotId: "hotspot_3b_sourdough_oven_timer",
    position: [-6.94, 1.52, -1.27],
    markerPosition: [-6.94, 1.52, -1.27],
    interactionRadiusMeters: 1.8,
    facing: { normal: [0, 0, 1], halfAngleDeg: 75 },
    target: { kind: "bark", barkId: "act2_bark_wharf_sourdough_timers" },
  },
  {
    hotspotId: "hotspot_3b_matcha_order_rail",
    position: [-5.81, 1.22, -0.5],
    markerPosition: [-5.81, 1.22, -0.5],
    interactionRadiusMeters: 1.8,
    facing: { normal: [0, 0, 1], halfAngleDeg: 75 },
    target: { kind: "bark", barkId: "act2_bark_wharf_startup_matcha_tickets" },
  },
  {
    hotspotId: "hotspot_3b_souvenir_snack_rack",
    position: [-4.2, 1.3, -0.75],
    markerPosition: [-4.2, 1.3, -0.75],
    interactionRadiusMeters: 1.75,
    facing: { normal: [0, 0, 1], halfAngleDeg: 75 },
    target: { kind: "bark", barkId: "act2_bark_wharf_coco_fog_snack_rack" },
  },
  {
    hotspotId: "hotspot_3b_staff_corkboard",
    position: [-6.92, 1.99, -0.59],
    markerPosition: [-6.92, 1.99, -0.59],
    interactionRadiusMeters: 1.8,
    facing: { normal: [0, 0, 1], halfAngleDeg: 75 },
    target: { kind: "bark", barkId: "act2_bark_wharf_temp_worker_note" },
  },
  {
    hotspotId: "hotspot_3b_alcatraz_telescope",
    position: [3.2, 1.38, -6.4],
    interactionRadiusMeters: 1.9,
    target: { kind: "bark", barkId: "act2_bark_wharf_harbor_telescope" },
  },
  // The stamped night-delivery plate on the fog-bell post (its painted close-up).
  {
    hotspotId: "hotspot_3b_pier43_fog_bell",
    ...wharfFindAnchor("wharf_fog_bell_delivery_post"),
    target: { kind: "exhibit", id: "wharf_fog_bell_delivery_post" },
  },
  // Act IV, at night with the striker from the vault: two slow strikes and one quick on the bell
  // itself draw the charter captain out onto the berth (act4_snoop_trigger_dante_fog_bell).
  {
    hotspotId: "hotspot_3b_fog_bell_night_ring",
    position: [-4.4, 1.8, -6.32],
    markerPosition: [-4.4, 1.8, -6.32],
    interactionRadiusMeters: 2.0,
    facing: { normal: [0.35, 0, 0.94], halfAngleDeg: 85 },
    condition: {
      requiredItems: ["item_pier43_fog_bell_mallet"],
      forbiddenFlags: ["snoop_dante_fog_bell_active", "snooped_dante_chandlery_office"],
      timeOfDay: "night",
    },
    requiredNodeIds: ["act4_phone_brothers_syndicate_history"],
    target: { kind: "exhibit", id: "wharf_fog_bell_delivery_post", recordsFlag: "snoop_dante_fog_bell_active" },
  },
  {
    hotspotId: "hotspot_3b_vintage_shipping_crate",
    position: [4.2, 0.75, -3.5],
    interactionRadiusMeters: 1.85,
    target: { kind: "bark", barkId: "act2_bark_wharf_white_squirrel_crate" },
  },

  // The dialogue anchors also place the standee. Keep the daytime shot beside the booth
  // and the Act V pose on the open slip deck in view of C9's fog-bell camera.
  {
    hotspotId: "hotspot_3b_dialogue_dante_act2",
    position: [3.35, 1.35, -1.72],
    interactionRadiusMeters: 2.2,
    target: { kind: "dialogue", treeId: "act2_wharf_dante_pier43" },
  },
  {
    hotspotId: "hotspot_3b_dialogue_dante_act5_alliance",
    position: [-3.55, 1.35, -7.6],
    interactionRadiusMeters: 2.2,
    condition: {
      requiredFlags: ["act5_started", "cleared_dante_via_lidar"],
    },
    target: { kind: "dialogue", treeId: "tree_act5_pier43_dante_alliance" },
  },

  // Diegetic Puzzles (#14: Chowder & Matcha Rush; #24: Midnight Radar Crossing secondary launch)
  {
    hotspotId: "hotspot_3b_puzzle_chowder_matcha_rush",
    position: [-5.5, 1.25, -1.1],
    interactionRadiusMeters: 2.0,
    facing: { normal: [0, 0, 1], halfAngleDeg: 75 },
    condition: {
      requiredFlags: ["met_dante_castellano"],
    },
    target: { kind: "puzzle", puzzleId: "puzzle_14_pier43_chowder_matcha_rush" },
  },
  {
    hotspotId: "hotspot_3b_puzzle_midnight_radar_launch",
    position: [8.2, 1.1, -8.2],
    markerPosition: [8.26, 0.96, -8.94],
    interactionRadiusMeters: 2.2,
    condition: {
      requiredFlags: ["dante_allied_for_alcatraz"],
    },
    target: { kind: "puzzle", puzzleId: "puzzle_24_midnight_bay_radar_navigation" },
  },

  // Inventory Items found in Zone 3B: glb story nodes on the counter tray (WharfCocoFogBar,
  // WharfQuarterRoll). The bar is free from the arrival; the roll is the lunch-rush prize.
  {
    hotspotId: "hotspot_3b_item_coco_fog_crisp_bar",
    ...wharfFindAnchor("item_coco_fog_crisp_bar"),
    target: { kind: "item", itemId: "item_coco_fog_crisp_bar" },
  },
  {
    hotspotId: "hotspot_3b_item_silver_wharf_quarters",
    ...wharfFindAnchor("item_silver_wharf_quarters"),
    target: { kind: "item", itemId: "item_silver_wharf_quarters" },
  },

  // The laminated shoal-and-radar chart the captain props on the charter easel in Act V.
  {
    hotspotId: "hotspot_3b_clue_bay_shoal_radar_vectors",
    ...wharfFindAnchor("clue_bay_shoal_radar_vectors"),
    target: { kind: "clue", clueId: "clue_bay_shoal_radar_vectors" },
  },

  // The chandlery's exterior door (relocated from inside the office): the brass deadbolt and the
  // frosted porthole are read from the pier, while the office is still bolted.
  {
    hotspotId: "hotspot_3b_chandlery_brass_deadbolt",
    position: [11.88, 1.58, -0.71],
    markerPosition: [11.78, 1.58, -0.71],
    interactionRadiusMeters: 1.85,
    facing: { normal: [-1, 0, 0], halfAngleDeg: 80 },
    retireWhen: WHARF_STORY_NODES.WharfChandleryDeadbolt.retireWhen,
    target: { kind: "bark", barkId: "act2_bark_chandlery_locked_door" },
  },
  {
    hotspotId: "hotspot_3b_frosted_porthole_window",
    position: [11.84, 2.03, 0.4],
    markerPosition: [11.78, 2.03, 0.4],
    interactionRadiusMeters: 2.0,
    facing: { normal: [-1, 0, 0], halfAngleDeg: 75 },
    target: { kind: "bark", barkId: "act2_bark_chandlery_porthole_peek" },
  },

  // Walkable & Transit Zone Transitions
  {
    hotspotId: "hotspot_3b_to_3a_cable_turnaround",
    position: [0, 1.1, 8.0],
    interactionRadiusMeters: 2.4,
    target: { kind: "transition", targetZoneId: "zone_3a_cable_turnaround" },
  },
  {
    hotspotId: "hotspot_3b_to_3c_penny_arcade",
    position: [-9.8, 1.1, 1.8],
    interactionRadiusMeters: 2.3,
    target: { kind: "transition", targetZoneId: "zone_3c_penny_arcade" },
  },
  // Double-bolted until the fog bell draws the captain onto the pier (`canEnterZone` agrees).
  {
    hotspotId: "hotspot_3b_to_3d_chandlery_office",
    position: [9.6, 1.1, 1.6],
    interactionRadiusMeters: 2.3,
    requiredNodeIds: [FOG_BELL_SNOOP_NODE],
    target: { kind: "transition", targetZoneId: "zone_3d_chandlery_office" },
  },
  {
    hotspotId: "hotspot_3b_transit_to_7a_alcatraz",
    position: [8.94, 0.9, -8.2],
    markerPosition: [8.94, 1.02, -8.94],
    interactionRadiusMeters: 2.4,
    condition: {
      requiredFlags: ["dante_allied_for_alcatraz", "solved_puzzle_24_midnight_radar"],
      timeOfDay: "night",
    },
    target: { kind: "transition", targetZoneId: "zone_7a_alcatraz_powerhouse" },
  },
];

export const ZONE_3B_GPU_DESCRIPTOR: ZoneGpuDescriptor = {
  mobile: {
    pointLights: POINT_LIGHT_POOL.slice(0, 2),
    nonInstancedTriangles: 3_007,
    nonInstancedDrawCalls: 45,
    instancedMeshes: [
      {
        meshId: "creosote_pier_pilings",
        instanceCount: 28,
        trianglesPerInstance: 140,
        drawCalls: 1,
      },
      {
        meshId: "sourdough_bread_bowls",
        instanceCount: 32,
        trianglesPerInstance: 216,
        drawCalls: 1,
      },
      {
        meshId: "string_light_bulbs",
        instanceCount: 48,
        trianglesPerInstance: 112,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 0,
    shadowPassTrianglesPerLight: 0,
  },
  laptop: {
    pointLights: POINT_LIGHT_POOL.slice(0, 4),
    nonInstancedTriangles: 4_017,
    nonInstancedDrawCalls: 48,
    instancedMeshes: [
      {
        meshId: "creosote_pier_pilings",
        instanceCount: 44,
        trianglesPerInstance: 360,
        drawCalls: 1,
      },
      {
        meshId: "sourdough_bread_bowls",
        instanceCount: 48,
        trianglesPerInstance: 416,
        drawCalls: 1,
      },
      {
        meshId: "string_light_bulbs",
        instanceCount: 72,
        trianglesPerInstance: 216,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 1,
    shadowPassTrianglesPerLight: 36_732,
  },
  ultra: {
    pointLights: POINT_LIGHT_POOL.slice(0, 6),
    nonInstancedTriangles: 4_539,
    nonInstancedDrawCalls: 51,
    instancedMeshes: [
      {
        meshId: "creosote_pier_pilings",
        instanceCount: 64,
        trianglesPerInstance: 728,
        drawCalls: 1,
      },
      {
        meshId: "sourdough_bread_bowls",
        instanceCount: 72,
        trianglesPerInstance: 748,
        drawCalls: 1,
      },
      {
        meshId: "string_light_bulbs",
        instanceCount: 96,
        trianglesPerInstance: 416,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 2,
    shadowPassTrianglesPerLight: 101_532,
  },
};

/** The radar chart on the charter easel (every tier) and the painted signs and boards (Laptop and Ultra). */
export function Zone3bPier43BoardwalkProps({ graphicsTier }: ZoneSceneProps): ReactElement {
  return <>
    <Pier43RadarChart />
    <WharfFindCards zone="3b" graphicsTier={graphicsTier} />
  </>;
}

const RADAR_CHART_GPU: ZoneGpuDescriptor["mobile"] = {
  pointLights: [], nonInstancedTriangles: 2, nonInstancedDrawCalls: 1,
  instancedMeshes: [], shadowCasterCount: 0, shadowPassTrianglesPerLight: 0,
};

export const zone3bPier43BoardwalkModule: ZoneSceneParts<"zone_3b_pier43_boardwalk"> = {
  zoneId: ZONE_ID,
  cameraNodes: ZONE_3B_CAMERA_NODES,
  walkBounds: ZONE_3B_WALK_BOUNDS,
  hotspots: ZONE_3B_HOTSPOTS,
  gpu: ZONE_3B_GPU_DESCRIPTOR,
  Props: Zone3bPier43BoardwalkProps,
  propsGpu: addGpu({ mobile: RADAR_CHART_GPU, laptop: RADAR_CHART_GPU, ultra: RADAR_CHART_GPU }, wharfCardsGpu("3b")),
};
