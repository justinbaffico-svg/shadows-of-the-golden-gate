import { PerspectiveCamera } from "three";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { PuzzleId } from "../../contracts/puzzles.js";
import type { ZoneId } from "../../contracts/zones.js";
import { CINEMATICS } from "../../data/cinematics/index.js";
import { InputManager } from "../../engine/input/index.js";
import { EngineRuntime } from "../../engine/runtime/EngineRuntime.js";
import { ZONE_SCENES } from "../../scenes/index.js";
import {
  createGameStore,
  createMemorySaveStorage,
  isHotspotEligible,
  settingsStore,
} from "../../state/index.js";
import { buildPlaytestProgress } from "../../state/playtest-cases.js";
import { PUSH_LIMIT_MS, SOLVED_HOLD_MS } from "./machine.js";
import { markPresentationSolved, presentationStore, setPresentationDriven } from "./store.js";

/**
 * Brief A1 definition of done 3 and 4 against the real runtime and story store: a puzzle opens
 * within 1.5 s on every route and in both nav modes, the camera returns to where it was, and
 * the render is never left held without a puzzle on screen.
 */

const FRAME_MS = 1000 / 60;
const CELLAR: ZoneId = "zone_1d_cellar_workshop";
const TRANSOM: PuzzleId = "puzzle_15_stained_glass_transom";
const TRANSOM_HOTSPOT = "hotspot_1d_puzzle_15_stained_glass_transom";

function harness(stopBefore: string, zoneId: ZoneId, navMode: "classic" | "free") {
  settingsStore.getState().update({ preferredNavMode: navMode, reduceMotion: false });
  const store = createGameStore({ services: { storage: createMemorySaveStorage() } });
  store.getState().newCase("amateur");
  store.getState().skipDialogue();
  const progress = buildPlaytestProgress(
    { id: stopBefore, title: stopBefore, description: "", stopBefore, zoneId, cameraNode: "", seenCinematics: [] },
    "amateur",
  );
  store.setState({ dialogue: null, transition: null, cinematic: null, bark: null, toasts: [], progress: { ...progress, zoneId } });
  const runtime = new EngineRuntime({
    store,
    input: new InputManager({ getGamepads: () => [] }),
    hud: { moveFocus: () => false, activate: () => false, clickAction: () => false, cursorTargets: () => [] },
    onFootstep: () => undefined,
  });
  const camera = new PerspectiveCamera(62, 1280 / 720, 0.08, 260);
  const rect = { left: 0, top: 0, width: 1280, height: 720 };
  let now = 1000;
  const violations: string[] = [];
  const frame = () => {
    now += FRAME_MS;
    runtime.frame(FRAME_MS / 1000, now, { camera, rect });
    camera.position.copy(runtime.controller.pose.eye);
    camera.quaternion.copy(runtime.controller.pose.quaternion);
    camera.updateMatrixWorld();
    // DoD 4: held only with a puzzle up, or inside the bounded solved hold.
    const shared = presentationStore.getState();
    if (shared.held && store.getState().activePuzzle === null) {
      const solvedAt = shared.solvedAtMs;
      if (solvedAt === null || now - solvedAt > SOLVED_HOLD_MS + FRAME_MS) {
        violations.push(`${shared.phase} held without a puzzle at ${now.toFixed(0)}`);
      }
    }
  };
  const until = (predicate: () => boolean, limit = 600): number => {
    for (let i = 0; i < limit; i += 1) {
      if (predicate()) return now;
      frame();
    }
    throw new Error(`timed out in ${runtime.presentationState.phase}, rig ${runtime.controller.state}`);
  };
  const phase = () => runtime.presentationState.phase;
  for (let i = 0; i < 5; i += 1) frame();
  return { store, runtime, frame, until, phase, violations, now: () => now };
}

function hotspot(zoneId: ZoneId, hotspotId: string) {
  return ZONE_SCENES[zoneId]!.hotspots.find((entry) => entry.hotspotId === hotspotId)!;
}

beforeEach(() => setPresentationDriven(true));
afterEach(() => {
  setPresentationDriven(false);
  settingsStore.getState().reset();
});

