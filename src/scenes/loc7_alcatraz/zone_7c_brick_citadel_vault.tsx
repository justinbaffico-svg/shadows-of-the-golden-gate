import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { CameraNodeTransform, HotspotAnchor3D, WalkBoundsDefinition, ZoneSceneParts } from "../types.js";
import { buildPointLightPoolEntries, eulerYawPitchToQuaternion } from "./kit.js";
import { CitadelVaultProps, citadelVaultPropsGpu } from "./alcatraz_level_props.js";
import { VAULT_OPEN, alcatrazFindAnchor } from "./AlcatrazFinds.js";

const ZONE_ID = "zone_7c_brick_citadel_vault" as const;

const CAMERA_NODES_7C: readonly CameraNodeTransform[] = [
  {
    nodeId: "node_7c_ladder_landing",
    position: [0, 1.7, -8.0],
    quaternion: eulerYawPitchToQuaternion(0, 0),
    panBounds: { yaw: [-1.2, 1.2], pitch: [-0.45, 0.55] },
    neighbors: {
      north: "node_7c_dry_moat_bridge",
      west: "node_7c_tidal_cistern_sluice",
      east: "node_7c_casemate_arch_gallery",
    },
  },
  {
    nodeId: "node_7c_dry_moat_bridge",
    position: [0, 1.7, -3.4],
    quaternion: eulerYawPitchToQuaternion(0, -0.04),
    // A full turn: the C10 "ranger-rescue" shot looks back from here at the stair landing (yawDeg 180).
    panBounds: { yaw: [-Math.PI, Math.PI], pitch: [-0.5, 0.48] },
    neighbors: {
      south: "node_7c_ladder_landing",
      west: "node_7c_tidal_cistern_sluice",
      east: "node_7c_casemate_arch_gallery",
      north: "node_7c_assay_balance_table",
    },
  },
  {
    nodeId: "node_7c_tidal_cistern_sluice",
    position: [-4.2, 1.6, -2.2],
    quaternion: eulerYawPitchToQuaternion(0.65, -0.18),
    panBounds: { yaw: [-1.15, 1.15], pitch: [-0.55, 0.42] },
    neighbors: {
      south: "node_7c_ladder_landing",
      east: "node_7c_dry_moat_bridge",
      north: "node_7c_assay_balance_table",
    },
  },
  {
    nodeId: "node_7c_casemate_arch_gallery",
    position: [3.6, 1.7, -0.8],
    quaternion: eulerYawPitchToQuaternion(-0.75, 0.02),
    panBounds: { yaw: [-1.15, 1.15], pitch: [-0.42, 0.48] },
    neighbors: {
      south: "node_7c_ladder_landing",
      west: "node_7c_dry_moat_bridge",
      north: "node_7c_columbiad_triad_door",
    },
  },
  {
    nodeId: "node_7c_assay_balance_table",
    position: [-2.2, 1.65, 0.4],
    quaternion: eulerYawPitchToQuaternion(0.15, -0.12),
    panBounds: { yaw: [-1.2, 1.2], pitch: [-0.48, 0.45] },
    neighbors: {
      south: "node_7c_dry_moat_bridge",
      west: "node_7c_tidal_cistern_sluice",
      east: "node_7c_columbiad_triad_door",
      north: "node_7c_columbiad_triad_door",
    },
  },
  {
    nodeId: "node_7c_columbiad_triad_door",
    position: [0, 1.75, 4.8],
    quaternion: eulerYawPitchToQuaternion(0, 0.08),
    panBounds: { yaw: [-1.25, 1.25], pitch: [-0.42, 0.52] },
    neighbors: {
      south: "node_7c_dry_moat_bridge",
      west: "node_7c_assay_balance_table",
      east: "node_7c_casemate_arch_gallery",
      north: "node_7c_treasury_sanctum_alcove",
    },
  },
  {
    nodeId: "node_7c_treasury_sanctum_alcove",
    position: [0, 1.7, 7.6],
    quaternion: eulerYawPitchToQuaternion(0, 0.02),
    panBounds: { yaw: [-1.15, 1.15], pitch: [-0.4, 0.48] },
    neighbors: {
      south: "node_7c_columbiad_triad_door",
    },
  },
];

