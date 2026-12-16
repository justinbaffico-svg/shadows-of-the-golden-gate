import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DUALSENSE_BUTTONS,
  InputManager,
  getActionPrompt,
  mapKey,
  reticleStore,
  type InputContext,
} from "../src/engine/input/index.js";
import { EngineRuntime } from "../src/engine/runtime/EngineRuntime.js";
import {
  CHROME_CHANGE_WAKE_MS,
  CHROME_WAKE_MS,
  CONTROLS_ONBOARDING_SECONDS,
  CONTROLS_SEEN_STORAGE_KEY,
  LOCATION_PLAQUE_HOLD_MS,
  computeHudVisibility,
  createGameStore,
  createHudVisibilityStore,
  createMemorySaveStorage,
  defaultHudDensity,
  gameStore,
  hudVisibilityStore,
  loadPersistedSettings,
  sanitizeSettings,
  settingsStore,
  type HudVisibilityStorage,
} from "../src/state/index.js";
import { EraThemeProvider, GameHud, SettingsPanel } from "../src/ui/index.js";

function memoryStorage(initial: Record<string, string> = {}): HudVisibilityStorage & { dump(): Record<string, string> } {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    dump: () => Object.fromEntries(map),
  };
}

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

class FakeWindow extends FakeEmitter {
  document = new FakeEmitter();
  matchMedia = () => ({ matches: false });
}

class FakeTarget extends FakeEmitter {
  getBoundingClientRect() {
    return { left: 0, top: 0, width: 1280, height: 720 };
  }
  setPointerCapture(): void {}
  releasePointerCapture(): void {}
}

function makeGamepad(pressed: readonly number[]): Gamepad {
  const buttons = Array.from({ length: 18 }, (_, index) => ({
    pressed: pressed.includes(index),
    touched: pressed.includes(index),
    value: pressed.includes(index) ? 1 : 0,
  }));
  return {
    id: "DualSense",
    index: 0,
    connected: true,
    mapping: "standard",
    axes: [0, 0, 0, 0],
    buttons,
    timestamp: 0,
    hapticActuators: [],
  } as unknown as Gamepad;
}

function setupInput(context: InputContext = "free", pads: () => readonly (Gamepad | null)[] = () => []) {
  const win = new FakeWindow();
  const target = new FakeTarget();
  const input = new InputManager({ getGamepads: pads, initialContext: context });
  input.attach(target as unknown as HTMLElement, win as unknown as Window);
  const poll = () => input.poll(1 / 60, { width: 1280, height: 720 });
  const keyDown = (code: string, extra: Record<string, unknown> = {}) =>
    win.emit("keydown", { code, ...extra });
  const keyUp = (code: string) => win.emit("keyup", { code });
  return { win, target, input, poll, keyDown, keyUp };
}

function renderHudHtml(): string {
  return renderToStaticMarkup(
    createElement(EraThemeProvider, { theme: "2026" }, createElement(GameHud)),
  );
}

