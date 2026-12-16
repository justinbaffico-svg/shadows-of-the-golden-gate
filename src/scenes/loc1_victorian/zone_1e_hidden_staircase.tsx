import { findAnchor, FindCards, findCardsGpu } from "./FindCards.js";
import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { CameraNodeTransform, HotspotAnchor3D, WalkBoundsDefinition, ZoneSceneParts } from "../types.js";
import { buildVictorianPointLightPool, eulerToQuaternion } from "./kit.js";
import { SNOOP_BELL_NODE } from "../../data/finds/hawthorne-house.js";

const ZONE_ID = "zone_1e_hidden_staircase" as const;

const STAIRCASE_INSTANCED_MESHES = [
  {
    meshId: "Spiral timber stair treads",
    instanceCount: 22,
    trianglesPerInstance: 12,
    drawCalls: 1,
  },
  {
    meshId: "Exposed lath strips",
    instanceCount: 40,
    trianglesPerInstance: 12,
    drawCalls: 1,
  },
] as const;

const STAIRCASE_LIGHT_POOL = buildVictorianPointLightPool(ZONE_ID, 5);

export const zone1eHiddenStaircaseGpu: ZoneGpuDescriptor = {
  mobile: {
    pointLights: STAIRCASE_LIGHT_POOL.slice(0, 2),
    nonInstancedTriangles: 3_588,
    nonInstancedDrawCalls: 17,
    instancedMeshes: [...STAIRCASE_INSTANCED_MESHES],
    shadowCasterCount: 0,
    shadowPassTrianglesPerLight: 0,
  },
  laptop: {
    pointLights: STAIRCASE_LIGHT_POOL.slice(0, 3),
    nonInstancedTriangles: 7_180,
    nonInstancedDrawCalls: 23,
    instancedMeshes: [...STAIRCASE_INSTANCED_MESHES],
    shadowCasterCount: 1,
    shadowPassTrianglesPerLight: 8692,
  },
  ultra: {
    pointLights: STAIRCASE_LIGHT_POOL.slice(0, 5),
    nonInstancedTriangles: 11_132,
    nonInstancedDrawCalls: 29,
    instancedMeshes: [...STAIRCASE_INSTANCED_MESHES],
    shadowCasterCount: 1,
    shadowPassTrianglesPerLight: 17636,
  },
};

export const zone1eHiddenStaircaseCameraNodes: readonly CameraNodeTransform[] = [
  {
    nodeId: "staircase_parlor_threshold",
    position: [0.0, 1.62, 1.8],
    quaternion: eulerToQuaternion(0.0, 0.0, 0),
    panBounds: { yaw: [-0.85, 0.85], pitch: [-0.4, 0.45] },
    neighbors: {
      north: "staircase_lower_spiral",
      west: "staircase_secret_study_niche",
      east: "staircase_blueprint_closet",
    },
  },
  {
    nodeId: "staircase_lower_spiral",
    position: [-0.55, 1.65, 0.55],
    quaternion: eulerToQuaternion(0.08, 0.25, 0),
    panBounds: { yaw: [-1.2, 1.2], pitch: [-0.45, 0.5] },
    neighbors: {
      north: "staircase_mid_landing",
      south: "staircase_parlor_threshold",
      west: "staircase_secret_study_niche",
      east: "staircase_blueprint_closet",
    },
  },
  {
    nodeId: "staircase_mid_landing",
    position: [0.45, 2.25, -0.35],
    quaternion: eulerToQuaternion(-0.1, -0.35, 0),
    panBounds: { yaw: [-1.2, 1.2], pitch: [-0.5, 0.45] },
    neighbors: {
      south: "staircase_lower_spiral",
      west: "staircase_secret_study_niche",
      east: "staircase_dumbwaiter_access",
    },
  },
  {
    nodeId: "staircase_secret_study_niche",
    position: [-1.15, 1.58, -0.95],
    quaternion: eulerToQuaternion(-0.14, 0.85, 0),
    panBounds: { yaw: [-0.85, 0.85], pitch: [-0.45, 0.35] },
    neighbors: {
      east: "staircase_mid_landing",
      south: "staircase_lower_spiral",
    },
  },
  {
    nodeId: "staircase_dumbwaiter_access",
    position: [1.05, 1.65, -1.15],
    quaternion: eulerToQuaternion(-0.08, -0.95, 0),
    panBounds: { yaw: [-0.8, 0.8], pitch: [-0.45, 0.4] },
    neighbors: {
      west: "staircase_mid_landing",
      south: "staircase_blueprint_closet",
    },
  },
  {
    nodeId: "staircase_blueprint_closet",
    position: [1.05, 1.58, 0.95],
    quaternion: eulerToQuaternion(-0.12, -1.25, 0),
    panBounds: { yaw: [-0.85, 0.85], pitch: [-0.45, 0.35] },
    neighbors: {
      west: "staircase_lower_spiral",
      north: "staircase_dumbwaiter_access",
      south: "staircase_parlor_threshold",
    },
  },
];

export const zone1eHiddenStaircaseWalkBounds: WalkBoundsDefinition = {
  spawn: [0.0, 0.0, 1.8],
  floors: [
    {
      min: [-1.8, 0.0, -2.2],
      max: [1.8, 0.2, 2.2],
    },
  ],
  obstacles: [
    // Central Spiral Stair Newel Column
    {
      min: [-0.25, 0.0, -0.25],
      max: [0.25, 4.8, 0.25],
    },
    // Secret Study Niche Desk
    {
      min: [-1.75, 0.0, -1.6],
      max: [-0.85, 1.15, -0.6],
    },
    // Dumbwaiter Shaft & Call-Bell Housing
    {
      min: [0.85, 0.0, -1.8],
      max: [1.75, 3.8, -0.8],
    },
    // Locked Salvage Blueprint Closet
    {
      min: [0.8, 0.0, 0.5],
      max: [1.75, 2.2, 1.6],
    },
  ],
};