const WALK_BOUNDS_7C: WalkBoundsDefinition = {
  spawn: [0, 0, -7.8],
  floors: [
    {
      min: [-5.4, -0.4, -9.6],
      max: [5.4, 3.0, 8.2],
    },
  ],
  obstacles: [
    {
      min: [-3.9, -0.2, 1.4],
      max: [-1.3, 2.0, 3.0],
    },
    {
      min: [-5.6, -0.2, -9.2],
      max: [-3.8, 3.8, 7.6],
    },
    {
      min: [3.8, -0.2, -9.2],
      max: [5.6, 3.8, 7.6],
    },
  ],
};

/**
 * Re-anchored on the objects themselves (docs/specs/alcatraz-finds-manifest.md). Retired: the
 * plate and casket barks stacked on the clue and the slugs (their recorded lines are the plates'
 * captions), the flood-trap fail gag (it plays on a failed Puzzle 13) and the floating phone
 * narrator (the phone UI places that call).
 */
const HOTSPOTS_7C: readonly HotspotAnchor3D[] = [
  {
    // The gallery face of the pier between the casemate arches.
    hotspotId: "hotspot_7c_civil_war_masonry",
    position: [3.78, 2.0, -3.15],
    markerPosition: [3.78, 2.0, -3.15],
    interactionRadiusMeters: 2.8,
    facing: { normal: [-1, 0, 0], halfAngleDeg: 75 },
    target: { kind: "bark", barkId: "act5_bark_citadel_brick_arches" },
  },
  {
    // Aimed at the raised cistern water by the sluice gate, read from the gallery edge.
    hotspotId: "hotspot_7c_creeping_tidal_cistern",
    position: [-4.6, 0.1, -2.0],
    markerPosition: [-5.2, -0.05, -1.5],
    interactionRadiusMeters: 2.8,
    facing: { normal: [1, 0.4, 0], halfAngleDeg: 75 },
    target: { kind: "bark", barkId: "act5_bark_citadel_dry_moat_cistern" },
    condition: {
      forbiddenFlags: ["solved_puzzle_13_assay_triad_vault"],
    },
  },
  {
    hotspotId: "hotspot_7c_triad_vault_door",
    ...alcatrazFindAnchor("alcatraz_triad_door"),
    target: { kind: "exhibit", id: "alcatraz_triad_door" },
  },
  {
    // Aimed at the lid of Bullion Chest I (west, front step), clear of the leaf swung open to +x;
    // reach sits on the gallery side of the 0.8 m sill so Free-Roam and Classic both reach it cleanly.
    hotspotId: "hotspot_7c_union_reserve_alcove",
    position: [-1.05, 1.13, 8.2],
    markerPosition: [-1.05, 1.13, 9.9],
    interactionRadiusMeters: 2.8,
    facing: { normal: [0, 0.6, -0.8], halfAngleDeg: 70 },
    target: { kind: "bark", barkId: "act5_bark_citadel_open_treasury_interior" },
    condition: VAULT_OPEN.condition,
  },
  {
    hotspotId: "hotspot_7c_clue_assay_specific_gravity_table",
    ...alcatrazFindAnchor("clue_1854_assay_specific_gravity_table"),
    target: {
      kind: "clue",
      clueId: "clue_1854_assay_specific_gravity_table",
    },
  },
  {
    hotspotId: "hotspot_7c_clue_triad_treasury_manifest",
    ...alcatrazFindAnchor("clue_alcatraz_triad_treasury_manifest"),
    target: {
      kind: "clue",
      clueId: "clue_alcatraz_triad_treasury_manifest",
    },
  },
  {
    hotspotId: "hotspot_7c_item_octagonal_gold_slugs",
    ...alcatrazFindAnchor("item_1854_octagonal_gold_slugs"),
    target: {
      kind: "item",
      itemId: "item_1854_octagonal_gold_slugs",
    },
  },
  {
    // On the balance beam over the assay table.
    hotspotId: "hotspot_7c_puzzle_13_assay_triad_vault",
    position: [-3.0, 1.72, 2.2],
    markerPosition: [-3.0, 1.72, 2.2],
    interactionRadiusMeters: 2.6,
    facing: { normal: [0, 0.3, -0.95], halfAngleDeg: 75 },
    target: {
      kind: "puzzle",
      puzzleId: "puzzle_13_assay_balance_triad_vault",
    },
    condition: {
      requiredFlags: ["recovered_snatched_sentinel_ring"],
      requiredItems: [
        "item_1854_octagonal_gold_slugs",
        "item_artifact_bastion_ring",
        "item_artifact_sea_cliff_ring",
        "item_artifact_sentinel_ring",
      ],
      requiredClues: ["clue_1854_assay_specific_gravity_table"],
    },
  },
  {
    // The curator by the assay casket she touched, at the table's south-west corner beside the
    // cistern arch where the portcullis dropped on her sleeve (act5_citadel_002).
    hotspotId: "hotspot_7c_dialogue_citadel_vault_showdown",
    position: [-3.45, 1.4, 1.15],
    interactionRadiusMeters: 2.8,
    target: {
      kind: "dialogue",
      treeId: "tree_act5_citadel_vault_showdown",
    },
  },
  {
    hotspotId: "hotspot_7c_transition_cellhouse_broadway",
    position: [0, 1.5, -9.1],
    interactionRadiusMeters: 2.4,
    target: {
      kind: "transition",
      targetZoneId: "zone_7b_cellhouse_broadway",
    },
  },
];

