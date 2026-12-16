import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { SF_TRANSIT_LANDMARK_PINS } from "../src/art/plates/sf-transit-coordinates.js";
import type { StoryDagNode } from "../src/contracts/story-dag.js";
import { CANONICAL_ZONES, LANDMARK_IDS, type LandmarkId, type ZoneId } from "../src/contracts/zones.js";
import { ZONE_SCENES } from "../src/scenes/index.js";
import { createGameStore, gameStore } from "../src/state/game-store.js";
import { hotspotVerb } from "../src/state/hotspots.js";
import { PLAYTEST_CASES, advancePlaytestObjective, buildPlaytestProgress } from "../src/state/playtest-cases.js";
import {
  canEnterZone,
  canUseAlarmClock,
  createInitialProgress,
  dayNightBlock,
  deriveObjectives,
  enterZone,
  isCaseClosed,
  setDayNight,
  streetExitLock,
  transitLock,
  unlockedLandmarks,
  type ProgressState,
} from "../src/state/progression.js";
import { createMemorySaveStorage } from "../src/state/save.js";
import { STORY_INDEX } from "../src/state/story-data.js";
import { DayNightControl } from "../src/ui/SleuthPhone.js";
import { transitDestinations } from "../src/ui/transit-destinations.js";

const HOME: LandmarkId = "loc_1_victorian";
const landmarkOf = (zoneId: ZoneId) => CANONICAL_ZONES[zoneId].landmarkId;
const here = (progress: ProgressState) => landmarkOf(progress.zoneId);

/** Where the sleuth boards to reach a landmark that the map never offers. */
const boarding = (landmarkId: LandmarkId): LandmarkId =>
  landmarkId === "loc_7_alcatraz" ? "loc_3_wharf"
    : landmarkId === "loc_5b_1907_cliff_house" ? "loc_5a_cliff_ruins" : landmarkId;

function caseAt(stopBefore: string, zoneId: ZoneId): ProgressState {
  return buildPlaytestProgress(
    { ...PLAYTEST_CASES[0]!, id: stopBefore, stopBefore, zoneId },
    "amateur",
  );
}

/** Ride the map the way a player can: only where `transitDestinations` offers a button. */
function ride(progress: ProgressState, to: LandmarkId): ProgressState {
  const destination = transitDestinations(here(progress), unlockedLandmarks(progress))
    .find((entry) => entry.landmarkId === to);
  if (!destination) {
    throw new Error(`Map refuses ${here(progress)} -> ${to}: ${transitLock(progress, to)} (${progress.timeOfDay})`);
  }
  expect(canEnterZone(progress, destination.entryZoneId).ok, destination.entryZoneId).toBe(true);
  return enterZone(progress, destination.entryZoneId).progress;
}

/** Get to a beat with only legal moves: the phone clock, the map, and the launch / stereoscope. */
function approach(progress: ProgressState, node: StoryDagNode): ProgressState {
  const target = landmarkOf(node.zoneId);
  if (here(progress) === target || progress.era === "1907") return progress;
  const board = boarding(target);
  if (here(progress) === board) return progress;
  let p = progress;
  // From Alcatraz the launch only reaches the wharf.
  if (here(p) === "loc_7_alcatraz") p = ride(p, "loc_3_wharf");
  return here(p) === board ? p : ride(p, board);
}

