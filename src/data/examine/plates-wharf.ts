import { ACT2_OTIS_TURNAROUND_TREE, ACT2_PENNY_ARCADE_ORACLE_TREE, ACT2_SUBSTATION_VAULT_TREE } from "../scripts/act2/arcade_and_otis.js";
import { ACT2_INSPECTION_BARKS } from "../scripts/act2/barks.js";
import { ERA_2026_INVESTIGATION_DOCUMENTS } from "../scripts/documents/era-2026-investigation-documents.js";
import type { SpokenLine } from "../../contracts/dialogue.js";
import { CANONICAL_CLUES, type ClueId } from "../../contracts/clues.js";
import { CANONICAL_ITEMS, type ItemId } from "../../contracts/items.js";

/**
 * Fisherman's Wharf painted close-ups (level 3, zones 3a-3e): the six canonical clues, the nine
 * world pickups and three in-situ exhibits. Each id has a painted plate at
 * `/assets/art/clues/<id>.webp`. Spread into `EVIDENCE_PLATES` (`evidence.ts`), so a found Wharf
 * clue reopens its plate (`isRereadableClue`). Same conventions as the Hawthorne and Presidio
 * plates: a recorded take is reused only when the whole line describes that one find; otherwise
 * the caption is the silent canonical description. Names only through `{{...}}` tokens.
 */

interface WharfPlate {
  readonly title: string;
  readonly caption: string;
  readonly line?: SpokenLine;
}

const recordedLines = new Map(
  [ACT2_PENNY_ARCADE_ORACLE_TREE, ACT2_OTIS_TURNAROUND_TREE, ACT2_SUBSTATION_VAULT_TREE]
    .flatMap(tree => Object.values(tree.nodes).flatMap(node => [
      ...node.lines,
      ...(node.choices ?? []).flatMap(choice => choice.playerLine ? [choice.playerLine] : []),
    ]))
    .concat(ERA_2026_INVESTIGATION_DOCUMENTS.map(doc => doc.spokenExcerpt))
    .concat(ACT2_INSPECTION_BARKS.map(bark => bark.line))
    .map(line => [line.lineId, line] as const),
);

function recording(id: string): SpokenLine {
  const line = recordedLines.get(id);
  if (!line) throw new Error(`Missing Wharf evidence recording ${id}`);
  return line;
}

function clue(id: ClueId, line?: SpokenLine): WharfPlate {
  const entry = CANONICAL_CLUES[id];
  return { title: entry.title, caption: line?.text ?? entry.notebookSummary, ...(line ? { line } : {}) };
}

function item(id: ItemId, line?: SpokenLine): WharfPlate {
  const entry = CANONICAL_ITEMS[id];
  return { title: entry.displayName, caption: line?.text ?? entry.inspectionDescription, ...(line ? { line } : {}) };
}

function exhibit(title: string, lineId: string): WharfPlate {
  const line = recording(lineId);
  return { title, caption: line.text, line };
}

export const WHARF_EVIDENCE_PLATES = {
  // Canonical clues (reread from the spot where they were found).
  clue_automaton_cloned_voice_warning: clue("clue_automaton_cloned_voice_warning", recording("act2_oracle_009")),
  clue_substation_lora_wiretap: clue("clue_substation_lora_wiretap", recording("act2_vault_005")),
  clue_oracle_edge_ai_board_serial: clue("clue_oracle_edge_ai_board_serial", recording("doc_2026_oracle_pcb_001")),
  clue_ais_marina_sdr_spoofer_log: clue("clue_ais_marina_sdr_spoofer_log", recording("doc_2026_dante_ais_log_001")),
  clue_ship_watch_bells_cipher: clue("clue_ship_watch_bells_cipher", recording("doc_1851_watch_bells_001")),
  clue_bay_shoal_radar_vectors: clue("clue_bay_shoal_radar_vectors", recording("doc_2026_alcatraz_radar_chart_001")),
  // World pickups (the plate opens as the thing is taken).
  item_coco_fog_crisp_bar: item("item_coco_fog_crisp_bar"),
  item_silver_wharf_quarters: item("item_silver_wharf_quarters"),
  item_otis_cabinet_hex_key: item("item_otis_cabinet_hex_key"),
  item_otis_substation_wrench: item("item_otis_substation_wrench"),
  item_brass_bell_charm: item("item_brass_bell_charm", recording("act2_otis_015")),
  item_rogue_lora_transceiver: item("item_rogue_lora_transceiver", recording("bark_act2_vault_003")),
  item_pier43_fog_bell_mallet: item("item_pier43_fog_bell_mallet", recording("act2_vault_006")),
  item_artifact_sea_cliff_ring: item("item_artifact_sea_cliff_ring"),
  item_cloned_voicemail_microcassette: item("item_cloned_voicemail_microcassette"),
  // In-situ exhibits.
  wharf_bell_contest_plaque: exhibit("Bell-ringing contest plaque", "bark_act2_turnaround_004"),
  wharf_fog_bell_delivery_post: exhibit("Pier 43 delivery fog-bell", "bark_act2_wharf_007"),
  wharf_substation_wire_schedule: exhibit("Substation switching schedule", "doc_2026_otis_journal_001"),
} satisfies Record<string, WharfPlate>;
