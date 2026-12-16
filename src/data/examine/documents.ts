import { DOCUMENT_PLATE_MANIFEST, resolveDocumentPlate } from "../../art/plates/documents-manifest.js";
import { IN_WORLD_DOCUMENTS, type InWorldDocumentCategory } from "../scripts/documents/index.js";
import type { ExamineDetail, ExamineFace, ExamineSpec } from "./types.js";

/**
 * One Examine spec per in-world document (docs/12 section 1.4). Every document is a `sheet`
 * whose front is its existing 1200x900 plate, so every size keeps the plate's 4:3 aspect.
 * Paper stock follows the document category. Hidden details and back faces (slice E3) live in
 * `DOCUMENT_FACES` below; backs use `<docId>__back.webp` under `public/assets/art/plates/docs/`.
 */

interface PaperStock {
  readonly sizeCm: readonly [number, number];
  readonly thicknessMm: number;
  readonly edgeColor: string;
}

const PAPER: Readonly<Record<InWorldDocumentCategory, PaperStock>> = {
  letter: { sizeCm: [28, 21], thicknessMm: 0.3, edgeColor: "#efe6d2" },
  diary: { sizeCm: [24, 18], thicknessMm: 0.4, edgeColor: "#e4d6b8" },
  telegram_1864: { sizeCm: [20, 15], thicknessMm: 0.2, edgeColor: "#e8dcc0" },
  blueprint: { sizeCm: [48, 36], thicknessMm: 0.3, edgeColor: "#c9d6e3" },
  ledger_receipt: { sizeCm: [32, 24], thicknessMm: 0.4, edgeColor: "#e6dcc4" },
  email_memo: { sizeCm: [28, 21], thicknessMm: 0.1, edgeColor: "#f4f2ec" },
};

const NO_DETAILS: readonly ExamineDetail[] = [];

/** Path a document back face uses (docs/12 section 1.5). */
export function documentBackPath(docId: string): string {
  return `/assets/art/plates/docs/${docId}__back.webp`;
}

type Rect = readonly [x: number, y: number, w: number, h: number];

/**
 * Where features sit on the shared 1200x900 plate layouts (measured on the plates). Every
 * plate has the same caption banner along the bottom: a title line and a subtitle line.
 */
const CAPTION: Rect = [0.04, 0.855, 0.92, 0.09];
const CAPTION_TITLE: Rect = [0.04, 0.855, 0.92, 0.045];
const CAPTION_SUBTITLE: Rect = [0.04, 0.9, 0.92, 0.045];
/** Open ledger on a plank desk with a loose sheet, assay coins, pen and wax seal. */
const LEDGER = {
  loosePaper: [0.05, 0.12, 0.21, 0.55],
  leftPage: [0.29, 0.16, 0.3, 0.52],
  rightPage: [0.61, 0.16, 0.33, 0.52],
  waxSeal: [0.76, 0.74, 0.12, 0.11],
} as const satisfies Record<string, Rect>;
/** Blueprint sheet pinned under brass instruments. */
const BLUEPRINT = {
  compassRose: [0.44, 0.45, 0.08, 0.1],
  archDrawing: [0.14, 0.12, 0.24, 0.3],
  sluiceGateDrawing: [0.43, 0.1, 0.17, 0.34],
  gearDrawing: [0.64, 0.45, 0.15, 0.2],
  culvertSection: [0.64, 0.7, 0.26, 0.14],
} as const satisfies Record<string, Rect>;
/** Open notebook on a desk with a brass cipher disc and a curl of paper tape. */
const NOTEBOOK = {
  leftPage: [0.08, 0.27, 0.34, 0.55],
  rightPage: [0.43, 0.27, 0.34, 0.55],
  cipherDisc: [0.5, 0.04, 0.13, 0.15],
  paperTape: [0.8, 0.3, 0.17, 0.5],
} as const satisfies Record<string, Rect>;
/** Rugged tablet with a point cloud and spectrogram, case papers, cassette and dongle. */
const TABLET = {
  pointCloud: [0.12, 0.2, 0.53, 0.42],
  spectrogram: [0.14, 0.62, 0.5, 0.16],
  casePapers: [0.78, 0.16, 0.2, 0.26],
  cassette: [0.76, 0.52, 0.1, 0.28],
} as const satisfies Record<string, Rect>;
/** Stereograph card of the 1907 Cliff House (left view). */
const STEREOGRAPH = {
  cliffHouse: [0.12, 0.1, 0.3, 0.3],
  turret: [0.12, 0.08, 0.1, 0.16],
} as const satisfies Record<string, Rect>;

