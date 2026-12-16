import { useEffect, useState } from "react";
import { gameStore } from "../state/game-store.js";
import { DEFAULT_UI_SCALE, formatUiScale, settingsStore, stepUiScale, type UiScaleStep } from "../state/settings.js";

export type UiScaleHotkeyAction = -1 | 1 | "reset";

export interface UiScaleHotkeyEvent {
  readonly key: string;
  readonly code?: string;
  readonly ctrlKey?: boolean;
  readonly metaKey?: boolean;
  readonly altKey?: boolean;
  readonly shiftKey?: boolean;
  readonly isComposing?: boolean;
}

export interface UiLayoutMetrics {
  readonly uiScale: number;
  readonly effectiveWidth: number;
  readonly effectiveHeight: number;
  readonly dataAttributes: {
    readonly "data-ui-narrow": "true" | "false";
    readonly "data-ui-medium-narrow": "true" | "false";
    readonly "data-ui-short": "true" | "false";
    readonly "data-ui-compact": "true" | "false";
    readonly "data-ui-wide-short": "true" | "false";
    readonly "data-ui-scaled-narrow": "true" | "false";
  };
}

/**
 * Compute responsive layout flags in post-zoom CSS pixels so zoomed 1280x720 viewports
 * activate compact layout rules that native `@media` queries miss.
 */
export function computeUiLayoutMetrics(
  viewportWidth: number,
  viewportHeight: number,
  uiScale: number,
): UiLayoutMetrics {
  const safeScale = Number.isFinite(uiScale) && uiScale > 0 ? uiScale : 1;
  const effectiveWidth = viewportWidth / safeScale;
  const effectiveHeight = viewportHeight / safeScale;
  const narrow = effectiveWidth <= 640;
  const mediumNarrow = effectiveWidth <= 700;
  const short = effectiveHeight <= 460;
  const compact = narrow || effectiveHeight <= 500;
  const wideShort = effectiveWidth >= 600 && effectiveHeight <= 460;
  const scaledNarrow = safeScale > 1.01 && effectiveWidth <= 760;

  return {
    uiScale: safeScale,
    effectiveWidth,
    effectiveHeight,
    dataAttributes: {
      "data-ui-narrow": narrow ? "true" : "false",
      "data-ui-medium-narrow": mediumNarrow ? "true" : "false",
      "data-ui-short": short ? "true" : "false",
      "data-ui-compact": compact ? "true" : "false",
      "data-ui-wide-short": wideShort ? "true" : "false",
      "data-ui-scaled-narrow": scaledNarrow ? "true" : "false",
    },
  };
}

/** React hook keeping scaled layout data attributes aligned with the browser viewport. */
export function useUiLayoutMetrics(uiScale: number): UiLayoutMetrics {
  const readSize = () =>
    typeof window === "undefined"
      ? { width: 1280, height: 720 }
      : { width: window.innerWidth || 1280, height: window.innerHeight || 720 };

  const [size, setSize] = useState(readSize);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sync = () => setSize(readSize());
    window.addEventListener("resize", sync);
    window.visualViewport?.addEventListener("resize", sync);
    return () => {
      window.removeEventListener("resize", sync);
      window.visualViewport?.removeEventListener("resize", sync);
    };
  }, []);

  return computeUiLayoutMetrics(size.width, size.height, uiScale);
}

/**
 * Classify Ctrl/Cmd + = / - / 0 hotkeys so all 2D HUD and menus scale without
 * triggering browser or Electron page zoom.
 */
export function classifyUiScaleHotkey(event: UiScaleHotkeyEvent): UiScaleHotkeyAction | null {
  if (event.isComposing) return null;
  if (event.altKey) return null;
  if (!event.ctrlKey && !event.metaKey) return null;

  const key = event.key;
  const code = event.code ?? "";
  if (key === "=" || key === "+" || code === "Equal" || code === "NumpadAdd") return 1;
  if (key === "-" || key === "_" || code === "Minus" || code === "NumpadSubtract") return -1;
  if (!event.shiftKey && (key === "0" || code === "Digit0" || code === "Numpad0")) return "reset";
  return null;
}

/** Apply a step or reset to `settingsStore.uiScale` and post a confirmation toast. */
export function applyUiScaleShortcut(action: UiScaleHotkeyAction): UiScaleStep {
  const current = settingsStore.getState().uiScale;
  const next = action === "reset" ? DEFAULT_UI_SCALE : stepUiScale(current, action);
  if (next !== current) {
    settingsStore.getState().update({ uiScale: next });
  }
  gameStore.getState().pushToast("info", `Text & HUD size: ${formatUiScale(next)}`, { key: "ui-scale" });
  return next;
}

/** Listen in capture phase for Ctrl/Cmd + = / - / 0 across title, HUD, dialogue, and menus. */
export function useUiScaleHotkey(): void {
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onKeyDown = (event: KeyboardEvent) => {
      const action = classifyUiScaleHotkey(event);
      if (action === null) return;
      event.preventDefault();
      event.stopPropagation();
      applyUiScaleShortcut(action);
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, []);
}

/** Measure effective CSS zoom on an element by comparing rendered rect to layout box. */
export function elementZoomScale(element: HTMLElement | null): number {
  if (!element) return 1;
  const layoutWidth = element.clientWidth || element.offsetWidth;
  if (layoutWidth <= 0) return 1;
  const rect = element.getBoundingClientRect();
  if (rect.width <= 0) return 1;
  const ratio = rect.width / layoutWidth;
  return Number.isFinite(ratio) && ratio > 0 ? ratio : 1;
}
