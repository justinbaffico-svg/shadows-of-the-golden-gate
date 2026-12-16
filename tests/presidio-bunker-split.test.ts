import { describe, expect, it } from "vitest";
import type { ZoneId } from "../src/contracts/zones.js";
import { ZONE_SCENES } from "../src/scenes/index.js";
import { presidioCuratorTalkHotspotId, stageCharacters } from "../src/scenes/CharacterStandees.js";
import { detailBatches } from "../src/scenes/loc2_presidio/PresidioFinds.js";
import { createGameStore, type GameStore } from "../src/state/game-store.js";
import { hotspotVerb, isHotspotEligible, isRereadableClue } from "../src/state/hotspots.js";
import { buildPlaytestProgress } from "../src/state/playtest-cases.js";
import { deriveObjectives, enterZone, reconcileProgress, type ProgressState } from "../src/state/progression.js";
import { createMemorySaveStorage, writeSave } from "../src/state/save.js";

const ARCHIVE = "zone_2a_military_archive" as const;
const BATTERY = "zone_2b_battery_overlook" as const;
const BUNKER = "zone_2c_plotting_bunker" as const;
const KEY = "item_crissy_field_ordnance_ledger_key";
const CHIMES = "item_1915_brass_exposition_chimes";
const AUDIT = "clue_presidio_bunker_embezzlement_audit";
const TAKE_KEY = "act4_take_tessa_bunker_key";
const BUNKER_NODE = "act4_snoop_discover_tessa_bunker";
const REVEAL_LINES = ["act4_bunker_013", "act4_bunker_014", "act4_bunker_015"];

function progressBefore(stopBefore: string, zoneId: ZoneId): ProgressState {
  return buildPlaytestProgress({ id: "qa", title: "qa", description: "", stopBefore, zoneId, cameraNode: "", seenCinematics: [] }, "amateur");
}
function storeAt(progress: ProgressState): GameStore {
  const store = createGameStore({ services: { storage: createMemorySaveStorage(), playtestStorage: createMemorySaveStorage() } });
  store.setState({ phase: "playing", progress });
  return store;
}
function spot(zoneId: ZoneId, hotspotId: string) {
  const found = ZONE_SCENES[zoneId]!.hotspots.find(h => h.hotspotId === hotspotId);
  if (!found) throw new Error(`No hotspot ${hotspotId}`);
  return found;
}
function finishLines(store: GameStore) {
  for (let guard = 0; guard < 40; guard++) {
    const dialogue = store.getState().dialogue;
    if (!dialogue || !["lines", "player_line"].includes(dialogue.phase)) return;
    store.getState().advanceDialogueLine();
  }
}
const heard = (progress: ProgressState) => progress.dialogueHistory.flatMap(entry => entry.lineIds);
const names = (batches: ReturnType<typeof detailBatches>) => batches.map(([build]) => build.name);

/** Take the key from the open drawer during the decoy, exactly as the player clicks it. */
function takeKey() {
  const store = storeAt(progressBefore(TAKE_KEY, ARCHIVE));
  expect(store.getState().progress.flags).toContain("snoop_tessa_crissy_field_active");
  expect(store.getState().interactHotspot(spot(ARCHIVE, "hotspot_2a_item_crissy_field_ordnance_ledger_key"))).toBe("item");
  store.getState().closeExamine();
  return store;
}

