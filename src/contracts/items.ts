import { z } from "zod";
import { EraIdSchema, ZoneIdSchema, type EraId, type ZoneId } from "./zones.js";

/**
 * Canonical Inventory Item Contracts (`src/contracts/items.ts`).
 *
 * Every item in `ITEM_IDS` MUST be acquired in at least one reachable node and
 * inspected/used/consumed in at least one downstream node of `src/data/story-dag.json`
 * (verified by `scripts/verify-story-graph.ts` — zero orphaned items).
 */

export const ITEM_CATEGORIES = [
  "key_tool",
  "electrical_part",
  "historical_artifact",
  "triad_ring",
  "forensic_media",
  "currency_collectible",
  "throwback_1907",
] as const;

export type ItemCategory = (typeof ITEM_CATEGORIES)[number];
export const ItemCategorySchema = z.enum(ITEM_CATEGORIES);

export const ITEM_IDS = [
  // Act I (2026)
  "item_silver_trident_cufflink",
  "item_glass_fuses_set",
  "item_iron_sash_weights",
  "item_rolltop_desk_key",
  "item_sf_clipper_transit_pass",
  "item_ordnance_map_half_a",
  "item_wigwag_cipher_disc",
  "item_fort_point_ordnance_pass",
  // Act II (2026)
  "item_silver_wharf_quarters",
  "item_coco_fog_crisp_bar",
  "item_brass_bell_charm",
  "item_otis_substation_wrench",
  "item_rogue_lora_transceiver",
  "item_helmholtz_resonator_gauge",
  "item_wooden_elevation_quoins",
  "item_artifact_bastion_ring",
  "item_civil_war_ramrod_hook_kit",
  // Act III — Present Day & Playable Sept 6, 1907 Throwback
  "item_rusted_sluice_valve_wheel",
  "item_ada_copper_stereoscope",
  "item_1907_commutator_brush_set",
  "item_1907_meniscus_lens",
  "item_1907_sea_cliff_ring",
  "item_otis_cabinet_hex_key",
  "item_infrared_prism_mirror",
  "item_artifact_sea_cliff_ring",
  "item_wayfarer_lidar_capture_drive",
  // Act IV (2026)
  "item_crissy_field_ordnance_ledger_key",
  "item_pier43_fog_bell_mallet",
  "item_cloned_voicemail_microcassette",
  "item_1915_scintillator_color_gobos",
  "item_1915_brass_exposition_chimes",
  "item_artifact_sentinel_ring",
  // Act V (2026)
  "item_powerhouse_synchroscope_fuse",
  "item_broadway_citadel_hatch_key",
  "item_1854_octagonal_gold_slugs",
] as const;

export type ItemId = (typeof ITEM_IDS)[number];
export const ItemIdSchema = z.enum(ITEM_IDS);

export const ItemDefinitionSchema = z.object({
  itemId: ItemIdSchema,
  category: ItemCategorySchema,
  era: EraIdSchema,
  foundInZoneId: ZoneIdSchema,
  displayName: z.string().min(1),
  inspectionDescription: z.string().min(1),
  isReusable: z.boolean(),
});

export type ItemDefinition = {
  itemId: ItemId;
  category: ItemCategory;
  era: EraId;
  foundInZoneId: ZoneId;
  displayName: string;
  inspectionDescription: string;
  isReusable: boolean;
};

