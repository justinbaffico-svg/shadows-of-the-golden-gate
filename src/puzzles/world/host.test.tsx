import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import type { PuzzleId } from "../../contracts/puzzles.js";
import { DEFAULT_SETTINGS, gameStore, settingsStore } from "../../state/index.js";
import { PuzzleHost } from "../PuzzleHost.js";
import { presentationStore } from "../presentation/store.js";
import { fixtureManifest } from "./__fixtures__/fixture-manifest.js";
import { registerWorldView, unregisterWorldView } from "./registry.js";
import { WORLD_STAGE_INITIAL, worldStageStore } from "./store.js";
import { WorldPuzzleStrip } from "./WorldPuzzleStrip.js";

/**
 * Brief B0 definition of done 2 and check B5: registering a world view never changes the panel
 * route. Without the 3D viewport driving the presentation (as in every existing view test)
 * and with `puzzleView: "panel"`, PuzzleHost renders exactly the tier A markup.
 */

const PUZZLE: PuzzleId = "puzzle_15_stained_glass_transom";

function hostMarkup(): string {
  return renderToStaticMarkup(<PuzzleHost />);
}

function openPuzzle(): void {
  gameStore.setState({ activePuzzle: { puzzleId: PUZZLE, sessionId: 41, replay: false } });
}

afterEach(() => {
  unregisterWorldView(PUZZLE);
  gameStore.setState({ activePuzzle: null });
  settingsStore.getState().update({ puzzleView: DEFAULT_SETTINGS.puzzleView });
  worldStageStore.setState(WORLD_STAGE_INITIAL);
});

describe("tier B host: the panel route is unchanged (B5, DoD 2)", () => {
  it("a registered world view leaves the panel markup byte for byte identical when the viewport is not driving", () => {
    openPuzzle();
    expect(presentationStore.getState().driven).toBe(false);
    const before = hostMarkup();
    expect(before).toContain('class="nd-hud-frame nd-panel nd-puzzle"');
    registerWorldView(PUZZLE, { manifest: fixtureManifest(PUZZLE), load: () => import("./__fixtures__/fixture-view.js") });
    for (const puzzleView of ["auto", "world", "panel"] as const) {
      settingsStore.getState().update({ puzzleView });
      expect(hostMarkup()).toBe(before);
    }
    expect(worldStageStore.getState().session).toBeNull();
  });

  it("the puzzleView setting persists and sanitises", () => {
    settingsStore.getState().update({ puzzleView: "panel" });
    expect(settingsStore.getState().puzzleView).toBe("panel");
    settingsStore.getState().update({ puzzleView: "sideways" as never });
    expect(settingsStore.getState().puzzleView).toBe("auto");
  });
});

describe("tier B strip", () => {
  it("renders one focusable button per control in focus order, with Step back, Hint and Reset", () => {
    const manifest = fixtureManifest(PUZZLE);
    worldStageStore.setState({ status: "ready", controls: { blade: "Off", wheel: "0 psi" }, caption: "Ready." });
    const markup = renderToStaticMarkup(
      <WorldPuzzleStrip
        sessionId={1}
        manifest={manifest}
        interactive
        phase="open"
        title="Fixture"
        rule="Pump to the mark."
        hintLabel="Hint"
        inputModality="mouse_keyboard"
        onHint={() => undefined}
        onReset={() => undefined}
        onClose={() => undefined}
        resolveText={(text) => text}
      />,
    );
    const order = [...markup.matchAll(/data-ctl="([^"]+)"/g)].map((match) => match[1]);
    expect(order).toEqual(manifest.controls.map((control) => control.id));
    expect(markup).toContain("Line switch");
    expect(markup).toContain("0 psi");
    expect(markup).toContain("Step back");
    expect(markup).toContain('data-hud-action="hint"');
    expect(markup).toContain('data-hud-action="reset"');
    expect(markup).toContain('aria-live="polite"');
    expect(markup).toContain("Ready.");
    expect(markup).not.toContain('aria-modal="true"');
  });
});