describe("hudDensity setting default and validation", () => {
  afterEach(() => {
    settingsStore.getState().reset();
    vi.unstubAllGlobals();
  });

  it("defaults to minimal on desktop shell and standard on web", () => {
    expect(defaultHudDensity({ sotggDesktop: { isDesktop: true } })).toBe("minimal");
    expect(defaultHudDensity({ sotggDesktop: undefined })).toBe("standard");
    expect(defaultHudDensity({})).toBe("standard");
  });

  it("loads host default when unset or invalid, and preserves an explicit saved choice", () => {
    const desktop = { sotggDesktop: { isDesktop: true as const } };
    const web = {};

    expect(loadPersistedSettings(memoryStorage(), desktop).hudDensity).toBe("minimal");
    expect(loadPersistedSettings(memoryStorage(), web).hudDensity).toBe("standard");

    // Explicit saved override beats host default in both directions.
    const savedStandard = memoryStorage({ "sotgg.settings.v1": JSON.stringify({ hudDensity: "standard" }) });
    expect(loadPersistedSettings(savedStandard, desktop).hudDensity).toBe("standard");

    const savedMinimal = memoryStorage({ "sotgg.settings.v1": JSON.stringify({ hudDensity: "minimal" }) });
    expect(loadPersistedSettings(savedMinimal, web).hudDensity).toBe("minimal");

    // Corrupted / unknown values fall back to the host default.
    expect(sanitizeSettings({ hudDensity: "ultra-clean" }, desktop).hudDensity).toBe("minimal");
    expect(sanitizeSettings({ hudDensity: "ultra-clean" }, web).hudDensity).toBe("standard");
    expect(sanitizeSettings(null, desktop).hudDensity).toBe("minimal");
  });

  it("exposes a HUD Standard / Minimal control in SettingsPanel", () => {
    settingsStore.getState().update({ hudDensity: "minimal" });
    const html = renderToStaticMarkup(
      createElement(
        EraThemeProvider,
        { theme: "2026" },
        createElement(SettingsPanel, { inGame: false, onClose: () => undefined }),
      ),
    );
    expect(html).toContain('aria-label="HUD density"');
    expect(html).toContain("Standard");
    expect(html).toContain("Minimal");
    expect(html).toContain("Press U");
    expect(html).toMatch(/aria-pressed="true"[^>]*>Minimal</);
  });
});

