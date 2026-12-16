import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CANONICAL_PUZZLES, type InputModality, type SleuthMode } from "../../../contracts/puzzles.js";
import type { PuzzleComponentProps } from "../../types.js";
import StainedGlassTransom from "./index.js";

const PUZZLE_ID = "puzzle_15_stained_glass_transom";

function markup(sleuthMode: SleuthMode, inputModality: InputModality = "mouse_keyboard"): string {
  const props: PuzzleComponentProps = {
    puzzleId: PUZZLE_ID,
    definition: CANONICAL_PUZZLES[PUZZLE_ID],
    sleuthMode,
    inputModality,
    era: "2026",
    graphicsTier: "laptop",
    inventory: [],
    clues: [],
    isReplay: false,
    resetSignal: 0,
    hintSignal: 0,
    resolveText: (text) => text,
    onSolved: () => undefined,
    onFailed: () => undefined,
    onExit: () => undefined,
    playCue: () => undefined,
    rumble: () => undefined,
  };
  return renderToStaticMarkup(<StainedGlassTransom {...props} />);
}

const count = (html: string, needle: string) => html.split(needle).length - 1;

describe("Puzzle 15 — view", () => {
  it("renders one clipped button per lead channel and one per tray cell", () => {
    const html = markup("master", "mobile_touch");
    expect(count(html, 'data-ctl="slot:')).toBe(20);
    expect(count(html, "clip-path:polygon(")).toBe(20);
    expect(count(html, 'data-ctl="shard:')).toBe(20);
    expect(count(html, "<button")).toBe(40);
    expect(html).toContain("data-autofocus");
    expect(html).toContain('data-modality="mobile_touch"');
  });

  it("pre-seats the two corner anchors on Amateur and leaves the frame empty on Master", () => {
    const amateur = markup("amateur");
    const master = markup("master");
    expect(count(amateur, "p15-seated is-anchor")).toBe(2);
    expect(count(amateur, 'data-ctl="shard:')).toBe(18);
    expect(count(amateur, 'aria-label="Empty tray cell"')).toBe(2);
    expect(amateur).toContain("left corner spandrel: emerald shard, seated, leaded in");
    expect(count(master, "p15-seated")).toBe(0);
    expect(master).toContain("left corner spandrel: empty");
  });
});
