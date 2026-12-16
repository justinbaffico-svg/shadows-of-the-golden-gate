import { CANONICAL_CLUES } from "../../contracts/clues.js";
import { CANONICAL_ITEMS } from "../../contracts/items.js";
import { DIARY, SLUICE_WHEEL, STEREOSCOPE, TIDE_TABLE } from "../finds/lands-end.js";
import { ACT3_INSPECTION_BARKS } from "../scripts/act3/barks.js";
import { ACT3_LANDS_END_TERRACE_TREE } from "../scripts/act3/lands_end_and_sea_cave.js";

const terraceRecordings = ACT3_LANDS_END_TERRACE_TREE.nodes;
const cliffHouseLine = ACT3_INSPECTION_BARKS.find(bark => bark.line.lineId === "bark_act3_sutro_003")!.line;
const benchmarkLine = ACT3_INSPECTION_BARKS.find(bark => bark.line.lineId === "bark_act3_sutro_010")!.line;

export const LANDS_END_EVIDENCE_PLATES = {
  [TIDE_TABLE]: {
    title: CANONICAL_CLUES[TIDE_TABLE].title,
    caption: "The four basins start at 9.0, 5.0, 4.0 and 4.5 feet. Drain from the ocean outlet back toward the cave. The photograph shows the eight-story Cliff House before the 1907 fire.",
    line: terraceRecordings.terrace_plaque_examined!.lines[1]!,
  },
  [DIARY]: {
    title: CANONICAL_CLUES[DIARY].title,
    caption: "{{throwbackProtagonist.fullName}} records the 220-volt dynamos and the two foghorn signals. The penciled flyleaf note mentions a 3/8-inch hex key in the arcade toolkit.",
  },
  [SLUICE_WHEEL]: {
    title: CANONICAL_ITEMS[SLUICE_WHEEL].displayName,
    caption: "Five spokes, a square socket and a collar stamped SUTRO GATE NO. 4.",
    line: terraceRecordings.terrace_wheel_recovered!.lines[0]!,
  },
  [STEREOSCOPE]: {
    title: CANONICAL_ITEMS[STEREOSCOPE].displayName,
    caption: "A twin-lens brass viewer with a silvered glass slide of the 1907 Cliff House.",
  },
  lands_end_sutro_datum_benchmark: {
    title: "Sutro tunnel datum",
    caption: benchmarkLine.text,
    line: benchmarkLine,
  },
  lands_end_cliff_house_timeline: {
    title: "Cliff House timeline",
    caption: cliffHouseLine.text,
    line: cliffHouseLine,
  },
  lands_end_sutro_monument_tablet: {
    title: "Sutro Baths monument",
    caption: "The inclined bronze tablet marks the opening of the Sutro Baths on March 14, 1896.",
  },
};
