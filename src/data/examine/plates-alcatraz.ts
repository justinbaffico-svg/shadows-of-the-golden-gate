import { ACT5_INSPECTION_BARKS } from "../scripts/act5/barks.js";
import { ERA_1854_1864_DOCUMENTS } from "../scripts/documents/era-1854-1864-documents.js";
import type { SpokenLine } from "../../contracts/dialogue.js";
import { CANONICAL_CLUES, type ClueId } from "../../contracts/clues.js";
import { CANONICAL_ITEMS, type ItemId } from "../../contracts/items.js";

/**
 * Alcatraz painted close-ups (level 7, zones 7a-7c): the two canonical clues, the three Act V
 * pickups and five in-situ exhibits. Each id has a painted plate at `/assets/art/clues/<id>.webp`.
 * Spread into `EVIDENCE_PLATES` (`evidence.ts`), so a found Alcatraz clue reopens its plate
 * (`isRereadableClue`). Same conventions as the Hawthorne, Presidio and Wharf plates: a recorded
 * take is reused only when the whole line describes that one find; otherwise the caption is the
 * silent canonical description. Names only through `{{...}}` tokens.
 */

interface AlcatrazPlate {
  readonly title: string;
  readonly caption: string;
  readonly line?: SpokenLine;
}

const recordedLines = new Map(
  ACT5_INSPECTION_BARKS.map((bark) => bark.line)
    .concat(ERA_1854_1864_DOCUMENTS.map((doc) => doc.spokenExcerpt))
    .map((line) => [line.lineId, line] as const),
);

function recording(id: string): SpokenLine {
  const line = recordedLines.get(id);
  if (!line) throw new Error(`Missing Alcatraz evidence recording ${id}`);
  return line;
}

function clue(id: ClueId, line?: SpokenLine): AlcatrazPlate {
  const entry = CANONICAL_CLUES[id];
  return { title: entry.title, caption: line?.text ?? entry.notebookSummary, ...(line ? { line } : {}) };
}

function item(id: ItemId, line?: SpokenLine): AlcatrazPlate {
  const entry = CANONICAL_ITEMS[id];
  return { title: entry.displayName, caption: line?.text ?? entry.inspectionDescription, ...(line ? { line } : {}) };
}

function exhibit(title: string, lineId: string): AlcatrazPlate {
  const line = recording(lineId);
  return { title, caption: line.text, line };
}

export const ALCATRAZ_EVIDENCE_PLATES = {
  // Canonical clues (reread from the spot where they were found).
  clue_1854_assay_specific_gravity_table: clue("clue_1854_assay_specific_gravity_table", recording("doc_1859_assay_plate_001")),
  clue_alcatraz_triad_treasury_manifest: clue("clue_alcatraz_triad_treasury_manifest", recording("doc_1864_citadel_manifest_001")),
  // Pickups (the plate opens as the thing is taken; the hatch key is handed over in the Broadway talk).
  item_powerhouse_synchroscope_fuse: { ...item("item_powerhouse_synchroscope_fuse"),
    caption: "A 400-amp copper-ferrule cartridge fuse with its exciter handle, dropped on the dock timbers." },
  item_broadway_citadel_hatch_key: item("item_broadway_citadel_hatch_key"),
  // act5_bark_citadel_gold_slug_casket: the eight slugs, one with fresh tool scratches.
  item_1854_octagonal_gold_slugs: item("item_1854_octagonal_gold_slugs", recording("bark_act5_alcatraz_013")),
  // In-situ exhibits (each was a bark on the same object).
  alcatraz_synchroscope: exhibit("Rotary synchroscope", "bark_act5_alcatraz_004"),
  alcatraz_feeder_conduit_plaque: exhibit("Citadel feeder conduit", "bark_act5_alcatraz_005"),
  alcatraz_culprit_ribs: exhibit("Two black RIBs in the slip", "bark_act5_alcatraz_002"),
  alcatraz_times_square_sign: exhibit("Times Square stencil", "bark_act5_alcatraz_008"),
  alcatraz_triad_door: exhibit("Columbiad treasury door", "bark_act5_alcatraz_014"),
} satisfies Record<string, AlcatrazPlate>;
