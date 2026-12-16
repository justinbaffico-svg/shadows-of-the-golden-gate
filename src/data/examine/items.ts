import { CANONICAL_ITEMS, type ItemId } from "../../contracts/items.js";
import type { DialogueCondition } from "../../contracts/dialogue.js";
import { itemArtPaths } from "../../art/items-manifest.js";
import type { ExamineDetail, ExamineFace, ExamineSpec } from "./types.js";

/**
 * One Examine spec per inventory item (docs/12 section 1.4). Flat items (passes, the map half,
 * the ledger key tag, the gobos) are `sheet`s with edges; everything else is a painted
 * `cutout`.
 *
 * Hidden details and back faces (slice E3). Every detail is text only and restates a line that
 * already exists: the item's `inspectionDescription` or `displayName` in
 * `src/contracts/items.ts`, the body of a linked document in `src/data/scripts/documents/`,
 * or a clue the story already grants (`src/contracts/clues.ts`). The `// source:` comment above
 * each detail names that line; `docs/qa/phase5-examine/detail-sources.md` lists them all.
 * Details that restate a clue the player may not hold yet carry a `requiredClues` condition.
 *
 * Item art does not exist yet, so each rect marks where that feature sits on the painting the
 * art slice will make (1024x1024, object in the central 80 percent). What the painter must put
 * in each rect is listed in `docs/qa/phase5-examine/detail-sources.md` and `backs-needed.md`.
 */

interface ItemShape {
  readonly shape: "sheet" | "cutout";
  readonly sizeCm: readonly [number, number];
  readonly thicknessMm?: number;
  readonly edgeColor?: string;
}

const NO_DETAILS: readonly ExamineDetail[] = [];

/** Hidden details and back faces for one item. */
interface ItemFaces {
  readonly details?: readonly ExamineDetail[];
  readonly back?: ExamineFace;
}

/** Neutral edge tone for cutouts (edges are never drawn for them). */
const CUTOUT_EDGE = "#3a2f24";

function item(itemId: ItemId, shape: ItemShape, faces: ItemFaces = {}): ExamineSpec {
  return {
    subject: { kind: "item", itemId },
    shape: shape.shape,
    sizeCm: shape.sizeCm,
    thicknessMm: shape.thicknessMm ?? 0,
    edgeColor: shape.edgeColor ?? CUTOUT_EDGE,
    front: {
      src: itemArtPaths(itemId).front,
      alt: CANONICAL_ITEMS[itemId].displayName,
      details: faces.details ?? NO_DETAILS,
    },
    ...(faces.back ? { back: faces.back } : {}),
  };
}

type Rect = readonly [x: number, y: number, w: number, h: number];

/** A detail whose id is `<itemId>__<slug>`. */
function d(
  itemId: ItemId,
  slug: string,
  rect: Rect,
  minZoom: number,
  text: string,
  condition?: DialogueCondition,
): ExamineDetail {
  return { detailId: `${itemId}__${slug}`, rect, minZoom, text, ...(condition ? { condition } : {}) };
}

/** A painted back face at the fixed path from docs/12 section 1.5. */
function back(itemId: ItemId, alt: string, details: readonly ExamineDetail[]): ExamineFace {
  return { src: itemArtPaths(itemId).back, alt, details };
}

