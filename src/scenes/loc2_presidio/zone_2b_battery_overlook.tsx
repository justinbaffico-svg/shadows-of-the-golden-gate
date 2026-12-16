import { presidioFinds, PresidioFinds, presidioPropsGpu } from "./PresidioFinds.js";
import type { ReactElement } from "react";
import { WaterSurface, waterPresetForTimeOfDay } from "../shared/water.js";
import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { CameraNodeTransform, HotspotAnchor3D, WalkBoundsDefinition, ZoneSceneParts, ZoneSceneProps } from "../types.js";
import { buildPresidioPointLightPool, quatFromYawPitch } from "./kit.js";

export const ZONE_ID = "zone_2b_battery_overlook" as const;

const POINT_LIGHT_POOL_6 = buildPresidioPointLightPool(ZONE_ID, 6, 5.5);

const BATTERY_CAMERA_NODES: readonly CameraNodeTransform[] = [
  {
    nodeId: "node_2b_archive_terrace_steps",
    position: [0.0, 1.7, 5.2],
    quaternion: quatFromYawPitch(0, -0.05),
    panBounds: {
      yaw: [-1.0, 1.0],
      pitch: [-0.35, 0.4],
    },
    neighbors: {
      north: "node_2b_gun_pit_center",
      west: "node_2b_eucalyptus_windbreak",
      east: "node_2b_bunker_map_alcove",
      south: "node_2b_archive_rear_stoop",
    },
  },
  {
    nodeId: "node_2b_archive_rear_stoop",
    position: [0.0, 1.7, 4.9],
    quaternion: quatFromYawPitch(Math.PI, -0.05),
    panBounds: {
      yaw: [-0.9, 0.9],
      pitch: [-0.38, 0.35],
    },
    neighbors: {
      north: "node_2b_archive_terrace_steps",
    },
  },
  {
    nodeId: "node_2b_gun_pit_center",
    position: [0.0, 1.65, 1.1],
    quaternion: quatFromYawPitch(0, -0.12),
    panBounds: {
      yaw: [-1.35, 1.35],
      pitch: [-0.45, 0.4],
    },
    neighbors: {
      south: "node_2b_archive_terrace_steps",
      north: "node_2b_azimuth_parapet",
      west: "node_2b_eucalyptus_windbreak",
      east: "node_2b_bunker_map_alcove",
    },
  },
  {
    nodeId: "node_2b_azimuth_parapet",
    position: [0.0, 1.75, -3.35],
    quaternion: quatFromYawPitch(0.38, -0.08),
    panBounds: {
      yaw: [-1.15, 1.15],
      pitch: [-0.42, 0.42],
    },
    neighbors: {
      south: "node_2b_gun_pit_center",
      west: "node_2b_coastal_trailhead",
      east: "node_2b_bunker_map_alcove",
    },
  },
  {
    nodeId: "node_2b_eucalyptus_windbreak",
    position: [-3.6, 1.7, 1.2],
    quaternion: quatFromYawPitch(-0.52, -0.04),
    panBounds: {
      yaw: [-0.95, 0.95],
      pitch: [-0.35, 0.42],
    },
    neighbors: {
      east: "node_2b_gun_pit_center",
      south: "node_2b_archive_terrace_steps",
      north: "node_2b_coastal_trailhead",
    },
  },
  {
    nodeId: "node_2b_bunker_map_alcove",
    position: [3.45, 1.65, -1.15],
    quaternion: quatFromYawPitch(-Math.PI / 2, -0.06),
    panBounds: {
      yaw: [-0.9, 0.9],
      pitch: [-0.38, 0.35],
    },
    neighbors: {
      west: "node_2b_gun_pit_center",
      south: "node_2b_archive_terrace_steps",
      north: "node_2b_azimuth_parapet",
    },
  },
  {
    nodeId: "node_2b_coastal_trailhead",
    position: [-3.75, 1.7, -3.1],
    quaternion: quatFromYawPitch(0.62, -0.05),
    panBounds: {
      yaw: [-0.95, 0.95],
      pitch: [-0.35, 0.4],
    },
    neighbors: {
      south: "node_2b_eucalyptus_windbreak",
      east: "node_2b_azimuth_parapet",
    },
  },
] as const;

const BATTERY_WALK_BOUNDS: WalkBoundsDefinition = {
  spawn: [0.0, 0.0, 4.8],
  floors: [
    {
      min: [-6.2, -0.1, -5.2],
      max: [6.2, 0.35, 6.2],
    },
  ],
  obstacles: [
    // Disappearing-Carriage Concrete Gun Mount Pedestal (Center)
    {
      min: [-1.35, 0.0, -1.35],
      max: [1.35, 1.15, 1.35],
    },
    // Seaward Endicott Concrete Parapet Breastwork (North)
    {
      min: [-5.8, 0.0, -5.15],
      max: [5.8, 1.4, -4.25],
    },
    // West Eucalyptus Windbreak Grove Berm
    {
      min: [-6.15, 0.0, -2.5],
      max: [-4.65, 2.5, 3.8],
    },
    // East Battery Magazine Wall & Sliding Map-Rack Alcove
    {
      min: [4.55, 0.0, -3.6],
      max: [6.1, 2.8, 2.6],
    },
  ],
};

