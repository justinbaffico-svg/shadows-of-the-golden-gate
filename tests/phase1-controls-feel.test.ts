/**
 * Phase 1 — controls and feel: Free-Roam pointer-lock mouse-look (with the click-and-drag
 * fallback), centre-reticle targeting, walk / run speeds, head bob on the stride clock,
 * footfalls, and the new settings fields. Headless: real rendering is not exercised here.
 */
import { PerspectiveCamera } from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  BRISK_SPEED_MPS,
  DualNavController,
  HEAD_BOB,
  HEAD_BOB_REST,
  WALK_SPEED_MPS,
  advanceHeadBob,
  headBobOffset,
  strideLengthMeters,
  type FootstepEvent,
  type NavFrameInput,
  type NavZone,
} from "../src/engine/camera/index.js";
import { PLAYER_STEP_VARIANTS, synthesizePlayerStep } from "../src/audio/index.js";
import { DEFAULT_CAPSULE } from "../src/engine/collision/index.js";
import {
  InputManager,
  POINTER_LOCK_RADIANS_PER_PX,
  pointerLookDelta,
  reticleStore,
  type InputContext,
} from "../src/engine/input/index.js";
import { EngineRuntime } from "../src/engine/runtime/index.js";
import { ZONE_SCENES } from "../src/scenes/index.js";
import {
  DEFAULT_SETTINGS,
  createGameStore,
  createMemorySaveStorage,
  settingsStore,
} from "../src/state/index.js";

afterEach(() => {
  settingsStore.getState().reset();
});

