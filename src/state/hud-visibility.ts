import { createStore, type StoreApi } from "zustand/vanilla";
import type { HudDensitySetting } from "./settings.js";
import { useStoreSelector } from "./use-store.js";

/**
 * Minimal desktop HUD & Clean-Screen visibility state (docs/14 Option A).
 *
 * Keeps all fade/collapse timing and onboarding persistence in one pure, testable store
 * so the HUD renders declaratively and the engine runtime can report movement/look/release
 * signals without importing UI components.
 */

export const LOCATION_PLAQUE_HOLD_MS = 4000;
export const CHROME_WAKE_MS = 3500;
export const CHROME_CHANGE_WAKE_MS = 4000;
/** Hide the controls legend after the player has played 2 minutes, even if they never walked+looked. */
export const CONTROLS_ONBOARDING_SECONDS = 120;
export const CONTROLS_SEEN_STORAGE_KEY = "sotgg.hud.controlsSeen.v1";

export type HudElementVisibility = "visible" | "dimmed" | "hidden";
export type InventoryTrayVisibility = "visible" | "collapsed" | "hidden";

export interface HudVisibilityInput {
  readonly hudDensity: HudDensitySetting;
  readonly cleanScreen: boolean;
  readonly inConversation: boolean;
  readonly hasItems: boolean;
  readonly controlsOnboarded: boolean;
  readonly plaqueVisible: boolean;
  readonly chromeAwake: boolean;
  readonly panelOpen: boolean;
  readonly reduceMotion: boolean;
}

export interface ComputedHudVisibility {
  readonly plaque: "visible" | "hidden";
  readonly objective: HudElementVisibility;
  readonly toolbar: HudElementVisibility;
  readonly inventoryTray: InventoryTrayVisibility;
  readonly promptBar: "visible" | "hidden";
  /** Interaction prompts, reticle, and toasts are never hidden by minimal or clean-screen modes. */
  readonly focusPrompt: "visible" | "hidden";
  readonly toasts: "visible";
  readonly reticle: "visible" | "hidden";
  readonly animate: boolean;
}

/**
 * Pure visibility rules for every HUD region across Standard, Minimal, and Clean-Screen modes.
 *
 * - Interaction prompts, reticle, dialogue, puzzles, toasts, and pause/panels are never hidden.
 * - Clean-screen (`U`) hides all exploration chrome on top of either density mode.
 * - Minimal mode fades the location plaque after 4 s on zone entry, hides the controls legend
 *   after onboarding, collapses an empty inventory tray, and rests the objective ticker &
 *   toolbar at low opacity until hovered, focused, mouse-look released, or changed.
 */
export function computeHudVisibility(input: HudVisibilityInput): ComputedHudVisibility {
  const focusPrompt = input.inConversation ? "hidden" : "visible";
  const reticle = input.inConversation ? "hidden" : "visible";
  const animate = !input.reduceMotion;

  if (input.cleanScreen) {
    return {
      plaque: "hidden",
      objective: "hidden",
      toolbar: "hidden",
      inventoryTray: "hidden",
      promptBar: "hidden",
      focusPrompt,
      toasts: "visible",
      reticle,
      animate,
    };
  }

  if (input.hudDensity === "standard") {
    return {
      plaque: "visible",
      objective: "visible",
      toolbar: "visible",
      inventoryTray: input.inConversation ? "hidden" : "visible",
      promptBar: input.inConversation ? "hidden" : "visible",
      focusPrompt,
      toasts: "visible",
      reticle,
      animate,
    };
  }

  // Minimal mode
  const chromeRest: HudElementVisibility = input.chromeAwake || input.panelOpen ? "visible" : "dimmed";
  const inventoryTray: InventoryTrayVisibility = input.inConversation
    ? "hidden"
    : input.hasItems
      ? "visible"
      : "collapsed";

  return {
    plaque: input.plaqueVisible ? "visible" : "hidden",
    objective: chromeRest,
    toolbar: chromeRest,
    inventoryTray,
    promptBar: input.inConversation || input.controlsOnboarded ? "hidden" : "visible",
    focusPrompt,
    toasts: "visible",
    reticle,
    animate,
  };
}

export interface HudVisibilityStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function browserStorage(): HudVisibilityStorage | undefined {
  return typeof window === "undefined" ? undefined : window.localStorage;
}