const GPU_7C: ZoneGpuDescriptor = {
  mobile: {
    pointLights: buildPointLightPoolEntries(ZONE_ID, 2, 5.5),
    nonInstancedTriangles: 23558,
    nonInstancedDrawCalls: 24,
    instancedMeshes: [
      {
        meshId: "citadel_1859_casemate_brick_arches",
        instanceCount: 14,
        trianglesPerInstance: 12,
        drawCalls: 1,
      },
      {
        meshId: "iron_gunport_shutters",
        instanceCount: 16,
        trianglesPerInstance: 12,
        drawCalls: 1,
      },
      {
        meshId: "cistern_piers",
        instanceCount: 12,
        trianglesPerInstance: 32,
        drawCalls: 1,
      },
      {
        meshId: "ordnance_cannonball_racks",
        instanceCount: 24,
        trianglesPerInstance: 112,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 0,
    shadowPassTrianglesPerLight: 0,
  },
  laptop: {
    pointLights: buildPointLightPoolEntries(ZONE_ID, 4, 5.5),
    nonInstancedTriangles: 27106,
    nonInstancedDrawCalls: 26,
    instancedMeshes: [
      {
        meshId: "citadel_1859_casemate_brick_arches",
        instanceCount: 14,
        trianglesPerInstance: 12,
        drawCalls: 1,
      },
      {
        meshId: "iron_gunport_shutters",
        instanceCount: 16,
        trianglesPerInstance: 12,
        drawCalls: 1,
      },
      {
        meshId: "cistern_piers",
        instanceCount: 12,
        trianglesPerInstance: 56,
        drawCalls: 1,
      },
      {
        meshId: "ordnance_cannonball_racks",
        instanceCount: 24,
        trianglesPerInstance: 364,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 1,
    shadowPassTrianglesPerLight: 2312,
  },
  ultra: {
    pointLights: buildPointLightPoolEntries(ZONE_ID, 6, 5.5),
    nonInstancedTriangles: 30662,
    nonInstancedDrawCalls: 29,
    instancedMeshes: [
      {
        meshId: "citadel_1859_casemate_brick_arches",
        instanceCount: 14,
        trianglesPerInstance: 12,
        drawCalls: 1,
      },
      {
        meshId: "iron_gunport_shutters",
        instanceCount: 16,
        trianglesPerInstance: 12,
        drawCalls: 1,
      },
      {
        meshId: "cistern_piers",
        instanceCount: 12,
        trianglesPerInstance: 80,
        drawCalls: 1,
      },
      {
        meshId: "ordnance_cannonball_racks",
        instanceCount: 24,
        trianglesPerInstance: 760,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 2,
    shadowPassTrianglesPerLight: 2984,
  },
};

export const zone7cBrickCitadelVaultModule: ZoneSceneParts<"zone_7c_brick_citadel_vault"> = {
  zoneId: ZONE_ID,
  cameraNodes: CAMERA_NODES_7C,
  walkBounds: WALK_BOUNDS_7C,
  hotspots: HOTSPOTS_7C,
  gpu: GPU_7C,
  // Phase 4 (level_7_alcatraz): story-reactive parts mounted by LevelScene under the zone origin.
  Props: CitadelVaultProps,
  propsGpu: citadelVaultPropsGpu,
};