describe("linear travel across the whole story", () => {
  it("keeps every beat reachable, in every order the DAG allows, including night-only beats", () => {
    const start = createInitialProgress("amateur");
    const queue: ProgressState[] = [start];
    const seen = new Set<string>();
    const offered = new Set<string>();
    const completedCollections = new Set<string>();
    let closed = 0;
    const key = (p: ProgressState) => `${[...p.completedNodeIds].sort().join()}|${p.timeOfDay}|${here(p)}`;

    while (queue.length) {
      const state = queue.pop()!;
      if (seen.has(key(state))) continue;
      seen.add(key(state));
      expect(seen.size).toBeLessThan(5000);
      if (isCaseClosed(state)) {
        closed += 1;
        continue;
      }

      const next: ProgressState[] = [];
      for (const objective of deriveObjectives(state)) {
        const node = STORY_INDEX.nodesById.get(objective.nodeId)!;
        offered.add(node.nodeId);
        let p = approach(state, node);
        // Boarding places must be open for the beat, both from where we stand and from home.
        if (state.era === "2026" && landmarkOf(node.zoneId) !== here(state)) {
          const board = boarding(landmarkOf(node.zoneId));
          if (board !== HOME && here(state) !== "loc_7_alcatraz" && board !== here(state)) {
            expect(transitLock(state, board), `${node.nodeId} from ${here(state)}`).toBeNull();
          }
          if (landmarkOf(node.zoneId) === "loc_7_alcatraz") {
            expect(streetExitLock(p, "zone_7a_alcatraz_powerhouse"), node.nodeId).toBeNull();
          }
        }
        // The stereoscope returns the sleuth to the sea cave (the store does this; the reducer does not).
        let after = advancePlaytestObjective(p, node);
        if (CANONICAL_ZONES[after.zoneId].era !== after.era) after = { ...after, zoneId: "zone_5a3_basalt_sea_cave" };
        expect(after.completedNodeIds.length, node.nodeId).toBeGreaterThan(state.completedNodeIds.length);
        for (const id of after.completedNodeIds) {
          if (STORY_INDEX.nodesById.get(id)?.kind === "evidence_collection") completedCollections.add(id);
        }
        next.push(after);
      }

      // The other half of the clock: night-only and day-only beats.
      const other = state.timeOfDay === "night" ? "day" : "night";
      const shifted = setDayNight(state, other).progress;
      if (shifted !== state) next.push(shifted);
      // And going home from anywhere the map allows it.
      if (state.era === "2026" && here(state) !== HOME && transitLock(state, HOME) === null) {
        next.push(ride(state, HOME));
      }
      expect(next.length, `dead end at ${state.zoneId} (${state.timeOfDay})`).toBeGreaterThan(0);
      queue.push(...next);
    }

    expect(closed).toBeGreaterThan(0);
    // Each playable objective must be offered. A collection completes as its last object is found.
    expect(
      STORY_INDEX.dag.nodes.filter((node) => !(node.kind === "evidence_collection" ? completedCollections : offered).has(node.nodeId))
        .map((node) => node.nodeId),
    ).toEqual([]);
    const night = STORY_INDEX.dag.nodes.filter((node) => node.requiredTimeOfDay === "night");
    expect(night.length).toBeGreaterThan(5);
    for (const node of night) expect(offered, node.nodeId).toContain(node.nodeId);
  }, 120_000);

  it("early in Act I opens only the Presidio, and greys the rest with a reason", () => {
    const p = caseAt("act1_presidio_meet_tessa", "zone_1a_parlor");
    expect(unlockedLandmarks(p)).toEqual([HOME, "loc_2_presidio"]);
    for (const id of ["loc_3_wharf", "loc_5a_cliff_ruins", "loc_6_palace_fine_arts"] as const) {
      expect(transitLock(p, id), id).toBe("none");
    }
    expect(transitLock(p, "loc_7_alcatraz")).toBe("boat_only");
  });

  it("closes a finished place and always leaves the way home", () => {
    const p = caseAt("act2_wharf_confront_dante", "zone_2a_military_archive");
    expect(transitLock(p, HOME)).toBeNull();
    expect(transitLock(p, "loc_3_wharf")).toBeNull();
    const late = buildPlaytestProgress(PLAYTEST_CASES.find((entry) => entry.id === "palace")!, "amateur");
    expect(unlockedLandmarks(late)).toEqual(["loc_6_palace_fine_arts", HOME]);
    expect(transitLock(late, "loc_2_presidio")).not.toBeNull();
  });

  it("says when a place is only waiting for the other half of the day", () => {
    const night = caseAt("act4_snoop_trigger_dante_fog_bell", "zone_1c_guest_bedroom");
    expect(night.timeOfDay).toBe("night");
    expect(transitLock(night, "loc_3_wharf")).toBeNull();
    expect(transitLock(setDayNight(night, "day").progress, "loc_3_wharf")).toBe("after_dark");
  });

  it("keeps the boarding places open: Pier 43 for the launch, Lands End for the stereoscope", () => {
    expect(transitLock(caseAt("act5_puzzle_24_midnight_radar_crossing", "zone_1a_parlor"), "loc_3_wharf")).toBeNull();
    expect(transitLock(caseAt("act3_enter_1907_throwback", "zone_1a_parlor"), "loc_5a_cliff_ruins")).toBeNull();
  });
});

