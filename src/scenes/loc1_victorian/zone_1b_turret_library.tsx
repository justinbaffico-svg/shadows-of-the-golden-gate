import { findAnchor, FindCards, findCardsGpu } from "./FindCards.js";
import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { CameraNodeTransform, HotspotAnchor3D, WalkBoundsDefinition, ZoneSceneParts } from "../types.js";
import { buildVictorianPointLightPool, eulerToQuaternion } from "./kit.js";

const ZONE_ID = "zone_1b_turret_library" as const;

const LIBRARY_INSTANCED_MESHES = [
  {
    meshId: "Leather-bound shelf volumes",
    instanceCount: 64,
    trianglesPerInstance: 12,
    drawCalls: 1,
  },
  {
    meshId: "Leaded octagonal window mullions",
    instanceCount: 24,
    trianglesPerInstance: 12,
    drawCalls: 1,
  },
] as const;

const LIBRARY_LIGHT_POOL = buildVictorianPointLightPool(ZONE_ID, 6);

export const zone1bTurretLibraryGpu: ZoneGpuDescriptor = {
  mobile: {
    pointLights: LIBRARY_LIGHT_POOL.slice(0, 2),
    nonInstancedTriangles: 3_612,
    nonInstancedDrawCalls: 20,
    instancedMeshes: [...LIBRARY_INSTANCED_MESHES],
    shadowCasterCount: 0,
    shadowPassTrianglesPerLight: 0,
  },
  laptop: {
    pointLights: LIBRARY_LIGHT_POOL.slice(0, 4),
    nonInstancedTriangles: 7_316,
    nonInstancedDrawCalls: 27,
    instancedMeshes: [...LIBRARY_INSTANCED_MESHES],
    shadowCasterCount: 1,
    shadowPassTrianglesPerLight: 9140,
  },
  ultra: {
    pointLights: LIBRARY_LIGHT_POOL.slice(0, 6),
    nonInstancedTriangles: 11_268,
    nonInstancedDrawCalls: 33,
    instancedMeshes: [...LIBRARY_INSTANCED_MESHES],
    shadowCasterCount: 2,
    shadowPassTrianglesPerLight: 18084,
  },
};

export const zone1bTurretLibraryCameraNodes: readonly CameraNodeTransform[] = [
  {
    nodeId: "library_entry_arch",
    position: [0.0, 1.65, 2.8],
    quaternion: eulerToQuaternion(0.0, 0.0, 0),
    panBounds: { yaw: [-0.95, 0.95], pitch: [-0.4, 0.35] },
    neighbors: {
      north: "library_center_reading_table",
      west: "library_portrait_gallery",
      east: "library_rolltop_desk",
    },
  },
  {
    nodeId: "library_center_reading_table",
    position: [0.0, 1.65, 0.3],
    quaternion: eulerToQuaternion(-0.08, 0.0, 0),
    panBounds: { yaw: [-1.45, 1.45], pitch: [-0.45, 0.4] },
    neighbors: {
      north: "library_octagonal_bay",
      south: "library_entry_arch",
      west: "library_portrait_gallery",
      east: "library_rolltop_desk",
    },
  },
  {
    nodeId: "library_octagonal_bay",
    position: [0.0, 1.65, -2.35],
    quaternion: eulerToQuaternion(-0.05, 0.0, 0),
    panBounds: { yaw: [-1.2, 1.2], pitch: [-0.45, 0.4] },
    neighbors: {
      south: "library_center_reading_table",
      west: "library_heritage_stacks",
      east: "library_rolltop_desk",
    },
  },
  {
    nodeId: "library_rolltop_desk",
    position: [2.1, 1.58, -1.1],
    quaternion: eulerToQuaternion(-0.15, -1.1, 0),
    panBounds: { yaw: [-0.85, 0.85], pitch: [-0.45, 0.3] },
    neighbors: {
      west: "library_center_reading_table",
      north: "library_octagonal_bay",
      south: "library_entry_arch",
    },
  },
  {
    nodeId: "library_portrait_gallery",
    position: [-2.2, 1.62, 0.4],
    quaternion: eulerToQuaternion(0.04, 1.35, 0),
    panBounds: { yaw: [-0.95, 0.95], pitch: [-0.4, 0.4] },
    neighbors: {
      east: "library_center_reading_table",
      north: "library_heritage_stacks",
      south: "library_entry_arch",
    },
  },
  {
    nodeId: "library_heritage_stacks",
    position: [-1.8, 1.62, -2.2],
    quaternion: eulerToQuaternion(-0.04, 0.45, 0),
    panBounds: { yaw: [-0.9, 0.9], pitch: [-0.4, 0.35] },
    neighbors: {
      east: "library_octagonal_bay",
      south: "library_portrait_gallery",
    },
  },
];

