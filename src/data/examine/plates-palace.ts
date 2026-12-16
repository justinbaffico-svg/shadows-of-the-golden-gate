import type { SpokenLine } from "../../contracts/dialogue.js";
import { CANONICAL_CLUES, type ClueId } from "../../contracts/clues.js";
import { CANONICAL_ITEMS, type ItemId } from "../../contracts/items.js";
import { ACT4_INSPECTION_BARKS } from "../scripts/act4/barks.js";
import { ACT4_MIRA_LAGOON_KEYNOTE_TREE } from "../scripts/act4/palace_mira_keynote.js";
import { ACT4_VIP_PAVILION_TERMINAL_SNOOP_TREE, ACT4_WHISPERING_ROTUNDA_AND_DRONE_ESCAPE_TREE } from "../scripts/act4/rotunda_snoop_and_ambush.js";

/**
 * Palace of Fine Arts close-ups (`public/assets/art/clues/<id>.webp`): the three Palace clues, the
 * two world pickups and thirteen exhibits. Spread into `EVIDENCE_PLATES` (evidence.ts). A clue with
 * a plate stays where it was found and reopens it (`isRereadableClue`). Captions reuse a recorded
 * line only when the whole line describes this one find; character names are `{{...}}` tokens.
 */

interface PalacePlate {
  readonly title: string;
  readonly caption: string;
  readonly line?: SpokenLine;
}

const recordedLines = new Map(
  [ACT4_MIRA_LAGOON_KEYNOTE_TREE, ACT4_VIP_PAVILION_TERMINAL_SNOOP_TREE, ACT4_WHISPERING_ROTUNDA_AND_DRONE_ESCAPE_TREE]
    .flatMap(tree => Object.values(tree.nodes).flatMap(node => node.lines))
    .concat(ACT4_INSPECTION_BARKS.map(bark => bark.line))
    .map(line => [line.lineId, line] as const),
);

function recording(id: string): SpokenLine {
  const line = recordedLines.get(id);
  if (!line) throw new Error(`Missing Palace evidence recording ${id}`);
  return line;
}

const clue = (id: ClueId, line: SpokenLine): PalacePlate => ({ title: CANONICAL_CLUES[id].title, caption: line.text, line });
const item = (id: ItemId): PalacePlate => ({ title: CANONICAL_ITEMS[id].displayName, caption: CANONICAL_ITEMS[id].inspectionDescription });
const exhibit = (title: string, lineId: string): PalacePlate => ({ title, caption: recording(lineId).text, line: recording(lineId) });

export const PALACE_EVIDENCE_PLATES = {
  // ---------------------------------------------------------------- clues
  clue_maybeck_1915_color_notes: clue("clue_maybeck_1915_color_notes", recording("bark_act4_palace_004")),
  clue_pythia_tessa_conspiracy_emails: clue("clue_pythia_tessa_conspiracy_emails", recording("act4_terminal_008")),
  clue_weeping_maiden_plinth_inscriptions: clue("clue_weeping_maiden_plinth_inscriptions", recording("act4_rotunda_002")),
  // ---------------------------------------------------------------- world pickups
  item_1915_scintillator_color_gobos: item("item_1915_scintillator_color_gobos"),
  item_artifact_sentinel_ring: item("item_artifact_sentinel_ring"),
  // ---------------------------------------------------------------- 6a lagoon pavilion
  palace_hologram_1906: exhibit("1906 Market Street hologram", "bark_act4_palace_001"),
  palace_matcha_bar: exhibit("Ceremonial matcha bar", "bark_act4_palace_002"),
  palace_scintillator_console: exhibit("Scintillator searchlight console", "bark_act4_palace_003"),
  palace_sdr_tripod: exhibit("Antenna behind the catering tent", "bark_act4_palace_006"),
  palace_drone_unit_two: exhibit("Perimeter drone dock", "bark_act4_palace_008"),
  palace_wayfarer_pickup: exhibit("Autonomous taxis at the curb", "bark_act4_palace_007"),
  // ---------------------------------------------------------------- 6b whispering rotunda
  palace_rotunda_acoustic_dome: exhibit("The coffered dome", "bark_act4_palace_009"),
  palace_rotunda_urn_seam: exhibit("Seam under the monumental urn", "bark_act4_palace_012"),
  // ---------------------------------------------------------------- 6c sub-plinth chamber
  palace_transformer_plate: exhibit("1915 transformer inspection plate", "bark_act4_palace_014"),
  palace_reed_lock: exhibit("Sympathetic reed lock", "bark_act4_palace_015"),
  palace_vault_dedication: exhibit("Vault dedication", "bark_act4_palace_016"),
  palace_drone_aftermath: exhibit("Snapped drone rotor", "bark_act4_palace_017"),
  palace_empty_sentinel_cradle: {
    title: "Empty velvet cradle",
    caption: "The velvet still holds the ring’s round imprint, pressed flat and torn at one edge where it was wrenched out.",
  },
} satisfies Record<string, PalacePlate>;
