/**
 * Step 3A — Tri-Platform Input Layer & GPU PerformanceGovernor.
 *
 * Covers docs/specs/step3a-camera-and-capsule-math.md §5 (input units, NDC / CSS-pixel
 * cursor, magnet damping) and §6 (two-second governor with hysteresis), plus the
 * docs/05 control mapping and docs/06 light / shadow caps. Everything runs in the node
 * environment against fakes for `window`, the Gamepad API and the renderer; physical
 * mouse / touch / DualSense behaviour and real rendering remain browser integration tests.
 */
import { DirectionalLight, Group, PerspectiveCamera, PointLight, Scene, SpotLight, type WebGLRenderer } from "three";
import { describe, expect, it, vi } from "vitest";
import type { GraphicsTierId, ZoneGraphicsBudget } from "../src/contracts/graphics.js";
import { CANONICAL_PUZZLES, PUZZLE_IDS, TriInputSpecSchema } from "../src/contracts/puzzles.js";
import {
  GOVERNOR_POLICY,
  PerformanceGovernor,
  createGovernorState,
  deriveGovernorSettings,
  effectiveTierBudget,
  enforceLightPool,
  freezeBackgroundShadows,
  loadZoneGraphicsBudgets,
  predictTierTrianglesPerSecond,
  resetGovernorForZone,
  suggestInitialTier,
  updateGovernor,
  type GovernorState,
  type GraphicsPreset,
} from "../src/engine/graphics/index.js";
import {
  DUALSENSE_BUTTONS,
  GAME_ACTIONS,
  HAPTIC_PATTERNS,
  InputManager,
  MAGNETIC_CURSOR,
  ModalityTracker,
  TOUCH_STICK_RADIUS_PX,
  cursorCanActivate,
  cursorToNdc,
  detectModalityFromEvent,
  getActionPrompt,
  hapticPatternDurationMs,
  POINTER_LOCK_RADIANS_PER_PX,
  normalizeWalk,
  pointerLookDelta,
  projectHotspot,
  radialDeadZone,
  updateMagneticCursor,
  type CursorState,
  type CursorTarget,
  type GameAction,
  type HapticPatternId,
  type InputContext,
  type InputModality,
} from "../src/engine/input/index.js";
import { ZONE_SCENES } from "../src/scenes/index.js";

// ---------------------------------------------------------------------------------
// Fakes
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
  listenerCount(): number {
    let total = 0;
    for (const set of this.listeners.values()) total += set.size;
    return total;
  }
}

class FakeTarget extends FakeEmitter {
  rect = { left: 0, top: 0, width: 800, height: 400 };
  getBoundingClientRect() {
    return this.rect;
  }
  setPointerCapture(): void {}
  releasePointerCapture(): void {}
}

class FakeWindow extends FakeEmitter {
  document = Object.assign(new FakeEmitter(), {
    visibilityState: "visible",
    pointerLockElement: null as unknown,
  });
  coarse = false;
  matchMedia = (_query: string) => ({ matches: this.coarse });
}

interface FakePad {
  index: number;
  connected: boolean;
  mapping: string;
  axes: number[];
  buttons: { pressed: boolean; value: number; touched: boolean }[];
  vibrationActuator: { playEffect: ReturnType<typeof vi.fn>; reset: ReturnType<typeof vi.fn> } | null;
}

function makePad(overrides: Partial<FakePad> = {}): FakePad {
  return {
    index: 0,
    connected: true,
    mapping: "standard",
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 18 }, () => ({ pressed: false, value: 0, touched: false })),
    vibrationActuator: {
      playEffect: vi.fn(() => Promise.resolve("complete")),
      reset: vi.fn(() => Promise.resolve("complete")),
    },
    ...overrides,
  };
}

function press(pad: FakePad, index: number, down = true): void {
  pad.buttons[index] = { pressed: down, value: down ? 1 : 0, touched: down };
}

const VIEWPORT = { width: 800, height: 400 };
const FRAME = 1 / 60;

function setup(context: InputContext = "free") {
  const target = new FakeTarget();
  const win = new FakeWindow();
  const pads: (FakePad | null)[] = [];
  const timers: { callback: () => void; delayMs: number }[] = [];
  const clock = { ms: 0 };
  const input = new InputManager({
    getGamepads: () => pads as unknown as (Gamepad | null)[],
    now: () => clock.ms,
    schedule: (callback, delayMs) => timers.push({ callback, delayMs }),
    initialContext: context,
  });
  const detach = input.attach(target as unknown as HTMLElement, win as unknown as Window);
  const poll = (dt = FRAME) => input.poll(dt, VIEWPORT);
  const key = (code: string, extra: Record<string, unknown> = {}) => win.emit("keydown", { code, ...extra });
  const keyUp = (code: string) => win.emit("keyup", { code });
  const pointer = (type: string, id: number, x: number, y: number, pointerType = "mouse", extra: Record<string, unknown> = {}) =>
    target.emit(type, { pointerId: id, pointerType, clientX: x, clientY: y, button: 0, ...extra });
  return { target, win, pads, timers, clock, input, detach, poll, key, keyUp, pointer };
}

// ---------------------------------------------------------------------------------
// Input units
// ---------------------------------------------------------------------------------

describe("Step 3A input units", () => {
  it("applies a radial dead zone with the 1.5-power response curve", () => {
    expect(radialDeadZone(0.1, 0.1)).toEqual({ x: 0, y: 0 });
    expect(radialDeadZone(0.15, 0)).toEqual({ x: 0, y: 0 });
    expect(radialDeadZone(1, 0)).toEqual({ x: 1, y: 0 });

    const half = radialDeadZone(0.575, 0);
    expect(half.x).toBeCloseTo(Math.pow(0.5, 1.5), 12);
    expect(half.y).toBe(0);

    // The dead zone is radial, not per-axis: an over-range diagonal keeps its direction
    // and clamps to unit magnitude.
    const diagonal = radialDeadZone(1, -1);
    expect(Math.hypot(diagonal.x, diagonal.y)).toBeCloseTo(1, 12);
    expect(diagonal.x).toBeCloseTo(Math.SQRT1_2, 12);
    expect(diagonal.y).toBeCloseTo(-Math.SQRT1_2, 12);

    // A small-but-live axis is not zeroed just because it is individually below 0.15.
    const shallow = radialDeadZone(0.6, 0.1);
    expect(shallow.y).toBeGreaterThan(0);
    expect(radialDeadZone(Number.NaN, 0.9).x).toBe(0);
  });

  it("converts pointer displacement without any dt term and normalises diagonal walking", () => {
    expect(pointerLookDelta(80, -40, VIEWPORT)).toEqual({ yaw: -0.24, pitch: 0.24 });
    expect(pointerLookDelta(0, 0, VIEWPORT)).toEqual({ yaw: 0, pitch: 0 });
    const walk = normalizeWalk(1, 1);
    expect(Math.hypot(walk.forward, walk.strafe)).toBeCloseTo(1, 12);
    expect(normalizeWalk(0.3, 0)).toEqual({ forward: 0.3, strafe: 0 });
  });

  it("consumes mouse-drag look exactly once, independent of frame time", () => {
    for (const dt of [1 / 120, 1 / 30, 0.1]) {
      const { pointer, poll } = setup("free");
      pointer("pointerdown", 1, 400, 200);
      pointer("pointermove", 1, 480, 180);
      const frame = poll(dt);
      // Pointer right looks right (negative yaw); pointer up looks up (positive pitch).
      expect(frame.look.yaw).toBeCloseTo((-2.4 * 80) / 800, 12);
      expect(frame.look.pitch).toBeCloseTo((-2.4 * -20) / 400, 12);
      const next = poll(dt);
      expect(next.look).toEqual({ yaw: 0, pitch: 0 });
    }
  });

  it("uses pointer-lock movement deltas and reports a locked click as interact", () => {
    const { target, win, pointer, poll } = setup("free");
    win.document.pointerLockElement = target;
    pointer("pointermove", 1, 400, 200, "mouse", { movementX: 40, movementY: 10 });
    const frame = poll();
    // Raw lock counts use a fixed gain, independent of the viewport size.
    expect(frame.look.yaw).toBeCloseTo(-POINTER_LOCK_RADIANS_PER_PX * 40, 12);
    expect(frame.look.pitch).toBeCloseTo(-POINTER_LOCK_RADIANS_PER_PX * 10, 12);
    expect(frame.pointerLocked).toBe(true);

    pointer("pointerdown", 1, 400, 200, "mouse", { movementX: 0, movementY: 0 });
    pointer("pointerup", 1, 400, 200, "mouse");
    const click = poll();
    expect(click.pressed.has("interact")).toBe(true);
    expect(click.pointer?.tapped ?? false).toBe(false);
  });

  it("integrates stick look as a rate multiplied by dt and clamps stalled frames", () => {
    const { pads, poll } = setup("free");
    const pad = makePad();
    pads.push(pad);
    pad.axes[2] = 1;
    pad.axes[3] = -1; // Over-range diagonal: g = (√½, −√½).
    const a = poll(0.016);
    const b = poll(0.032);
    expect(a.look.yaw).toBeCloseTo(-2.2 * Math.SQRT1_2 * 0.016, 12);
    expect(a.look.pitch).toBeCloseTo(1.6 * Math.SQRT1_2 * 0.016, 12);
    expect(b.look.yaw).toBeCloseTo(2 * a.look.yaw, 12);
    // A long stall never produces a giant turn.
    expect(poll(5).look.yaw).toBeCloseTo(-2.2 * Math.SQRT1_2 * 0.1, 12);
    // No stick deflection, no drift.
    pad.axes[2] = 0.1;
    pad.axes[3] = 0.05;
    expect(poll(0.016).look).toEqual({ yaw: 0, pitch: 0 });
  });

  it("maps the left stick and WASD to radially normalised walking with brisk modifiers", () => {
    const { pads, poll, key, keyUp } = setup("free");
    key("KeyW");
    key("KeyD");
    let frame = poll();
    expect(frame.walk.forward).toBeCloseTo(Math.SQRT1_2, 12);
    expect(frame.walk.strafe).toBeCloseTo(Math.SQRT1_2, 12);
    expect(frame.brisk).toBe(false);
    key("ShiftLeft");
    expect(poll().brisk).toBe(true);
    keyUp("KeyW");
    keyUp("KeyD");
    keyUp("ShiftLeft");
    expect(poll().walk).toEqual({ forward: 0, strafe: 0 });

    const pad = makePad();
    pads.push(pad);
    pad.axes[1] = -1; // Stick forward.
    frame = poll();
    expect(frame.walk.forward).toBeCloseTo(1, 12);
    expect(frame.walk.strafe).toBeCloseTo(0, 12);
    press(pad, DUALSENSE_BUTTONS.r2);
    expect(poll().brisk).toBe(true);
  });

  it("ignores a controller that does not report the standard mapping", () => {
    const { pads, poll, input } = setup("free");
    const pad = makePad({ mapping: "" });
    pads.push(pad);
    poll();
    pad.axes[1] = -1;
    press(pad, DUALSENSE_BUTTONS.cross);
    const frame = poll();
    expect(frame.walk).toEqual({ forward: 0, strafe: 0 });
    expect(frame.pressed.size).toBe(0);
    expect(input.modality).toBe("mouse_keyboard");
  });
});

