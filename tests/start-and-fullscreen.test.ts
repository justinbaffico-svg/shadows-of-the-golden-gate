import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createGameStore, type NavBridge } from "../src/state/game-store.js";
import { createMemorySaveStorage } from "../src/state/save.js";
import { settingsStore } from "../src/state/index.js";
import { EraThemeProvider } from "../src/ui/index.js";
import { NAV_MODE_CARDS, NewCaseMovementStep } from "../src/ui/TitleScreen.js";
import {
  isFullscreenActive,
  isFullscreenHotkey,
  isFullscreenSupported,
  subscribeFullscreen,
  toggleFullscreen,
  fullscreenToggle,
  type FullscreenDocument,
} from "../src/ui/fullscreen.js";
import { mapKey } from "../src/engine/input/bindings.js";

function step(initialMode: "classic" | "free") {
  return renderToStaticMarkup(
    createElement(
      EraThemeProvider,
      { theme: "2026" },
      createElement(NewCaseMovementStep, { sleuthMode: "amateur", initialMode, onBegin: () => undefined, onBack: () => undefined }),
    ),
  );
}

describe("new case movement choice", () => {
  beforeEach(() => settingsStore.getState().reset());

  it("offers both modes with a description and the controls each one uses", () => {
    const html = step("classic");
    expect(html).toContain("3D Free Roam");
    expect(html).toContain("Classic Point and Click");
    for (const card of NAV_MODE_CARDS) {
      expect(card.blurb.length).toBeGreaterThan(10);
      expect(card.controls).toMatch(/Keyboard|Mouse/);
      expect(card.controls).toMatch(/Controller/);
      expect(html).toContain(card.controls);
    }
    expect(html).toContain("Begin Case");
  });

  it("preselects the saved setting", () => {
    const pressed = (html: string) => [...html.matchAll(/aria-pressed="true"[^>]*>\s*<strong[^>]*>([^<]+)</g)].map((m) => m[1]);
    expect(pressed(step("classic"))).toEqual(["Classic Point and Click"]);
    expect(pressed(step("free"))).toEqual(["3D Free Roam"]);
  });

  it("writes the pick to the saved setting and starts the opening in that mode", () => {
    const handoffs: string[] = [];
    let mode: "classic" | "free" = "classic";
    const nav: NavBridge = {
      snapshot: () => ({ mode }),
      restore: () => undefined,
      handoff: (_zone, _node, next) => { mode = next; handoffs.push(next); },
    };
    const store = createGameStore({ services: { storage: createMemorySaveStorage(), nav } });
    store.getState().reportEngine({ navMode: "classic" });
    expect(settingsStore.getState().preferredNavMode).toBe("classic");

    store.getState().newCase("amateur", "free");
    expect(settingsStore.getState().preferredNavMode).toBe("free");
    expect(store.getState().cinematic?.returnMode).toBe("free");
    store.getState().skipCinematic();
    expect(handoffs).toEqual(["free"]);
  });

  it("leaves the saved setting alone when no choice is passed (continue, tests, playtest files)", () => {
    settingsStore.getState().update({ preferredNavMode: "free" });
    const store = createGameStore({ services: { storage: createMemorySaveStorage() } });
    store.getState().newCase("amateur");
    expect(settingsStore.getState().preferredNavMode).toBe("free");
  });
});

class FakeDocument implements FullscreenDocument {
  fullscreenElement: unknown = null;
  fullscreenEnabled = true;
  private readonly listeners = new Map<string, Set<() => void>>();
  readonly documentElement = {
    requestFullscreen: vi.fn(async () => { this.setFullscreen(this.documentElement); }),
  };
  exitFullscreen = vi.fn(async () => { this.setFullscreen(null); });
  addEventListener(type: string, listener: () => void) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type)!.add(listener);
  }
  removeEventListener(type: string, listener: () => void) { this.listeners.get(type)?.delete(listener); }
  /** What the browser does on Esc: state changes, then fullscreenchange fires. */
  setFullscreen(element: unknown) {
    this.fullscreenElement = element;
    for (const listener of this.listeners.get("fullscreenchange") ?? []) listener();
  }
}

