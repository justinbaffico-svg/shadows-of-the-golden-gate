import { describe, expect, it } from "vitest";
import { PUZZLE_IDS } from "../../contracts/puzzles.js";
import { ZONE_SCENES } from "../../scenes/index.js";
import { PUZZLE_PRESENTATION } from "./presentation-data.js";

/** Check A1 (docs/12 section 2.9). */
describe("tier A presentation data", () => {
  const puzzleHotspots = Object.entries(ZONE_SCENES).flatMap(([zoneId, scene]) =>
    (scene?.hotspots ?? [])
      .filter((hotspot) => hotspot.target.kind === "puzzle")
      .map((hotspot) => ({ zoneId, hotspot })),
  );

  it("has a spec for every PuzzleId and nothing else", () => {
    expect(Object.keys(PUZZLE_PRESENTATION).sort()).toEqual([...PUZZLE_IDS].sort());
  });

  it("anchors only hotspots that exist and open that puzzle, each exactly once", () => {
    const seen = new Set<string>();
    for (const [puzzleId, spec] of Object.entries(PUZZLE_PRESENTATION)) {
      expect(spec.anchors.length, puzzleId).toBeGreaterThan(0);
      for (const anchor of spec.anchors) {
        const found = puzzleHotspots.find(({ hotspot }) => hotspot.hotspotId === anchor.hotspotId);
        expect(found, `${puzzleId}: ${anchor.hotspotId}`).toBeDefined();
        const target = found!.hotspot.target;
        expect(target.kind === "puzzle" ? target.puzzleId : undefined, anchor.hotspotId).toBe(puzzleId);
        expect(seen.has(anchor.hotspotId), `${anchor.hotspotId} anchored twice`).toBe(false);
        seen.add(anchor.hotspotId);
      }
    }
  });

  it("covers every puzzle hotspot in ZONE_SCENES with an anchor", () => {
    const anchored = new Set<string>(Object.values(PUZZLE_PRESENTATION).flatMap((spec) => spec.anchors.map((a) => a.hotspotId)));
    const missing = puzzleHotspots.filter(({ hotspot }) => !anchored.has(hotspot.hotspotId));
    expect(missing.map(({ zoneId, hotspot }) => `${zoneId}:${hotspot.hotspotId}`)).toEqual([]);
    // docs/12 counts 35 puzzle hotspots; the shipped scenes have 34 (see docs/qa/phase5-tier-a/NOTES.md).
    expect(anchored.size).toBe(puzzleHotspots.length);
  });

  it("ships tuned anchors: a frame from the docs/12 list, tokens-only plate text, face normals that are unit vectors", () => {
    const frames = new Set(["brass_panel", "marble_switchboard", "iron_plate", "paper_table", "crt_glass", "plain"]);
    for (const [puzzleId, spec] of Object.entries(PUZZLE_PRESENTATION) as [string, { frame: string; panel: string; plateText?: string; anchors: readonly { hotspotId: string; faceNormal?: readonly number[]; faceSize?: readonly number[] }[] }][]) {
      expect(frames.has(spec.frame), `${puzzleId} frame`).toBe(true);
      expect(spec.panel, `${puzzleId} panel`).toBe("wide");
      if (spec.plateText !== undefined) {
        expect(spec.plateText, `${puzzleId} plate`).not.toMatch(/\u2014|\u2013/);
        // Names come from {{...}} tokens only: strip the tokens and nothing from the cast may remain.
        const stripped = spec.plateText.replace(/\{\{[^{}]+\}\}/g, "");
        expect(stripped, `${puzzleId} plate`).not.toMatch(/Hawthorne|Eleanor|Otis|Kowalski|Mira|Bellamy|Dante|Castellano|Wayfarer|Pythia/);
      }
      for (const anchor of spec.anchors) {
        if (anchor.faceNormal) expect(Math.hypot(...anchor.faceNormal), anchor.hotspotId).toBeCloseTo(1, 2);
        if (anchor.faceSize) for (const side of anchor.faceSize) expect(side, anchor.hotspotId).toBeGreaterThan(0.1);
      }
    }
  });
});