describe("direct transit hotspots obey the same rule", () => {
  const hotspot = (zoneId: ZoneId, hotspotId: string) =>
    ZONE_SCENES[zoneId]!.hotspots.find((candidate) => candidate.hotspotId === hotspotId)!;

  for (const [hotspotId, to] of [
    ["hotspot_1a_transit_to_3a_cable_turnaround", "zone_3a_cable_turnaround"],
    ["hotspot_1a_transit_to_5a1_lands_end_terrace", "zone_5a1_lands_end_terrace"],
    ["hotspot_1a_transit_to_6a_lagoon_pavilion", "zone_6a_lagoon_pavilion"],
  ] as const) {
    it(`${hotspotId} stays shut while ${to} has no lead`, () => {
      const progress = caseAt("act1_presidio_meet_tessa", "zone_1a_parlor");
      const exit = hotspot("zone_1a_parlor", hotspotId);
      expect(hotspotVerb(progress, exit)).toBe("locked");
      const store = createGameStore({ services: { storage: createMemorySaveStorage() } });
      store.setState({ phase: "playing", progress, seenCinematics: ["C1"] });
      expect(store.getState().interactHotspot(exit)).toBe("blocked");
      expect(store.getState().progress.zoneId).toBe("zone_1a_parlor");
      expect(store.getState().toasts.at(-1)?.text).toBe("No lead here yet.");
    });
  }

  it("opens the Presidio stoop and every way home", () => {
    const progress = caseAt("act1_presidio_meet_tessa", "zone_1a_parlor");
    expect(hotspotVerb(progress, hotspot("zone_1a_parlor", "hotspot_1a_transit_to_2a_military_archive"))).toBe("go");
    for (const zoneId of ["zone_2a_military_archive", "zone_3a_cable_turnaround", "zone_5a1_lands_end_terrace", "zone_6a_lagoon_pavilion"] as const) {
      expect(streetExitLock({ ...progress, zoneId }, "zone_1a_parlor")).toBeNull();
    }
  });
});

describe("leaving Alcatraz", () => {
  const alcatraz = PLAYTEST_CASES.find((entry) => entry.id === "alcatraz")!;

  it("offers only the harbor launch to Pier 43, from every Alcatraz zone", () => {
    for (const zoneId of ["zone_7a_alcatraz_powerhouse", "zone_7b_cellhouse_broadway", "zone_7c_brick_citadel_vault"] as const) {
      // Before the crossing beat seals the island, the way off is open.
      const progress = { ...caseAt("act5_puzzle_24_midnight_radar_crossing", "zone_3b_pier43_boardwalk"), zoneId };
      expect(unlockedLandmarks(progress)).toEqual(["loc_7_alcatraz", "loc_3_wharf"]);
      expect(transitDestinations("loc_7_alcatraz", unlockedLandmarks(progress))).toEqual([
        expect.objectContaining({
          landmarkId: "loc_3_wharf",
          entryZoneId: "zone_3b_pier43_boardwalk",
          mode: "midnight_harbor_launch",
          label: expect.stringContaining("Harbor Launch"),
        }),
      ]);
      for (const id of LANDMARK_IDS) {
        if (id !== "loc_7_alcatraz" && id !== "loc_3_wharf") expect(transitLock(progress, id), id).not.toBeNull();
      }
    }
  });

  it("offers it even to a list of every landmark, and nowhere while the island is sealed", () => {
    expect(transitDestinations("loc_7_alcatraz", LANDMARK_IDS).map((entry) => entry.landmarkId)).toEqual(["loc_3_wharf"]);
    const sealed = buildPlaytestProgress(alcatraz, "amateur");
    expect(transitDestinations("loc_7_alcatraz", unlockedLandmarks(sealed))).toEqual([]);
    expect(SF_TRANSIT_LANDMARK_PINS.loc_3_wharf.label).toContain("Pier 43");
  });
});

