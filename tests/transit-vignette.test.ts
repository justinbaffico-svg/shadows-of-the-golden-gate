import { afterEach, describe, expect, it } from "vitest";
import type { SoundCueId } from "../src/contracts/audio.js";
import { CANONICAL_ZONES, LANDMARK_IDS, type TransitMode, type ZoneId } from "../src/contracts/zones.js";
import { SF_TRANSIT_LANDMARK_PINS } from "../src/art/plates/sf-transit-coordinates.js";
import { getCinematic } from "../src/data/cinematics/index.js";
import { levelForZone } from "../src/levels/registry.js";
import { ZONE_SCENES } from "../src/scenes/index.js";
import { createGameStore } from "../src/state/game-store.js";
import { PLAYTEST_CASES, buildPlaytestProgress } from "../src/state/playtest-cases.js";
import { canEnterZone, createInitialProgress, unlockedLandmarks, type ProgressState } from "../src/state/progression.js";
import { createMemorySaveStorage } from "../src/state/save.js";
import { settingsStore } from "../src/state/settings.js";
import { streetExitTransitMode } from "../src/state/transit.js";
import { transitDestinations } from "../src/ui/transit-destinations.js";

const MODES: readonly (readonly [TransitMode, ZoneId, ZoneId, SoundCueId, string])[] = [
  ["powell_hyde_cable_car", "zone_1a_parlor", "zone_3a_cable_turnaround", "sfx_cable_car_bell_double", "P05_cable_car_hyde_descent"],
  ["wayfarer_autonomous_ev", "zone_1a_parlor", "zone_2a_military_archive", "sfx_wayfarer_ev_glide", "P06_wayfarer_backseat_fog"],
  ["coastal_trail", "zone_2a_military_archive", "zone_4a_fort_courtyard", "sfx_coastal_trail_footsteps", "P07_coastal_trail_eucalyptus"],
  ["midnight_harbor_launch", "zone_7a_alcatraz_powerhouse", "zone_3b_pier43_boardwalk", "sfx_radar_crt_ping", "P21_launch_into_fog"],
];

/** Every transition hotspot in the game, with the zone it sits in. */
const EXITS = Object.entries(ZONE_SCENES).flatMap(([zoneId, scene]) =>
  (scene?.hotspots ?? []).flatMap((hotspot) => hotspot.target.kind === "transition"
    ? [{ from: zoneId as ZoneId, to: hotspot.target.targetZoneId, hotspot }] : []));
const crosses = (from: ZoneId, to: ZoneId) => CANONICAL_ZONES[from].landmarkId !== CANONICAL_ZONES[to].landmarkId;

function playing(zoneId: ZoneId, base: ProgressState = createInitialProgress("amateur")) {
  const store = createGameStore({ services: { storage: createMemorySaveStorage() } });
  const zone = CANONICAL_ZONES[zoneId];
  const timeOfDay = zone.supportedTimesOfDay.includes(base.timeOfDay) ? base.timeOfDay : zone.supportedTimesOfDay[0]!;
  store.setState({ phase: "playing", progress: { ...base, zoneId, era: zone.era, timeOfDay }, seenCinematics: ["C1", "A2", "A3", "A4"] });
  return store;
}
const panelShot = (store: ReturnType<typeof createGameStore>) => {
  const shot = store.getState().cinematic?.definition.shots[0];
  return shot?.kind === "PANEL" ? shot : undefined;
};

afterEach(() => settingsStore.getState().update({ transitVignettes: true }));

describe("B1 per-mode panel and sound", () => {
  for (const [mode, from, to, cue, panel] of MODES) {
    it(`${mode} plays ${cue} over ${panel}, long first and short after`, () => {
      const store = playing(from);
      expect(store.getState().travelTo(to, mode)).toBe(true);
      expect(store.getState().cinematic?.definition.id).toBe(`B1:${mode}`);
      expect(panelShot(store)).toMatchObject({ panelId: panel, audioCue: cue, durationMs: 4000 });
      store.getState().skipCinematic();
      store.setState({ progress: { ...store.getState().progress, zoneId: from } });
      expect(store.getState().travelTo(to, mode)).toBe(true);
      expect(panelShot(store)).toMatchObject({ panelId: panel, audioCue: cue, durationMs: 1500 });
    });
  }

  it("gives only the cable car the bell, and every variant a cue of its own", () => {
    const b1 = getCinematic("B1")!;
    expect(Object.keys(b1.variantAudioCues!).sort()).toEqual(Object.keys(b1.variants!).sort());
    expect(new Set(Object.values(b1.variantAudioCues!)).size).toBe(MODES.length);
    expect(b1.shots[0]?.audioCue).toBeUndefined();
  });

  it("plays no vignette for a mode without a variant, or with vignettes switched off", () => {
    const store = playing("zone_1a_parlor");
    expect(store.getState().travelTo("zone_2a_military_archive", "walk")).toBe(true);
    expect(store.getState().cinematic).toBeNull();
    settingsStore.getState().update({ transitVignettes: false });
    expect(store.getState().travelTo("zone_1a_parlor", "wayfarer_autonomous_ev")).toBe(true);
    expect(store.getState().cinematic).toBeNull();
  });
});

