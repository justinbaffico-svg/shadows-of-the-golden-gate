import { createStore, type StoreApi } from "zustand/vanilla";
import type { GraphicsQualityId } from "../contracts/graphics.js";
import { isDesktopShell } from "../platform/desktop.js";
import { useStoreSelector } from "./use-store.js";

/** Player preferences: the four audio buses, graphics preset, and navigation / assist options. */

export type AudioBusKey = "voice" | "ambient3d" | "sfx" | "music";
export const AUDIO_BUS_KEYS: readonly AudioBusKey[] = ["voice", "ambient3d", "sfx", "music"];
export type GraphicsPresetSetting = "auto" | GraphicsQualityId;
export const GRAPHICS_PRESET_SETTINGS: readonly GraphicsPresetSetting[] = [
  "auto",
  "mobile",
  "laptop",
  "high",
  "ultra",
];
export type NavModeSetting = "classic" | "free";
/**
 * Tier B puzzles (docs/12 section 3): `auto` shows the in-world 3D mechanism on Laptop and Ultra
 * and the DOM panel on Mobile; `world` and `panel` force one or the other where a puzzle has a
 * world view. Puzzles without one always use the panel.
 */
export type PuzzleViewSetting = "auto" | "world" | "panel";
export const PUZZLE_VIEW_SETTINGS: readonly PuzzleViewSetting[] = ["auto", "world", "panel"];
export type HudDensitySetting = "standard" | "minimal";
export const HUD_DENSITY_SETTINGS: readonly HudDensitySetting[] = ["standard", "minimal"];

export const UI_SCALE_STEPS = [1, 1.25, 1.5, 1.75, 2] as const;
export type UiScaleStep = (typeof UI_SCALE_STEPS)[number];
export const DEFAULT_UI_SCALE: UiScaleStep = 1;

export const UI_SCALE_LABELS: Record<UiScaleStep, { readonly percent: string; readonly label: string }> = {
  1: { percent: "100%", label: "Standard" },
  1.25: { percent: "125%", label: "Large" },
  1.5: { percent: "150%", label: "Larger" },
  1.75: { percent: "175%", label: "TV" },
  2: { percent: "200%", label: "TV XL" },
};

/** Clamp any numeric UI scale input to [1, 2] and snap to the nearest supported step. */
export function sanitizeUiScale(value: unknown, fallback: UiScaleStep = DEFAULT_UI_SCALE): UiScaleStep {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  const min = UI_SCALE_STEPS[0];
  const max = UI_SCALE_STEPS[UI_SCALE_STEPS.length - 1] ?? 2;
  const clamped = Math.min(max, Math.max(min, value));
  let best: UiScaleStep = UI_SCALE_STEPS[0];
  let bestDist = Infinity;
  for (const step of UI_SCALE_STEPS) {
    const dist = Math.abs(clamped - step);
    if (dist < bestDist - 1e-9) {
      best = step;
      bestDist = dist;
    }
  }
  return best;
}

/** Step UI scale up (+1) or down (-1), clamping cleanly at the ends of UI_SCALE_STEPS. */
export function stepUiScale(current: number, delta: -1 | 1): UiScaleStep {
  const snapped = sanitizeUiScale(current);
  const index = UI_SCALE_STEPS.indexOf(snapped);
  const nextIndex = Math.min(UI_SCALE_STEPS.length - 1, Math.max(0, index + delta));
  return UI_SCALE_STEPS[nextIndex]!;
}

/** Format a UI scale step for buttons, aria labels, and shortcut toasts. */
export function formatUiScale(scale: number): string {
  const snapped = sanitizeUiScale(scale);
  const entry = UI_SCALE_LABELS[snapped];
  return `${entry.percent} (${entry.label})`;
}

export interface DesktopHost {
  readonly sotggDesktop?: { readonly isDesktop?: boolean };
}

/** Desktop shell defaults to a calmer minimal HUD; web keeps the standard layout. */
export function defaultHudDensity(host?: DesktopHost): HudDensitySetting {
  const target = host ?? (typeof window === "undefined" ? undefined : window);
  return target?.sotggDesktop?.isDesktop === true ? "minimal" : "standard";
}

