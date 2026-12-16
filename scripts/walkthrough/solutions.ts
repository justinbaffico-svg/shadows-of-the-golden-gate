/**
 * Spoiler text for the 24 puzzles, built from the puzzle logic and model constants so a rule
 * change shows up as a changed walkthrough. Names are `{{...}}` tokens, resolved by the caller.
 */
import type { PuzzleId } from "../../src/contracts/puzzles.js";
import { replay } from "../../src/puzzles/catA_electrical/kit/machine.js";
import { CAT_A_ELECTRICAL_LOGIC } from "../../src/puzzles/catA_electrical/logic-index.js";
import { FUSE_RATING, LOADS, LOAD_IDS, fuseBoxLogic } from "../../src/puzzles/catA_electrical/puzzle_01_victorian_fuse_box/logic.js";
import { TARGET_TENSION_LBS, RELAYS, relayBoardOrder } from "../../src/puzzles/catA_electrical/puzzle_02_substation_sheave_tensioner/logic.js";
import { signalsFor } from "../../src/puzzles/catA_electrical/puzzle_03_cable_car_bell_rhythm/logic.js";
import { BRUSH_NEUTRAL, TARGET_VOLTS, dynamoBalancerLogic } from "../../src/puzzles/catA_electrical/puzzle_04_1907_edison_dynamo_balancer/logic.js";
import { PROJECTORS, PROJECTOR_IDS, SOLVED_WHEELS } from "../../src/puzzles/catA_electrical/puzzle_05_keynote_rgb_searchlight/logic.js";
import { SWITCH_IDS, SWITCH_NAME, ROUTE_WANTS_CLOSED, powerhouseLogic } from "../../src/puzzles/catA_electrical/puzzle_06_alcatraz_powerhouse_manifold/logic.js";
import { CAT_C_CITY1_LOGIC } from "../../src/puzzles/catC_city1/logic-index.js";
import { STREAK_TO_WIN, TOASTED_MS, DARK_MS, WHISKS_NEEDED } from "../../src/puzzles/catC_city1/puzzle_14_pier43_chowder_matcha_rush/logic.js";
import { REFERENCE_COLORS } from "../../src/puzzles/catC_city1/puzzle_15_stained_glass_transom/logic.js";
import { VALVE_NAMES, VALVE_TARGETS, WEIGHT_LB, passageLogic } from "../../src/puzzles/catC_city1/puzzle_16_gas_sconce_dumbwaiter_passage/logic.js";
import { GATES as SLUICE_GATES, GOAL_FT, sutroSluiceLogic } from "../../src/puzzles/catC_city1/puzzle_17_sutro_tide_sluice_wheel/logic.js";
import { CAM_TRAIN, CONTRADICTION, GEAR_TEETH, PRISM_TARGET_DEG, TOKENS } from "../../src/puzzles/catC_city1/puzzle_18_hacked_golden_gate_oracle/logic.js";
import { COASTAL_GRID, FLASH_ORDER, HORN_SAMPLES, SLUG_MASS, SLUG_VOLUMES, initialHistory } from "../../src/puzzles/catB_history/model.js";
import { AIS_SEGMENTS, RSSI_STATIONS, knots } from "../../src/puzzles/catC_tech2/puzzle_19_ais_transponder_spoof_trace/model.js";
import { LIDAR_EVIDENCE } from "../../src/puzzles/catC_tech2/puzzle_20_wayfarer_lidar_forensics/model.js";
import { WATCH_ENTRIES, watchHour } from "../../src/puzzles/catC_tech2/puzzle_21_clipper_ship_safe/model.js";
import { PROFILES, SEAMS } from "../../src/puzzles/catC_tech2/puzzle_22_deepfake_foghorn_spectrogram/model.js";
import { GATES, PACKET_CHECKSUMS, firewallBudget, truthWord } from "../../src/puzzles/catC_tech2/puzzle_23_pythia_tensor_firewall/model.js";

/** Fails the build if a published move script stops solving its puzzle. */
function assertSolves(puzzleId: PuzzleId): void {
  const logic = { ...CAT_A_ELECTRICAL_LOGIC, ...CAT_C_CITY1_LOGIC }[puzzleId as never] as typeof fuseBoxLogic | undefined;
  if (!logic) return;
  for (const mode of ["amateur", "master"] as const) {
    if (replay(logic, mode).status !== "solved") throw new Error(`${puzzleId} solution script no longer solves on ${mode}`);
  }
}

