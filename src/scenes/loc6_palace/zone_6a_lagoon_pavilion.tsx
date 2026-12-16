import "@react-three/fiber";
import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { CameraNodeTransform, HotspotAnchor3D, WalkBoundsDefinition, ZoneSceneParts } from "../types.js";
import {
  P05_OPERABLE, PALACE_NIGHT, VIP_GUARDED, VIP_SNOOP, anchorAt, gateFields, palaceFindAnchor, withCondition,
} from "../../data/finds/palace.js";
import { buildLookAtQuaternion, createPalacePointLightPoolEntries } from "./kit.js";
import { Zone6aLagoonPavilionProps, zone6aLagoonPavilionPropsGpu } from "./PalaceStoryProps.js";

export const ZONE_ID = "zone_6a_lagoon_pavilion" as const;

const POINT_LIGHT_POOL_ENTRIES = createPalacePointLightPoolEntries(ZONE_ID, 6);

export const ZONE_6A_GPU_DESCRIPTOR: ZoneGpuDescriptor = {
  // Include the fully lit night panorama in each tier.
  mobile: {
    pointLights: POINT_LIGHT_POOL_ENTRIES.slice(0, 2),
    nonInstancedTriangles: 6206,
    nonInstancedDrawCalls: 27,
    instancedMeshes: [
      {
        meshId: "corinthian_colonnade_flutes",
        instanceCount: 24,
        trianglesPerInstance: 1360,
        drawCalls: 1,
      },
      {
        meshId: "monumental_urn_pedestals",
        instanceCount: 8,
        trianglesPerInstance: 832,
        drawCalls: 1,
      },
      {
        meshId: "keynote_truss_spots",
        instanceCount: 16,
        trianglesPerInstance: 200,
        drawCalls: 1,
      },
      {
        meshId: "lagoon_balustrade_posts",
        instanceCount: 32,
        trianglesPerInstance: 224,
        drawCalls: 1,
      },
      {
        meshId: "server_rack_blades",
        instanceCount: 18,
        trianglesPerInstance: 128,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 0,
    shadowPassTrianglesPerLight: 0,
  },
  laptop: {
    pointLights: POINT_LIGHT_POOL_ENTRIES.slice(0, 4),
    nonInstancedTriangles: 18192,
    nonInstancedDrawCalls: 35,
    instancedMeshes: [
      {
        meshId: "corinthian_colonnade_flutes",
        instanceCount: 36,
        trianglesPerInstance: 1360,
        drawCalls: 1,
      },
      {
        meshId: "monumental_urn_pedestals",
        instanceCount: 12,
        trianglesPerInstance: 832,
        drawCalls: 1,
      },
      {
        meshId: "keynote_truss_spots",
        instanceCount: 24,
        trianglesPerInstance: 200,
        drawCalls: 1,
      },
      {
        meshId: "lagoon_balustrade_posts",
        instanceCount: 48,
        trianglesPerInstance: 224,
        drawCalls: 1,
      },
      {
        meshId: "server_rack_blades",
        instanceCount: 28,
        trianglesPerInstance: 128,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 1,
    shadowPassTrianglesPerLight: 59180,
  },
  ultra: {
    pointLights: POINT_LIGHT_POOL_ENTRIES.slice(0, 6),
    nonInstancedTriangles: 67506,
    nonInstancedDrawCalls: 44,
    instancedMeshes: [
      {
        meshId: "corinthian_colonnade_flutes",
        instanceCount: 48,
        trianglesPerInstance: 1360,
        drawCalls: 1,
      },
      {
        meshId: "monumental_urn_pedestals",
        instanceCount: 16,
        trianglesPerInstance: 832,
        drawCalls: 1,
      },
      {
        meshId: "keynote_truss_spots",
        instanceCount: 36,
        trianglesPerInstance: 200,
        drawCalls: 1,
      },
      {
        meshId: "lagoon_balustrade_posts",
        instanceCount: 64,
        trianglesPerInstance: 224,
        drawCalls: 1,
      },
      {
        meshId: "server_rack_blades",
        instanceCount: 36,
        trianglesPerInstance: 128,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 2,
    shadowPassTrianglesPerLight: 78828,
  },
};

export const ZONE_6A_CAMERA_NODES: readonly CameraNodeTransform[] = [
  {
    nodeId: "node_6a_marina_curb_entry",
    position: [0.0, 1.7, 11.2],
    quaternion: buildLookAtQuaternion([0.0, 1.7, 11.2], [0.0, 1.9, 2.0]),
    panBounds: {
      yaw: [-0.85, 0.85],
      pitch: [-0.35, 0.45],
    },
    neighbors: {
      north: "node_6a_lagoon_promenade_center",
      east: "node_6a_matcha_catering_tent",
      west: "node_6a_searchlight_console",
    },
  },
  {
    nodeId: "node_6a_lagoon_promenade_center",
    position: [0.0, 1.7, 5.0],
    quaternion: buildLookAtQuaternion([0.0, 1.7, 5.0], [0.0, 2.4, -7.5]),
    panBounds: {
      yaw: [-1.15, 1.15],
      pitch: [-0.4, 0.52],
    },
    neighbors: {
      south: "node_6a_marina_curb_entry",
      north: "node_6a_keynote_podium_bridge",
      west: "node_6a_searchlight_console",
      east: "node_6a_holo_1906_display",
    },
  },
  {
    nodeId: "node_6a_searchlight_console",
    position: [-5.9, 1.7, 4.2],
    quaternion: buildLookAtQuaternion([-5.9, 1.7, 4.2], [-5.9, 1.4, 1.5]),
    panBounds: {
      yaw: [-0.95, 0.95],
      pitch: [-0.45, 0.48],
    },
    neighbors: {
      east: "node_6a_lagoon_promenade_center",
      south: "node_6a_marina_curb_entry",
      north: "node_6a_rotunda_colonnade_arch",
    },
  },
  {
    nodeId: "node_6a_holo_1906_display",
    position: [5.6, 1.7, 4.2],
    quaternion: buildLookAtQuaternion([5.6, 1.7, 4.2], [5.8, 1.8, 1.4]),
    panBounds: {
      yaw: [-0.95, 0.95],
      pitch: [-0.4, 0.45],
    },
    neighbors: {
      west: "node_6a_lagoon_promenade_center",
      south: "node_6a_matcha_catering_tent",
      north: "node_6a_vip_backstage_rack",
    },
  },
  {
    // East of the tent: frames the matcha menu and, past the tent's east end, the receiver behind it.
    nodeId: "node_6a_matcha_catering_tent",
    position: [11.9, 1.7, 8.3],
    quaternion: buildLookAtQuaternion([11.9, 1.7, 8.3], [9.4, 1.3, 5.6]),
    panBounds: {
      yaw: [-0.9, 0.9],
      pitch: [-0.38, 0.42],
    },
    neighbors: {
      west: "node_6a_marina_curb_entry",
      north: "node_6a_holo_1906_display",
    },
  },
  {
    nodeId: "node_6a_keynote_podium_bridge",
    position: [0.0, 1.8, -2.2],
    quaternion: buildLookAtQuaternion([0.0, 1.8, -2.2], [0.0, 2.6, -10.5]),
    panBounds: {
      yaw: [-1.2, 1.2],
      pitch: [-0.38, 0.55],
    },
    neighbors: {
      south: "node_6a_lagoon_promenade_center",
      east: "node_6a_vip_backstage_rack",
      west: "node_6a_rotunda_colonnade_arch",
    },
  },
  {
    nodeId: "node_6a_vip_backstage_rack",
    position: [8.0, 1.7, -1.8],
    quaternion: buildLookAtQuaternion([8.0, 1.7, -1.8], [9.4, 1.6, -4.1]),
    panBounds: {
      yaw: [-0.85, 0.85],
      pitch: [-0.42, 0.42],
    },
    neighbors: {
      south: "node_6a_holo_1906_display",
      west: "node_6a_keynote_podium_bridge",
    },
  },
  {
    nodeId: "node_6a_rotunda_colonnade_arch",
    position: [-8.4, 1.7, -1.6],
    quaternion: buildLookAtQuaternion([-8.4, 1.7, -1.6], [-10.8, 2.2, -4.6]),
    panBounds: {
      yaw: [-0.9, 0.9],
      pitch: [-0.35, 0.5],
    },
    neighbors: {
      south: "node_6a_searchlight_console",
      east: "node_6a_keynote_podium_bridge",
      west: "node_6a_precinct_gate",
    },
  },
  // The precinct gate to the rotunda (survey §6): a stop in front of the bronze gate and its sign.
  {
    nodeId: "node_6a_precinct_gate",
    position: [-25.0, 1.7, -1.5],
    quaternion: buildLookAtQuaternion([-25.0, 1.7, -1.5], [-25.0, 1.6, -4.5]),
    panBounds: {
      yaw: [-0.9, 0.9],
      pitch: [-0.4, 0.5],
    },
    neighbors: {
      east: "node_6a_rotunda_colonnade_arch",
    },
  },
];

export const ZONE_6A_WALK_BOUNDS: WalkBoundsDefinition = {
  spawn: [0.0, 0.0, 9.5],
  floors: [
    {
      min: [-12.0, -0.2, -3.5],
      max: [12.6, 3.2, 13.0],
    },
    {
      min: [-4.5, -0.2, -9.0],
      max: [4.5, 3.2, -3.0],
    },
    {
      min: [5.0, -0.2, -6.5],
      max: [11.5, 3.2, -1.0],
    },
    // The precinct walk west to the bronze gate (the level's nav has the real path).
    {
      min: [-26.5, -0.2, -3.0],
      max: [-11.9, 3.2, 0.5],
    },
  ],
  obstacles: [
    {
      min: [-7.2, 0.0, 1.2],
      max: [-4.6, 2.2, 3.2],
    },
    {
      min: [4.6, 0.0, 0.6],
      max: [7.0, 2.4, 2.8],
    },
    {
      min: [7.2, 0.0, 5.4],
      max: [10.4, 2.2, 7.4],
    },
    {
      min: [8.4, 0.0, -5.2],
      max: [10.8, 2.8, -2.8],
    },
    {
      min: [-11.5, 0.0, -3.8],
      max: [-4.8, 1.4, -3.1],
    },
  ],
};

/**
 * Every point of interest sits on its real object and answers only from its front (survey §2, the
 * geometry lane's ray-measured faces). Finds share their story gate with the object they are on
 * (`src/data/finds/palace.ts`). Retired: the floating partner phone (the call is in the phone), the
 * duplicate chart bark (one chart, one clue), and the world trigger for the drone-catch fail (S8 plays
 * only when the firewall puzzle really fails).
 */
export const ZONE_6A_HOTSPOTS: readonly HotspotAnchor3D[] = [
  // Clues
  {
    hotspotId: "hotspot_6a_clue_maybeck_1915_color_notes",
    ...palaceFindAnchor("clue_maybeck_1915_color_notes"),
    target: { kind: "clue", clueId: "clue_maybeck_1915_color_notes" },
  },
  {
    hotspotId: "hotspot_6a_clue_conspiracy_emails",
    ...palaceFindAnchor("clue_pythia_tessa_conspiracy_emails"),
    target: { kind: "clue", clueId: "clue_pythia_tessa_conspiracy_emails" },
  },
  // Items
  {
    hotspotId: "hotspot_6a_item_1915_scintillator_gobos",
    ...palaceFindAnchor("item_1915_scintillator_color_gobos"),
    target: { kind: "item", itemId: "item_1915_scintillator_color_gobos" },
  },
  // Puzzles: the searchlight panel on the cabinet front, the firewall keypad on the rack screen.
  {
    hotspotId: "hotspot_6a_puzzle_05_rgb_searchlight",
    ...anchorAt([-5.9, 1.057, 2.527], [0, 0, 1], 2.2),
    ...gateFields(P05_OPERABLE),
    target: { kind: "puzzle", puzzleId: "puzzle_05_keynote_rgb_searchlight" },
  },
  {
    hotspotId: "hotspot_6a_puzzle_23_tensor_firewall",
    ...anchorAt([9.3, 1.25, -3.034], [0, 0, 1], 2.2),
    ...gateFields(withCondition(VIP_SNOOP, { requiredClues: ["clue_oracle_edge_ai_board_serial"] })),
    target: { kind: "puzzle", puzzleId: "puzzle_23_pythia_tensor_firewall" },
  },
  // Dialogue Trees. The founder keeps watch over her rack from the stage wing (her standee stands
  // here); during the rehearsal she is at the podium mic and cannot be questioned.
  {
    hotspotId: "hotspot_6a_dialogue_keynote_founder",
    position: [7.0, 1.37, -1.6],
    interactionRadiusMeters: 2.6,
    ...gateFields(PALACE_NIGHT),
    target: { kind: "dialogue", treeId: "tree_act4_mira_lagoon_keynote" },
  },
  // Slipping behind the VIP curtain while she rehearses (the mic handoff also plays once on the solve).
  {
    hotspotId: "hotspot_6a_dialogue_vip_terminal_snoop",
    ...anchorAt([7.85, 1.5, -2.52], [0, 0, 1], 2.4),
    ...gateFields(VIP_SNOOP),
    target: { kind: "dialogue", treeId: "tree_act4_vip_pavilion_terminal_snoop" },
  },
  // Exhibits (painted close-ups; the recorded barks play over them) and barks
  {
    hotspotId: "hotspot_6a_holo_1906_mesh",
    ...palaceFindAnchor("palace_hologram_1906"),
    target: { kind: "exhibit", id: "palace_hologram_1906" },
  },
  {
    hotspotId: "hotspot_6a_ceremonial_matcha_bar",
    ...palaceFindAnchor("palace_matcha_bar"),
    target: { kind: "exhibit", id: "palace_matcha_bar" },
  },
  {
    hotspotId: "hotspot_6a_rgb_searchlight_console",
    ...palaceFindAnchor("palace_scintillator_console"),
    target: { kind: "exhibit", id: "palace_scintillator_console" },
  },
  {
    hotspotId: "hotspot_6a_backstage_compute_terminal",
    ...anchorAt([9.3, 1.25, -2.985], [0, 0, 1], 2.2),
    ...gateFields(VIP_GUARDED),
    target: { kind: "bark", barkId: "act4_bark_vip_terminal_guarded" },
  },
  {
    hotspotId: "hotspot_6a_hidden_sdr_tripod",
    ...palaceFindAnchor("palace_sdr_tripod"),
    target: { kind: "exhibit", id: "palace_sdr_tripod" },
  },
  {
    hotspotId: "hotspot_6a_marina_curb_zone",
    ...palaceFindAnchor("palace_wayfarer_pickup"),
    target: { kind: "exhibit", id: "palace_wayfarer_pickup" },
  },
  {
    hotspotId: "hotspot_6a_drone_docking_case",
    ...palaceFindAnchor("palace_drone_unit_two"),
    target: { kind: "exhibit", id: "palace_drone_unit_two" },
  },
  // Zone Transitions (walkable + transit links from CANONICAL_ZONES.zone_6a_lagoon_pavilion)
  {
    hotspotId: "hotspot_6a_to_6b_whispering_rotunda",
    position: [-10.5, 1.6, -3.2],
    interactionRadiusMeters: 2.6,
    target: { kind: "transition", targetZoneId: "zone_6b_whispering_rotunda" },
  },
  // The two pickup-post signs at the curb (painted both sides); travel needs the transit pass.
  {
    hotspotId: "hotspot_6a_transit_to_1a_parlor",
    ...anchorAt([-1.8, 2.3, 12.668], [0, 0, -1], 2.5),
    target: { kind: "transition", targetZoneId: "zone_1a_parlor" },
    condition: {
      requiredItems: ["item_sf_clipper_transit_pass"],
    },
  },
  {
    hotspotId: "hotspot_6a_transit_to_2a_military_archive",
    ...anchorAt([1.8, 2.3, 12.668], [0, 0, -1], 2.5),
    target: { kind: "transition", targetZoneId: "zone_2a_military_archive" },
    condition: {
      requiredItems: ["item_sf_clipper_transit_pass"],
    },
  },
];

export const zone_6a_lagoon_pavilion: ZoneSceneParts<"zone_6a_lagoon_pavilion"> =
  {
    zoneId: ZONE_ID,
    cameraNodes: ZONE_6A_CAMERA_NODES,
    walkBounds: ZONE_6A_WALK_BOUNDS,
    hotspots: ZONE_6A_HOTSPOTS,
    gpu: ZONE_6A_GPU_DESCRIPTOR,
    Props: Zone6aLagoonPavilionProps,
    propsGpu: zone6aLagoonPavilionPropsGpu,
  };
