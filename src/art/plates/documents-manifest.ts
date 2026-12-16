import type { DocumentPlateManifest } from "../types.js";
import { interpolateCharacterTokens, type CharactersConfig } from "../../contracts/characters.js";
import { IN_WORLD_DOCUMENTS } from "../../data/scripts/documents/index.js";

export interface DiegeticPlateAsset {
  readonly src: string;
  readonly alt: string;
}

/**
 * Hero Diegetic Visual Plates (`public/assets/art/plates/`).
 */
export const HERO_DIEGETIC_PLATES = {
  sfTransitMap: {
    src: "/assets/art/plates/sf-transit-map.webp",
    alt: "Illustrated San Francisco Peninsula & Bay Transit Map linking {{hostClient.lastName}} House, The Presidio, Fisherman's Wharf, Fort Point, Cliff House Ruins, Palace of Fine Arts, and Alcatraz via the 1873 Powell-Hyde Cable Car, {{seriesEasterEggs.autonomousTaxiBrand}} EV, Coastal Trail, and Midnight Harbor Launch.",
  },
  cliffHouse1907Stereoscope: {
    src: "/assets/art/plates/cliff-house-1907-stereoscope.webp",
    alt: "September 6, 1907 Victorian Gingerbread Cliff House double stereograph card captured above Seal Rocks for {{throwbackProtagonist.fullName}}'s brass stereoscope.",
  },
  ordnanceMap1864Full: {
    src: "/assets/art/plates/ordnance-map-1864-full.webp",
    alt: "Rejoined 1864 U.S. Corps of Engineers San Francisco Harbor Defense Triangle of Fire map annotated by Col. Silas {{hostClient.lastName}}.",
  },
  ordnanceMap1864WestHalf: {
    src: "/assets/art/plates/ordnance-map-1864-west-half.webp",
    alt: "Western torn half of the 1864 Harbor Defense Ordnance Map depicting Point Lobos, Fort Point, and The Presidio bearings.",
  },
  ordnanceMap1864EastHalf: {
    src: "/assets/art/plates/ordnance-map-1864-east-half.webp",
    alt: "Eastern torn half of the 1864 Harbor Defense Ordnance Map depicting the Fort Alcatraz 1859 Brick Citadel and Golden Gate channel.",
  },
  victorianStainedGlassFanlight: {
    src: "/assets/art/plates/victorian-stained-glass-fanlight.webp",
    alt: "Illuminated 1886 Eastlake Victorian stained-glass fanlight template on {{suspects.suspect_victorian.fullName}}'s restoration table.",
  },
  goldenGateOracleMarquee: {
    src: "/assets/art/plates/golden-gate-oracle-marquee.webp",
    alt: "Beveled crown-glass and gilded mahogany marquee for the 1907 'Golden Gate Oracle' fortune-teller automaton.",
  },
} as const satisfies Readonly<Record<string, DiegeticPlateAsset>>;

/**
 * Canonical 31-entry lore document plate registry (`DocumentPlateManifest`).
 * Every `docId` in `IN_WORLD_DOCUMENTS` resolves 1:1 to a dedicated diegetic `.webp` plate.
 */
