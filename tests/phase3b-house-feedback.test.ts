/**
 * Phase 3b — Hawthorne House playtest feedback (gameplay / UI slice):
 *  A. linear dialogue lines and barks advance on a plain click (or Enter / Space / E) and keep
 *     pointer-lock mouse-look; choices free the cursor; a HUD click re-takes the lock.
 *  B. a staged character's whole body starts the conversation, the talk bubble sits at the
 *     pose's head, and a story-gated character says why.
 *  C. the cellar dumbwaiter opens puzzle 16 under the parlor entry's story gate and says what is
 *     missing; the rig and the padlocked sash-weight locker never touch the floor or wall plane.
 *  D. tablet dock / fireplace props stay within budget and the rolltop-desk wording points the
 *     player away from the desk for its key.
 * Headless: pointer lock is faked (real browsers refuse it in automation).
 */
import { PerspectiveCamera } from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_CAPSULE } from "../src/engine/collision/index.js";
import { InputManager, reticleStore, type InputContext } from "../src/engine/input/index.js";
import { EngineRuntime } from "../src/engine/runtime/index.js";
import { ALL_DIALOGUE_TREES, ALL_INSPECTION_BARKS } from "../src/data/scripts/index.js";
import { ZONE_SCENES } from "../src/scenes/index.js";
import { LEGACY_ZONE_SCENES } from "../src/scenes/legacy.js";
import { STANDEE_HEAD_FRACTION, standeeTargets } from "../src/scenes/CharacterStandees.js";
import {
  DUMBWAITER_CENTER,
  WEIGHT_LOCKER_CENTER,
  dumbwaiterBuilders,
} from "../src/scenes/loc1_victorian/CellarDumbwaiterProps.js";
import { FIREPLACE_BUILDERS } from "../src/scenes/loc1_victorian/ParlorStoryProps.js";
import { TABLET_BUILDERS, TABLET_DOCK_POSITION } from "../src/scenes/loc1_victorian/ForensicTabletDock.js";
import { boundsOf } from "../src/scenes/loc1_victorian/merged-props.js";
import { passageNeeds } from "../src/scenes/loc1_victorian/interaction-hints.js";
import { choiceIndexForKey } from "../src/ui/DialoguePanel.js";
import { blockedTalkPrompt, blockedTalkRefusal, interactionHint } from "../src/ui/interaction-hints.js";
import { buildPlaytestProgress, type PlaytestCase } from "../src/state/playtest-cases.js";
import {
  canAttemptPuzzle,
  createGameStore,
  createMemorySaveStorage,
  hotspotVerb,
  isHotspotEligible,
  settingsStore,
  type ProgressState,
} from "../src/state/index.js";

afterEach(() => {
  settingsStore.getState().reset();
});

// ---------------------------------------------------------------------------------
// Fakes (DOM-free pointer lock), as in phase1-controls-feel
// ---------------------------------------------------------------------------------

type Listener = (event: Record<string, unknown>) => void;

class FakeEmitter {
  private readonly listeners = new Map<string, Set<Listener>>();
  addEventListener(type: string, listener: Listener): void {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type)!.add(listener);
  }
  removeEventListener(type: string, listener: Listener): void {
    this.listeners.get(type)?.delete(listener);
  }
  emit(type: string, event: Record<string, unknown> = {}): void {
    for (const listener of [...(this.listeners.get(type) ?? [])]) listener({ type, ...event });
  }
}

class FakeDocument extends FakeEmitter {
  visibilityState = "visible";
  pointerLockElement: unknown = null;
  exitPointerLock = vi.fn(() => {
    this.pointerLockElement = null;
    this.emit("pointerlockchange");
  });
}

class FakeTarget extends FakeEmitter {
  rect = { left: 0, top: 0, width: 800, height: 400 };
  constructor(private readonly doc: FakeDocument) {
    super();
  }
  getBoundingClientRect() {
    return this.rect;
  }
  contains(node: unknown): boolean {
    return node === this;
  }
  setPointerCapture(): void {}
  releasePointerCapture(): void {}
  requestPointerLock = vi.fn(() => {
    this.doc.pointerLockElement = this;
    this.doc.emit("pointerlockchange");
    return Promise.resolve();
  });
}