// ---------------------------------------------------------------------------------
// Modality detection and prompts
// ---------------------------------------------------------------------------------

describe("Step 3A input modality and prompts", () => {
  it("classifies raw events", () => {
    expect(detectModalityFromEvent({ type: "pointerdown", pointerType: "touch" })).toBe("mobile_touch");
    expect(detectModalityFromEvent({ type: "pointermove", pointerType: "mouse" })).toBe("mouse_keyboard");
    expect(detectModalityFromEvent({ type: "pointerdown", pointerType: "pen" })).toBe("mouse_keyboard");
    expect(detectModalityFromEvent({ type: "keydown" })).toBe("mouse_keyboard");
    expect(detectModalityFromEvent({ type: "touchstart" })).toBe("mobile_touch");
    expect(detectModalityFromEvent({ type: "gamepadconnected" })).toBe("ps5_dualsense");
    expect(detectModalityFromEvent({ type: "gamepaddisconnected" })).toBeNull();
    expect(detectModalityFromEvent({ type: "resize" })).toBeNull();
  });

  it("auto-detects all three modalities and swaps the interact prompt", () => {
    const { input, pads, poll, key, pointer, clock } = setup("free");
    const seen: InputModality[] = [];
    input.onModalityChange((modality) => seen.push(modality));
    const glyph = () => getActionPrompt("interact", input.modality, "free").glyph;

    expect(input.modality).toBe("mouse_keyboard");
    expect(glyph()).toBe("E / Click");

    pointer("pointerdown", 7, 600, 200, "touch");
    pointer("pointerup", 7, 600, 200, "touch");
    expect(input.modality).toBe("mobile_touch");
    expect(glyph()).toBe("Tap");
    expect(poll().modality).toBe("mobile_touch");

    const pad = makePad();
    pads.push(pad);
    poll(); // First sight of the pad only synchronises its button state.
    expect(input.modality).toBe("mobile_touch");
    press(pad, DUALSENSE_BUTTONS.cross);
    expect(poll().modality).toBe("ps5_dualsense");
    expect(glyph()).toBe("✕");

    clock.ms += 5000;
    key("KeyE");
    expect(input.modality).toBe("mouse_keyboard");
    expect(glyph()).toBe("E / Click");
    expect(seen).toEqual(["mobile_touch", "ps5_dualsense", "mouse_keyboard"]);
  });

  it("starts in touch mode on a coarse-pointer device", () => {
    const target = new FakeTarget();
    const win = new FakeWindow();
    win.coarse = true;
    const input = new InputManager({ getGamepads: () => [] });
    input.attach(target as unknown as HTMLElement, win as unknown as Window);
    expect(input.modality).toBe("mobile_touch");
  });

  it("does not let mouse jitter steal prompts from an active controller", () => {
    const { input, pads, poll, pointer, clock } = setup("free");
    const pad = makePad();
    pads.push(pad);
    poll();
    pad.axes[0] = 0.8;
    poll();
    expect(input.modality).toBe("ps5_dualsense");

    // A bumped desk while the stick is in use: ignored outright.
    pointer("pointermove", 1, 100, 100);
    pointer("pointermove", 1, 160, 100);
    expect(input.modality).toBe("ps5_dualsense");

    // Controller idle, but only a few pixels of drift.
    pad.axes[0] = 0;
    clock.ms += 1000;
    pointer("pointermove", 1, 165, 100);
    pointer("pointermove", 1, 170, 100);
    expect(input.modality).toBe("ps5_dualsense");

    // Slow drift spread over separate hysteresis windows never accumulates.
    for (let i = 0; i < 6; i += 1) {
      clock.ms += 600;
      pointer("pointermove", 1, 170 + (i + 1) * 10, 100);
    }
    expect(input.modality).toBe("ps5_dualsense");

    // A deliberate sweep takes over.
    clock.ms += 600;
    pointer("pointermove", 1, 300, 100);
    expect(input.modality).toBe("mouse_keyboard");
  });

  it("ignores synthetic mouse events that trail a touch", () => {
    const tracker = new ModalityTracker("mouse_keyboard");
    expect(tracker.observe({ source: "touch" }, 1000)).toBe("mobile_touch");
    expect(tracker.observe({ source: "mouse_button" }, 1100)).toBe("mobile_touch");
    expect(tracker.observe({ source: "mouse_move", distancePx: 200 }, 1200)).toBe("mobile_touch");
    expect(tracker.observe({ source: "mouse_button" }, 2500)).toBe("mouse_keyboard");
  });

  it("falls back to the previous modality when the controller disconnects", () => {
    const { input, pads, poll, win } = setup("free");
    const pad = makePad();
    pads.push(pad);
    poll();
    press(pad, DUALSENSE_BUTTONS.triangle);
    poll();
    expect(input.modality).toBe("ps5_dualsense");
    pads.length = 0;
    win.emit("gamepaddisconnected");
    expect(input.modality).toBe("mouse_keyboard");
  });

  it("provides a glyph and label for every action, modality and context", () => {
    const modalities: InputModality[] = ["mouse_keyboard", "mobile_touch", "ps5_dualsense"];
    const contexts: InputContext[] = ["free", "classic", "closeup", "menu"];
    for (const action of GAME_ACTIONS) {
      for (const modality of modalities) {
        for (const context of contexts) {
          const prompt = getActionPrompt(action, modality, context);
          expect(prompt.glyph.length, `${action}/${modality}/${context}`).toBeGreaterThan(0);
          expect(prompt.label.length, `${action}/${modality}/${context}`).toBeGreaterThan(0);
        }
      }
    }
    // PlayStation face and shoulder glyphs per docs/05 §3C.
    expect(getActionPrompt("cancel", "ps5_dualsense", "free").glyph).toBe("○");
    expect(getActionPrompt("phone", "ps5_dualsense", "free").glyph).toBe("□");
    expect(getActionPrompt("notebook", "ps5_dualsense", "classic").glyph).toBe("△");
    expect(getActionPrompt("turn_left", "ps5_dualsense", "classic").glyph).toBe("L1");
    expect(getActionPrompt("turn_right", "ps5_dualsense", "classic").glyph).toBe("R1");
    expect(getActionPrompt("toggle_nav", "ps5_dualsense", "free").glyph).toBe("R3");
    expect(getActionPrompt("toggle_nav", "mouse_keyboard", "free").glyph).toBe("Tab");
    expect(getActionPrompt("toggle_nav", "mobile_touch", "free").glyph).toBe("Tap");
    expect(getActionPrompt("toggle_nav", "ps5_dualsense", "classic").label).toMatch(/Free-Roam/);
    expect(getActionPrompt("hint", "ps5_dualsense", "closeup").glyph).toBe("△");
    expect(getActionPrompt("reset", "ps5_dualsense", "closeup").glyph).toBe("□");
  });
});

// ---------------------------------------------------------------------------------
// Edges, contexts and focus
// ---------------------------------------------------------------------------------

