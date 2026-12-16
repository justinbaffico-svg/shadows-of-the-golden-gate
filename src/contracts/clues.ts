import { z } from "zod";
import { EraIdSchema, ZoneIdSchema, type EraId, type ZoneId } from "./zones.js";

/**
 * Canonical Detective Notebook Clues & In-World Document Contracts (`src/contracts/clues.ts`).
 *
 * Clues gate suspect interrogations (`docs/04` Rule 1: Clue-Gated Confrontations)
 * and Master Sleuth pure diegetic puzzle deductions (`docs/01` & `docs/03`).
 */

export const CLUE_TYPES = [
  "physical_evidence",
  "historical_document",
  "cipher_solution",
  "forensic_analysis",
  "environmental_observation",
  "digital_correspondence",
] as const;

export type ClueType = (typeof CLUE_TYPES)[number];
export const ClueTypeSchema = z.enum(CLUE_TYPES);

export const CLUE_IDS = [
  // Act I Clues
  "clue_eleanor_flight_letter",
  "clue_smashed_case_plaque",
  "clue_trident_cufflink_crest",
  "clue_wayfarer_steiner_sighting",
  "clue_knob_and_tube_wattage_tags",
  "clue_hawthorne_family_portraits",
  "clue_julian_salvage_pawn_receipt",
  "clue_pythia_ai_archive_contract",
  "clue_1864_ordnance_map_fragment",
  "clue_wigwag_codeword_bastion",
  "clue_scorched_1907_archive_scans",
  // Act II Clues
  "clue_automaton_cloned_voice_warning",
  "clue_substation_lora_wiretap",
  "clue_battery_azimuth_plaque",
  "clue_foghorn_triangulation_bearing",
  "clue_bastion_ring_tidal_coordinates",
  // Act III Clues (Present Day & 1907 Throwback)
  "clue_sutro_1896_tide_table",
  "clue_ada_vance_1907_diary",
  "clue_1907_cutter_semaphore_coords",
  "clue_1907_oracle_cam_tooth_ratios",
  "clue_oracle_edge_ai_board_serial",
  "clue_lidar_planted_cufflink_proof",
  // Act IV Clues
  "clue_presidio_bunker_embezzlement_audit",
  "clue_ais_marina_sdr_spoofer_log",
  "clue_ship_watch_bells_cipher",
  "clue_spectrogram_presidio_foghorn_signature",
  "clue_maybeck_1915_color_notes",
  "clue_pythia_tessa_conspiracy_emails",
  "clue_weeping_maiden_plinth_inscriptions",
  // Act V Clues
  "clue_bay_shoal_radar_vectors",
  "clue_1854_assay_specific_gravity_table",
  "clue_alcatraz_triad_treasury_manifest",
] as const;

export type ClueId = (typeof CLUE_IDS)[number];
export const ClueIdSchema = z.enum(CLUE_IDS);

export const ClueDefinitionSchema = z.object({
  clueId: ClueIdSchema,
  clueType: ClueTypeSchema,
  act: z.number().int().min(1).max(5),
  era: EraIdSchema,
  sourceZoneId: ZoneIdSchema,
  title: z.string().min(1),
  notebookSummary: z.string().min(1),
});

export type ClueDefinition = {
  clueId: ClueId;
  clueType: ClueType;
  act: 1 | 2 | 3 | 4 | 5;
  era: EraId;
  sourceZoneId: ZoneId;
  title: string;
  notebookSummary: string;
};