class FakeWindow extends FakeEmitter {
  document = new FakeDocument();
  matchMedia = (_query: string) => ({ matches: false });
}

const VIEWPORT = { width: 800, height: 400 };

function setupInput(context: InputContext = "free") {
  const win = new FakeWindow();
  const target = new FakeTarget(win.document);
  const input = new InputManager({ getGamepads: () => [], now: () => 10_000, initialContext: context });
  input.attach(target as unknown as HTMLElement, win as unknown as Window);
  const poll = () => input.poll(1 / 60, VIEWPORT);
  const click = (pointerType = "mouse") => {
    target.emit("pointerdown", { pointerId: 1, pointerType, clientX: 400, clientY: 200, button: 0 });
    target.emit("pointerup", { pointerId: 1, pointerType, clientX: 400, clientY: 200, button: 0 });
  };
  return { win, target, input, poll, click };
}

// ---------------------------------------------------------------------------------
// A. Linear dialogue keeps mouse-look
// ---------------------------------------------------------------------------------

describe("Phase 3b A — linear lines advance on a click and keep pointer lock", () => {
  it("keeps a held lock through a linear close-up, where a click is Interact (advance)", () => {
    const { input, target, poll, click } = setupInput("free");
    input.setPointerLockAllowed(true);
    click();
    expect(input.pointerLocked).toBe(true);
    poll();

    // A dialogue line opens: the runtime sets the policy first, then the close-up context.
    input.setLockPolicy({ allowed: false, retained: true });
    input.setContext("closeup");
    expect(input.pointerLocked).toBe(true);
    click();
    const frame = poll();
    expect(frame.pressed.has("interact")).toBe(true);
    expect(frame.pointer?.tapped ?? false).toBe(false);

    // The conversation ends straight back into Free-Roam: the lock was never dropped.
    input.setLockPolicy({ allowed: true, retained: false });
    input.setContext("free");
    expect(input.pointerLocked).toBe(true);
    expect(target.requestPointerLock).toHaveBeenCalledTimes(1);
  });

  it("frees the cursor for a choice list (or a puzzle) and never retains in Classic or panels", () => {
    const { input, poll, click } = setupInput("free");
    input.setPointerLockAllowed(true);
    click();
    poll();
    input.setLockPolicy({ allowed: false, retained: true });
    input.setContext("closeup");
    expect(input.pointerLocked).toBe(true);
    // Same context, choices appear: retained drops and the lock goes.
    input.setLockPolicy({ allowed: false, retained: false });
    input.setContext("closeup");
    expect(input.pointerLocked).toBe(false);

    const menu = setupInput("menu");
    menu.input.setLockPolicy({ allowed: true, retained: false });
    menu.input.setContext("menu");
    menu.click();
    expect(menu.target.requestPointerLock).not.toHaveBeenCalled();
  });

  it("an unlocked click on the view in a linear step both advances (tap) and re-takes the lock", () => {
    const { input, target, poll, click } = setupInput("closeup");
    input.setLockPolicy({ allowed: false, retained: true });
    input.setContext("closeup");
    click();
    expect(target.requestPointerLock).toHaveBeenCalledTimes(1);
    const frame = poll();
    expect(frame.pointer?.tapped).toBe(true);
    // Touch never captures.
    const touch = setupInput("closeup");
    touch.input.setLockPolicy({ allowed: false, retained: true });
    touch.input.setContext("closeup");
    touch.click("touch");
    expect(touch.target.requestPointerLock).not.toHaveBeenCalled();
    expect(touch.poll().pointer?.tapped).toBe(true);
  });

  it("a HUD click re-captures only when the runtime says the conversation continues or ended", () => {
    const { win, input, target } = setupInput("closeup");
    let resume = false;
    input.setLockResumeCheck(() => resume);
    const hudButton = { tagName: "BUTTON" };
    win.emit("click", { target: hudButton, button: 0, pointerType: "mouse" });
    expect(target.requestPointerLock).not.toHaveBeenCalled();
    resume = true;
    win.emit("click", { target: hudButton, button: 0, pointerType: "touch" });
    expect(target.requestPointerLock).not.toHaveBeenCalled();
    // A click on the view itself is handled by pointerup, never twice.
    win.emit("click", { target, button: 0, pointerType: "mouse" });
    expect(target.requestPointerLock).not.toHaveBeenCalled();
    win.emit("click", { target: hudButton, button: 0, pointerType: "mouse" });
    expect(target.requestPointerLock).toHaveBeenCalledTimes(1);
  });

  it("ignores keys the UI already handled and never repeats an edge for a held key", () => {
    const { win, poll } = setupInput("closeup");
    win.emit("keydown", { code: "ArrowDown", defaultPrevented: true });
    expect(poll().pressed.has("dpad_down")).toBe(false);
    win.emit("keydown", { code: "Enter" });
    expect(poll().pressed.has("interact")).toBe(true);
    win.emit("keydown", { code: "Enter", repeat: true });
    win.emit("keydown", { code: "Enter", repeat: true });
    expect(poll().pressed.has("interact")).toBe(false);
    for (const code of ["KeyE", "Space"]) {
      win.emit("keydown", { code });
      expect(poll().pressed.has("interact")).toBe(true);
      win.emit("keyup", { code });
    }
  });

  it("maps 1-9 (top row and keypad) to choice indices", () => {
    expect(choiceIndexForKey("Digit1")).toBe(0);
    expect(choiceIndexForKey("Numpad9")).toBe(8);
    expect(choiceIndexForKey("Digit0")).toBe(-1);
    expect(choiceIndexForKey("KeyE")).toBe(-1);
  });
});