describe("Step 3A input actions", () => {
  it("edge-triggers Tab and R3 / touchpad navigation toggles", () => {
    const { pads, poll, key, keyUp } = setup("free");
    key("Tab");
    expect(poll().pressed.has("toggle_nav")).toBe(true);
    const heldFrame = poll();
    expect(heldFrame.pressed.has("toggle_nav")).toBe(false);
    expect(heldFrame.held.has("toggle_nav")).toBe(true);
    key("Tab", { repeat: true }); // OS key repeat is not a new press.
    expect(poll().pressed.has("toggle_nav")).toBe(false);
    keyUp("Tab");
    key("Tab");
    expect(poll().pressed.has("toggle_nav")).toBe(true);
    keyUp("Tab");

    const pad = makePad();
    pads.push(pad);
    poll();
    press(pad, DUALSENSE_BUTTONS.r3);
    expect(poll().pressed.has("toggle_nav")).toBe(true);
    expect(poll().pressed.has("toggle_nav")).toBe(false);
    expect(poll().pressed.has("toggle_nav")).toBe(false);
    press(pad, DUALSENSE_BUTTONS.r3, false);
    poll();
    press(pad, DUALSENSE_BUTTONS.touchpad);
    expect(poll().pressed.has("toggle_nav")).toBe(true);
  });

  it("prevents the browser default for consumed navigation keys only", () => {
    const { key, input, win } = setup("free");
    const tab = vi.fn();
    key("Tab", { preventDefault: tab });
    expect(tab).toHaveBeenCalledTimes(1);
    const letter = vi.fn();
    key("KeyJ", { preventDefault: letter });
    expect(letter).not.toHaveBeenCalled();

    // In a panel, Tab keeps its accessibility meaning and is not a mode toggle.
    expect(input.poll(FRAME, VIEWPORT).pressed.has("toggle_nav")).toBe(true);
    win.emit("keyup", { code: "Tab" });
    input.setContext("menu");
    const menuTab = vi.fn();
    key("Tab", { preventDefault: menuTab });
    expect(menuTab).not.toHaveBeenCalled();
    expect(input.poll(FRAME, VIEWPORT).pressed.has("toggle_nav")).toBe(false);
  });

  it("gives L1 / R1, the D-pad and face buttons their context-dependent meaning", () => {
    const expectations: Record<InputContext, Partial<Record<number, GameAction>>> = {
      free: {
        [DUALSENSE_BUTTONS.l1]: "cycle_item_prev",
        [DUALSENSE_BUTTONS.r1]: "cycle_item_next",
        [DUALSENSE_BUTTONS.cross]: "interact",
        [DUALSENSE_BUTTONS.circle]: "cancel",
        [DUALSENSE_BUTTONS.triangle]: "notebook",
        [DUALSENSE_BUTTONS.square]: "phone",
        [DUALSENSE_BUTTONS.dpadUp]: "dpad_up",
        [DUALSENSE_BUTTONS.r3]: "toggle_nav",
      },
      classic: {
        [DUALSENSE_BUTTONS.l1]: "turn_left",
        [DUALSENSE_BUTTONS.r1]: "turn_right",
        [DUALSENSE_BUTTONS.cross]: "interact",
        [DUALSENSE_BUTTONS.triangle]: "notebook",
        [DUALSENSE_BUTTONS.square]: "phone",
        [DUALSENSE_BUTTONS.dpadUp]: "step_forward",
        [DUALSENSE_BUTTONS.dpadDown]: "step_back",
        [DUALSENSE_BUTTONS.dpadLeft]: "step_left",
        [DUALSENSE_BUTTONS.dpadRight]: "step_right",
        [DUALSENSE_BUTTONS.r3]: "toggle_nav",
      },
      closeup: {
        [DUALSENSE_BUTTONS.l1]: "turn_left",
        [DUALSENSE_BUTTONS.r1]: "turn_right",
        [DUALSENSE_BUTTONS.cross]: "interact",
        [DUALSENSE_BUTTONS.circle]: "cancel",
        [DUALSENSE_BUTTONS.triangle]: "hint",
        [DUALSENSE_BUTTONS.square]: "reset",
        [DUALSENSE_BUTTONS.dpadLeft]: "dpad_left",
        [DUALSENSE_BUTTONS.r3]: "toggle_cursor_snap",
      },
      menu: {
        [DUALSENSE_BUTTONS.cross]: "interact",
        [DUALSENSE_BUTTONS.circle]: "cancel",
        [DUALSENSE_BUTTONS.dpadDown]: "dpad_down",
      },
    };
    for (const [context, buttons] of Object.entries(expectations) as [InputContext, Record<string, GameAction>][]) {
      for (const [index, action] of Object.entries(buttons)) {
        const { pads, poll } = setup(context);
        const pad = makePad();
        pads.push(pad);
        poll();
        press(pad, Number(index));
        const frame = poll();
        expect([...frame.pressed], `${context} button ${index}`).toEqual([action]);
      }
    }
  });

  it("routes sticks by context: classic flicks step/turn once, close-ups drive the cursor", () => {
    const classic = setup("classic");
    const pad = makePad();
    classic.pads.push(pad);
    classic.poll();
    pad.axes[1] = -1;
    let frame = classic.poll();
    expect([...frame.pressed]).toEqual(["step_forward"]);
    expect(frame.walk).toEqual({ forward: 0, strafe: 0 }); // No free-roam walking on the node rail.
    expect(classic.poll().pressed.size).toBe(0); // Held stick: no auto-repeat.
    pad.axes[1] = -0.5; // Still above the re-arm threshold.
    expect(classic.poll().pressed.size).toBe(0);
    pad.axes[1] = 0;
    classic.poll();
    pad.axes[0] = 0.9;
    expect([...classic.poll().pressed]).toEqual(["turn_right"]);
    // Right stick free-pans inside the node.
    pad.axes[0] = 0;
    pad.axes[2] = -1;
    expect(classic.poll(0.02).look.yaw).toBeCloseTo(2.2 * 0.02, 12);

    const closeup = setup("closeup");
    const pad2 = makePad();
    closeup.pads.push(pad2);
    closeup.poll();
    pad2.axes[0] = 1;
    frame = closeup.poll();
    expect(frame.cursorStick).toEqual({ x: 1, y: 0 });
    expect(frame.walk).toEqual({ forward: 0, strafe: 0 });
    expect(frame.pressed.size).toBe(0);
  });

  it("maps keyboard quick keys and classic stepping per context", () => {
    const free = setup("free");
    for (const [code, action] of [["KeyI", "inventory"], ["KeyJ", "notebook"], ["KeyP", "phone"], ["KeyM", "map"], ["KeyE", "interact"], ["Escape", "menu"]] as const) {
      free.key(code);
      expect([...free.poll().pressed], code).toEqual([action]);
      free.keyUp(code);
    }

    const classic = setup("classic");
    for (const [code, action] of [["KeyW", "step_forward"], ["ArrowUp", "step_forward"], ["KeyS", "step_back"], ["KeyA", "step_left"], ["KeyD", "step_right"], ["ArrowLeft", "turn_left"], ["ArrowRight", "turn_right"]] as const) {
      classic.key(code);
      const frame = classic.poll();
      expect([...frame.pressed], code).toEqual([action]);
      expect(frame.walk).toEqual({ forward: 0, strafe: 0 });
      classic.keyUp(code);
    }

    const closeup = setup("closeup");
    closeup.key("Escape");
    expect([...closeup.poll().pressed]).toEqual(["cancel"]);
    closeup.key("ArrowLeft");
    expect([...closeup.poll().pressed]).toEqual(["dpad_left"]);
  });

  it("leaves typing and native button activation alone", () => {
    const { key, poll } = setup("free");
    key("KeyE", { target: { tagName: "INPUT" } });
    key("Enter", { target: { tagName: "BUTTON" } });
    key("KeyW", { target: { tagName: "TEXTAREA" } });
    key("KeyC", { ctrlKey: true });
    const frame = poll();
    expect(frame.pressed.size).toBe(0);
    expect(frame.walk).toEqual({ forward: 0, strafe: 0 });
  });

  it("feeds HUD-injected actions through the same edge queue", () => {
    const { input, poll } = setup("classic");
    input.injectAction("toggle_nav");
    input.injectAction("shimmer");
    expect([...poll().pressed].sort()).toEqual(["shimmer", "toggle_nav"]);
    expect(poll().pressed.size).toBe(0);
  });

  it("releases held movement and button latches on focus loss", () => {
    const { win, pads, poll, key, pointer } = setup("free");
    const pad = makePad();
    pads.push(pad);
    poll();
    key("KeyW");
    key("ShiftLeft");
    press(pad, DUALSENSE_BUTTONS.cross);
    pointer("pointerdown", 1, 400, 200);
    pointer("pointermove", 1, 500, 200);
    expect(poll().walk.forward).toBe(1);

    pointer("pointermove", 1, 600, 200);
    key("KeyJ");
    win.emit("blur");
    // ✕ is still physically held when focus returns: no phantom press, no stale movement.
    const frame = poll();
    expect(frame.walk).toEqual({ forward: 0, strafe: 0 });
    expect(frame.brisk).toBe(false);
    expect(frame.look).toEqual({ yaw: 0, pitch: 0 });
    expect(frame.pressed.size).toBe(0);
    expect(poll().pressed.size).toBe(0);
    // A fresh press after release works again.
    press(pad, DUALSENSE_BUTTONS.cross, false);
    poll();
    press(pad, DUALSENSE_BUTTONS.cross);
    expect(poll().pressed.has("interact")).toBe(true);

    key("KeyW");
    expect(poll().walk.forward).toBe(1);
    win.document.visibilityState = "hidden";
    win.document.emit("visibilitychange");
    expect(poll().walk).toEqual({ forward: 0, strafe: 0 });
  });

  it("stops walking when a panel takes over the context", () => {
    const { input, poll, key } = setup("free");
    key("KeyW");
    expect(poll().walk.forward).toBe(1);
    input.setContext("menu");
    const frame = poll();
    expect(frame.walk).toEqual({ forward: 0, strafe: 0 });
    expect(frame.held.has("step_forward")).toBe(false);
  });

  it("removes every listener on detach", () => {
    const { target, win, detach, input } = setup("free");
    expect(target.listenerCount()).toBeGreaterThan(0);
    detach();
    expect(target.listenerCount()).toBe(0);
    expect(win.listenerCount()).toBe(0);
    expect(win.document.listenerCount()).toBe(0);
    input.dispose();
  });
});

// ---------------------------------------------------------------------------------
// Touch
// ---------------------------------------------------------------------------------

describe("Step 3A touch roles", () => {
  it("tracks a left walk stick, a right look drag and taps by pointer id", () => {
    const { pointer, poll } = setup("free");

    // Left thumb: floating stick anchored where it lands.
    pointer("pointerdown", 1, 100, 300, "touch");
    let frame = poll();
    expect(frame.touchStick).toEqual({ active: true, originX: 100, originY: 300, x: 0, y: 0 });
    pointer("pointermove", 1, 100, 300 - TOUCH_STICK_RADIUS_PX / 2, "touch");
    frame = poll();
    expect(frame.touchStick?.y).toBeCloseTo(-0.5, 12);
    expect(frame.walk.forward).toBeGreaterThan(0.3);
    expect(frame.walk.forward).toBeLessThan(0.5);
    expect(frame.brisk).toBe(false);
    expect(frame.look).toEqual({ yaw: 0, pitch: 0 }); // The stick thumb never turns the camera.

    // Right thumb: drag-look, tracked independently.
    pointer("pointerdown", 2, 600, 200, "touch");
    pointer("pointermove", 2, 650, 200, "touch");
    frame = poll();
    expect(frame.look.yaw).toBeCloseTo((-2.4 * 50) / 800, 12);
    expect(frame.walk.forward).toBeGreaterThan(0.3);

    // Full deflection walks briskly; dragging past the ring pulls the origin along.
    pointer("pointermove", 1, 100, 300 - TOUCH_STICK_RADIUS_PX * 2, "touch");
    frame = poll();
    expect(frame.touchStick?.y).toBeCloseTo(-1, 12);
    expect(frame.touchStick?.originY).toBeCloseTo(300 - TOUCH_STICK_RADIUS_PX, 9);
    expect(frame.walk.forward).toBeCloseTo(1, 12);
    expect(frame.brisk).toBe(true);

    // A third finger is only a tap.
    pointer("pointerdown", 3, 700, 100, "touch");
    pointer("pointerup", 3, 700, 100, "touch");
    frame = poll();
    expect(frame.pointer).toEqual({ x: 700, y: 100, tapped: true });
    expect(poll().pointer?.tapped).toBe(false);

    // The OS cancels the walk thumb: the stick releases, the look drag continues.
    pointer("pointercancel", 1, 0, 0, "touch");
    pointer("pointermove", 2, 660, 200, "touch");
    frame = poll();
    expect(frame.walk).toEqual({ forward: 0, strafe: 0 });
    expect(frame.touchStick?.active).toBe(false);
    expect(frame.look.yaw).toBeCloseTo((-2.4 * 10) / 800, 12);
    expect(frame.pointer?.tapped).toBe(false); // A cancelled touch is never a tap.

    // Lifting the look thumb after a drag is not a tap either.
    pointer("pointerup", 2, 660, 200, "touch");
    expect(poll().pointer?.tapped).toBe(false);
  });

  it("uses swipe-pan and taps in Classic mode with no virtual stick", () => {
    const { pointer, poll } = setup("classic");
    pointer("pointerdown", 1, 100, 300, "touch"); // Left half, but Classic has no stick.
    pointer("pointermove", 1, 180, 300, "touch");
    let frame = poll();
    expect(frame.touchStick).toBeNull();
    expect(frame.walk).toEqual({ forward: 0, strafe: 0 });
    expect(frame.look.yaw).toBeCloseTo((-2.4 * 80) / 800, 12);
    pointer("pointerup", 1, 180, 300, "touch");
    expect(poll().pointer?.tapped).toBe(false);

    // Tapping a chevron / hotspot: small jitter inside the slop still counts as a tap.
    pointer("pointerdown", 2, 400, 60, "touch");
    pointer("pointermove", 2, 404, 63, "touch");
    pointer("pointerup", 2, 404, 63, "touch");
    frame = poll();
    expect(frame.pointer).toEqual({ x: 404, y: 63, tapped: true });
    expect(frame.look).toEqual({ yaw: 0, pitch: 0 });
  });

  it("does not turn a long press into a tap", () => {
    const { pointer, poll, clock } = setup("classic");
    pointer("pointerdown", 1, 400, 200, "touch");
    clock.ms += 900;
    pointer("pointerup", 1, 400, 200, "touch");
    expect(poll().pointer?.tapped).toBe(false);
  });
});

