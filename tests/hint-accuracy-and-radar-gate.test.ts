import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  CharactersConfigSchema,
  StoryDagSchema,
  interpolateCharacterTokens,
} from "../src/contracts/index.js";
import type { ZoneId } from "../src/contracts/zones.js";
import { DOCUMENT_EXAMINE_SPECS } from "../src/data/examine/documents.js";
import { ACT5_FAIL_MIDNIGHT_RADAR_SHOAL_TREE } from "../src/data/scripts/act5/second_chance_gags.js";
import { IN_WORLD_DOCUMENTS, PHONE_DIALOGUE_TREES } from "../src/data/scripts/index.js";
import {
  FUSE_RATING,
  LOADS,
  SUPPLY_VOLTS,
  fuseBoxLogic,
  loadAmps,
} from "../src/puzzles/catA_electrical/puzzle_01_victorian_fuse_box/logic.js";
import {
  PULLEY_RATIO,
  RELAYS,
  TARGET_TENSION_LBS,
  substationLogic,
  tensionLbs,
} from "../src/puzzles/catA_electrical/puzzle_02_substation_sheave_tensioner/logic.js";
import { signalsFor } from "../src/puzzles/catA_electrical/puzzle_03_cable_car_bell_rhythm/logic.js";
import {
  BRUSH_NEUTRAL,
  TARGET_VOLTS,
  bandVolts,
  dynamoBalancerLogic,
  inBand,
  voltsOf,
} from "../src/puzzles/catA_electrical/puzzle_04_1907_edison_dynamo_balancer/logic.js";
import {
  COLUMN_NUMERALS,
  COLUMN_TARGETS,
  SOLVED_WHEELS,
  matchedCount,
  searchlightLogic,
} from "../src/puzzles/catA_electrical/puzzle_05_keynote_rgb_searchlight/logic.js";
import {
  BALANCE_TOLERANCE,
  ROUTE_WANTS_CLOSED,
  SWITCH_NAME,
  WORKING_MAX,
  WORKING_MIN,
} from "../src/puzzles/catA_electrical/puzzle_06_alcatraz_powerhouse_manifold/logic.js";
import {
  COASTAL_GRID,
  FLASH_ORDER,
  HORN_SAMPLES,
  SLUG_MASS,
  SLUG_VOLUMES,
  initialHistory,
  opticalFocus,
  rangePosition,
  reduceHistory,
} from "../src/puzzles/catB_history/model.js";
import {
  STATION_IDS,
  STREAK_TO_WIN,
  WHISKS_NEEDED,
} from "../src/puzzles/catC_city1/puzzle_14_pier43_chowder_matcha_rush/logic.js";
import {
  REFERENCE_COLORS,
  SLOTS,
} from "../src/puzzles/catC_city1/puzzle_15_stained_glass_transom/logic.js";
import {
  BALANCE_LB,
  CAR_LB,
  COUNTERWEIGHT_LB,
  VALVE_TARGETS,
  WEIGHT_LB,
} from "../src/puzzles/catC_city1/puzzle_16_gas_sconce_dumbwaiter_passage/logic.js";
import {
  GOAL_FT,
  sutroSluiceLogic,
} from "../src/puzzles/catC_city1/puzzle_17_sutro_tide_sluice_wheel/logic.js";
import {
  CAM_TRAIN,
  CONTRADICTION,
  GEAR_TEETH,
  PRISM_TARGET_DEG,
} from "../src/puzzles/catC_city1/puzzle_18_hacked_golden_gate_oracle/logic.js";
import {
  AIS_SEGMENTS,
  RSSI_STATIONS,
  aisSolved,
  initialAis,
  knots,
} from "../src/puzzles/catC_tech2/puzzle_19_ais_transponder_spoof_trace/model.js";
import {
  LIDAR_EVIDENCE,
  initialLidar,
  lidarFrame,
  tagLidar,
} from "../src/puzzles/catC_tech2/puzzle_20_wayfarer_lidar_forensics/model.js";
import {
  WATCH_ENTRIES,
  initialSafe,
  rotateSafe,
  seatSafe,
  watchHour,
} from "../src/puzzles/catC_tech2/puzzle_21_clipper_ship_safe/model.js";
import {
  PROFILES,
  SEAMS,
  initialSpectral,
  matchProfile,
  tagSeam,
} from "../src/puzzles/catC_tech2/puzzle_22_deepfake_foghorn_spectrogram/model.js";
import {
  GATES,
  PACKET_CHECKSUMS,
  firewallBudget,
  initialFirewall,
  truthWord,
  turnGate,
} from "../src/puzzles/catC_tech2/puzzle_23_pythia_tensor_firewall/model.js";
import {
  BUOYS,
  initialRadar,
  stepRadar,
  tidalDrift,
} from "../src/puzzles/catC_tech2/puzzle_24_midnight_bay_radar_navigation/model.js";
import { ZONE_SCENES } from "../src/scenes/index.js";
import { createGameStore, type GameStore } from "../src/state/game-store.js";
import { isHotspotEligible } from "../src/state/hotspots.js";
import { buildPlaytestProgress } from "../src/state/playtest-cases.js";
import { setFlags } from "../src/state/progression.js";
import { createMemorySaveStorage } from "../src/state/save.js";

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const charactersConfig = CharactersConfigSchema.parse(
  JSON.parse(readFileSync(resolve(ROOT_DIR, "config/characters.json"), "utf8")),
);
const storyDag = StoryDagSchema.parse(
  JSON.parse(readFileSync(resolve(ROOT_DIR, "src/data/story-dag.json"), "utf8")),
);

function interp(text: string): string {
  return interpolateCharacterTokens(text, charactersConfig);
}