// ---------------------------------------------------------------------------------
// Runtime harness
// ---------------------------------------------------------------------------------

function makeRuntime(patch: (progress: ProgressState) => ProgressState = (p) => p) {
  const store = createGameStore({ services: { storage: createMemorySaveStorage() } });
  store.getState().newCase("amateur");
  store.getState().skipDialogue();
  const base = store.getState().progress;
  store.setState({
    dialogue: null,
    transition: null,
    cinematic: null,
    bark: null,
    toasts: [],
    progress: patch({ ...base, zoneId: "zone_1a_parlor" }),
  });
  const win = new FakeWindow();
  const target = new FakeTarget(win.document);
  const input = new InputManager({ getGamepads: () => [] });
  const hud = {
    moveFocus: () => false,
    // "Continue": the DOM button would advance the line.
    activate: vi.fn(() => {
      if (!store.getState().dialogue) return false;
      store.getState().advanceDialogueLine();
      return true;
    }),
    clickAction: vi.fn((action: string) => {
      if (action !== "advance" || !store.getState().dialogue) return false;
      store.getState().advanceDialogueLine();
      return true;
    }),
    cursorTargets: () => [],
  };
  const runtime = new EngineRuntime({ store, input, hud, onFootstep: () => undefined });
  runtime.attach(target as unknown as HTMLElement);
  input.attach(target as unknown as HTMLElement, win as unknown as Window);
  const camera = new PerspectiveCamera(62, 1280 / 720, 0.08, 260);
  const rect = { left: 0, top: 0, width: 1280, height: 720 };
  let now = 0;
  const frame = () => {
    now += 1000 / 60;
    runtime.frame(1 / 60, now, { camera, rect });
    camera.position.copy(runtime.controller.pose.eye);
    camera.quaternion.copy(runtime.controller.pose.quaternion);
    camera.updateMatrixWorld();
  };
  const click = () => {
    target.emit("pointerdown", { pointerId: 1, pointerType: "mouse", clientX: 640, clientY: 360, button: 0 });
    target.emit("pointerup", { pointerId: 1, pointerType: "mouse", clientX: 640, clientY: 360, button: 0 });
  };
  return { store, win, target, input, runtime, frame, click, hud };
}