// ---------------------------------------------------------------------------------
// Haptics
// ---------------------------------------------------------------------------------

describe("Step 3A DualSense haptics", () => {
  it("defines a valid pattern for every TriInputSpec haptic id used by the 24 puzzles", () => {
    const contractPatterns = TriInputSpecSchema.shape.hapticFeedbackPattern.options;
    expect(contractPatterns.length).toBe(7);
    const ids = new Set<HapticPatternId>([...contractPatterns, "brass_lock_click", "second_chance_thud"]);
    for (const puzzleId of PUZZLE_IDS) {
      ids.add(CANONICAL_PUZZLES[puzzleId].triInputSpec.hapticFeedbackPattern);
    }
    expect(Object.keys(HAPTIC_PATTERNS).sort()).toEqual([...ids].sort());
    for (const id of ids) {
      const pulses = HAPTIC_PATTERNS[id];
      expect(pulses.length, id).toBeGreaterThan(0);
      for (const pulse of pulses) {
        expect(pulse.durationMs, id).toBeGreaterThan(0);
        expect(pulse.weak, id).toBeGreaterThanOrEqual(0);
        expect(pulse.weak, id).toBeLessThanOrEqual(1);
        expect(pulse.strong, id).toBeGreaterThanOrEqual(0);
        expect(pulse.strong, id).toBeLessThanOrEqual(1);
        expect(Math.max(pulse.weak, pulse.strong), id).toBeGreaterThan(0);
      }
      expect(hapticPatternDurationMs(id), id).toBeLessThanOrEqual(1500);
    }
  });

  it("plays dual-rumble pulses in sequence on the vibration actuator", () => {
    const { input, pads, timers, poll } = setup("closeup");
    const pad = makePad();
    pads.push(pad);
    poll();
    input.rumble("heavy_knife_switch_clunk");
    const pulses = HAPTIC_PATTERNS.heavy_knife_switch_clunk;
    expect(pad.vibrationActuator!.playEffect).toHaveBeenCalledTimes(1);
    expect(pad.vibrationActuator!.playEffect).toHaveBeenLastCalledWith("dual-rumble", {
      startDelay: 0,
      duration: pulses[0]!.durationMs,
      weakMagnitude: pulses[0]!.weak,
      strongMagnitude: pulses[0]!.strong,
    });
    expect(timers).toHaveLength(1);
    expect(timers[0]!.delayMs).toBe(pulses[0]!.durationMs + (pulses[0]!.gapMs ?? 0));
    timers[0]!.callback();
    expect(pad.vibrationActuator!.playEffect).toHaveBeenCalledTimes(2);
    expect(pad.vibrationActuator!.playEffect).toHaveBeenLastCalledWith("dual-rumble", expect.objectContaining({
      duration: pulses[1]!.durationMs,
      strongMagnitude: pulses[1]!.strong,
    }));
  });

  it("cancels a pattern that is replaced and is a no-op without haptics", () => {
    const { input, pads, timers, poll } = setup("closeup");
    expect(() => input.rumble("electric_arc_buzz")).not.toThrow(); // No controller at all.

    const pad = makePad();
    pads.push(pad);
    poll();
    input.rumble("electric_arc_buzz");
    input.rumble("brass_tumbler_click");
    expect(pad.vibrationActuator!.reset).toHaveBeenCalledTimes(1);
    const calls = pad.vibrationActuator!.playEffect.mock.calls.length;
    timers[0]!.callback(); // The replaced pattern's continuation must not fire.
    expect(pad.vibrationActuator!.playEffect.mock.calls.length).toBe(calls);

    pads[0] = makePad({ vibrationActuator: null });
    expect(() => input.rumble("foghorn_bass_swell")).not.toThrow();
  });
});

// ---------------------------------------------------------------------------------
// NDC projection and the magnetic cursor
// ---------------------------------------------------------------------------------

describe("Step 3A hotspot projection", () => {
  const rect = { left: 10, top: 20, width: 800, height: 400 };
  const camera = new PerspectiveCamera(60, 2, 0.1, 100);
  camera.position.set(0, 1.6, 0);
  camera.updateProjectionMatrix();

  it("projects to CSS pixels in the canvas rectangle with no DPR factor", () => {
    const centre = projectHotspot([0, 1.6, -5], camera, rect)!;
    expect(centre.x).toBeCloseTo(410, 9);
    expect(centre.y).toBeCloseTo(220, 9);

    // Top edge of the vertical FOV at 5 m → top of the rectangle (CSS px, not ×DPR).
    const top = 1.6 + 5 * Math.tan((30 * Math.PI) / 180);
    const edge = projectHotspot({ x: 0, y: top - 1e-9, z: -5 }, camera, rect)!;
    expect(edge.y).toBeCloseTo(20, 4);

    const original = Object.getOwnPropertyDescriptor(globalThis, "devicePixelRatio");
    Object.defineProperty(globalThis, "devicePixelRatio", { value: 3, configurable: true });
    try {
      const again = projectHotspot({ position: [0, 1.6, -5] }, camera, rect)!;
      expect(again.x).toBeCloseTo(410, 9);
      expect(again.y).toBeCloseTo(220, 9);
    } finally {
      if (original) Object.defineProperty(globalThis, "devicePixelRatio", original);
      else delete (globalThis as { devicePixelRatio?: number }).devicePixelRatio;
    }

    // Projection and un-projection share one origin.
    const ndc = cursorToNdc(centre, rect);
    expect(ndc.x).toBeCloseTo(0, 12);
    expect(ndc.y).toBeCloseTo(0, 12);
    expect(cursorToNdc({ x: 10, y: 20 }, rect).toArray()).toEqual([-1, 1]);
  });

  it("rejects anchors behind the camera or outside the clip volume", () => {
    expect(projectHotspot([0, 1.6, 5], camera, rect)).toBeNull(); // Behind (would mirror on screen).
    expect(projectHotspot([0, 1.6, 0], camera, rect)).toBeNull(); // At the eye: w = 0.
    expect(projectHotspot([50, 1.6, -5], camera, rect)).toBeNull(); // Off to the side.
    expect(projectHotspot([0, 40, -5], camera, rect)).toBeNull(); // Above.
    expect(projectHotspot([0, 1.6, -0.05], camera, rect)).toBeNull(); // Nearer than the near plane.
    expect(projectHotspot([0, 1.6, -150], camera, rect)).toBeNull(); // Beyond the far plane.
    expect(projectHotspot([Number.NaN, 0, -5], camera, rect)).toBeNull();
  });

  it("follows the camera's current world transform", () => {
    const turned = new PerspectiveCamera(60, 2, 0.1, 100);
    turned.rotation.set(0, Math.PI / 2, 0); // Positive yaw looks toward −X.
    expect(projectHotspot([-5, 0, 0], turned, rect)!.x).toBeCloseTo(410, 6);
    expect(projectHotspot([5, 0, 0], turned, rect)).toBeNull();
  });
});

