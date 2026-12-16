import { escrowAnchor, presidioFinds, PresidioFinds, presidioPropsGpu } from "./PresidioFinds.js";
import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { DialogueCondition } from "../../contracts/dialogue.js";
import type { CameraNodeTransform, HotspotAnchor3D, WalkBoundsDefinition, ZoneSceneParts } from "../types.js";
import { buildPresidioPointLightPool, quatFromYawPitch } from "./kit.js";

export const ZONE_ID = "zone_2c_plotting_bunker" as const;

const POINT_LIGHT_POOL_5 = buildPresidioPointLightPool(ZONE_ID, 5, 5.5);

const BUNKER_CAMERA_NODES: readonly CameraNodeTransform[] = [
  {
    nodeId: "node_2c_blast_door_threshold",
    position: [0.0, 1.62, 3.55],
    quaternion: quatFromYawPitch(0, -0.06),
    panBounds: {
      yaw: [-0.85, 0.85],
      pitch: [-0.35, 0.32],
    },
    neighbors: {
      north: "node_2c_plotting_table_center",
      west: "node_2c_sliding_map_rack",
      east: "node_2c_relay_switchboard_rack",
      south: "node_2c_stair_landing",
    },
  },
  {
    nodeId: "node_2c_stair_landing",
    position: [0.35, 1.62, 3.65],
    quaternion: quatFromYawPitch(Math.PI, -0.06),
    panBounds: {
      yaw: [-0.85, 0.85],
      pitch: [-0.35, 0.42],
    },
    neighbors: {
      north: "node_2c_blast_door_threshold",
      east: "node_2c_blast_door_threshold",
      west: "node_2c_vestibule_map_rack",
    },
  },
  {
    nodeId: "node_2c_vestibule_map_rack",
    position: [-0.35, 1.62, 3.75],
    quaternion: quatFromYawPitch(Math.PI, -0.08),
    panBounds: {
      yaw: [-0.85, 0.85],
      pitch: [-0.45, 0.35],
    },
    neighbors: {
      east: "node_2c_stair_landing",
      south: "node_2c_stair_landing",
    },
  },
  {
    nodeId: "node_2c_sliding_map_rack",
    position: [-2.25, 1.62, 2.15],
    quaternion: quatFromYawPitch(Math.PI / 2, -0.05),
    panBounds: {
      yaw: [-0.8, 0.8],
      pitch: [-0.35, 0.32],
    },
    neighbors: {
      east: "node_2c_blast_door_threshold",
      north: "node_2c_range_drum_alcove",
    },
  },
  {
    nodeId: "node_2c_plotting_table_center",
    position: [0.0, 1.65, 0.35],
    quaternion: quatFromYawPitch(0, -0.15),
    panBounds: {
      yaw: [-1.25, 1.25],
      pitch: [-0.45, 0.35],
    },
    neighbors: {
      south: "node_2c_blast_door_threshold",
      west: "node_2c_range_drum_alcove",
      east: "node_2c_relay_switchboard_rack",
      north: "node_2c_stolen_crates_corner",
    },
  },
  {
    nodeId: "node_2c_relay_switchboard_rack",
    position: [2.15, 1.62, 0.35],
    quaternion: quatFromYawPitch(-Math.PI / 2, -0.08),
    panBounds: {
      yaw: [-0.9, 0.9],
      pitch: [-0.38, 0.35],
    },
    neighbors: {
      west: "node_2c_plotting_table_center",
      south: "node_2c_blast_door_threshold",
      north: "node_2c_stolen_crates_corner",
    },
  },
  {
    nodeId: "node_2c_range_drum_alcove",
    position: [-2.2, 1.62, -1.45],
    quaternion: quatFromYawPitch(0.55, -0.08),
    panBounds: {
      yaw: [-0.9, 0.9],
      pitch: [-0.38, 0.35],
    },
    neighbors: {
      south: "node_2c_sliding_map_rack",
      east: "node_2c_plotting_table_center",
      north: "node_2c_stolen_crates_corner",
    },
  },
  {
    nodeId: "node_2c_stolen_crates_corner",
    position: [0.2, 1.62, -2.35],
    quaternion: quatFromYawPitch(0.12, -0.14),
    panBounds: {
      yaw: [-1.05, 1.05],
      pitch: [-0.42, 0.35],
    },
    neighbors: {
      south: "node_2c_plotting_table_center",
      west: "node_2c_range_drum_alcove",
      east: "node_2c_relay_switchboard_rack",
    },
  },
] as const;