/** Stand at `feet` (parlor, level space) looking at `at`. */
function lookAt(runtime: EngineRuntime, frame: () => void, feet: readonly [number, number], at: readonly [number, number, number]) {
  const restored = runtime.controller.restore({
    zoneId: "zone_1a_parlor",
    mode: "free",
    pan: { yaw: 0, pitch: 0 },
    feet: [feet[0], DEFAULT_CAPSULE.skin, feet[1]],
    yaw: 0,
    pitch: 0,
  });
  expect(restored.ok).toBe(true);
  const f = runtime.controller.capsuleState!.feet;
  const eyeY = f.y + DEFAULT_CAPSULE.eyeHeight;
  const yaw = Math.atan2(-(at[0] - f.x), -(at[2] - f.z));
  const pitch = Math.atan2(at[1] - eyeY, Math.hypot(at[0] - f.x, at[2] - f.z));
  runtime.controller.restore({ zoneId: "zone_1a_parlor", mode: "free", pan: { yaw: 0, pitch: 0 }, feet: [f.x, f.y, f.z], yaw, pitch });
  frame();
  frame();
}

describe("Phase 3b A — runtime: talking never costs the mouse-look", () => {
  it("keeps the lock through bark and dialogue lines, advances on a click, and the click never hits the world", () => {
    const { store, input, runtime, frame, click } = makeRuntime();
    frame();
    const padlock = ZONE_SCENES.zone_1a_parlor!.hotspots.find(h => h.hotspotId === "hotspot_1a_cellar_stair_door")!;
    lookAt(runtime, frame, [-3.8, 2.8], padlock.markerPosition ?? padlock.position);
    click(); // capture
    frame();
    expect(input.pointerLocked).toBe(true);
    const aimed = store.getState().engine.focusedHotspotId;
    expect(aimed).toBe("hotspot_1a_cellar_stair_door");

    // Examine: a bark opens. The lock stays; the next click dismisses it.
    click();
    frame();
    expect(store.getState().bark).not.toBeNull();
    frame();
    expect(input.pointerLocked).toBe(true);
    click();
    frame();
    expect(store.getState().bark).toBeNull();
    // That dismissing click did not re-examine the door behind the caption.
    frame();
    frame();
    expect(store.getState().bark).toBeNull();
    expect(input.pointerLocked).toBe(true);

    // A dialogue: lines keep the lock and advance per click; the choice list frees the cursor.
    expect(store.getState().startDialogueTree("act1_turret_library_investigation", "world")).toBe(true);
    frame();
    expect(input.pointerLocked).toBe(true);
    let guard = 0;
    while (store.getState().dialogue?.phase === "lines" && guard++ < 20) {
      click();
      frame();
    }
    expect(store.getState().dialogue?.phase).toBe("choices");
    frame();
    expect(input.pointerLocked).toBe(false);
    runtime.dispose();
  });

  it("a click on the view dismisses a bark when the mouse is not captured (setting off)", () => {
    settingsStore.getState().update({ pointerLockLook: false });
    const { store, runtime, frame, click, target } = makeRuntime();
    frame();
    expect(store.getState().playBark("bark_1a_cellar_door_before_permission")).toBe(true);
    frame();
    click();
    frame();
    expect(store.getState().bark).toBeNull();
    expect(target.requestPointerLock).not.toHaveBeenCalled();
    runtime.dispose();
  });
});

// ---------------------------------------------------------------------------------
// B. Talking to staged characters
// ---------------------------------------------------------------------------------

const JULIAN_TALK = "hotspot_1a_dialogue_julian_interrogation";