describe("physical street and trail exits", () => {
  const streetExits = EXITS.filter((exit) => crosses(exit.from, exit.to));
  const roomExits = EXITS.filter((exit) => !crosses(exit.from, exit.to));

  it("has a transit link behind every cross-landmark hotspot", () => {
    expect(streetExits.length).toBeGreaterThan(0);
    for (const exit of streetExits) expect(streetExitTransitMode(exit.from, exit.to), exit.hotspot.hotspotId).toBeDefined();
  });

  it("never gives a mode to a crossing inside one landmark or one continuous level", () => {
    for (const exit of roomExits) expect(streetExitTransitMode(exit.from, exit.to), exit.hotspot.hotspotId).toBeUndefined();
    // A continuous level is one landmark, so no in-level door crossing can ever be a ride.
    for (const exit of streetExits) expect(levelForZone(exit.from)?.levelId, exit.hotspot.hotspotId).not.toBe(levelForZone(exit.to)?.levelId);
  });

  const walk = (from: ZoneId, hotspotId: string, stopBefore = "act2_wharf_confront_dante") => {
    const exit = EXITS.find((candidate) => candidate.hotspot.hotspotId === hotspotId)!;
    // Travel is linear, so start from a point in the story with a lead at the destination.
    const checkpoint = { ...PLAYTEST_CASES[0]!, id: stopBefore, stopBefore, zoneId: from };
    const store = playing(from, buildPlaytestProgress(checkpoint, "amateur"));
    const outcome = store.getState().interactHotspot(exit.hotspot);
    return { store, outcome, exit };
  };

  for (const [hotspotId, from, mode, stopBefore] of [
    ["hotspot_1a_transit_to_3a_cable_turnaround", "zone_1a_parlor", "powell_hyde_cable_car", "act2_wharf_confront_dante"],
    ["hotspot_1a_transit_to_2a_military_archive", "zone_1a_parlor", "wayfarer_autonomous_ev", "act1_presidio_meet_tessa"],
    ["hotspot_2a_transit_fort_courtyard", "zone_2a_military_archive", "coastal_trail", "act2_fort_point_enter_and_search_casemate"],
  ] as const) {
    it(`walking out ${hotspotId} plays the ${mode} vignette`, () => {
      const { store, outcome, exit } = walk(from, hotspotId, stopBefore);
      expect(outcome).toBe("travel");
      expect(store.getState().progress.zoneId).toBe(exit.to);
      expect(store.getState().cinematic?.definition.id).toBe(`B1:${mode}`);
    });
  }

  it("walking through a room exit in the same landmark plays nothing", () => {
    const room = EXITS.find((exit) => exit.from === "zone_1a_parlor" && exit.to === "zone_1b_turret_library")!;
    const { store, outcome } = walk(room.from, room.hotspot.hotspotId);
    expect(outcome).toBe("travel");
    expect(store.getState().cinematic).toBeNull();
  });

  it("a seamless in-level crossing plays nothing even if handed a mode", () => {
    const store = playing("zone_1a_parlor");
    expect(store.getState().travelTo("zone_1b_turret_library", "wayfarer_autonomous_ev", { seamless: true })).toBe(true);
    expect(store.getState().cinematic).toBeNull();
  });
});

describe("transit map pins and route bar", () => {
  for (const checkpoint of PLAYTEST_CASES.filter((entry) => CANONICAL_ZONES[entry.zoneId].era === "2026")) {
    it(`lists every place the pins allow from the ${checkpoint.id} case file, and each is enterable`, () => {
      const progress = buildPlaytestProgress(checkpoint, "amateur");
      const here = CANONICAL_ZONES[progress.zoneId].landmarkId;
      const pins = unlockedLandmarks(progress).filter((id) => id !== here && id !== "loc_5b_1907_cliff_house");
      const listed = transitDestinations(here, unlockedLandmarks(progress));
      expect(listed.map((entry) => entry.landmarkId).sort()).toEqual([...pins].sort());
      for (const entry of listed) expect(canEnterZone(progress, SF_TRANSIT_LANDMARK_PINS[entry.landmarkId].entryZoneId).ok, entry.landmarkId).toBe(true);
    });
  }

  it("takes the painted route's mode, else a robotaxi", () => {
    const from = (here: (typeof LANDMARK_IDS)[number]) =>
      Object.fromEntries(transitDestinations(here, LANDMARK_IDS).map((entry) => [entry.landmarkId, entry.mode]));
    expect(from("loc_6_palace_fine_arts")).toEqual({
      loc_1_victorian: "wayfarer_autonomous_ev", loc_2_presidio: "wayfarer_autonomous_ev",
      loc_3_wharf: "wayfarer_autonomous_ev", loc_4_fort_point: "wayfarer_autonomous_ev",
      loc_5a_cliff_ruins: "wayfarer_autonomous_ev", loc_7_alcatraz: "wayfarer_autonomous_ev",
    });
    expect(from("loc_1_victorian").loc_3_wharf).toBe("powell_hyde_cable_car");
    expect(from("loc_2_presidio").loc_4_fort_point).toBe("coastal_trail");
    expect(from("loc_3_wharf").loc_7_alcatraz).toBe("midnight_harbor_launch");
  });

  it("leaves Alcatraz by boat only, and never offers the 1907 Cliff House", () => {
    const fromRock = transitDestinations("loc_7_alcatraz", LANDMARK_IDS);
    expect(fromRock.map((entry) => [entry.landmarkId, entry.entryZoneId, entry.mode]))
      .toEqual([["loc_3_wharf", "zone_3b_pier43_boardwalk", "midnight_harbor_launch"]]);
    expect(transitDestinations("loc_5a_cliff_ruins", LANDMARK_IDS).map((entry) => entry.landmarkId))
      .not.toContain("loc_5b_1907_cliff_house");
  });
});
