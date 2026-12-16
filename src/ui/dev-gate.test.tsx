import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PLAYTEST_CASES } from "../state/playtest-cases.js";
import { gameStore } from "../state/game-store.js";
import { devToolsEnabled } from "./devTools.js";
import { SettingsPanel } from "./SettingsPanel.js";
import { LoadCasePanel } from "./TitleScreen.js";

/**
 * The QA "Test case files" and "Navigation diagnostics" are dev-only. The repo has no jsdom,
 * so panels render to static markup (initial state = what a player sees on first open).
 */

const DIAGNOSTIC = "mode=free · pointerLock=off · tier=laptop";

function withDiagnostics(): void {
  gameStore.getState().reportEngine({ navDiagnostics: [DIAGNOSTIC] });
}

afterEach(() => {
  gameStore.getState().reportEngine({ navDiagnostics: [] });
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function setFlag(on: boolean): void {
  vi.stubEnv("DEV", on);
  vi.stubGlobal("location", { search: "" });
}

describe("devToolsEnabled", () => {
  it("is off in production with no query flag", () => {
    setFlag(false);
    expect(devToolsEnabled()).toBe(false);
  });

  it("turns on for ?debug and ?dev, and under the dev server", () => {
    setFlag(false);
    vi.stubGlobal("location", { search: "?debug" });
    expect(devToolsEnabled()).toBe(true);
    vi.stubGlobal("location", { search: "?dev=1" });
    expect(devToolsEnabled()).toBe(true);
    setFlag(true);
    expect(devToolsEnabled()).toBe(true);
  });
});

describe("Load Case File panel dev gate", () => {
  it("shows only saved games, no QA case files, when the dev flag is off", () => {
    setFlag(false);
    const html = renderToStaticMarkup(<LoadCasePanel onBack={() => undefined} />);
    expect(html).toContain("Autosave");
    expect(html).not.toContain("Test case files");
    for (const checkpoint of PLAYTEST_CASES) expect(html).not.toContain(checkpoint.title);
  });

  it("offers the Test case files tab when the dev flag is on, but still opens on Saved games", () => {
    setFlag(true);
    const html = renderToStaticMarkup(<LoadCasePanel onBack={() => undefined} />);
    expect(html).toContain("Autosave");
    expect(html).toContain("Test case files");
    for (const checkpoint of PLAYTEST_CASES) expect(html).not.toContain(checkpoint.title);
  });
});

describe("Load Case File panel checkpoints tab", () => {
  afterEach(() => gameStore.setState({ checkpoints: [] }));

  it("is absent with no checkpoint files and present, even in production, once there is one", () => {
    setFlag(false);
    expect(renderToStaticMarkup(<LoadCasePanel onBack={() => undefined} />)).not.toContain("Checkpoints");
    gameStore.setState({ checkpoints: [{ fileName: "a.json", label: "A", record: {
      version: 1, slotId: "autosave", savedAtIso: "", progress: gameStore.getState().progress, nav: null, secondChance: null,
    } }] });
    const html = renderToStaticMarkup(<LoadCasePanel onBack={() => undefined} />);
    expect(html).toContain("Checkpoints");
    expect(html).toContain("Autosave");
    expect(html).not.toContain("Test case files");
  });
});

describe("Settings navigation diagnostics dev gate", () => {
  it("hides diagnostics when the dev flag is off", () => {
    setFlag(false);
    withDiagnostics();
    const html = renderToStaticMarkup(<SettingsPanel inGame={false} onClose={() => undefined} />);
    expect(html).not.toContain("Navigation diagnostics");
    expect(html).not.toContain(DIAGNOSTIC);
  });

  it("shows diagnostics when the dev flag is on", () => {
    setFlag(true);
    withDiagnostics();
    const html = renderToStaticMarkup(<SettingsPanel inGame={false} onClose={() => undefined} />);
    expect(html).toContain("Navigation diagnostics (1)");
  });
});