export interface SettingsValues {
  readonly busVolumes: Readonly<Record<AudioBusKey, number>>;
  readonly busMuted: Readonly<Record<AudioBusKey, boolean>>;
  readonly graphicsPreset: GraphicsPresetSetting;
  readonly subtitles: boolean;
  readonly reduceMotion: boolean;
  readonly transitVignettes: boolean;
  /** Mobile "Shimmer Clues" assist button (also available on any platform). */
  readonly shimmerAssist: boolean;
  readonly controllerCursor: boolean;
  readonly invertLookY: boolean;
  /** 0.5–2.0 multiplier on touch-drag and right-stick look speed. */
  readonly lookSensitivity: number;
  /** 0.25–3.0 multiplier on mouse look (pointer-lock mouse-look and click-and-drag). */
  readonly mouseSensitivity: number;
  /** Free-Roam: a click on the view captures the mouse for mouse-look (Esc releases it). */
  readonly pointerLockLook: boolean;
  readonly preferredNavMode: NavModeSetting;
  readonly puzzleView: PuzzleViewSetting;
  /** Standard keeps all exploration HUD plates up; Minimal fades non-essential chrome. */
  readonly hudDensity: HudDensitySetting;
  /** Multiplier for all 2D HUD, dialogue, subtitles, menus, and puzzle panels. */
  readonly uiScale: UiScaleStep;
}

export interface SettingsState extends SettingsValues {
  setBusVolume(bus: AudioBusKey, volume: number): void;
  setBusMuted(bus: AudioBusKey, muted: boolean): void;
  setGraphicsPreset(preset: GraphicsPresetSetting): void;
  update(patch: Partial<Omit<SettingsValues, "busVolumes" | "busMuted">>): void;
  reset(): void;
}

export const MOUSE_SENSITIVITY_RANGE = { min: 0.25, max: 3 } as const;

/** The OS "reduce motion" preference seeds the in-game setting (the player can still change it). */
function systemPrefersReducedMotion(): boolean {
  try {
    return (
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  } catch {
    return false;
  }
}

export const DEFAULT_SETTINGS: SettingsValues = {
  busVolumes: { voice: 1, ambient3d: 0.8, sfx: 0.9, music: 0.6 },
  busMuted: { voice: false, ambient3d: false, sfx: false, music: false },
  graphicsPreset: "auto",
  subtitles: true,
  reduceMotion: systemPrefersReducedMotion(),
  transitVignettes: true,
  shimmerAssist: true,
  controllerCursor: false,
  invertLookY: false,
  lookSensitivity: 1,
  mouseSensitivity: 1,
  pointerLockLook: true,
  preferredNavMode: "classic",
  puzzleView: "auto",
  hudDensity: defaultHudDensity(),
  uiScale: DEFAULT_UI_SCALE,
};

const STORAGE_KEY = "sotgg.settings.v1";

function clamp(value: number, min: number, max: number): number {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min;
}

/** Platform default graphics preset: desktop Electron defaults to `"high"`, web stays `"auto"`. */
export function defaultGraphicsPreset(): GraphicsPresetSetting {
  return isDesktopShell() ? "high" : "auto";
}

/** Reads the `?gfx=<preset>` URL query override when valid (e.g. `?gfx=high` for web testing). */
export function parseGraphicsPresetParam(search?: string): GraphicsPresetSetting | undefined {
  try {
    const rawSearch = search ?? (typeof globalThis.location === "undefined" ? "" : globalThis.location.search);
    const raw = new URLSearchParams(rawSearch).get("gfx");
    if (!raw) return undefined;
    const normalized = raw.trim().toLowerCase();
    return GRAPHICS_PRESET_SETTINGS.find((preset) => preset === normalized);
  } catch {
    return undefined;
  }
}

/**
 * Resolves the initial graphics preset with precedence:
 * 1. `?gfx=<preset>` URL query override (testing / launch override)
 * 2. Explicit saved choice in persisted settings
 * 3. Platform default (`"high"` on Electron desktop shell, `"auto"` on web)
 */
export function resolveInitialGraphicsPreset(options: {
  readonly persistedRaw?: string | null;
  readonly search?: string;
} = {}): GraphicsPresetSetting {
  const urlPreset = parseGraphicsPresetParam(options.search);
  if (urlPreset) return urlPreset;
  if (options.persistedRaw) {
    try {
      const parsed = JSON.parse(options.persistedRaw) as { graphicsPreset?: unknown } | null;
      if (parsed && typeof parsed === "object") {
        const saved = GRAPHICS_PRESET_SETTINGS.find((p) => p === parsed.graphicsPreset);
        if (saved) return saved;
      }
    } catch {
      // Fall back to the platform default on malformed persisted JSON.
    }
  }
  return defaultGraphicsPreset();
}

function readPersistedPreset(raw: string | null | undefined): GraphicsPresetSetting | undefined {
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw) as { graphicsPreset?: unknown } | null;
    if (parsed && typeof parsed === "object") {
      return GRAPHICS_PRESET_SETTINGS.find((p) => p === parsed.graphicsPreset);
    }
  } catch {
    return undefined;
  }
  return undefined;
}

