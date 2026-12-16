import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { CameraNodeTransform, HotspotAnchor3D, WalkBoundsDefinition, ZoneSceneParts } from "../types.js";
import { makeCameraNode, makePointLightPoolEntries } from "./kit.js";
import { WharfFindCards, wharfCardsGpu, wharfFindAnchor } from "./WharfFindCards.js";
import type { ZoneSceneProps } from "../types.js";
import type { ReactElement } from "react";

export const ZONE_ID = "zone_3a_cable_turnaround" as const;

const POINT_LIGHT_POOL = makePointLightPoolEntries(ZONE_ID, 6, 5.5);

export const ZONE_3A_CAMERA_NODES: readonly CameraNodeTransform[] = [
  makeCameraNode({
    nodeId: "node_3a_plaza_entry",
    position: [0, 1.7, 6.2],
    yawRad: 0,
    pitchRad: -0.04,
    neighbors: {
      north: "node_3a_turntable_center",
      east: "node_3a_manhole_hatch",
      west: "node_3a_tool_bench",
    },
  }),
  makeCameraNode({
    nodeId: "node_3a_turntable_center",
    position: [0, 1.75, 3.4],
    yawRad: 0,
    pitchRad: -0.02,
    neighbors: {
      south: "node_3a_plaza_entry",
      north: "node_3a_boardwalk_promenade",
      east: "node_3a_gripman_kiosk",
      west: "node_3a_tool_bench",
    },
  }),
  makeCameraNode({
    nodeId: "node_3a_gripman_kiosk",
    position: [3.2, 1.7, -0.8],
    yawRad: -1.15,
    pitchRad: -0.03,
    neighbors: {
      west: "node_3a_turntable_center",
      south: "node_3a_manhole_hatch",
      north: "node_3a_boardwalk_promenade",
    },
  }),
  makeCameraNode({
    nodeId: "node_3a_tool_bench",
    position: [-3.4, 1.7, -1.2],
    yawRad: 1.15,
    pitchRad: -0.05,
    neighbors: {
      east: "node_3a_turntable_center",
      south: "node_3a_plaza_entry",
    },
  }),
  makeCameraNode({
    nodeId: "node_3a_manhole_hatch",
    position: [2.8, 1.65, 4.8],
    yawRad: -0.65,
    pitchRad: -0.18,
    neighbors: {
      north: "node_3a_gripman_kiosk",
      west: "node_3a_plaza_entry",
    },
  }),
  makeCameraNode({
    nodeId: "node_3a_boardwalk_promenade",
    position: [0, 1.75, -5.2],
    yawRad: 3.14159,
    pitchRad: -0.03,
    neighbors: {
      south: "node_3a_turntable_center",
      east: "node_3a_gripman_kiosk",
    },
  }),
];

export const ZONE_3A_WALK_BOUNDS: WalkBoundsDefinition = {
  spawn: [0, 0, 5.4],
  floors: [
    {
      min: [-10.5, -0.2, -9.5],
      max: [10.5, 0.4, 9.5],
    },
  ],
  obstacles: [
    // Powell-Hyde Cable Car & Turntable Center Ring
    {
      min: [-2.6, 0, -3.5],
      max: [2.6, 2.8, 3.5],
    },
    // Gripman Kiosk & Bell Rhythm Trainer Rig
    {
      min: [3.6, 0, -3.6],
      max: [7.4, 3.5, 0.2],
    },
    // Mechanic's Tool Bench
    {
      min: [-6.8, 0, -3.0],
      max: [-4.0, 1.5, -1.4],
    },
  ],
};