export const DOCUMENT_PLATE_MANIFEST: DocumentPlateManifest = {
  sfTransitMap: HERO_DIEGETIC_PLATES.sfTransitMap,
  documents: {
    doc_1854_white_squirrel_manifest: {
      src: "/assets/art/plates/docs/doc_1854_white_squirrel_manifest.webp",
      alt: "1854 {{seriesEasterEggs.shippingCompany}} Gold Rush bullion and octagonal slug assay manifest witnessed by {{seriesEasterEggs.eccentricTempName}}.",
    },
    doc_1864_silas_triad_memorandum: {
      src: "/assets/art/plates/docs/doc_1864_silas_triad_memorandum.webp",
      alt: "1864 War Department secret memorandum by Col. Silas {{hostClient.lastName}} detailing the Triad of the Gate rings.",
    },
    doc_1864_point_lobos_wigwag_telegram: {
      src: "/assets/art/plates/docs/doc_1864_point_lobos_wigwag_telegram.webp",
      alt: "Torn 1864 U.S. Army Signal Corps Point Lobos paper Morse and Myer Wig-Wag cipher strips.",
    },
    doc_1864_coastal_artillery_azimuth_ledger: {
      src: "/assets/art/plates/docs/doc_1864_coastal_artillery_azimuth_ledger.webp",
      alt: "1864 Golden Gate coastal artillery azimuth and diaphone foghorn acoustic signature table.",
    },
    doc_1858_fort_point_counterscarp_blueprint: {
      src: "/assets/art/plates/docs/doc_1858_fort_point_counterscarp_blueprint.webp",
      alt: "India-ink linen blueprint of Fort Point's 1858 sea-wall counterscarp gallery and Casemate Tier II ventilation shaft.",
    },
    doc_1859_citadel_assay_displacement_plate: {
      src: "/assets/art/plates/docs/doc_1859_citadel_assay_displacement_plate.webp",
      alt: "Engraved 1859 Fort Alcatraz Citadel naval brass operating plate showing Archimedes gold displacement and 2:1 Triad gear ratios.",
    },
    doc_1864_alcatraz_citadel_treasury_manifest: {
      src: "/assets/art/plates/docs/doc_1864_alcatraz_citadel_treasury_manifest.webp",
      alt: "Sealed Christmas Eve 1864 Union Citadel bullion reserve ledger and submarine harbor-mine codicil signed by Silas {{hostClient.lastName}}.",
    },
    doc_1896_sutro_baths_sluice_diagram: {
      src: "/assets/art/plates/docs/doc_1896_sutro_baths_sluice_diagram.webp",
      alt: "1896 hydraulic blueprint of the Sutro Baths four-gate tidal catch-basin and Point Lobos sea-cave sluice manifold.",
    },
    doc_1907_ada_sea_cave_leather_diary: {
      src: "/assets/art/plates/docs/doc_1907_ada_sea_cave_leather_diary.webp",
      alt: "Salt-stained morocco leather engineering diary penned by {{throwbackProtagonist.fullName}} on September 6, 1907.",
    },
    doc_1907_barbary_ring_extortion_note: {
      src: "/assets/art/plates/docs/doc_1907_barbary_ring_extortion_note.webp",
      alt: "Midnight extortion note from the Harbor Factors pinned inside the 1907 Cliff House vestibule demanding the Sea-Cliff Ring.",
    },
    doc_1907_edison_bipolar_dynamo_chart: {
      src: "/assets/art/plates/docs/doc_1907_edison_bipolar_dynamo_chart.webp",
      alt: "1907 Cliffside white-marble Edison Type-H bipolar 115V DC dynamo paralleling load chart drafted by {{throwbackProtagonist.fullName}}.",
    },
    doc_1907_camera_obscura_refraction_log: {
      src: "/assets/art/plates/docs/doc_1907_camera_obscura_refraction_log.webp",
      alt: "Eighth-story 1907 Cliff House Camera Obscura turret refraction log recording five prime cam-gear signals off Seal Rocks.",
    },
    doc_1907_golden_gate_oracle_patent: {
      src: "/assets/art/plates/docs/doc_1907_golden_gate_oracle_patent.webp",
      alt: "Mechanical patent and 5-cam brass Geneva escapement schematic for the Golden Gate Oracle modified by {{throwbackProtagonist.fullName}}.",
    },
    doc_1907_scorched_pythia_ocr_reconstruction: {
      src: "/assets/art/plates/docs/doc_1907_scorched_pythia_ocr_reconstruction.webp",
      alt: "Shortwave-infrared carbonized ink scan from {{suspects.suspect_palace.companyName}} recovering a scorched 1907 Cliff House fire fragment.",
    },
    doc_1915_maybeck_scintillator_and_rotunda_notes: {
      src: "/assets/art/plates/docs/doc_1915_maybeck_scintillator_and_rotunda_notes.webp",
      alt: "1915 Panama-Pacific Exposition additive color-beam gobo chart for the six lagoon columns.",
    },
    doc_1915_rotunda_private_acoustic_memorandum: {
      src: "/assets/art/plates/docs/doc_1915_rotunda_private_acoustic_memorandum.webp",
      alt: "1915 private acoustic memorandum: four chimes on the inward cardinal plinths of the Whispering Rotunda, clockwise from true north.",
    },
    doc_2026_eleanor_flight_summons_letter: {
      src: "/assets/art/plates/docs/doc_2026_eleanor_flight_summons_letter.webp",
      alt: "Courier summons letter and 1864 Columbiad sight appraisal card sent by {{hostClient.fullName}} to {{protagonist.firstName}}.",
    },
    doc_2026_victorian_knob_and_tube_wiring_card: {
      src: "/assets/art/plates/docs/doc_2026_victorian_knob_and_tube_wiring_card.webp",
      alt: "1894 knob-and-tube 110V porcelain knife-switch fuse directory and dumbwaiter sash-weight card from {{hostClient.lastName}} House.",
    },
    doc_2026_julian_north_beach_pawn_and_arrears: {
      src: "/assets/art/plates/docs/doc_2026_julian_north_beach_pawn_and_arrears.webp",
      alt: "Napa surety arrears notice and North Beach architectural salvage tickets signed by {{suspects.suspect_victorian.fullName}}.",
    },
    doc_2026_pythia_presidio_archive_contract: {
      src: "/assets/art/plates/docs/doc_2026_pythia_presidio_archive_contract.webp",
      alt: "Project Living Gate scanning and 48 kHz voice-corpus MOU between {{suspects.suspect_presidio.fullName}} and {{suspects.suspect_palace.companyName}}.",
    },
    doc_2026_alamo_square_wayfarer_neighborhood_log: {
      src: "/assets/art/plates/docs/doc_2026_alamo_square_wayfarer_neighborhood_log.webp",
      alt: "Alamo Square midnight blackout incident log recording {{seriesEasterEggs.autonomousTaxiBrand}} cruiser #WF-905-SF on Steiner Street.",
    },
    doc_2026_otis_substation_and_arcade_journal: {
      src: "/assets/art/plates/docs/doc_2026_otis_substation_and_arcade_journal.webp",
      alt: "Oil-stained canvas substation and penny-arcade maintenance pocket log kept by {{suspects.suspect_cable.fullName}}.",
    },
    doc_2026_oracle_edge_ai_board_teardown_memo: {
      src: "/assets/art/plates/docs/doc_2026_oracle_edge_ai_board_teardown_memo.webp",
      alt: "Hardware inspection card and firmware dump from retrofitted {{suspects.suspect_palace.companyName}} edge-inference PCB #PY-EDGE-09.",
    },
    doc_2026_wayfarer_lidar_subpoena_report: {
      src: "/assets/art/plates/docs/doc_2026_wayfarer_lidar_subpoena_report.webp",
      alt: "Subpoenaed {{seriesEasterEggs.autonomousTaxiBrand}} 905nm 3D LiDAR point-cloud forensic telemetry report served by {{phoneFriends.dad.fullName}}.",
    },
    doc_2026_presidio_ig_embezzlement_audit: {
      src: "/assets/art/plates/docs/doc_2026_presidio_ig_embezzlement_audit.webp",
      alt: "Confidential Inspector General endowment deficit audit and Fort Point gate override log implicating {{suspects.suspect_presidio.fullName}}.",
    },
    doc_2026_tessa_antiquities_collector_correspondence: {
      src: "/assets/art/plates/docs/doc_2026_tessa_antiquities_collector_correspondence.webp",
      alt: "Private Geneva numismatic syndicate escrow draft for 1854 gold slugs with margin notes by {{suspects.suspect_presidio.fullName}}.",
    },
    doc_2026_dante_pier43_ais_and_charter_log: {
      src: "/assets/art/plates/docs/doc_2026_dante_pier43_ais_and_charter_log.webp",
      alt: "Pier 43 harbor anomaly binder comparing Coast Guard bell-buoy wakes against 42-knot SDR-spoofed AIS tracks.",
    },
    doc_1851_flying_cloud_watch_bell_chart: {
      src: "/assets/art/plates/docs/doc_1851_flying_cloud_watch_bell_chart.webp",
      alt: "Framed 1851 extreme clipper Flying Cloud Golden Gate watch-bell extract and brass wall-safe conversion chart.",
    },
    doc_2026_pythia_voice_clone_and_spectrogram_report: {
      src: "/assets/art/plates/docs/doc_2026_pythia_voice_clone_and_spectrogram_report.webp",
      alt: "Mel-spectrogram acoustic forensic printout exposing 8.4 kHz neural-vocoder seams and Presidio B-flat foghorn bleed.",
    },
    doc_2026_pythia_series_b_panic_and_tessa_emails: {
      src: "/assets/art/plates/docs/doc_2026_pythia_series_b_panic_and_tessa_emails.webp",
      alt: "Decrypted backstage compute terminal log detailing {{suspects.suspect_palace.companyName}}'s Series B crisis and midnight Alcatraz pact.",
    },
    doc_2026_dante_alcatraz_shoal_radar_chart: {
      src: "/assets/art/plates/docs/doc_2026_dante_alcatraz_shoal_radar_chart.webp",
      alt: "Pilothouse CRT radar chart from Pier 43 to Alcatraz Powerhouse Dock. East set, port minus ten degrees, throttle four, buoys B1 through B3.",
    },
  },
};

/**
 * Looks up a canonical document's visual plate and interpolates `{{...}}` tokens in its `alt` text.
 */
export function resolveDocumentPlate(
  docId: (typeof IN_WORLD_DOCUMENTS)[number]["docId"],
  config?: CharactersConfig,
): DiegeticPlateAsset {
  const entry = DOCUMENT_PLATE_MANIFEST.documents[docId];
  if (!entry) {
    throw new Error(`Missing visual plate in DOCUMENT_PLATE_MANIFEST for docId "${docId}".`);
  }
  return {
    src: entry.src,
    alt: config ? interpolateCharacterTokens(entry.alt, config) : entry.alt,
  };
}