describe("Phase 3b B — the whole figure is the talk target; gated characters say why", () => {
  it("anchors the talk bubble at the pose's head height (kneeling vs standing)", () => {
    const store = createGameStore({ services: { storage: createMemorySaveStorage() } });
    store.getState().newCase("amateur");
    const base = store.getState().progress;
    const kneeling = standeeTargets("zone_1a_parlor", { ...base, flags: [...base.flags, "time_is_day"] }, "laptop");
    const julian = kneeling.find((s) => s.characterId === "suspect_victorian")!;
    expect(julian.pose).toBe("julian_kneel_spirit_level");
    expect(julian.hotspotIds).toEqual([JULIAN_TALK]);
    expect(julian.head[1] - julian.base[1]).toBeCloseTo(1.3 * STANDEE_HEAD_FRACTION, 5);
    const talk = ZONE_SCENES.zone_1a_parlor!.hotspots.find((h) => h.hotspotId === JULIAN_TALK)!;
    expect(julian.head[1]).toBeLessThan(talk.position[1]); // the authored anchor floated above him
    const standing = standeeTargets(
      "zone_1a_parlor",
      { ...base, flags: [...base.flags, "time_is_day", "met_julian_croft"] },
      "laptop",
    ).find((s) => s.characterId === "suspect_victorian")!;
    expect(standing.head[1] - standing.base[1]).toBeCloseTo(1.8 * STANDEE_HEAD_FRACTION, 5);
  });

  function withDay(found: boolean) {
    return (p: ProgressState): ProgressState => ({
      ...p,
      flags: [...p.flags, "time_is_day", ...(found ? (["found_trident_cufflink"] as const) : [])],
      acquiredItemIds: found ? [...p.acquiredItemIds, "item_silver_trident_cufflink"] : p.acquiredItemIds,
    });
  }

  it("targets the conversation by aiming at the body (not just the head) once it is live", () => {
    const { store, runtime, frame, click } = makeRuntime(withDay(true));
    frame();
    const julian = standeeTargets("zone_1a_parlor", store.getState().progress, runtime.governor.settings.tier)
      .find((s) => s.characterId === "suspect_victorian")!;
    // Aim at his knees / torso: well below the head bubble.
    lookAt(runtime, frame, [julian.base[0] - 1.3, julian.base[2]], [julian.base[0], julian.base[1] + 0.45, julian.base[2]]);
    click(); // capture
    frame();
    expect(store.getState().engine.focusedHotspotId).toBe(JULIAN_TALK);
    click();
    frame();
    expect(store.getState().dialogue?.treeId).toBe("act1_julian_parlor_interrogation");
    runtime.dispose();
  });

  it("says why while the conversation is gated: prompt on aim, 'Not yet' toast on click", () => {
    const { store, runtime, frame, click } = makeRuntime(withDay(false));
    frame();
    const julian = standeeTargets("zone_1a_parlor", store.getState().progress, runtime.governor.settings.tier)
      .find((s) => s.characterId === "suspect_victorian")!;
    lookAt(runtime, frame, [julian.base[0] - 1.3, julian.base[2]], [julian.base[0], julian.base[1] + 0.6, julian.base[2]]);
    click(); // capture
    frame();
    expect(store.getState().engine.focusedHotspotId).toBeNull();
    expect(reticleStore.getState().blockedCharacterId).toBe("suspect_victorian");
    expect(reticleStore.getState().blockedHotspotId).toBe(JULIAN_TALK);
    const progress = store.getState().progress;
    expect(blockedTalkPrompt(progress, "suspect_victorian", JULIAN_TALK)).toMatch(/display case first/);
    click();
    frame();
    const toast = store.getState().toasts.at(-1);
    expect(toast?.tone).toBe("locked");
    expect(toast?.text).toBe(blockedTalkRefusal(progress, "suspect_victorian", JULIAN_TALK));
    expect(toast?.text).toMatch(/\{\{suspects\.suspect_victorian\.firstName\}\}/);
    expect(store.getState().dialogue).toBeNull();
    runtime.dispose();
  });
});

// ---------------------------------------------------------------------------------
// C. The cellar dumbwaiter
// ---------------------------------------------------------------------------------

function checkpoint(stopBefore: string, zoneId: PlaytestCase["zoneId"]): ProgressState {
  return buildPlaytestProgress(
    { id: stopBefore, title: stopBefore, description: "", stopBefore, zoneId, cameraNode: "", seenCinematics: [] },
    "master",
  );
}

const CELLAR_ENTRY = "hotspot_1d_puzzle_16_dumbwaiter_car";
const PARLOR_ENTRY = "hotspot_1a_puzzle_16_gas_sconce_dumbwaiter_passage";
const hotspot = (zoneId: "zone_1a_parlor" | "zone_1d_cellar_workshop", id: string) =>
  LEGACY_ZONE_SCENES[zoneId]!.hotspots.find((h) => h.hotspotId === id)!;

