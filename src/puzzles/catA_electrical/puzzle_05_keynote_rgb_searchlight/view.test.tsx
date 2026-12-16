import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CANONICAL_PUZZLES, type InputModality, type SleuthMode } from "../../../contracts/puzzles.js";
import type { PuzzleComponentProps } from "../../types.js";
import KeynoteSearchlight from "./index.js";

const PUZZLE_ID = "puzzle_05_keynote_rgb_searchlight";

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
  return renderToStaticMarkup(<KeynoteSearchlight {...props} />);
}

const count = (html: string, needle: string) => html.split(needle).length - 1;

describe("Puzzle 05 — view", () => {
  it("renders four focusable gobo dials as real buttons with dial semantics", () => {
    const html = markup("amateur", "ps5_dualsense");
    expect(count(html, 'data-ctl="gobo:')).toBe(4);
    expect(count(html, 'aria-roledescription="dial"')).toBe(4);
    expect(count(html, "<button")).toBe(4);
    expect(html).toContain('data-modality="ps5_dualsense"');
    expect(html).toContain("data-autofocus");
    // 4 projectors x 6 columns of beam cones, lit or not.
    expect(count(html, "<polygon")).toBe(24);
  });

  it("shows swatches, pigment names on the columns for Amateur only; the 1915 notes always", () => {
    const amateur = markup("amateur");
    const master = markup("master");
    expect(count(amateur, "p05-col__info")).toBe(6);
    expect(count(master, "p05-col__info")).toBe(0);
    expect(count(master, "p05-swatch")).toBe(0);
    for (const html of [amateur, master]) {
      expect(html).toContain("Terra Cotta Dawn");
      expect(html).toContain("Gilded Ivory");
      expect(html).toContain("friezes I &amp; VI");
    }
  });
});