describe("Step 3A magnetic sleuth cursor", () => {
  const rect = { left: 0, top: 0, width: 800, height: 600 };
  const target: CursorTarget = { id: "hotspot_b", cssPosition: { x: 400, y: 300 }, eligible: true };
  const at = (x: number, y: number, extra: Partial<CursorState> = {}): CursorState => ({
    position: { x, y },
    velocity: { x: 0, y: 0 },
    ...extra,
  });
  const steady = (state: CursorState, stick: { x: number; y: number }, targets: CursorTarget[], seconds: number) => {
    let next = state;
    for (let i = 0; i < Math.round(seconds * 120); i += 1) {
      next = updateMagneticCursor(next, stick, targets, 1 / 120, rect);
    }
    return next;
  };

  it("moves at 700 CSS px/s with exact, frame-rate independent smoothing", () => {
    const coarse = updateMagneticCursor(at(100, 100), { x: 1, y: 0 }, [], 0.1, rect);
    let fine = at(100, 100);
    for (let i = 0; i < 10; i += 1) fine = updateMagneticCursor(fine, { x: 1, y: 0 }, [], 0.01, rect);
    expect(fine.position.x).toBeCloseTo(coarse.position.x, 9);
    expect(fine.velocity.x).toBeCloseTo(coarse.velocity.x, 9);

    // Closed form: Δ = vGoal·dt + (v0 − vGoal)(1 − e^(−λdt))/λ.
    const expected = 100 + 700 * 0.1 - (700 * (1 - Math.exp(-1.8))) / 18;
    expect(coarse.position.x).toBeCloseTo(expected, 9);
    expect(coarse.velocity.x).toBeCloseTo(700 * (1 - Math.exp(-1.8)), 9);

    const cruising = steady(at(100, 300), { x: 1, y: 0 }, [], 0.5);
    expect(cruising.velocity.x).toBeCloseTo(700, 0);
  });

  it("captures within 48 px, holds to 64 px and releases beyond it", () => {
    expect(updateMagneticCursor(at(360, 300), { x: 0, y: 0 }, [target], 1 / 60, rect).targetId).toBe("hotspot_b");
    // 60 px away: outside the capture radius, so no fresh capture…
    expect(updateMagneticCursor(at(340, 300), { x: 0, y: 0 }, [target], 1 / 60, rect).targetId).toBeUndefined();
    // …but an existing capture is held out to the 64 px release radius.
    expect(
      updateMagneticCursor(at(340, 300, { targetId: "hotspot_b" }), { x: 0, y: 0 }, [target], 1 / 60, rect).targetId,
    ).toBe("hotspot_b");
    expect(
      updateMagneticCursor(at(330, 300, { targetId: "hotspot_b" }), { x: 0, y: 0 }, [target], 1 / 60, rect).targetId,
    ).toBeUndefined();
  });

  it("requires a gentle stick to capture and releases on a firm push away", () => {
    // Sweeping through at magnitude 0.9 never captures.
    expect(updateMagneticCursor(at(380, 300), { x: 0.9, y: 0 }, [target], 1 / 60, rect).targetId).toBeUndefined();
    // Gentle approach captures.
    const captured = updateMagneticCursor(at(380, 300), { x: 0.5, y: 0 }, [target], 1 / 60, rect);
    expect(captured.targetId).toBe("hotspot_b");
    // A firm push toward the target keeps it; a firm push away releases immediately.
    expect(updateMagneticCursor(captured, { x: 0.9, y: 0 }, [target], 1 / 60, rect).targetId).toBe("hotspot_b");
    expect(updateMagneticCursor(captured, { x: -0.9, y: 0 }, [target], 1 / 60, rect).targetId).toBeUndefined();
    // A gentle push away stays captured (damped) until the 64 px radius.
    expect(updateMagneticCursor(captured, { x: -0.5, y: 0 }, [target], 1 / 60, rect).targetId).toBe("hotspot_b");
  });

  it("damps velocity near the target but never attracts or selects on its own", () => {
    // On the target, w = 1 → goal speed 700 × 0.35.
    const onTarget = steady(at(400, 300, { targetId: "hotspot_b" }), { x: 0, y: 0.5 }, [], 0);
    expect(onTarget.position).toEqual({ x: 400, y: 300 });
    const damped = updateMagneticCursor(at(400, 300), { x: 0.5, y: 0 }, [target], 1 / 60, rect);
    const free = updateMagneticCursor(at(400, 300), { x: 0.5, y: 0 }, [], 1 / 60, rect);
    expect(damped.velocity.x / free.velocity.x).toBeCloseTo(1 - MAGNETIC_CURSOR.maxDamping, 9);
    expect(damped.position.x - 400).toBeLessThan(free.position.x - 400);

    // Half-way out (32 px): w = 0.25.
    const half = updateMagneticCursor(at(368, 300), { x: 0, y: 0.5 }, [target], 1 / 60, rect);
    const halfFree = updateMagneticCursor(at(368, 300), { x: 0, y: 0.5 }, [], 1 / 60, rect);
    expect(half.velocity.y / halfFree.velocity.y).toBeCloseTo(1 - 0.65 * 0.25, 9);

    // Releasing the stick beside a target: the cursor does not drift toward it.
    const resting = steady(at(370, 300), { x: 0, y: 0 }, [target], 1);
    expect(resting.position).toEqual({ x: 370, y: 300 });
    expect(resting.velocity).toEqual({ x: 0, y: 0 });
    expect(cursorCanActivate(resting, [target])).toBe(true);
    expect(cursorCanActivate(at(100, 100), [target])).toBe(false);
  });

  it("drops ineligible targets and breaks ties by nearest, then hotspot id", () => {
    const hidden: CursorTarget = { ...target, eligible: false };
    expect(updateMagneticCursor(at(390, 300), { x: 0, y: 0 }, [hidden], 1 / 60, rect).targetId).toBeUndefined();
    const lost = updateMagneticCursor(at(390, 300, { targetId: "hotspot_b" }), { x: 0, y: 0 }, [hidden], 1 / 60, rect);
    expect(lost.targetId).toBeUndefined();
    expect(cursorCanActivate(at(390, 300, { targetId: "hotspot_b" }), [hidden])).toBe(false);

    const near: CursorTarget = { id: "hotspot_z", cssPosition: { x: 395, y: 300 }, eligible: true };
    expect(updateMagneticCursor(at(390, 300), { x: 0, y: 0 }, [target, near], 1 / 60, rect).targetId).toBe("hotspot_z");
    const twinA: CursorTarget = { id: "hotspot_a", cssPosition: { x: 380, y: 300 }, eligible: true };
    expect(updateMagneticCursor(at(390, 300), { x: 0, y: 0 }, [target, twinA], 1 / 60, rect).targetId).toBe("hotspot_a");
    // The current target is kept even when another becomes nearer.
    expect(
      updateMagneticCursor(at(390, 300, { targetId: "hotspot_b" }), { x: 0, y: 0 }, [target, near], 1 / 60, rect).targetId,
    ).toBe("hotspot_b");
  });

  it("clamps to the canvas and clears outward velocity at the boundary", () => {
    const pushed = steady(at(780, 300), { x: 1, y: 0.2 }, [], 0.5);
    expect(pushed.position.x).toBe(800);
    expect(pushed.velocity.x).toBe(0);
    expect(pushed.velocity.y).toBeGreaterThan(0); // Tangential motion continues.
    const back = updateMagneticCursor(pushed, { x: -1, y: 0 }, [], 1 / 60, rect);
    expect(back.position.x).toBeLessThan(800);
    expect(MAGNETIC_CURSOR.minHitTargetPx).toBeGreaterThanOrEqual(44);
  });
});

// ---------------------------------------------------------------------------------
// PerformanceGovernor
// ---------------------------------------------------------------------------------

const BUDGETS = loadZoneGraphicsBudgets();
const PARLOR: ZoneGraphicsBudget = BUDGETS.zones.find((zone) => zone.zoneId === "zone_1a_parlor")!;

interface Load {
  readonly fps: number;
  readonly triangles: number;
  readonly visible?: number;
  readonly draws?: number;
}

/** Feeds steady frames and records every tier / DPR / cap change with its timestamp. */
class Sim {
  now = 0;
  readonly events: { at: number; tier: GraphicsTierId; dpr: number; fpsCap: number | undefined; kind: string }[] = [];
  constructor(
    public state: GovernorState,
    public mode: GraphicsPreset = "auto",
    public budget: ZoneGraphicsBudget = PARLOR,
  ) {}

  run(seconds: number, load: Load, predicted?: number): this {
    const dt = 1 / load.fps;
    const frames = Math.round(seconds * load.fps);
    for (let i = 0; i < frames; i += 1) {
      this.now += dt;
      const before = this.state;
      this.state = updateGovernor(
        before,
        {
          now: this.now,
          dt,
          totalTriangles: load.triangles,
          visibleTriangles: load.visible ?? load.triangles,
          visibleDrawCalls: load.draws ?? 20,
        },
        this.budget,
        this.mode,
        predicted,
      );
      if (
        this.state.tier !== before.tier ||
        this.state.dpr !== before.dpr ||
        this.state.fpsCap !== before.fpsCap
      ) {
        this.events.push({
          at: this.now,
          tier: this.state.tier,
          dpr: this.state.dpr,
          fpsCap: this.state.fpsCap,
          kind: this.state.lastDecision?.kind ?? "",
        });
      }
    }
    return this;
  }
}

const LIGHT: Load = { fps: 60, triangles: 20_000, draws: 20 };
const HEAVY: Load = { fps: 30, triangles: 20_000, draws: 20 };

