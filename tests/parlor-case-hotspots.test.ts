import { describe, expect, it } from "vitest";
import { zone1aParlorHotspots } from "../src/scenes/loc1_victorian/zone_1a_parlor.js";
import { buildPlaytestProgress, PLAYTEST_CASES } from "../src/state/playtest-cases.js";
import { createGameStore, createMemorySaveStorage, isHotspotEligible } from "../src/state/index.js";

const byId = (suffix: string) => zone1aParlorHotspots.find(h => h.hotspotId === "hotspot_1a_" + suffix)!;
const plate = byId("clue_smashed_case_plaque");
const jewel = byId("item_silver_trident_cufflink");
describe("the smashed case", () => {
  it.each([true, false])("requires both physical objects, plaque first %s", plaqueFirst => {
    const store = createGameStore({ services: { storage: createMemorySaveStorage() } });
    store.setState({ phase: "playing", progress: buildPlaytestProgress(PLAYTEST_CASES[0]!, "amateur") });
    for (const [i, h] of (plaqueFirst ? [plate, jewel] : [jewel, plate]).entries()) {
      expect(isHotspotEligible(store.getState().progress, h)).toBe(true);
      expect(h.facing?.halfAngleDeg).toBe(60);
      expect(store.getState().interactHotspot(h)).toBe(h.target.kind);
      expect(store.getState().examineSubject?.kind).toBe("evidence");
      expect(store.getState().progress.completedNodeIds.includes("act1_inspect_smashed_display_case")).toBe(i === 1);
      store.getState().closeExamine();
    }
    expect(isHotspotEligible(store.getState().progress, byId("smashed_civil_war_case_cleared"))).toBe(true);
  });
});