function dagHints(chainId: string): readonly [string, string, string] {
  const chain = storyDag.hintChains.find((entry) => entry.chainId === chainId);
  expect(chain, `Expected DAG hintChain "${chainId}"`).toBeDefined();
  const [t1, t2, t3] = chain!.amateur.progressiveHints;
  return [interp(t1), interp(t2), interp(t3)];
}

function phoneHints(chainKey: string): readonly [string, string, string] {
  for (const tree of PHONE_DIALOGUE_TREES) {
    const t1 = tree.nodes[`${chainKey}_tier1`];
    const t2 = tree.nodes[`${chainKey}_tier2`];
    const t3 = tree.nodes[`${chainKey}_tier3`];
    if (t1 && t2 && t3) {
      const join = (node: typeof t1) => node.lines.map((l) => interp(l.text)).join(" ");
      return [join(t1), join(t2), join(t3)];
    }
  }
  throw new Error(`Phone hint chain "${chainKey}" not found in PHONE_DIALOGUE_TREES`);
}

function storyStore(stopBefore: string, zoneId: ZoneId): GameStore {
  const store = createGameStore({
    services: {
      storage: createMemorySaveStorage(),
      playtestStorage: createMemorySaveStorage(),
    },
  });
  const progress = buildPlaytestProgress(
    {
      id: "qa",
      title: "qa",
      description: "qa",
      stopBefore,
      zoneId,
      cameraNode: "",
      seenCinematics: [],
    },
    "amateur",
  );
  store.setState({ phase: "playing", progress });
  return store;
}

function pickChoice(store: GameStore, choiceId: string): void {
  for (let guard = 0; guard < 300; guard += 1) {
    const state = store.getState();
    if (state.cinematic) {
      state.skipCinematic();
      continue;
    }
    const dialogue = state.dialogue;
    if (!dialogue) throw new Error(`conversation ended before ${choiceId}`);
    if (dialogue.phase === "choices") {
      state.chooseDialogue(choiceId);
      store.getState().advanceDialogueLine();
      return;
    }
    state.advanceDialogueLine();
  }
  throw new Error(`never reached ${choiceId}`);
}

describe("Defect 1 — Alcatraz is not enterable before Puzzle 24 (midnight radar crossing) is solved", () => {
  function alliedOnPier43BeforeRadar(): GameStore {
    const store = storyStore("act5_ally_with_dante_at_pier43", "zone_3b_pier43_boardwalk");
    expect(store.getState().startDialogueTree("tree_act5_pier43_dante_alliance", "world")).toBe(true);
    pickChoice(store, "present_full_exoneration_and_ask_for_launch");
    for (let guard = 0; guard < 30 && store.getState().dialogue?.phase !== "choices"; guard += 1) {
      if (store.getState().cinematic) store.getState().skipCinematic();
      else store.getState().advanceDialogueLine();
    }
    store.getState().leaveDialogue();
    expect(store.getState().progress.flags).toContain("dante_allied_for_alcatraz");
    expect(store.getState().progress.timeOfDay).toBe("night");
    expect(store.getState().progress.solvedPuzzleIds).not.toContain(
      "puzzle_24_midnight_bay_radar_navigation",
    );
    return store;
  }

  it("blocks the Pier 43 boat hotspot (the only launch) and direct travelTo across all Alcatraz zones until Puzzle 24 is solved", () => {
    const store = alliedOnPier43BeforeRadar();
    const pier43Boat = ZONE_SCENES.zone_3b_pier43_boardwalk!.hotspots.find(
      (h) => h.hotspotId === "hotspot_3b_transit_to_7a_alcatraz",
    )!;
    // The launch is moored at the Pier 43 east berth: the vault's slip has no second boat hotspot.
    expect(ZONE_SCENES.zone_3e_cable_sheave_vault!.hotspots.some(
      (h) => h.target.kind === "transition" && h.target.targetZoneId === "zone_7a_alcatraz_powerhouse",
    )).toBe(false);

    // Pier 43 boat transition hotspot cannot be used while Puzzle 24 is unsolved.
    expect(isHotspotEligible(store.getState().progress, pier43Boat)).toBe(false);
    expect(store.getState().interactHotspot(pier43Boat)).toBe("ignored");
    expect(store.getState().progress.zoneId).toBe("zone_3b_pier43_boardwalk");

    // The rest of the Wharf stays walkable meanwhile.
    expect(store.getState().travelTo("zone_3e_cable_sheave_vault")).toBe(true);
    expect(store.getState().progress.zoneId).toBe("zone_3e_cable_sheave_vault");

    // Direct travelTo to every Alcatraz zone is rejected while Puzzle 24 is unsolved,
    // even if a flag effect prematurely sets solved_puzzle_24_midnight_radar.
    const alcatrazZones: readonly ZoneId[] = [
      "zone_7a_alcatraz_powerhouse",
      "zone_7b_cellhouse_broadway",
      "zone_7c_brick_citadel_vault",
    ];
    for (const targetZone of alcatrazZones) {
      expect(store.getState().travelTo(targetZone, "midnight_harbor_launch")).toBe(false);
      expect(store.getState().progress.zoneId).toBe("zone_3e_cable_sheave_vault");
    }

    const withFakeFlag = setFlags(store.getState().progress, ["solved_puzzle_24_midnight_radar"]).progress;
    store.setState({ progress: withFakeFlag });
    expect(store.getState().travelTo("zone_7a_alcatraz_powerhouse", "midnight_harbor_launch")).toBe(false);
    expect(store.getState().progress.zoneId).toBe("zone_3e_cable_sheave_vault");
  });

  it("allows launching Puzzle 24 from the Pier 43 gangway hotspot and lands on Alcatraz only after solving it", () => {
    const store = alliedOnPier43BeforeRadar();
    const radarHotspot = ZONE_SCENES.zone_3b_pier43_boardwalk!.hotspots.find(
      (h) => h.hotspotId === "hotspot_3b_puzzle_midnight_radar_launch",
    )!;
    const pier43Boat = ZONE_SCENES.zone_3b_pier43_boardwalk!.hotspots.find(
      (h) => h.hotspotId === "hotspot_3b_transit_to_7a_alcatraz",
    )!;

    expect(isHotspotEligible(store.getState().progress, radarHotspot)).toBe(true);
    expect(store.getState().interactHotspot(radarHotspot)).toBe("puzzle");
    expect(store.getState().activePuzzle?.puzzleId).toBe("puzzle_24_midnight_bay_radar_navigation");

    // Backing out keeps the sleuth on Pier 43 with Alcatraz still locked.
    store.getState().closeActivePuzzle();
    expect(store.getState().progress.zoneId).toBe("zone_3b_pier43_boardwalk");
    expect(store.getState().travelTo("zone_7a_alcatraz_powerhouse")).toBe(false);

    // Solving Puzzle 24 completes the crossing beat and reaches Alcatraz Powerhouse Dock.
    expect(store.getState().interactHotspot(radarHotspot)).toBe("puzzle");
    store.getState().completeActivePuzzle();
    const { progress } = store.getState();
    expect(progress.solvedPuzzleIds).toContain("puzzle_24_midnight_bay_radar_navigation");
    expect(progress.completedNodeIds).toContain("act5_puzzle_24_midnight_radar_crossing");
    expect(progress.flags).toContain("solved_puzzle_24_midnight_radar");
    expect(progress.flags).toContain("arrived_alcatraz_midnight");
    // The 400 A fuse is not the crossing's award: it lies on the dock timbers (act5_recover_dropped_powerhouse_fuse).
    expect(progress.inventory).not.toContain("item_powerhouse_synchroscope_fuse");
    expect(progress.zoneId).toBe("zone_7a_alcatraz_powerhouse");
    expect(isHotspotEligible(progress, pier43Boat)).toBe(true);
  });
});