describe("Presidio Act IV: the drawer key and the bunker are separate beats", () => {
  it("taking the drawer key opens the passage but does not complete the bunker", () => {
    const progress = takeKey().getState().progress;
    expect(progress.inventory).toContain(KEY);
    expect(progress.completedNodeIds).toContain(TAKE_KEY);
    expect(progress.completedNodeIds).not.toContain(BUNKER_NODE);
    expect(progress.flags).toContain("passage_2c_presidio_bunker_open");
    expect(progress.flags).toContain("snoop_tessa_crissy_field_active");
    expect(progress.flags).not.toContain("snooped_tessa_desk_and_bunker");
    expect(progress.acquiredItemIds).not.toContain(CHIMES);
    expect(progress.clues).not.toContain(AUDIT);
  });

  it("points the next objective at the bunker, not at nightfall", () => {
    const objectives = deriveObjectives(takeKey().getState().progress).map(o => o.nodeId);
    expect(objectives).toContain(BUNKER_NODE);
    expect(objectives).not.toContain("act4_shift_to_gaslit_night");
    expect(deriveObjectives(takeKey().getState().progress).find(o => o.nodeId === BUNKER_NODE)?.zoneId).toBe(BUNKER);
  });

  it("keeps the curator away and the drawer open, without the key, until the bunker is searched", () => {
    const progress = takeKey().getState().progress;
    expect(stageCharacters(ARCHIVE, progress, "laptop")).toHaveLength(0);
    const talk = ["hotspot_2a_dialogue_act1_curator_interrogation", "hotspot_2a_dialogue_act2_curator_followup",
      "hotspot_2a_dialogue_act4_bunker_snoop"];
    expect(talk.filter(id => isHotspotEligible(progress, spot(ARCHIVE, id)))).toEqual([]);
    expect(talk).toContain(presidioCuratorTalkHotspotId(progress));
    expect(isHotspotEligible(progress, spot(ARCHIVE, "hotspot_2a_tessa_locked_desk_drawer"))).toBe(false);
    expect(isHotspotEligible(progress, spot(ARCHIVE, "hotspot_2a_item_crissy_field_ordnance_ledger_key"))).toBe(false);
    const desk = names(detailBatches("archive", "laptop", true, true, false));
    expect(desk).toContain("openDrawer");
    expect(desk).not.toContain("drawerKey");
    expect(desk).not.toContain("fieldKit");
    expect(names(detailBatches("archive", "laptop", true, false, false))).toContain("drawerKey");
  });

  it("plays the reveal at the audit notice, then leaves the audit rereadable and the crate empty", () => {
    const keyed = takeKey().getState().progress;
    const store = storeAt(enterZone(enterZone(keyed, BATTERY).progress, BUNKER).progress);
    const before = store.getState().progress;
    const discovery = spot(BUNKER, "hotspot_2c_dialogue_bunker_audit_discovery");
    const clue = spot(BUNKER, "hotspot_2c_clue_presidio_bunker_embezzlement_audit");
    const chimes = spot(BUNKER, "hotspot_2c_item_1915_brass_exposition_chimes");
    expect(isHotspotEligible(before, discovery)).toBe(true);
    expect(isHotspotEligible(before, spot(BUNKER, "hotspot_2c_dialogue_bunker_chime_crate_discovery"))).toBe(true);
    expect(isHotspotEligible(before, clue)).toBe(false);
    expect(isHotspotEligible(before, chimes)).toBe(false);
    expect(isHotspotEligible(before, spot(BUNKER, "hotspot_2c_gate_override_log"))).toBe(true);

    expect(store.getState().interactHotspot(discovery)).toBe("dialogue");
    finishLines(store);
    const after = store.getState().progress;
    expect(heard(after)).toEqual(expect.arrayContaining(REVEAL_LINES));
    expect(after.completedNodeIds).toContain(BUNKER_NODE);
    expect(after.inventory).toEqual(expect.arrayContaining([KEY, CHIMES]));
    expect(after.clues).toContain(AUDIT);
    expect(after.flags).toContain("snooped_tessa_desk_and_bunker");
    expect(after.flags).not.toContain("snoop_tessa_crissy_field_active");
    expect(deriveObjectives(after).map(o => o.nodeId)).toContain("act4_shift_to_gaslit_night");

    expect(isHotspotEligible(after, discovery)).toBe(false);
    expect(isHotspotEligible(after, chimes)).toBe(false);
    expect(isHotspotEligible(after, clue)).toBe(true);
    expect(isRereadableClue(after, AUDIT)).toBe(true);
    expect(hotspotVerb(after, clue)).toBe("examine");
    expect(names(detailBatches("bunker", "laptop", false, true, false))).toContain("upperCrateChimes");
    expect(names(detailBatches("bunker", "laptop", false, true, true))).not.toContain("upperCrateChimes");
  });

  it("the map rack keeps its Act I lines while the passage is closed", () => {
    const rack = spot(BATTERY, "hotspot_2b_dialogue_bunker_map_rack");
    expect(rack.target).toEqual({ kind: "dialogue", treeId: "act1_presidio_battery_map_rack" });
    const early = progressBefore("act2_inspect_presidio_battery_overlook", BATTERY);
    expect(isHotspotEligible(early, rack)).toBe(true);
    const store = storeAt(early);
    expect(store.getState().interactHotspot(rack)).toBe("dialogue");
    finishLines(store);
    expect(heard(store.getState().progress)).toEqual(expect.arrayContaining(["act1_battery_004", "act1_battery_007"]));
    expect(isHotspotEligible(takeKey().getState().progress, rack)).toBe(false);
  });
});

describe("Presidio Act IV saves from before the split", () => {
  const past = () => progressBefore("act4_shift_to_gaslit_night", "zone_1c_guest_bedroom");

  it("credits the key pickup on a save past the bunker without replaying anything", () => {
    const current = past();
    expect(current.completedNodeIds).toContain(TAKE_KEY);
    const legacy = { ...current, completedNodeIds: current.completedNodeIds.filter(id => id !== TAKE_KEY) };
    const { progress, events } = reconcileProgress(legacy);
    expect(events.filter(event => event.kind !== "node_completed")).toEqual([]);
    expect(progress.completedNodeIds).toContain(TAKE_KEY);
    expect(new Set(progress.completedNodeIds)).toEqual(new Set(current.completedNodeIds));
    expect(progress.flags).toEqual(legacy.flags);
    expect(progress.inventory).toEqual(legacy.inventory);
    expect(progress.clues).toEqual(legacy.clues);
    expect(reconcileProgress(progress).progress).toEqual(progress);
  });

  it("loads a save already past the bunker unchanged and resumes the old in-archive reveal in the bunker tree", () => {
    const progress = past();
    expect(reconcileProgress(progress).progress).toEqual(progress);
    const storage = createMemorySaveStorage();
    writeSave(storage, "slot_1", {
      progress,
      secondChance: null,
      seenCinematics: ["C1"],
      dialogue: {
        treeId: "tree_act4_presidio_bunker_snoop", source: "world", nodeId: "bunker_discovery_reveal",
        lineIndex: 1, phase: "lines", completed: false,
      },
      nav: null,
    });
    const store = createGameStore({ services: { storage, playtestStorage: createMemorySaveStorage() } });
    expect(store.getState().loadSlot("slot_1")).toBe(true);
    const loaded = store.getState().progress;
    expect({ ...loaded, zoneId: progress.zoneId }).toEqual(progress);
    expect(store.getState().dialogue).toMatchObject({ treeId: "tree_act4_presidio_bunker_discovery", nodeId: "bunker_discovery_reveal", lineIndex: 1 });
  });
});