/** A detail whose id is `<docId>__<slug>`. */
function d(docId: string, slug: string, rect: Rect, minZoom: number, text: string): ExamineDetail {
  return { detailId: `${docId}__${slug}`, rect, minZoom, text };
}

/** A painted back face at the fixed path from docs/12 section 1.5. */
function back(docId: string, alt: string, details: readonly ExamineDetail[]): ExamineFace {
  return { src: documentBackPath(docId), alt, details };
}

/**
 * Hidden details and back faces (slice E3), keyed by `docId`. Every detail is text only and
 * restates a line of that document's own `bodyMarkdown`, `authorLabel` or `dateLabel` in
 * `src/data/scripts/documents/`; the `// source:` comment names the section. Rects sit on the
 * real plate (`public/assets/art/plates/docs/<docId>.webp`) for front details, and on the
 * painted back listed in `docs/qa/phase5-examine/backs-needed.md` for back details.
 */
const DOCUMENT_FACES: Readonly<
  Record<string, { readonly details?: readonly ExamineDetail[]; readonly back?: ExamineFace }>
> = {
  doc_1854_white_squirrel_manifest: {
    details: [
      // source: era-1854-1864-documents.ts doc_1854_white_squirrel_manifest, Deputy Weigher's Margin Note
      d("doc_1854_white_squirrel_manifest", "margin_note", LEDGER.loosePaper, 1.5,
        "The deputy weigher's warning: an honest slug weighs 83.5 grams and displaces 4.8 milliliters. A base-metal core of the same weight pushes past 7.4."),
      // source: era-1854-1864-documents.ts doc_1854_white_squirrel_manifest, table row SF-1854-C
      d("doc_1854_white_squirrel_manifest", "lot_c", CAPTION_TITLE, 1,
        "Lot SF-1854-C: eight calibration slugs, consigned to the U.S. Corps of Engineers at Fort Alcatraz."),
    ],
  },
  doc_1864_silas_triad_memorandum: {
    details: [
      // source: era-1854-1864-documents.ts doc_1864_silas_triad_memorandum, paragraph on the 1859 Citadel
      d("doc_1864_silas_triad_memorandum", "alcatraz", [0.72, 0.42, 0.14, 0.14], 1,
        "Fort Alcatraz. The reserve and the mine charts went into the flood-proof brick casemate beneath the 1859 Citadel."),
      // source: era-1854-1864-documents.ts doc_1864_silas_triad_memorandum, item 1 (The Bastion Ring)
      d("doc_1864_silas_triad_memorandum", "fort_point", [0.42, 0.55, 0.1, 0.16], 1.5,
        "Fort Point: the Bastion Ring waits behind the movable granite ashlar, sighted only by the southern barbette Columbiad."),
      // source: era-1854-1864-documents.ts doc_1864_silas_triad_memorandum, closing line
      d("doc_1864_silas_triad_memorandum", "no_single_hand", CAPTION, 1,
        "Bastion, Sea-Cliff, Sentinel. No single hand shall turn the Triad alone."),
    ],
  },
  doc_1864_point_lobos_wigwag_telegram: {
    details: [
      // source: era-1854-1864-documents.ts doc_1864_point_lobos_wigwag_telegram, Signal Officer's Endorsement
      d("doc_1864_point_lobos_wigwag_telegram", "cipher_disc", NOTEBOOK.cipherDisc, 1,
        "Set the outer ring's A opposite the index letter on the Colonel's parlor Columbiad sight plaque, then read straight across."),
      // source: era-1854-1864-documents.ts doc_1864_point_lobos_wigwag_telegram, Reassembled Paper Tape (STRIP 3)
      d("doc_1864_point_lobos_wigwag_telegram", "tape", NOTEBOOK.paperTape, 1.5,
        "Three torn strips of tape. The right-hand strip carries the checksum: quadrant mount letter G."),
      // source: era-1854-1864-documents.ts doc_1864_point_lobos_wigwag_telegram, Signal Officer's Endorsement
      d("doc_1864_point_lobos_wigwag_telegram", "fog", NOTEBOOK.leftPage, 1.5,
        "Fog closed the Gate at three bells and hid the flag torch, so the message went by buried gutta-percha wire."),
    ],
  },
  doc_1864_coastal_artillery_azimuth_ledger: {
    details: [
      // source: era-1854-1864-documents.ts doc_1864_coastal_artillery_azimuth_ledger, Part I
      d("doc_1864_coastal_artillery_azimuth_ledger", "fort_point", [0.38, 0.5, 0.14, 0.16], 1,
        "Fort Point's south barbette. The Columbiad traverses to 312° NW at plus 7.5° to sight the counterscarp ashlar."),
      // source: era-1854-1864-documents.ts doc_1864_coastal_artillery_azimuth_ledger, Part I (Breech Quoin Elevation)
      d("doc_1864_coastal_artillery_azimuth_ledger", "quoins", CAPTION_SUBTITLE, 1.5,
        "Elevation comes from graded oak wedges: 5.0° and 2.5° beneath the breech."),
      // source: era-1854-1864-documents.ts doc_1864_coastal_artillery_azimuth_ledger, Part II (Alcatraz North Signal row)
      d("doc_1864_coastal_artillery_azimuth_ledger", "alcatraz_horn", [0.72, 0.38, 0.13, 0.12], 1.5,
        "Alcatraz North Signal: A1, 55 Hz, a 1.2 second blast every 12 seconds."),
    ],
  },
  doc_1858_fort_point_counterscarp_blueprint: {
    details: [
      // source: era-1854-1864-documents.ts doc_1858_fort_point_counterscarp_blueprint, note 1 (Counterscarp Release)
      d("doc_1858_fort_point_counterscarp_blueprint", "keystone", BLUEPRINT.compassRose, 2,
        "A compass rose. The release is the mason's compass-rose keystone: press it and the granite block pivots inward on bronze trunnions."),
      // source: era-1854-1864-documents.ts doc_1858_fort_point_counterscarp_blueprint, section drawing sightline
      d("doc_1858_fort_point_counterscarp_blueprint", "sightline", CAPTION, 1,
        "Drawing FP-1864-CS-09. The barbette Columbiad sights the carved ashlar keystone at 312° NW, plus 7.5°."),
      // source: era-1854-1864-documents.ts doc_1858_fort_point_counterscarp_blueprint, note 2 (Magazine Grate Precaution)
      d("doc_1858_fort_point_counterscarp_blueprint", "ringbolt", BLUEPRINT.archDrawing, 1.5,
        "The magazine precaution: an iron ringbolt outside the high ventilation embrasure. Ramrod, copper wire, block hook and shot canister draw the drop-bar up."),
    ],
  },
  doc_1859_citadel_assay_displacement_plate: {
    details: [
      // source: era-1854-1864-documents.ts doc_1859_citadel_assay_displacement_plate, Step I table
      d("doc_1859_citadel_assay_displacement_plate", "displacement", LEDGER.rightPage, 1,
        "The same 83.5 grams on the beam. Genuine gold raises the cylinder 4.8 mL; the lead-antimony forgery raises it 7.5 mL."),
      // source: era-1854-1864-documents.ts doc_1859_citadel_assay_displacement_plate, Tidal Flood-Cistern Deadman Interlock
      d("doc_1859_citadel_assay_displacement_plate", "seven_slugs", LEDGER.leftPage, 1.5,
        "Seven genuine slugs in the cradle arrest the floodgate. Every forgery must be cast aside."),
      // source: era-1854-1864-documents.ts doc_1859_citadel_assay_displacement_plate, Step II
      d("doc_1859_citadel_assay_displacement_plate", "gear_ratio", CAPTION, 1,
        "A 2:1 gear: thirty degrees on the Bastion Ring advances the Sea-Cliff Ring fifteen."),
    ],
  },
  doc_1864_alcatraz_citadel_treasury_manifest: {
    details: [
      // source: era-1854-1864-documents.ts doc_1864_alcatraz_citadel_treasury_manifest, item 3 (Personal Codicil)
      d("doc_1864_alcatraz_citadel_treasury_manifest", "codicil", LEDGER.rightPage, 1,
        "The Christmas Eve codicil: the plates and folios go to a free public collection, never to speculators or private syndicates."),
      // source: era-1854-1864-documents.ts doc_1864_alcatraz_citadel_treasury_manifest, Condition Upon Unsealing
      d("doc_1864_alcatraz_citadel_treasury_manifest", "seal", LEDGER.waxSeal, 1.5,
        "Sealed December 24, 1864. The lime-mortar vaulting stayed dry for 162 years."),
    ],
  },
  doc_1896_sutro_baths_sluice_diagram: {
    details: [
      // source: era-1907-cliff-house-documents.ts doc_1896_sutro_baths_sluice_diagram, Critical Overflow Limit and step 1
      d("doc_1896_sutro_baths_sluice_diagram", "gate_four", BLUEPRINT.sluiceGateDrawing, 1.5,
        "Gate 4 has the square stem. Drain the West Seawall Pool out to sea first, or it overtops the 6.0 ft cap."),
      // source: era-1907-cliff-house-documents.ts doc_1896_sutro_baths_sluice_diagram, Ebb-Tide Sea-Cave Inspection Sequence steps 1 to 3
      d("doc_1896_sutro_baths_sluice_diagram", "order", CAPTION_SUBTITLE, 1,
        "Work from seaward back toward the cave: Gate 4, then Gate 2, then Gate 3, until the sill is below 1.5 ft."),
      // source: era-1907-cliff-house-documents.ts doc_1896_sutro_baths_sluice_diagram, step 4
      d("doc_1896_sutro_baths_sluice_diagram", "dog_shut", BLUEPRINT.gearDrawing, 2,
        "Last step: dog Gate 4 shut before the seventh-wave swell rebounds through the catch-flume."),
    ],
  },
  doc_1907_ada_sea_cave_leather_diary: {
    details: [
      // source: era-1907-cliff-house-documents.ts doc_1907_ada_sea_cave_leather_diary, opening instruction
      d("doc_1907_ada_sea_cave_leather_diary", "instruction", NOTEBOOK.leftPage, 1,
        "Look through the brass stereoscope glass, and trace every switch my hands touch tonight."),
      // source: era-1907-cliff-house-documents.ts doc_1907_ada_sea_cave_leather_diary, item 3
      d("doc_1907_ada_sea_cave_leather_diary", "oracle_plan", NOTEBOOK.rightPage, 1.5,
        "The plan: lock the Sea-Cliff Ring inside the Oracle's five-cam escapement before the dray movers cart it downtown at dawn."),
    ],
    back: back(
      "doc_1907_ada_sea_cave_leather_diary",
      "Inside cover of {{throwbackProtagonist.fullName}}'s salt-stained morocco leather diary, with a modern pencil note on the flyleaf.",
      [
        // source: era-1907-cliff-house-documents.ts doc_1907_ada_sea_cave_leather_diary, italic header (inner flyleaf note); docs/09 panel P09
        d("doc_1907_ada_sea_cave_leather_diary", "flyleaf_note", [0.55, 0.25, 0.35, 0.45], 1.5,
          "Pencil on the flyleaf, October 2026, in {{suspects.suspect_cable.fullName}}'s hand: moved from Grandma Magda {{suspects.suspect_cable.lastName}}'s Cable Barn trunk back to the sea-cave niche."),
        // source: era-1907-cliff-house-documents.ts doc_1907_ada_sea_cave_leather_diary, italic header ("salt-stained morocco leather")
        d("doc_1907_ada_sea_cave_leather_diary", "morocco", [0.1, 0.25, 0.35, 0.5], 1,
          "Salt-stained morocco leather, kept in a verdigris copper dispatch chest."),
      ],
    ),
  },
  doc_1907_barbary_ring_extortion_note: {
    details: [
      // source: era-1907-cliff-house-documents.ts doc_1907_barbary_ring_extortion_note, demand paragraph and signature
      d("doc_1907_barbary_ring_extortion_note", "deadline", CAPTION, 1,
        "Signed only THE HARBOR FACTORS. The Sea-Cliff Ring on the register counter before twelve strokes of midnight."),
      // source: era-1907-cliff-house-documents.ts doc_1907_barbary_ring_extortion_note, first paragraph
      d("doc_1907_barbary_ring_extortion_note", "cut_wire", STEREOGRAPH.cliffHouse, 1.5,
        "They say the Point Lobos telephone wire was clipped beside the Sutro depot, and the night watchman is drinking in their dray wagon."),
    ],
  },
  doc_1907_edison_bipolar_dynamo_chart: {
    details: [
      // source: era-1907-cliff-house-documents.ts doc_1907_edison_bipolar_dynamo_chart, table (Paralleling Rule)
      d("doc_1907_edison_bipolar_dynamo_chart", "paralleling", CAPTION, 1,
        "Close the center knife switch only when both Weston dials read 115V."),
      // source: era-1907-cliff-house-documents.ts doc_1907_edison_bipolar_dynamo_chart, table row Dynamo B (No. 2, Landward)
      d("doc_1907_edison_bipolar_dynamo_chart", "dynamo_two", BLUEPRINT.gearDrawing, 1.5,
        "Dynamo B, the landward machine, takes the fresh set of brushes from the parlor."),
      // source: era-1907-cliff-house-documents.ts doc_1907_edison_bipolar_dynamo_chart, CAUTION
      d("doc_1907_edison_bipolar_dynamo_chart", "caution", BLUEPRINT.culvertSection, 2,
        "Caution: parallel while one machine lags below 105V and the weaker armature motorizes."),
    ],
  },
  doc_1907_camera_obscura_refraction_log: {
    details: [
      // source: era-1907-cliff-house-documents.ts doc_1907_camera_obscura_refraction_log, Master 1907 Combination
      d("doc_1907_camera_obscura_refraction_log", "combination", CAPTION_SUBTITLE, 1,
        "Five flash groups, five prime cam gears: 17, 11, 23, 13, 19."),
      // source: era-1907-cliff-house-documents.ts doc_1907_camera_obscura_refraction_log, Turret Elevation and section I
      d("doc_1907_camera_obscura_refraction_log", "turret", STEREOGRAPH.turret, 2,
        "The octagonal cupola, 192 feet above mean tide. Its roof mirror turns to 258° WSW for the Seal Rocks channel."),
    ],
  },
  doc_1907_golden_gate_oracle_patent: {
    details: [
      // source: era-1907-cliff-house-documents.ts doc_1907_golden_gate_oracle_patent, Modification Endorsement (standard play)
      d("doc_1907_golden_gate_oracle_patent", "fortune_cards", [0.38, 0.52, 0.24, 0.2], 1,
        "A five-cent play only fans the fortune cards and nods the painted head."),
      // source: era-1907-cliff-house-documents.ts doc_1907_golden_gate_oracle_patent, Modification Endorsement (five prime cams)
      d("doc_1907_golden_gate_oracle_patent", "cams", CAPTION_SUBTITLE, 1,
        "Five spindles. Mesh the prime cams 17, 11, 23, 13, 19 in exact order and the velvet reliquary tray is released."),
    ],
    back: back(
      "doc_1907_golden_gate_oracle_patent",
      "Back of the Golden Gate Oracle patent schematic with a paper drayage tag attached.",
      [
        // source: era-1907-cliff-house-documents.ts doc_1907_golden_gate_oracle_patent, Drayage Tag Attached
        d("doc_1907_golden_gate_oracle_patent", "drayage_tag", [0.55, 0.15, 0.3, 0.35], 1.5,
          "Drayage tag: consigned 6:00 AM, Sept. 7, 1907, on the first dray wagon to the Sutro Estate Storage Barn."),
        // source: era-1907-cliff-house-documents.ts doc_1907_golden_gate_oracle_patent, Drayage Tag Attached
        d("doc_1907_golden_gate_oracle_patent", "later_homes", [0.55, 0.55, 0.35, 0.25], 2,
          "Later exhibited at Chutes-at-the-Beach, the Cliff House Musée and Pier 45 on Fisherman's Wharf."),
      ],
    ),
  },
  doc_1907_scorched_pythia_ocr_reconstruction: {
    details: [
      // source: era-1907-cliff-house-documents.ts doc_1907_scorched_pythia_ocr_reconstruction, SWIR reconstruction header
      d("doc_1907_scorched_pythia_ocr_reconstruction", "confidence", TABLET.pointCloud, 1,
        "Shortwave-IR reconstruction at 1450nm, confidence 94.8 percent."),
      // source: era-1907-cliff-house-documents.ts doc_1907_scorched_pythia_ocr_reconstruction, reconstructed text and redaction line
      d("doc_1907_scorched_pythia_ocr_reconstruction", "redaction", CAPTION_SUBTITLE, 1.5,
        "Dray Wagon #4 hauled four cabinets out before the blaze. The rest of the page was redacted by the curator's account."),
      // source: era-1907-cliff-house-documents.ts doc_1907_scorched_pythia_ocr_reconstruction, Handwritten Sticky Note
      d("doc_1907_scorched_pythia_ocr_reconstruction", "sticky_note", TABLET.casePapers, 1.5,
        "The clipped note: the Oracle was not destroyed in the 1907 fire. It is sitting in the Fisherman's Wharf Penny Arcade."),
    ],
  },
  doc_1915_maybeck_scintillator_and_rotunda_notes: {
    details: [
      // source: era-1907-cliff-house-documents.ts doc_1915_maybeck_scintillator_and_rotunda_notes, formula table
      d("doc_1915_maybeck_scintillator_and_rotunda_notes", "hues", CAPTION, 1,
        "Beams add, unlike paint. Terra Cotta Dawn on I and VI is Red and Amber; Lagoon Violet on III and V, Red and Cobalt; Gilded Ivory on II and IV, Amber, Emerald and Cobalt."),
    ],
  },
  doc_1915_rotunda_private_acoustic_memorandum: {
    details: [
      // source: era-1907-cliff-house-documents.ts doc_1915_rotunda_private_acoustic_memorandum, memorandum
      d("doc_1915_rotunda_private_acoustic_memorandum", "focal_pairs", BLUEPRINT.compassRose, 2,
        "Only the four inward cardinal maidens take chimes, clockwise from true north: C4, E4, G4, C5. Strike once at the north socket."),
    ],
  },
  doc_2026_eleanor_flight_summons_letter: {
    details: [
      // source: era-2026-investigation-documents.ts doc_2026_eleanor_flight_summons_letter, Mounting Plaque Inscription
      d("doc_2026_eleanor_flight_summons_letter", "plaque_key", CAPTION_SUBTITLE, 1,
        "The plaque reads: Fortress Point, Triangle of Fire, Signal Corps cipher index key G."),
      // source: era-2026-investigation-documents.ts doc_2026_eleanor_flight_summons_letter, second paragraph
      d("doc_2026_eleanor_flight_summons_letter", "wall_cavity", LEDGER.leftPage, 1.5,
        "Behind the 1886 redwood lath, during the seismic retrofit: a sealed oilskin pouch tied to the 1864 Brass Columbiad Sight."),
    ],
    back: back(
      "doc_2026_eleanor_flight_summons_letter",
      "Back of {{hostClient.fullName}}'s summons letter with the curatorial appraisal card attached.",
      [
        // source: era-2026-investigation-documents.ts doc_2026_eleanor_flight_summons_letter, Attached Curatorial Appraisal Card
        d("doc_2026_eleanor_flight_summons_letter", "appraisal_card", [0.15, 0.2, 0.7, 0.45], 1.5,
          "Appraisal card, Item #1864-CS-G: U.S. Corps of Engineers 10-Inch Columbiad brass quadrant and spirit level, 1864."),
        // source: era-2026-investigation-documents.ts doc_2026_eleanor_flight_summons_letter, Guest Room Note
        d("doc_2026_eleanor_flight_summons_letter", "alarm_clock", [0.15, 0.7, 0.7, 0.15], 2,
          "Guest room note: wind the brass alarm clock on the nightstand to pace the day."),
      ],
    ),
  },
  doc_2026_victorian_knob_and_tube_wiring_card: {
    details: [
      // source: era-2026-investigation-documents.ts doc_2026_victorian_knob_and_tube_wiring_card, Branch D row and margin note
      d("doc_2026_victorian_knob_and_tube_wiring_card", "dumbwaiter_branch", CAPTION, 1,
        "The 1,650 W dumbwaiter motor draws 15 A at 110 V. It gets the dedicated 30A branch, never the parlor's."),
      // source: era-2026-investigation-documents.ts doc_2026_victorian_knob_and_tube_wiring_card, Dumbwaiter Counterweight Balance
      d("doc_2026_victorian_knob_and_tube_wiring_card", "counterweight", BLUEPRINT.gearDrawing, 1.5,
        "Counterweight: three stamped sash weights, 20, 15 and 7 lb, stop the car mid-shaft."),
      // source: era-2026-investigation-documents.ts doc_2026_victorian_knob_and_tube_wiring_card, Dumbwaiter Counterweight Balance
      d("doc_2026_victorian_knob_and_tube_wiring_card", "gasolier_angles", BLUEPRINT.archDrawing, 2,
        "The pocket latch lines up once the three parlor gasolier cocks match the ancestor portraits: 45°, 135°, 270°."),
    ],
  },
  doc_2026_julian_north_beach_pawn_and_arrears: {
    details: [
      // source: era-2026-investigation-documents.ts doc_2026_julian_north_beach_pawn_and_arrears, ticket NB-4510
      d("doc_2026_julian_north_beach_pawn_and_arrears", "ticket_4510", LEDGER.rightPage, 1.5,
        "Ticket NB-4510, Nov 10, 21:45: a rosewood newel cap, delivered about two hours before the blackout."),
      // source: era-2026-investigation-documents.ts doc_2026_julian_north_beach_pawn_and_arrears, Past-Due Judgment
      d("doc_2026_julian_north_beach_pawn_and_arrears", "arrears", CAPTION, 1,
        "$84,500 in default. Miss the $12,000 installment and license #774109 is suspended."),
    ],
    back: back(
      "doc_2026_julian_north_beach_pawn_and_arrears",
      "Back of salvage ticket NB-4510 with a handwritten sticky note.",
      [
        // source: era-2026-investigation-documents.ts doc_2026_julian_north_beach_pawn_and_arrears, Handwritten Sticky Note on Back of Ticket NB-4510
        d("doc_2026_julian_north_beach_pawn_and_arrears", "sticky_note", [0.3, 0.25, 0.4, 0.4], 1.5,
          "Unclip the cellar door alarm reed before hauling the molding out at 9:30 PM. Snap it back before headphones at 10:00 PM."),
      ],
    ),
  },
  doc_2026_pythia_presidio_archive_contract: {
    details: [
      // source: era-2026-investigation-documents.ts doc_2026_pythia_presidio_archive_contract, clause 2 (Clause 4B)
      d("doc_2026_pythia_presidio_archive_contract", "clause_4b", TABLET.spectrogram, 1.5,
        "Clause 4B: three hours of uncompressed 48 kHz narration in {{hostClient.fullName}}'s voice, stored on the Marina compute cluster."),
      // source: era-2026-investigation-documents.ts doc_2026_pythia_presidio_archive_contract, margin annotation
      d("doc_2026_pythia_presidio_archive_contract", "margin", TABLET.casePapers, 2,
        "{{hostClient.firstName}}'s fountain pen: Box 1907-C was called illegible ash, yet the engineers logged 94% OCR confidence."),
    ],
  },
  doc_2026_alamo_square_wayfarer_neighborhood_log: {
    details: [
      // source: era-2026-investigation-documents.ts doc_2026_alamo_square_wayfarer_neighborhood_log, 00:04:18 row
      d("doc_2026_alamo_square_wayfarer_neighborhood_log", "three_point_turn", TABLET.pointCloud, 1,
        "00:04:18: a {{seriesEasterEggs.autonomousTaxiBrand}} cruiser makes a 3-point turn at Steiner & Hayes, its roof LiDAR sweeping the tradesman gate."),
      // source: era-2026-investigation-documents.ts doc_2026_alamo_square_wayfarer_neighborhood_log, 00:01:44 row
      d("doc_2026_alamo_square_wayfarer_neighborhood_log", "blackout", CAPTION_TITLE, 1.5,
        "00:01:44: main service cut at #714. Porch and parlor cameras went dark."),
    ],
  },
  doc_2026_otis_substation_and_arcade_journal: {
    details: [
      // source: era-2026-investigation-documents.ts doc_2026_otis_substation_and_arcade_journal, Nov. 05 steps 1 and 2
      d("doc_2026_otis_substation_and_arcade_journal", "safety_order", NOTEBOOK.leftPage, 1,
        "Open feeder relays 1, 2 and 3 until the ammeter reads zero. Only then throw Main Disconnect #402-DC."),
      // source: era-2026-investigation-documents.ts doc_2026_otis_substation_and_arcade_journal, Nov. 10
      d("doc_2026_otis_substation_and_arcade_journal", "parasitic_tap", NOTEBOOK.rightPage, 1.5,
        "Nov. 10: an 18-watt parasitic tap on 915 MHz, running from the cable vault into the arcade rafters."),
    ],
  },
  doc_2026_wayfarer_lidar_subpoena_report: {
    details: [
      // source: era-2026-investigation-documents.ts doc_2026_wayfarer_lidar_subpoena_report, Target Beta
      d("doc_2026_wayfarer_lidar_subpoena_report", "dropped_cufflink", TABLET.pointCloud, 1,
        "At 00:04:18.42 the figure stops at the curb and deliberately drops a small cufflink beside the storm grate."),
      // source: era-2026-investigation-documents.ts doc_2026_wayfarer_lidar_subpoena_report, Sensor Physics Note
      d("doc_2026_wayfarer_lidar_subpoena_report", "fog_filter", CAPTION_SUBTITLE, 1.5,
        "Filter the fog scatter at intensity 0.62 or more and only solid second returns remain."),
      // source: era-2026-investigation-documents.ts doc_2026_wayfarer_lidar_subpoena_report, Target Gamma
      d("doc_2026_wayfarer_lidar_subpoena_report", "suv", TABLET.casePapers, 1.5,
        "The getaway SUV carries a federal Presidio transponder bar. Not a {{suspects.suspect_wharf.lastName}} Bay Shipping van."),
    ],
  },
  doc_2026_presidio_ig_embezzlement_audit: {
    details: [
      // source: era-2026-investigation-documents.ts doc_2026_presidio_ig_embezzlement_audit, Sally Port Log (second row)
      d("doc_2026_presidio_ig_embezzlement_audit", "sally_port", LEDGER.rightPage, 1.5,
        "CURATOR_BADGE_01, Nov 11, 16:18: a silent maintenance latch at Fort Point, eight minutes before the magazine grate lock-in."),
      // source: era-2026-investigation-documents.ts doc_2026_presidio_ig_embezzlement_audit, section 1
      d("doc_2026_presidio_ig_embezzlement_audit", "deficit", CAPTION, 1,
        "$412,800 in nine wire transfers to a Delaware shell, authorized solely by {{suspects.suspect_presidio.fullName}}."),
    ],
  },
  doc_2026_dante_pier43_ais_and_charter_log: {
    details: [
      // source: era-2026-investigation-documents.ts doc_2026_dante_pier43_ais_and_charter_log, section I and vessel header
      d("doc_2026_dante_pier43_ais_and_charter_log", "impossible_speed", CAPTION_SUBTITLE, 1,
        "42 knots from a launch with a 14.5 knot hull speed, and buoy #7 shows a dead-flat wake."),
      // source: era-2026-investigation-documents.ts doc_2026_dante_pier43_ais_and_charter_log, section II
      d("doc_2026_dante_pier43_ais_and_charter_log", "triangulation", BLUEPRINT.compassRose, 2,
        "Three RSSI circles, from the substation relay, the Pier 43 masthead and Fort Mason, cross at the Palace of Fine Arts lagoon pavilion."),
    ],
  },
  doc_1851_flying_cloud_watch_bell_chart: {
    details: [
      // source: era-2026-investigation-documents.ts doc_1851_flying_cloud_watch_bell_chart, chandlery note
      d("doc_1851_flying_cloud_watch_bell_chart", "safe_turns", CAPTION_SUBTITLE, 1,
        "On the 0–23 dial, count half an hour per bell from the start of each watch. Turn port, starboard, port, seating each tumbler."),
      // source: era-2026-investigation-documents.ts doc_1851_flying_cloud_watch_bell_chart, log extract
      d("doc_1851_flying_cloud_watch_bell_chart", "log_entry", LEDGER.rightPage, 1.5,
        "Aug. 31, 1851: the Farallones at six bells of the Middle Watch (starts at midnight), the bar at four bells of the Forenoon Watch (08:00), and the anchor down at four bells of the First Watch (20:00)."),
    ],
  },
  doc_2026_pythia_voice_clone_and_spectrogram_report: {
    details: [
      // source: era-2026-investigation-documents.ts doc_2026_pythia_voice_clone_and_spectrogram_report, Finding 1
      d("doc_2026_pythia_voice_clone_and_spectrogram_report", "seams", TABLET.spectrogram, 1.5,
        "Three straight vertical seams at 8.4 kHz, at 1.18, 3.62 and 6.05 seconds: Fort, Point, Pier."),
      // source: era-2026-investigation-documents.ts doc_2026_pythia_voice_clone_and_spectrogram_report, Finding 2
      d("doc_2026_pythia_voice_clone_and_spectrogram_report", "foghorn", TABLET.cassette, 1.5,
        "Boost the breath pause 24 dB and a 58.27 Hz B-flat comes through: the South Tower foghorn."),
    ],
  },
  doc_2026_dante_alcatraz_shoal_radar_chart: {
    details: [
      // source: era-2026-investigation-documents.ts doc_2026_dante_alcatraz_shoal_radar_chart, Helm Rules 1–3
      d("doc_2026_dante_alcatraz_shoal_radar_chart", "crab_angle", CAPTION_SUBTITLE, 1,
        "EAST SET pushes the launch right. Hold Port -10° and full Throttle 4 through B1, B2, and B3 to the service dock."),
    ],
  },
};

function documentSpec(docId: string, category: InWorldDocumentCategory): ExamineSpec {
  const paper = PAPER[category];
  const faces = DOCUMENT_FACES[docId] ?? {};
  const plate = resolveDocumentPlate(docId as (typeof IN_WORLD_DOCUMENTS)[number]["docId"]);
  return {
    subject: { kind: "document", docId },
    shape: "sheet",
    sizeCm: paper.sizeCm,
    thicknessMm: paper.thicknessMm,
    edgeColor: paper.edgeColor,
    front: {
      src: plate.src,
      // Unresolved `{{...}}` tokens; the overlay resolves them for display.
      alt: DOCUMENT_PLATE_MANIFEST.documents[docId]?.alt ?? plate.alt,
      details: faces.details ?? NO_DETAILS,
    },
    ...(faces.back ? { back: faces.back } : {}),
  };
}

export const DOCUMENT_EXAMINE_SPECS: Readonly<Record<string, ExamineSpec>> = Object.fromEntries(
  IN_WORLD_DOCUMENTS.map((doc) => [doc.docId, documentSpec(doc.docId, doc.category)]),
);
