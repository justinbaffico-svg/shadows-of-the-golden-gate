import "@react-three/fiber";
import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { CameraNodeTransform, HotspotAnchor3D, WalkBoundsDefinition, ZoneSceneParts } from "../types.js";
import { palaceFindAnchor } from "../../data/finds/palace.js";
import { buildLookAtQuaternion, createPalacePointLightPoolEntries } from "./kit.js";
import { Zone6cSubPlinthChamberProps, zone6cSubPlinthChamberPropsGpu } from "./PalaceStoryProps.js";

export const ZONE_ID = "zone_6c_sub_plinth_chamber" as const;

const POINT_LIGHT_POOL_ENTRIES = createPalacePointLightPoolEntries(ZONE_ID, 5);

export const ZONE_6C_GPU_DESCRIPTOR: ZoneGpuDescriptor = {
  mobile: {
    pointLights: POINT_LIGHT_POOL_ENTRIES.slice(0, 2),
    nonInstancedTriangles: 4992,
    nonInstancedDrawCalls: 16,
    instancedMeshes: [
      {
        meshId: "ceramic_transformer_bushings_1915",
        instanceCount: 24,
        trianglesPerInstance: 528,
        drawCalls: 1,
      },
      {
        meshId: "cast_iron_conduit_elbows",
        instanceCount: 18,
        trianglesPerInstance: 768,
        drawCalls: 1,
      },
      {
        meshId: "rotary_transformer_coils",
        instanceCount: 12,
        trianglesPerInstance: 728,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 0,
    shadowPassTrianglesPerLight: 0,
  },
  laptop: {
    pointLights: POINT_LIGHT_POOL_ENTRIES.slice(0, 3),
    nonInstancedTriangles: 16592,
    nonInstancedDrawCalls: 22,
    instancedMeshes: [
      {
        meshId: "ceramic_transformer_bushings_1915",
        instanceCount: 36,
        trianglesPerInstance: 528,
        drawCalls: 1,
      },
      {
        meshId: "cast_iron_conduit_elbows",
        instanceCount: 28,
        trianglesPerInstance: 768,
        drawCalls: 1,
      },
      {
        meshId: "rotary_transformer_coils",
        instanceCount: 16,
        trianglesPerInstance: 728,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 1,
    shadowPassTrianglesPerLight: 11900,
  },
  ultra: {
    pointLights: POINT_LIGHT_POOL_ENTRIES.slice(0, 5),
    nonInstancedTriangles: 65904,
    nonInstancedDrawCalls: 30,
    instancedMeshes: [
      {
        meshId: "ceramic_transformer_bushings_1915",
        instanceCount: 48,
        trianglesPerInstance: 528,
        drawCalls: 1,
      },
      {
        meshId: "cast_iron_conduit_elbows",
        instanceCount: 36,
        trianglesPerInstance: 768,
        drawCalls: 1,
      },
      {
        meshId: "rotary_transformer_coils",
        instanceCount: 24,
        trianglesPerInstance: 728,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 1,
    shadowPassTrianglesPerLight: 17724,
  },
};

export const ZONE_6C_CAMERA_NODES: readonly CameraNodeTransform[] = [
  {
    nodeId: "node_6c_hatch_stair_landing",
    position: [0.0, 1.65, 4.1],
    quaternion: buildLookAtQuaternion([0.0, 1.65, 4.1], [0.0, 1.4, -1.5]),
    panBounds: {
      yaw: [-0.85, 0.85],
      pitch: [-0.4, 0.45],
    },
    neighbors: {
      north: "node_6c_vault_center_aisle",
      east: "node_6c_ge_transformer_bank",
      west: "node_6c_sympathetic_reed_bench",
    },
  },
  {
    nodeId: "node_6c_vault_center_aisle",
    position: [0.0, 1.65, 0.8],
    quaternion: buildLookAtQuaternion([0.0, 1.65, 0.8], [0.0, 1.3, -3.2]),
    panBounds: {
      yaw: [-1.1, 1.1],
      pitch: [-0.42, 0.48],
    },
    neighbors: {
      south: "node_6c_hatch_stair_landing",
      north: "node_6c_triad_time_capsule_cradle",
      east: "node_6c_ge_transformer_bank",
      west: "node_6c_sympathetic_reed_bench",
    },
  },
  {
    nodeId: "node_6c_triad_time_capsule_cradle",
    position: [0.0, 1.6, -1.7],
    quaternion: buildLookAtQuaternion([0.0, 1.6, -1.7], [0.0, 1.2, -3.5]),
    panBounds: {
      yaw: [-0.9, 0.9],
      pitch: [-0.45, 0.42],
    },
    neighbors: {
      south: "node_6c_vault_center_aisle",
      east: "node_6c_ambush_stairwell_scorch",
      west: "node_6c_sympathetic_reed_bench",
    },
  },
  {
    nodeId: "node_6c_ge_transformer_bank",
    position: [2.5, 1.65, 0.4],
    quaternion: buildLookAtQuaternion([2.5, 1.65, 0.4], [3.6, 1.35, -0.6]),
    panBounds: {
      yaw: [-0.85, 0.85],
      pitch: [-0.4, 0.42],
    },
    neighbors: {
      west: "node_6c_vault_center_aisle",
      south: "node_6c_hatch_stair_landing",
      north: "node_6c_ambush_stairwell_scorch",
    },
  },
  {
    nodeId: "node_6c_sympathetic_reed_bench",
    position: [-2.5, 1.65, 0.4],
    quaternion: buildLookAtQuaternion([-2.5, 1.65, 0.4], [-3.6, 1.35, -0.6]),
    panBounds: {
      yaw: [-0.85, 0.85],
      pitch: [-0.4, 0.42],
    },
    neighbors: {
      east: "node_6c_vault_center_aisle",
      south: "node_6c_hatch_stair_landing",
      north: "node_6c_triad_time_capsule_cradle",
    },
  },
  {
    nodeId: "node_6c_ambush_stairwell_scorch",
    position: [2.1, 1.6, -1.9],
    quaternion: buildLookAtQuaternion([2.1, 1.6, -1.9], [2.7, 0.85, -2.8]),
    panBounds: {
      yaw: [-0.85, 0.85],
      pitch: [-0.48, 0.38],
    },
    neighbors: {
      west: "node_6c_triad_time_capsule_cradle",
      south: "node_6c_ge_transformer_bank",
    },
  },
];

export const ZONE_6C_WALK_BOUNDS: WalkBoundsDefinition = {
  spawn: [0.0, 0.0, 3.6],
  floors: [
    {
      min: [-4.5, -0.2, -4.5],
      max: [4.5, 3.0, 4.8],
    },
  ],
  obstacles: [
    {
      min: [3.1, 0.0, -2.6],
      max: [4.4, 2.4, 2.2],
    },
    {
      min: [-4.4, 0.0, -2.2],
      max: [-3.1, 2.2, 1.8],
    },
    {
      min: [-1.3, 0.0, -4.2],
      max: [1.3, 2.1, -2.6],
    },
  ],
};

/**
 * The chamber below the hatch: every point of interest is on its real face, gated with the object
 * (`src/data/finds/palace.ts`). Taking the ring starts the C9 ambush (its trigger is the claim beat);
 * the snapped rotor, the scuffs and the empty cradle exist only afterwards, for good.
 */
export const ZONE_6C_HOTSPOTS: readonly HotspotAnchor3D[] = [
  // Items: the ring's front lip in its velvet cradle.
  {
    hotspotId: "hotspot_6c_item_artifact_sentinel_ring",
    ...palaceFindAnchor("item_artifact_sentinel_ring", {
      requiredItems: ["item_artifact_bastion_ring", "item_artifact_sea_cliff_ring"],
      requiredClues: ["clue_pythia_tessa_conspiracy_emails"],
    }),
    target: { kind: "item", itemId: "item_artifact_sentinel_ring" },
  },
  // Exhibits (painted close-ups; the recorded barks play over them)
  {
    hotspotId: "hotspot_6c_1915_ge_transformer",
    ...palaceFindAnchor("palace_transformer_plate"),
    target: { kind: "exhibit", id: "palace_transformer_plate" },
  },
  {
    hotspotId: "hotspot_6c_sympathetic_reed_lock",
    ...palaceFindAnchor("palace_reed_lock"),
    target: { kind: "exhibit", id: "palace_reed_lock" },
  },
  {
    hotspotId: "hotspot_6c_hawthorne_triad_cradle",
    ...palaceFindAnchor("palace_vault_dedication"),
    target: { kind: "exhibit", id: "palace_vault_dedication" },
  },
  {
    hotspotId: "hotspot_6c_shattered_drone_prop",
    ...palaceFindAnchor("palace_drone_aftermath"),
    target: { kind: "exhibit", id: "palace_drone_aftermath" },
  },
  {
    hotspotId: "hotspot_6c_empty_sentinel_cradle",
    ...palaceFindAnchor("palace_empty_sentinel_cradle"),
    target: { kind: "exhibit", id: "palace_empty_sentinel_cradle" },
  },
  // Zone Transition (matching CANONICAL_ZONES.zone_6c_sub_plinth_chamber adjacentWalkableZones)
  {
    hotspotId: "hotspot_6c_to_6b_whispering_rotunda",
    position: [0.0, 1.8, 4.4],
    interactionRadiusMeters: 2.4,
    target: { kind: "transition", targetZoneId: "zone_6b_whispering_rotunda" },
  },
];

export const zone_6c_sub_plinth_chamber: ZoneSceneParts<"zone_6c_sub_plinth_chamber"> =
  {
    zoneId: ZONE_ID,
    cameraNodes: ZONE_6C_CAMERA_NODES,
    walkBounds: ZONE_6C_WALK_BOUNDS,
    hotspots: ZONE_6C_HOTSPOTS,
    gpu: ZONE_6C_GPU_DESCRIPTOR,
    Props: Zone6cSubPlinthChamberProps,
    propsGpu: zone6cSubPlinthChamberPropsGpu,
  };