describe("Phase 3b C — the cellar dumbwaiter is a real way into puzzle 16", () => {
  it("shares the parlor entry's puzzle and story gate", () => {
    const cellar = hotspot("zone_1d_cellar_workshop", CELLAR_ENTRY);
    const parlor = hotspot("zone_1a_parlor", PARLOR_ENTRY);
    expect(cellar.target).toEqual(parlor.target);
    expect(cellar.condition).toEqual(parlor.condition);
  });

  it("opens the puzzle from the cellar once everything is in hand, under no extra rule", () => {
    const ready = checkpoint("act1_puzzle_16_wainscot_dumbwaiter_passage", "zone_1d_cellar_workshop");
    expect(canAttemptPuzzle(ready, "puzzle_16_gas_sconce_dumbwaiter_passage").allowed).toBe(true);
    const entry = hotspot("zone_1d_cellar_workshop", CELLAR_ENTRY);
    expect(isHotspotEligible(ready, entry)).toBe(true);
    expect(hotspotVerb(ready, entry)).toBe("operate");
    expect(interactionHint(ready, entry)).toBeUndefined();
    const store = createGameStore({ services: { storage: createMemorySaveStorage() } });
    store.getState().newCase("master");
    store.setState({ dialogue: null, cinematic: null, progress: ready });
    expect(store.getState().interactHotspot(entry)).toBe("puzzle");
    expect(store.getState().activePuzzle?.puzzleId).toBe("puzzle_16_gas_sconce_dumbwaiter_passage");
  });

  it("says exactly what is missing (Master Sleuth too) and refuses instead of a bare 'locked'", () => {
    const ready = checkpoint("act1_puzzle_16_wainscot_dumbwaiter_passage", "zone_1d_cellar_workshop");
    const noWeights: ProgressState = {
      ...ready,
      acquiredItemIds: ready.acquiredItemIds.filter((id) => id !== "item_iron_sash_weights"),
    };
    expect(passageNeeds(noWeights).map((need) => need.short)).toEqual(["the iron sash weights"]);
    const hint = interactionHint(noWeights, hotspot("zone_1d_cellar_workshop", CELLAR_ENTRY))!;
    expect(hint.prompt).toBe("Dumbwaiter: needs the iron sash weights");
    expect(hint.refusal).toMatch(/iron sash weights/);
    const noClue: ProgressState = {
      ...noWeights,
      clues: noWeights.clues.filter((id) => id !== "clue_hawthorne_family_portraits"),
    };
    expect(interactionHint(noClue, hotspot("zone_1a_parlor", PARLOR_ENTRY))!.prompt).toBe(
      "Gas keys: needs the iron sash weights and the portrait angles",
    );
  });

  it("explains the padlocked sash-weight locker until the transom glass is sorted", () => {
    const early = checkpoint("act1_puzzle_15_stained_glass_chore", "zone_1d_cellar_workshop");
    const weights = hotspot("zone_1d_cellar_workshop", "hotspot_1d_item_iron_sash_weights");
    expect(hotspotVerb(early, weights)).toBe("locked");
    const hint = interactionHint(early, weights)!;
    expect(hint.prompt).toMatch(/Padlocked/);
    expect(hint.refusal).toMatch(/transom glass/);
    const later = checkpoint("act1_inspect_fuse_tray", "zone_1d_cellar_workshop");
    expect(hotspotVerb(later, weights)).toBe("take");
    expect(interactionHint(later, weights)).toBeUndefined();
  });

  it("puts the locker hotspot on the locker and the pulley bark up on the wheel", () => {
    const weights = hotspot("zone_1d_cellar_workshop", "hotspot_1d_item_iron_sash_weights").position;
    expect(Math.abs(weights[0] - WEIGHT_LOCKER_CENTER[0])).toBeLessThan(0.1);
    expect(Math.abs(weights[2] - WEIGHT_LOCKER_CENTER[2])).toBeLessThan(0.25);
    const wheel = hotspot("zone_1d_cellar_workshop", "hotspot_1d_dumbwaiter_hoist").position;
    const car = hotspot("zone_1d_cellar_workshop", CELLAR_ENTRY).position;
    expect(wheel[1] - car[1]).toBeGreaterThan(0.8);
    expect(Math.abs(car[0] - DUMBWAITER_CENTER[0])).toBeLessThan(0.05);
  });

  it("builds the rig and locker clear of the floor, the north wall and the joists, in every state", () => {
    for (const state of [
      { lockerOpen: false, weightsTaken: false, passageOpen: false },
      { lockerOpen: true, weightsTaken: false, passageOpen: false },
      { lockerOpen: true, weightsTaken: true, passageOpen: true },
    ]) {
      for (const build of dumbwaiterBuilders(state)) {
        const bounds = boundsOf(build);
        expect(bounds.min.y).toBeGreaterThanOrEqual(0.015);
        expect(bounds.max.y).toBeLessThan(2.4);
        expect(bounds.min.z).toBeGreaterThan(-4.0 + 0.015);
      }
    }
  });
});

