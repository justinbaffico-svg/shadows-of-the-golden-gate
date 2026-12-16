import { findAnchor, FindCards, findCardsGpu } from "./FindCards.js";
import { CLOCK_DIAL_TRIANGLES } from "./ClockDial.js";
import { DISPLAY_CASE_DRAW_CALLS, DISPLAY_CASE_TRIANGLES, ParlorDisplayCase } from "./ParlorDisplayCase.js";
import { FIREPLACE_DRAW_CALLS, FIREPLACE_TRIANGLES, GrandfatherClock, OpenedChimneyBreast } from "./ParlorStoryProps.js";
import { BAY_GLASS_TRIANGLES, ParlorBayGlass } from "./ParlorBayGlass.js";
import { useGameStore } from "../../state/index.js";
import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { CameraNodeTransform, HotspotAnchor3D, WalkBoundsDefinition, ZoneSceneParts, ZoneSceneProps } from "../types.js";
import { buildVictorianPointLightPool, eulerToQuaternion } from "./kit.js";

const ZONE_ID = "zone_1a_parlor" as const;

const PARLOR_INSTANCED_MESHES = [
  {
    meshId: "Victorian turned redwood spindles",
    instanceCount: 36,
    trianglesPerInstance: 24,
    drawCalls: 1,
  },
  {
    meshId: "Eastlake dado molding tiles",
    instanceCount: 48,
    trianglesPerInstance: 12,
    drawCalls: 1,
  },
  {
    meshId: "Tiffany sconce prisms",
    instanceCount: 32,
    trianglesPerInstance: 8,
    drawCalls: 1,
  },
] as const;

const PARLOR_LIGHT_POOL = buildVictorianPointLightPool(ZONE_ID, 6);
/**
 * The opened chimney used to be 6 boxes (72 triangles, 6 draws) plus 40 instanced bricks; it is
 * now the merged fireplace (`FIREPLACE_*`). Legacy totals carry the difference.
 */
const FIREPLACE_EXTRA_TRIANGLES = FIREPLACE_TRIANGLES - 72;
const FIREPLACE_EXTRA_DRAW_CALLS = FIREPLACE_DRAW_CALLS - 6;
// Replace the old ring, disc, tray, plaque and cufflink in the legacy zone totals.
const DISPLAY_CASE_EXTRA_TRIANGLES = DISPLAY_CASE_TRIANGLES - 60;
const DISPLAY_CASE_EXTRA_DRAW_CALLS = DISPLAY_CASE_DRAW_CALLS - 5;

export const zone1aParlorGpu: ZoneGpuDescriptor = {
  mobile: {
    pointLights: PARLOR_LIGHT_POOL.slice(0, 2),
    nonInstancedTriangles: 4_068 + FIREPLACE_EXTRA_TRIANGLES + DISPLAY_CASE_EXTRA_TRIANGLES + CLOCK_DIAL_TRIANGLES,
    nonInstancedDrawCalls: 38 + FIREPLACE_EXTRA_DRAW_CALLS + DISPLAY_CASE_EXTRA_DRAW_CALLS,
    instancedMeshes: [...PARLOR_INSTANCED_MESHES],
    shadowCasterCount: 0,
    shadowPassTrianglesPerLight: 0,
  },
  laptop: {
    pointLights: PARLOR_LIGHT_POOL.slice(0, 4),
    nonInstancedTriangles: 7_772 + FIREPLACE_EXTRA_TRIANGLES + DISPLAY_CASE_EXTRA_TRIANGLES + CLOCK_DIAL_TRIANGLES,
    nonInstancedDrawCalls: 45 + FIREPLACE_EXTRA_DRAW_CALLS + DISPLAY_CASE_EXTRA_DRAW_CALLS,
    instancedMeshes: [...PARLOR_INSTANCED_MESHES],
    shadowCasterCount: 1,
    shadowPassTrianglesPerLight: 9764,
  },
  ultra: {
    pointLights: PARLOR_LIGHT_POOL.slice(0, 6),
    nonInstancedTriangles: 11_724 + FIREPLACE_EXTRA_TRIANGLES + DISPLAY_CASE_EXTRA_TRIANGLES + CLOCK_DIAL_TRIANGLES,
    nonInstancedDrawCalls: 51 + FIREPLACE_EXTRA_DRAW_CALLS + DISPLAY_CASE_EXTRA_DRAW_CALLS,
    instancedMeshes: [...PARLOR_INSTANCED_MESHES],
    shadowCasterCount: 2,
    shadowPassTrianglesPerLight: 18708,
  },
};

