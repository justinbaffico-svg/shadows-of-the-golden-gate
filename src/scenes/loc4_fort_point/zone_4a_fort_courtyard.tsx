import "@react-three/fiber";
import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { CameraNodeTransform, HotspotAnchor3D, WalkBoundsDefinition, ZoneSceneParts } from "../types.js";
import { buildFortPointLightPool, makeLookAtQuaternion } from "./kit.js";
import { FORT_FINDS } from "../../data/finds/fort-point.js";
import { Zone4aStoryProps, zone4aStoryPropsGpu } from "./FortStoryProps.js";

export const LIGHT_POOL_4A = buildFortPointLightPool("zone_4a_fort_courtyard", 6, 5.5);

export const ZONE_4A_GPU_DESCRIPTOR: ZoneGpuDescriptor = {
  mobile: {
    pointLights: LIGHT_POOL_4A.slice(0, 2),
    nonInstancedTriangles: 1_220,
    nonInstancedDrawCalls: 29,
    instancedMeshes: [
      {
        meshId: "fort_4a_casemate_brick_arches",
        instanceCount: 24,
        trianglesPerInstance: 368,
        drawCalls: 1,
      },
      {
        meshId: "fort_4a_stacked_iron_cannonballs",
        instanceCount: 55,
        trianglesPerInstance: 308,
        drawCalls: 1,
      },
      {
        meshId: "fort_4a_granite_spiral_stair_risers",
        instanceCount: 32,
        trianglesPerInstance: 128,
        drawCalls: 1,
      },
      {
        meshId: "fort_4a_gg_bridge_underside_rivets_struts",
        instanceCount: 48,
        trianglesPerInstance: 120,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 0,
    shadowPassTrianglesPerLight: 0,
  },
  laptop: {
    pointLights: LIGHT_POOL_4A.slice(0, 4),
    nonInstancedTriangles: 1_764,
    nonInstancedDrawCalls: 33,
    instancedMeshes: [
      {
        meshId: "fort_4a_casemate_brick_arches",
        instanceCount: 36,
        trianglesPerInstance: 368,
        drawCalls: 1,
      },
      {
        meshId: "fort_4a_stacked_iron_cannonballs",
        instanceCount: 91,
        trianglesPerInstance: 308,
        drawCalls: 1,
      },
      {
        meshId: "fort_4a_granite_spiral_stair_risers",
        instanceCount: 48,
        trianglesPerInstance: 128,
        drawCalls: 1,
      },
      {
        meshId: "fort_4a_gg_bridge_underside_rivets_struts",
        instanceCount: 96,
        trianglesPerInstance: 120,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 1,
    shadowPassTrianglesPerLight: 60_176,
  },
  ultra: {
    pointLights: LIGHT_POOL_4A.slice(0, 6),
    nonInstancedTriangles: 2_028,
    nonInstancedDrawCalls: 39,
    instancedMeshes: [
      {
        meshId: "fort_4a_casemate_brick_arches",
        instanceCount: 48,
        trianglesPerInstance: 368,
        drawCalls: 1,
      },
      {
        meshId: "fort_4a_stacked_iron_cannonballs",
        instanceCount: 140,
        trianglesPerInstance: 308,
        drawCalls: 1,
      },
      {
        meshId: "fort_4a_granite_spiral_stair_risers",
        instanceCount: 64,
        trianglesPerInstance: 128,
        drawCalls: 1,
      },
      {
        meshId: "fort_4a_gg_bridge_underside_rivets_struts",
        instanceCount: 160,
        trianglesPerInstance: 120,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 2,
    shadowPassTrianglesPerLight: 89_676,
  },
};

export const ZONE_4A_CAMERA_NODES: readonly CameraNodeTransform[] = [
  {
    nodeId: "node_4a_sally_port_entry",
    position: [0, 1.7, 11.0],
    quaternion: makeLookAtQuaternion([0, 1.7, 11.0], [0, 2.2, 0]),
    panBounds: {
      yaw: [-0.95, 0.95],
      pitch: [-0.45, 0.65],
    },
    neighbors: {
      north: "node_4a_courtyard_center",
      west: "node_4a_west_casemate_arcade",
      east: "node_4a_east_cannonball_battery",
    },
  },
  {
    nodeId: "node_4a_courtyard_center",
    position: [0, 1.7, 2.0],
    quaternion: makeLookAtQuaternion([0, 1.7, 2.0], [0, 3.0, -9.0]),
    panBounds: {
      yaw: [-1.45, 1.45],
      pitch: [-0.45, 0.85],
    },
    neighbors: {
      south: "node_4a_sally_port_entry",
      west: "node_4a_west_casemate_arcade",
      east: "node_4a_east_cannonball_battery",
      north: "node_4a_bridge_arch_look_up",
    },
  },
  {
    nodeId: "node_4a_west_casemate_arcade",
    position: [-6.8, 1.7, 1.2],
    quaternion: makeLookAtQuaternion([-6.8, 1.7, 1.2], [-8.2, 2.4, -5.8]),
    panBounds: {
      yaw: [-1.1, 1.1],
      pitch: [-0.4, 0.65],
    },
    neighbors: {
      east: "node_4a_courtyard_center",
      north: "node_4a_spiral_granite_stair",
      south: "node_4a_sally_port_entry",
    },
  },
  {
    nodeId: "node_4a_east_cannonball_battery",
    position: [5.4, 1.7, 1.0],
    quaternion: makeLookAtQuaternion([5.4, 1.7, 1.0], [4.8, 0.9, -2.5]),
    panBounds: {
      yaw: [-1.15, 1.15],
      pitch: [-0.5, 0.65],
    },
    neighbors: {
      west: "node_4a_courtyard_center",
      north: "node_4a_bridge_arch_look_up",
      south: "node_4a_sally_port_entry",
    },
  },
  {
    nodeId: "node_4a_bridge_arch_look_up",
    position: [0.6, 1.7, -3.6],
    quaternion: makeLookAtQuaternion([0.6, 1.7, -3.6], [0, 14.5, -6.5]),
    panBounds: {
      yaw: [-1.35, 1.35],
      pitch: [-0.55, 0.95],
    },
    neighbors: {
      south: "node_4a_courtyard_center",
      west: "node_4a_spiral_granite_stair",
      north: "node_4a_counterscarp_ashlar_wall",
      east: "node_4a_east_cannonball_battery",
    },
  },
  {
    nodeId: "node_4a_spiral_granite_stair",
    position: [-6.4, 1.7, -4.6],
    quaternion: makeLookAtQuaternion([-6.4, 1.7, -4.6], [-8.2, 2.8, -5.8]),
    panBounds: {
      yaw: [-1.05, 1.05],
      pitch: [-0.45, 0.75],
    },
    neighbors: {
      south: "node_4a_west_casemate_arcade",
      east: "node_4a_bridge_arch_look_up",
      north: "node_4a_counterscarp_ashlar_wall",
    },
  },
  {
    nodeId: "node_4a_counterscarp_ashlar_wall",
    position: [-4.2, 1.7, -8.2],
    quaternion: makeLookAtQuaternion([-4.2, 1.7, -8.2], [-5.6, 1.3, -10.6]),
    panBounds: {
      yaw: [-1.0, 1.0],
      pitch: [-0.45, 0.6],
    },
    neighbors: {
      south: "node_4a_bridge_arch_look_up",
      west: "node_4a_spiral_granite_stair",
    },
  },
];

export const ZONE_4A_WALK_BOUNDS: WalkBoundsDefinition = {
  spawn: [0, 0, 9.5],
  floors: [
    {
      min: [-12.5, -0.2, -12.5],
      max: [12.5, 0.5, 12.5],
    },
    {
      min: [-2.8, -0.2, 12.0],
      max: [2.8, 0.5, 15.5],
    },
    {
      min: [-10.5, -0.2, -8.5],
      max: [-6.0, 0.5, -3.5],
    },
  ],
  obstacles: [
    // Stacked iron cannonball pyramid & brass monkey base
    {
      min: [3.4, 0, -3.9],
      max: [6.2, 2.2, -1.1],
    },
    // Spiral granite stairwell central masonry drum
    {
      min: [-9.1, 0, -6.7],
      max: [-7.3, 8.5, -4.9],
    },
    // West & East sally port oak gate bastions
    {
      min: [-12.5, 0, 11.6],
      max: [-2.9, 6.0, 13.0],
    },
    {
      min: [2.9, 0, 11.6],
      max: [12.5, 6.0, 13.0],
    },
  ],
};

export const ZONE_4A_HOTSPOTS: readonly HotspotAnchor3D[] = [
  // The courtyard survey hub, the floating phone point (the HUD phone reaches Nate's tree), the
  // cart's duplicate quoins and the bore-sight puzzle shortcut are retired (fort-point-finds-manifest.md).
  // Mason's marks on the granite ashlar course round the pivoting keystone (act2_fort_003). Once the
  // passage opens the keystone is the gallery door and its own hotspot takes over.
  {
    hotspotId: "hotspot_4a_ashlar_masons_marks",
    position: [-5.6, 1.25, -11.13],
    markerPosition: [-5.6, 1.25, -11.13],
    facing: { normal: [0, 0, 1] },
    interactionRadiusMeters: 2.1,
    target: { kind: "exhibit", id: "fort_ashlar_masons_marks" },
    retireWhen: FORT_FINDS.fort_ashlar_masons_marks.gate.retireWhen,
  },
  // Bronze keeper's plaque on the north range (docs/02 zone 4A).
  {
    hotspotId: "hotspot_4a_keeper_plaque",
    position: [6.2, 1.6, -11.14],
    markerPosition: [6.2, 1.6, -11.14],
    facing: { normal: [0, 0, 1] },
    interactionRadiusMeters: 2.2,
    target: { kind: "exhibit", id: "fort_keeper_plaque" },
  },
  // Canonical Act II Inspection Barks for Zone 4A
  // The west gate leaf, thrown open against the tunnel wall (iron studs on Laptop).
  {
    hotspotId: "hotspot_4a_oak_sally_port",
    position: [-1.48, 1.5, 13.0],
    markerPosition: [-1.48, 1.5, 13.0],
    facing: { normal: [1, 0, 0] },
    interactionRadiusMeters: 2.5,
    target: {
      kind: "bark",
      barkId: "act2_bark_fort_sally_port_gates",
    },
  },
  // The south face of the shot pile, clear of its collider (court_dressing_0 ends at z -1.585).
  {
    hotspotId: "hotspot_4a_cannonball_pyramid",
    position: [4.8, 0.25, -1.56],
    markerPosition: [4.8, 0.25, -1.56],
    facing: { normal: [0, 0, 1] },
    interactionRadiusMeters: 2.3,
    target: {
      kind: "bark",
      barkId: "act2_bark_fort_stacked_cannonballs",
    },
  },
  {
    hotspotId: "hotspot_4a_overhead_bridge_arch",
    position: [0, 4.2, -5.0],
    interactionRadiusMeters: 3.5,
    target: {
      kind: "bark",
      barkId: "act2_bark_fort_bridge_arch_overhead",
    },
  },
  // Walkable & Hidden Passageway & Transit transitions from CANONICAL_ZONES.zone_4a_fort_courtyard
  {
    hotspotId: "hotspot_4a_transition_to_4b_powder_magazine",
    position: [-7.8, 1.6, -4.8],
    interactionRadiusMeters: 2.2,
    target: {
      kind: "transition",
      targetZoneId: "zone_4b_powder_magazine",
    },
  },
  {
    hotspotId: "hotspot_4a_transition_to_4c_barbette_roof",
    position: [-8.6, 2.4, -6.4],
    interactionRadiusMeters: 2.3,
    target: {
      kind: "transition",
      targetZoneId: "zone_4c_barbette_roof",
    },
  },
  {
    hotspotId: "hotspot_4a_transition_to_4d_counterscarp_gallery",
    position: [-5.6, 1.1, -10.8],
    interactionRadiusMeters: 2.2,
    target: {
      kind: "transition",
      targetZoneId: "zone_4d_counterscarp_gallery",
    },
    condition: {
      requiredFlags: ["passage_4d_fort_counterscarp_open"],
    },
  },
  {
    hotspotId: "hotspot_4a_transition_to_2a_presidio_trail",
    position: [0, 1.5, 14.2],
    interactionRadiusMeters: 2.6,
    target: {
      kind: "transition",
      targetZoneId: "zone_2a_military_archive",
    },
  },
];

export const zone_4a_fort_courtyard: ZoneSceneParts<"zone_4a_fort_courtyard"> = {
  zoneId: "zone_4a_fort_courtyard",
  cameraNodes: ZONE_4A_CAMERA_NODES,
  walkBounds: ZONE_4A_WALK_BOUNDS,
  hotspots: ZONE_4A_HOTSPOTS,
  gpu: ZONE_4A_GPU_DESCRIPTOR,
  // level_4_fort_point mounts these story-reactive props under the zone origin (the glb has the rest)
  Props: Zone4aStoryProps,
  propsGpu: zone4aStoryPropsGpu,
};
