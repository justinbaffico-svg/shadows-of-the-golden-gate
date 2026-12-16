import { LANDS_END_EVIDENCE_PLATES } from "./plates-lands-end.js";
import { ERA_2026_INVESTIGATION_DOCUMENTS } from "../scripts/documents/era-2026-investigation-documents.js";
import { ACT1_PRESIDIO_TESSA_TREE, ACT1_PRESIDIO_BATTERY_OVERLOOK_TREE } from "../scripts/act1/presidio_tessa_dialogues.js";
import { ACT4_PRESIDIO_BUNKER_DISCOVERY_TREE, ACT4_PRESIDIO_BUNKER_SNOOP_TREE } from "../scripts/act4/presidio_wharf_forensics.js";
import { ACT1_INSPECTION_BARKS } from "../scripts/act1/inspection_barks.js";
import type { SpokenLine } from "../../contracts/dialogue.js";
import { CANONICAL_CLUES, type ClueId } from "../../contracts/clues.js";
import { CANONICAL_ITEMS, type ItemId } from "../../contracts/items.js";
import { ACT1_OPENING_ARRIVAL_TREE, ACT1_PARLOR_DISPLAY_CASE_TREE } from "../scripts/act1/opening_cinematic.js";
import { ACT1_TURRET_LIBRARY_TREE, ACT1_CELLAR_WORKSHOP_TREE, ACT1_HIDDEN_STAIRCASE_SNOOP_TREE } from "../scripts/act1/julian_victorian_dialogues.js";
import { WHARF_EVIDENCE_PLATES } from "./plates-wharf.js";
import { PALACE_EVIDENCE_PLATES } from "./plates-palace.js";
import { FORT_POINT_PLATES } from "./plates-fort-point.js";
import { ALCATRAZ_EVIDENCE_PLATES } from "./plates-alcatraz.js";
import { CLIFF_1907_EVIDENCE_PLATES } from "./plates-cliff-house-1907.js";

interface EvidencePlate {
  readonly title: string;
  readonly caption: string;
  readonly line?: SpokenLine;
}

const recordedLines = new Map(
  [ACT1_OPENING_ARRIVAL_TREE, ACT1_PARLOR_DISPLAY_CASE_TREE, ACT1_TURRET_LIBRARY_TREE,
    ACT1_CELLAR_WORKSHOP_TREE, ACT1_HIDDEN_STAIRCASE_SNOOP_TREE, ACT1_PRESIDIO_TESSA_TREE, ACT1_PRESIDIO_BATTERY_OVERLOOK_TREE, ACT4_PRESIDIO_BUNKER_SNOOP_TREE,
    ACT4_PRESIDIO_BUNKER_DISCOVERY_TREE]
    .flatMap(tree => Object.values(tree.nodes).flatMap(node => node.lines))
    .concat(ERA_2026_INVESTIGATION_DOCUMENTS.map(doc => doc.spokenExcerpt))
    .concat(ACT1_INSPECTION_BARKS.map(bark => bark.line))
    .map(line => [line.lineId, line] as const),
);

function recording(id: string): SpokenLine {
  const line = recordedLines.get(id);
  if (!line) throw new Error(`Missing evidence recording ${id}`);
  return line;
}

function clue(id: ClueId, line?: SpokenLine): EvidencePlate {
  const entry = CANONICAL_CLUES[id];
  return { title: entry.title, caption: line?.text ?? entry.notebookSummary, ...(line ? { line } : {}) };
}

function item(id: ItemId, line?: SpokenLine): EvidencePlate {
  const entry = CANONICAL_ITEMS[id];
  return { title: entry.displayName, caption: line?.text ?? entry.inspectionDescription, ...(line ? { line } : {}) };
}