export const zone1aParlorCameraNodes: readonly CameraNodeTransform[] = [
  {
    nodeId: "parlor_entry_foyer",
    position: [0.0, 1.65, 3.4],
    quaternion: eulerToQuaternion(0, 0, 0),
    panBounds: { yaw: [-0.85, 0.85], pitch: [-0.4, 0.35] },
    neighbors: {
      north: "parlor_center_rug",
      west: "parlor_cellar_landing",
      east: "parlor_workbench_east",
    },
  },
  {
    nodeId: "parlor_center_rug",
    position: [0.0, 1.65, 0.4],
    quaternion: eulerToQuaternion(-0.04, 0, 0),
    panBounds: { yaw: [-1.4, 1.4], pitch: [-0.45, 0.4] },
    neighbors: {
      north: "parlor_bay_window",
      south: "parlor_entry_foyer",
      west: "parlor_smashed_case",
      east: "parlor_workbench_east",
    },
  },
  {
    nodeId: "parlor_smashed_case",
    position: [-1.65, 1.55, 0.35],
    quaternion: eulerToQuaternion(-0.34, 0.67, 0),
    panBounds: { yaw: [-0.9, 0.9], pitch: [-0.5, 0.3] },
    neighbors: {
      east: "parlor_center_rug",
      north: "parlor_wainscot_sconces",
      south: "parlor_cellar_landing",
    },
  },
  {
    nodeId: "parlor_bay_window",
    position: [0.0, 1.65, -2.9],
    quaternion: eulerToQuaternion(0.0, 0.0, 0),
    panBounds: { yaw: [-1.1, 1.1], pitch: [-0.35, 0.4] },
    neighbors: {
      south: "parlor_center_rug",
      west: "parlor_wainscot_sconces",
      east: "parlor_workbench_east",
    },
  },
  {
    nodeId: "parlor_workbench_east",
    position: [2.7, 1.6, 0.5],
    quaternion: eulerToQuaternion(-0.12, -1.35, 0),
    panBounds: { yaw: [-0.95, 0.95], pitch: [-0.45, 0.35] },
    neighbors: {
      west: "parlor_center_rug",
      north: "parlor_bay_window",
      south: "parlor_entry_foyer",
    },
  },
  {
    nodeId: "parlor_wainscot_sconces",
    position: [-2.8, 1.62, -2.1],
    quaternion: eulerToQuaternion(-0.05, 1.15, 0),
    panBounds: { yaw: [-0.8, 0.8], pitch: [-0.4, 0.35] },
    neighbors: {
      south: "parlor_smashed_case",
      east: "parlor_bay_window",
    },
  },
  {
    nodeId: "parlor_cellar_landing",
    position: [-2.9, 1.62, 2.4],
    quaternion: eulerToQuaternion(-0.08, 1.45, 0),
    panBounds: { yaw: [-0.8, 0.8], pitch: [-0.4, 0.3] },
    neighbors: {
      north: "parlor_smashed_case",
      east: "parlor_entry_foyer",
    },
  },
];

export const zone1aParlorWalkBounds: WalkBoundsDefinition = {
  spawn: [0.0, 0.0, 3.2],
  floors: [
    {
      min: [-4.6, 0.0, -4.1],
      max: [4.6, 0.2, 4.1],
    },
  ],
  obstacles: [
    // Smashed Civil War Display Case plinth
    {
      min: [-3.4, 0.0, -1.6],
      max: [-2.1, 1.5, -0.3],
    },
    // Eastlake Restoration Workbench
    {
      min: [2.8, 0.0, -0.6],
      max: [4.4, 1.2, 1.6],
    },
    // Center Parlor Settee & Persian Tea Table
    {
      min: [-1.1, 0.0, -0.9],
      max: [1.1, 1.0, 0.6],
    },
    // North Stained-Glass Bay Window Seat
    {
      min: [-2.2, 0.0, -4.1],
      max: [2.2, 0.85, -3.4],
    },
  ],
};