export const CANONICAL_CLUES: Readonly<Record<ClueId, ClueDefinition>> = {
  clue_eleanor_flight_letter: {
    clueId: "clue_eleanor_flight_letter",
    clueType: "historical_document",
    act: 1,
    era: "2026",
    sourceZoneId: "zone_1a_parlor",
    title: "{{hostClient.fullName}}'s Urgent Summons Letter",
    notebookSummary:
      "Letter read on the flight to San Francisco revealing seismic retrofitting exposed a parlor wall cavity tied to Col. Silas {{hostClient.lastName}}'s Triad of the Gate.",
  },
  clue_smashed_case_plaque: {
    clueId: "clue_smashed_case_plaque",
    clueType: "physical_evidence",
    act: 1,
    era: "2026",
    sourceZoneId: "zone_1a_parlor",
    title: "Stolen 1864 Columbiad Sight Brass Plaque",
    notebookSummary:
      "Empty velvet mount in the parlor display case bearing Union Signal Corps index key letter 'G' for Myer Wig-Wag ciphers.",
  },
  clue_trident_cufflink_crest: {
    clueId: "clue_trident_cufflink_crest",
    clueType: "physical_evidence",
    act: 1,
    era: "2026",
    sourceZoneId: "zone_1a_parlor",
    title: "Twin-Trident Waterfront Crest",
    notebookSummary:
      "Silver cufflink beside the shattered display glass bearing the emblem of {{suspects.suspect_wharf.lastName}} Bay Shipping at Pier 43.",
  },
  clue_wayfarer_steiner_sighting: {
    clueId: "clue_wayfarer_steiner_sighting",
    clueType: "environmental_observation",
    act: 1,
    era: "2026",
    sourceZoneId: "zone_1b_turret_library",
    title: "Midnight {{seriesEasterEggs.autonomousTaxiBrand}} Route Log",
    notebookSummary:
      "Neighborhood street log confirming a spinning-LiDAR {{seriesEasterEggs.autonomousTaxiBrand}} EV performed a 3-point turn on Steiner Street at 00:04 during the blackout.",
  },
  clue_knob_and_tube_wattage_tags: {
    clueId: "clue_knob_and_tube_wattage_tags",
    clueType: "historical_document",
    act: 1,
    era: "2026",
    sourceZoneId: "zone_1d_cellar_workshop",
    title: "1890s Cloth Wiring Wattage Tags & 110V Notes",
    notebookSummary:
      "Faded cellar circuit tags listing parlor sconces and the 1,650W dumbwaiter motor load at 110 volts (I = P / V = 15A).",
  },
  clue_hawthorne_family_portraits: {
    clueId: "clue_hawthorne_family_portraits",
    clueType: "environmental_observation",
    act: 1,
    era: "2026",
    sourceZoneId: "zone_1b_turret_library",
    title: "1886 {{hostClient.lastName}} Ancestor Portrait Valve Angles",
    notebookSummary:
      "Three oil portraits in the Turret Library subtly depicting brass parlor gasolier keys set to 45 deg, 135 deg, and 270 deg.",
  },
  clue_julian_salvage_pawn_receipt: {
    clueId: "clue_julian_salvage_pawn_receipt",
    clueType: "historical_document",
    act: 1,
    era: "2026",
    sourceZoneId: "zone_1e_hidden_staircase",
    title: "{{suspects.suspect_victorian.fullName}}'s Architectural Salvage Receipts",
    notebookSummary:
      "Hidden Napa debt notices and architectural salvage invoices proving {{suspects.suspect_victorian.firstName}} disabled the cellar sensor to sneak out antique moldings—not the 1864 sight.",
  },
  clue_pythia_ai_archive_contract: {
    clueId: "clue_pythia_ai_archive_contract",
    clueType: "digital_correspondence",
    act: 1,
    era: "2026",
    sourceZoneId: "zone_1e_hidden_staircase",
    title: "Presidio & {{suspects.suspect_palace.companyName}} Machine-Vision Contract",
    notebookSummary:
      "Agreement signed by {{suspects.suspect_presidio.fullName}} and {{suspects.suspect_palace.fullName}} authorizing neural handwriting recovery on burned 1906–1907 fragments.",
  },
  clue_1864_ordnance_map_fragment: {
    clueId: "clue_1864_ordnance_map_fragment",
    clueType: "historical_document",
    act: 1,
    era: "2026",
    sourceZoneId: "zone_1e_hidden_staircase",
    title: "Col. Silas {{hostClient.lastName}}'s Triangle of Fire Notes",
    notebookSummary:
      "1864 secret memorandum detailing the Bastion, Sea-Cliff, and Sentinel Rings required to open the buried Alcatraz brick Citadel treasury.",
  },
  clue_wigwag_codeword_bastion: {
    clueId: "clue_wigwag_codeword_bastion",
    clueType: "cipher_solution",
    act: 1,
    era: "2026",
    sourceZoneId: "zone_2a_military_archive",
    title: "Decoded Signal Corps Telegraph: BASTION-SOUTH-TIER",
    notebookSummary:
      "Translated 1864 Point Lobos telegraph tape pointing directly to Fort Point's upper Columbiad mount beneath the Golden Gate.",
  },
  clue_scorched_1907_archive_scans: {
    clueId: "clue_scorched_1907_archive_scans",
    clueType: "historical_document",
    act: 1,
    era: "2026",
    sourceZoneId: "zone_2a_military_archive",
    title: "Scorched 1907 Cliff House Fire Reconstructions",
    notebookSummary:
      "{{suspects.suspect_palace.companyName}} OCR printouts showing {{throwbackProtagonist.fullName}} wired the Golden Gate Oracle at the Victorian Cliff House on Sept 6, 1907.",
  },
  clue_automaton_cloned_voice_warning: {
    clueId: "clue_automaton_cloned_voice_warning",
    clueType: "environmental_observation",
    act: 2,
    era: "2026",
    sourceZoneId: "zone_3c_penny_arcade",
    title: "Haunted Automaton Real-Time Voice-Clone Threat",
    notebookSummary:
      "The 1907 Golden Gate Oracle tracked {{protagonist.firstName}} via a pinhole camera and spoke a warning in a synthetic clone of {{hostClient.fullName}}'s voice.",
  },
  clue_substation_lora_wiretap: {
    clueId: "clue_substation_lora_wiretap",
    clueType: "physical_evidence",
    act: 2,
    era: "2026",
    sourceZoneId: "zone_3e_cable_sheave_vault",
    title: "600V Cable Vault LoRa Mesh Uplink",
    notebookSummary:
      "Rogue 915MHz transceiver siphoning cable-car substation power to network the hacked Wharf Penny Arcade cabinets toward the Marina.",
  },
  clue_battery_azimuth_plaque: {
    clueId: "clue_battery_azimuth_plaque",
    clueType: "historical_document",
    act: 2,
    era: "2026",
    sourceZoneId: "zone_2b_battery_overlook",
    title: "US Army Coastal Artillery Azimuth & Foghorn Table",
    notebookSummary:
      "Brass coastal defense plaque specifying 312 deg NW traverse, +7.5 deg elevation, and Golden Gate foghorn acoustic echo intervals.",
  },
  clue_foghorn_triangulation_bearing: {
    clueId: "clue_foghorn_triangulation_bearing",
    clueType: "cipher_solution",
    act: 2,
    era: "2026",
    sourceZoneId: "zone_4c_barbette_roof",
    title: "Columbiad Bore-Sight Counterscarp Mason's Mark",
    notebookSummary:
      "Foghorn acoustic rangefinding and Columbiad cannon sighting isolate the exact carved granite ashlar stone concealing Fort Point's counterscarp latch.",
  },
  clue_bastion_ring_tidal_coordinates: {
    clueId: "clue_bastion_ring_tidal_coordinates",
    clueType: "cipher_solution",
    act: 2,
    era: "2026",
    sourceZoneId: "zone_4d_counterscarp_gallery",
    title: "Point Lobos Low-Tide Sluice & Sea-Cave Coordinates",
    notebookSummary:
      "Micro-engraving inside the Bastion Ring directing the bearer to drain the Sutro Baths tidal basins below 1.5 ft to enter the Point Lobos basalt tunnel.",
  },
  clue_sutro_1896_tide_table: {
    clueId: "clue_sutro_1896_tide_table",
    clueType: "historical_document",
    act: 3,
    era: "2026",
    sourceZoneId: "zone_5a1_lands_end_terrace",
    title: "1896 Sutro Baths Basin Capacity & Seawall Plaque",
    notebookSummary:
      "Engineering diagram on Lands End terrace detailing the 4 tidal sluice gates and west seawall overflow limits.",
  },
  clue_ada_vance_1907_diary: {
    clueId: "clue_ada_vance_1907_diary",
    clueType: "historical_document",
    act: 3,
    era: "2026",
    sourceZoneId: "zone_5a3_basalt_sea_cave",
    title: "{{throwbackProtagonist.fullName}}'s Sept 6, 1907 Sea-Cave Diary",
    notebookSummary:
      "Leather journal preserved by {{suspects.suspect_cable.firstName}}'s family instructing future sleuths to peer into the brass stereoscope and retrace her steps.",
  },
  clue_1907_cutter_semaphore_coords: {
    clueId: "clue_1907_cutter_semaphore_coords",
    clueType: "cipher_solution",
    act: 3,
    era: "1907",
    sourceZoneId: "zone_5b2_1907_camera_obscura",
    title: "1907 Revenue Cutter Optical Cam-Ratio Dispatch",
    notebookSummary:
      "Five coastal grid coordinates projected onto the 1907 Camera Obscura table encoding the 5-cam tooth sequence (17-11-23-13-19).",
  },
  clue_1907_oracle_cam_tooth_ratios: {
    clueId: "clue_1907_oracle_cam_tooth_ratios",
    clueType: "cipher_solution",
    act: 3,
    era: "1907",
    sourceZoneId: "zone_5b1_1907_ocean_parlor",
    title: "1907 Golden Gate Oracle 5-Cam Clockwork Combination",
    notebookSummary:
      "Exact 5-cam brass gear arrangement set by {{throwbackProtagonist.fullName}} inside the Golden Gate Oracle hours before the 1907 Cliff House fire.",
  },
  clue_oracle_edge_ai_board_serial: {
    clueId: "clue_oracle_edge_ai_board_serial",
    clueType: "physical_evidence",
    act: 3,
    era: "2026",
    sourceZoneId: "zone_3c_penny_arcade",
    title: "Prototype {{suspects.suspect_palace.companyName}} Neural Vision PCB",
    notebookSummary:
      "Custom edge-AI inference board removed from the Golden Gate Oracle stamped with {{suspects.suspect_palace.companyName}}'s Marina lab asset tag.",
  },
  clue_lidar_planted_cufflink_proof: {
    clueId: "clue_lidar_planted_cufflink_proof",
    clueType: "forensic_analysis",
    act: 3,
    era: "2026",
    sourceZoneId: "zone_1c_guest_bedroom",
    title: "905nm LiDAR Proof: Planted Cufflink & Presidio SUV",
    notebookSummary:
      "3D point-cloud capture at 00:04:18 showing a figure deliberately dropping the {{suspects.suspect_wharf.lastName}} cufflink before boarding an SUV with a federal Presidio roof rack.",
  },
  clue_presidio_bunker_embezzlement_audit: {
    clueId: "clue_presidio_bunker_embezzlement_audit",
    clueType: "historical_document",
    act: 4,
    era: "2026",
    sourceZoneId: "zone_2c_plotting_bunker",
    title: "Federal Endowment Audit & After-Hours Fort Point Logs",
    notebookSummary:
      "Inspector General audit notice against {{suspects.suspect_presidio.fullName}} alongside covert gate-override logs matching the Fort Point powder-magazine ambush.",
  },
  clue_ais_marina_sdr_spoofer_log: {
    clueId: "clue_ais_marina_sdr_spoofer_log",
    clueType: "forensic_analysis",
    act: 4,
    era: "2026",
    sourceZoneId: "zone_3d_chandlery_office",
    title: "Marina District SDR Boat-Transponder Spoof Trace",
    notebookSummary:
      "Harbor wake vs. AIS velocity comparison proving {{suspects.suspect_wharf.lastName}} vessels were digitally spoofed from the Palace of Fine Arts lagoon.",
  },
  clue_ship_watch_bells_cipher: {
    clueId: "clue_ship_watch_bells_cipher",
    clueType: "historical_document",
    act: 4,
    era: "2026",
    sourceZoneId: "zone_3d_chandlery_office",
    title: "1851 Clipper Flying Cloud Watch-Bell Log",
    notebookSummary:
      "Framed harbor log behind {{suspects.suspect_wharf.firstName}}'s painting pairing Middle, Forenoon, and First Watch bells to safe rotations.",
  },
  clue_spectrogram_presidio_foghorn_signature: {
    clueId: "clue_spectrogram_presidio_foghorn_signature",
    clueType: "forensic_analysis",
    act: 4,
    era: "2026",
    sourceZoneId: "zone_1c_guest_bedroom",
    title: "Mel-Spectrogram Deepfake & Presidio Foghorn Match",
    notebookSummary:
      "8 kHz vocoder phase seams + +24 dB background filter prove the 1:30 AM call used {{suspects.suspect_palace.companyName}}'s voice model over Presidio Battery Overlook audio.",
  },
  clue_maybeck_1915_color_notes: {
    clueId: "clue_maybeck_1915_color_notes",
    clueType: "historical_document",
    act: 4,
    era: "2026",
    sourceZoneId: "zone_6a_lagoon_pavilion",
    title: "Bernard Maybeck's 1915 Scintillator Lighting Notes",
    notebookSummary:
      "1915 Panama-Pacific color-beam chart defining Terra Cotta Dawn, Lagoon Violet, and Gilded Ivory across the six rotunda columns.",
  },
  clue_pythia_tessa_conspiracy_emails: {
    clueId: "clue_pythia_tessa_conspiracy_emails",
    clueType: "digital_correspondence",
    act: 4,
    era: "2026",
    sourceZoneId: "zone_6a_lagoon_pavilion",
    title: "Encrypted Pact Between {{suspects.suspect_palace.firstName}} & {{suspects.suspect_presidio.firstName}}",
    notebookSummary:
      "Decrypted terminal thread exposing {{suspects.suspect_palace.companyName}}'s Series B benchmark fraud and a midnight rendezvous with {{suspects.suspect_presidio.fullName}} at the Alcatraz Citadel.",
  },
  clue_weeping_maiden_plinth_inscriptions: {
    clueId: "clue_weeping_maiden_plinth_inscriptions",
    clueType: "environmental_observation",
    act: 4,
    era: "2026",
    sourceZoneId: "zone_6b_whispering_rotunda",
    title: "Whispering Rotunda Colonnade Acoustic Markings",
    notebookSummary:
      "Carved Roman numerals and inward/outward weeping-maiden sightlines mapping the four parabolic chime focal paths.",
  },
  clue_bay_shoal_radar_vectors: {
    clueId: "clue_bay_shoal_radar_vectors",
    clueType: "historical_document",
    act: 5,
    era: "2026",
    sourceZoneId: "zone_3b_pier43_boardwalk",
    title: "Alcatraz Midnight Shoal & Radar Blind-Spot Chart",
    notebookSummary:
      "{{suspects.suspect_wharf.fullName}}'s annotated pilot chart marking safe bell-buoy vectors into Alcatraz's darkened powerhouse dock.",
  },
  clue_1854_assay_specific_gravity_table: {
    clueId: "clue_1854_assay_specific_gravity_table",
    clueType: "historical_document",
    act: 5,
    era: "2026",
    sourceZoneId: "zone_7c_brick_citadel_vault",
    title: "1864 Ordnance Specific-Gravity & Gear-Ratio Plate",
    notebookSummary:
      "Brass instruction plate inside the Citadel specifying genuine 1854 California gold-electrum displacement vs. lead/tungsten counterfeits and the 2:1 Triad gear interlock.",
  },
  clue_alcatraz_triad_treasury_manifest: {
    clueId: "clue_alcatraz_triad_treasury_manifest",
    clueType: "historical_document",
    act: 5,
    era: "2026",
    sourceZoneId: "zone_7c_brick_citadel_vault",
    title: "1864 Union Citadel Gold Assay & Harbor-Mine Ledger",
    notebookSummary:
      "Col. Silas {{hostClient.lastName}}'s complete Civil War wartime reserve manifest and electromagnetic harbor-mine blueprints preserved intact beneath Alcatraz.",
  },
};
