/**
 * Owner playtest, round 2: after the dumbwaiter-bell snoop the hidden staircase had no points of
 * interest left. Found Hawthorne clues now stay where they were found and reopen their painted
 * close-up, and the niche keeps its own inspection spot once the snoop is over.
 */
import { describe, expect, it } from "vitest";
import type { ZoneId } from "../src/contracts/zones.js";
import { ZONE_SCENES } from "../src/scenes/index.js";
import { createGameStore } from "../src/state/game-store.js";
import { hotspotVerb, isHotspotEligible } from "../src/state/hotspots.js";
import { buildPlaytestProgress } from "../src/state/playtest-cases.js";
import { createMemorySaveStorage } from "../src/state/save.js";

function storyStore(stopBefore: string, zoneId: ZoneId) {
  const store = createGameStore({ services: { storage: createMemorySaveStorage(), playtestStorage: createMemorySaveStorage() } });
  const progress = buildPlaytestProgress(
    { id: "qa", title: "qa", description: "qa", stopBefore, zoneId, cameraNode: "", seenCinematics: [] },
    "amateur",
  );
  store.setState({ phase: "playing", progress });
  return store;
}

const staircase = ZONE_SCENES.zone_1e_hidden_staircase!;
const spot = (id: string) => staircase.hotspots.find((hotspot) => hotspot.hotspotId === id)!;

describe("Hawthorne clues can be reread after they are found", () => {
  it("keeps the receipt, the contract and the niche clickable after the snoop", () => {
    const store = storyStore("act1_turn_rolltop_key", "zone_1e_hidden_staircase");
    const { progress } = store.getState();
    expect(progress.flags).toContain("snooped_julian_blueprint_closet");
    expect(progress.flags).not.toContain("snoop_julian_cellar_active");

    const eligible = staircase.hotspots.filter((hotspot) => isHotspotEligible(progress, hotspot)).map((hotspot) => hotspot.hotspotId);
    expect(eligible).toEqual(expect.arrayContaining([
      "hotspot_1e_clue_julian_salvage_pawn_receipt",
      "hotspot_1e_clue_pythia_ai_archive_contract",
      "hotspot_1e_eleanor_study_niche",
    ]));
    // Picked-up things are in the satchel, and the bell must never restart the snoop.
    expect(eligible).not.toContain("hotspot_1e_item_rolltop_desk_key");
    expect(eligible).not.toContain("hotspot_1e_dumbwaiter_call_bell");

    for (const id of ["hotspot_1e_clue_julian_salvage_pawn_receipt", "hotspot_1e_clue_pythia_ai_archive_contract"]) {
      const before = store.getState().progress;
      expect(hotspotVerb(before, spot(id))).toBe("examine");
      expect(store.getState().interactHotspot(spot(id))).toBe("exhibit");
      expect(store.getState().examineSubject).toMatchObject({ kind: "evidence" });
      expect(store.getState().progress).toBe(before);
      store.getState().closeExamine();
    }
  });

  it("shows the snoop papers only once the bell has been rung", () => {
    const store = storyStore("act1_snoop_trigger_julian_dumbwaiter_bell", "zone_1e_hidden_staircase");
    const { progress } = store.getState();
    expect(isHotspotEligible(progress, spot("hotspot_1e_clue_julian_salvage_pawn_receipt"))).toBe(false);
    expect(isHotspotEligible(progress, spot("hotspot_1e_eleanor_study_niche"))).toBe(true);
  });

  it("still unlocks a clue first learned from a document at its physical spot", () => {
    const parlor = ZONE_SCENES.zone_1a_parlor!;
    const store = storyStore("act1_read_case_plaque", "zone_1a_parlor");
    expect(store.getState().openDocument("doc_2026_eleanor_flight_summons_letter")).toBe(true);
    const plaque = parlor.hotspots.find((hotspot) => hotspot.hotspotId === "hotspot_1a_clue_smashed_case_plaque")!;
    expect(store.getState().interactHotspot(plaque)).toBe("clue");
  });
});