export const zone1aParlorHotspots: readonly HotspotAnchor3D[] = [
  // Clues
  {
    hotspotId: "hotspot_1a_clue_eleanor_flight_letter",
    ...findAnchor("clue_eleanor_flight_letter"),
    target: { kind: "exhibit", id: "clue_eleanor_flight_letter" },
  },
  {
    hotspotId: "hotspot_1a_clue_smashed_case_plaque",
    ...findAnchor("clue_smashed_case_plaque"),
    target: { kind: "clue", clueId: "clue_smashed_case_plaque" },
  },

  // Items
  {
    hotspotId: "hotspot_1a_item_silver_trident_cufflink",
    ...findAnchor("clue_trident_cufflink_crest"),
    target: { kind: "item", itemId: "item_silver_trident_cufflink" },
  },

  // Diegetic Puzzle
  {
    hotspotId: "hotspot_1a_puzzle_16_gas_sconce_dumbwaiter_passage",
    // The middle of the three glb gas sconces on the board across the retrofit opening.
    position: [-4.15, 1.62, -3.50],
    markerPosition: [-4.15, 1.62, -3.50],
    facing: { normal: [1, 0, 0], halfAngleDeg: 60 },
    interactionRadiusMeters: 1.55,
    target: { kind: "puzzle", puzzleId: "puzzle_16_gas_sconce_dumbwaiter_passage" },
    condition: { requiredFlags: ["solved_puzzle_01_fuse_box"] },
  },

  // Dialogue Trees
  {
    hotspotId: "hotspot_1a_dialogue_julian_interrogation",
    position: [3.2, 1.45, 0.5],
    interactionRadiusMeters: 2.2,
    target: { kind: "dialogue", treeId: "act1_julian_parlor_interrogation" },
    condition: { requiredFlags: ["found_trident_cufflink"] },
  },
  {
    hotspotId: "hotspot_1a_dialogue_wainscot_passage_unlock",
    position: [-3.55, 1.4, -2.15],
    interactionRadiusMeters: 1.8,
    target: { kind: "dialogue", treeId: "act1_parlor_wainscot_passage_unlock" },
    condition: { requiredFlags: ["solved_puzzle_16_wainscot_passage"] },
  },
  {
    hotspotId: "hotspot_1a_dialogue_act5_sunny_alamo_epilogue",
    position: [0.0, 1.4, -0.4],
    interactionRadiusMeters: 2.5,
    target: { kind: "dialogue", treeId: "tree_act5_sunny_alamo_epilogue" },
    condition: { requiredFlags: ["solved_puzzle_13_assay_triad_vault"] },
  },

  // Inspection Barks (Act 1 & Act 5 Epilogue)
  {
    hotspotId: "hotspot_1a_smashed_civil_war_case_cleared",
    ...findAnchor("clue_smashed_case_plaque"),
    target: { kind: "bark", barkId: "bark_1a_smashed_display_case_cleared" },
    // Recaps the display once the player has read the plaque and found the cufflink,
    // and gives way to the restored-case bark in the Act 5 epilogue (the sight is back by then).
    condition: {
      requiredFlags: ["found_trident_cufflink"],
      requiredClues: ["clue_smashed_case_plaque"],
      forbiddenFlags: ["solved_puzzle_13_assay_triad_vault"],
    },
  },
  {
    hotspotId: "hotspot_1a_brass_gasolier_sconces",
    position: [-4.15, 1.62, -3.10],
    markerPosition: [-4.15, 1.62, -3.10],
    facing: { normal: [1, 0, 0], halfAngleDeg: 60 },
    interactionRadiusMeters: 1.55,
    target: { kind: "bark", barkId: "bark_1a_parlor_gasolier_unpowered" },
    condition: { forbiddenFlags: ["solved_puzzle_01_fuse_box"] },
  },
  {
    hotspotId: "hotspot_1a_brass_gasolier_sconces_energized",
    position: [-4.15, 1.62, -3.10],
    markerPosition: [-4.15, 1.62, -3.10],
    facing: { normal: [1, 0, 0], halfAngleDeg: 60 },
    interactionRadiusMeters: 1.55,
    target: { kind: "bark", barkId: "bark_1a_parlor_gasolier_energized" },
    condition: {
      requiredFlags: ["solved_puzzle_01_fuse_box"],
      forbiddenFlags: ["passage_1e_victorian_staircase_open"],
    },
  },
  {
    hotspotId: "hotspot_1a_wainscot_pocket_door",
    position: [-3.95, 1.25, -2.0],
    interactionRadiusMeters: 1.6,
    target: { kind: "bark", barkId: "bark_1a_drafty_pocket_door_locked" },
    condition: { forbiddenFlags: ["passage_1e_victorian_staircase_open"] },
  },
  {
    hotspotId: "hotspot_1a_cellar_stair_door",
    // On the glb contractor padlock (CellarDoorPadlock), which comes off with the same flag.
    position: [-4.605, 1.11, 2.83],
    markerPosition: [-4.605, 1.11, 2.83],
    facing: { normal: [1, 0, 0], halfAngleDeg: 60 },
    interactionRadiusMeters: 1.32,
    target: { kind: "bark", barkId: "bark_1a_cellar_door_before_permission" },
    condition: { forbiddenFlags: ["cellar_access_granted_by_julian"] },
  },
  {
    hotspotId: "hotspot_1a_alamo_front_stoop_transit",
    position: [0.0, 1.25, 4.15],
    interactionRadiusMeters: 1.9,
    target: { kind: "bark", barkId: "bark_1a_front_stoop_no_transit_pass" },
    condition: { forbiddenFlags: ["snooped_julian_blueprint_closet"] },
  },
  {
    hotspotId: "hotspot_1a_epilogue_triad_display",
    position: [-2.75, 1.15, -0.95],
    interactionRadiusMeters: 1.7,
    target: { kind: "bark", barkId: "act5_bark_epilogue_restored_display_case" },
    condition: { requiredFlags: ["solved_puzzle_13_assay_triad_vault"] },
  },
  {
    hotspotId: "hotspot_1a_epilogue_bay_window",
    position: [0.0, 1.45, -3.7],
    interactionRadiusMeters: 1.9,
    target: { kind: "bark", barkId: "act5_bark_epilogue_sunlit_alamo_window" },
    condition: { requiredFlags: ["solved_puzzle_13_assay_triad_vault"] },
  },
  {
    hotspotId: "hotspot_1a_epilogue_tea_tray",
    position: [0.2, 0.85, -0.15],
    interactionRadiusMeters: 1.6,
    target: { kind: "bark", barkId: "act5_bark_epilogue_sourdough_and_snacks" },
    condition: { requiredFlags: ["solved_puzzle_13_assay_triad_vault"] },
  },
  {
    hotspotId: "hotspot_1a_epilogue_1907_stereoscope",
    position: [1.1, 0.92, -3.55],
    interactionRadiusMeters: 1.5,
    target: { kind: "bark", barkId: "act5_bark_epilogue_ada_vance_tribute" },
    condition: { requiredFlags: ["solved_puzzle_13_assay_triad_vault"] },
  },
  {
    hotspotId: "hotspot_1a_epilogue_julian_dado",
    position: [3.4, 1.1, 0.45],
    interactionRadiusMeters: 1.7,
    target: { kind: "bark", barkId: "act5_bark_epilogue_julian_workbench" },
    condition: { requiredFlags: ["solved_puzzle_13_assay_triad_vault"] },
  },
  {
    hotspotId: "hotspot_1a_wayfarer_curb",
    position: [3.2, -0.35, -13.2],
    markerPosition: [3.2, -0.35, -13.32],
    interactionRadiusMeters: 2.5,
    target: { kind: "bark", barkId: "bark_1a_front_stoop_no_transit_pass" },
    facing: { normal: [0, 0, 1] },
  },

  // Walkable Zone Transitions
  {
    hotspotId: "hotspot_1a_to_1b_turret_library",
    position: [3.8, 1.4, -3.2],
    interactionRadiusMeters: 1.9,
    target: { kind: "transition", targetZoneId: "zone_1b_turret_library" },
  },
  {
    hotspotId: "hotspot_1a_to_1c_guest_bedroom",
    position: [4.2, 1.4, 2.8],
    interactionRadiusMeters: 1.9,
    target: { kind: "transition", targetZoneId: "zone_1c_guest_bedroom" },
  },
  {
    hotspotId: "hotspot_1a_to_1d_cellar_workshop",
    position: [-4.2, 1.25, 2.5],
    interactionRadiusMeters: 1.8,
    target: { kind: "transition", targetZoneId: "zone_1d_cellar_workshop" },
    condition: { requiredFlags: ["cellar_access_granted_by_julian"] },
  },
  {
    hotspotId: "hotspot_1a_to_1e_hidden_staircase",
    position: [-3.95, 1.25, -2.0],
    interactionRadiusMeters: 1.8,
    target: { kind: "transition", targetZoneId: "zone_1e_hidden_staircase" },
    condition: { requiredFlags: ["passage_1e_victorian_staircase_open"] },
  },

  // SF Clipper City Transit Links (Front Stoop)
  {
    hotspotId: "hotspot_1a_transit_to_2a_military_archive",
    position: [-0.6, 1.25, 4.15],
    interactionRadiusMeters: 2.0,
    target: { kind: "transition", targetZoneId: "zone_2a_military_archive" },
    condition: { requiredItems: ["item_sf_clipper_transit_pass"] },
  },
  {
    hotspotId: "hotspot_1a_transit_to_3a_cable_turnaround",
    position: [-0.2, 1.25, 4.15],
    interactionRadiusMeters: 2.0,
    target: { kind: "transition", targetZoneId: "zone_3a_cable_turnaround" },
    condition: { requiredItems: ["item_sf_clipper_transit_pass"] },
  },
  {
    hotspotId: "hotspot_1a_transit_to_5a1_lands_end_terrace",
    position: [0.2, 1.25, 4.15],
    interactionRadiusMeters: 2.0,
    target: { kind: "transition", targetZoneId: "zone_5a1_lands_end_terrace" },
    condition: { requiredItems: ["item_sf_clipper_transit_pass"] },
  },
  {
    hotspotId: "hotspot_1a_transit_to_6a_lagoon_pavilion",
    position: [0.6, 1.25, 4.15],
    interactionRadiusMeters: 2.0,
    target: { kind: "transition", targetZoneId: "zone_6a_lagoon_pavilion" },
    condition: { requiredItems: ["item_sf_clipper_transit_pass"] },
  },
];