export const zone1bTurretLibraryWalkBounds: WalkBoundsDefinition = {
  spawn: [0.0, 0.0, 2.8],
  floors: [
    {
      min: [-3.6, 0.0, -3.5],
      max: [3.6, 0.2, 3.5],
    },
  ],
  obstacles: [
    // Locked Rolltop Desk
    {
      min: [1.9, 0.0, -2.1],
      max: [3.3, 1.35, -0.7],
    },
    // Center Observatory Reading Table & Brass Lamp
    {
      min: [-0.9, 0.0, -0.8],
      max: [0.9, 1.1, 0.4],
    },
    // North-West Heritage Bookcase
    {
      min: [-3.5, 0.0, -3.5],
      max: [-0.8, 2.6, -2.9],
    },
    // Octagonal Turret Window Bench
    {
      min: [-1.6, 0.0, -3.5],
      max: [1.6, 0.75, -2.95],
    },
  ],
};

export const zone1bTurretLibraryHotspots: readonly HotspotAnchor3D[] = [
  // Clues
  {
    hotspotId: "hotspot_1b_clue_hawthorne_family_portraits",
    ...findAnchor("clue_hawthorne_family_portraits"),
    target: { kind: "exhibit", id: "clue_hawthorne_family_portraits", recordsFlag: "studied_portrait_center" },
  },
  {
    hotspotId: "hotspot_1b_portrait_first",
    ...findAnchor("portrait_first"),
    target: { kind: "exhibit", id: "portrait_first", recordsFlag: "studied_portrait_first" },
  },
  {
    hotspotId: "hotspot_1b_portrait_third",
    ...findAnchor("portrait_third"),
    target: { kind: "exhibit", id: "portrait_third", recordsFlag: "studied_portrait_third" },
  },
  {
    hotspotId: "hotspot_1b_unlock_rolltop",
    ...findAnchor("rolltop_lock"),
    target: { kind: "exhibit", id: "rolltop_lock", recordsFlag: "unlocked_turret_rolltop" },
    condition: { requiredFlags: ["snooped_julian_blueprint_closet"], requiredItems: ["item_rolltop_desk_key"], forbiddenFlags: ["unlocked_turret_rolltop"] },
  },
  {
    hotspotId: "hotspot_1b_clue_wayfarer_steiner_sighting",
    ...findAnchor("clue_wayfarer_steiner_sighting"),
    target: { kind: "clue", clueId: "clue_wayfarer_steiner_sighting" },
    condition: { requiredFlags: ["unlocked_turret_rolltop"] },
  },

  // Item
  {
    hotspotId: "hotspot_1b_item_infrared_prism_mirror",
    ...findAnchor("item_infrared_prism_mirror"),
    target: { kind: "item", itemId: "item_infrared_prism_mirror" },
    condition: { requiredFlags: ["unlocked_turret_rolltop"] },
  },

  // Inspection Barks
  {
    hotspotId: "hotspot_1b_octagonal_bay_window",
    position: [0.0, 1.45, -3.25],
    interactionRadiusMeters: 1.9,
    target: { kind: "bark", barkId: "bark_1b_octagonal_fog_window" },
  },
  {
    hotspotId: "hotspot_1b_eleanor_rolltop_desk",
    // The keyhole on the rolltop's lock rail, like the unlock spot that replaces it.
    ...findAnchor("rolltop_lock"),
    target: { kind: "bark", barkId: "bark_1b_rolltop_desk_locked" },
    condition: { forbiddenFlags: ["snooped_julian_blueprint_closet"] },
    // "The key isn't anywhere on this desk" is false once it is in the inventory, even
    // while the rest of the stairwell search is unfinished.
    retireWhen: [{ requiredItems: ["item_rolltop_desk_key"] }],
  },
  {
    hotspotId: "hotspot_1b_brass_observatory_lamp",
    // The empty brass prism yoke beside the banker's lamp (glb).
    position: [0.22, 0.84, -0.36],
    markerPosition: [0.22, 0.84, -0.36],
    facing: { normal: [0, 0, 1], halfAngleDeg: 60 },
    interactionRadiusMeters: 1.35,
    target: { kind: "bark", barkId: "bark_1b_vintage_observatory_lamp" },
  },
  {
    hotspotId: "hotspot_1b_heritage_bookshelves",
    ...findAnchor("heritage_monograph"),
    target: { kind: "exhibit", id: "heritage_monograph" },
  },

  // Walkable Zone Transitions
  {
    hotspotId: "hotspot_1b_to_1a_parlor",
    position: [-1.4, 1.35, 3.35],
    interactionRadiusMeters: 1.9,
    target: { kind: "transition", targetZoneId: "zone_1a_parlor" },
  },
  {
    hotspotId: "hotspot_1b_to_1c_guest_bedroom",
    position: [1.8, 1.35, 3.35],
    interactionRadiusMeters: 1.9,
    target: { kind: "transition", targetZoneId: "zone_1c_guest_bedroom" },
  },
];

export const zone1bTurretLibraryScene: ZoneSceneParts<"zone_1b_turret_library"> = {
  zoneId: ZONE_ID,
  cameraNodes: zone1bTurretLibraryCameraNodes,
  walkBounds: zone1bTurretLibraryWalkBounds,
  hotspots: zone1bTurretLibraryHotspots,
  gpu: zone1bTurretLibraryGpu,
  Props: (props) => <FindCards zone="1b" {...props} />,
  propsGpu: findCardsGpu("1b"),
};