function readControlsSeen(storage: HudVisibilityStorage | undefined): boolean {
  try {
    return storage?.getItem(CONTROLS_SEEN_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function writeControlsSeen(storage: HudVisibilityStorage | undefined): void {
  try {
    storage?.setItem(CONTROLS_SEEN_STORAGE_KEY, "1");
  } catch {
    // Session-only fallback when storage is unavailable.
  }
}

export interface ExplorationSignal {
  readonly moved?: boolean;
  readonly looked?: boolean;
  readonly playSeconds?: number;
}

export interface HudVisibilityState {
  /** Session-only full clean-screen toggle (`U`). Never persisted. */
  readonly cleanScreen: boolean;
  /** True once the player has moved and looked (or played past onboarding). Persisted. */
  readonly controlsOnboarded: boolean;
  readonly hasMoved: boolean;
  readonly hasLooked: boolean;
  /** True for ~4 s after entering a zone so the location plaque reads then fades. */
  readonly plaqueVisible: boolean;
  /** True briefly after mouse-look release, new objective, or item gained. */
  readonly chromeAwake: boolean;
  /** Non-colour-only cue on Notebook when a new objective arrives in minimal mode. */
  readonly objectivePulse: boolean;

  toggleCleanScreen(): boolean;
  setCleanScreen(cleanScreen: boolean): void;
  noteZoneEntry(holdMs?: number): void;
  wakeChrome(durationMs?: number): void;
  noteObjectiveChange(): void;
  noteItemGained(): void;
  clearObjectivePulse(): void;
  recordExploration(signal: ExplorationSignal): void;
  /** Clears session-only flags (clean-screen, timers) on case load / title return. */
  resetSession(): void;
}

export function createHudVisibilityStore(
  storage: HudVisibilityStorage | undefined = browserStorage(),
): StoreApi<HudVisibilityState> {
  let plaqueTimer: ReturnType<typeof setTimeout> | undefined;
  let wakeTimer: ReturnType<typeof setTimeout> | undefined;

  const clearTimers = () => {
    if (plaqueTimer !== undefined) {
      clearTimeout(plaqueTimer);
      plaqueTimer = undefined;
    }
    if (wakeTimer !== undefined) {
      clearTimeout(wakeTimer);
      wakeTimer = undefined;
    }
  };

  return createStore<HudVisibilityState>((set, get) => ({
    cleanScreen: false,
    controlsOnboarded: readControlsSeen(storage),
    hasMoved: false,
    hasLooked: false,
    plaqueVisible: true,
    chromeAwake: false,
    objectivePulse: false,

    toggleCleanScreen() {
      const next = !get().cleanScreen;
      set({ cleanScreen: next });
      if (!next) get().wakeChrome(CHROME_WAKE_MS);
      return next;
    },

    setCleanScreen(cleanScreen) {
      set({ cleanScreen });
    },

    noteZoneEntry(holdMs = LOCATION_PLAQUE_HOLD_MS) {
      if (plaqueTimer !== undefined) clearTimeout(plaqueTimer);
      set({ plaqueVisible: true });
      plaqueTimer = setTimeout(() => {
        plaqueTimer = undefined;
        set({ plaqueVisible: false });
      }, holdMs);
    },

    wakeChrome(durationMs = CHROME_WAKE_MS) {
      if (wakeTimer !== undefined) clearTimeout(wakeTimer);
      set({ chromeAwake: true });
      wakeTimer = setTimeout(() => {
        wakeTimer = undefined;
        set({ chromeAwake: false });
      }, durationMs);
    },

    noteObjectiveChange() {
      set({ objectivePulse: true });
      get().wakeChrome(CHROME_CHANGE_WAKE_MS);
    },

    noteItemGained() {
      get().wakeChrome(CHROME_CHANGE_WAKE_MS);
    },

    clearObjectivePulse() {
      if (get().objectivePulse) set({ objectivePulse: false });
    },

    recordExploration(signal) {
      const state = get();
      if (state.controlsOnboarded) return;
      const hasMoved = state.hasMoved || signal.moved === true;
      const hasLooked = state.hasLooked || signal.looked === true;
      const timedOut = (signal.playSeconds ?? 0) >= CONTROLS_ONBOARDING_SECONDS;
      const onboarded = (hasMoved && hasLooked) || timedOut;
      if (hasMoved === state.hasMoved && hasLooked === state.hasLooked && !onboarded) return;
      if (onboarded) writeControlsSeen(storage);
      set({
        hasMoved,
        hasLooked,
        controlsOnboarded: onboarded,
      });
    },

    resetSession() {
      clearTimers();
      set({
        cleanScreen: false,
        plaqueVisible: true,
        chromeAwake: false,
        objectivePulse: false,
      });
    },
  }));
}

export const hudVisibilityStore = createHudVisibilityStore();

export function useHudVisibility<T>(selector: (state: HudVisibilityState) => T): T {
  return useStoreSelector(hudVisibilityStore, selector);
}