// Reuse the recorded take only when the entire line describes this find. Mixed-room takes
// stay in the script archive. Silent captions follow the same convention as examine details.
export const EVIDENCE_PLATES = {
  ...LANDS_END_EVIDENCE_PLATES,
  clue_wigwag_codeword_bastion: clue("clue_wigwag_codeword_bastion", recording("act1_tessa_027")),
  clue_scorched_1907_archive_scans: clue("clue_scorched_1907_archive_scans", recording("act1_tessa_029")),
  clue_battery_azimuth_plaque: clue("clue_battery_azimuth_plaque", recording("act1_battery_005")),
  clue_presidio_bunker_embezzlement_audit: clue("clue_presidio_bunker_embezzlement_audit", recording("act4_bunker_013")),
  presidio_shipping_manifest: { title: "1854 harbor shipping manifest", caption: recording("bark_act1_archive_005").text, line: recording("bark_act1_archive_005") },
  presidio_escrow_letter: { title: "Private collector escrow draft", caption: recording("doc_2026_tessa_collector_001").text, line: recording("doc_2026_tessa_collector_001") },
  presidio_gate_override_log: { title: "Fort Point gate-override log", caption: "The curatorial keycard triggered a Fort Point gate override. The log lies beside the open chime crate." },
  clue_eleanor_flight_letter: clue("clue_eleanor_flight_letter", recording("act1_opening_002")),
  clue_smashed_case_plaque: clue("clue_smashed_case_plaque", recording("act1_parlor_case_004")),
  clue_trident_cufflink_crest: clue("clue_trident_cufflink_crest", recording("act1_parlor_case_005")),
  clue_hawthorne_family_portraits: { title: "The colonel’s portrait", caption: "The brass valve behind the colonel’s shoulder points down and right. One hundred thirty-five degrees." },
  clue_wayfarer_steiner_sighting: clue("clue_wayfarer_steiner_sighting", recording("act1_turret_009")),
  clue_knob_and_tube_wattage_tags: clue("clue_knob_and_tube_wattage_tags"),
  clue_julian_salvage_pawn_receipt: clue("clue_julian_salvage_pawn_receipt", recording("act1_staircase_009")),
  clue_pythia_ai_archive_contract: clue("clue_pythia_ai_archive_contract", recording("act1_staircase_008")),
  clue_1864_ordnance_map_fragment: { ...clue("clue_1864_ordnance_map_fragment"),
    caption: "The torn western half of the 1864 Harbor Defense Map reads “Triangle of Fire: Bastion, Sea-Cliff, and Sentinel Rings to unseal the Alcatraz Citadel!”" },
  item_glass_fuses_set: item("item_glass_fuses_set", recording("act1_cellar_006")),
  item_iron_sash_weights: { ...item("item_iron_sash_weights"),
    caption: "Five cast-iron sash weights stand in the locker. Their stamps read 2, 3, 5, 8 and 12 lb." },
  item_sf_clipper_transit_pass: item("item_sf_clipper_transit_pass"),
  item_rolltop_desk_key: { ...item("item_rolltop_desk_key"),
    caption: "A string tag marked “STUDY” hangs from the ornate brass key to {{hostClient.fullName}}’s rolltop desk." },
  item_infrared_prism_mirror: item("item_infrared_prism_mirror"),
  detective_trunk: { title: "Detective trunk", caption: recording("bark_act1_bedroom_003").text, line: recording("bark_act1_bedroom_003") },
  portrait_first: { title: "First daughter’s portrait", caption: "Behind her shoulder, the brass valve points up and right. Forty-five degrees." },
  portrait_third: { title: "Second daughter’s portrait", caption: "The stopcock beside the sitter points left. Two hundred seventy degrees." },
  rolltop_lock: { title: "Rolltop pigeonholes", caption: "The study key turns. The tambour slides up, exposing the pigeonholes." },
  heritage_monograph: {
    title: "Bookmarked monograph",
    caption: "A ribbon marks the harbor defenses chapter in {{suspects.suspect_presidio.fullName}}’s monograph.",
  },
  ...WHARF_EVIDENCE_PLATES,
  ...PALACE_EVIDENCE_PLATES,
  ...FORT_POINT_PLATES,
  ...ALCATRAZ_EVIDENCE_PLATES,
  ...CLIFF_1907_EVIDENCE_PLATES,
} satisfies Record<string, EvidencePlate>;

export type EvidenceId = keyof typeof EVIDENCE_PLATES;

export function evidenceFor(id: string): EvidenceId | undefined {
  if (id === "item_silver_trident_cufflink") return "clue_trident_cufflink_crest";
  if (id === "item_ordnance_map_half_a") return "clue_1864_ordnance_map_fragment";
  return Object.hasOwn(EVIDENCE_PLATES, id) ? id as EvidenceId : undefined;
}

export function evidenceImage(id: EvidenceId): string {
  return `/assets/art/clues/${id}.webp`;
}

export function evidencePlate(id: EvidenceId): EvidencePlate {
  return EVIDENCE_PLATES[id];
}