const num = (value: number) => value.toLocaleString("en-US");

const SOLUTIONS: Readonly<Record<PuzzleId, () => readonly string[]>> = {
  puzzle_01_victorian_fuse_box: () => {
    const done = replay(fuseBoxLogic, "amateur");
    const on = (riser: "a" | "b") => LOAD_IDS.filter((load) => done.throws[load] === riser).map((load) => LOADS[load].name);
    return [
      `Put the ${FUSE_RATING[done.sockets.riser_a]}A fuse in Riser A and the ${FUSE_RATING[done.sockets.riser_b]}A fuse in Riser B.`,
      `Riser A (switch up): ${on("a").join(", ")}.`,
      `Riser B (switch down): ${on("b").join(", ")}.`,
      "A blown fuse is not fatal. Tap it to re-thread it.",
    ];
  },
  puzzle_02_substation_sheave_tensioner: () => [
    "Part 1: open Feeder I, then II, then III, and the Main Disconnect LAST.",
    `Master wire numbers, left to right on the board: ${relayBoardOrder("master").map((id) => `${RELAYS[id].wire} (${RELAYS[id].name})`).join(", ")}.`,
    "Opening Main early is the hazard (it rewinds).",
    `Part 2: rope on idlers A, C and E only. Raise the counterweight to 5,000 lb (${num(TARGET_TENSION_LBS)} lb tension). Throw the clutch.`,
  ],
  puzzle_03_cable_car_bell_rhythm: () => [
    "Tap the cord for DING. Hold, then release, for CLANG-CLANG.",
    ...signalsFor("amateur").map((signal, i) => {
      const strokes = signal.beats.map((beat) => (beat.kind === "ding" ? "tap" : "hold")).join(", ");
      return `Signal ${i + 1}: ${strokes}.`;
    }),
    "Copy the mechanic's timing. A miss just replays the signal.",
  ],
  puzzle_04_1907_edison_dynamo_balancer: () => {
    const done = replay(dynamoBalancerLogic, "amateur");
    return [
      "Seat the carbon brushes in Dynamo B.",
      `Brush rocker: Dynamo A to ${BRUSH_NEUTRAL.a}, Dynamo B to ${BRUSH_NEUTRAL.b} (sparking stops).`,
      `Both machines: governor ${done.trims.a.governor}, field ${done.trims.a.field}.`,
      `Throw the paralleling switch while both needles sit near ${TARGET_VOLTS} V. A kick-out is just a retry.`,
    ];
  },
  puzzle_05_keynote_rgb_searchlight: () => [
    "Every gobo starts on its home mark (detent 0). Click each clockwise to:",
    `${PROJECTOR_IDS.map((id) => `${PROJECTORS[id].plate} ${SOLVED_WHEELS[id]}`).join(", ")}.`,
  ],
  puzzle_06_alcatraz_powerhouse_manifold: () => {
    const amateur = replay(powerhouseLogic, "amateur").pressure;
    const master = replay(powerhouseLogic, "master").pressure;
    const closed = SWITCH_IDS.filter((id) => ROUTE_WANTS_CLOSED[id]).map((id) => SWITCH_NAME[id]);
    const open = SWITCH_IDS.filter((id) => !ROUTE_WANTS_CLOSED[id]).map((id) => SWITCH_NAME[id]);
    return [
      "Seat the 400A cartridge fuse.",
      `Amateur steam: close Line A valve 2 turns, open Line B valve 4 turns (${amateur.a} / ${amateur.b} psi).`,
      `Master steam: open Crossover 6 turns, then Line A 1, Line B 1 (${master.a} / ${master.b} psi).`,
      `Close ${closed.join(", ")}. Leave ${open.join(" and ")} open.`,
      "Laundry and Diesel are rusted: pull each twice.",
      "Press the synchroscope button as the needle crosses 12 o'clock.",
    ];
  },
  puzzle_07_presidio_wigwag_cipher: () => [
    "Put the three torn tapes in order by paper grain: left edge, center, right edge.",
    `They start in the order ${initialHistory(7, "amateur").values.slice(0, 3).map((v) => ["left", "center", "right"][v]).join(", ")}. Tap two to swap them.`,
    "Turn the inner ring 6 teeth ahead of the outer ring (outer A lines up with inner G).",
    "Press the brass reading latch. It reads BASTION-SOUTH-TIER.",
  ],
  puzzle_08_foghorn_acoustic_rangefinder: () => [
    "Do this once for each of the 3 horns:",
    "Set signal drum and resonator to the same station. Start on the beacon, stop on the echo peak.",
    ...HORN_SAMPLES.map((horn, i) => `Horn ${i + 1}, ${horn.station}: echo at ${(horn.delay / 1000).toFixed(2)} s.`),
    "Turn the chart bearing to 312 degrees and clamp the sightline.",
  ],
  puzzle_09_columbiad_cannon_sight: () => [
    "Turn the traverse vernier to 312.",
    "Seat BOTH oak quoins (5 degree and 2.5 degree).",
    "Peer through the bore-sight.",
  ],
  puzzle_10_powder_magazine_escape: () => [
    "Timed (3 min Amateur, 90 s Master). Press \"Engage escape\" to start.",
    "In order: Bind cap wire, Seat ramrod, Hook ringbolt, Suspend shot canister.",
    "Pull the counterweight cord 6 times, pausing a beat between pulls.",
    "Do not press \"Release suspended canister\".",
  ],
  puzzle_11_1907_camera_obscura_alignment: () => [
    "Roof mirror 258. Upper meniscus +380 mm. Lower meniscus -190 mm.",
    "Press \"Open cutter shutter\".",
    `Press one pin per flash, in this order: ${FLASH_ORDER.map((i) => COASTAL_GRID[i]).join(", ")}.`,
  ],
  puzzle_12_whispering_rotunda_resonance: () => [
    "Pick a chime, then a plinth:",
    "C4 on North, E4 on East, G4 on South, C5 on West. Leave the diagonals empty.",
    "Strike the master chime.",
  ],
  puzzle_13_assay_balance_triad_vault: () => {
    const fake = SLUG_VOLUMES.findIndex((volume) => Math.abs(SLUG_MASS / volume - 17.4) >= 0.1);
    const letter = String.fromCharCode("A".charCodeAt(0) + fake);
    return [
      "Timed (tide). Press \"Open outer bezel\" to start.",
      "For every slug: select, weigh, immerse.",
      `Slug ${letter} is the fake: press Return to tray. Seat the other 7 in the cradle.`,
      "Then the rings: Bastion 2 clicks back, Sea-Cliff 2 clicks back, Sentinel 3 clicks back (all read 0).",
      `Seating slug ${letter} is the hazard (it rewinds).`,
    ];
  },
  puzzle_14_pier43_chowder_matcha_rush: () => [
    `No fixed answer: send ${STREAK_TO_WIN} correct trays in a row.`,
    "Soup: Boule bin, Hollow, Toaster, then Toaster again to pull it, soup, extras, Serve.",
    `Pull toast after about ${(TOASTED_MS / 1000).toFixed(1)} s (extra dark: about ${(DARK_MS / 1000).toFixed(1)} s).`,
    "Crab: press Crab twice, extras, Serve.",
    `Matcha: Matcha, Whisk ${WHISKS_NEEDED} times, oat milk and syrup as ordered. Cold brew: Nitro tap.`,
    "\"Start over\" clears a wrong tray.",
  ],
  puzzle_15_stained_glass_transom: () => {
    const row = (prefix: string, count: number) =>
      Array.from({ length: count }, (_, i) => REFERENCE_COLORS[`${prefix}_${i}`]).join(", ");
    return [
      "Rotate each shard square, then set it. Read each ring left to right.",
      `Rosette (center): ${REFERENCE_COLORS.sun}.`,
      `Inner wedges: ${row("wedge", 3)}.`,
      `Middle panes: ${row("pane", 7)}.`,
      `Outer arch: ${row("arch", 7)}.`,
      `Corners: left ${REFERENCE_COLORS.spandrel_l}, right ${REFERENCE_COLORS.spandrel_r}.`,
    ];
  },
  puzzle_16_gas_sconce_dumbwaiter_passage: () => {
    const done = replay(passageLogic, "amateur");
    return [
      `Gas keys (0 = pointing up): ${VALVE_NAMES.map((name, i) => `${name} ${VALVE_TARGETS[i]}`).join(", ")} degrees. Each click is 15.`,
      `Dumbwaiter shelf: the ${done.shelf.map((weight) => WEIGHT_LB[weight]).join(", ")} lb weights only.`,
      "Pull the hoist rope.",
    ];
  },
  puzzle_17_sutro_tide_sluice_wheel: () => [
    "Fit the valve wheel on Gate IV.",
    `Open Gate ${SLUICE_GATES.g4.numeral}, then Gate ${SLUICE_GATES.g2.numeral}, then Gate ${SLUICE_GATES.g3.numeral}. Then shut Gate ${SLUICE_GATES.g4.numeral}.`,
    `Release the cave latch (water must be under ${GOAL_FT} ft).`,
    `Replays to a drained cave in ${replay(sutroSluiceLogic, "amateur").moves} cranks.`,
  ],
  puzzle_18_hacked_golden_gate_oracle: () => [
    `Lock 1: turn the prism to ${PRISM_TARGET_DEG} degrees (watch the pinhole glint) and clamp it.`,
    `Lock 2: feed the two records that clash: "${TOKENS[CONTRADICTION[0]].record}" and "${TOKENS[CONTRADICTION[1]].record}"`,
    `Lock 3: gears on spindles I to V by tooth count: ${CAM_TRAIN.map((gear) => GEAR_TEETH[gear]).join(", ")}. Turn the crank.`,
  ],
  puzzle_19_ais_transponder_spoof_trace: () => {
    const bad = AIS_SEGMENTS.findIndex((segment) => knots(segment) > 18);
    return [
      `Set the AIS timeline to ${bad + 1}/3 and pin that trace (${AIS_SEGMENTS[bad]!.from} is the impossible one).`,
      `Master only: Calculated knots ${Math.round(knots(AIS_SEGMENTS[bad]!))}.`,
      `Receiver circles: ${RSSI_STATIONS.map((station) => `${station.label.replace(" receiver", "")} ${station.r}`).join(", ")}.`,
      "Divider pin: X 50, Y 65.",
    ];
  },
  puzzle_20_wayfarer_lidar_forensics: () => [
    "Switch the view to LiDAR depth. Intensity threshold 50%.",
    `Acquisition frame 10, tag "${LIDAR_EVIDENCE[0].label}".`,
    `Frame 30, tag "${LIDAR_EVIDENCE[1].label}".`,
    `Frame 50, tag "${LIDAR_EVIDENCE[2].label}".`,
  ],
  puzzle_21_clipper_ship_safe: () => [
    "The dial has 24 marks. Turn, then seat the tumbler, three times:",
    ...WATCH_ENTRIES.map((entry, i) => `${i + 1}. Turn ${entry.direction < 0 ? "LEFT" : "RIGHT"} to ${watchHour(entry)}, seat.`),
    "A wrong seat resets the lock. Nothing breaks.",
  ],
  puzzle_22_deepfake_foghorn_spectrogram: () => [
    `Tag 3 seams (tape time / frequency): ${SEAMS.map((seam) => `${seam.time} s / ${num(seam.hz)} Hz`).join(", ")}.`,
    "Noise-floor gain +24 dB. Voice-rejection notch 200 Hz.",
    `Choose the "${PROFILES[1].name}" profile and run the match.`,
  ],
  puzzle_23_pythia_tensor_firewall: () => [
    "Set the five packet sockets to:",
    PACKET_CHECKSUMS.map((sum, i) => `${i + 1} ${GATES.find((gate) => truthWord(gate) === sum)}`).join(", ") + ".",
    `Turn each the shortest way. Moves allowed: ${firewallBudget("amateur")} Amateur, ${firewallBudget("master")} Master.`,
  ],
  puzzle_24_midnight_bay_radar_navigation: () => [
    "Press \"Port −5°\" twice, then set the throttle to notch 4.",
    "Hold that course. Nudge 5 degrees only if you drift off the buoy line.",
    "Hitting a shoal, light or drone rewinds (Second Chance).",
  ],
};

export function puzzleSolution(puzzleId: PuzzleId): readonly string[] {
  assertSolves(puzzleId);
  return SOLUTIONS[puzzleId]();
}
