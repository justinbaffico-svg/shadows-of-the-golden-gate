import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { evidenceFor, evidenceImage } from "../src/data/examine/evidence.js";
import { ZONE_SCENES } from "../src/scenes/index.js";
import { createGameStore } from "../src/state/game-store.js";
import { hotspotVerb, isHotspotEligible } from "../src/state/hotspots.js";
import { buildPlaytestProgress } from "../src/state/playtest-cases.js";
import { createMemorySaveStorage } from "../src/state/save.js";

const zones = ["zone_2a_military_archive", "zone_2b_battery_overlook", "zone_2c_plotting_bunker"] as const;
function checkpoint(zoneId: typeof zones[number], stopBefore = "act4_palace_meet_mira_and_get_gobos") {
  const store = createGameStore({ services: { storage: createMemorySaveStorage(), playtestStorage: createMemorySaveStorage() } });
  const progress = buildPlaytestProgress({ id: "qa", title: "qa", description: "", stopBefore, zoneId, cameraNode: "", seenCinematics: [] }, "amateur");
  store.setState({ phase: "playing", progress });
  return store;
}

describe("Presidio evidence", () => {
  for (const zone of zones) {
    it(`reopens each notebook clue from its object in ${zone}`, () => {
      const store = checkpoint(zone);
      const progress = store.getState().progress;
      const clues = ZONE_SCENES[zone]!.hotspots.filter(h => h.target.kind === "clue");
      expect(clues.length).toBeGreaterThan(0);
      for (const hotspot of clues) {
        if (hotspot.target.kind !== "clue") throw new Error("Expected a clue");
        const id = hotspot.target.clueId;
        expect(progress.clues).toContain(id);
        expect(evidenceFor(id)).toBe(id);
        expect(existsSync(`public${evidenceImage(evidenceFor(id)!)}`)).toBe(true);
        expect(isHotspotEligible(progress, hotspot)).toBe(true);
        expect(hotspotVerb(progress, hotspot)).toBe("examine");
        expect(store.getState().interactHotspot(hotspot)).toBe("exhibit");
        expect(store.getState().examineSubject).toEqual({ kind: "evidence", id });
        expect(store.getState().progress).toBe(progress);
        store.getState().closeExamine();
      }
    });
  }
  it("opens the plaque on the first physical find and leaves it readable after the gauge is awarded", () => {
    const store = checkpoint(zones[1], "act2_inspect_presidio_battery_overlook");
    const plaque = ZONE_SCENES[zones[1]]!.hotspots.find(h => h.target.kind === "clue")!;
    expect(store.getState().interactHotspot(plaque)).toBe("clue");
    expect(store.getState().examineSubject).toEqual({ kind: "evidence", id: "clue_battery_azimuth_plaque" });
    store.getState().closeExamine();
    expect(store.getState().interactHotspot(plaque)).toBe("exhibit");
  });
  it("reopens the three supporting documents without adding progress", () => {
    const found = [];
    for (const zone of zones) {
      const store = checkpoint(zone);
      const before = store.getState().progress;
      for (const spot of ZONE_SCENES[zone]!.hotspots) {
        if (spot.target.kind !== "exhibit") continue;
        const { id } = spot.target;
        found.push(id);
        expect(spot.facing).toBeDefined();
        expect(existsSync(`public${evidenceImage(id)}`)).toBe(true);
        for (let visit = 0; visit < 2; visit++) {
          expect(store.getState().interactHotspot(spot)).toBe("exhibit");
          expect(store.getState().examineSubject).toEqual({ kind: "evidence", id });
          store.getState().closeExamine();
        }
        expect(store.getState().progress).toBe(before);
      }
    }
    expect(found.sort()).toEqual(["presidio_escrow_letter", "presidio_gate_override_log", "presidio_shipping_manifest"]);
  });
  it("keeps the archive solution off the desk before the cipher is solved", () => {
    const progress = checkpoint(zones[0], "act1_puzzle_07_presidio_wigwag_cipher").getState().progress;
    expect(ZONE_SCENES[zones[0]]!.hotspots.filter(h => h.target.kind === "clue" && isHotspotEligible(progress, h))).toEqual([]);
  });
});