const BUNKER_WALK_BOUNDS: WalkBoundsDefinition = {
  spawn: [0.0, 0.0, 3.3],
  floors: [
    {
      min: [-3.4, -0.05, -3.5],
      max: [3.4, 0.25, 4.1],
    },
  ],
  obstacles: [
    // Central Coastal Artillery Plotting Board Table
    {
      min: [-1.15, 0.0, -0.75],
      max: [1.15, 1.05, 0.75],
    },
    // East Signal Corps Telephone & Plotting Relay Switchboard Rack
    {
      min: [2.45, 0.0, -2.4],
      max: [3.35, 2.35, 2.2],
    },
    // West Mechanical Range-Table Drums & Ballistic Computer Stand
    {
      min: [-3.35, 0.0, -2.1],
      max: [-2.45, 1.65, 0.8],
    },
    // North Stolen War Department & 1915 Exposition Archive Crates
    {
      min: [-1.8, 0.0, -3.45],
      max: [1.9, 1.45, -2.55],
    },
  ],
};

// The first look at the audit notice or the chime crate plays the discovery (lines 013-015) and
// completes the snoop. Taking the key in the archive only opens the passage.
const BEFORE_DISCOVERY: DialogueCondition = {
  requiredFlags: ["passage_2c_presidio_bunker_open"],
  forbiddenFlags: ["snooped_tessa_desk_and_bunker"],
};
const AFTER_DISCOVERY: DialogueCondition = {
  requiredFlags: ["passage_2c_presidio_bunker_open", "snooped_tessa_desk_and_bunker"],
};
const CHIME_CRATE_POSITION = [.65, .90, -2.76] as const;

export const BUNKER_HOTSPOTS: readonly HotspotAnchor3D[] = [
  {
    hotspotId: "hotspot_2c_dialogue_bunker_audit_discovery",
    position: presidioFinds.audit.position,
    facing: { normal: [0, 0, 1] },
    markerPosition: presidioFinds.audit.position,
    interactionRadiusMeters: 1.55,
    target: { kind: "dialogue", treeId: "tree_act4_presidio_bunker_discovery" },
    condition: BEFORE_DISCOVERY,
  },
  {
    hotspotId: "hotspot_2c_dialogue_bunker_chime_crate_discovery",
    position: CHIME_CRATE_POSITION,
    facing: { normal: [0, 0, 1] },
    interactionRadiusMeters: 1.55,
    target: { kind: "dialogue", treeId: "tree_act4_presidio_bunker_discovery" },
    condition: BEFORE_DISCOVERY,
  },

  // Clue sourced in zone_2c_plotting_bunker: rereadable once the discovery has played.
  {
    hotspotId: "hotspot_2c_clue_presidio_bunker_embezzlement_audit",
    position: presidioFinds.audit.position,
    facing: { normal: [0, 0, 1] },
    markerPosition: presidioFinds.audit.position,
    interactionRadiusMeters: 1.55,
    target: {
      kind: "clue",
      clueId: "clue_presidio_bunker_embezzlement_audit",
    },
    condition: AFTER_DISCOVERY,
  },

  {
    hotspotId: "hotspot_2c_gate_override_log",
    position: presidioFinds.log.position,
    facing: { normal: [0, 0, 1] },
    interactionRadiusMeters: 1.65,
    condition: { requiredFlags: ["passage_2c_presidio_bunker_open"] },
    target: { kind: "exhibit", id: "presidio_gate_override_log" },
  },

  {
    hotspotId: "hotspot_2c_escrow_letter",
    ...escrowAnchor,
    facing: { normal: [0, 0, 1] },
    interactionRadiusMeters: 1.65,
    condition: { requiredFlags: ["snooped_tessa_desk_and_bunker"] },
    target: { kind: "exhibit", id: "presidio_escrow_letter" },
  },

  // Items found / granted in zone_2c_plotting_bunker. The discovery hands over the chimes, so this
  // pickup only appears if a save reaches the searched bunker without them.
  {
    hotspotId: "hotspot_2c_item_1915_brass_exposition_chimes",
    position: CHIME_CRATE_POSITION,
    facing: { normal: [0, 0, 1] },
    interactionRadiusMeters: 1.55,
    target: {
      kind: "item",
      itemId: "item_1915_brass_exposition_chimes",
    },
    condition: AFTER_DISCOVERY,
  },
  {
    // Generated marker retained for compatibility. The key belongs in the archive desk.
    hotspotId: "hotspot_2c_item_crissy_field_ordnance_ledger_key",
    retireWhen: [{}],
    position: [-0.15, 1.08, 3.85],
    interactionRadiusMeters: 1.5,
    target: {
      kind: "item",
      itemId: "item_crissy_field_ordnance_ledger_key",
    },
    condition: {
      requiredFlags: ["snoop_tessa_crissy_field_active"],
    },
  },

  // Canonical Voiced Inspection Barks (matching exact bark.hotspotId values)
  {
    hotspotId: "hotspot_2c_coastal_plotting_board",
    position: [-.78, 1.09, .31],
    // Free-standing table: answer from every side.
    interactionRadiusMeters: 1.65,
    target: {
      kind: "bark",
      barkId: "bark_2c_vintage_artillery_relays",
    },
    condition: {
      requiredFlags: ["passage_2c_presidio_bunker_open"],
    },
  },
  {
    hotspotId: "hotspot_2c_stolen_archive_crates",
    position: [.65, .43, -2.638],
    facing: { normal: [0, 0, 1] },
    interactionRadiusMeters: 1.65,
    target: {
      kind: "bark",
      barkId: "bark_2c_stenciled_archive_crates",
    },
    condition: {
      requiredFlags: ["passage_2c_presidio_bunker_open"],
    },
  },
  {
    hotspotId: "hotspot_2c_ordnance_crates",
    position: [-.68, .43, -2.618],
    facing: { normal: [0, 0, 1] },
    interactionRadiusMeters: 1.65,
    target: {
      kind: "bark",
      barkId: "act4_bark_bunker_stolen_crates",
    },
    condition: {
      requiredFlags: ["act4_started"],
    },
  },
  {
    hotspotId: "hotspot_2c_artillery_plotting_table",
    position: [-.24, 1.006, .13],
    // Free-standing table: answer from every side.
    interactionRadiusMeters: 1.65,
    target: {
      kind: "bark",
      barkId: "act4_bark_bunker_plotting_board",
    },
    condition: {
      requiredFlags: ["act4_started"],
    },
  },

  // Walkable Transition back to Zone 2B Battery Overlook
  {
    hotspotId: "hotspot_2c_transition_battery_overlook",
    position: [0.0, 1.15, 3.98],
    interactionRadiusMeters: 2.0,
    target: {
      kind: "transition",
      targetZoneId: "zone_2b_battery_overlook",
    },
  },
] as const;