describe("tier A presentation in the runtime", () => {
  for (const navMode of ["classic", "free"] as const) {
    it(`opens from its hotspot within 1.5 s and returns the camera exactly (${navMode})`, () => {
      const t = harness("act1_puzzle_15_stained_glass_chore", CELLAR, navMode);
      expect(t.runtime.controller.navMode).toBe(navMode);
      const before = { eye: t.runtime.controller.pose.eye.clone(), quaternion: t.runtime.controller.pose.quaternion.clone() };
      const spot = hotspot(CELLAR, TRANSOM_HOTSPOT);
      // What EngineRuntime.interact does for a puzzle hotspot.
      expect(t.store.getState().interactHotspot(spot)).toBe("puzzle");
      t.runtime.controller.beginInspection(spot.hotspotId);
      const openedAt = t.now();
      const settledAt = t.until(() => t.phase() === "settling");
      expect(settledAt - openedAt).toBeLessThanOrEqual(PUSH_LIMIT_MS);
      expect(t.runtime.controller.state).toBe("inspect");
      expect(presentationStore.getState().held).toBe(true);
      expect(presentationStore.getState().deviceRect).not.toBeNull();
      t.until(() => t.phase() === "open");

      // A6 in miniature: the camera does not move while the panel is up.
      const parked = t.runtime.controller.pose.eye.clone();
      for (let i = 0; i < 60; i += 1) t.frame();
      expect(t.runtime.controller.pose.eye.distanceTo(parked)).toBe(0);

      t.store.getState().closeActivePuzzle();
      t.until(() => t.phase() === "idle");
      expect(t.runtime.controller.state).toBe(navMode);
      // A7: back within 1 cm and 0.5 degrees.
      expect(t.runtime.controller.pose.eye.distanceTo(before.eye)).toBeLessThan(0.01);
      expect((t.runtime.controller.pose.quaternion.angleTo(before.quaternion) * 180) / Math.PI).toBeLessThan(0.5);
      expect(t.violations).toEqual([]);
    });

    it(`opens within 1.5 s when a dialogue opens it, and when a conversation holds the camera (${navMode})`, () => {
      const t = harness("act1_puzzle_15_stained_glass_chore", CELLAR, navMode);
      expect(t.store.getState().openPuzzle(TRANSOM)).toBe(true);
      const openedAt = t.now();
      expect(t.until(() => t.phase() === "settling") - openedAt).toBeLessThanOrEqual(PUSH_LIMIT_MS);
      expect(t.runtime.controller.inspectingHotspotId).toBe(TRANSOM_HOTSPOT);
      t.store.getState().closeActivePuzzle();
      t.until(() => t.phase() === "idle");

      // A conversation's close-up on another hotspot holds the camera when the puzzle opens.
      const other = ZONE_SCENES[CELLAR]!.hotspots.find(
        (entry) => entry.hotspotId !== TRANSOM_HOTSPOT && isHotspotEligible(t.store.getState().progress, entry),
      )!;
      // A bark stands in for the conversation: it holds the close-up until the puzzle replaces it.
      t.store.setState({ bark: { token: 1, barkId: "test_bark", line: {} as never } });
      expect(t.runtime.controller.beginInspection(other.hotspotId).ok).toBe(true);
      t.until(() => t.runtime.controller.state === "inspect");
      expect(t.runtime.controller.inspectingHotspotId).toBe(other.hotspotId);
      expect(t.store.getState().openPuzzle(TRANSOM)).toBe(true);
      const reopenedAt = t.now();
      expect(t.until(() => t.phase() === "settling") - reopenedAt).toBeLessThanOrEqual(PUSH_LIMIT_MS);
      expect(t.runtime.controller.inspectingHotspotId).toBe(TRANSOM_HOTSPOT);
      expect(t.violations).toEqual([]);
    });

    it(`opens at once when the device is elsewhere or the camera refuses (${navMode})`, () => {
      const t = harness("act1_puzzle_15_stained_glass_chore", "zone_1a_parlor", navMode);
      t.store.setState({ activePuzzle: { puzzleId: TRANSOM, sessionId: 9001, replay: true } });
      const openedAt = t.now();
      expect(t.until(() => t.phase() === "settling") - openedAt).toBeLessThanOrEqual(FRAME_MS + 1e-6);
      expect(presentationStore.getState().deviceRect).toBeNull();
      t.store.setState({ activePuzzle: null });
      t.until(() => t.phase() === "idle");

      // The fuse box hotspot is not eligible yet (no fuses): the rig refuses, the puzzle opens anyway.
      const cellar = harness("act1_puzzle_15_stained_glass_chore", CELLAR, navMode);
      expect(isHotspotEligible(cellar.store.getState().progress, hotspot(CELLAR, "hotspot_1d_puzzle_01_victorian_fuse_box"))).toBe(false);
      cellar.store.setState({ activePuzzle: { puzzleId: "puzzle_01_victorian_fuse_box", sessionId: 9002, replay: true } });
      const at = cellar.now();
      expect(cellar.until(() => cellar.phase() === "settling") - at).toBeLessThanOrEqual(PUSH_LIMIT_MS);
      expect(cellar.violations).toEqual([]);
    });
  }

  it("cuts the camera in and out under reduce motion", () => {
    const t = harness("act1_puzzle_15_stained_glass_chore", CELLAR, "free");
    settingsStore.getState().update({ reduceMotion: true });
    const before = t.runtime.controller.pose.eye.clone();
    const spot = hotspot(CELLAR, TRANSOM_HOTSPOT);
    expect(t.store.getState().interactHotspot(spot)).toBe("puzzle");
    t.runtime.controller.beginInspection(spot.hotspotId);
    t.frame();
    expect(t.runtime.controller.state).toBe("inspect");
    t.until(() => t.phase() === "open");
    t.store.getState().closeActivePuzzle();
    t.until(() => t.phase() === "returning");
    t.frame();
    expect(t.runtime.controller.state).toBe("free");
    expect(t.runtime.controller.pose.eye.distanceTo(before)).toBeLessThan(0.01);
    t.until(() => t.phase() === "idle", 3);
  });

  it("holds a solved result, then closes and returns", () => {
    const t = harness("act1_puzzle_15_stained_glass_chore", CELLAR, "free");
    expect(t.store.getState().openPuzzle(TRANSOM)).toBe(true);
    t.until(() => t.phase() === "open");
    const session = t.store.getState().activePuzzle!.sessionId;
    markPresentationSolved(session);
    t.store.getState().completeActivePuzzle();
    expect(t.store.getState().activePuzzle).toBeNull();
    const solvedAt = t.now();
    t.frame();
    expect(t.phase()).toBe("open");
    const closingAt = t.until(() => t.phase() === "closing");
    expect(closingAt - solvedAt).toBeGreaterThanOrEqual(SOLVED_HOLD_MS);
    t.until(() => t.phase() === "idle");
    expect(t.violations).toEqual([]);
  });

  describe("never leaves the render held without a puzzle", () => {
    function openTransom() {
      const t = harness("act1_puzzle_15_stained_glass_chore", CELLAR, "free");
      expect(t.store.getState().openPuzzle(TRANSOM)).toBe(true);
      t.until(() => t.phase() === "open");
      expect(presentationStore.getState().held).toBe(true);
      return t;
    }

    it("zone change", () => {
      const t = openTransom();
      t.store.setState({ activePuzzle: null, progress: { ...t.store.getState().progress, zoneId: "zone_1a_parlor" } });
      t.frame();
      expect(t.phase()).toBe("idle");
      expect(presentationStore.getState().held).toBe(false);
      expect(t.violations).toEqual([]);
    });

    it("save restore", () => {
      const t = openTransom();
      t.store.getState().saveSlot("slot_1");
      expect(t.store.getState().loadSlot("slot_1")).toBe(true);
      t.frame();
      expect(t.store.getState().activePuzzle).toBeNull();
      expect(t.phase()).toBe("idle");
      expect(presentationStore.getState().held).toBe(false);
      expect(t.violations).toEqual([]);
    });

    it("cinematic start", () => {
      const t = openTransom();
      t.store.getState().startCinematic(CINEMATICS[0]!);
      expect(t.store.getState().cinematic).not.toBeNull();
      t.frame();
      expect(t.phase()).toBe("idle");
      expect(presentationStore.getState().held).toBe(false);
      t.store.setState({ activePuzzle: null });
      for (let i = 0; i < 30; i += 1) t.frame();
      expect(t.violations).toEqual([]);
    });

    it("Second Chance", () => {
      const t = harness("act2_puzzle_10_magazine_escape", "zone_4b_powder_magazine", "free");
      expect(t.store.getState().openPuzzle("puzzle_10_powder_magazine_escape")).toBe(true);
      t.until(() => t.phase() === "open");
      t.store.getState().failActivePuzzle();
      expect(t.store.getState().secondChanceFailure).not.toBeNull();
      t.frame();
      expect(t.phase()).toBe("idle");
      expect(presentationStore.getState().held).toBe(false);
      expect(t.violations).toEqual([]);
    });
  });

  it("stays idle and out of the way when the viewport does not drive it", () => {
    setPresentationDriven(false);
    const t = harness("act1_puzzle_15_stained_glass_chore", CELLAR, "free");
    expect(t.store.getState().openPuzzle(TRANSOM)).toBe(true);
    for (let i = 0; i < 30; i += 1) t.frame();
    expect(t.phase()).toBe("idle");
    expect(presentationStore.getState().held).toBe(false);
  });
});