export const zone1eHiddenStaircaseHotspots: readonly HotspotAnchor3D[] = [
  // Clues
  {
    hotspotId: "hotspot_1e_clue_julian_salvage_pawn_receipt",
    ...findAnchor("clue_julian_salvage_pawn_receipt"),
    target: { kind: "clue", clueId: "clue_julian_salvage_pawn_receipt" },
    // Out once the bell has been rung, and still there after the snoop so the close-up can be reread.
    requiredNodeIds: [SNOOP_BELL_NODE],
  },
  {
    hotspotId: "hotspot_1e_clue_pythia_ai_archive_contract",
    ...findAnchor("clue_pythia_ai_archive_contract"),
    target: { kind: "clue", clueId: "clue_pythia_ai_archive_contract" },
    requiredNodeIds: [SNOOP_BELL_NODE],
  },

  // Items
  {
    hotspotId: "hotspot_1e_item_sf_clipper_transit_pass",
    ...findAnchor("item_sf_clipper_transit_pass"),
    target: { kind: "item", itemId: "item_sf_clipper_transit_pass" },
    condition: { requiredFlags: ["snoop_julian_cellar_active"] },
  },
  {
    hotspotId: "hotspot_1e_item_ordnance_map_half_a",
    ...findAnchor("clue_1864_ordnance_map_fragment"),
    target: { kind: "item", itemId: "item_ordnance_map_half_a" },
    condition: { requiredFlags: ["snoop_julian_cellar_active"] },
  },
  {
    hotspotId: "hotspot_1e_item_rolltop_desk_key",
    ...findAnchor("item_rolltop_desk_key"),
    target: { kind: "item", itemId: "item_rolltop_desk_key" },
    condition: { requiredFlags: ["snoop_julian_cellar_active"] },
  },

  // Inspection Barks
  {
    hotspotId: "hotspot_1e_spiral_servant_treads",
    position: [0.0, 1.35, 0.0],
    interactionRadiusMeters: 1.7,
    target: { kind: "bark", barkId: "bark_1e_spiral_redwood_treads" },
    // The level file references this anchor. Archive its spiral-stair narration while the level uses a straight flight.
    retireWhen: [{}],
  },
  {
    hotspotId: "hotspot_1e_eleanor_study_niche",
    // The brick wall cavity the line describes: the back of the parlor chimney stack, exposed in
    // the chamber wall, with the cedar tinware inside (glb ChamberCavityContents, same gate).
    // It sits clear of the niche desk, so it stays a point of interest through the snoop.
    position: [0.975, 1.20, 2.08],
    markerPosition: [0.975, 1.20, 2.08],
    facing: { normal: [0, 0, -1], halfAngleDeg: 60 },
    interactionRadiusMeters: 1.6,
    target: { kind: "bark", barkId: "bark_1e_eleanor_secret_niche" },
    condition: { requiredFlags: ["passage_1e_victorian_staircase_open"] },
  },
  {
    hotspotId: "hotspot_1e_dumbwaiter_call_bell",
    position: [.84, 1.42, -1.61],
    markerPosition: [.84, 1.42, -1.61],
    facing: { normal: [-1, 0, 0], halfAngleDeg: 60 },
    interactionRadiusMeters: 1.24,
    target: { kind: "bark", barkId: "bark_1e_dumbwaiter_bell_cord" },
    condition: { requiredFlags: ["passage_1e_victorian_staircase_open"], forbiddenFlags: ["snoop_julian_cellar_active", "snooped_julian_blueprint_closet"] },
  },
  {
    hotspotId: "hotspot_1e_julian_blueprint_hatch",
    // On the closet doors' upper louvers (glb), just in front of the door face (lx 1.386).
    position: [1.38, 1.69, 1.09],
    markerPosition: [1.38, 1.69, 1.09],
    facing: { normal: [-1, 0, 0], halfAngleDeg: 60 },
    interactionRadiusMeters: 1.28,
    target: { kind: "bark", barkId: "bark_1e_blueprint_closet_guarded" },
    condition: {
      forbiddenFlags: ["snoop_julian_cellar_active", "snooped_julian_blueprint_closet"],
    },
  },

  // Walkable Zone Transitions
  {
    hotspotId: "hotspot_1e_to_1a_parlor",
    position: [0.0, 1.35, 2.05],
    interactionRadiusMeters: 1.8,
    target: { kind: "transition", targetZoneId: "zone_1a_parlor" },
  },
  {
    hotspotId: "hotspot_1e_to_1d_cellar_workshop",
    position: [0.0, 0.65, -2.05],
    interactionRadiusMeters: 1.8,
    target: { kind: "transition", targetZoneId: "zone_1d_cellar_workshop" },
  },
];

export const zone1eHiddenStaircaseScene: ZoneSceneParts<"zone_1e_hidden_staircase"> = {
  zoneId: ZONE_ID,
  cameraNodes: zone1eHiddenStaircaseCameraNodes,
  walkBounds: zone1eHiddenStaircaseWalkBounds,
  hotspots: zone1eHiddenStaircaseHotspots,
  gpu: zone1eHiddenStaircaseGpu,
  Props: (props) => <FindCards zone="1e" {...props} />,
  propsGpu: findCardsGpu("1e"),
};