export const CANONICAL_ITEMS: Readonly<Record<ItemId, ItemDefinition>> = {
  item_silver_trident_cufflink: {
    itemId: "item_silver_trident_cufflink",
    category: "forensic_media",
    era: "2026",
    foundInZoneId: "zone_1a_parlor",
    displayName: "Silver Twin-Trident Cufflink",
    inspectionDescription:
      "Sterling silver cufflink stamped with the 1998 harbor jubilee crest of {{suspects.suspect_wharf.lastName}} Bay Shipping.",
    isReusable: true,
  },
  item_glass_fuses_set: {
    itemId: "item_glass_fuses_set",
    category: "electrical_part",
    era: "2026",
    foundInZoneId: "zone_1d_cellar_workshop",
    displayName: "Antique Edison Glass Plug Fuses (10A–30A)",
    inspectionDescription:
      "Box of brass-threaded glass fuses rated 10A, 15A, 20A, and 30A for 110V knob-and-tube panels.",
    isReusable: false,
  },
  item_iron_sash_weights: {
    itemId: "item_iron_sash_weights",
    category: "key_tool",
    era: "2026",
    foundInZoneId: "zone_1d_cellar_workshop",
    displayName: "Calibrated Cast-Iron Dumbwaiter Sash Weights",
    inspectionDescription:
      "Stamped Victorian cast-iron balance cylinders used to trim the servant dumbwaiter's resting height.",
    isReusable: false,
  },
  item_rolltop_desk_key: {
    itemId: "item_rolltop_desk_key",
    category: "key_tool",
    era: "2026",
    foundInZoneId: "zone_1e_hidden_staircase",
    displayName: "Ornate Brass Rolltop Desk Key",
    inspectionDescription:
      "Small Eastlake brass key tagged for {{hostClient.fullName}}'s observatory rolltop desk.",
    isReusable: true,
  },
  item_sf_clipper_transit_pass: {
    itemId: "item_sf_clipper_transit_pass",
    category: "key_tool",
    era: "2026",
    foundInZoneId: "zone_1e_hidden_staircase",
    displayName: "SF Bay Heritage & EV Transit Pass",
    inspectionDescription:
      "All-access transit card valid on historic Powell-Hyde Cable Cars and {{seriesEasterEggs.autonomousTaxiBrand}} EVs.",
    isReusable: true,
  },
  item_ordnance_map_half_a: {
    itemId: "item_ordnance_map_half_a",
    category: "historical_artifact",
    era: "2026",
    foundInZoneId: "zone_1e_hidden_staircase",
    displayName: "1864 Harbor Defense Map (Torn West Sheet)",
    inspectionDescription:
      "Linen-backed Civil War chart annotated by Col. Silas {{hostClient.lastName}} showing Golden Gate Triangle of Fire bearings.",
    isReusable: true,
  },
  item_wigwag_cipher_disc: {
    itemId: "item_wigwag_cipher_disc",
    category: "historical_artifact",
    era: "2026",
    foundInZoneId: "zone_2a_military_archive",
    displayName: "1864 Union Signal Corps Wig-Wag Cipher Disc",
    inspectionDescription:
      "Two concentric brass rings used by Union Army coastal signalmen to encipher Point Lobos telegraph strips.",
    isReusable: true,
  },
  item_fort_point_ordnance_pass: {
    itemId: "item_fort_point_ordnance_pass",
    category: "key_tool",
    era: "2026",
    foundInZoneId: "zone_2a_military_archive",
    displayName: "Federal Fort Point Casemate Clearance Pass",
    inspectionDescription:
      "Signed curatorial lanyard issued by {{suspects.suspect_presidio.fullName}} granting access to Fort Point's upper barbette and magazine tiers.",
    isReusable: true,
  },
  item_silver_wharf_quarters: {
    itemId: "item_silver_wharf_quarters",
    category: "currency_collectible",
    era: "2026",
    foundInZoneId: "zone_3b_pier43_boardwalk",
    displayName: "Roll of Vintage Wharf Quarters",
    inspectionDescription:
      "Tip-jar quarters earned at the Pier 43 counter—accepted by penny-arcade slots and Lands End coastal binoculars.",
    isReusable: true,
  },
  item_coco_fog_crisp_bar: {
    itemId: "item_coco_fog_crisp_bar",
    category: "currency_collectible",
    era: "2026",
    foundInZoneId: "zone_3b_pier43_boardwalk",
    displayName: "{{seriesEasterEggs.collectibleSnack}}",
    inspectionDescription:
      "Dark-chocolate sea-salt sourdough crunch bar beloved by veteran cable-car gripmen on foggy shifts.",
    isReusable: false,
  },
  item_brass_bell_charm: {
    itemId: "item_brass_bell_charm",
    category: "currency_collectible",
    era: "2026",
    foundInZoneId: "zone_3a_cable_turnaround",
    displayName: "{{seriesEasterEggs.collectibleToken}}",
    inspectionDescription:
      "Miniature Gripman contest bell charm engraved around its rim with traditional 4-hour nautical watch-bell counts.",
    isReusable: true,
  },
  item_otis_substation_wrench: {
    itemId: "item_otis_substation_wrench",
    category: "key_tool",
    era: "2026",
    foundInZoneId: "zone_3a_cable_turnaround",
    displayName: "Insulated T-Handle Substation & Manhole Wrench",
    inspectionDescription:
      "Fiberglass-wrapped iron wrench lent by {{suspects.suspect_cable.fullName}} for the turnaround vault hatch and sheave tensioners.",
    isReusable: true,
  },
  item_rogue_lora_transceiver: {
    itemId: "item_rogue_lora_transceiver",
    category: "forensic_media",
    era: "2026",
    foundInZoneId: "zone_3e_cable_sheave_vault",
    displayName: "Parasitic 915MHz LoRa Mesh Transceiver",
    inspectionDescription:
      "Unauthorized matte-black radio node spliced into the 600V traction conduit to relay encrypted prompts into the Penny Arcade.",
    isReusable: true,
  },
  item_helmholtz_resonator_gauge: {
    itemId: "item_helmholtz_resonator_gauge",
    category: "historical_artifact",
    era: "2026",
    foundInZoneId: "zone_2b_battery_overlook",
    displayName: "Brass Coastal Helmholtz Acoustic Gauge",
    inspectionDescription:
      "Tunable brass acoustic cylinder calibrated to isolate Golden Gate foghorn fundamental pitches in heavy fog.",
    isReusable: true,
  },
  item_wooden_elevation_quoins: {
    itemId: "item_wooden_elevation_quoins",
    category: "historical_artifact",
    era: "2026",
    foundInZoneId: "zone_4b_powder_magazine",
    displayName: "Graded Oak Cannon Elevation Quoins",
    inspectionDescription:
      "Set of 1861 ordnance oak wedges graduated in half-degree increments for sighting a 10-inch Columbiad.",
    isReusable: false,
  },
  item_artifact_bastion_ring: {
    itemId: "item_artifact_bastion_ring",
    category: "triad_ring",
    era: "2026",
    foundInZoneId: "zone_4d_counterscarp_gallery",
    displayName: "Triad Artifact #1 — The Bastion Ring",
    inspectionDescription:
      "Heavy 1864 gold-and-brass azimuth ring forged by Col. Silas {{hostClient.lastName}}, etched inside with Point Lobos low-tide coordinates.",
    isReusable: true,
  },
  item_civil_war_ramrod_hook_kit: {
    itemId: "item_civil_war_ramrod_hook_kit",
    category: "key_tool",
    era: "2026",
    foundInZoneId: "zone_4b_powder_magazine",
    displayName: "Ordnance Ramrod, Pulley Hook & Copper Fuze Wire",
    inspectionDescription:
      "Civil War sponge-ramrod shaft, iron block hook, percussion wire, and shot canister rigged to lift an outer grate bar.",
    isReusable: false,
  },
  item_rusted_sluice_valve_wheel: {
    itemId: "item_rusted_sluice_valve_wheel",
    category: "key_tool",
    era: "2026",
    foundInZoneId: "zone_5a1_lands_end_terrace",
    displayName: "Cast-Iron Sutro Sluice Valve Wheel",
    inspectionDescription:
      "Salt-crusted 1896 handwheel matching the square valve stem on the fourth Sutro Baths tidal gate.",
    isReusable: false,
  },
  item_ada_copper_stereoscope: {
    itemId: "item_ada_copper_stereoscope",
    category: "historical_artifact",
    era: "2026",
    foundInZoneId: "zone_5a3_basalt_sea_cave",
    displayName: "{{throwbackProtagonist.fullName}}'s 1907 Brass Stereoscope",
    inspectionDescription:
      "Twin-lens Victorian viewer holding a glass stereopticon plate of the 8-story Cliff House taken on September 6, 1907.",
    isReusable: true,
  },
  item_1907_commutator_brush_set: {
    itemId: "item_1907_commutator_brush_set",
    category: "throwback_1907",
    era: "1907",
    foundInZoneId: "zone_5b1_1907_ocean_parlor",
    displayName: "1907 Edison Carbon Commutator Brushes & Key",
    inspectionDescription:
      "Fresh copper-plated carbon dynamo brushes left on the 1907 renovation scaffolding for the bipolar generators.",
    isReusable: false,
  },
  item_1907_meniscus_lens: {
    itemId: "item_1907_meniscus_lens",
    category: "throwback_1907",
    era: "1907",
    foundInZoneId: "zone_5b3_1907_edison_dynamo",
    displayName: "1907 Turret Camera Obscura Meniscus Lens",
    inspectionDescription:
      "Ground brass-rimmed optical lens delivered up the dynamo room's pneumatic hoist for the 8th-story turret periscope.",
    isReusable: false,
  },
  item_1907_sea_cliff_ring: {
    itemId: "item_1907_sea_cliff_ring",
    category: "throwback_1907",
    era: "1907",
    foundInZoneId: "zone_5b2_1907_camera_obscura",
    displayName: "The Sea-Cliff Ring (September 6, 1907)",
    inspectionDescription:
      "Second ring of the Triad of the Gate entrusted to {{throwbackProtagonist.fullName}}, ready to be hidden inside the Golden Gate Oracle's cam housing.",
    isReusable: false,
  },
  item_otis_cabinet_hex_key: {
    itemId: "item_otis_cabinet_hex_key",
    category: "key_tool",
    era: "2026",
    foundInZoneId: "zone_3c_penny_arcade",
    displayName: "Vintage Penny-Arcade Cabinet Hex Key",
    inspectionDescription:
      "Long-shank brass cabinet wrench lent by {{suspects.suspect_cable.firstName}} to open the maintenance apron of the Golden Gate Oracle.",
    isReusable: true,
  },
  item_infrared_prism_mirror: {
    itemId: "item_infrared_prism_mirror",
    category: "key_tool",
    era: "2026",
    foundInZoneId: "zone_1b_turret_library",
    displayName: "Beveled Observatory Optical Prism",
    inspectionDescription:
      "90-degree silvered crown-glass prism from the turret observatory lamp rig capable of reflecting 850nm infrared camera LEDs.",
    isReusable: true,
  },
  item_artifact_sea_cliff_ring: {
    itemId: "item_artifact_sea_cliff_ring",
    category: "triad_ring",
    era: "2026",
    foundInZoneId: "zone_3c_penny_arcade",
    displayName: "Triad Artifact #2 — The Sea-Cliff Ring",
    inspectionDescription:
      "Interlocking 1864 gold-and-brass azimuth ring preserved for 119 years inside the clockwork of the Golden Gate Oracle.",
    isReusable: true,
  },
  item_wayfarer_lidar_capture_drive: {
    itemId: "item_wayfarer_lidar_capture_drive",
    category: "forensic_media",
    era: "2026",
    foundInZoneId: "zone_1c_guest_bedroom",
    displayName: "Subpoenaed {{seriesEasterEggs.autonomousTaxiBrand}} 905nm LiDAR Packet",
    inspectionDescription:
      "Encrypted 3D point-cloud dataset recorded at 00:04:18 on Steiner Street during the {{hostClient.lastName}} House blackout.",
    isReusable: true,
  },
  item_crissy_field_ordnance_ledger_key: {
    itemId: "item_crissy_field_ordnance_ledger_key",
    category: "key_tool",
    era: "2026",
    foundInZoneId: "zone_2a_military_archive",
    displayName: "Signal Corps Plotting Bunker Key",
    inspectionDescription:
      "Heavy War Department brass key hidden in {{suspects.suspect_presidio.fullName}}'s desk drawer, fitting the Battery map-rack blast door.",
    isReusable: true,
  },
  item_pier43_fog_bell_mallet: {
    itemId: "item_pier43_fog_bell_mallet",
    category: "key_tool",
    era: "2026",
    foundInZoneId: "zone_3e_cable_sheave_vault",
    displayName: "Harbor Bronze Fog-Bell Striker",
    inspectionDescription:
      "Leather-wrapped bronze mallet stored by the tidal rowboat slip for sounding Pier 43's night delivery signal.",
    isReusable: true,
  },
  item_cloned_voicemail_microcassette: {
    itemId: "item_cloned_voicemail_microcassette",
    category: "forensic_media",
    era: "2026",
    foundInZoneId: "zone_3d_chandlery_office",
    displayName: "1:30 AM Harbor Dispatch Voicemail Drive",
    inspectionDescription:
      "Recorded VHF/phone dispatch call in '{{hostClient.fullName}}'s' voice ordering a 2:00 AM boat run past Fort Point.",
    isReusable: true,
  },
  item_1915_scintillator_color_gobos: {
    itemId: "item_1915_scintillator_color_gobos",
    category: "electrical_part",
    era: "2026",
    foundInZoneId: "zone_6a_lagoon_pavilion",
    displayName: "1915 Exposition Dichroic Glass Gobos",
    inspectionDescription:
      "Crate of Red, Amber, Emerald, and Cobalt carbon-arc glass filters reproduced for the Palace of Fine Arts lagoon rehearsal.",
    isReusable: false,
  },
  item_1915_brass_exposition_chimes: {
    itemId: "item_1915_brass_exposition_chimes",
    category: "historical_artifact",
    era: "2026",
    foundInZoneId: "zone_2c_plotting_bunker",
    displayName: "Set of Four 1915 Panama-Pacific Tuned Brass Chimes",
    inspectionDescription:
      "Four resonant bronze-brass acoustic tubes stamped by {{throwbackProtagonist.fullName}} (1915) and stashed inside the Presidio bunker crate.",
    isReusable: false,
  },
  item_artifact_sentinel_ring: {
    itemId: "item_artifact_sentinel_ring",
    category: "triad_ring",
    era: "2026",
    foundInZoneId: "zone_6c_sub_plinth_chamber",
    displayName: "Triad Artifact #3 — The Sentinel Ring",
    inspectionDescription:
      "Final interlocking 1864 gold-and-brass azimuth ring concealed beneath the Palace of Fine Arts whispering rotunda.",
    isReusable: true,
  },
  item_powerhouse_synchroscope_fuse: {
    itemId: "item_powerhouse_synchroscope_fuse",
    category: "electrical_part",
    era: "2026",
    foundInZoneId: "zone_7a_alcatraz_powerhouse",
    displayName: "400A Industrial Cartridge Fuse & Exciter Handle",
    inspectionDescription:
      "Heavy copper-ferrule cartridge fuse and governor handle needed to energize Alcatraz's auxiliary three-phase bus.",
    isReusable: false,
  },
  item_broadway_citadel_hatch_key: {
    itemId: "item_broadway_citadel_hatch_key",
    category: "key_tool",
    era: "2026",
    foundInZoneId: "zone_7b_cellhouse_broadway",
    displayName: "1859 Army Citadel Iron Grate Key",
    inspectionDescription:
      "Wrought-iron fortress key opening the central Broadway floor grating into the buried Civil War brick Citadel.",
    isReusable: true,
  },
  item_1854_octagonal_gold_slugs: {
    itemId: "item_1854_octagonal_gold_slugs",
    category: "historical_artifact",
    era: "2026",
    foundInZoneId: "zone_7c_brick_citadel_vault",
    displayName: "Casket of Eight 1854 SF Assay Office $50 Gold Slugs",
    inspectionDescription:
      "Eight heavy octagonal Gold Rush ingots stamped 'U.S. ASSAY OFFICE OF GOLD SAN FRANCISCO 1854'—one hiding a lighter lead-antimony counterfeit core.",
    isReusable: false,
  },
};
