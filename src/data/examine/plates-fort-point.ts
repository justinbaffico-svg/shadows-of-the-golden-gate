import type { SpokenLine } from "../../contracts/dialogue.js";
import { CANONICAL_CLUES, type ClueId } from "../../contracts/clues.js";
import { CANONICAL_ITEMS, type ItemId } from "../../contracts/items.js";
import { ACT2_INSPECTION_BARKS } from "../scripts/act2/barks.js";
import {
  ACT2_COUNTERSCARP_GALLERY_TREE,
  ACT2_FORT_BARBETTE_ROOF_TREE,
  ACT2_FORT_COURTYARD_TREE,
  ACT2_POWDER_MAGAZINE_ESCAPE_TREE,
} from "../scripts/act2/fort_point_and_followups.js";

/**
 * Fort Point close-ups (level_4_fort_point): the two canonical clues, the three items found in
 * the fort and five exhibits, each painted as `/assets/art/clues/<id>.webp`. Spread into
 * `EVIDENCE_PLATES` (evidence.ts), so found Fort clues stay clickable and reopen their plate.
 *
 * A plate replays a recorded take only when the whole line describes that find; the keeper's
 * plaque has no recorded line and keeps a silent caption. Names come from `{{...}}` tokens only.
 */

interface FortPlate {
  readonly title: string;
  readonly caption: string;
  readonly line?: SpokenLine;
}

const recordedLines = new Map(
  [ACT2_FORT_COURTYARD_TREE, ACT2_FORT_BARBETTE_ROOF_TREE, ACT2_COUNTERSCARP_GALLERY_TREE, ACT2_POWDER_MAGAZINE_ESCAPE_TREE]
    .flatMap((tree) => Object.values(tree.nodes).flatMap((node) => [
      ...node.lines,
      ...(node.choices ?? []).flatMap((choice) => (choice.playerLine ? [choice.playerLine] : [])),
    ]))
    .concat(ACT2_INSPECTION_BARKS.map((bark) => bark.line))
    .map((line) => [line.lineId, line] as const),
);

function recording(id: string): SpokenLine {
  const line = recordedLines.get(id);
  if (!line) throw new Error(`Missing Fort Point evidence recording ${id}`);
  return line;
}

function clue(id: ClueId, line: SpokenLine): FortPlate {
  return { title: CANONICAL_CLUES[id].title, caption: line.text, line };
}

function item(id: ItemId, line: SpokenLine): FortPlate {
  return { title: CANONICAL_ITEMS[id].displayName, caption: line.text, line };
}

function exhibit(title: string, line: SpokenLine): FortPlate {
  return { title, caption: line.text, line };
}

export const FORT_POINT_PLATES = {
  clue_foghorn_triangulation_bearing: clue("clue_foghorn_triangulation_bearing", recording("act2_fort_010")),
  clue_bastion_ring_tidal_coordinates: clue("clue_bastion_ring_tidal_coordinates", recording("act2_fort_017")),
  item_wooden_elevation_quoins: item("item_wooden_elevation_quoins", recording("act2_fort_005")),
  item_civil_war_ramrod_hook_kit: item("item_civil_war_ramrod_hook_kit", recording("act2_fort_023")),
  item_artifact_bastion_ring: item("item_artifact_bastion_ring", recording("act2_fort_016")),
  fort_ashlar_masons_marks: exhibit("Mason’s marks on the counterscarp ashlar", recording("act2_fort_003")),
  fort_reliquary_seal: exhibit("War Department seal on the reliquary", recording("act2_fort_014")),
  fort_columbiad_stamp: exhibit("Foundry stamp on the Columbiad trunnion", recording("bark_act2_fort_007")),
  fort_traverse_graduations: exhibit("Degree notches on the traverse circle", recording("bark_act2_fort_008")),
  fort_keeper_plaque: {
    title: "Keeper’s plaque",
    caption: "The bronze plaque reads: “Fort Point Light Station & Casemate, est. 1855, U.S. Corps of Engineers. Guarding the Golden Gate.”",
  },
} satisfies Record<string, FortPlate>;