describe("minimal HUD fade, collapse and onboarding rules", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    settingsStore.getState().reset();
    hudVisibilityStore.getState().resetSession();
  });

  it("standard mode keeps all exploration chrome visible, including an empty inventory tray", () => {
    const vis = computeHudVisibility({
      hudDensity: "standard",
      cleanScreen: false,
      inConversation: false,
      hasItems: false,
      controlsOnboarded: true,
      plaqueVisible: false,
      chromeAwake: false,
      panelOpen: false,
      reduceMotion: false,
    });
    expect(vis).toEqual({
      plaque: "visible",
      objective: "visible",
      toolbar: "visible",
      inventoryTray: "visible",
      promptBar: "visible",
      focusPrompt: "visible",
      toasts: "visible",
      reticle: "visible",
      animate: true,
    });
  });

  it("minimal mode fades the location plaque after 4 s on zone entry", () => {
    const visStore = createHudVisibilityStore(memoryStorage());
    visStore.getState().noteZoneEntry();
    expect(visStore.getState().plaqueVisible).toBe(true);

    vi.advanceTimersByTime(LOCATION_PLAQUE_HOLD_MS - 100);
    expect(visStore.getState().plaqueVisible).toBe(true);

    vi.advanceTimersByTime(100);
    expect(visStore.getState().plaqueVisible).toBe(false);

    // Entering another zone shows it again for 4 s.
    visStore.getState().noteZoneEntry();
    expect(visStore.getState().plaqueVisible).toBe(true);
    vi.advanceTimersByTime(LOCATION_PLAQUE_HOLD_MS);
    expect(visStore.getState().plaqueVisible).toBe(false);
  });

  it("minimal mode hides the controls legend after moved+looked or play time, and persists that it was seen", () => {
    const storage = memoryStorage();
    const visStore = createHudVisibilityStore(storage);
    expect(visStore.getState().controlsOnboarded).toBe(false);

    // Moving alone is not enough.
    visStore.getState().recordExploration({ moved: true });
    expect(visStore.getState().controlsOnboarded).toBe(false);
    expect(storage.getItem(CONTROLS_SEEN_STORAGE_KEY)).toBeNull();

    // Looking completes onboarding and persists it.
    visStore.getState().recordExploration({ looked: true });
    expect(visStore.getState().controlsOnboarded).toBe(true);
    expect(storage.getItem(CONTROLS_SEEN_STORAGE_KEY)).toBe("1");

    // A fresh store reading the same storage remembers onboarding was seen.
    const reloaded = createHudVisibilityStore(storage);
    expect(reloaded.getState().controlsOnboarded).toBe(true);

    // Elapsed play time also completes onboarding even without walk+look.
    const timeStorage = memoryStorage();
    const byTime = createHudVisibilityStore(timeStorage);
    byTime.getState().recordExploration({ playSeconds: CONTROLS_ONBOARDING_SECONDS - 1 });
    expect(byTime.getState().controlsOnboarded).toBe(false);
    byTime.getState().recordExploration({ playSeconds: CONTROLS_ONBOARDING_SECONDS });
    expect(byTime.getState().controlsOnboarded).toBe(true);
    expect(timeStorage.getItem(CONTROLS_SEEN_STORAGE_KEY)).toBe("1");
  });

  it("minimal mode collapses an empty inventory tray, keeps a non-empty tray, and wakes dimmed chrome on release or changes", () => {
    const visStore = createHudVisibilityStore(memoryStorage({ [CONTROLS_SEEN_STORAGE_KEY]: "1" }));
    visStore.setState({ plaqueVisible: false, chromeAwake: false });

    const emptyRest = computeHudVisibility({
      hudDensity: "minimal",
      cleanScreen: false,
      inConversation: false,
      hasItems: false,
      controlsOnboarded: visStore.getState().controlsOnboarded,
      plaqueVisible: visStore.getState().plaqueVisible,
      chromeAwake: visStore.getState().chromeAwake,
      panelOpen: false,
      reduceMotion: false,
    });
    expect(emptyRest.plaque).toBe("hidden");
    expect(emptyRest.promptBar).toBe("hidden");
    expect(emptyRest.inventoryTray).toBe("collapsed");
    expect(emptyRest.objective).toBe("dimmed");
    expect(emptyRest.toolbar).toBe("dimmed");
    expect(emptyRest.focusPrompt).toBe("visible");
    expect(emptyRest.toasts).toBe("visible");
    expect(emptyRest.reticle).toBe("visible");

    // Mouse-look release wakes chrome temporarily.
    visStore.getState().wakeChrome();
    expect(visStore.getState().chromeAwake).toBe(true);
    vi.advanceTimersByTime(CHROME_WAKE_MS);
    expect(visStore.getState().chromeAwake).toBe(false);

    // New objective wakes chrome and pulses Notebook until cleared.
    visStore.getState().noteObjectiveChange();
    expect(visStore.getState().chromeAwake).toBe(true);
    expect(visStore.getState().objectivePulse).toBe(true);
    visStore.getState().clearObjectivePulse();
    expect(visStore.getState().objectivePulse).toBe(false);
    vi.advanceTimersByTime(CHROME_CHANGE_WAKE_MS);
    expect(visStore.getState().chromeAwake).toBe(false);

    // Item gained wakes chrome, and non-empty tray is visible.
    visStore.getState().noteItemGained();
    expect(visStore.getState().chromeAwake).toBe(true);
    const withItems = computeHudVisibility({
      hudDensity: "minimal",
      cleanScreen: false,
      inConversation: false,
      hasItems: true,
      controlsOnboarded: true,
      plaqueVisible: false,
      chromeAwake: visStore.getState().chromeAwake,
      panelOpen: false,
      reduceMotion: true,
    });
    expect(withItems.inventoryTray).toBe("visible");
    expect(withItems.toolbar).toBe("visible");
    expect(withItems.objective).toBe("visible");
    expect(withItems.animate).toBe(false);
  });

  it("clean-screen mode hides all chrome while keeping focus prompts, reticle and toasts visible", () => {
    const clean = computeHudVisibility({
      hudDensity: "standard",
      cleanScreen: true,
      inConversation: false,
      hasItems: true,
      controlsOnboarded: false,
      plaqueVisible: true,
      chromeAwake: true,
      panelOpen: false,
      reduceMotion: false,
    });
    expect(clean.plaque).toBe("hidden");
    expect(clean.objective).toBe("hidden");
    expect(clean.toolbar).toBe("hidden");
    expect(clean.inventoryTray).toBe("hidden");
    expect(clean.promptBar).toBe("hidden");
    expect(clean.focusPrompt).toBe("visible");
    expect(clean.toasts).toBe("visible");
    expect(clean.reticle).toBe("visible");
  });
});

