import type { GameAction } from "../engine/input/index.js";
import { useGameStore, useSettings, type EngineStepDirection } from "../state/index.js";
import { sendAction } from "./common.js";

const CHEVRONS: Readonly<Record<EngineStepDirection, { readonly glyph: string; readonly label: string; readonly action: GameAction }>> = {
  forward: { glyph: "▲", label: "Step forward", action: "step_forward" },
  back: { glyph: "▼", label: "Step back", action: "step_back" },
  left: { glyph: "◀", label: "Step left", action: "step_left" },
  right: { glyph: "▶", label: "Step right", action: "step_right" },
};

/**
 * Mobile touch overlay.
 *
 * 3D Free-Roam: the floating left walk stick (the input layer owns the touch; this only draws
 * it), right-side drag-look, and a contextual >= 44px Inspect button when a hotspot is in
 * reach. Classic: glowing tap-chevrons for the steps the current node offers, quarter-turn
 * buttons to look all the way round (tapping a screen edge turns too), and swipe to pan.
 * The optional "Shimmer Clues" button pulses nearby details in either mode.
 */
export function TouchControls() {
  const modality = useGameStore((state) => state.engine.inputModality);
  const navMode = useGameStore((state) => state.engine.navMode);
  const rigState = useGameStore((state) => state.engine.rigState);
  const focused = useGameStore((state) => state.engine.focusedHotspotId);
  const steps = useGameStore((state) => state.engine.availableSteps);
  const stick = useGameStore((state) => state.engine.touchStick);
  const busy = useGameStore(
    (state) =>
      state.dialogue !== null ||
      state.activePuzzle !== null ||
      state.panel !== null ||
      state.transition !== null ||
      state.secondChanceFailure !== null,
  );
  const requestShimmer = useGameStore((state) => state.requestShimmer);
  const shimmerAssist = useSettings((state) => state.shimmerAssist);
  const uiScale = useSettings((state) => state.uiScale);

  if (modality !== "mobile_touch" || busy) return null;
  const free = navMode === "free" && rigState === "free";

  return (
    <div className="nd-touch" data-nav={free ? "free" : "classic"}>
      {free && !stick && (
        <div className="nd-stick-hint" aria-hidden="true">
          Walk
        </div>
      )}
      {free && stick && (
        <div
          className="nd-stick"
          style={{ left: stick.originX / uiScale, top: stick.originY / uiScale }}
          aria-hidden="true"
        >
          <div
            className="nd-stick__knob"
            style={{
              transform: `translate(${(stick.x - stick.originX) / uiScale}px, ${(stick.y - stick.originY) / uiScale}px)`,
            }}
          />
        </div>
      )}

      {!free &&
        rigState === "classic" &&
        steps.map((direction) => (
          <button
            key={direction}
            type="button"
            className="nd-btn nd-chevron nd-hud-interactive"
            data-dir={direction}
            aria-label={CHEVRONS[direction].label}
            onClick={() => sendAction(CHEVRONS[direction].action)}
          >
            <span aria-hidden="true">{CHEVRONS[direction].glyph}</span>
          </button>
        ))}

      {!free && rigState === "classic" && (
        <>
          <button
            type="button"
            className="nd-btn nd-turn nd-hud-interactive"
            data-turn="left"
            aria-label="Turn left"
            onClick={() => sendAction("turn_left")}
          >
            <span aria-hidden="true">↶</span>
          </button>
          <button
            type="button"
            className="nd-btn nd-turn nd-hud-interactive"
            data-turn="right"
            aria-label="Turn right"
            onClick={() => sendAction("turn_right")}
          >
            <span aria-hidden="true">↷</span>
          </button>
        </>
      )}

      {focused && (
        <button
          type="button"
          className="nd-btn nd-btn--primary nd-inspect nd-hud-interactive"
          onClick={() => sendAction("interact")}
        >
          <span aria-hidden="true">🔍</span>
          Inspect
        </button>
      )}

      {shimmerAssist && (
        <button
          type="button"
          className="nd-btn nd-shimmer nd-hud-interactive"
          aria-label="Shimmer clues"
          onClick={requestShimmer}
        >
          <span aria-hidden="true">✦</span>
        </button>
      )}
    </div>
  );
}