/**
 * Story-reactive parlor props (zone-local metres). Mounted by the legacy `Scene` below and, in
 * the Hawthorne House level, by `LevelScene` on top of the glb room (display case base, bay
 * sashes and clock plinth are modelled there). No shell, furniture, lights or fog here.
 */
export function Zone1aParlorProps({ timeOfDay, graphicsTier, legacyBay = false }: ZoneSceneProps & { readonly legacyBay?: boolean }) {
  const isNight = timeOfDay !== "day";
  const foundCufflink = useGameStore((state) => state.progress.acquiredItemIds.includes("item_silver_trident_cufflink"));
  return (
    <group name="zone_1a_parlor_props">
      <FindCards zone="1a" graphicsTier={graphicsTier} />
      <ParlorBayGlass isNight={isNight} legacy={legacyBay} />

      <ParlorDisplayCase foundCufflink={foundCufflink} />

      <OpenedChimneyBreast />
      <GrandfatherClock />
    </group>
  );
}

/** Draw calls / triangles of `Zone1aParlorProps` (same on every tier). */
const PARLOR_PROPS_TIER = {
  pointLights: [],
  // Bay transoms, display case, fireplace, and the clock case, bezel, pendulum and dial.
  nonInstancedTriangles: BAY_GLASS_TRIANGLES + DISPLAY_CASE_TRIANGLES + FIREPLACE_TRIANGLES + 186 + CLOCK_DIAL_TRIANGLES,
  nonInstancedDrawCalls: 1 + DISPLAY_CASE_DRAW_CALLS + FIREPLACE_DRAW_CALLS + 6,
  shadowCasterCount: 0,
  shadowPassTrianglesPerLight: 0,
} as const;

export const zone1aParlorPropsGpu: ZoneGpuDescriptor = findCardsGpu("1a", PARLOR_PROPS_TIER);

export const zone1aParlorScene: ZoneSceneParts<"zone_1a_parlor"> = {
  zoneId: ZONE_ID,
  cameraNodes: zone1aParlorCameraNodes,
  walkBounds: zone1aParlorWalkBounds,
  hotspots: zone1aParlorHotspots,
  gpu: zone1aParlorGpu,
  Props: Zone1aParlorProps,
  propsGpu: zone1aParlorPropsGpu,
};