describe("Defect 2 — Model-derived hint invariants for the 6 named puzzles", () => {
  it("Puzzle 21 (Clipper ship wall safe): hints match 24-hour dial (0–23) and stops 3, 10, 22", () => {
    const stops = WATCH_ENTRIES.map((entry) => ({
      hour: watchHour(entry),
      dirLabel: entry.direction < 0 ? "Port" : "Starboard",
      direction: entry.direction,
    }));
    expect(stops.map((s) => s.hour)).toEqual([3, 10, 22]);

    // Verify dial wraps mod 24 and solving with WATCH_ENTRIES opens the safe.
    const wrapped = rotateSafe({ ...initialSafe(), dial: 0 }, -1);
    expect(wrapped.dial).toBe(23);
    let safe = initialSafe();
    for (const [idx, stop] of stops.entries()) {
      let guard = 0;
      while ((safe.dial !== stop.hour || safe.direction !== stop.direction) && guard++ < 30) {
        safe = rotateSafe(safe, stop.direction);
      }
      safe = seatSafe(safe);
      expect(safe.stage).toBe(idx + 1);
    }
    expect(safe.stage).toBe(3);

    for (const [label, tiers] of [
      ["dag:hint_21_clipper_safe", dagHints("hint_21_clipper_safe")],
      ["brothers_p21_clipper_safe", phoneHints("brothers_p21_clipper_safe")],
      ["cousins_p21_clipper_ship_safe", phoneHints("cousins_p21_clipper_ship_safe")],
    ] as const) {
      const joined = tiers.join(" ");
      expect(joined, label).toMatch(/24-hour/);
      expect(tiers[2], label).toMatch(new RegExp(`Port.*\\b${stops[0]!.hour}\\b.*Starboard.*\\b${stops[1]!.hour}\\b.*Port.*\\b${stops[2]!.hour}\\b`, "i"));
      expect(joined, label).not.toMatch(/40-tick|Left to 30|Right to 15|Left to 40/i);
    }
  });

  it("Puzzle 21 evidence describes the three watch entries and how to convert them", () => {
    const id = "doc_1851_flying_cloud_watch_bell_chart";
    const doc = IN_WORLD_DOCUMENTS.find((entry) => entry.docId === id)!;
    const details = DOCUMENT_EXAMINE_SPECS[id]!.front.details.map((detail) => detail.text).join(" ");

    for (const clue of [doc.bodyMarkdown, details]) {
      expect(clue).toMatch(/six bells of the middle watch.*four bells of the forenoon watch.*four bells of the first watch/i);
      expect(clue).toMatch(/half-hour|half an hour/i);
      expect(clue).toMatch(/port, (?:then )?starboard, (?:then )?port/i);
    }
    expect(`${doc.bodyMarkdown} ${doc.spokenExcerpt.text} ${details}`).not.toMatch(
      /40-tick|L-30|R-15|L-40|left thirty|right fifteen|left forty/i,
    );
  });

  it("Puzzle 24 (Midnight radar crossing): hints match eastward tidal set, -10° port/west crab, Throttle 4, and buoys B1–B3", () => {
    for (const sampleTime of [0, 5, 10, 20]) {
      expect(tidalDrift(sampleTime)).toBeGreaterThan(0); // +X = Eastward set
    }
    const buoyIds = BUOYS.map((_, i) => `B${i + 1}`);
    expect(buoyIds).toEqual(["B1", "B2", "B3"]);

    let radar = { ...initialRadar(), throttle: 4, heading: -10, started: true };
    for (let step = 0; step < 1000 && !radar.solved && !radar.failed; step += 1) {
      radar = stepRadar(radar, 0.02);
    }
    expect(radar.failed).toBe(false);
    expect(radar.solved).toBe(true);
    expect(radar.buoys).toBe(3);

    for (const [label, tiers] of [
      ["dag:hint_24_midnight_radar", dagHints("hint_24_midnight_radar")],
      ["brothers_p24_radar", phoneHints("brothers_p24_radar")],
      ["cousins_p24_midnight_radar", phoneHints("cousins_p24_midnight_radar")],
    ] as const) {
      const joined = tiers.join(" ");
      expect(tiers[0], label).toMatch(/east/i);
      expect(tiers[2], label).toMatch(/Throttle 4/i);
      expect(tiers[2], label).toMatch(/-10 degrees/i);
      for (const buoyId of buoyIds) {
        expect(tiers[2], label).toContain(buoyId);
      }
      expect(joined, label).not.toMatch(/westward|\+15 degrees east|Dead-Slow|Buoy #[479]/i);
    }
  });

  it("Puzzle 24 evidence and Second Chance dialogue agree on the heading and throttle", () => {
    const id = "doc_2026_dante_alcatraz_shoal_radar_chart";
    const doc = IN_WORLD_DOCUMENTS.find((entry) => entry.docId === id)!;
    const details = DOCUMENT_EXAMINE_SPECS[id]!.front.details.map((detail) => detail.text).join(" ");
    const [warning, retry] = ACT5_FAIL_MIDNIGHT_RADAR_SHOAL_TREE.nodes.fail_radar_crossing!.lines;

    for (const clue of [doc.bodyMarkdown, details]) {
      expect(clue).toMatch(/east set/i);
      expect(clue).toMatch(/port -10°/i);
      expect(clue).toMatch(/throttle 4/i);
      expect(clue).toMatch(/B1.*B2.*B3/);
    }
    expect(warning!.text).toMatch(/east set/i);
    for (const line of [doc.spokenExcerpt, retry!]) {
      expect(line.text).toMatch(/ten degrees to port.*throttle.*four/i);
    }
  });

  it("Puzzle 19 (AIS spoof trace): hints match 1.4 nmi / 2 min = 42 kn Bell A→Shoal B hop at 00:14 and Fort/North/Pier radii to (50, 65)", () => {
    const spoofedIndex = AIS_SEGMENTS.findIndex((seg) => seg.wake.startsWith("No wake"));
    expect(spoofedIndex).toBe(1);
    const spoofed = AIS_SEGMENTS[spoofedIndex]!;
    const speedKnots = Math.round(knots(spoofed));
    expect(spoofed.from).toBe("Bell A");
    expect(spoofed.to).toBe("Shoal B");
    expect(spoofed.distance).toBe(1.4);
    expect(spoofed.minutes).toBe(2);
    expect(speedKnots).toBe(42);
    expect(spoofed.wake).toContain("00:14");

    const radii = RSSI_STATIONS.map((st) => ({
      id: st.label.split(" ")[0]!,
      radius: st.r,
    }));
    expect(radii).toEqual([
      { id: "Fort", radius: 30 },
      { id: "North", radius: 40 },
      { id: "Pier", radius: 30 },
    ]);
    expect(
      aisSolved(
        {
          ...initialAis(),
          frame: spoofedIndex,
          tagged: spoofedIndex,
          speed: speedKnots,
          radii: radii.map((r) => r.radius),
          x: 50,
          y: 65,
        },
        "master",
      ),
    ).toBe(true);

    for (const [label, tiers] of [
      ["dag:hint_19_ais_spoof_trace", dagHints("hint_19_ais_spoof_trace")],
      ["cousins_p19_ais_spoof_trace", phoneHints("cousins_p19_ais_spoof_trace")],
    ] as const) {
      const joined = tiers.join(" ");
      expect(joined, label).toContain("18");
      expect(joined, label).toContain(String(spoofed.distance));
      expect(joined, label).toContain(String(speedKnots));
      expect(tiers[2], label).toContain(spoofed.from);
      expect(tiers[2], label).toContain(spoofed.to);
      expect(tiers[2], label).toContain("00:14");
      expect(tiers[2], label).toMatch(/\(50,\s*65\)/);
      for (const r of radii) {
        expect(tiers[2], label).toMatch(new RegExp(`${r.id}[^0-9]*${r.radius}`, "i"));
      }
      expect(joined, label).not.toMatch(/14\.5 knots|3\.5 nautical miles|over 50 knots|02:06|02:09:30/i);
    }
  });

  it("Puzzle 23 (Pythia tensor firewall): hints match 5 parallel sockets, gate wheel [XOR, NAND, XOR, NAND, OR], and 9-move budget", () => {
    const start = initialFirewall();
    expect(start.gates).toHaveLength(PACKET_CHECKSUMS.length);
    const targetGates = PACKET_CHECKSUMS.map(
      (checksum) => GATES.find((gate) => truthWord(gate) === checksum)!,
    );
    expect(targetGates).toEqual(["XOR", "NAND", "XOR", "NAND", "OR"]);

    const clicksPerSocket = targetGates.map((target, idx) => {
      const fromIdx = start.gates[idx]!;
      const toIdx = GATES.indexOf(target);
      return (toIdx - fromIdx + GATES.length) % GATES.length;
    });
    const totalMoves = clicksPerSocket.reduce((a, b) => a + b, 0);
    expect(clicksPerSocket).toEqual([2, 2, 2, 2, 1]);
    expect(totalMoves).toBe(firewallBudget("master"));

    let state = start;
    clicksPerSocket.forEach((clicks, socket) => {
      for (let c = 0; c < clicks; c += 1) {
        state = turnGate(state, socket, 1, "master");
      }
    });
    expect(state.solved).toBe(true);

    for (const [label, tiers] of [
      ["dag:hint_23_pythia_firewall", dagHints("hint_23_pythia_firewall")],
      ["cousins_p23_pythia_firewall", phoneHints("cousins_p23_pythia_firewall")],
    ] as const) {
      const joined = tiers.join(" ");
      expect(joined, label).toMatch(/five.*socket/i);
      expect(tiers[2], label).toMatch(
        new RegExp(
          `Socket 1.*${targetGates[0]}.*Socket 2.*${targetGates[1]}.*Socket 3.*${targetGates[2]}.*Socket 4.*${targetGates[3]}.*Socket 5.*${targetGates[4]}`,
          "i",
        ),
      );
      expect(tiers[2], label).toMatch(new RegExp(`\\b(${totalMoves}|nine)\\b`, "i"));
      expect(joined, label).not.toMatch(/center NOT inverter|central NOT inverter|Row 2 Center Splitter|Final Bus Latch/i);
    }
  });

  it("Puzzle 11 (1907 Camera Obscura): hints match 258° / +380 mm / -190 mm and coastal grid sequence C-17, A-11, E-23, B-13, D-19", () => {
    let state = initialHistory(11, "amateur");
    state = { ...state, values: [258, 380, -190] };
    expect(opticalFocus(state)).toBe(true);

    const expectedGridSequence = FLASH_ORDER.map((idx) => COASTAL_GRID[idx]!);
    expect(expectedGridSequence).toEqual(["C-17", "A-11", "E-23", "B-13", "D-19"]);

    state = reduceHistory(state, { type: "press", index: 3 });
    for (const idx of FLASH_ORDER) {
      state = reduceHistory({ ...state, elapsed: 0 }, { type: "press", index: 4 + idx });
    }
    expect(state.status).toBe("solved");

    const seqRegex = new RegExp(expectedGridSequence.join(".*"));
    for (const [label, tiers] of [
      ["dag:hint_11_1907_camera_obscura", dagHints("hint_11_1907_camera_obscura")],
      ["nate_p11_obscura", phoneHints("nate_p11_obscura")],
      ["cousins_p11_1907_camera_obscura", phoneHints("cousins_p11_1907_camera_obscura")],
    ] as const) {
      expect(tiers[2], label).toContain("258");
      expect(tiers[2], label).toContain("+380");
      expect(tiers[2], label).toContain("-190");
      expect(tiers[2], label).toMatch(seqRegex);
    }
  });

  it("Puzzle 20 (Wayfarer LiDAR forensics): hints match 50% threshold (45–75% band) and timestamps 00:04:19.0, 00:04:21.0, 00:04:23.0", () => {
    const timestamps = LIDAR_EVIDENCE.map((ev) => {
      const f = lidarFrame(ev.frame, "master");
      return `00:04:${(18 + f * 0.1).toFixed(1).padStart(4, "0")}`;
    });
    expect(timestamps).toEqual(["00:04:19.0", "00:04:21.0", "00:04:23.0"]);

    let state = { ...initialLidar(), lidar: true, threshold: 50 };
    LIDAR_EVIDENCE.forEach((ev, idx) => {
      state = tagLidar({ ...state, frame: lidarFrame(ev.frame, "master") }, idx);
    });
    expect(state.tagged).toEqual([0, 1, 2]);

    for (const [label, tiers] of [
      ["dag:hint_20_wayfarer_lidar", dagHints("hint_20_wayfarer_lidar")],
      ["dad_p20_lidar", phoneHints("dad_p20_lidar")],
      ["cousins_p20_wayfarer_lidar", phoneHints("cousins_p20_wayfarer_lidar")],
    ] as const) {
      const joined = tiers.join(" ");
      expect(tiers[2], label).toContain("50%");
      for (const ts of timestamps) {
        expect(tiers[2], label).toContain(ts);
      }
      expect(joined, label).not.toMatch(/\b62%\b|00:04:18(?!\.)/);
    }
  });
});

describe("Defect 3 — Model-derived hint invariants across the remaining puzzle sweep", () => {
  it("Puzzle 01 (Victorian fuse box): hints match 110V two-riser layout (20A Riser A = 18A, 30A Riser B = 25A)", () => {
    expect(SUPPLY_VOLTS).toBe(110);
    expect(FUSE_RATING.f20).toBe(20);
    expect(FUSE_RATING.f30).toBe(30);
    const riserAAmps = loadAmps("sconces") + loadAmps("chandelier");
    const riserBAmps = loadAmps("motor") + loadAmps("brake") + loadAmps("hall");
    expect(riserAAmps).toBe(18);
    expect(riserBAmps).toBe(25);
    expect(LOADS.motor.watts).toBe(1650);

    let s = fuseBoxLogic.create("amateur");
    for (const a of fuseBoxLogic.solution!("amateur")) s = fuseBoxLogic.reduce(s, a);
    expect(s.status).toBe("solved");

    for (const [label, tiers] of [
      ["dag:hint_01_victorian_fuse_box", dagHints("hint_01_victorian_fuse_box")],
      ["cousins_p01_fuse_box", phoneHints("cousins_p01_fuse_box")],
    ] as const) {
      const joined = tiers.join(" ");
      expect(tiers[2], label).toMatch(/20A.*Riser A/i);
      expect(tiers[2], label).toContain(`${riserAAmps}`);
      expect(tiers[2], label).toMatch(/30A.*Riser B/i);
      expect(tiers[2], label).toContain(`${riserBAmps}`);
      expect(joined, label).not.toMatch(/Branch C|Branch D|garden feeder|all five copper knife switches upward/i);
    }
  });

  it("Puzzle 02 (Substation sheave tensioner): hints match #151-F/#217-F/#305-F -> #402-DC, pulleys A/C/E (2.9x), and 5,000 lb counterweight -> 14,500 lbs", () => {
    expect(RELAYS.main.wire).toBe("#402-DC");
    const effectiveMultiplier = 1 + PULLEY_RATIO.A + PULLEY_RATIO.C + PULLEY_RATIO.E;
    expect(effectiveMultiplier).toBeCloseTo(2.9, 5);
    const neededCounterweight = Math.round(TARGET_TENSION_LBS / effectiveMultiplier);
    expect(neededCounterweight).toBe(5000);

    let s = substationLogic.create("amateur");
    for (const a of substationLogic.solution!("amateur")) s = substationLogic.reduce(s, a);
    expect(s.status).toBe("solved");
    expect(tensionLbs(s)).toBe(TARGET_TENSION_LBS);

    for (const [label, tiers] of [
      ["dag:hint_02_substation_sheave", dagHints("hint_02_substation_sheave")],
      ["cousins_p02_substation_sheave", phoneHints("cousins_p02_substation_sheave")],
    ] as const) {
      const joined = tiers.join(" ");
      expect(joined, label).toContain("#402-DC");
      expect(tiers[2], label).toMatch(/A,\s*C,\s*and E/);
      expect(tiers[2], label).toContain("5,000 lbs");
      expect(tiers[2], label).toContain("14,500 lbs");
      expect(joined, label).not.toMatch(/#118-GND is green|ground-fault shunt glows green/i);
    }
  });

  it("Puzzle 03 (Cable car bell rhythm): hints match all 4 signal stroke sequences", () => {
    const patterns = signalsFor("amateur").map((sig) =>
      sig.beats.map((b) => (b.kind === "ding" ? "Tap" : "Hold-release")).join(", "),
    );
    expect(patterns).toEqual([
      "Tap, Tap",
      "Hold-release, Tap, Tap",
      "Tap, Tap, Hold-release, Tap",
      "Tap, Hold-release, Tap, Tap",
    ]);

    const [, , t3] = phoneHints("cousins_p03_cable_bell_rhythm");
    for (const pattern of patterns) {
      expect(t3).toContain(pattern);
    }
  });

  it("Puzzle 04 (1907 Edison dynamo): hints match brush neutrals (+1, -2), governors 11, fields 29, and 115V target", () => {
    expect(BRUSH_NEUTRAL).toEqual({ a: 1, b: -2 });
    expect(TARGET_VOLTS).toBe(115);

    let s = dynamoBalancerLogic.create("amateur");
    for (const a of dynamoBalancerLogic.solution!("amateur")) s = dynamoBalancerLogic.reduce(s, a);
    expect(s.status).toBe("solved");
    expect(inBand(s, "a")).toBe(true);
    expect(inBand(s, "b")).toBe(true);
    expect(Math.abs(voltsOf(s, "a") - TARGET_VOLTS)).toBeLessThanOrEqual(bandVolts("master"));
    expect(Math.abs(voltsOf(s, "b") - TARGET_VOLTS)).toBeLessThanOrEqual(bandVolts("master"));
    expect(s.trims.a).toEqual({ governor: 11, field: 29, brush: BRUSH_NEUTRAL.a });
    expect(s.trims.b).toEqual({ governor: 11, field: 29, brush: BRUSH_NEUTRAL.b });

    const [, , t3] = phoneHints("cousins_p04_1907_edison_dynamo");
    expect(t3).toContain("+1 degree");
    expect(t3).toContain("-2 degrees");
    expect(t3).toContain("11");
    expect(t3).toContain("29");
    expect(t3).toContain("115V");
    expect(t3).not.toMatch(/Notch 3|Notch 4|\+2 degrees neutral/i);
  });

  it("Puzzle 05 (Keynote searchlights): hints match column pairs I & VI, II & IV, III & V and wheel detents 4, 1, 3, 5", () => {
    const colsFor = (pigment: (typeof COLUMN_TARGETS)[number]) =>
      COLUMN_TARGETS.flatMap((t, idx) => (t === pigment ? [COLUMN_NUMERALS[idx]!] : []));
    expect(colsFor("terra_cotta_dawn")).toEqual(["I", "VI"]);
    expect(colsFor("gilded_ivory")).toEqual(["II", "IV"]);
    expect(colsFor("lagoon_violet")).toEqual(["III", "V"]);

    const solvedState = { ...searchlightLogic.create("amateur"), wheels: SOLVED_WHEELS };
    expect(matchedCount(solvedState)).toBe(6);

    for (const [label, tiers] of [
      ["nate_p05_searchlight", phoneHints("nate_p05_searchlight")],
      ["cousins_p05_keynote_rgb_searchlight", phoneHints("cousins_p05_keynote_rgb_searchlight")],
    ] as const) {
      expect(tiers[2], label).toMatch(/Columns I and VI.*Terra Cotta Dawn/i);
      expect(tiers[2], label).toMatch(/Columns II and IV.*Gilded Ivory/i);
      expect(tiers[2], label).toMatch(/Columns III and V.*Lagoon Violet/i);
      expect(tiers[2], label).toMatch(
        new RegExp(
          `Red ${SOLVED_WHEELS.red}.*Amber ${SOLVED_WHEELS.amber}.*Emerald ${SOLVED_WHEELS.emerald}.*Cobalt ${SOLVED_WHEELS.cobalt}`,
          "i",
        ),
      );
      expect(tiers.join(" "), label).not.toMatch(/Columns I and IV|Columns II and V|Columns III and VI/i);
    }
  });

  it("Puzzle 06 (Alcatraz powerhouse manifold): hints match 100–120 PSI (±4 PSI) band and real knife switches", () => {
    expect([WORKING_MIN, WORKING_MAX, BALANCE_TOLERANCE]).toEqual([100, 120, 4]);
    const closedNames = Object.entries(ROUTE_WANTS_CLOSED)
      .filter(([, closed]) => closed)
      .map(([id]) => SWITCH_NAME[id as keyof typeof SWITCH_NAME]);
    expect(closedNames).toEqual(["Diesel Aux", "Exciter", "Citadel 1859"]);

    const [, t2, t3] = phoneHints("cousins_p06_alcatraz_powerhouse");
    expect(t3).toContain(`${WORKING_MIN} and ${WORKING_MAX} PSI`);
    expect(t3).toContain(`${BALANCE_TOLERANCE} PSI`);
    for (const sw of closedNames) {
      expect(t3).toContain(sw);
    }
    expect(t3).toContain("Laundry");
    expect(`${t2} ${t3}`).not.toMatch(/Condensate Bleed|Aux-1|Tie-B|Cellhouse-Main/i);
  });

  it("Puzzle 08 & 09 (Foghorn rangefinder & Columbiad sight): hints match 1.38s / 2.98s / 1.36s delays and clockwise 312° NW / +7.5°", () => {
    const delays = HORN_SAMPLES.map((h) => h.delay / 1000);
    expect(delays[0]!.toFixed(2)).toBe("1.38");
    expect(delays[1]!.toFixed(2)).toBe("2.98");
    expect(delays[2]!.toFixed(2)).toBe("1.36");

    let fogState = initialHistory(8, "amateur");
    HORN_SAMPLES.forEach((sample, idx) => {
      fogState = { ...fogState, values: [idx, idx, 312, ...fogState.values.slice(3)], running: false };
      fogState = reduceHistory(fogState, { type: "press", index: 3 });
      fogState = reduceHistory({ ...fogState, elapsed: sample.delay }, { type: "press", index: 3 });
    });
    const pos = rangePosition(fogState);
    expect(Math.round(pos!.bearing)).toBe(312);
    fogState = reduceHistory(fogState, { type: "press", index: 4 });
    expect(fogState.status).toBe("solved");

    const [p08t1, , p08t3] = phoneHints("cousins_p08_foghorn_rangefinder");
    expect(p08t1).toContain("1,105");
    expect(p08t3).toContain("1.38-second");
    expect(p08t3).toContain("2.98-second");
    expect(p08t3).toContain("1.36-second");
    expect(p08t3).not.toMatch(/2\.40-second|3\.85-second/);

    let cannon9 = initialHistory(9, "amateur");
    for (let step = 0; step < 12; step += 1) {
      cannon9 = reduceHistory(cannon9, { type: "turn", index: 0, delta: 1 });
    }
    expect(cannon9.values[0]).toBe(312);
    const [, , p09t3] = phoneHints("cousins_p09_columbiad_sight");
    expect(p09t3).toMatch(/clockwise.*312°\s*NW.*\+7\.5°/i);
    expect(p09t3).not.toMatch(/counterclockwise/i);
  });

  it("Puzzle 10, 12 & 13 (Magazine escape, Whispering Rotunda & Assay Triad Vault): hints match ringbolt order, cardinal N/E/S/W plinths, and Slug F", () => {
    // Puzzle 10
    const p10 = phoneHints("cousins_p10_magazine_escape").join(" ");
    expect(p10).toMatch(/ringbolt/i);
    expect(p10).not.toMatch(/pintle/i);

    // Puzzle 12: slots [0, 2, 4, 6] out of [N, NE, E, SE, S, SW, W, NW] = North, East, South, West
    let rotunda = initialHistory(12, "amateur");
    rotunda = { ...rotunda, values: [0, -1, 1, -1, 2, -1, 3, -1] };
    rotunda = reduceHistory(rotunda, { type: "press", index: 12 });
    expect(rotunda.status).toBe("solved");
    for (const [label, tiers] of [
      ["dag:hint_12_whispering_rotunda", dagHints("hint_12_whispering_rotunda")],
      ["nate_p12_rotunda", phoneHints("nate_p12_rotunda")],
      ["cousins_p12_whispering_rotunda_resonance", phoneHints("cousins_p12_whispering_rotunda_resonance")],
    ] as const) {
      expect(tiers[2], label).toMatch(/C4.*North.*E4.*East.*G4.*South.*C5.*West/i);
      expect(tiers.join(" "), label).not.toMatch(/Plinth II|Plinth IV|Plinth VI|Plinth VIII/i);
    }

    // Puzzle 13: counterfeit index 5 = Slug F (7.5 mL vs 4.8 mL, dry mass 83.5 g)
    const fakeIndex = SLUG_VOLUMES.findIndex((v) => v !== 4.8);
    expect(fakeIndex).toBe(5);
    const fakeLabel = `Slug ${String.fromCharCode(65 + fakeIndex)}`;
    expect(fakeLabel).toBe("Slug F");
    expect(SLUG_MASS).toBe(83.5);
    const p13 = phoneHints("cousins_p13_assay_triad_vault");
    expect(p13[2]).toContain(fakeLabel);
    expect(p13[2]).toContain("7.5");
    expect(p13[2]).toContain("4.8");
    expect(p13.join(" ")).not.toContain("Slug #6");
  });

  it("Puzzle 14, 15, 16, 17, 18 & 22: hints match single-boule stations, 90° wedges, 12+5+2=19 lb weights, 0 ft West Pool + cave latch, 57° prism + 2 records, and 9/10/11 kHz seams", () => {
    // Puzzle 14
    expect(STATION_IDS).not.toContain("ice");
    expect(WHISKS_NEEDED).toBe(3);
    expect(STREAK_TO_WIN).toBe(5);
    const p14 = phoneHints("cousins_p14_chowder_rush").join(" ");
    expect(p14).toMatch(/one sourdough boule/i);
    expect(p14).toMatch(/three/i);
    expect(p14).not.toMatch(/two hollowed sourdough boules|tap Ice|nitro cold-brew splash on top/i);

    // Puzzle 15
    const sunburstSlot = SLOTS.find((slot) => slot.shape === "sunburst")!;
    const wedgeSlots = SLOTS.filter((slot) => slot.shape === "wedge");
    expect(REFERENCE_COLORS[sunburstSlot.id]).toBe("amber");
    expect(wedgeSlots.map((slot) => REFERENCE_COLORS[slot.id])).toEqual([
      "ruby",
      "emerald",
      "ruby",
    ]);
    const p15 = phoneHints("cousins_p15_stained_glass");
    expect(p15[2]).toMatch(/90-degree/);
    expect(p15[2]).toMatch(/Ruby,\s*Emerald,\s*and Ruby/i);
    expect(p15.join(" ")).not.toMatch(/rotate it 180 degrees|Ruby–Amber–Emerald/i);

    // Puzzle 16
    expect(VALVE_TARGETS).toEqual([45, 135, 270]);
    expect(CAR_LB).toBe(36);
    expect(COUNTERWEIGHT_LB).toBe(55);
    expect(BALANCE_LB).toBe(19);
    expect(WEIGHT_LB.w12 + WEIGHT_LB.w5 + WEIGHT_LB.w2).toBe(BALANCE_LB);
    for (const [label, tiers] of [
      ["dag:hint_16_wainscot_passage", dagHints("hint_16_wainscot_passage")],
      ["cousins_p16_wainscot_passage", phoneHints("cousins_p16_wainscot_passage")],
    ] as const) {
      expect(tiers[2], label).toContain("19");
      expect(tiers.join(" "), label).not.toMatch(/42 pounds|20-pound|15-pound|7-pound/i);
    }

    // Puzzle 17
    expect(GOAL_FT).toBe(1.5);
    let sluice = sutroSluiceLogic.create("amateur");
    const sol17 = sutroSluiceLogic.solution!("amateur");
    expect(sol17.at(-1)).toEqual({ type: "release_latch" });
    sluice = sutroSluiceLogic.reduce(sluice, sol17[0]!);
    sluice = sutroSluiceLogic.reduce(sluice, sol17[1]!);
    expect(sluice.levels.west).toBe(0);
    for (const [label, tiers] of [
      ["dag:hint_17_sutro_sluice", dagHints("hint_17_sutro_sluice")],
      ["nate_p17_sutro", phoneHints("nate_p17_sutro")],
      ["cousins_p17_sutro_sluice", phoneHints("cousins_p17_sutro_sluice")],
    ] as const) {
      expect(tiers[2], label).toMatch(/cave latch/i);
      expect(tiers.join(" "), label).not.toContain("0.5 ft");
    }

    // Puzzle 18
    expect(PRISM_TARGET_DEG).toBe(57);
    expect(CONTRADICTION).toEqual(["quake_1906", "fire_1907"]);
    expect(CAM_TRAIN.map((g) => GEAR_TEETH[g])).toEqual([17, 11, 23, 13, 19]);
    for (const [label, tiers] of [
      ["dag:hint_18_hacked_oracle", dagHints("hint_18_hacked_oracle")],
      ["cousins_p18_hacked_golden_gate_oracle", phoneHints("cousins_p18_hacked_golden_gate_oracle")],
    ] as const) {
      expect(tiers[2], label).toContain(String(PRISM_TARGET_DEG));
      expect(tiers[2], label).toMatch(/17.*11.*23.*13.*19/);
      expect(tiers.join(" "), label).not.toMatch(/45 degrees|Archive Epoch: 1907-09-08/i);
    }

    // Puzzle 22
    expect(SEAMS).toEqual([
      { time: 1.2, hz: 9000 },
      { time: 2.8, hz: 10000 },
      { time: 4.4, hz: 11000 },
    ]);
    const correctProfileIdx = PROFILES.findIndex((p) => p.name === "Presidio Battery Overlook");
    expect(correctProfileIdx).toBe(1);
    let spec = initialSpectral();
    for (const seam of SEAMS) {
      spec = tagSeam({ ...spec, time: seam.time, hz: seam.hz });
    }
    spec = matchProfile({ ...spec, gain: 24, notch: 200, profile: correctProfileIdx });
    expect(spec.solved).toBe(true);
    for (const [label, tiers] of [
      ["dag:hint_22_deepfake_spectrogram", dagHints("hint_22_deepfake_spectrogram")],
      ["cousins_p22_deepfake_spectrogram", phoneHints("cousins_p22_deepfake_spectrogram")],
    ] as const) {
      expect(tiers[2], label).toContain("1.2s");
      expect(tiers[2], label).toContain("2.8s");
      expect(tiers[2], label).toContain("4.4s");
      expect(tiers[2], label).toContain("+24 dB");
      expect(tiers[2], label).toContain("200 Hz");
      expect(tiers[2], label).toContain("Presidio Battery Overlook");
      expect(tiers.join(" "), label).not.toMatch(/1\.18s|3\.62s|6\.05s|1\.9-second breath pause/i);
    }
  });
});