export const BATTERY_HOTSPOTS: readonly HotspotAnchor3D[] = [
  // Clue sourced in zone_2b_battery_overlook
  {
    hotspotId: "hotspot_2b_clue_battery_azimuth_plaque",
    position: presidioFinds.azimuth.position,
    facing: { normal: [0, 0, 1] },
    interactionRadiusMeters: 1.6,
    target: {
      kind: "clue",
      clueId: "clue_battery_azimuth_plaque",
    },
  },

  // Item found in zone_2b_battery_overlook
  {
    hotspotId: "hotspot_2b_item_helmholtz_resonator_gauge",
    position: [.55, 1.29, -4.42],
    facing: { normal: [0, 0, 1] },
    interactionRadiusMeters: 1.55,
    target: {
      kind: "item",
      itemId: "item_helmholtz_resonator_gauge",
    },
    condition: {
      requiredFlags: ["act2_started"],
    },
  },

  // Secondary zone acoustic reference hotspot for Puzzle 22
  {
    hotspotId: "hotspot_2b_puzzle_22_foghorn_reference_post",
    position: [-1.25, 1.38, -4.39],
    facing: { normal: [0, 0, 1] },
    interactionRadiusMeters: 1.55,
    target: {
      kind: "puzzle",
      puzzleId: "puzzle_22_deepfake_foghorn_spectrogram",
    },
    condition: {
      requiredFlags: ["act4_started"],
    },
  },

  // Canonical Voiced Inspection Barks (matching exact bark.hotspotId values)
  {
    hotspotId: "hotspot_2b_disappearing_gun_bolts",
    position: [0, .805, .54],
    facing: { normal: [0, 0, 1] },
    retireWhen: [{ requiredFlags: ["act2_started"] }],
    interactionRadiusMeters: 1.75,
    target: {
      kind: "bark",
      barkId: "bark_2b_disappearing_carriage_pit",
    },
  },
  {
    hotspotId: "hotspot_2b_golden_gate_narrows_view",
    position: [-1.65, 1.36, -4.18],
    facing: { normal: [0, 0, 1] },
    interactionRadiusMeters: 1.85,
    target: {
      kind: "bark",
      barkId: "bark_2b_golden_gate_foghorn_listen",
    },
  },
  {
    hotspotId: "hotspot_2b_fort_point_trailhead",
    position: [-4.82, 1.25, -3.90],
    facing: { normal: [1, 0, 0] },
    interactionRadiusMeters: 1.7,
    target: {
      kind: "bark",
      barkId: "bark_2b_coastal_trail_sign_locked",
    },
    condition: {
      forbiddenFlags: ["solved_puzzle_07_wigwag_cipher"],
    },
  },
  {
    hotspotId: "hotspot_2b_eucalyptus_grove",
    position: [-4.97, 1.18, .85],
    facing: { normal: [1, 0, 0] },
    retireWhen: [{ requiredFlags: ["act2_started"] }],
    interactionRadiusMeters: 1.8,
    target: {
      kind: "bark",
      barkId: "bark_2b_eucalyptus_windbreak",
    },
  },
  {
    hotspotId: "hotspot_2b_disappearing_carriage_bolts",
    position: [.38, .805, .38],
    facing: { normal: [.7, 0, .7] },
    interactionRadiusMeters: 1.65,
    target: {
      kind: "bark",
      barkId: "act2_bark_battery_carriage_bolts",
    },
    condition: {
      requiredFlags: ["act2_started"],
    },
  },
  {
    hotspotId: "hotspot_2b_eucalyptus_windbreak",
    position: [-4.97, 1.18, .85],
    facing: { normal: [1, 0, 0] },
    interactionRadiusMeters: 1.75,
    target: {
      kind: "bark",
      barkId: "act2_bark_battery_eucalyptus_fog",
    },
    condition: {
      requiredFlags: ["act2_started"],
    },
  },

  // The closed map rack: the rollers, the blast door behind it and the fresh filings on the sill
  // (act1_battery_004, 007). Gone once the curator's key opens the passage.
  {
    hotspotId: "hotspot_2b_dialogue_bunker_map_rack",
    position: [4.70, 1.45, -1.2],
    facing: { normal: [-1, 0, 0] },
    interactionRadiusMeters: 1.65,
    target: {
      kind: "dialogue",
      treeId: "act1_presidio_battery_map_rack",
    },
    condition: {
      forbiddenFlags: ["passage_2c_presidio_bunker_open"],
    },
  },

  // Walkable, Hidden-Passage & Coastal Trail Transitions
  {
    hotspotId: "hotspot_2b_transition_military_archive",
    position: [0.0, 1.1, 5.75],
    interactionRadiusMeters: 1.8,
    target: {
      kind: "transition",
      targetZoneId: "zone_2a_military_archive",
    },
  },
  {
    hotspotId: "hotspot_2b_transition_plotting_bunker",
    position: [4.45, 1.2, -1.2],
    interactionRadiusMeters: 1.65,
    target: {
      kind: "transition",
      targetZoneId: "zone_2c_plotting_bunker",
    },
    condition: {
      requiredFlags: ["passage_2c_presidio_bunker_open"],
    },
  },
  {
    hotspotId: "hotspot_2b_transition_fort_courtyard",
    position: [-4.45, 1.15, -3.95],
    interactionRadiusMeters: 1.8,
    target: {
      kind: "transition",
      targetZoneId: "zone_4a_fort_courtyard",
    },
  },
] as const;

