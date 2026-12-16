import "@react-three/fiber";
import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { CameraNodeTransform, HotspotAnchor3D, WalkBoundsDefinition, ZoneSceneParts } from "../types.js";
import { P12_OPERABLE, PLINTH_MARKS, anchorAt, gateFields, palaceFindAnchor } from "../../data/finds/palace.js";
import { buildLookAtQuaternion, createPalacePointLightPoolEntries } from "./kit.js";
import { Zone6bWhisperingRotundaProps, zone6bWhisperingRotundaPropsGpu } from "./PalaceStoryProps.js";

export const ZONE_ID = "zone_6b_whispering_rotunda" as const;

const POINT_LIGHT_POOL_ENTRIES = createPalacePointLightPoolEntries(ZONE_ID, 6);

export const ZONE_6B_GPU_DESCRIPTOR: ZoneGpuDescriptor = {
  // Include the fully lit night panorama in each tier.
  mobile: {
    pointLights: POINT_LIGHT_POOL_ENTRIES.slice(0, 2),
    nonInstancedTriangles: 6494,
    nonInstancedDrawCalls: 16,
    instancedMeshes: [
      {
        meshId: "octagonal_coffered_dome_rosettes",
        instanceCount: 32,
        trianglesPerInstance: 432,
        drawCalls: 1,
      },
      {
        meshId: "weeping_maiden_colonnade_plinths",
        instanceCount: 8,
        trianglesPerInstance: 832,
        drawCalls: 1,
      },
      {
        meshId: "rotunda_corinthian_columns",
        instanceCount: 16,
        trianglesPerInstance: 1360,
        drawCalls: 1,
      },
      {
        meshId: "bronze_acoustic_dishes",
        instanceCount: 8,
        trianglesPerInstance: 336,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 0,
    shadowPassTrianglesPerLight: 0,
  },
  laptop: {
    pointLights: POINT_LIGHT_POOL_ENTRIES.slice(0, 4),
    nonInstancedTriangles: 18480,
    nonInstancedDrawCalls: 24,
    instancedMeshes: [
      {
        meshId: "octagonal_coffered_dome_rosettes",
        instanceCount: 64,
        trianglesPerInstance: 432,
        drawCalls: 1,
      },
      {
        meshId: "weeping_maiden_colonnade_plinths",
        instanceCount: 8,
        trianglesPerInstance: 832,
        drawCalls: 1,
      },
      {
        meshId: "rotunda_corinthian_columns",
        instanceCount: 16,
        trianglesPerInstance: 1360,
        drawCalls: 1,
      },
      {
        meshId: "bronze_acoustic_dishes",
        instanceCount: 8,
        trianglesPerInstance: 336,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 1,
    shadowPassTrianglesPerLight: 31652,
  },
  ultra: {
    pointLights: POINT_LIGHT_POOL_ENTRIES.slice(0, 6),
    nonInstancedTriangles: 67794,
    nonInstancedDrawCalls: 33,
    instancedMeshes: [
      {
        meshId: "octagonal_coffered_dome_rosettes",
        instanceCount: 96,
        trianglesPerInstance: 432,
        drawCalls: 1,
      },
      {
        meshId: "weeping_maiden_colonnade_plinths",
        instanceCount: 8,
        trianglesPerInstance: 832,
        drawCalls: 1,
      },
      {
        meshId: "rotunda_corinthian_columns",
        instanceCount: 16,
        trianglesPerInstance: 1360,
        drawCalls: 1,
      },
      {
        meshId: "bronze_acoustic_dishes",
        instanceCount: 8,
        trianglesPerInstance: 336,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 2,
    shadowPassTrianglesPerLight: 31652,
  },
};

export const ZONE_6B_CAMERA_NODES: readonly CameraNodeTransform[] = [
  {
    nodeId: "node_6b_south_lagoon_arch",
    position: [0.0, 1.7, 9.6],
    quaternion: buildLookAtQuaternion([0.0, 1.7, 9.6], [0.0, 2.4, 0.0]),
    panBounds: {
      yaw: [-1.0, 1.0],
      pitch: [-0.35, 0.65],
    },
    neighbors: {
      north: "node_6b_central_urn_plinth",
      east: "node_6b_southeast_plinth",
      west: "node_6b_southwest_plinth",
    },
  },
  {
    nodeId: "node_6b_central_urn_plinth",
    position: [0.0, 1.7, 2.2],
    quaternion: buildLookAtQuaternion([0.0, 1.7, 2.2], [0.0, 3.6, -2.0]),
    panBounds: {
      yaw: [-1.4, 1.4],
      pitch: [-0.42, 0.78],
    },
    neighbors: {
      south: "node_6b_south_lagoon_arch",
      north: "node_6b_north_weeping_maiden_plinth",
      east: "node_6b_true_north_plinth",
      west: "node_6b_northwest_focal_plinth",
    },
  },
  {
    nodeId: "node_6b_north_weeping_maiden_plinth",
    position: [0.0, 1.7, -7.2],
    quaternion: buildLookAtQuaternion([0.0, 1.7, -7.2], [0.0, 2.1, 0.0]),
    panBounds: {
      yaw: [-1.1, 1.1],
      pitch: [-0.38, 0.65],
    },
    neighbors: {
      south: "node_6b_central_urn_plinth",
      east: "node_6b_true_north_plinth",
      west: "node_6b_northwest_focal_plinth",
    },
  },
  {
    nodeId: "node_6b_northwest_focal_plinth",
    position: [-5.8, 1.7, -5.4],
    quaternion: buildLookAtQuaternion([-5.8, 1.7, -5.4], [5.2, 2.0, 5.2]),
    panBounds: {
      yaw: [-1.05, 1.05],
      pitch: [-0.4, 0.6],
    },
    neighbors: {
      east: "node_6b_north_weeping_maiden_plinth",
      south: "node_6b_southwest_plinth",
    },
  },
  {
    nodeId: "node_6b_southeast_plinth",
    position: [6.0, 1.7, 5.4],
    quaternion: buildLookAtQuaternion([6.0, 1.7, 5.4], [-4.8, 2.0, -4.8]),
    panBounds: {
      yaw: [-1.0, 1.0],
      pitch: [-0.38, 0.58],
    },
    neighbors: {
      north: "node_6b_true_north_plinth",
      west: "node_6b_south_lagoon_arch",
    },
  },
  {
    nodeId: "node_6b_southwest_plinth",
    position: [-6.0, 1.7, 5.4],
    quaternion: buildLookAtQuaternion([-6.0, 1.7, 5.4], [0.0, 1.5, 0.0]),
    panBounds: {
      yaw: [-1.0, 1.0],
      pitch: [-0.38, 0.58],
    },
    neighbors: {
      north: "node_6b_northwest_focal_plinth",
      east: "node_6b_south_lagoon_arch",
      west: "node_6b_precinct_gate",
    },
  },
  // The inscribed true-north plinth and its master chime socket (survey §2-3, geometry lane's
  // verified Classic eye): low enough to read the marks and the socket.
  {
    nodeId: "node_6b_true_north_plinth",
    position: [6.56, 1.7, 0.2],
    quaternion: buildLookAtQuaternion([6.56, 1.7, 0.2], [8.2, 0.75, 0.1]),
    panBounds: {
      yaw: [-0.9, 0.9],
      pitch: [-0.45, 0.55],
    },
    neighbors: {
      north: "node_6b_north_weeping_maiden_plinth",
      south: "node_6b_southeast_plinth",
      west: "node_6b_central_urn_plinth",
    },
  },
  // The precinct gate back to the lagoon (survey §6): level eye (-25, 1.92, -5.5).
  {
    nodeId: "node_6b_precinct_gate",
    position: [-22.5, 1.7, 0.0],
    quaternion: buildLookAtQuaternion([-22.5, 1.7, 0.0], [-25.0, 1.5, 0.0]),
    panBounds: {
      yaw: [-0.9, 0.9],
      pitch: [-0.4, 0.5],
    },
    neighbors: {
      east: "node_6b_southwest_plinth",
    },
  },
];

export const ZONE_6B_WALK_BOUNDS: WalkBoundsDefinition = {
  spawn: [0.0, 0.0, 8.2],
  floors: [
    {
      min: [-10.5, -0.2, -10.5],
      max: [10.5, 3.5, 10.5],
    },
    {
      min: [-6.5, -0.2, 10.0],
      max: [6.5, 3.2, 13.0],
    },
    // The precinct walk back to the bronze gate (the level's nav has the real path).
    {
      min: [-24.5, -0.2, -2.5],
      max: [-6.0, 3.5, 2.5],
    },
  ],
  obstacles: [
    {
      min: [-1.4, 0.0, -1.4],
      max: [1.4, 3.0, 1.4],
    },
    {
      min: [-1.2, 0.0, -9.8],
      max: [1.2, 2.8, -8.0],
    },
    {
      min: [5.4, 0.0, -7.2],
      max: [7.4, 2.8, -5.2],
    },
    {
      min: [-7.4, 0.0, -7.2],
      max: [-5.4, 2.8, -5.2],
    },
  ],
};

/**
 * Zone-local (legacy frame): true north is local +X. Every point of interest sits on its real face
 * and answers only from its front. The plinth marks, the collars and the master socket appear
 * together once the decrypted emails name the rotunda (`PLINTH_MARKS`); the chord's reveal plays
 * from the puzzle itself (the floating acoustic-study narrator is retired: its clue line is the
 * inscription close-up, its dome line the dome exhibit).
 */
export const ZONE_6B_HOTSPOTS: readonly HotspotAnchor3D[] = [
  // Clues: the inscribed face of the true-north plinth.
  {
    hotspotId: "hotspot_6b_clue_weeping_maiden_inscriptions",
    ...palaceFindAnchor("clue_weeping_maiden_plinth_inscriptions"),
    target: {
      kind: "clue",
      clueId: "clue_weeping_maiden_plinth_inscriptions",
    },
  },
  // Puzzles: the master socket beside the north inscription.
  {
    hotspotId: "hotspot_6b_puzzle_12_rotunda_resonance",
    ...anchorAt([8.169, 0.55, 0.28], [-1, 0, 0], 2.4, 75),
    ...gateFields(P12_OPERABLE),
    target: {
      kind: "puzzle",
      puzzleId: "puzzle_12_whispering_rotunda_resonance",
    },
  },
  // Exhibits and barks
  {
    hotspotId: "hotspot_6b_octagonal_dome_vault",
    ...palaceFindAnchor("palace_rotunda_acoustic_dome"),
    target: { kind: "exhibit", id: "palace_rotunda_acoustic_dome" },
  },
  // The south cardinal figure itself, above its plinth face (no inscription talk here).
  {
    hotspotId: "hotspot_6b_weeping_maiden_plinth_north",
    ...anchorAt([-8.71, 1.4, 0], [1, 0, 0], 2.3, 75),
    target: {
      kind: "bark",
      barkId: "act4_bark_rotunda_weeping_maidens_inward",
    },
  },
  // An empty bronze collar on the south plinth, once the collars are revealed, until the chord.
  {
    hotspotId: "hotspot_6b_plinth_chime_socket",
    ...anchorAt([-8.17, 0.55, -0.28], [1, 0, 0], 2.2, 75),
    ...gateFields({ ...PLINTH_MARKS, retireWhen: [{ requiredFlags: ["solved_puzzle_12_rotunda_resonance"] }] }),
    target: { kind: "bark", barkId: "act4_bark_rotunda_chime_socket_empty" },
  },
  {
    hotspotId: "hotspot_6b_monumental_urn_pedestal",
    ...palaceFindAnchor("palace_rotunda_urn_seam"),
    target: { kind: "exhibit", id: "palace_rotunda_urn_seam" },
  },
  // The terrace rail over the lagoon.
  {
    hotspotId: "hotspot_6b_lagoon_water_edge",
    ...anchorAt([0, 1.04, 12.55], [0, 0, -1], 2.5),
    target: { kind: "bark", barkId: "act4_bark_rotunda_lagoon_reflection" },
  },
  // Zone Transitions (matching CANONICAL_ZONES.zone_6b_whispering_rotunda adjacentWalkableZones)
  {
    hotspotId: "hotspot_6b_to_6a_lagoon_pavilion",
    position: [0.0, 1.5, 11.2],
    interactionRadiusMeters: 2.6,
    target: { kind: "transition", targetZoneId: "zone_6a_lagoon_pavilion" },
  },
  {
    hotspotId: "hotspot_6b_to_6c_sub_plinth_chamber",
    position: [0.0, 0.85, -0.6],
    interactionRadiusMeters: 2.2,
    target: { kind: "transition", targetZoneId: "zone_6c_sub_plinth_chamber" },
    condition: {
      requiredFlags: ["passage_6c_palace_sub_plinth_open"],
    },
  },
];

export const zone_6b_whispering_rotunda: ZoneSceneParts<"zone_6b_whispering_rotunda"> =
  {
    zoneId: ZONE_ID,
    cameraNodes: ZONE_6B_CAMERA_NODES,
    walkBounds: ZONE_6B_WALK_BOUNDS,
    hotspots: ZONE_6B_HOTSPOTS,
    gpu: ZONE_6B_GPU_DESCRIPTOR,
    Props: Zone6bWhisperingRotundaProps,
    propsGpu: zone6bWhisperingRotundaPropsGpu,
  };