export const ITEM_EXAMINE_SPECS = {
  item_silver_trident_cufflink: item(
    "item_silver_trident_cufflink",
    { shape: "cutout", sizeCm: [2.2, 2.2] },
    {
      details: [
        // source: src/contracts/items.ts item_silver_trident_cufflink inspectionDescription
        d("item_silver_trident_cufflink", "crest", [0.25, 0.25, 0.5, 0.5], 1,
          "Twin tridents on the face: the 1998 harbor jubilee crest of {{suspects.suspect_wharf.lastName}} Bay Shipping."),
      ],
      back: back("item_silver_trident_cufflink", "Reverse of the silver twin-trident cufflink, showing its toggle and sterling mark.", [
        // source: src/contracts/items.ts item_silver_trident_cufflink inspectionDescription ("Sterling silver")
        d("item_silver_trident_cufflink", "sterling_mark", [0.35, 0.55, 0.3, 0.25], 2,
          "A sterling mark beside the toggle. Solid silver, not plate."),
      ]),
    },
  ),
  item_glass_fuses_set: item("item_glass_fuses_set", { shape: "cutout", sizeCm: [14, 9] }, {
    details: [
      // source: src/contracts/items.ts item_glass_fuses_set inspectionDescription
      d("item_glass_fuses_set", "ratings", [0.15, 0.3, 0.7, 0.3], 1.5,
        "Four ratings on the caps: 10A, 15A, 20A and 30A."),
      // source: src/contracts/items.ts item_glass_fuses_set inspectionDescription
      d("item_glass_fuses_set", "threads", [0.15, 0.62, 0.7, 0.2], 2,
        "Brass Edison threads, made for 110V knob-and-tube panels."),
    ],
  }),
  item_iron_sash_weights: item("item_iron_sash_weights", { shape: "cutout", sizeCm: [6, 22] }, {
    details: [
      // source: src/contracts/items.ts item_iron_sash_weights inspectionDescription
      d("item_iron_sash_weights", "balance", [0.2, 0.45, 0.6, 0.4], 1,
        "Victorian cast-iron balance cylinders. They trim where the servant dumbwaiter comes to rest."),
      // source: src/data/scripts/documents/era-2026-investigation-documents.ts doc_2026_victorian_knob_and_tube_wiring_card (Contractor Margin Note, Dumbwaiter Counterweight Balance)
      d("item_iron_sash_weights", "stamps", [0.1, 0.27, 0.8, 0.15], 1.5,
        "Stamped weights: 20 lb, 15 lb and 7 lb. Forty-two pounds together.",
        { requiredClues: ["clue_knob_and_tube_wattage_tags"] }),
    ],
  }),
  item_rolltop_desk_key: item("item_rolltop_desk_key", { shape: "cutout", sizeCm: [3, 7] }, {
    details: [
      // source: src/contracts/items.ts item_rolltop_desk_key inspectionDescription
      d("item_rolltop_desk_key", "tag", [0.15, 0.55, 0.45, 0.3], 1.5,
        "The tag is marked for {{hostClient.fullName}}'s observatory rolltop desk."),
      // source: src/contracts/items.ts item_rolltop_desk_key inspectionDescription ("Small Eastlake brass key")
      d("item_rolltop_desk_key", "bow", [0.4, 0.1, 0.45, 0.35], 1,
        "Eastlake scrollwork on a small brass bow."),
    ],
  }),
  item_sf_clipper_transit_pass: item(
    "item_sf_clipper_transit_pass",
    { shape: "sheet", sizeCm: [8.6, 5.4], thicknessMm: 0.8, edgeColor: "#e9e4d8" },
    {
      details: [
        // source: src/contracts/items.ts item_sf_clipper_transit_pass inspectionDescription
        d("item_sf_clipper_transit_pass", "routes", [0.08, 0.55, 0.84, 0.3], 1,
          "Valid on the historic Powell-Hyde cable cars and on {{seriesEasterEggs.autonomousTaxiBrand}} EVs."),
      ],
      back: back("item_sf_clipper_transit_pass", "Back of the SF Bay heritage and EV transit pass.", [
        // source: src/contracts/items.ts item_sf_clipper_transit_pass inspectionDescription ("All-access transit card")
        d("item_sf_clipper_transit_pass", "all_access", [0.1, 0.3, 0.8, 0.4], 1.5,
          "All-access. One card for the cable cars and the EVs alike."),
      ]),
    },
  ),
  item_ordnance_map_half_a: item(
    "item_ordnance_map_half_a",
    { shape: "sheet", sizeCm: [40, 30], thicknessMm: 0.5, edgeColor: "#d9c9a3" },
    {
      details: [
        // source: src/contracts/items.ts item_ordnance_map_half_a displayName ("Torn West Sheet")
        d("item_ordnance_map_half_a", "torn_edge", [0.82, 0.05, 0.16, 0.9], 1,
          "The east edge is torn away. This is only the west sheet."),
        // source: src/contracts/items.ts item_ordnance_map_half_a inspectionDescription
        d("item_ordnance_map_half_a", "bearings", [0.2, 0.3, 0.5, 0.4], 2,
          "Bearings annotated by Col. Silas {{hostClient.lastName}}: the Golden Gate Triangle of Fire."),
      ],
      back: back("item_ordnance_map_half_a", "Linen backing on the reverse of the torn 1864 harbor defense map.", [
        // source: src/contracts/items.ts item_ordnance_map_half_a inspectionDescription ("Linen-backed Civil War chart")
        d("item_ordnance_map_half_a", "linen", [0.1, 0.1, 0.7, 0.8], 1,
          "Linen backing on the reverse. The chart was made to last."),
      ]),
    },
  ),
  item_wigwag_cipher_disc: item("item_wigwag_cipher_disc", { shape: "cutout", sizeCm: [12, 12] }, {
    details: [
      // source: src/contracts/items.ts item_wigwag_cipher_disc inspectionDescription
      d("item_wigwag_cipher_disc", "rings", [0.15, 0.25, 0.7, 0.6], 1,
        "Two concentric brass rings, turned against each other to encipher Point Lobos telegraph strips."),
      // source: src/data/scripts/documents/era-1854-1864-documents.ts doc_1864_point_lobos_wigwag_telegram (Signal Officer's Endorsement)
      d("item_wigwag_cipher_disc", "outer_a", [0.4, 0.05, 0.2, 0.15], 2,
        "The letter A on the outer ring. The Point Lobos strip says to set it opposite the index letter."),
    ],
  }),
  item_fort_point_ordnance_pass: item(
    "item_fort_point_ordnance_pass",
    { shape: "sheet", sizeCm: [9, 13], thicknessMm: 0.8, edgeColor: "#efe9da" },
    {
      details: [
        // source: src/contracts/items.ts item_fort_point_ordnance_pass inspectionDescription
        d("item_fort_point_ordnance_pass", "tiers", [0.1, 0.56, 0.8, 0.2], 1,
          "Access to Fort Point's upper barbette and magazine tiers."),
      ],
      back: back("item_fort_point_ordnance_pass", "Back of the Fort Point casemate clearance pass, signed.", [
        // source: src/contracts/items.ts item_fort_point_ordnance_pass inspectionDescription ("Signed ... issued by")
        d("item_fort_point_ordnance_pass", "signature", [0.15, 0.6, 0.7, 0.2], 1.5,
          "Signed by {{suspects.suspect_presidio.fullName}}, who issued the pass."),
      ]),
    },
  ),
  item_silver_wharf_quarters: item("item_silver_wharf_quarters", { shape: "cutout", sizeCm: [3, 9] }, {
    details: [
      // source: src/contracts/items.ts item_silver_wharf_quarters inspectionDescription
      d("item_silver_wharf_quarters", "roll", [0.2, 0.2, 0.6, 0.6], 1,
        "Tip-jar quarters from the Pier 43 counter. Good for the penny-arcade slots and the Lands End binoculars."),
    ],
  }),
  item_coco_fog_crisp_bar: item("item_coco_fog_crisp_bar", { shape: "cutout", sizeCm: [15, 6] }, {
    details: [
      // source: src/contracts/items.ts item_coco_fog_crisp_bar inspectionDescription
      d("item_coco_fog_crisp_bar", "wrapper", [0.1, 0.25, 0.8, 0.5], 1,
        "Dark chocolate, sea salt and sourdough crunch. Veteran gripmen swear by it on foggy shifts."),
    ],
  }),
  item_brass_bell_charm: item("item_brass_bell_charm", { shape: "cutout", sizeCm: [3, 3.5] }, {
    details: [
      // source: src/contracts/items.ts item_brass_bell_charm inspectionDescription
      d("item_brass_bell_charm", "rim", [0.1, 0.65, 0.8, 0.25], 2,
        "Watch-bell counts engraved around the rim, the traditional four-hour nautical watches."),
      // source: src/contracts/items.ts item_brass_bell_charm inspectionDescription ("Miniature Gripman contest bell charm")
      d("item_brass_bell_charm", "bell", [0.25, 0.15, 0.5, 0.45], 1,
        "A miniature Gripman contest bell."),
    ],
  }),
  item_otis_substation_wrench: item("item_otis_substation_wrench", { shape: "cutout", sizeCm: [30, 45] }, {
    details: [
      // source: src/contracts/items.ts item_otis_substation_wrench inspectionDescription and displayName ("Insulated T-Handle")
      d("item_otis_substation_wrench", "grip", [0.05, 0.05, 0.9, 0.2], 1,
        "Fiberglass wrapped over the iron T-handle."),
      // source: src/contracts/items.ts item_otis_substation_wrench inspectionDescription
      d("item_otis_substation_wrench", "socket", [0.35, 0.7, 0.3, 0.25], 1.5,
        "Lent by {{suspects.suspect_cable.fullName}} for the turnaround vault hatch and the sheave tensioners."),
    ],
  }),
  item_rogue_lora_transceiver: item("item_rogue_lora_transceiver", { shape: "cutout", sizeCm: [10, 6] }, {
    details: [
      // source: src/contracts/items.ts item_rogue_lora_transceiver displayName and inspectionDescription
      d("item_rogue_lora_transceiver", "frequency", [0.15, 0.42, 0.4, 0.2], 2,
        "915MHz on the case. An unauthorized mesh radio node, matte black."),
      // source: src/contracts/items.ts item_rogue_lora_transceiver inspectionDescription
      d("item_rogue_lora_transceiver", "splice", [0.6, 0.55, 0.35, 0.3], 1.5,
        "Leads spliced into the 600V traction conduit, relaying prompts into the Penny Arcade."),
    ],
  }),
  item_helmholtz_resonator_gauge: item("item_helmholtz_resonator_gauge", { shape: "cutout", sizeCm: [9, 16] }, {
    details: [
      // source: src/contracts/items.ts item_helmholtz_resonator_gauge inspectionDescription
      d("item_helmholtz_resonator_gauge", "tuning", [0.2, 0.25, 0.6, 0.45], 1.5,
        "A tunable brass cylinder, calibrated to pick out each Golden Gate foghorn's fundamental pitch in heavy fog."),
    ],
  }),
  item_wooden_elevation_quoins: item("item_wooden_elevation_quoins", { shape: "cutout", sizeCm: [30, 12] }, {
    details: [
      // source: src/contracts/items.ts item_wooden_elevation_quoins inspectionDescription
      d("item_wooden_elevation_quoins", "graduations", [0.1, 0.3, 0.8, 0.3], 2,
        "Graduated in half-degree steps, cut for sighting a 10-inch Columbiad."),
      // source: src/data/scripts/documents/era-1854-1864-documents.ts doc_1864_coastal_artillery_azimuth_ledger (Part I, Breech Quoin Elevation)
      d("item_wooden_elevation_quoins", "five_and_half", [0.1, 0.65, 0.8, 0.22], 1.5,
        "The battery table calls for the 5.0 degree wedge and the 2.5 degree wedge together: plus 7.5 degrees.",
        { requiredClues: ["clue_battery_azimuth_plaque"] }),
    ],
  }),
  item_artifact_bastion_ring: item(
    "item_artifact_bastion_ring",
    { shape: "cutout", sizeCm: [3, 3] },
    {
      details: [
        // source: src/contracts/items.ts item_artifact_bastion_ring inspectionDescription
        d("item_artifact_bastion_ring", "band", [0.2, 0.08, 0.6, 0.2], 1,
          "Heavy gold and brass, forged in 1864 by Col. Silas {{hostClient.lastName}}."),
      ],
      back: back("item_artifact_bastion_ring", "The Bastion Ring tilted to show the etching inside its band.", [
        // source: src/contracts/items.ts item_artifact_bastion_ring inspectionDescription ("etched inside with Point Lobos low-tide coordinates")
        d("item_artifact_bastion_ring", "inner_etching", [0.3, 0.3, 0.4, 0.2], 2,
          "Etched inside the band: Point Lobos low-tide coordinates."),
        // source: src/data/scripts/documents/era-1854-1864-documents.ts doc_1858_fort_point_counterscarp_blueprint (note 3, Second Ring Bearing) and clue_bastion_ring_tidal_coordinates
        d("item_artifact_bastion_ring", "tidal_warning", [0.3, 0.52, 0.4, 0.2], 2.5,
          "37°46'49\" N, 122°30'48\" W. Only when the Sutro tidal basins are sluiced below 1.5 feet.",
          { requiredClues: ["clue_bastion_ring_tidal_coordinates"] }),
      ]),
    },
  ),
  item_civil_war_ramrod_hook_kit: item("item_civil_war_ramrod_hook_kit", { shape: "cutout", sizeCm: [60, 30] }, {
    details: [
      // source: src/data/scripts/documents/era-1854-1864-documents.ts doc_1858_fort_point_counterscarp_blueprint (note 2, Magazine Grate Precaution) and items.ts inspectionDescription
      d("item_civil_war_ramrod_hook_kit", "hook", [0.6, 0.1, 0.3, 0.35], 1,
        "An iron block hook, lashed to the sponge-ramrod with copper percussion wire."),
      // source: src/contracts/items.ts item_civil_war_ramrod_hook_kit inspectionDescription
      d("item_civil_war_ramrod_hook_kit", "canister", [0.1, 0.55, 0.3, 0.35], 1,
        "A shot canister for the counterweight. Rigged together, the kit can lift an outer grate bar."),
    ],
  }),
  item_rusted_sluice_valve_wheel: item("item_rusted_sluice_valve_wheel", { shape: "cutout", sizeCm: [40, 40] }, {
    details: [
      // source: src/contracts/items.ts item_rusted_sluice_valve_wheel inspectionDescription
      d("item_rusted_sluice_valve_wheel", "square_bore", [0.4, 0.4, 0.2, 0.2], 1.5,
        "A square bore at the hub. It matches the square valve stem on the fourth tidal gate."),
      // source: src/contracts/items.ts item_rusted_sluice_valve_wheel inspectionDescription
      d("item_rusted_sluice_valve_wheel", "salt", [0.1, 0.08, 0.8, 0.22], 1,
        "Salt crust over an 1896 cast-iron rim."),
    ],
  }),
  item_ada_copper_stereoscope: item("item_ada_copper_stereoscope", { shape: "cutout", sizeCm: [18, 30] }, {
    details: [
      // source: src/contracts/items.ts item_ada_copper_stereoscope inspectionDescription
      d("item_ada_copper_stereoscope", "lenses", [0.2, 0.12, 0.6, 0.25], 1,
        "Twin lenses on a Victorian viewer."),
      // source: src/contracts/items.ts item_ada_copper_stereoscope inspectionDescription
      d("item_ada_copper_stereoscope", "plate", [0.15, 0.55, 0.7, 0.3], 1.5,
        "A glass stereopticon plate in the holder: the eight-story Cliff House, September 6, 1907."),
    ],
  }),
  item_1907_commutator_brush_set: item("item_1907_commutator_brush_set", { shape: "cutout", sizeCm: [12, 8] }, {
    details: [
      // source: src/contracts/items.ts item_1907_commutator_brush_set inspectionDescription
      d("item_1907_commutator_brush_set", "brushes", [0.1, 0.2, 0.6, 0.6], 1.5,
        "Copper-plated carbon, unworn. Fresh brushes for the bipolar generators."),
    ],
  }),
  item_1907_meniscus_lens: item("item_1907_meniscus_lens", { shape: "cutout", sizeCm: [10, 10] }, {
    details: [
      // source: src/contracts/items.ts item_1907_meniscus_lens inspectionDescription
      d("item_1907_meniscus_lens", "rim", [0.1, 0.08, 0.8, 0.18], 1,
        "A ground lens in a brass rim, bound for the eighth-story turret periscope."),
    ],
  }),
  item_1907_sea_cliff_ring: item("item_1907_sea_cliff_ring", { shape: "cutout", sizeCm: [3, 3] }, {
    details: [
      // source: src/contracts/items.ts item_1907_sea_cliff_ring inspectionDescription
      d("item_1907_sea_cliff_ring", "band", [0.2, 0.08, 0.6, 0.2], 1,
        "The second ring of the Triad of the Gate, entrusted to {{throwbackProtagonist.fullName}}."),
    ],
  }),
  item_otis_cabinet_hex_key: item("item_otis_cabinet_hex_key", { shape: "cutout", sizeCm: [4, 20] }, {
    details: [
      // source: src/contracts/items.ts item_otis_cabinet_hex_key inspectionDescription
      d("item_otis_cabinet_hex_key", "shank", [0.35, 0.2, 0.3, 0.65], 1,
        "A long brass shank, lent by {{suspects.suspect_cable.firstName}} for the Oracle's maintenance apron."),
    ],
  }),
  item_infrared_prism_mirror: item("item_infrared_prism_mirror", { shape: "cutout", sizeCm: [7, 7] }, {
    details: [
      // source: src/contracts/items.ts item_infrared_prism_mirror inspectionDescription
      d("item_infrared_prism_mirror", "silvering", [0.2, 0.2, 0.6, 0.6], 1.5,
        "Silvered crown glass cut at 90 degrees. It can reflect 850nm infrared camera LEDs."),
    ],
  }),
  item_artifact_sea_cliff_ring: item(
    "item_artifact_sea_cliff_ring",
    { shape: "cutout", sizeCm: [3, 3] },
    {
      details: [
        // source: src/contracts/items.ts item_artifact_sea_cliff_ring inspectionDescription
        d("item_artifact_sea_cliff_ring", "band", [0.2, 0.08, 0.6, 0.2], 1,
          "Gold and brass, 1864. It spent 119 years inside the Golden Gate Oracle's clockwork."),
      ],
      back: back("item_artifact_sea_cliff_ring", "Reverse of the Sea-Cliff Ring, showing the interlocking edge.", [
        // source: src/contracts/items.ts item_artifact_sea_cliff_ring inspectionDescription ("Interlocking")
        d("item_artifact_sea_cliff_ring", "interlock", [0.25, 0.7, 0.5, 0.22], 1.5,
          "The reverse edge is shaped to interlock with the other rings of the Triad."),
        // source: src/data/scripts/documents/era-1854-1864-documents.ts doc_1859_citadel_assay_displacement_plate (Step II) and clue_1854_assay_specific_gravity_table
        d("item_artifact_sea_cliff_ring", "middle_seat", [0.3, 0.3, 0.4, 0.3], 2,
          "The Citadel plate seats this ring in the middle, between the Bastion and Sentinel rings.",
          { requiredClues: ["clue_1854_assay_specific_gravity_table"] }),
      ]),
    },
  ),
  item_wayfarer_lidar_capture_drive: item("item_wayfarer_lidar_capture_drive", { shape: "cutout", sizeCm: [8, 5] }, {
    details: [
      // source: src/contracts/items.ts item_wayfarer_lidar_capture_drive inspectionDescription
      d("item_wayfarer_lidar_capture_drive", "label", [0.15, 0.25, 0.7, 0.3], 1.5,
        "Labelled 00:04:18, Steiner Street, recorded during the {{hostClient.lastName}} House blackout."),
      // source: src/contracts/items.ts item_wayfarer_lidar_capture_drive inspectionDescription
      d("item_wayfarer_lidar_capture_drive", "encrypted", [0.15, 0.6, 0.7, 0.25], 1,
        "An encrypted 3D point-cloud dataset."),
    ],
  }),
  item_crissy_field_ordnance_ledger_key: item(
    "item_crissy_field_ordnance_ledger_key",
    { shape: "sheet", sizeCm: [6, 11], thicknessMm: 1.5, edgeColor: "#b08d57" },
    {
      details: [
        // source: src/contracts/items.ts item_crissy_field_ordnance_ledger_key inspectionDescription
        d("item_crissy_field_ordnance_ledger_key", "war_department", [0.15, 0.15, 0.7, 0.25], 1.5,
          "War Department brass, heavy for its size."),
        // source: src/contracts/items.ts item_crissy_field_ordnance_ledger_key inspectionDescription
        d("item_crissy_field_ordnance_ledger_key", "blast_door", [0.2, 0.5, 0.6, 0.35], 1,
          "Cut for the Battery map-rack blast door. It was hidden in {{suspects.suspect_presidio.fullName}}'s desk drawer."),
      ],
    },
  ),
  item_pier43_fog_bell_mallet: item("item_pier43_fog_bell_mallet", { shape: "cutout", sizeCm: [10, 35] }, {
    details: [
      // source: src/contracts/items.ts item_pier43_fog_bell_mallet inspectionDescription
      d("item_pier43_fog_bell_mallet", "head", [0.25, 0.05, 0.5, 0.3], 1,
        "Leather wrapped over a bronze head, kept by the tidal rowboat slip for Pier 43's night delivery signal."),
    ],
  }),
  item_cloned_voicemail_microcassette: item(
    "item_cloned_voicemail_microcassette",
    { shape: "cutout", sizeCm: [5, 3.3] },
    {
      details: [
        // source: src/contracts/items.ts item_cloned_voicemail_microcassette displayName and inspectionDescription
        d("item_cloned_voicemail_microcassette", "label", [0.15, 0.15, 0.7, 0.3], 1.5,
          "1:30 AM harbor dispatch. A call in '{{hostClient.fullName}}'s' voice."),
      ],
      back: back("item_cloned_voicemail_microcassette", "Reverse of the harbor dispatch voicemail cassette and its label.", [
        // source: src/contracts/items.ts item_cloned_voicemail_microcassette inspectionDescription
        d("item_cloned_voicemail_microcassette", "order", [0.15, 0.3, 0.7, 0.35], 1.5,
          "The dispatch label on the reverse: a 2:00 AM boat run past Fort Point."),
      ]),
    },
  ),
  item_1915_scintillator_color_gobos: item(
    "item_1915_scintillator_color_gobos",
    { shape: "sheet", sizeCm: [16, 16], thicknessMm: 3, edgeColor: "#8fb5a2" },
    {
      details: [
        // source: src/contracts/items.ts item_1915_scintillator_color_gobos inspectionDescription
        d("item_1915_scintillator_color_gobos", "colors", [0.1, 0.08, 0.8, 0.62], 1,
          "Four carbon-arc filters: Red, Amber, Emerald and Cobalt."),
        // source: src/contracts/items.ts item_1915_scintillator_color_gobos inspectionDescription
        d("item_1915_scintillator_color_gobos", "reproduction", [0.1, 0.7, 0.8, 0.2], 2,
          "Reproductions, made for the Palace of Fine Arts lagoon rehearsal."),
      ],
    },
  ),
  item_1915_brass_exposition_chimes: item("item_1915_brass_exposition_chimes", { shape: "cutout", sizeCm: [25, 40] }, {
    details: [
      // source: src/contracts/items.ts item_1915_brass_exposition_chimes inspectionDescription
      d("item_1915_brass_exposition_chimes", "stamp", [0.2, 0.06, 0.6, 0.15], 2,
        "Stamped by {{throwbackProtagonist.fullName}}, 1915."),
      // source: src/data/scripts/documents/era-1907-cliff-house-documents.ts doc_1915_maybeck_scintillator_and_rotunda_notes (Part II) and clue_maybeck_1915_color_notes
      d("item_1915_brass_exposition_chimes", "tuning", [0.1, 0.3, 0.8, 0.5], 1.5,
        "Four tubes. The 1915 rotunda notes tune them I: C4, II: E4, III: G4, IV: C5.",
        { requiredClues: ["clue_maybeck_1915_color_notes"] }),
    ],
  }),
  item_artifact_sentinel_ring: item(
    "item_artifact_sentinel_ring",
    { shape: "cutout", sizeCm: [3, 3] },
    {
      details: [
        // source: src/contracts/items.ts item_artifact_sentinel_ring inspectionDescription
        d("item_artifact_sentinel_ring", "band", [0.2, 0.08, 0.6, 0.2], 1,
          "The final ring: gold and brass, 1864, hidden beneath the whispering rotunda."),
      ],
      back: back("item_artifact_sentinel_ring", "The Sentinel Ring tilted to show the inner edge of its band.", [
        // source: src/data/scripts/documents/era-1854-1864-documents.ts doc_1864_silas_triad_memorandum (item 3, The Sentinel Ring) and clue_1864_ordnance_map_fragment
        d("item_artifact_sentinel_ring", "gear_train", [0.2, 0.23, 0.5, 0.62], 2,
          "The 1864 memorandum says this ring governs the inner 2:1 differential gear train of the vault lock.",
          { requiredClues: ["clue_1864_ordnance_map_fragment"] }),
      ]),
    },
  ),
  item_powerhouse_synchroscope_fuse: item("item_powerhouse_synchroscope_fuse", { shape: "cutout", sizeCm: [12, 30] }, {
    details: [
      // source: src/contracts/items.ts item_powerhouse_synchroscope_fuse displayName and inspectionDescription
      d("item_powerhouse_synchroscope_fuse", "ferrule", [0.2, 0.05, 0.6, 0.2], 1.5,
        "Heavy copper ferrules on a 400A cartridge fuse."),
      // source: src/contracts/items.ts item_powerhouse_synchroscope_fuse inspectionDescription
      d("item_powerhouse_synchroscope_fuse", "handle", [0.3, 0.55, 0.4, 0.4], 1,
        "The governor handle. With the fuse, it can energize Alcatraz's auxiliary three-phase bus."),
    ],
  }),
  item_broadway_citadel_hatch_key: item("item_broadway_citadel_hatch_key", { shape: "cutout", sizeCm: [8, 25] }, {
    details: [
      // source: src/contracts/items.ts item_broadway_citadel_hatch_key inspectionDescription
      d("item_broadway_citadel_hatch_key", "bit", [0.3, 0.65, 0.4, 0.3], 1.5,
        "A wrought-iron bit, cut for the central Broadway floor grating."),
    ],
  }),
  item_1854_octagonal_gold_slugs: item("item_1854_octagonal_gold_slugs", { shape: "cutout", sizeCm: [30, 20] }, {
    details: [
      // source: src/contracts/items.ts item_1854_octagonal_gold_slugs inspectionDescription
      d("item_1854_octagonal_gold_slugs", "stamp", [0.2, 0.2, 0.6, 0.3], 2,
        "Every slug is stamped U.S. ASSAY OFFICE OF GOLD SAN FRANCISCO 1854."),
      // source: src/contracts/items.ts item_1854_octagonal_gold_slugs inspectionDescription
      d("item_1854_octagonal_gold_slugs", "count", [0.1, 0.55, 0.8, 0.35], 1,
        "Eight octagonal ingots. One of them hides a counterfeit core."),
      // source: src/data/scripts/documents/era-1854-1864-documents.ts doc_1859_citadel_assay_displacement_plate (Step I table) and clue_1854_assay_specific_gravity_table
      d("item_1854_octagonal_gold_slugs", "displacement", [0.1, 0.05, 0.8, 0.13], 1.5,
        "All weigh 83.5 grams. Water tells them apart: 4.8 mL for gold, 7.5 mL for the forgery.",
        { requiredClues: ["clue_1854_assay_specific_gravity_table"] }),
    ],
  }),
} satisfies Record<ItemId, ExamineSpec>;