const BATTERY_GPU_DESCRIPTOR: ZoneGpuDescriptor = {
  // Include the fully lit night panorama in each tier.
  mobile: {
    pointLights: POINT_LIGHT_POOL_6.slice(0, 2),
    nonInstancedTriangles: 7630,
    nonInstancedDrawCalls: 36,
    instancedMeshes: [
      {
        meshId: "instanced_2b_eucalyptus_trunks",
        instanceCount: 14,
        trianglesPerInstance: 176,
        drawCalls: 1,
      },
      {
        meshId: "instanced_2b_gun_pit_anchor_bolts",
        instanceCount: 24,
        trianglesPerInstance: 112,
        drawCalls: 1,
      },
      {
        meshId: "instanced_2b_iron_safety_railings",
        instanceCount: 18,
        trianglesPerInstance: 112,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 0,
    shadowPassTrianglesPerLight: 0,
  },
  laptop: {
    pointLights: POINT_LIGHT_POOL_6.slice(0, 4),
    nonInstancedTriangles: 15734,
    nonInstancedDrawCalls: 42,
    instancedMeshes: [
      {
        meshId: "instanced_2b_eucalyptus_trunks",
        instanceCount: 22,
        trianglesPerInstance: 360,
        drawCalls: 1,
      },
      {
        meshId: "instanced_2b_gun_pit_anchor_bolts",
        instanceCount: 36,
        trianglesPerInstance: 216,
        drawCalls: 1,
      },
      {
        meshId: "instanced_2b_iron_safety_railings",
        instanceCount: 28,
        trianglesPerInstance: 240,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 1,
    shadowPassTrianglesPerLight: 35_000,
  },
  ultra: {
    pointLights: POINT_LIGHT_POOL_6.slice(0, 6),
    nonInstancedTriangles: 31214,
    nonInstancedDrawCalls: 49,
    instancedMeshes: [
      {
        meshId: "instanced_2b_eucalyptus_trunks",
        instanceCount: 32,
        trianglesPerInstance: 608,
        drawCalls: 1,
      },
      {
        meshId: "instanced_2b_gun_pit_anchor_bolts",
        instanceCount: 48,
        trianglesPerInstance: 352,
        drawCalls: 1,
      },
      {
        meshId: "instanced_2b_iron_safety_railings",
        instanceCount: 36,
        trianglesPerInstance: 416,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 2,
    shadowPassTrianglesPerLight: 54_000,
  },
};

/**
 * Hosted by `level_2_presidio` (zone-local metres, mounted under the zone origin = the main gun
 * pedestal on the battery deck, 14.7 m above level zero). The level's glb draws the battery, the
 * glacis and the bluff; the strait below it is the shared animated water surface, which the level
 * atmosphere does not supply, so it lives here: its top sits at level y -3 (where the
 * `goldenGateStrait` silhouettes meet the water) and it starts at the foot of the bluff.
 * Nothing in the battery is story-reactive in the legacy scene.
 */
const PRESIDIO_WATER_POSITION = [0, -17.7, -141] as const;
const PRESIDIO_WATER_SIZE = [480, 220] as const;

export function Zone2bBatteryOverlookProps({ graphicsTier, timeOfDay }: ZoneSceneProps): ReactElement {
  return (
    <group name="zone_2b_battery_overlook_props">
      <PresidioFinds room="battery" />
      <WaterSurface bayView="presidio"
        tier={graphicsTier}
        preset={waterPresetForTimeOfDay(timeOfDay)}
        position={PRESIDIO_WATER_POSITION}
        size={PRESIDIO_WATER_SIZE}
      />
    </group>
  );
}

export const zone2bBatteryOverlookPropsGpu = presidioPropsGpu("battery");

export const zone2bBatteryOverlookScene: ZoneSceneParts<"zone_2b_battery_overlook"> = {
  zoneId: ZONE_ID,
  cameraNodes: BATTERY_CAMERA_NODES,
  walkBounds: BATTERY_WALK_BOUNDS,
  hotspots: BATTERY_HOTSPOTS,
  gpu: BATTERY_GPU_DESCRIPTOR,
  Props: Zone2bBatteryOverlookProps,
  propsGpu: zone2bBatteryOverlookPropsGpu,
};