// Legacy procedural scene: each hotspot adds one 8-triangle marker draw.
const BUNKER_GPU_DESCRIPTOR: ZoneGpuDescriptor = {
  mobile: {
    pointLights: POINT_LIGHT_POOL_5.slice(0, 2),
    nonInstancedTriangles: 4_156,
    nonInstancedDrawCalls: 38,
    instancedMeshes: [
      {
        meshId: "instanced_2c_rivet_steel_wall_ribs",
        instanceCount: 16,
        trianglesPerInstance: 180,
        drawCalls: 1,
      },
      {
        meshId: "instanced_2c_signal_relay_modules",
        instanceCount: 20,
        trianglesPerInstance: 192,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 0,
    shadowPassTrianglesPerLight: 0,
  },
  laptop: {
    pointLights: POINT_LIGHT_POOL_5.slice(0, 3),
    nonInstancedTriangles: 9_314,
    nonInstancedDrawCalls: 42,
    instancedMeshes: [
      {
        meshId: "instanced_2c_rivet_steel_wall_ribs",
        instanceCount: 24,
        trianglesPerInstance: 384,
        drawCalls: 1,
      },
      {
        meshId: "instanced_2c_signal_relay_modules",
        instanceCount: 32,
        trianglesPerInstance: 300,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 1,
    shadowPassTrianglesPerLight: 28_000,
  },
  ultra: {
    pointLights: POINT_LIGHT_POOL_5.slice(0, 5),
    nonInstancedTriangles: 19_242,
    nonInstancedDrawCalls: 49,
    instancedMeshes: [
      {
        meshId: "instanced_2c_rivet_steel_wall_ribs",
        instanceCount: 32,
        trianglesPerInstance: 816,
        drawCalls: 1,
      },
      {
        meshId: "instanced_2c_signal_relay_modules",
        instanceCount: 44,
        trianglesPerInstance: 432,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 1,
    shadowPassTrianglesPerLight: 63_332,
  },
};

export const zone2cPlottingBunkerScene: ZoneSceneParts<"zone_2c_plotting_bunker"> = {
  zoneId: ZONE_ID,
  cameraNodes: BUNKER_CAMERA_NODES,
  walkBounds: BUNKER_WALK_BOUNDS,
  hotspots: BUNKER_HOTSPOTS,
  Props: ({ graphicsTier }) => <PresidioFinds room="bunker" graphicsTier={graphicsTier} />,
  propsGpu: presidioPropsGpu("bunker"),
  gpu: BUNKER_GPU_DESCRIPTOR,
};
