import "@react-three/fiber";
import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { CameraNodeTransform, HotspotAnchor3D, WalkBoundsDefinition, ZoneSceneParts } from "../types.js";
import { buildFortPointLightPool, makeLookAtQuaternion } from "./kit.js";
import { FORT_FINDS, MAGAZINE_ESCAPED, RING_NODE } from "../../data/finds/fort-point.js";
import { Zone4bStoryProps, zone4bStoryPropsGpu } from "./FortStoryProps.js";

export const LIGHT_POOL_4B = buildFortPointLightPool("zone_4b_powder_magazine", 6, 5.5);

export const ZONE_4B_GPU_DESCRIPTOR: ZoneGpuDescriptor = {
  mobile: {
    pointLights: LIGHT_POOL_4B.slice(0, 2),
    nonInstancedTriangles: 836,
    nonInstancedDrawCalls: 23,
    instancedMeshes: [
      {
        meshId: "fort_4b_barrel_vault_brick_courses",
        instanceCount: 28,
        trianglesPerInstance: 368,
        drawCalls: 1,
      },
      {
        meshId: "fort_4b_iron_munition_grate_bars",
        instanceCount: 36,
        trianglesPerInstance: 120,
        drawCalls: 1,
      },
      {
        meshId: "fort_4b_copper_hooped_powder_kegs",
        instanceCount: 24,
        trianglesPerInstance: 160,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 0,
    shadowPassTrianglesPerLight: 0,
  },
  laptop: {
    pointLights: LIGHT_POOL_4B.slice(0, 4),
    nonInstancedTriangles: 1_076,
    nonInstancedDrawCalls: 27,
    instancedMeshes: [
      {
        meshId: "fort_4b_barrel_vault_brick_courses",
        instanceCount: 42,
        trianglesPerInstance: 368,
        drawCalls: 1,
      },
      {
        meshId: "fort_4b_iron_munition_grate_bars",
        instanceCount: 48,
        trianglesPerInstance: 120,
        drawCalls: 1,
      },
      {
        meshId: "fort_4b_copper_hooped_powder_kegs",
        instanceCount: 36,
        trianglesPerInstance: 160,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 1,
    shadowPassTrianglesPerLight: 28_052,
  },
  ultra: {
    pointLights: LIGHT_POOL_4B.slice(0, 6),
    nonInstancedTriangles: 1_316,
    nonInstancedDrawCalls: 31,
    instancedMeshes: [
      {
        meshId: "fort_4b_barrel_vault_brick_courses",
        instanceCount: 64,
        trianglesPerInstance: 368,
        drawCalls: 1,
      },
      {
        meshId: "fort_4b_iron_munition_grate_bars",
        instanceCount: 64,
        trianglesPerInstance: 120,
        drawCalls: 1,
      },
      {
        meshId: "fort_4b_copper_hooped_powder_kegs",
        instanceCount: 48,
        trianglesPerInstance: 160,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 2,
    shadowPassTrianglesPerLight: 40_228,
  },
};

export const ZONE_4B_CAMERA_NODES: readonly CameraNodeTransform[] = [
  {
    nodeId: "node_4b_casemate_tier2_gallery",
    position: [0, 1.68, 5.2],
    quaternion: makeLookAtQuaternion([0, 1.68, 5.2], [0, 1.6, -2.4]),
    panBounds: {
      yaw: [-1.15, 1.15],
      pitch: [-0.45, 0.55],
    },
    neighbors: {
      north: "node_4b_magazine_iron_grate",
      west: "node_4b_spiral_stair_landing",
      east: "node_4b_saltpetre_barrel_vault",
    },
  },
  {
    nodeId: "node_4b_spiral_stair_landing",
    position: [-5.4, 1.68, 3.6],
    quaternion: makeLookAtQuaternion([-5.4, 1.68, 3.6], [-6.8, 1.8, 5.8]),
    panBounds: {
      yaw: [-1.05, 1.05],
      pitch: [-0.45, 0.6],
    },
    neighbors: {
      east: "node_4b_casemate_tier2_gallery",
      north: "node_4b_magazine_iron_grate",
    },
  },
  {
    nodeId: "node_4b_magazine_iron_grate",
    position: [0, 1.68, -0.6],
    quaternion: makeLookAtQuaternion([0, 1.68, -0.6], [0, 1.6, -3.5]),
    panBounds: {
      yaw: [-1.2, 1.2],
      pitch: [-0.45, 0.65],
    },
    neighbors: {
      south: "node_4b_casemate_tier2_gallery",
      west: "node_4b_copper_ordnance_bench",
      east: "node_4b_saltpetre_barrel_vault",
      north: "node_4b_ventilation_embrasure",
    },
  },
  {
    nodeId: "node_4b_copper_ordnance_bench",
    position: [-2.4, 1.68, -4.2],
    quaternion: makeLookAtQuaternion([-2.4, 1.68, -4.2], [-3.2, 1.1, -5.2]),
    panBounds: {
      yaw: [-1.1, 1.1],
      pitch: [-0.5, 0.55],
    },
    neighbors: {
      south: "node_4b_magazine_iron_grate",
      east: "node_4b_ventilation_embrasure",
    },
  },
  {
    nodeId: "node_4b_ventilation_embrasure",
    position: [0, 1.68, -3.8],
    quaternion: makeLookAtQuaternion([0, 1.68, -3.8], [0, 3.2, -2.4]),
    panBounds: {
      yaw: [-1.15, 1.15],
      pitch: [-0.4, 0.75],
    },
    neighbors: {
      south: "node_4b_magazine_iron_grate",
      west: "node_4b_copper_ordnance_bench",
      east: "node_4b_saltpetre_barrel_vault",
    },
  },
  {
    nodeId: "node_4b_saltpetre_barrel_vault",
    position: [3.2, 1.68, -1.2],
    quaternion: makeLookAtQuaternion([3.2, 1.68, -1.2], [5.2, 2.1, -3.4]),
    panBounds: {
      yaw: [-1.1, 1.1],
      pitch: [-0.45, 0.6],
    },
    neighbors: {
      west: "node_4b_magazine_iron_grate",
      south: "node_4b_casemate_tier2_gallery",
      north: "node_4b_ventilation_embrasure",
    },
  },
];

export const ZONE_4B_WALK_BOUNDS: WalkBoundsDefinition = {
  spawn: [0, 0, 5.2],
  floors: [
    {
      min: [-8.5, -0.2, -8.5],
      max: [8.5, 0.5, 8.5],
    },
  ],
  obstacles: [
    // Copper-lined cartridge & ordnance workbench
    {
      min: [-3.9, 0, -6.2],
      max: [-1.8, 1.1, -3.8],
    },
    // West & East powder keg storage racks
    {
      min: [-5.6, 0, -6.4],
      max: [-4.0, 2.2, -1.0],
    },
    {
      min: [4.0, 0, -6.4],
      max: [5.6, 2.2, -1.0],
    },
    // Iron munition grate cheek piers
    {
      min: [-6.5, 0, -2.65],
      max: [-1.8, 3.5, -2.15],
    },
    {
      min: [1.8, 0, -2.65],
      max: [6.5, 3.5, -2.15],
    },
  ],
};

export const ZONE_4B_HOTSPOTS: readonly HotspotAnchor3D[] = [
  // The cross wall (z -2.15 to -2.65) splits the hall (north, z > -2.15) from the magazine
  // chamber (bench and kegs, z < -2.65). Its arch is shut by the React grate leaves at z -1.97
  // and, while the trap holds, by the solid of DOOR_magazine_grate_4b (level-driver story door).
  // The ambush is heard at the grate from inside the chamber, and only once the ring is claimed
  // (act2_fort_018 is spoken as the grate slams: never before the trap).
  {
    hotspotId: "hotspot_4b_dialogue_magazine_ambush",
    position: [0, 1.5, -2.05],
    markerPosition: [0, 1.5, -2.05],
    facing: { normal: [0, 0, -1] },
    interactionRadiusMeters: 2.3,
    target: {
      kind: "dialogue",
      treeId: "act2_fort_point_powder_magazine_ambush",
    },
    condition: {
      forbiddenFlags: ["trapped_in_fort_point_magazine", "escaped_fort_point_magazine"],
    },
    requiredNodeIds: [RING_NODE],
  },
  // Items found in Zone 4B
  // The escape rig on the copper bench (glb FortMagazineRigKit): pulley and hook under this point.
  {
    hotspotId: "hotspot_4b_item_civil_war_ramrod_hook_kit",
    position: [-2.55, 1.02, -4.72],
    markerPosition: [-2.55, 1.02, -4.72],
    facing: { normal: [0, 0, 1] },
    interactionRadiusMeters: 2.1,
    target: {
      kind: "item",
      itemId: "item_civil_war_ramrod_hook_kit",
    },
    condition: {
      requiredItems: ["item_artifact_bastion_ring"],
      forbiddenFlags: ["escaped_fort_point_magazine"],
    },
    requiredNodeIds: FORT_FINDS.item_civil_war_ramrod_hook_kit.gate.requiredNodeIds,
  },
  // The graded oak quoins on the Tier II rack, past the rope barrier (act2_fort_002, act2_fort_005).
  {
    hotspotId: "hotspot_4b_item_wooden_elevation_quoins",
    position: [1.96, 1.15, 1.78],
    markerPosition: [1.96, 1.15, 1.78],
    facing: { normal: [-1, 0, 0] },
    interactionRadiusMeters: 2.1,
    target: {
      kind: "item",
      itemId: "item_wooden_elevation_quoins",
    },
    condition: {
      requiredItems: ["item_fort_point_ordnance_pass"],
      forbiddenFlags: ["solved_puzzle_09_columbiad_sight"],
    },
    requiredNodeIds: FORT_FINDS.item_wooden_elevation_quoins.gate.requiredNodeIds,
  },
  // Puzzle 10: Fort Point Powder Magazine Lock-In Escape, on the chamber face under the vent
  // embrasure (the ringbolt is outside, above it).
  {
    hotspotId: "hotspot_4b_puzzle_magazine_escape",
    position: [0, 3.0, -2.7],
    markerPosition: [0, 3.0, -2.7],
    facing: { normal: [0, 0, -1] },
    interactionRadiusMeters: 2.4,
    target: {
      kind: "puzzle",
      puzzleId: "puzzle_10_powder_magazine_escape",
    },
    condition: {
      requiredFlags: ["trapped_in_fort_point_magazine"],
      requiredItems: ["item_civil_war_ramrod_hook_kit"],
    },
  },
  // Canonical Act II Inspection Barks for Zone 4B
  // Saltpetre weeping from the brick of the east wall (bark_act2_fort_004).
  {
    hotspotId: "hotspot_4b_saltpetre_brickwork",
    position: [6.55, 1.8, -0.6],
    markerPosition: [6.55, 1.8, -0.6],
    facing: { normal: [-1, 0, 0] },
    interactionRadiusMeters: 2.3,
    target: {
      kind: "bark",
      barkId: "act2_bark_fort_saltpetre_arches",
    },
  },
  // Bare copper at the bench's west end, clear of the rig.
  {
    hotspotId: "hotspot_4b_copper_powder_bench",
    position: [-3.45, 0.99, -4.55],
    markerPosition: [-3.45, 0.99, -4.55],
    facing: { normal: [0, 0, 1] },
    interactionRadiusMeters: 2.2,
    target: {
      kind: "bark",
      barkId: "act2_bark_fort_copper_magazine_rules",
    },
  },
  // The shut grate, rattled from inside (bark_act2_fort_006).
  {
    hotspotId: "hotspot_4b_iron_munition_grate",
    position: [0.35, 1.2, -2.05],
    markerPosition: [0.35, 1.2, -2.05],
    facing: { normal: [0, 0, -1] },
    interactionRadiusMeters: 2.3,
    target: {
      kind: "bark",
      barkId: "act2_bark_fort_wedged_munition_grate",
    },
    condition: {
      requiredFlags: ["trapped_in_fort_point_magazine"],
    },
  },
  // After the escape: scrape marks by the drop-bar keepers on the hall face (glb FortDropBarScuffs).
  {
    hotspotId: "hotspot_4b_dropbar_scuffs",
    position: [2.33, 1.14, -2.1],
    markerPosition: [2.33, 1.14, -2.1],
    facing: { normal: [0, 0, 1] },
    interactionRadiusMeters: 2.2,
    target: {
      kind: "dialogue",
      treeId: "act2_fort_point_magazine_dropbar_scuffs",
    },
    condition: MAGAZINE_ESCAPED,
  },
  // Adjacent walkable transitions from CANONICAL_ZONES.zone_4b_powder_magazine
  {
    hotspotId: "hotspot_4b_transition_to_4a_fort_courtyard",
    position: [-6.4, 1.5, 5.6],
    interactionRadiusMeters: 2.3,
    target: {
      kind: "transition",
      targetZoneId: "zone_4a_fort_courtyard",
    },
  },
  {
    hotspotId: "hotspot_4b_transition_to_4c_barbette_roof",
    position: [-6.4, 2.2, 4.2],
    interactionRadiusMeters: 2.3,
    target: {
      kind: "transition",
      targetZoneId: "zone_4c_barbette_roof",
    },
  },
];

export const zone_4b_powder_magazine: ZoneSceneParts<"zone_4b_powder_magazine"> = {
  zoneId: "zone_4b_powder_magazine",
  cameraNodes: ZONE_4B_CAMERA_NODES,
  walkBounds: ZONE_4B_WALK_BOUNDS,
  hotspots: ZONE_4B_HOTSPOTS,
  gpu: ZONE_4B_GPU_DESCRIPTOR,
  // level_4_fort_point mounts these story-reactive props under the zone origin (the glb has the rest)
  Props: Zone4bStoryProps,
  propsGpu: zone4bStoryPropsGpu,
};