/**
 * Platform defaults: the desktop shell gets the High graphics preset and the minimal HUD; the web
 * keeps "auto" graphics and the standard HUD. `host` lets tests describe the platform.
 */
export function defaultSettingsFor(host?: DesktopHost, preset?: GraphicsPresetSetting): SettingsValues {
  const desktop = host ? host.sotggDesktop?.isDesktop === true : isDesktopShell();
  return {
    ...DEFAULT_SETTINGS,
    graphicsPreset: preset ?? (desktop ? "high" : "auto"),
    hudDensity: defaultHudDensity(host),
  };
}

export function sanitizeSettings(raw: unknown, host?: DesktopHost, fallbackPreset?: GraphicsPresetSetting): SettingsValues {
  const defaults = defaultSettingsFor(host, fallbackPreset);
  if (typeof raw !== "object" || raw === null) return defaults;
  const input = raw as Partial<Record<keyof SettingsValues, unknown>>;
  const volumes = (input.busVolumes ?? {}) as Partial<Record<AudioBusKey, unknown>>;
  const muted = (input.busMuted ?? {}) as Partial<Record<AudioBusKey, unknown>>;
  const busVolumes = { ...defaults.busVolumes };
  const busMuted = { ...defaults.busMuted };
  for (const bus of AUDIO_BUS_KEYS) {
    if (typeof volumes[bus] === "number") busVolumes[bus] = clamp(volumes[bus], 0, 1);
    if (typeof muted[bus] === "boolean") busMuted[bus] = muted[bus];
  }
  const preset = GRAPHICS_PRESET_SETTINGS.find((p) => p === input.graphicsPreset);
  return {
    busVolumes,
    busMuted,
    graphicsPreset: preset ?? defaults.graphicsPreset,
    reduceMotion:
      typeof input.reduceMotion === "boolean" ? input.reduceMotion : defaults.reduceMotion,
    transitVignettes: typeof input.transitVignettes === "boolean" ? input.transitVignettes : true,
    subtitles: typeof input.subtitles === "boolean" ? input.subtitles : defaults.subtitles,
    shimmerAssist:
      typeof input.shimmerAssist === "boolean" ? input.shimmerAssist : defaults.shimmerAssist,
    controllerCursor: input.controllerCursor === true,
    invertLookY:
      typeof input.invertLookY === "boolean" ? input.invertLookY : defaults.invertLookY,
    lookSensitivity:
      typeof input.lookSensitivity === "number"
        ? clamp(input.lookSensitivity, 0.5, 2)
        : defaults.lookSensitivity,
    mouseSensitivity:
      typeof input.mouseSensitivity === "number"
        ? clamp(input.mouseSensitivity, MOUSE_SENSITIVITY_RANGE.min, MOUSE_SENSITIVITY_RANGE.max)
        : defaults.mouseSensitivity,
    pointerLockLook:
      typeof input.pointerLockLook === "boolean" ? input.pointerLockLook : defaults.pointerLockLook,
    preferredNavMode: input.preferredNavMode === "free" ? "free" : "classic",
    puzzleView: PUZZLE_VIEW_SETTINGS.find((value) => value === input.puzzleView) ?? defaults.puzzleView,
    hudDensity: HUD_DENSITY_SETTINGS.find((value) => value === input.hudDensity) ?? defaults.hudDensity,
    uiScale: sanitizeUiScale(input.uiScale, defaults.uiScale),
  };
}

function browserStorage(): Storage | undefined {
  return typeof window === "undefined" ? undefined : window.localStorage;
}