describe("day and night from the phone", () => {
  afterEach(() => gameStore.setState({ phase: "title", progress: createInitialProgress("amateur"), panel: null }));
  const render = () => renderToStaticMarkup(createElement(DayNightControl));
  const away = () => caseAt("act2_wharf_confront_dante", "zone_3b_pier43_boardwalk");

  it("is absent until the alarm clock is wound", () => {
    gameStore.setState({ phase: "playing", progress: createInitialProgress("amateur") });
    expect(dayNightBlock(createInitialProgress("amateur"), "night")).toBe("unwound");
    expect(render()).toBe("");
  });

  it("shifts in place far from the bedroom, and back", () => {
    const store = createGameStore({ services: { storage: createMemorySaveStorage() } });
    store.setState({ phase: "playing", progress: away(), seenCinematics: ["C1", "A2"], panel: "phone" });
    expect(canUseAlarmClock(store.getState().progress)).toBe(false);
    store.getState().shiftDayNight("night");
    expect(store.getState().progress).toMatchObject({ zoneId: "zone_3b_pier43_boardwalk", timeOfDay: "night" });
    expect(store.getState().panel).toBeNull();
    expect(store.getState().cinematic?.definition.id).toBe("B4");
    store.getState().skipCinematic();
    expect(store.getState().progress.zoneId).toBe("zone_3b_pier43_boardwalk");
    store.getState().shiftDayNight("day");
    expect(store.getState().progress.timeOfDay).toBe("day");
  });

  it("offers the switch on the phone with the target time", () => {
    gameStore.setState({ phase: "playing", progress: away() });
    expect(render()).toContain("Switch to night");
    gameStore.setState({ progress: setDayNight(away(), "night").progress });
    expect(render()).toContain("Switch to day");
  });

  it("refuses on night-only Alcatraz, and says why", () => {
    const progress = caseAt("act5_puzzle_24_midnight_radar_crossing", "zone_3b_pier43_boardwalk");
    const rock = enterZone(progress, "zone_7a_alcatraz_powerhouse").progress;
    expect(dayNightBlock(rock, "day")).toBe("zone_time");
    expect(setDayNight(rock, "day").progress).toBe(rock);
    gameStore.setState({ phase: "playing", progress: rock });
    expect(render()).toContain("disabled");
    expect(render()).toContain("Alcatraz Island is night-only");
  });

  it("refuses in 1907 and in an isolation region", () => {
    const throwback = buildPlaytestProgress(PLAYTEST_CASES.find((entry) => entry.id === "cliff-house-1907")!, "amateur");
    expect(dayNightBlock(throwback, "night")).toBe("era");
    const trapped = caseAt("act2_puzzle_10_magazine_escape", "zone_4b_powder_magazine");
    expect(dayNightBlock(trapped, "night")).toBe("isolation");
    expect(setDayNight(trapped, "night").progress).toBe(trapped);
  });

  it("still ties the brass clock itself to the bedroom", () => {
    const p = away();
    expect(canUseAlarmClock({ ...p, zoneId: "zone_1c_guest_bedroom" })).toBe(true);
    expect(STORY_INDEX.dag.reversibleDayNightClock.phoneShiftAnywhere).toBe(true);
  });
});