describe("Step 3A PerformanceGovernor policy", () => {
  it("measures fps and triangles/second over the rolling two-second window", () => {
    const sim = new Sim(createGovernorState("laptop", 0), "laptop");
    sim.run(5, { fps: 60, triangles: 50_000 });
    const { metrics, samples } = sim.state;
    expect(metrics.fps).toBeCloseTo(60, 6);
    expect(metrics.meanTrianglesPerFrame).toBeCloseTo(50_000, 6);
    // Steady state: K/T equals renderer.info.render.triangles × fps.
    expect(metrics.trianglesPerSecond).toBeCloseTo(50_000 * 60, 3);
    expect(metrics.windowSeconds).toBeGreaterThanOrEqual(2 - 1e-9);
    expect(metrics.windowSeconds).toBeLessThan(2 + 1 / 60 + 1e-9);
    expect(samples.length).toBeGreaterThanOrEqual(120);
    expect(samples.length).toBeLessThanOrEqual(121);
    expect(metrics.load).toBeCloseTo(Math.max(3_000_000 / 18_000_000, 50_000 / 155_000, 20 / 120), 9);

    // Uneven frames: fps = N/T and TPS = K/T, not the last frame's triangle count × fps.
    let state = createGovernorState("laptop", 0);
    let now = 0;
    for (let i = 0; i < 400; i += 1) {
      const slow = i % 2 === 0;
      const dt = slow ? 1 / 30 : 1 / 90;
      now += dt;
      state = updateGovernor(
        state,
        { now, dt, totalTriangles: slow ? 40_000 : 10_000, visibleTriangles: 9_000, visibleDrawCalls: 10 },
        PARLOR,
        "laptop",
        undefined,
      );
    }
    const frames = state.samples.length;
    const seconds = state.samples.reduce((sum, sample) => sum + sample.dt, 0);
    const triangles = state.samples.reduce((sum, sample) => sum + sample.totalTriangles, 0);
    expect(state.metrics.fps).toBeCloseTo(frames / seconds, 9);
    expect(state.metrics.trianglesPerSecond).toBeCloseTo(triangles / seconds, 6);
    expect(state.metrics.meanTrianglesPerFrame).toBeCloseTo(triangles / frames, 6);
    expect(state.metrics.fps).toBeCloseTo(45, 0);
    expect(state.metrics.trianglesPerSecond).toBeCloseTo(25_000 * 45, -4);
    // Invalid frames are ignored rather than poisoning the window.
    expect(updateGovernor(state, { now: now + 1, dt: 0, totalTriangles: 1, visibleTriangles: 1, visibleDrawCalls: 1 }, PARLOR, "laptop", undefined)).toBe(state);
  });

  it("makes no decision before a full window exists", () => {
    const sim = new Sim(createGovernorState("ultra", 0)).run(1.9, { fps: 10, triangles: 300_000 });
    expect(sim.state.tier).toBe("ultra");
    expect(sim.state.overloadSince).toBeUndefined();
    expect(sim.state.lastDecision).toBeUndefined();
    expect(sim.events).toEqual([]);
  });

  it("drops one tier after one second of sustained overload", () => {
    const sim = new Sim(createGovernorState("laptop", 0)).run(2.8, HEAVY);
    expect(sim.state.tier).toBe("laptop"); // Full window at 2 s, but not yet 1 s of overload.
    expect(sim.state.overloadSince).toBeCloseTo(2, 1);
    sim.run(0.6, HEAVY);
    expect(sim.state.tier).toBe("mobile");
    expect(sim.events).toHaveLength(1);
    expect(sim.events[0]!.kind).toBe("downgrade");
    expect(sim.events[0]!.at).toBeGreaterThanOrEqual(3 - 1e-6);
    expect(sim.events[0]!.at).toBeLessThan(3.3);
    // Counters and window were reset with the change.
    expect(sim.state.samples.length).toBeLessThan(20);
    // A startup downgrade is not a failed upgrade, so nothing is banned.
    expect(sim.state.failedTierUntil).toEqual({});
  });

  it("tolerates a brief hitch and clears a short overload without changing tier", () => {
    // A 0.3 s stutter barely moves the two-second mean (55.5 fps ≥ 51).
    const hitch = new Sim(createGovernorState("laptop", 0));
    hitch.run(4, { fps: 60, triangles: 120_000 });
    hitch.run(0.3, { fps: 30, triangles: 120_000 });
    hitch.run(6, { fps: 60, triangles: 120_000 });
    expect(hitch.events).toEqual([]);
    expect(hitch.state.overloadSince).toBeUndefined();

    // Overload that ends before one second of consecutive evaluations resets the timer:
    // 2.3 s of slow start-up frames, then the mean recovers 0.5 s later.
    const spike = new Sim(createGovernorState("laptop", 0));
    spike.run(2.3, HEAVY);
    expect(spike.state.overloadSince).toBeCloseTo(2, 1);
    spike.run(0.75, { fps: 120, triangles: 20_000 });
    expect(spike.state.overloadSince).toBeUndefined();
    spike.run(6, LIGHT);
    expect(spike.events).toEqual([]);
    expect(spike.state.tier).toBe("laptop");
  });

  it("locks out another tier change for five seconds after a change", () => {
    const sim = new Sim(createGovernorState("ultra", 0)).run(12, HEAVY);
    const downgrades = sim.events.filter((event) => event.kind === "downgrade");
    expect(downgrades.map((event) => event.tier)).toEqual(["laptop", "mobile"]);
    const gap = downgrades[1]!.at - downgrades[0]!.at;
    // Without the lockout the second drop would come ~3 s later (2 s window + 1 s persistence).
    expect(gap).toBeGreaterThanOrEqual(GOVERNOR_POLICY.changeLockoutSeconds - 1e-6);
    expect(gap).toBeLessThan(GOVERNOR_POLICY.changeLockoutSeconds + 0.5);
  });

  it("upgrades one tier at a capped 60 FPS only with sustained headroom and a safe prediction", () => {
    const safePrediction = 0.5 * 18_000_000;

    // No trustworthy prediction: never upgrade.
    const blind = new Sim(createGovernorState("mobile", 0, { deviceDpr: 2 })).run(40, LIGHT);
    expect(blind.state.tier).toBe("mobile");
    expect(blind.events).toEqual([]);

    // Prediction at or above 80% of the next tier's TPS budget: no upgrade.
    const tight = new Sim(createGovernorState("mobile", 0, { deviceDpr: 2 })).run(40, LIGHT, 0.8 * 18_000_000);
    expect(tight.state.tier).toBe("mobile");

    const sim = new Sim(createGovernorState("mobile", 0, { deviceDpr: 2 }));
    sim.run(11.5, LIGHT, safePrediction);
    expect(sim.state.tier).toBe("mobile"); // 2 s window + 10 s headroom not yet reached.
    sim.run(1, LIGHT, safePrediction);
    expect(sim.state.tier).toBe("laptop");
    expect(sim.state.dpr).toBe(1.75);
    expect(sim.events).toHaveLength(1);
    expect(sim.events[0]!.kind).toBe("upgrade");

    // One tier at a time, and never again inside the 15 s cooldown.
    const ultraPrediction = 0.5 * 45_000_000;
    sim.run(14, LIGHT, ultraPrediction);
    expect(sim.state.tier).toBe("laptop");
    sim.run(1.5, LIGHT, ultraPrediction);
    expect(sim.state.tier).toBe("ultra");
    sim.run(60, LIGHT, ultraPrediction);
    expect(sim.state.tier).toBe("ultra");
    expect(sim.events.map((event) => event.kind)).toEqual(["upgrade", "upgrade"]);
  });

  it("bans a failed upgrade for sixty seconds, then allows a retry", () => {
    const prediction = 0.5 * 18_000_000;
    const sim = new Sim(createGovernorState("mobile", 0, { deviceDpr: 2 })).run(12.5, LIGHT, prediction);
    expect(sim.state.tier).toBe("laptop");
    const upgradedAt = sim.events[0]!.at;

    // The higher tier cannot hold its frame rate.
    sim.run(6, HEAVY, prediction);
    expect(sim.state.tier).toBe("mobile");
    const failedAt = sim.events[1]!.at;
    expect(failedAt - upgradedAt).toBeGreaterThanOrEqual(GOVERNOR_POLICY.changeLockoutSeconds - 1e-6);
    expect(sim.state.failedTierUntil.laptop).toBeCloseTo(failedAt + 60, 6);

    // Stable workload with headroom: without the ban this would re-upgrade ~15 s later
    // and ping-pong forever.
    sim.run(55, LIGHT, prediction);
    expect(sim.state.tier).toBe("mobile");
    expect(sim.events).toHaveLength(2);

    sim.run(8, LIGHT, prediction);
    expect(sim.state.tier).toBe("laptop");
    expect(sim.events[2]!.at).toBeGreaterThanOrEqual(failedAt + 60 - 1e-6);

    // A changed zone clears the ban but still needs a fresh window and eligibility period.
    const banned = new Sim(createGovernorState("mobile", 0, { deviceDpr: 2 })).run(12.5, LIGHT, prediction).run(6, HEAVY, prediction);
    expect(banned.state.failedTierUntil.laptop).toBeDefined();
    banned.state = resetGovernorForZone(banned.state, banned.now);
    expect(banned.state.failedTierUntil).toEqual({});
    expect(banned.state.samples).toEqual([]);
    banned.run(11.5, LIGHT, prediction);
    expect(banned.state.tier).toBe("mobile");
    banned.run(5, LIGHT, prediction);
    expect(banned.state.tier).toBe("laptop");
  });

  it("holds its tier at stable boundaries between the overload and headroom thresholds", () => {
    // 54 fps: above 0.85×60 = 51 (not overloaded), below 0.97×60 = 58.2 (no headroom).
    const midFps = new Sim(createGovernorState("laptop", 0)).run(90, { fps: 54, triangles: 30_000 }, 1_000_000);
    expect(midFps.events).toEqual([]);
    expect(midFps.state.tier).toBe("laptop");

    // Full frame rate but load 0.77 (≥ 0.65): no upgrade, no downgrade.
    const midLoad = new Sim(createGovernorState("laptop", 0)).run(90, { fps: 60, triangles: 120_000 }, 1_000_000);
    expect(midLoad.events).toEqual([]);
    expect(midLoad.state.metrics.load).toBeCloseTo(120_000 / 155_000, 6);

    // Load just under 1.0 is not an overload; just over is.
    const edge = new Sim(createGovernorState("laptop", 0)).run(30, { fps: 60, triangles: 154_000 });
    expect(edge.state.tier).toBe("laptop");
    const over = new Sim(createGovernorState("laptop", 0)).run(30, { fps: 60, triangles: 156_000 });
    expect(over.state.tier).toBe("mobile");
  });

  it("never changes tier or DPR under a manual preset", () => {
    for (const tier of ["mobile", "laptop", "ultra"] as const) {
      const sim = new Sim(createGovernorState(tier, 0, { deviceDpr: 3 }), tier);
      const ceiling = effectiveTierBudget(PARLOR, tier).maxDpr;
      sim.run(40, { fps: 12, triangles: 500_000, draws: 400 }, 1);
      expect(sim.state.tier).toBe(tier);
      expect(sim.state.dpr).toBe(ceiling);
      expect(sim.state.fpsCap).toBeUndefined();
      expect(sim.state.metrics.unmetBudget).toBe(true);
      sim.run(60, LIGHT, 1);
      expect(sim.state.tier).toBe(tier);
      expect(sim.state.metrics.unmetBudget).toBe(false);
      expect(sim.events).toEqual([]);
    }

    // Selecting a manual preset pins that tier immediately, with a fresh window.
    const pinned = new Sim(createGovernorState("mobile", 0, { deviceDpr: 2 }), "ultra").run(0.1, LIGHT);
    expect(pinned.state.tier).toBe("ultra");
    expect(pinned.state.dpr).toBe(2);
    expect(pinned.events[0]!.kind).toBe("manual");
  });

  it("steps mobile DPR down by 0.1 to a 0.75 floor, at most every two seconds", () => {
    const sim = new Sim(createGovernorState("mobile", 0, { deviceDpr: 2 }));
    expect(sim.state.dpr).toBe(1.5);
    sim.run(60, HEAVY);
    expect(sim.state.tier).toBe("mobile");
    expect(sim.events.every((event) => event.kind === "dpr_down")).toBe(true);
    expect(sim.events.map((event) => event.dpr)).toEqual([1.4, 1.3, 1.2, 1.1, 1.0, 0.9, 0.8, 0.75]);
    for (let i = 1; i < sim.events.length; i += 1) {
      expect(sim.events[i]!.at - sim.events[i - 1]!.at).toBeGreaterThanOrEqual(2 - 1e-6);
    }
    expect(sim.state.dpr).toBe(0.75);
    // Still below target at minimum settings: reported, never reduced further.
    expect(sim.state.metrics.unmetBudget).toBe(true);
    expect(deriveGovernorSettings(sim.state, PARLOR).maxPointLights).toBe(2);
    expect(deriveGovernorSettings(sim.state, PARLOR).maxShadowLights).toBe(0);

    // Recovery uses the sustained-headroom / cooldown logic, one step at a time.
    sim.run(11.5, LIGHT);
    expect(sim.state.dpr).toBe(0.75); // 2 s window + 10 s of headroom not yet reached.
    sim.run(1, LIGHT);
    expect(sim.state.dpr).toBe(0.85);
    expect(sim.state.metrics.unmetBudget).toBe(false);
    sim.run(200, LIGHT);
    expect(sim.state.dpr).toBe(1.5);
    expect(sim.state.tier).toBe("mobile");
  });

  it("caps rendered FPS instead of DPR when geometry throughput alone is excessive", () => {
    const sim = new Sim(createGovernorState("mobile", 0, { deviceDpr: 2 }));
    // 60 fps × 100k triangles (shadow/extra passes) = 6M tris/s > 5M, visible scene within budget.
    sim.run(6, { fps: 60, triangles: 100_000, visible: 60_000, draws: 30 });
    expect(sim.state.fpsCap).toBe(50);
    expect(sim.state.dpr).toBe(1.5);
    expect(sim.events.map((event) => event.kind)).toEqual(["fps_cap"]);
    expect(deriveGovernorSettings(sim.state, PARLOR).fpsCap).toBe(50);

    // Rendering at the cap sits exactly on budget: stable, not "low fps", budget met.
    sim.run(30, { fps: 50, triangles: 100_000, visible: 60_000, draws: 30 });
    expect(sim.events).toHaveLength(1);
    expect(sim.state.metrics.trianglesPerSecond).toBeCloseTo(5_000_000, -2);
    expect(sim.state.metrics.unmetBudget).toBe(false);

    // The heavy pass goes away: the cap is lifted after sustained headroom.
    sim.run(11.5, { fps: 50, triangles: 20_000, visible: 20_000, draws: 20 });
    expect(sim.state.fpsCap).toBe(50);
    sim.run(1, { fps: 50, triangles: 20_000, visible: 20_000, draws: 20 });
    expect(sim.state.fpsCap).toBeUndefined();
    expect(sim.events.at(-1)!.kind).toBe("fps_cap_clear");
    expect(sim.state.dpr).toBe(1.5);

    // Visible geometry over budget on the lowest tier cannot be fixed by the governor.
    const tooMuch = new Sim(createGovernorState("mobile", 0)).run(10, { fps: 60, triangles: 70_000, visible: 70_000 });
    expect(tooMuch.state.metrics.unmetBudget).toBe(true);
    expect(tooMuch.state.dpr).toBe(1);
  });

  it("applies the tighter of zone budget and global hard caps, with an optional refresh ceiling", () => {
    for (const tier of ["mobile", "laptop", "ultra"] as const) {
      const effective = effectiveTierBudget(PARLOR, tier);
      expect(effective.maxVisibleTriangles).toBe(PARLOR.tiers[tier].maxVisibleTriangles);
      expect(effective.maxDrawCalls).toBe(PARLOR.tiers[tier].maxDrawCalls);
    }
    const loosened: ZoneGraphicsBudget = {
      ...PARLOR,
      tiers: {
        ...PARLOR.tiers,
        mobile: { ...PARLOR.tiers.mobile, maxActivePointLights: 6, activeShadowSpotOrDirLights: 2, shadowMapResolutionPx: 2048, maxDrawCalls: 240 },
      },
    };
    const clamped = effectiveTierBudget(loosened, "mobile");
    expect(clamped.maxPointLights).toBe(2);
    expect(clamped.maxShadowLights).toBe(0);
    expect(clamped.shadowMapSizePx).toBe(0);
    expect(clamped.maxDrawCalls).toBe(75);

    // A 30 Hz-locked phone is not "overloaded" for failing to reach 60.
    const locked = new Sim(createGovernorState("mobile", 0, { deviceDpr: 2, refreshRateHz: 30 })).run(30, HEAVY);
    expect(locked.events).toEqual([]);
    expect(deriveGovernorSettings(locked.state, PARLOR).targetFps).toBe(30);
  });

  it("derives light, shadow, fog and DPR ceilings for each tier", () => {
    const expected = {
      mobile: { maxPointLights: 2, maxShadowLights: 0, shadowMapSizePx: 0, dpr: 1.5, fogMode: "fog_exp2_2d_planes" },
      laptop: { maxPointLights: 4, maxShadowLights: 1, shadowMapSizePx: 1024, dpr: 1.75, fogMode: "fog_exp2_simplex_drift" },
      ultra: { maxPointLights: 6, maxShadowLights: 2, shadowMapSizePx: 2048, dpr: 2, fogMode: "multi_layer_depth_godrays" },
    } as const;
    for (const tier of ["mobile", "laptop", "ultra"] as const) {
      const settings = deriveGovernorSettings(createGovernorState(tier, 0, { deviceDpr: 3 }), PARLOR);
      expect(settings).toMatchObject({ tier, targetFps: 60, ...expected[tier] });
    }
    // A low-DPR display is never upscaled.
    expect(deriveGovernorSettings(createGovernorState("ultra", 0, { deviceDpr: 1 }), PARLOR).dpr).toBe(1);
    // Every zone and tier respects the global caps.
    for (const zone of BUDGETS.zones) {
      const caps = { mobile: [2, 0], laptop: [4, 1], ultra: [6, 2] } as const;
      for (const tier of ["mobile", "laptop", "ultra"] as const) {
        const settings = deriveGovernorSettings(createGovernorState(tier, 0, { deviceDpr: 2 }), zone);
        expect(settings.maxPointLights, zone.zoneId).toBeLessThanOrEqual(caps[tier][0]);
        expect(settings.maxShadowLights, zone.zoneId).toBeLessThanOrEqual(caps[tier][1]);
      }
    }
  });

  it("predicts next-tier throughput conservatively from real scene descriptors", () => {
    const parlor = ZONE_SCENES.zone_1a_parlor!;
    const usage = parlor.gpu.laptop;
    const visible =
      usage.nonInstancedTriangles +
      usage.instancedMeshes.reduce((sum, mesh) => sum + mesh.instanceCount * mesh.trianglesPerInstance, 0);
    const predicted = predictTierTrianglesPerSecond(usage, 60);
    expect(predicted).toBe((visible + usage.shadowCasterCount * usage.shadowPassTrianglesPerLight) * 60);
    expect(predicted).toBeLessThan(0.8 * PARLOR.tiers.laptop.maxTrianglesPerSecond);
  });

  it("suggests a conservative starting tier and never ultra", () => {
    expect(suggestInitialTier({ coarsePointer: true, deviceMemoryGb: 16, hardwareConcurrency: 12 })).toBe("mobile");
    expect(suggestInitialTier({ deviceMemoryGb: 4, hardwareConcurrency: 8 })).toBe("mobile");
    expect(suggestInitialTier({ hardwareConcurrency: 4 })).toBe("mobile");
    expect(suggestInitialTier({ maxTextureSize: 4096 })).toBe("mobile");
    expect(suggestInitialTier({})).toBe("laptop");
    expect(suggestInitialTier({ deviceMemoryGb: 64, hardwareConcurrency: 32, maxTextureSize: 16384, coarsePointer: false })).toBe("laptop");
  });
});

