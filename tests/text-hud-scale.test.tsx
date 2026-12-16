import fs from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { panelMotion } from "../src/puzzles/PuzzleHost.js";
import {
  DEFAULT_SETTINGS,
  DEFAULT_UI_SCALE,
  UI_SCALE_LABELS,
  UI_SCALE_STEPS,
  createSettingsStore,
  defaultSettingsFor,
  formatUiScale,
  gameStore,
  loadPersistedSettings,
  sanitizeSettings,
  sanitizeUiScale,
  settingsStore,
  stepUiScale,
  type SettingsStorage,
} from "../src/state/index.js";
import { EraThemeProvider, GameHud, SettingsPanel, TitleScreen } from "../src/ui/index.js";
import { applyUiScaleShortcut, classifyUiScaleHotkey, computeUiLayoutMetrics } from "../src/ui/ui-scale.js";

function memoryStorage(initial: Record<string, string> = {}): SettingsStorage & { dump(): Record<string, string> } {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    dump: () => Object.fromEntries(map),
  };
}

describe("Text & HUD scale setting", () => {
  afterEach(() => {
    settingsStore.getState().reset();
    gameStore.setState({ toasts: [], cinematic: null, dialogue: null, panel: null });
  });

  it("defaults to 100% Standard across desktop and web hosts", () => {
    expect(DEFAULT_UI_SCALE).toBe(1);
    expect(DEFAULT_SETTINGS.uiScale).toBe(1);
    expect(defaultSettingsFor({ isDesktop: true }).uiScale).toBe(1);
    expect(defaultSettingsFor({ isDesktop: false }).uiScale).toBe(1);
    expect(UI_SCALE_STEPS).toEqual([1, 1.25, 1.5, 1.75, 2]);
    expect(UI_SCALE_LABELS[1.75]).toEqual({ percent: "175%", label: "TV" });
    expect(UI_SCALE_LABELS[2]).toEqual({ percent: "200%", label: "TV XL" });
  });

  it("clamps and snaps uiScale during sanitization and persists round-trips", () => {
    expect(sanitizeUiScale(1.5)).toBe(1.5);
    expect(sanitizeUiScale(0.25)).toBe(1);
    expect(sanitizeUiScale(-5)).toBe(1);
    expect(sanitizeUiScale(4.5)).toBe(2);
    expect(sanitizeUiScale(1.3)).toBe(1.25);
    expect(sanitizeUiScale(1.42)).toBe(1.5);
    expect(sanitizeUiScale(1.66)).toBe(1.75);
    expect(sanitizeUiScale(Number.NaN, 1.5)).toBe(1.5);
    expect(sanitizeUiScale("2", 1.25)).toBe(1.25);

    expect(sanitizeSettings({ uiScale: 99 }).uiScale).toBe(2);
    expect(sanitizeSettings({ uiScale: 0.4 }).uiScale).toBe(1);
    expect(sanitizeSettings({ uiScale: 1.6 }).uiScale).toBe(1.5);

    const storage = memoryStorage();
    const store = createSettingsStore({ storage });
    store.getState().update({ uiScale: 1.75 });
    expect(store.getState().uiScale).toBe(1.75);
    expect(loadPersistedSettings(storage).uiScale).toBe(1.75);

    const reloaded = createSettingsStore({ storage });
    expect(reloaded.getState().uiScale).toBe(1.75);
  });

  it("steps cleanly up and down and clamps at both ends", () => {
    expect(stepUiScale(1, -1)).toBe(1);
    expect(stepUiScale(1, 1)).toBe(1.25);
    expect(stepUiScale(1.25, 1)).toBe(1.5);
    expect(stepUiScale(1.5, 1)).toBe(1.75);
    expect(stepUiScale(1.75, 1)).toBe(2);
    expect(stepUiScale(2, 1)).toBe(2);
    expect(stepUiScale(2, -1)).toBe(1.75);
    expect(formatUiScale(1.5)).toBe("150% (Larger)");
  });

  it("classifies Ctrl/Cmd + = / - / 0 hotkeys without intercepting unmodified or Alt keys", () => {
    expect(classifyUiScaleHotkey({ key: "=", ctrlKey: true })).toBe(1);
    expect(classifyUiScaleHotkey({ key: "+", metaKey: true, shiftKey: true })).toBe(1);
    expect(classifyUiScaleHotkey({ key: "x", code: "NumpadAdd", ctrlKey: true })).toBe(1);
    expect(classifyUiScaleHotkey({ key: "-", ctrlKey: true })).toBe(-1);
    expect(classifyUiScaleHotkey({ key: "-", metaKey: true })).toBe(-1);
    expect(classifyUiScaleHotkey({ key: "x", code: "NumpadSubtract", metaKey: true })).toBe(-1);
    expect(classifyUiScaleHotkey({ key: "0", ctrlKey: true })).toBe("reset");
    expect(classifyUiScaleHotkey({ key: "0", metaKey: true })).toBe("reset");

    expect(classifyUiScaleHotkey({ key: "=" })).toBeNull();
    expect(classifyUiScaleHotkey({ key: "-", altKey: true, ctrlKey: true })).toBeNull();
    expect(classifyUiScaleHotkey({ key: ")", shiftKey: true, metaKey: true })).toBeNull();
    expect(classifyUiScaleHotkey({ key: "=", ctrlKey: true, isComposing: true })).toBeNull();
  });

  it("applies shortcut steps and replaces prior ui-scale toast cleanly", () => {
    settingsStore.getState().update({ uiScale: 1 });
    expect(applyUiScaleShortcut(1)).toBe(1.25);
    expect(settingsStore.getState().uiScale).toBe(1.25);
    expect(gameStore.getState().toasts.map((t) => t.text)).toContain("Text & HUD size: 125% (Large)");

    expect(applyUiScaleShortcut(1)).toBe(1.5);
    const scaleToasts = gameStore.getState().toasts.filter((t) => t.key === "ui-scale");
    expect(scaleToasts).toHaveLength(1);
    expect(scaleToasts[0]?.text).toBe("Text & HUD size: 150% (Larger)");

    expect(applyUiScaleShortcut("reset")).toBe(1);
    expect(settingsStore.getState().uiScale).toBe(1);
    expect(gameStore.getState().toasts.find((t) => t.key === "ui-scale")?.text).toBe("Text & HUD size: 100% (Standard)");
  });

  it("computes post-zoom layout flags for 1280x720 at 200% and 1920x1080", () => {
    const hd100 = computeUiLayoutMetrics(1920, 1080, 1);
    expect(hd100.effectiveWidth).toBe(1920);
    expect(hd100.effectiveHeight).toBe(1080);
    expect(hd100.dataAttributes).toEqual({
      "data-ui-narrow": "false",
      "data-ui-medium-narrow": "false",
      "data-ui-short": "false",
      "data-ui-compact": "false",
      "data-ui-wide-short": "false",
      "data-ui-scaled-narrow": "false",
    });

    const laptop200 = computeUiLayoutMetrics(1280, 720, 2);
    expect(laptop200.effectiveWidth).toBe(640);
    expect(laptop200.effectiveHeight).toBe(360);
    expect(laptop200.dataAttributes).toEqual({
      "data-ui-narrow": "true",
      "data-ui-medium-narrow": "true",
      "data-ui-short": "true",
      "data-ui-compact": "true",
      "data-ui-wide-short": "true",
      "data-ui-scaled-narrow": "true",
    });

    const hd200 = computeUiLayoutMetrics(1920, 1080, 2);
    expect(hd200.effectiveWidth).toBe(960);
    expect(hd200.effectiveHeight).toBe(540);
    expect(hd200.dataAttributes["data-ui-scaled-narrow"]).toBe("false");
    expect(hd200.dataAttributes["data-ui-short"]).toBe("false");
  });

  it("renders Text & HUD size controls in SettingsPanel and scales HUD & Title layers", () => {
    settingsStore.getState().update({ uiScale: 1.75 });
    const panelHtml = renderToStaticMarkup(createElement(SettingsPanel, { inGame: true, onClose: () => undefined }));
    expect(panelHtml).toContain("Text &amp; HUD size");
    expect(panelHtml).toContain("aria-pressed=\"true\" aria-label=\"175% TV\"");
    expect(panelHtml).toContain("aria-pressed=\"false\" aria-label=\"200% TV XL\"");

    const layout = computeUiLayoutMetrics(1280, 720, 2);
    const hudHtml = renderToStaticMarkup(
      createElement(
        EraThemeProvider,
        { uiScale: 2, layoutAttrs: layout.dataAttributes },
        createElement(GameHud),
      ),
    );
    expect(hudHtml).toContain("--nd-ui-scale:2");
    expect(hudHtml).toContain("data-ui-scaled-narrow=\"true\"");
    expect(hudHtml).toContain("class=\"nd-ui-scale\"");
    expect(hudHtml).toContain("nd-toasts");

    const titleHtml = renderToStaticMarkup(
      createElement(
        EraThemeProvider,
        { theme: "2026", uiScale: 1.5 },
        createElement(TitleScreen),
      ),
    );
    expect(titleHtml).toContain("class=\"nd-ui-scale\"");
    expect(titleHtml).toContain("nd-toasts--floating");
  });

  it("maps zoomed panelMotion transform-origin into CSS layout coordinates", () => {
    const panel = { left: 200, top: 100, width: 800, height: 400 };
    const device = { left: 400, top: 200, width: 200, height: 200 };
    expect(panelMotion(panel, device, 2)).toEqual({
      origin: "150.0px 100.0px",
      startScale: 0.5,
    });
  });

  it("blocks Electron browser zoom accelerators and limits visual zoom on desktop", () => {
    const mainJs = fs.readFileSync(path.resolve(process.cwd(), "desktop/main.cjs"), "utf8");
    expect(mainJs).toContain("setVisualZoomLevelLimits(1, 1)");
    expect(mainJs).toContain("setZoomFactor(1)");
    expect(mainJs).toContain("buildMacApplicationMenu");
    expect(mainJs).not.toMatch(/role:\s*["'](?:zoomIn|zoomOut|resetZoom)["']/);
  });
});