export const ZONE_3A_HOTSPOTS: readonly HotspotAnchor3D[] = [
  // Inspection Barks (matching src/data/scripts/act2/barks.ts hotspotIds 1:1)
  {
    hotspotId: "hotspot_3a_powell_hyde_turntable",
    position: [0, 0.45, 2.6],
    interactionRadiusMeters: 2.2,
    target: { kind: "bark", barkId: "act2_bark_turnaround_turntable" },
  },
  // The stack of sugar-pine brake blocks on the bench front (glb tool_bench_kit).
  {
    hotspotId: "hotspot_3a_grip_workbench",
    position: [-5.2, 1.13, -1.76],
    markerPosition: [-5.2, 1.13, -1.76],
    interactionRadiusMeters: 1.8,
    facing: { normal: [1, 0, 0], halfAngleDeg: 75 },
    target: { kind: "bark", barkId: "act2_bark_turnaround_pine_brake_blocks" },
  },
  {
    hotspotId: "hotspot_3a_substation_manhole_hatch",
    position: [3.8, 0.15, 4.2],
    interactionRadiusMeters: 1.75,
    condition: {
      forbiddenFlags: ["passage_3e_wharf_sheave_vault_open"],
    },
    target: { kind: "bark", barkId: "act2_bark_turnaround_locked_manhole" },
  },
  // The champion's plaque hung over the prize case, read from the plaza (its painted close-up).
  {
    hotspotId: "hotspot_3a_bell_contest_plaque",
    ...wharfFindAnchor("wharf_bell_contest_plaque"),
    target: { kind: "exhibit", id: "wharf_bell_contest_plaque" },
  },
  {
    hotspotId: "hotspot_3a_hyde_street_crossing",
    position: [-4.2, 1.1, 4.4],
    interactionRadiusMeters: 2.2,
    target: { kind: "bark", barkId: "act2_bark_turnaround_wayfarer_stall" },
  },

  // Suspect Dialogue Tree
  {
    hotspotId: "hotspot_3a_dialogue_otis_turnaround",
    position: [4.3, 1.35, -1.6],
    interactionRadiusMeters: 2.2,
    facing: { normal: [-1, 0, 0], halfAngleDeg: 85 },
    target: { kind: "dialogue", treeId: "act2_turnaround_otis_and_bell_rig" },
  },

  // The gripman's oil-stained log, open at the feeder switching schedule (glb WharfOtisJournal).
  {
    hotspotId: "hotspot_3a_otis_substation_journal",
    ...wharfFindAnchor("wharf_substation_wire_schedule"),
    target: { kind: "exhibit", id: "wharf_substation_wire_schedule" },
  },

  // Diegetic Puzzle (#03: Authentic SF Cable Car Bell Rhythm Challenge)
  {
    hotspotId: "hotspot_3a_puzzle_cable_bell_rhythm",
    position: [3.7, 1.42, -0.7],
    interactionRadiusMeters: 1.9,
    condition: {
      requiredFlags: ["met_otis_kowalski"],
    },
    target: { kind: "puzzle", puzzleId: "puzzle_03_cable_car_bell_rhythm" },
  },

  // Inventory Items found in Zone 3A: glb story nodes staged before Puzzle 03 hands them over.
  {
    hotspotId: "hotspot_3a_item_substation_wrench",
    ...wharfFindAnchor("item_otis_substation_wrench"),
    target: { kind: "item", itemId: "item_otis_substation_wrench" },
  },
  {
    hotspotId: "hotspot_3a_item_brass_bell_charm",
    ...wharfFindAnchor("item_brass_bell_charm"),
    target: { kind: "item", itemId: "item_brass_bell_charm" },
  },

  // Walkable & Transit Zone Transitions
  {
    hotspotId: "hotspot_3a_to_3b_pier43_boardwalk",
    position: [0, 1.1, -8.4],
    interactionRadiusMeters: 2.5,
    target: { kind: "transition", targetZoneId: "zone_3b_pier43_boardwalk" },
  },
  {
    hotspotId: "hotspot_3a_to_3e_sheave_vault",
    position: [3.8, 0.25, 4.2],
    interactionRadiusMeters: 1.85,
    condition: {
      requiredFlags: ["passage_3e_wharf_sheave_vault_open"],
    },
    target: { kind: "transition", targetZoneId: "zone_3e_cable_sheave_vault" },
  },
  {
    hotspotId: "hotspot_3a_transit_to_1a_parlor",
    position: [-1.8, 1.2, 7.6],
    interactionRadiusMeters: 2.4,
    condition: {
      requiredItems: ["item_sf_clipper_transit_pass"],
    },
    target: { kind: "transition", targetZoneId: "zone_1a_parlor" },
  },
];

export const ZONE_3A_GPU_DESCRIPTOR: ZoneGpuDescriptor = {
  mobile: {
    pointLights: POINT_LIGHT_POOL.slice(0, 2),
    nonInstancedTriangles: 2_479,
    nonInstancedDrawCalls: 37,
    instancedMeshes: [
      {
        meshId: "turntable_timber_planks",
        instanceCount: 36,
        trianglesPerInstance: 124,
        drawCalls: 1,
      },
      {
        meshId: "cobblestone_setts",
        instanceCount: 64,
        trianglesPerInstance: 104,
        drawCalls: 1,
      },
      {
        meshId: "cast_iron_track_yokes",
        instanceCount: 24,
        trianglesPerInstance: 224,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 0,
    shadowPassTrianglesPerLight: 0,
  },
  laptop: {
    pointLights: POINT_LIGHT_POOL.slice(0, 4),
    nonInstancedTriangles: 3_417,
    nonInstancedDrawCalls: 40,
    instancedMeshes: [
      {
        meshId: "turntable_timber_planks",
        instanceCount: 48,
        trianglesPerInstance: 272,
        drawCalls: 1,
      },
      {
        meshId: "cobblestone_setts",
        instanceCount: 96,
        trianglesPerInstance: 220,
        drawCalls: 1,
      },
      {
        meshId: "cast_iron_track_yokes",
        instanceCount: 36,
        trianglesPerInstance: 480,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 1,
    shadowPassTrianglesPerLight: 30_936,
  },
  ultra: {
    pointLights: POINT_LIGHT_POOL.slice(0, 6),
    nonInstancedTriangles: 3_955,
    nonInstancedDrawCalls: 43,
    instancedMeshes: [
      {
        meshId: "turntable_timber_planks",
        instanceCount: 64,
        trianglesPerInstance: 536,
        drawCalls: 1,
      },
      {
        meshId: "cobblestone_setts",
        instanceCount: 144,
        trianglesPerInstance: 336,
        drawCalls: 1,
      },
      {
        meshId: "cast_iron_track_yokes",
        instanceCount: 48,
        trianglesPerInstance: 896,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 2,
    shadowPassTrianglesPerLight: 78_088,
  },
};

/** The painted plaque, hatch collar, journal pages and street fascia (Laptop and Ultra). */
export function Zone3aCableTurnaroundProps({ graphicsTier }: ZoneSceneProps): ReactElement {
  return <WharfFindCards zone="3a" graphicsTier={graphicsTier} />;
}

export const zone3aCableTurnaroundModule: ZoneSceneParts<"zone_3a_cable_turnaround"> = {
  zoneId: ZONE_ID,
  cameraNodes: ZONE_3A_CAMERA_NODES,
  walkBounds: ZONE_3A_WALK_BOUNDS,
  hotspots: ZONE_3A_HOTSPOTS,
  gpu: ZONE_3A_GPU_DESCRIPTOR,
  // Level hosting (level_3_wharf): the painted cards, mounted under the zone origin.
  Props: Zone3aCableTurnaroundProps,
  propsGpu: wharfCardsGpu("3a"),
};