// ---------------------------------------------------------------------------------
// Runtime governor, light pool and shadow freeze
// ---------------------------------------------------------------------------------

function fakeRenderer() {
  const info = {
    autoReset: true,
    resets: 0,
    render: { triangles: 0, calls: 0 },
    reset() {
      this.render.triangles = 0;
      this.render.calls = 0;
      this.resets += 1;
    },
  };
  return {
    info,
    shadowMap: { enabled: true, autoUpdate: true, needsUpdate: false },
    pixelRatios: [] as number[],
    setPixelRatio(dpr: number) {
      this.pixelRatios.push(dpr);
    },
    /** Mimics WebGLRenderer.render(): auto-resets counters unless autoReset is off. */
    pass(triangles: number, calls: number) {
      if (info.autoReset) info.reset();
      info.render.triangles += triangles;
      info.render.calls += calls;
    },
  };
}

describe("Step 3A PerformanceGovernor runtime", () => {
  it("flags a visible draw-call overrun even when the authored scene descriptor is below budget", () => {
    const fake = fakeRenderer();
    const spotlight = new SpotLight();
    spotlight.castShadow = true;
    const shadowPass: WebGLRenderer["shadowMap"]["render"] = () => fake.pass(20_000, 16);
    const shadowMap = Object.assign(fake.shadowMap, { render: shadowPass });
    const renderer = {
      ...fake,
      render(scene: Scene, camera: PerspectiveCamera) {
        // Call the current shadow hook, as Three does between resetting and drawing the scene.
        shadowMap.render([spotlight], scene, camera);
        fake.pass(10_000, 121);
      },
    } as unknown as WebGLRenderer;
    const governor = new PerformanceGovernor({ zoneId: "zone_1a_parlor", preset: "laptop", now: () => 0 });
    const scene = new Scene();
    const camera = new PerspectiveCamera();

    for (let frame = 1; frame <= 240; frame += 1) {
      governor.renderFrame(renderer, scene, camera, frame * 1000 / 60);
    }

    expect(governor.metrics).toMatchObject({
      meanTrianglesPerFrame: 30_000,
      peakVisibleTriangles: 10_000,
      peakVisibleDrawCalls: 121,
      peakShadowCastingPointLights: 0,
      unmetBudget: true,
    });
    expect(shadowMap.render).toBe(shadowPass);
  });

  it("counts every pass of a displayed frame with autoReset disabled", () => {
    const renderer = fakeRenderer();
    const governor = new PerformanceGovernor({ zoneId: "zone_1a_parlor", preset: "laptop", deviceDpr: 2, now: () => 0 });
    let nowMs = 0;
    for (let frame = 0; frame < 200; frame += 1) {
      nowMs += 1000 / 60;
      governor.beginFrame(renderer);
      renderer.pass(9_764, 20); // Shadow pass.
      renderer.pass(12_000, 30); // Visible scene.
      renderer.pass(2, 1); // Post-processing quad.
      governor.endFrame(renderer, nowMs, { triangles: 12_000, drawCalls: 30 });
    }
    expect(renderer.info.autoReset).toBe(false);
    expect(renderer.info.resets).toBe(200); // Exactly once per displayed frame.
    expect(governor.metrics.meanTrianglesPerFrame).toBeCloseTo(21_766, 6);
    expect(governor.metrics.fps).toBeCloseTo(60, 3);
    expect(governor.metrics.trianglesPerSecond).toBeCloseTo(21_766 * 60, -1);
    // Visible-pass counters, not the all-pass total, are compared with the visible budget.
    expect(governor.metrics.load).toBeCloseTo(Math.max((21_766 * 60) / 18_000_000, 12_000 / 155_000, 30 / 120), 4);
    expect(governor.settings.tier).toBe("laptop");
    expect(governor.settings.dpr).toBe(1.75);
  });

  it("publishes tier changes, honours presets and resets on zone change or a hidden tab", () => {
    const renderer = fakeRenderer();
    const clock = { ms: 0 };
    const governor = new PerformanceGovernor({
      zoneId: "zone_1a_parlor",
      initialTier: "laptop",
      deviceDpr: 2,
      now: () => clock.ms,
      applyPixelRatio: true,
      predictTrianglesPerSecond: () => 1_000_000,
    });
    const changes: string[] = [];
    governor.onChange((settings) => changes.push(`${settings.tier}@${settings.dpr}`));
    const frames = (count: number, fps: number, triangles: number) => {
      for (let i = 0; i < count; i += 1) {
        clock.ms += 1000 / fps;
        governor.beginFrame(renderer);
        renderer.pass(triangles, 20);
        governor.endFrame(renderer, clock.ms);
      }
    };

    expect(governor.preset).toBe("auto");
    frames(30 * 4, 30, 20_000); // Four seconds at half the target frame rate.
    expect(governor.settings.tier).toBe("mobile");
    expect(governor.settings.maxPointLights).toBe(2);
    expect(governor.settings.maxShadowLights).toBe(0);
    expect(changes).toEqual(["mobile@1.5"]);
    expect(renderer.pixelRatios).toEqual([1.5]);

    // Manual preset: immediate, and immune to load.
    governor.setPreset("ultra");
    expect(governor.settings.tier).toBe("ultra");
    expect(governor.settings.maxPointLights).toBe(6);
    expect(governor.settings.maxShadowLights).toBe(2);
    frames(30 * 10, 30, 20_000);
    expect(governor.settings.tier).toBe("ultra");
    expect(governor.metrics.unmetBudget).toBe(true);

    // A suspended tab is not ten seconds of 0.1 fps.
    governor.setPreset("auto");
    frames(60 * 3, 60, 20_000);
    clock.ms += 10_000;
    governor.beginFrame(renderer);
    renderer.pass(20_000, 20);
    governor.endFrame(renderer, clock.ms);
    expect(governor.snapshot.samples).toEqual([]);
    expect(governor.settings.tier).toBe("ultra");

    governor.setZone("zone_7c_brick_citadel_vault");
    expect(governor.activeZoneId).toBe("zone_7c_brick_citadel_vault");
    expect(governor.snapshot.samples).toEqual([]);
    expect(governor.snapshot.failedTierUntil).toEqual({});
    governor.resetWindow("inspection");
    expect(governor.metrics.windowSeconds).toBe(0);
    expect(() => new PerformanceGovernor({ zoneId: "zone_nowhere" as never })).toThrow(/No ZoneGraphicsBudget/);
  });

  it("paces rendering to an FPS cap", () => {
    const renderer = fakeRenderer();
    const governor = new PerformanceGovernor({ zoneId: "zone_1a_parlor", initialTier: "mobile", deviceDpr: 2, now: () => 0 });
    let nowMs = 0;
    for (let frame = 0; frame < 60 * 6; frame += 1) {
      nowMs += 1000 / 60;
      governor.beginFrame(renderer);
      renderer.pass(100_000, 30);
      governor.endFrame(renderer, nowMs, { triangles: 60_000, drawCalls: 30 });
    }
    expect(governor.settings.fpsCap).toBe(50);
    expect(governor.shouldRender(nowMs + 1000 / 120)).toBe(false);
    expect(governor.shouldRender(nowMs + 1000 / 50)).toBe(true);
  });
});