describe("full screen state", () => {
  it("is unavailable where the API is missing or disabled (iPhone Safari, blocked iframes)", () => {
    const iphone: FullscreenDocument = { documentElement: {}, addEventListener: () => undefined, removeEventListener: () => undefined };
    expect(isFullscreenSupported(iphone)).toBe(false);
    expect(isFullscreenSupported(undefined)).toBe(false);
    const blocked = new FakeDocument();
    blocked.fullscreenEnabled = false;
    expect(isFullscreenSupported(blocked)).toBe(false);
    expect(isFullscreenSupported(new FakeDocument())).toBe(true);
  });

  it("supports the webkit-prefixed API", () => {
    const doc: FullscreenDocument = {
      documentElement: { webkitRequestFullscreen: () => undefined },
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    };
    expect(isFullscreenSupported(doc)).toBe(true);
  });

  it("follows the browser's real state, including leaving with Esc", async () => {
    const doc = new FakeDocument();
    const seen: boolean[] = [];
    const stop = subscribeFullscreen(() => seen.push(isFullscreenActive(doc)), doc);
    expect(isFullscreenActive(doc)).toBe(false);

    await toggleFullscreen(doc);
    expect(doc.documentElement.requestFullscreen).toHaveBeenCalledTimes(1);
    expect(isFullscreenActive(doc)).toBe(true);

    doc.setFullscreen(null); // the player pressed Esc; no toggle call involved
    expect(isFullscreenActive(doc)).toBe(false);
    expect(seen).toEqual([true, false]);

    await toggleFullscreen(doc);
    await toggleFullscreen(doc);
    expect(doc.exitFullscreen).toHaveBeenCalledTimes(1);
    expect(isFullscreenActive(doc)).toBe(false);

    stop();
    doc.setFullscreen(doc.documentElement);
    expect(seen.length).toBe(4);
  });

  it("does not change state when the browser refuses the request", async () => {
    const doc = new FakeDocument();
    doc.documentElement.requestFullscreen.mockRejectedValueOnce(new Error("needs a user gesture"));
    expect(await toggleFullscreen(doc)).toBe(false);
    expect(isFullscreenActive(doc)).toBe(false);
  });
});

describe("full screen shortcut", () => {
  const key = (over: Partial<Parameters<typeof isFullscreenHotkey>[0]> = {}) => ({
    code: "KeyF", ctrlKey: false, metaKey: false, altKey: false, repeat: false, defaultPrevented: false,
    target: { tagName: "BODY" }, ...over,
  });
  const idle = { examining: false, puzzleOpen: false };

  it("F is not bound to any game action, so it is free", () => {
    for (const context of ["free", "classic", "closeup", "menu"] as const) expect(mapKey("KeyF", context)).toBeUndefined();
  });

  it("fires on a bare F and yields to the examine overlay, puzzles, text fields and browser shortcuts", () => {
    expect(isFullscreenHotkey(key(), idle)).toBe(true);
    expect(isFullscreenHotkey(key(), { ...idle, examining: true })).toBe(false); // F is Flip there
    expect(isFullscreenHotkey(key(), { ...idle, puzzleOpen: true })).toBe(false);
    expect(isFullscreenHotkey(key({ target: { tagName: "INPUT", type: "text" } }), idle)).toBe(false);
    expect(isFullscreenHotkey(key({ target: { tagName: "TEXTAREA" } }), idle)).toBe(false);
    expect(isFullscreenHotkey(key({ target: { tagName: "INPUT", type: "checkbox" } }), idle)).toBe(true);
    expect(isFullscreenHotkey(key({ ctrlKey: true }), idle)).toBe(false);
    expect(isFullscreenHotkey(key({ metaKey: true }), idle)).toBe(false);
    expect(isFullscreenHotkey(key({ defaultPrevented: true }), idle)).toBe(false);
    expect(isFullscreenHotkey(key({ repeat: true }), idle)).toBe(false);
    expect(isFullscreenHotkey(key({ code: "KeyG" }), idle)).toBe(false);
  });

  it("desktop Full Screen buttons call the native toggle with no arguments (a click event cannot cross the context bridge)", () => {
    const toggle = vi.fn((...args: unknown[]) => {
      if (args.length > 0) throw new Error("An object could not be cloned.");
    });
    const onClick = fullscreenToggle({ toggle });
    expect(() => onClick({ type: "click", nativeEvent: {} })).not.toThrow();
    expect(toggle).toHaveBeenCalledWith();
  });
});
