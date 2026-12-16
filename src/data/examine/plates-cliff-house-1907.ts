import {
  ACT3_1907_CAMERA_OBSCURA_TREE, ACT3_1907_EDISON_DYNAMO_TREE, ACT3_1907_ORACLE_HIDE_AND_EXIT_TREE, ACT3_1907_PARLOR_ARRIVAL_TREE,
} from "../scripts/act3/cliff_house_1907_throwback.js";
import { ACT3_1907_INSPECTION_BARKS } from "../scripts/act3/barks.js";
import { ERA_1907_CLIFF_HOUSE_DOCUMENTS } from "../scripts/documents/era-1907-cliff-house-documents.js";
import type { SpokenLine } from "../../contracts/dialogue.js";
import { CANONICAL_CLUES, type ClueId } from "../../contracts/clues.js";
import { CANONICAL_ITEMS, type ItemId } from "../../contracts/items.js";

/**
 * Cliff House 1907 painted close-ups (level 5b, zones 5b1-5b3): the two canonical clues, the three
 * pickups Ada carries out of 1907 and eight in-situ exhibits. Each id has a painted plate at
 * `/assets/art/clues/<id>.webp`. Spread into `EVIDENCE_PLATES` (`evidence.ts`), so a found 1907 clue
 * reopens its plate (`isRereadableClue`) and the cam code can be reread from the notebook after the
 * flashback. Same conventions as the Hawthorne, Presidio and Wharf plates: a recorded take is reused
 * when the line describes that find (survey `cliff-house-1907-survey/SURVEY.md` section 5.1);
 * otherwise the caption is the silent canonical description. Names only through `{{...}}` tokens.
 *
 * The 1907 dialogue trees, document excerpts and inspection barks are registered here, not in
 * `evidence.ts`: `evidence.ts` imports this file, so reading its map from here would be an import cycle.
 */

interface Cliff1907Plate {
  readonly title: string;
  readonly caption: string;
  readonly line?: SpokenLine;
}

const recordedLines = new Map(
  [ACT3_1907_PARLOR_ARRIVAL_TREE, ACT3_1907_EDISON_DYNAMO_TREE, ACT3_1907_CAMERA_OBSCURA_TREE, ACT3_1907_ORACLE_HIDE_AND_EXIT_TREE]
    .flatMap(tree => Object.values(tree.nodes).flatMap(node => [
      ...node.lines,
      ...(node.choices ?? []).flatMap(choice => choice.playerLine ? [choice.playerLine] : []),
    ]))
    .concat(ERA_1907_CLIFF_HOUSE_DOCUMENTS.map(doc => doc.spokenExcerpt))
    .concat(ACT3_1907_INSPECTION_BARKS.map(bark => bark.line))
    .map(line => [line.lineId, line] as const),
);

function recording(id: string): SpokenLine {
  const line = recordedLines.get(id);
  if (!line) throw new Error(`Missing Cliff House 1907 evidence recording ${id}`);
  return line;
}

function clue(id: ClueId, line?: SpokenLine): Cliff1907Plate {
  const entry = CANONICAL_CLUES[id];
  return { title: entry.title, caption: line?.text ?? entry.notebookSummary, ...(line ? { line } : {}) };
}

function item(id: ItemId, line?: SpokenLine): Cliff1907Plate {
  const entry = CANONICAL_ITEMS[id];
  return { title: entry.displayName, caption: line?.text ?? entry.inspectionDescription, ...(line ? { line } : {}) };
}

function exhibit(title: string, lineId: string): Cliff1907Plate {
  const line = recording(lineId);
  return { title, caption: line.text, line };
}

export const CLIFF_1907_EVIDENCE_PLATES = {
  // Canonical clues (the cutter's flashes on the table; the cam code, reread from the notebook in 2026).
  clue_1907_cutter_semaphore_coords: clue("clue_1907_cutter_semaphore_coords", recording("doc_1907_obscura_log_001")),
  clue_1907_oracle_cam_tooth_ratios: clue("clue_1907_oracle_cam_tooth_ratios", recording("act3_1907_arcade_002")),
  // World pickups (the plate opens as the thing is taken).
  item_1907_commutator_brush_set: item("item_1907_commutator_brush_set", recording("act3_1907_parlor_008")),
  item_1907_meniscus_lens: item("item_1907_meniscus_lens", recording("act3_1907_dynamo_003")),
  item_1907_sea_cliff_ring: item("item_1907_sea_cliff_ring", recording("act3_1907_obscura_006")),
  // In-situ exhibits.
  cliff1907_barbary_note: exhibit("Barbary Ring warning", "doc_1907_barbary_note_001"),
  cliff1907_dynamo_chart: exhibit("115-volt paralleling chart", "doc_1907_dynamo_chart_001"),
  cliff1907_dray_tag: exhibit("Lot 4 shipping tag", "bark_act3_1907_cliff_005"),
  cliff1907_chalk_slate: exhibit("Apprentice's chalk slate", "bark_act3_1907_cliff_010"),
  cliff1907_blueprints: exhibit("Feeder schematics on the trestle", "bark_act3_1907_cliff_003"),
  cliff1907_sketchbook: exhibit("Engineering ledger", "bark_act3_1907_cliff_018"),
  cliff1907_oracle_apron: exhibit("The Oracle's maintenance apron", "doc_1907_oracle_patent_001"),
  cliff1907_dynamo_gauges: exhibit("Weston voltmeters", "bark_act3_1907_cliff_008"),
} satisfies Record<string, Cliff1907Plate>;