// ---------------------------------------------------------------------------------
// D. Story props and the rolltop desk wording
// ---------------------------------------------------------------------------------

describe("Phase 3b D — tablet dock, fireplace and the rolltop desk key", () => {
  it("keeps the fireplace off the floor and the west wall plane, under the ceiling", () => {
    for (const build of FIREPLACE_BUILDERS) {
      const bounds = boundsOf(build);
      // Group frame: y up from the floor, z out from the wall.
      expect(bounds.min.y).toBeGreaterThanOrEqual(0.015);
      expect(bounds.min.z).toBeGreaterThanOrEqual(0.015);
      expect(bounds.max.y).toBeLessThan(3.6);
    }
  });

  it("stands the tablet dock above the bench top", () => {
    for (const build of TABLET_BUILDERS) expect(boundsOf(build).min.y).toBeGreaterThan(0.003);
    expect(TABLET_DOCK_POSITION[1]).toBeCloseTo(0.9, 5);
  });

  it("declares the new props in each zone's propsGpu, with no point lights", () => {
    for (const zoneId of ["zone_1a_parlor", "zone_1c_guest_bedroom", "zone_1d_cellar_workshop"] as const) {
      const props = LEGACY_ZONE_SCENES[zoneId]!.propsGpu!;
      for (const tier of ["mobile", "laptop", "ultra"] as const) expect(props[tier].pointLights).toEqual([]);
    }
    // Light table and the five dumbwaiter batches (the fuse-box stand-in is the glb board now).
    expect(LEGACY_ZONE_SCENES.zone_1d_cellar_workshop!.propsGpu!.mobile.nonInstancedDrawCalls).toBe(6);
    expect(LEGACY_ZONE_SCENES.zone_1c_guest_bedroom!.propsGpu!.mobile.nonInstancedDrawCalls).toBe(4);
  });

  it("never implies the rolltop key is on the desk; it points elsewhere", () => {
    const bark = ALL_INSPECTION_BARKS.find((b) => b.barkId === "bark_1b_rolltop_desk_locked")!;
    expect(bark.line.text).toMatch(/isn't anywhere on this desk/);
    expect(bark.line.text).toMatch(/somewhere else/);
    const turret = ALL_DIALOGUE_TREES.flatMap((tree) => Object.values(tree.nodes)).find(
      (node) => node.nodeId === "turret_rolltop_locked",
    )!;
    expect(turret.lines[0]!.text).toMatch(/No key on the desk/);
    expect(turret.lines[0]!.voiceMeta.googleVoicePreset).toBeTruthy();
    // The cellar rig bark no longer quotes weights that contradict the puzzle (2/3/5/8/12 lb).
    const rig = ALL_INSPECTION_BARKS.find((b) => b.barkId === "bark_1d_dumbwaiter_pulley_housing")!;
    expect(rig.line.text).not.toMatch(/forty-two|twenty, fifteen/);
  });
});