describe("U clean-screen binding and panel reachability", () => {
  afterEach(() => {
    settingsStore.getState().reset();
    hudVisibilityStore.getState().resetSession();
    reticleStore.setState({ visible: false, locked: false, targeted: false, x: 0, y: 0 });
    gameStore.getState().returnToTitle();
  });

  it("binds KeyU to toggle_hud in free and classic without colliding with other contexts", () => {
    expect(mapKey("KeyU", "free")).toBe("toggle_hud");
    expect(mapKey("KeyU", "classic")).toBe("toggle_hud");
    expect(mapKey("KeyU", "closeup")).toBeUndefined();
    expect(mapKey("KeyU", "menu")).toBeUndefined();
    expect(getActionPrompt("toggle_hud", "mouse_keyboard", "free").glyph).toBe("U");
    expect(getActionPrompt("toggle_hud", "ps5_dualsense", "free").glyph).toBe("L2 + R2");
  });

  it("fires toggle_hud on bare U and ignores repeats, modifiers, and text fields", () => {
    const { poll, keyDown, keyUp } = setupInput("free");

    // Ignored in editable fields
    keyDown("KeyU", { target: { tagName: "INPUT" } });
    keyDown("KeyU", { target: { tagName: "TEXTAREA" } });
    keyDown("KeyU", { target: { tagName: "SELECT" } });
    keyDown("KeyU", { target: { tagName: "DIV", isContentEditable: true } });
    // Ignored with browser modifiers
    keyDown("KeyU", { ctrlKey: true });
    keyDown("KeyU", { metaKey: true });
    keyDown("KeyU", { altKey: true });
    expect(poll().pressed.has("toggle_hud")).toBe(false);

    // Bare U triggers once; key repeat does not re-trigger
    keyDown("KeyU");
    keyDown("KeyU", { repeat: true });
    expect(poll().pressed.has("toggle_hud")).toBe(true);
    expect(poll().pressed.has("toggle_hud")).toBe(false);
    keyUp("KeyU");
  });

  it("DualSense L2 + R2 chord fires toggle_hud without firing on L2 or R2 alone", () => {
    let pressed: number[] = [];
    const { poll } = setupInput("free", () => [makeGamepad(pressed)]);
    poll(); // sync initial buttons

    pressed = [DUALSENSE_BUTTONS.l2];
    expect(poll().pressed.has("toggle_hud")).toBe(false);

    pressed = [DUALSENSE_BUTTONS.l2, DUALSENSE_BUTTONS.r2];
    expect(poll().pressed.has("toggle_hud")).toBe(true);
    // Holding the chord does not re-fire
    expect(poll().pressed.has("toggle_hud")).toBe(false);
  });

  it("toggles clean-screen via EngineRuntime with a recovery toast, and I/J/M/P/Esc still open panels in minimal and clean-screen modes", () => {
    settingsStore.getState().update({ hudDensity: "minimal" });
    hudVisibilityStore.getState().resetSession();

    const store = createGameStore({ services: { storage: createMemorySaveStorage() } });
    store.getState().loadPlaytest("parlor", "amateur", "free");
    const { input, keyDown, keyUp } = setupInput("free");
    const runtime = new EngineRuntime({ store, input });
    const view = { rect: { left: 0, top: 0, width: 1280, height: 720 } };
    const step = () => runtime.frame(1 / 60, performance.now(), view);

    // Minimal mode: J, M, P, I all open their panels via keyboard shortcuts
    for (const [code, expectedPanel] of [
      ["KeyJ", "notebook"],
      ["KeyM", "map"],
      ["KeyP", "phone"],
      ["KeyI", "inventory"],
    ] as const) {
      keyDown(code);
      step();
      keyUp(code);
      expect(store.getState().panel).toBe(expectedPanel);
      store.getState().closePanel();
      step();
    }

    // Press U to enter clean-screen mode -> toast explains how to bring HUD back
    keyDown("KeyU");
    step();
    keyUp("KeyU");
    expect(hudVisibilityStore.getState().cleanScreen).toBe(true);
    expect(store.getState().toasts.some((toast) => /press U/i.test(toast.text))).toBe(true);

    // Even in clean-screen mode, I, J, M, P and Esc still open their panels!
    for (const [code, expectedPanel] of [
      ["KeyI", "inventory"],
      ["KeyJ", "notebook"],
      ["KeyM", "map"],
      ["KeyP", "phone"],
      ["Escape", "settings"],
    ] as const) {
      keyDown(code);
      step();
      keyUp(code);
      expect(store.getState().panel).toBe(expectedPanel);
      store.getState().closePanel();
      step();
    }

    // Press U again to exit clean-screen mode
    keyDown("KeyU");
    step();
    keyUp("KeyU");
    expect(hudVisibilityStore.getState().cleanScreen).toBe(false);

    // Returning to title always clears clean-screen (session-only)
    hudVisibilityStore.getState().setCleanScreen(true);
    store.getState().returnToTitle();
    expect(hudVisibilityStore.getState().cleanScreen).toBe(false);
    runtime.dispose();
  });

  it("renders collapsed empty inventory, reduceMotion attribute, and keeps panels/toasts/reticle mounted in minimal & clean-screen modes", () => {
    settingsStore.getState().update({ hudDensity: "minimal", reduceMotion: true });
    gameStore.getState().loadPlaytest("parlor", "amateur", "free");
    gameStore.getState().pushToast("info", "HUD hidden — press U to bring it back.");
    reticleStore.setState({ visible: true, locked: false, targeted: false, x: 640, y: 360 });
    hudVisibilityStore.setState({
      cleanScreen: false,
      controlsOnboarded: true,
      plaqueVisible: false,
      chromeAwake: false,
      objectivePulse: true,
    });

    // Minimal mode with empty inventory: tray collapses, toolbar/objective dimmed, plaque/prompts hidden, toasts/reticle present
    const minimalHtml = renderHudHtml();
    expect(minimalHtml).toContain('data-hud-density="minimal"');
    expect(minimalHtml).toContain('data-reduce-motion="true"');
    expect(minimalHtml).not.toContain("nd-inventory");
    expect(minimalHtml).toContain('class="nd-toolbar" aria-label="Detective tools" data-hud-vis="dimmed"');
    expect(minimalHtml).toContain('aria-label="Notebook (new lead)"');
    expect(minimalHtml).toContain("HUD hidden — press U to bring it back.");
    expect(minimalHtml).toContain("nd-reticle");

    // Opening inventory in minimal mode (even with empty collapsed tray) still renders the Inventory dialog
    gameStore.getState().openPanel("inventory");
    const invHtml = renderHudHtml();
    expect(invHtml).toContain('role="dialog" aria-modal="true" aria-label="Inventory"');
    gameStore.getState().closePanel();

    // Clean-screen mode hides toolbar with inert & aria-hidden, but still keeps toasts, reticle, and opened panels
    hudVisibilityStore.setState({ cleanScreen: true });
    gameStore.getState().openPanel("notebook");
    const cleanHtml = renderHudHtml();
    expect(cleanHtml).toContain('data-clean-screen="true"');
    expect(cleanHtml).toContain('class="nd-toolbar" aria-label="Detective tools" data-hud-vis="hidden" aria-hidden="true" inert=""');
    expect(cleanHtml).toContain("HUD hidden — press U to bring it back.");
    expect(cleanHtml).toContain("nd-reticle");
    expect(cleanHtml).toContain('role="dialog" aria-modal="true"');
    expect(cleanHtml).toContain('aria-label="Notebook sections"');
  });
});