export function loadPersistedSettings(
  storage: Pick<Storage, "getItem"> | undefined = browserStorage(),
  host?: DesktopHost,
): SettingsValues {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    return raw ? sanitizeSettings(JSON.parse(raw), host) : defaultSettingsFor(host);
  } catch {
    return defaultSettingsFor(host);
  }
}

function valuesOf(state: SettingsState): SettingsValues {
  return {
    busVolumes: state.busVolumes,
    busMuted: state.busMuted,
    graphicsPreset: state.graphicsPreset,
    subtitles: state.subtitles,
    reduceMotion: state.reduceMotion,
    transitVignettes: state.transitVignettes,
    shimmerAssist: state.shimmerAssist,
    controllerCursor: state.controllerCursor,
    invertLookY: state.invertLookY,
    lookSensitivity: state.lookSensitivity,
    mouseSensitivity: state.mouseSensitivity,
    pointerLockLook: state.pointerLockLook,
    preferredNavMode: state.preferredNavMode,
    puzzleView: state.puzzleView,
    hudDensity: state.hudDensity,
    uiScale: state.uiScale,
  };
}

export interface CreateSettingsStoreOptions {
  readonly storage?: Pick<Storage, "getItem" | "setItem">;
  readonly search?: string;
}

export function createSettingsStore(options: CreateSettingsStoreOptions = {}): StoreApi<SettingsState> {
  const getStorage = (): Pick<Storage, "getItem" | "setItem"> | undefined => options.storage ?? browserStorage();
  let raw: string | null | undefined;
  try {
    raw = getStorage()?.getItem(STORAGE_KEY);
  } catch {
    raw = undefined;
  }

  let persistedPreset = readPersistedPreset(raw);
  const urlPreset = parseGraphicsPresetParam(options.search);
  let presetOverriddenByUrl = urlPreset !== undefined;

  let initial: SettingsValues;
  try {
    const parsed = raw ? (JSON.parse(raw) as unknown) : null;
    initial = sanitizeSettings(parsed, undefined, defaultGraphicsPreset());
  } catch {
    initial = sanitizeSettings(null, undefined, defaultGraphicsPreset());
  }
  if (urlPreset) {
    initial = { ...initial, graphicsPreset: urlPreset };
  }

  const persist = (values: SettingsValues): void => {
    try {
      const storage = getStorage();
      if (!storage) return;
      if (presetOverriddenByUrl) {
        if (persistedPreset !== undefined) {
          storage.setItem(STORAGE_KEY, JSON.stringify({ ...values, graphicsPreset: persistedPreset }));
        } else {
          const { graphicsPreset: _ignored, ...rest } = values;
          storage.setItem(STORAGE_KEY, JSON.stringify(rest));
        }
        return;
      }
      storage.setItem(STORAGE_KEY, JSON.stringify(values));
    } catch {
      // Preferences simply last for the session when storage is unavailable.
    }
  };

  return createStore<SettingsState>((set, get) => {
    const commit = (patch: Partial<SettingsValues>) => {
      set(patch);
      persist(valuesOf(get()));
    };
    return {
      ...initial,
      setBusVolume: (bus, volume) =>
        commit({ busVolumes: { ...get().busVolumes, [bus]: clamp(volume, 0, 1) } }),
      setBusMuted: (bus, muted) => commit({ busMuted: { ...get().busMuted, [bus]: muted } }),
      setGraphicsPreset: (graphicsPreset) => {
        presetOverriddenByUrl = false;
        persistedPreset = graphicsPreset;
        commit({ graphicsPreset });
      },
      update: (patch) => {
        const sanitized = sanitizeSettings({ ...valuesOf(get()), ...patch }, undefined, defaultGraphicsPreset());
        if (patch.graphicsPreset !== undefined) {
          presetOverriddenByUrl = false;
          persistedPreset = sanitized.graphicsPreset;
        }
        commit(sanitized);
      },
      reset: () => {
        const nextPreset = defaultGraphicsPreset();
        presetOverriddenByUrl = false;
        persistedPreset = nextPreset;
        commit(defaultSettingsFor(undefined, nextPreset));
      },
    };
  });
}

export const settingsStore = createSettingsStore();

export function useSettings<T>(selector: (state: SettingsState) => T): T {
  return useStoreSelector(settingsStore, selector);
}
