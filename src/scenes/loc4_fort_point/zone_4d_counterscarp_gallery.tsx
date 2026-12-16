import "@react-three/fiber";
import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { CameraNodeTransform, HotspotAnchor3D, WalkBoundsDefinition, ZoneSceneParts } from "../types.js";
import { buildFortPointLightPool, makeLookAtQuaternion } from "./kit.js";
import { PASSAGE_OPEN, RING_ITEM, RING_NODE } from "../../data/finds/fort-point.js";
import { Zone4dStoryProps, zone4dStoryPropsGpu } from "./FortStoryProps.js";

export const LIGHT_POOL_4D = buildFortPointLightPool("zone_4d_counterscarp_gallery", 5, 5.5);

export const ZONE_4D_GPU_DESCRIPTOR: ZoneGpuDescriptor = {
  mobile: {
    pointLights: LIGHT_POOL_4D.slice(0, 2),
    nonInstancedTriangles: 764,
    nonInstancedDrawCalls: 19,
    instancedMeshes: [
      {
        meshId: "fort_4d_brick_loophole_embrasures",
        instanceCount: 16,
        trianglesPerInstance: 256,
        drawCalls: 1,
      },
      {
        meshId: "fort_4d_granite_ashlar_blocks",
        instanceCount: 40,
        trianglesPerInstance: 160,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 0,
    shadowPassTrianglesPerLight: 0,
  },
  laptop: {
    pointLights: LIGHT_POOL_4D.slice(0, 3),
    nonInstancedTriangles: 892,
    nonInstancedDrawCalls: 22,
    instancedMeshes: [
      {
        meshId: "fort_4d_brick_loophole_embrasures",
        instanceCount: 24,
        trianglesPerInstance: 256,
        drawCalls: 1,
      },
      {
        meshId: "fort_4d_granite_ashlar_blocks",
        instanceCount: 64,
        trianglesPerInstance: 160,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 1,
    shadowPassTrianglesPerLight: 17_244,
  },
  ultra: {
    pointLights: LIGHT_POOL_4D.slice(0, 5),
    nonInstancedTriangles: 1_132,
    nonInstancedDrawCalls: 26,
    instancedMeshes: [
      {
        meshId: "fort_4d_brick_loophole_embrasures",
        instanceCount: 32,
        trianglesPerInstance: 256,
        drawCalls: 1,
      },
      {
        meshId: "fort_4d_granite_ashlar_blocks",
        instanceCount: 96,
        trianglesPerInstance: 160,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 1,
    shadowPassTrianglesPerLight: 24_652,
  },
};

export const ZONE_4D_CAMERA_NODES: readonly CameraNodeTransform[] = [
  {
    nodeId: "node_4d_ashlar_pivot_threshold",
    position: [0, 1.65, 5.2],
    quaternion: makeLookAtQuaternion([0, 1.65, 5.2], [0, 1.5, -5.5]),
    panBounds: {
      yaw: [-0.95, 0.95],
      pitch: [-0.45, 0.55],
    },
    neighbors: {
      north: "node_4d_gallery_north_passage",
      west: "node_4d_loophole_embrasure_bay",
    },
  },
  {
    nodeId: "node_4d_gallery_north_passage",
    position: [0, 1.65, 1.2],
    quaternion: makeLookAtQuaternion([0, 1.65, 1.2], [0, 1.45, -5.5]),
    panBounds: {
      yaw: [-1.05, 1.05],
      pitch: [-0.45, 0.55],
    },
    neighbors: {
      south: "node_4d_ashlar_pivot_threshold",
      west: "node_4d_loophole_embrasure_bay",
      east: "node_4d_harbor_mine_junction",
      north: "node_4d_bastion_ring_reliquary",
    },
  },
  {
    nodeId: "node_4d_loophole_embrasure_bay",
    position: [-1.2, 1.65, -0.8],
    quaternion: makeLookAtQuaternion([-1.2, 1.65, -0.8], [-2.8, 1.45, -1.5]),
    panBounds: {
      yaw: [-1.0, 1.0],
      pitch: [-0.45, 0.5],
    },
    neighbors: {
      south: "node_4d_ashlar_pivot_threshold",
      east: "node_4d_gallery_north_passage",
      north: "node_4d_bastion_ring_reliquary",
    },
  },
  {
    nodeId: "node_4d_harbor_mine_junction",
    position: [0.8, 1.65, -1.8],
    quaternion: makeLookAtQuaternion([0.8, 1.65, -1.8], [1.8, 1.35, -1.7]),
    panBounds: {
      yaw: [-1.0, 1.0],
      pitch: [-0.45, 0.55],
    },
    neighbors: {
      west: "node_4d_gallery_north_passage",
      north: "node_4d_bastion_ring_reliquary",
    },
  },
  {
    nodeId: "node_4d_bastion_ring_reliquary",
    position: [0, 1.65, -3.4],
    quaternion: makeLookAtQuaternion([0, 1.65, -3.4], [0, 1.25, -5.5]),
    panBounds: {
      yaw: [-1.1, 1.1],
      pitch: [-0.5, 0.55],
    },
    neighbors: {
      south: "node_4d_gallery_north_passage",
      west: "node_4d_loophole_embrasure_bay",
      east: "node_4d_harbor_mine_junction",
    },
  },
];

export const ZONE_4D_WALK_BOUNDS: WalkBoundsDefinition = {
  spawn: [0, 0, 5.2],
  floors: [
    {
      min: [-2.8, -0.2, -7.5],
      max: [2.8, 0.5, 7.5],
    },
  ],
  obstacles: [
    // Lead-lined ordnance niche & Bastion Ring reliquary pedestal
    {
      min: [-0.7, 0, -6.2],
      max: [0.7, 1.5, -4.8],
    },
    // 1864 gutta-percha electromagnetic harbor-mine junction box
    {
      min: [1.2, 0, -2.4],
      max: [2.4, 1.8, -1.0],
    },
    // Pivoting granite ashlar counterweight block cheek
    {
      min: [-2.7, 0, 5.8],
      max: [-1.2, 2.2, 7.2],
    },
  ],
};

export const ZONE_4D_HOTSPOTS: readonly HotspotAnchor3D[] = [
  // The discovery hub stacked on the pedestal is retired: each line now belongs to the thing it
  // names (seal, ring, engraving, loophole). The brass reliquary is closed under its seal until the
  // ring is taken, then stands open on the pedestal (FortStoryProps, gates in fort-point.ts).
  // Seaward loophole by the chart table: the swells against the outer masonry (act2_fort_013).
  {
    hotspotId: "hotspot_4d_gallery_loophole",
    position: [-2.47, 1.2, -4.2],
    markerPosition: [-2.47, 1.2, -4.2],
    facing: { normal: [1, 0, 0] },
    interactionRadiusMeters: 2.4,
    target: {
      kind: "dialogue",
      treeId: "act2_fort_point_counterscarp_bastion_ring",
    },
  },
  // The unbroken War Department seal on the reliquary lid (act2_fort_014), until the ring is taken.
  {
    hotspotId: "hotspot_4d_reliquary_seal",
    position: [0, 1.42, -5.47],
    markerPosition: [0, 1.42, -5.47],
    facing: { normal: [0, 0, 1] },
    interactionRadiusMeters: 2.1,
    target: { kind: "exhibit", id: "fort_reliquary_seal" },
    condition: PASSAGE_OPEN,
    retireWhen: [{ requiredItems: [RING_ITEM] }],
  },
  // Item pickup: Triad Artifact #1, the Bastion Ring, from the sealed reliquary (taking it breaks the seal).
  {
    hotspotId: "hotspot_4d_item_artifact_bastion_ring",
    position: [0, 1.24, -5.3],
    markerPosition: [0, 1.24, -5.3],
    facing: { normal: [0, 0, 1] },
    interactionRadiusMeters: 2.1,
    target: {
      kind: "item",
      itemId: "item_artifact_bastion_ring",
    },
    condition: {
      requiredFlags: ["passage_4d_fort_counterscarp_open"],
      requiredClues: ["clue_foghorn_triangulation_bearing"],
      forbiddenFlags: ["trapped_in_fort_point_magazine", "escaped_fort_point_magazine"],
    },
  },
  // Reread of the ring's engraving at the opened reliquary, only once the ring is claimed.
  {
    hotspotId: "hotspot_4d_clue_bastion_ring_tidal_coordinates",
    position: [0, 1.37, -5.35],
    markerPosition: [0, 1.37, -5.35],
    facing: { normal: [0, 0, 1] },
    interactionRadiusMeters: 2.1,
    target: {
      kind: "clue",
      clueId: "clue_bastion_ring_tidal_coordinates",
    },
    condition: {
      requiredFlags: ["passage_4d_fort_counterscarp_open"],
    },
    requiredNodeIds: [RING_NODE],
  },
  {
    // Generated marker retained for compatibility (level_4_fort_point.markers.json overrides it).
    // Puzzle 9 is worked at the roof gun, not from behind the secret door.
    hotspotId: "hotspot_4d_puzzle_counterscarp_trunnion_latch",
    retireWhen: [{}],
    position: [-1.6, 1.3, 6.1],
    interactionRadiusMeters: 2.0,
    target: {
      kind: "puzzle",
      puzzleId: "puzzle_09_columbiad_cannon_sight",
    },
  },
  // Canonical Act II Inspection Barks for Zone 4D
  {
    hotspotId: "hotspot_4d_harbor_mine_conduit",
    position: [1.75, 1.35, -1.7],
    interactionRadiusMeters: 2.2,
    target: {
      kind: "bark",
      barkId: "act2_bark_fort_counterscarp_drain",
    },
  },
  // The War Department plate on the pedestal's visitor face (bark_act2_fort_010).
  {
    hotspotId: "hotspot_4d_triad_ring_pedestal",
    position: [0, 0.62, -5.06],
    markerPosition: [0, 0.62, -5.06],
    facing: { normal: [0, 0, 1] },
    interactionRadiusMeters: 2.2,
    target: {
      kind: "bark",
      barkId: "act2_bark_fort_counterscarp_niche",
    },
    condition: {
      requiredItems: ["item_artifact_bastion_ring"],
    },
  },
  // Walkable transition back to Zone 4A Fort Point Courtyard
  {
    hotspotId: "hotspot_4d_transition_to_4a_fort_courtyard",
    position: [0, 1.4, 6.6],
    interactionRadiusMeters: 2.3,
    target: {
      kind: "transition",
      targetZoneId: "zone_4a_fort_courtyard",
    },
  },
];

export const zone_4d_counterscarp_gallery: ZoneSceneParts<"zone_4d_counterscarp_gallery"> = {
  zoneId: "zone_4d_counterscarp_gallery",
  cameraNodes: ZONE_4D_CAMERA_NODES,
  walkBounds: ZONE_4D_WALK_BOUNDS,
  hotspots: ZONE_4D_HOTSPOTS,
  gpu: ZONE_4D_GPU_DESCRIPTOR,
  // level_4_fort_point mounts these story-reactive props under the zone origin (the glb has the rest)
  Props: Zone4dStoryProps,
  propsGpu: zone4dStoryPropsGpu,
};