// ---------------------------------------------------------------------------------
// Fakes (DOM-free pointer lock)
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
  constructor(private readonly doc: FakeDocument, lockable = true) {
    super();
    if (!lockable) this.requestPointerLock = undefined;
  }
  getBoundingClientRect() {
    return this.rect;
  }
  setPointerCapture(): void {}
  releasePointerCapture(): void {}
  requestPointerLock: (() => Promise<void>) | undefined = vi.fn(() => {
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

function setup(context: InputContext = "free", options: { lockable?: boolean } = {}) {
  const win = new FakeWindow();
  const target = new FakeTarget(win.document, options.lockable ?? true);
  const clock = { ms: 0 };
  const input = new InputManager({ getGamepads: () => [], now: () => clock.ms, initialContext: context });
  input.attach(target as unknown as HTMLElement, win as unknown as Window);
  const poll = () => input.poll(1 / 60, VIEWPORT);
  const pointer = (type: string, x = 400, y = 200, pointerType = "mouse", extra: Record<string, unknown> = {}) =>
    target.emit(type, { pointerId: 1, pointerType, clientX: x, clientY: y, button: 0, ...extra });
  const click = (x = 400, y = 200, pointerType = "mouse") => {
    pointer("pointerdown", x, y, pointerType);
    pointer("pointerup", x, y, pointerType);
  };
  const key = (code: string) => win.emit("keydown", { code });
  return { win, target, clock, input, poll, pointer, click, key };
}

// ---------------------------------------------------------------------------------
// Pointer lock
// ---------------------------------------------------------------------------------

describe("Phase 1 — Free-Roam pointer-lock mouse-look", () => {
  it("captures the mouse on a click in Free-Roam and consumes that click", () => {
    const { input, target, poll, click } = setup("free");
    input.setPointerLockAllowed(true);
    click();
    expect(target.requestPointerLock).toHaveBeenCalledTimes(1);
    const frame = poll();
    expect(frame.pointerLocked).toBe(true);
    expect(frame.pointer?.tapped ?? false).toBe(false);
    expect(frame.pressed.has("interact")).toBe(false);

    // Locked: a click is Interact (aimed at the reticle), not a positional tap.
    click();
    const next = poll();
    expect(next.pressed.has("interact")).toBe(true);
    expect(next.pointer?.tapped ?? false).toBe(false);
  });

  it("never requests the lock in Classic, on touch, while disallowed, or for a drag", () => {
    const classic = setup("classic");
    classic.input.setPointerLockAllowed(true); // the runtime never would; the manager still refuses
    classic.click();
    expect(classic.target.requestPointerLock).not.toHaveBeenCalled();
    expect(classic.poll().pointer?.tapped).toBe(true);

    const touch = setup("free");
    touch.input.setPointerLockAllowed(true);
    touch.click(600, 200, "touch");
    expect(touch.target.requestPointerLock).not.toHaveBeenCalled();

    const disallowed = setup("free");
    disallowed.click();
    expect(disallowed.target.requestPointerLock).not.toHaveBeenCalled();
    expect(disallowed.poll().pointer?.tapped).toBe(true);

    const drag = setup("free");
    drag.input.setPointerLockAllowed(true);
    drag.pointer("pointerdown", 400, 200);
    drag.pointer("pointermove", 480, 180);
    drag.pointer("pointerup", 480, 180);
    expect(drag.target.requestPointerLock).not.toHaveBeenCalled();
  });

  it("enters hover look on the first click when pointer lock is unavailable, keeping drag look and ordinary clicks after", () => {
    const { input, poll, pointer, click } = setup("free", { lockable: false });
    input.setPointerLockAllowed(true);
    click();
    const entered = poll();
    expect(entered.pointer?.tapped).toBe(false); // the click that enters mouse-look only enters it
    expect(entered.mouseLook).toBe(true);
    click();
    expect(poll().pointer?.tapped).toBe(true); // later clicks interact as usual
    pointer("pointerdown", 400, 200);
    pointer("pointermove", 480, 180);
    const frame = poll();
    expect(frame.look.yaw).toBeCloseTo((-2.4 * 80) / 800, 12);
    expect(frame.pointerLocked).toBe(false);
  });

  it("releases the lock for panels / close-ups, Classic, and withdrawn permission", () => {
    for (const leave of ["menu", "closeup", "classic"] as const) {
      const { win, input, click } = setup("free");
      input.setPointerLockAllowed(true);
      click();
      expect(input.pointerLocked).toBe(true);
      input.setContext(leave);
      expect(win.document.exitPointerLock).toHaveBeenCalledTimes(1);
      expect(input.pointerLocked).toBe(false);
    }
    const { win, input, click } = setup("free");
    input.setPointerLockAllowed(true);
    click();
    input.setPointerLockAllowed(false);
    expect(win.document.exitPointerLock).toHaveBeenCalledTimes(1);
  });

  it("opens the pause menu once with the Esc that released the mouse, and waits out the re-lock cooldown", () => {
    const { win, target, input, clock, poll, click, key } = setup("free");
    input.setPointerLockAllowed(true);
    click();
    poll();
    win.document.pointerLockElement = null; // the browser spends Esc on releasing the mouse
    win.document.emit("pointerlockchange");
    key("Escape"); // the same press reaches the page too; it must not toggle the menu again
    expect(poll().pressed.has("menu")).toBe(true);
    expect(poll().pressed.has("menu")).toBe(false);

    // Inside the browser's re-lock cooldown a click stays an ordinary click.
    clock.ms += 300;
    click();
    expect(target.requestPointerLock).toHaveBeenCalledTimes(1);
    expect(poll().pointer?.tapped).toBe(true);
    // A later Esc is the menu again; a later click captures again.
    clock.ms += 300;
    key("Escape");
    expect(poll().pressed.has("menu")).toBe(true);
    clock.ms += 1500;
    click();
    expect(target.requestPointerLock).toHaveBeenCalledTimes(2);
  });

  it("applies mouse sensitivity to locked and drag look, and the other scale to touch", () => {
    const locked = setup("free");
    locked.input.setPointerLockAllowed(true);
    locked.click();
    locked.poll();
    locked.input.setLookScales({ mouse: 2, other: 1 });
    locked.pointer("pointermove", 400, 200, "mouse", { movementX: 50, movementY: -20 });
    const frame = locked.poll();
    expect(frame.look.yaw).toBeCloseTo(-POINTER_LOCK_RADIANS_PER_PX * 50 * 2, 12);
    expect(frame.look.pitch).toBeCloseTo(POINTER_LOCK_RADIANS_PER_PX * 20 * 2, 12);
    // A single absurd jump (seen as the lock engages in some browsers) is dropped.
    locked.pointer("pointermove", 400, 200, "mouse", { movementX: 2000, movementY: 0 });
    expect(locked.poll().look.yaw).toBe(0);

    const drag = setup("free");
    drag.input.setLookScales({ mouse: 0.5, other: 3 });
    drag.pointer("pointerdown", 400, 200);
    drag.pointer("pointermove", 480, 200);
    expect(drag.poll().look.yaw).toBeCloseTo(pointerLookDelta(80, 0, VIEWPORT).yaw * 0.5, 12);
    drag.pointer("pointerup", 480, 200);

    const touch = setup("free");
    touch.input.setLookScales({ mouse: 0.5, other: 1.5 });
    touch.pointer("pointerdown", 600, 200, "touch");
    touch.pointer("pointermove", 680, 200, "touch");
    expect(touch.poll().look.yaw).toBeCloseTo(pointerLookDelta(80, 0, VIEWPORT).yaw * 1.5, 12);
  });
});

// ---------------------------------------------------------------------------------
// Stride clock and head bob
// ---------------------------------------------------------------------------------

describe("Phase 1 — locomotion feel", () => {
  it("walks at 3.2 m/s and runs at 5.0 m/s", () => {
    expect(WALK_SPEED_MPS).toBe(3.2);
    expect(BRISK_SPEED_MPS).toBe(5.0);
  });

  it("steps at a natural cadence and keeps the bob within a few centimetres", () => {
    const run = (speed: number, seconds: number, enabled = true) => {
      let state = HEAD_BOB_REST;
      let steps = 0;
      let minY = Infinity;
      let maxY = -Infinity;
      let maxLateral = 0;
      for (let i = 0; i < seconds * 120; i++) {
        const advanced = advanceHeadBob(state, speed, 1 / 120, enabled);
        state = advanced.state;
        steps += advanced.footfalls;
        if (i > 120) {
          const offset = headBobOffset(state);
          minY = Math.min(minY, offset.vertical);
          maxY = Math.max(maxY, offset.vertical);
          maxLateral = Math.max(maxLateral, Math.abs(offset.lateral));
        }
      }
      return { steps: steps / seconds, verticalP2P: maxY - minY, maxLateral, state };
    };
    const walk = run(WALK_SPEED_MPS, 10);
    expect(walk.steps).toBeCloseTo(WALK_SPEED_MPS / strideLengthMeters(WALK_SPEED_MPS), 0);
    expect(walk.steps).toBeGreaterThan(2);
    expect(walk.steps).toBeLessThan(3);
    expect(walk.verticalP2P).toBeGreaterThan(0.02);
    expect(walk.verticalP2P).toBeLessThanOrEqual(0.03);
    expect(walk.maxLateral).toBeGreaterThan(0.005);
    expect(walk.maxLateral).toBeLessThanOrEqual(0.012);

    const sprint = run(BRISK_SPEED_MPS, 10);
    expect(sprint.steps).toBeGreaterThan(walk.steps);
    expect(sprint.steps).toBeLessThan(3.6);
    expect(sprint.verticalP2P).toBeLessThanOrEqual(HEAD_BOB.verticalMeters * HEAD_BOB.maxEnvelope + 1e-9);

    // Disabled (reduce motion): footfalls continue, the eye never moves.
    const still = run(WALK_SPEED_MPS, 4, false);
    expect(still.steps).toBeGreaterThan(2);
    expect(still.verticalP2P).toBe(0);
    expect(still.state.envelope).toBe(0);
  });

  it("fades the bob in and out smoothly and stops the stride clock at rest", () => {
    let state = HEAD_BOB_REST;
    const envelopes: number[] = [];
    for (let i = 0; i < 60; i++) {
      state = advanceHeadBob(state, WALK_SPEED_MPS, 1 / 60, true).state;
      envelopes.push(state.envelope);
    }
    // Monotonic rise without a jump on the first frame.
    expect(envelopes[0]!).toBeLessThan(0.15);
    for (let i = 1; i < envelopes.length; i++) expect(envelopes[i]!).toBeGreaterThanOrEqual(envelopes[i - 1]!);
    expect(envelopes.at(-1)!).toBeGreaterThan(0.95);

    const phaseAtStop = state.phase;
    let footfalls = 0;
    for (let i = 0; i < 90; i++) {
      const advanced = advanceHeadBob(state, 0, 1 / 60, true);
      state = advanced.state;
      footfalls += advanced.footfalls;
    }
    expect(footfalls).toBe(0);
    expect(state.phase).toBe(phaseAtStop);
    expect(state.envelope).toBeLessThan(0.01);
  });
});

describe("Phase 1 — DualNavController head bob and footfalls", () => {
  const zone: NavZone = {
    zoneId: "zone_test_hall",
    cameraNodes: [
      {
        nodeId: "hall",
        position: [0, 1.65, 8],
        quaternion: [0, 0, 0, 1],
        panBounds: { yaw: [-0.6, 0.6], pitch: [-0.4, 0.4] },
        neighbors: {},
      },
    ],
    walkBounds: { spawn: [0, 0, 8], floors: [{ min: [-3, -0.2, -10], max: [3, 0.2, 10] }], obstacles: [] },
    hotspots: [],
  };
  const IDLE: NavFrameInput = { walk: { forward: 0, strafe: 0 }, brisk: false, lookDelta: { yaw: 0, pitch: 0 } };
  const WALK: NavFrameInput = { ...IDLE, walk: { forward: 1, strafe: 0 } };

  it("bobs the eye and emits alternating footfalls while walking, and only then", () => {
    const controller = new DualNavController({ zone, initialMode: "free" });
    expect(controller.state).toBe("free");
    const steps: FootstepEvent[] = [];
    controller.onFootstep((event) => steps.push(event));
    const restEye = controller.pose.eye.y;
    expect(restEye).toBeCloseTo(controller.capsuleState!.feet.y + DEFAULT_CAPSULE.eyeHeight, 9);

    const heights: number[] = [];
    for (let i = 0; i < 120; i++) {
      controller.update(1 / 60, WALK);
      heights.push(controller.pose.eye.y - controller.capsuleState!.feet.y - DEFAULT_CAPSULE.eyeHeight);
    }
    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(0.015);
    expect(Math.max(...heights.map(Math.abs))).toBeLessThanOrEqual(0.0151);
    expect(steps.length).toBeGreaterThanOrEqual(4);
    expect(steps.length).toBeLessThanOrEqual(6);
    steps.forEach((step, i) => {
      if (i > 0) expect(step.index).toBe(steps[i - 1]!.index + 1);
      expect(step.side).toBe(step.index % 2 === 0 ? "left" : "right");
    });

    // Stop: the bob settles back to the plain eye height and no more steps sound.
    const count = steps.length;
    for (let i = 0; i < 90; i++) controller.update(1 / 60, IDLE);
    expect(controller.pose.eye.y - controller.capsuleState!.feet.y - DEFAULT_CAPSULE.eyeHeight).toBeCloseTo(0, 3);
    expect(steps.length).toBeLessThanOrEqual(count + 1);
  });

  it("keeps the eye level when head bob is disabled (reduce motion) but still steps", () => {
    const controller = new DualNavController({ zone, initialMode: "free" });
    controller.setHeadBobEnabled(false);
    let steps = 0;
    controller.onFootstep(() => (steps += 1));
    for (let i = 0; i < 120; i++) {
      controller.update(1 / 60, WALK);
      expect(controller.pose.eye.y - controller.capsuleState!.feet.y).toBeCloseTo(DEFAULT_CAPSULE.eyeHeight, 9);
    }
    expect(steps).toBeGreaterThanOrEqual(4);
  });

  it("never bobs in Classic", () => {
    const controller = new DualNavController({ zone, initialMode: "classic" });
    const eye = controller.pose.eye.clone();
    let steps = 0;
    controller.onFootstep(() => (steps += 1));
    for (let i = 0; i < 60; i++) controller.update(1 / 60, WALK);
    expect(controller.pose.eye.distanceTo(eye)).toBe(0);
    expect(steps).toBe(0);
  });
});

// ---------------------------------------------------------------------------------
// Runtime: centre targeting, reticle, footsteps
// ---------------------------------------------------------------------------------

describe("Phase 1 — runtime reticle targeting and footsteps", () => {
  // Phase 3: the parlor is part of the Hawthorne House level; this examine spot (the cellar
  // door bark) stays in the parlor, unlike the library transition that moved upstairs.
  const HOTSPOT = "hotspot_1a_cellar_stair_door";
  const NOOP_HUD = { moveFocus: () => false, activate: () => false, clickAction: () => false, cursorTargets: () => [] };

  function makeRuntime() {
    const store = createGameStore({ services: { storage: createMemorySaveStorage() } });
    store.getState().newCase("amateur");
    store.getState().skipDialogue();
    store.setState({
      dialogue: null,
      transition: null,
      cinematic: null,
      bark: null,
      progress: { ...store.getState().progress, zoneId: "zone_1a_parlor" },
    });
    const win = new FakeWindow();
    const target = new FakeTarget(win.document);
    const input = new InputManager({ getGamepads: () => [] });
    const steps: FootstepEvent[] = [];
    const runtime = new EngineRuntime({ store, input, hud: NOOP_HUD, onFootstep: (event) => steps.push(event) });
    runtime.attach(target as unknown as HTMLElement);
    // Re-attach to the fake window (attach() resolves the global window otherwise).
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
    return { store, win, target, input, runtime, frame, steps };
  }

  function standFacing(runtime: EngineRuntime, frame: () => void, yawOffset: number) {
    const hotspot = ZONE_SCENES.zone_1a_parlor!.hotspots.find((h) => h.hotspotId === HOTSPOT)!;
    const restored = runtime.controller.restore({
      zoneId: "zone_1a_parlor",
      mode: "free",
      pan: { yaw: 0, pitch: 0 },
      feet: [-3.8, DEFAULT_CAPSULE.skin, 2.8],
      yaw: 0,
      pitch: 0,
    });
    expect(restored.ok).toBe(true);
    const feet = runtime.controller.capsuleState!.feet;
    const eyeY = feet.y + DEFAULT_CAPSULE.eyeHeight;
    const [hx, hy, hz] = hotspot.position;
    expect(Math.hypot(hx - feet.x, hz - feet.z)).toBeLessThan(hotspot.interactionRadiusMeters);
    const yaw = Math.atan2(-(hx - feet.x), -(hz - feet.z)) + yawOffset;
    const pitch = Math.atan2(hy - eyeY, Math.hypot(hx - feet.x, hz - feet.z));
    runtime.controller.restore({
      zoneId: "zone_1a_parlor",
      mode: "free",
      pan: { yaw: 0, pitch: 0 },
      feet: [feet.x, feet.y, feet.z],
      yaw,
      pitch,
    });
    frame();
    frame();
  }

  it("targets what the reticle covers while pointer-locked, and nothing when aiming away", () => {
    const { store, input, runtime, frame, target } = makeRuntime();
    frame();
    standFacing(runtime, frame, 0);
    // Capture the mouse with a click on the view.
    target.emit("pointerdown", { pointerId: 1, pointerType: "mouse", clientX: 100, clientY: 100, button: 0 });
    target.emit("pointerup", { pointerId: 1, pointerType: "mouse", clientX: 100, clientY: 100, button: 0 });
    expect(target.requestPointerLock).toHaveBeenCalledTimes(1);
    frame();
    expect(input.pointerLocked).toBe(true);
    expect(store.getState().engine.focusedHotspotId).toBe(HOTSPOT);
    expect(reticleStore.getState()).toMatchObject({ visible: true, locked: true, targeted: true, x: 640, y: 360 });

    // Aim 40° away: still in reach, but the reticle is not on it, so nothing is targeted.
    standFacing(runtime, frame, (40 * Math.PI) / 180);
    expect(store.getState().engine.focusedHotspotId).toBeNull();
    expect(reticleStore.getState().targeted).toBe(false);

    // Opening a panel releases the mouse and hides the reticle.
    store.getState().togglePanel("notebook");
    frame();
    expect(input.pointerLocked).toBe(false);
    expect(reticleStore.getState().visible).toBe(false);
    runtime.dispose();
  });

  it("does not capture the mouse when the setting is off, and sounds steps only while walking", () => {
    settingsStore.getState().update({ pointerLockLook: false });
    const { win, runtime, frame, target, steps } = makeRuntime();
    frame();
    standFacing(runtime, frame, Math.PI); // face into the room
    win.emit("keydown", { code: "KeyW" });
    for (let i = 0; i < 60; i++) frame();
    win.emit("keyup", { code: "KeyW" });
    expect(steps.length).toBeGreaterThanOrEqual(2);
    expect(steps.length).toBeLessThanOrEqual(4);
    // Standing still: no more footfalls.
    for (let i = 0; i < 30; i++) frame();
    const settled = steps.length;
    for (let i = 0; i < 60; i++) frame();
    expect(steps.length).toBe(settled);

    // With the setting off a click on the view keeps its ordinary meaning.
    target.emit("pointerdown", { pointerId: 1, pointerType: "mouse", clientX: 100, clientY: 100, button: 0 });
    target.emit("pointerup", { pointerId: 1, pointerType: "mouse", clientX: 100, clientY: 100, button: 0 });
    frame();
    expect(target.requestPointerLock).not.toHaveBeenCalled();
    runtime.dispose();
  });
});

// ---------------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------------

describe("Phase 1 — settings fields", () => {
  it("defaults the new fields safely and clamps mouse sensitivity", () => {
    expect(DEFAULT_SETTINGS.mouseSensitivity).toBe(1);
    expect(DEFAULT_SETTINGS.pointerLockLook).toBe(true);
    const settings = settingsStore.getState();
    settings.update({ mouseSensitivity: 9 });
    expect(settingsStore.getState().mouseSensitivity).toBe(3);
    settings.update({ mouseSensitivity: 0.01 });
    expect(settingsStore.getState().mouseSensitivity).toBe(0.25);
    // A settings object saved before these fields existed keeps working.
    settings.update({ mouseSensitivity: undefined as unknown as number, pointerLockLook: undefined as unknown as boolean });
    expect(settingsStore.getState().mouseSensitivity).toBe(1);
    expect(settingsStore.getState().pointerLockLook).toBe(true);
  });
});

describe("Phase 1 — player footstep synthesis", () => {
  it("renders short, bounded, non-silent and distinct step variants that end in silence", () => {
    const context = {
      sampleRate: 48000,
      createBuffer: (_channels: number, length: number, sampleRate: number) => {
        const data = new Float32Array(length);
        return { duration: length / sampleRate, getChannelData: () => data };
      },
    } as unknown as BaseAudioContext;
    const signatures = new Set<string>();
    for (let variant = 0; variant < PLAYER_STEP_VARIANTS; variant++) {
      const buffer = synthesizePlayerStep(context, variant);
      const data = buffer.getChannelData(0);
      expect(buffer.duration).toBeLessThan(0.2);
      expect(data.every(Number.isFinite)).toBe(true);
      expect(Math.max(...Array.from(data, Math.abs))).toBeLessThanOrEqual(0.5);
      const rms = Math.sqrt(data.reduce((sum, v) => sum + v * v, 0) / data.length);
      expect(rms).toBeGreaterThan(0.01);
      expect(Math.abs(data.at(-1)!)).toBeLessThan(0.001);
      signatures.add(Array.from(data.slice(200, 220), (v) => v.toFixed(4)).join(","));
    }
    expect(signatures.size).toBe(PLAYER_STEP_VARIANTS);
  });
});
