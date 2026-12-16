import { afterEach, describe, expect, it, vi } from "vitest";
import { InputManager } from "../src/engine/input/InputManager.js";
import type { GameAction, InputFrame } from "../src/engine/input/types.js";
import { EngineRuntime, type HudInputAdapter } from "../src/engine/runtime/EngineRuntime.js";
import { createGameStore, createMemorySaveStorage, settingsStore } from "../src/state/index.js";
import { createSettingsStore, sanitizeSettings } from "../src/state/settings.js";
import { sleuthCursorStore } from "../src/ui/focus-nav.js";

const VIEW = { rect: { left: 0, top: 0, width: 800, height: 600 } };
const runtimes: EngineRuntime[] = [];

function setupHud(cursorEnabled = true) {
  const store = createGameStore({ services: { storage: createMemorySaveStorage() } });
  const input = new InputManager({ getGamepads: () => [] });
  const capturedClick = vi.fn();
  const focusedClick = vi.fn(() => true);
  const moveFocus = vi.fn((_direction: Parameters<HudInputAdapter["moveFocus"]>[0]) => true);
  const hud: HudInputAdapter = {
    moveFocus,
    activate: focusedClick,
    clickAction: () => false,
    cursorTargets: () => [{
      id: "analog-control",
      x: 400,
      y: 300,
      element: { click: capturedClick } as unknown as HTMLElement,
    }],
  };
  settingsStore.getState().update({ controllerCursor: cursorEnabled });
  sleuthCursorStore.setState({ visible: false, captured: false });
  const runtime = new EngineRuntime({ store, input, hud });
  runtimes.push(runtime);
  let now = 0;
  const poll = vi.spyOn(input, "poll");
  const step = (stickX = 0, actions: GameAction[] = []) => {
    const frame: InputFrame = {
      modality: "ps5_dualsense", walk: { forward: 0, strafe: 0 }, brisk: false,
      look: { yaw: 0, pitch: 0 }, cursorStick: { x: stickX, y: 0 },
      pressed: new Set(actions), held: new Set(), pointer: null, touchStick: null,
    };
    poll.mockReturnValue(frame);
    now += 1000 / 60;
    runtime.frame(1 / 60, now, VIEW);
  };
  return { step, capturedClick, focusedClick, moveFocus };
}

afterEach(() => {
  for (const runtime of runtimes.splice(0)) runtime.dispose();
  settingsStore.getState().update({ controllerCursor: false });
  sleuthCursorStore.setState({ visible: false, captured: false });
  vi.restoreAllMocks();
});

describe("Stage 3B — controller focus ownership", () => {
  it("Cross follows the D-Pad selection instead of a stale magnetic target, then returns to analog on renewed movement", () => {
    const { step, capturedClick, focusedClick, moveFocus } = setupHud();
    step(0.5);
    expect(sleuthCursorStore.getState().captured).toBe(true);
    step(0, ["interact"]);
    expect(capturedClick).toHaveBeenCalledTimes(1);

    step(0, ["dpad_right"]);
    expect(moveFocus).toHaveBeenCalledWith("right");
    expect(sleuthCursorStore.getState()).toMatchObject({ visible: false, captured: false });
    step(0, ["interact"]);
    expect(focusedClick).toHaveBeenCalledTimes(1);
    expect(capturedClick).toHaveBeenCalledTimes(1);

    step(0.5);
    expect(sleuthCursorStore.getState().captured).toBe(true);
    step(0, ["interact"]);
    expect(capturedClick).toHaveBeenCalledTimes(2);
  });

  it("requires a held stick to return to neutral before it can override successful D-Pad focus", () => {
    const { step, capturedClick, focusedClick } = setupHud();
    step(0.5);
    step(0.5, ["dpad_down"]);
    step(0.5, ["interact"]);
    expect(sleuthCursorStore.getState().visible).toBe(false);
    expect(focusedClick).toHaveBeenCalledTimes(1);
    expect(capturedClick).not.toHaveBeenCalled();
    step(0);
    step(0.5, ["interact"]);
    expect(capturedClick).toHaveBeenCalledTimes(1);
  });

  it("hands confirm to focus even at the end of a list and with both buttons pressed together", () => {
    const { step, capturedClick, focusedClick, moveFocus } = setupHud();
    moveFocus.mockReturnValue(false);
    step(0.5);
    step(0, ["interact", "dpad_left"]);
    expect(capturedClick).not.toHaveBeenCalled();
    expect(focusedClick).toHaveBeenCalledTimes(1);
  });

  it("ignores drift after a D-pad press until a deliberate deflection", () => {
    const { step, focusedClick } = setupHud();
    step(0.5);
    step(0, ["dpad_down"]);
    step(0.08, ["interact"]);
    expect(sleuthCursorStore.getState().visible).toBe(false);
    expect(focusedClick).toHaveBeenCalledTimes(1);
    step(0.5);
    expect(sleuthCursorStore.getState().visible).toBe(true);
  });

  it("uses one stick step, a delayed repeat, and DOM confirm with the cursor disabled", () => {
    const { step, moveFocus, capturedClick, focusedClick } = setupHud(false);
    step(0, ["toggle_cursor_snap"]);
    step(0.1);
    expect(moveFocus).not.toHaveBeenCalled();
    step(0.8);
    for (let i = 0; i < 24; i++) step(0.8);
    expect(moveFocus.mock.calls).toEqual([["right"]]);
    for (let i = 0; i < 3; i++) step(0.8);
    expect(moveFocus.mock.calls).toEqual([["right"], ["right"]]);
    step(0);
    step(-0.8, ["interact"]);
    expect(moveFocus).toHaveBeenLastCalledWith("left");
    expect(focusedClick).toHaveBeenCalledOnce();
    expect(capturedClick).not.toHaveBeenCalled();
    expect(sleuthCursorStore.getState().visible).toBe(false);
  });

  it("defaults old and malformed settings to off and persists explicit opt-in", () => {
    let saved = "{}";
    const storage = { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; } };
    const settings = createSettingsStore({ storage }).getState();
    expect(settings.controllerCursor).toBe(false);
    expect(sanitizeSettings({ controllerCursor: "true" }).controllerCursor).toBe(false);
    settings.update({ controllerCursor: true });
    expect(createSettingsStore({ storage }).getState().controllerCursor).toBe(true);
  });
});