describe("Step 3A light pool and close-up shadow freeze", () => {
  function buildScene() {
    const scene = new Scene();
    const group = new Group();
    scene.add(group);
    const pointLights = [1, 2, 3, 4, 5, 6, 7, 8].map((distance) => {
      const light = new PointLight(0xffffff, 1, 5, 2);
      light.position.set(distance, 0, 0);
      light.name = `pt_${distance}`;
      group.add(light);
      return light;
    });
    // A mis-authored light: shadow-casting, unbounded range, linear decay.
    pointLights[0]!.castShadow = true;
    pointLights[0]!.distance = 0;
    pointLights[0]!.decay = 1;
    pointLights[1]!.distance = 9;

    const spots = [0, 1].map((index) => {
      const spot = new SpotLight(0xffffff, 1);
      spot.castShadow = true;
      spot.shadow.mapSize.set(2048, 2048);
      spot.name = `spot_${index}`;
      scene.add(spot);
      return spot;
    });
    const sun = new DirectionalLight(0xffffff, 1);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    scene.add(sun);
    const fill = new DirectionalLight(0xffffff, 0.2); // Never a shadow caster.
    scene.add(fill);
    scene.updateMatrixWorld(true);
    return { scene, group, pointLights, spots, sun, fill };
  }
  const settingsFor = (tier: GraphicsTierId) =>
    deriveGovernorSettings(createGovernorState(tier, 0, { deviceDpr: 2 }), PARLOR);
  const origin = { x: 0, y: 0, z: 0 };

  it("keeps only the nearest 2 / 4 / 6 point lights and 0 / 1 / 2 shadow casters", () => {
    const caps = { mobile: [2, 0], laptop: [4, 1], ultra: [6, 2] } as const;
    for (const tier of ["mobile", "laptop", "ultra"] as const) {
      const { scene, pointLights, spots, sun, fill } = buildScene();
      const result = enforceLightPool(scene, origin, settingsFor(tier));
      const [pointCap, shadowCap] = caps[tier];
      expect(result).toEqual({ activePointLights: pointCap, activeShadowLights: shadowCap });
      expect(pointLights.filter((light) => light.visible).map((light) => light.name)).toEqual(
        pointLights.slice(0, pointCap).map((light) => light.name),
      );
      const casters = [...spots, sun, fill].filter((light) => light.castShadow);
      expect(casters).toHaveLength(shadowCap);
      expect(fill.castShadow).toBe(false);
      // Spot / directional lights stay lit; only their shadow pass is removed.
      expect([...spots, sun].every((light) => light.visible)).toBe(true);
    }
  });

  it("forces every PointLight to castShadow=false, distance ≤ 6 m and decay 2", () => {
    const { scene, pointLights } = buildScene();
    enforceLightPool(scene, origin, settingsFor("ultra"));
    for (const light of pointLights) {
      expect(light.castShadow).toBe(false);
      expect(light.distance).toBeGreaterThan(0);
      expect(light.distance).toBeLessThanOrEqual(6);
      expect(light.decay).toBe(2);
    }
    expect(pointLights[2]!.distance).toBe(5); // Compliant authored values are untouched.

    // Even if something re-enables it later, the next pass turns it off again.
    pointLights[3]!.castShadow = true;
    enforceLightPool(scene, origin, settingsFor("ultra"));
    expect(pointLights.some((light) => light.castShadow)).toBe(false);
  });

  it("follows the camera, restores authored flags when the cap rises and respects scene toggles", () => {
    const { scene, group, pointLights, spots, sun } = buildScene();
    enforceLightPool(scene, origin, settingsFor("mobile"));
    expect(pointLights.filter((light) => light.visible).map((light) => light.name)).toEqual(["pt_1", "pt_2"]);
    expect([...spots, sun].some((light) => light.castShadow)).toBe(false);

    // Walk to the far end of the room.
    enforceLightPool(scene, { x: 8, y: 0, z: 0 }, settingsFor("mobile"));
    expect(pointLights.filter((light) => light.visible).map((light) => light.name)).toEqual(["pt_7", "pt_8"]);

    // Standing between two lights does not flicker: the active one keeps its slot.
    // (pt_6 is 0.9 m away, pt_8 1.1 m: closer, but not by more than the 0.5 m bias.)
    enforceLightPool(scene, { x: 6.9, y: 0, z: 0 }, settingsFor("mobile"));
    expect(pointLights.filter((light) => light.visible).map((light) => light.name)).toEqual(["pt_7", "pt_8"]);
    enforceLightPool(scene, { x: 6.2, y: 0, z: 0 }, settingsFor("mobile"));
    expect(pointLights.filter((light) => light.visible).map((light) => light.name)).toEqual(["pt_6", "pt_7"]);

    // Tier rises: culled lights and shadow casters come back, map size capped by tier.
    const laptop = enforceLightPool(scene, origin, settingsFor("laptop"));
    expect(laptop).toEqual({ activePointLights: 4, activeShadowLights: 1 });
    expect(spots[0]!.castShadow).toBe(true);
    expect(spots[0]!.shadow.mapSize.x).toBe(1024);
    const ultra = enforceLightPool(scene, origin, settingsFor("ultra"));
    expect(ultra).toEqual({ activePointLights: 6, activeShadowLights: 2 });
    expect(spots[0]!.shadow.mapSize.x).toBe(2048);

    // The scene switches a lamp off (e.g. daytime): it stays off and frees its slot.
    pointLights[0]!.visible = false;
    const after = enforceLightPool(scene, origin, settingsFor("ultra"));
    expect(after.activePointLights).toBe(6);
    expect(pointLights[0]!.visible).toBe(false);
    expect(pointLights[6]!.visible).toBe(true);

    // A hidden parent group contributes no lights and is left alone.
    group.visible = false;
    expect(enforceLightPool(scene, origin, settingsFor("ultra")).activePointLights).toBe(0);
  });

  it("freezes background shadow updates for a close-up and restores them afterwards", () => {
    const renderer = fakeRenderer();
    const restore = freezeBackgroundShadows(renderer);
    expect(renderer.shadowMap.autoUpdate).toBe(false);
    expect(renderer.shadowMap.needsUpdate).toBe(false);
    restore();
    expect(renderer.shadowMap.autoUpdate).toBe(true);
    expect(renderer.shadowMap.needsUpdate).toBe(true); // One refresh on the way out.

    // Restoring twice is harmless and a previously frozen state is preserved.
    renderer.shadowMap.needsUpdate = false;
    restore();
    expect(renderer.shadowMap.needsUpdate).toBe(false);
    renderer.shadowMap.autoUpdate = false;
    const nested = freezeBackgroundShadows(renderer);
    nested();
    expect(renderer.shadowMap.autoUpdate).toBe(false);

    const { info } = fakeRenderer();
    expect(() => freezeBackgroundShadows({ info })()).not.toThrow();
  });
});
