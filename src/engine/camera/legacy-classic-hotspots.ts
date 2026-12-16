/**
 * Shipped aim points with no clear shot from the existing Classic rail. These IDs
 * keep the legacy point-and-click interaction until their level gets a source-side
 * aim point and camera shot. New and directional anchors always use the sight line.
 */
export const LEGACY_CLASSIC_HOTSPOTS: ReadonlySet<string> = new Set([
  "hotspot_1a_alamo_front_stoop_transit",
  "hotspot_1a_to_1b_turret_library",
  "hotspot_1a_to_1c_guest_bedroom",
  "hotspot_1a_transit_to_2a_military_archive",
  "hotspot_1a_transit_to_3a_cable_turnaround",
  "hotspot_1a_transit_to_5a1_lands_end_terrace",
  "hotspot_1a_transit_to_6a_lagoon_pavilion",
  "hotspot_1d_dumbwaiter_hoist",
  "hotspot_1d_to_1a_parlor",
  "hotspot_1e_spiral_servant_treads",
  "hotspot_2a_transit_victorian_parlor",
  "hotspot_2a_transit_fort_courtyard",
  "hotspot_2a_transit_lagoon_pavilion",
  "hotspot_4a_transition_to_4b_powder_magazine",
  "hotspot_4a_transition_to_4c_barbette_roof",
  "hotspot_4b_transition_to_4c_barbette_roof",
  "hotspot_4d_puzzle_counterscarp_trunnion_latch",
  "hotspot_4d_transition_to_4a_fort_courtyard",
  "hotspot_5b2_to_ocean_parlor_stair",
  "hotspot_5b3_to_ocean_parlor_stair",
  "hotspot_7b_transition_brick_citadel_vault",
]);
