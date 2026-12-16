import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CANONICAL_CLUES } from "../contracts/clues.js";
import { CANONICAL_PUZZLES, type InputModality, type TriInputSpec } from "../contracts/puzzles.js";
import {
  STORY_INDEX,
  gameStore,
  isHazardousPuzzle,
  useGameStore,
  useSettings,
  useTokenResolver,
  type ActivePuzzle,
} from "../state/index.js";
import { Glyph } from "../ui/common.js";
import { focusableElements } from "../ui/focus-nav.js";
import { elementZoomScale } from "../ui/ui-scale.js";
import { getPuzzleComponent } from "./PuzzleRegistry.js";
import type { DeviceRect } from "./presentation/inspection-meta.js";
import { CLOSE_MS, SETTLE_MS, isPanelPhase, type PresentationPhase } from "./presentation/machine.js";
import { presentationSpec } from "./presentation/presentation-data.js";
import { markPresentationSolved, presentationStore, usePresentation } from "./presentation/store.js";
import type { PuzzleComponentProps } from "./types.js";
import { worldViewEntry } from "./world/registry.js";
import { useWorldStage, worldStageStore } from "./world/store.js";
import type { PuzzleViewMode } from "./world/types.js";
import { resolvePuzzleView } from "./world/view-mode.js";
import { WorldPuzzleStrip } from "./world/WorldPuzzleStrip.js";
import "./presentation/device-frames.css";

const INPUT_SUMMARY_KEY: Readonly<Record<InputModality, keyof TriInputSpec>> = {
  mouse_keyboard: "mouseKeyboardSummary",
  mobile_touch: "mobileTouchSummary",
  ps5_dualsense: "ps5DualSenseSummary",
};

/** docs/12 section 2.4: the panel's starting scale is the device's height over the panel's. */
export const PANEL_START_SCALE_RANGE = [0.25, 0.9] as const;
/** No device rectangle (a dialogue opened a puzzle whose device is elsewhere): from screen centre. */
const PANEL_CENTRE_START_SCALE = 0.5;
const PANEL_EASE_OUT = "cubic-bezier(0.2, 0.8, 0.2, 1)";

export interface PanelMotion {
  /** CSS `transform-origin` in the panel's own box. */
  readonly origin: string;
  readonly startScale: number;
}

/** Where the panel grows from and how small it starts, from its laid-out box and the device rectangle. */
export function panelMotion(panel: DeviceRect, device: DeviceRect | null, zoomScale = 1): PanelMotion {
  const [min, max] = PANEL_START_SCALE_RANGE;
  const safeScale = Number.isFinite(zoomScale) && zoomScale > 0 ? zoomScale : 1;
  const centreX = device ? device.left + device.width / 2 : panel.left + panel.width / 2;
  const centreY = device ? device.top + device.height / 2 : panel.top + panel.height / 2;
  const raw = device && panel.height > 0 ? device.height / panel.height : PANEL_CENTRE_START_SCALE;
  const startScale = Math.min(max, Math.max(min, Number.isFinite(raw) ? raw : PANEL_CENTRE_START_SCALE));
  return {
    origin: `${((centreX - panel.left) / safeScale).toFixed(1)}px ${((centreY - panel.top) / safeScale).toFixed(1)}px`,
    startScale,
  };
}

/** Scale in from the device (`settling`) or back out to it (`closing`); a fade under reduce motion. */
function animatePanel(
  element: HTMLElement,
  phase: PresentationPhase,
  motion: PanelMotion,
  reduceMotion: boolean,
): void {
  if (typeof element.animate !== "function") return;
  const small = reduceMotion ? "none" : `scale(${motion.startScale.toFixed(3)})`;
  const frames: Keyframe[] = [
    { transform: small, opacity: 0 },
    { transform: "none", opacity: 1 },
  ];
  if (phase === "settling") {
    element.animate(frames, { duration: SETTLE_MS, easing: PANEL_EASE_OUT, fill: "backwards" });
  } else if (phase === "closing") {
    element.animate([...frames].reverse(), { duration: CLOSE_MS, easing: "ease-in", fill: "forwards" });
  }
}

/** Focus goes back to the 3D view when the panel leaves (docs/12 section 2.6 rule 4). */
function focusCanvas(): void {
  if (typeof document === "undefined") return;
  const canvas = document.querySelector<HTMLElement>(".nd-viewport canvas");
  if (canvas) canvas.focus({ preventScroll: true });
  else if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

/**
 * `<PuzzleHost>`: the shared close-up frame every mini-game runs inside.
 *
 * The host owns everything that is the same for all 24 puzzles — the title plate, the
 * Amateur / Master rule card, device-specific control hints, Hint (△) and Reset (□), stepping
 * back (○), and turning the three outcomes into story state:
 *   solved  → `completeActivePuzzle()` (story DAG effects, haptics, resumes a waiting dialogue)
 *   failed  → `failActivePuzzle()`     (Second Chance rewind; hazard puzzles only)
 *   exit    → `closeActivePuzzle()`
 *
 * Tier A presentation (docs/12 section 2): while the 3D viewport drives the presentation
 * machine, the panel mounts only once the camera has pushed in (`settling`), scales in from the
 * device's on-screen rectangle, is interactive only in `open`, holds a solved result for 600 ms
 * and scales back out (`closing`). Without the viewport (no WebGL, tests) it mounts at once.
 *
 * Tier B (docs/12 section 3): when the puzzle has a world view (`world/registry.ts`), the
 * viewport is driving the presentation and the `puzzleView` setting resolves to "world" for
 * this session, the panel is replaced by the slim strip and the mechanism is drawn in the scene
 * by `WorldPuzzleStage`. Without a world view nothing below changes.
 *
 * Until Step 3B registers a puzzle in `PuzzleRegistry`, the stage shows a placeholder, and
 * development builds get a Dev Bypass button so the story stays playable end to end.
 */
export function PuzzleHost() {
  const activePuzzle = useGameStore((state) => state.activePuzzle);
  const progress = useGameStore((state) => state.progress);
  const inputModality = useGameStore((state) => state.engine.inputModality);
  const graphicsTier = useGameStore((state) => state.engine.graphicsTier);
  const complete = useGameStore((state) => state.completeActivePuzzle);
  const fail = useGameStore((state) => state.failActivePuzzle);
  const close = useGameStore((state) => state.closeActivePuzzle);
  const requestHint = useGameStore((state) => state.requestHint);
  const driven = usePresentation((state) => state.driven);
  const phase = usePresentation((state) => state.phase);
  const presentedSessionId = usePresentation((state) => state.sessionId);
  const resolveText = useTokenResolver();
  const [resetSignal, setResetSignal] = useState(0);
  const [hintSignal, setHintSignal] = useState(0);
  const panelRef = useRef<HTMLElement>(null);
  const motion = useRef<PanelMotion | null>(null);

  // The last puzzle stays on screen through the solved hold and the scale-out, after the store
  // has already cleared `activePuzzle` (story effects run at once; docs/12 section 2.4).
  const retained = useRef<ActivePuzzle | null>(null);
  if (activePuzzle) retained.current = activePuzzle;
  let active: ActivePuzzle | null = activePuzzle;
  if (driven) {
    const presented =
      activePuzzle ?? (retained.current?.sessionId === presentedSessionId ? retained.current : null);
    active = isPanelPhase(phase) && presented?.sessionId === presentedSessionId ? presented : null;
  }
  const interactive = !driven || (phase === "open" && activePuzzle !== null);

  // Tier B: the view (world or panel) is chosen once per session, from the session that is
  // live or on screen (the world stage needs it from the start of the push-in).
  const puzzleViewSetting = useSettings((state) => state.puzzleView);
  const failedWorldSession = useWorldStage((state) => state.failedSessionId);
  const subject = active ?? (driven ? activePuzzle : null);
  const viewLatch = useRef<{ readonly sessionId: number; readonly mode: PuzzleViewMode } | null>(null);
  if (subject && viewLatch.current?.sessionId !== subject.sessionId) {
    const available = driven && worldViewEntry(subject.puzzleId) !== undefined;
    viewLatch.current = {
      sessionId: subject.sessionId,
      mode: resolvePuzzleView(puzzleViewSetting, graphicsTier, available),
    };
  }
  const worldEntry = subject ? worldViewEntry(subject.puzzleId) : undefined;
  const worldMode =
    subject !== null &&
    worldEntry !== undefined &&
    viewLatch.current?.sessionId === subject.sessionId &&
    viewLatch.current.mode === "world" &&
    failedWorldSession !== subject.sessionId;

  const sessionId = active?.sessionId;
  useEffect(() => {
    setResetSignal(0);
    setHintSignal(0);
  }, [sessionId]);

  const playCue = useCallback<PuzzleComponentProps["playCue"]>(
    (cueId) => gameStore.services.playCue?.(cueId),
    [],
  );
  const puzzleId = active?.puzzleId;
  const rumble = useCallback<PuzzleComponentProps["rumble"]>(
    (pattern) => {
      if (!puzzleId) return;
      gameStore.services.rumble?.(
        pattern ?? CANONICAL_PUZZLES[puzzleId].triInputSpec.hapticFeedbackPattern,
      );
    },
    [puzzleId],
  );
  const solve = useCallback(() => {
    const current = gameStore.getState().activePuzzle;
    if (current && presentationStore.getState().driven) markPresentationSolved(current.sessionId);
    complete();
  }, [complete]);

  const mechanismProps = useMemo<PuzzleComponentProps | null>(
    () =>
      subject
        ? {
            puzzleId: subject.puzzleId,
            definition: CANONICAL_PUZZLES[subject.puzzleId],
            sleuthMode: progress.sleuthMode,
            inputModality,
            era: progress.era,
            graphicsTier,
            inventory: progress.inventory,
            clues: progress.clues,
            isReplay: subject.replay,
            resetSignal,
            hintSignal,
            resolveText,
            onSolved: solve,
            onFailed: fail,
            onExit: close,
            playCue,
            rumble,
          }
        : null,
    [subject, progress.sleuthMode, progress.era, progress.inventory, progress.clues, inputModality, graphicsTier,
      resetSignal, hintSignal, resolveText, solve, fail, close, playCue, rumble],
  );

  // Tier B: publish the session to the stage inside the canvas (cleared when it ends).
  const worldSessionId = worldMode ? subject?.sessionId : undefined;
  useLayoutEffect(() => {
    if (worldSessionId === undefined || !subject || !mechanismProps) return;
    worldStageStore.setState({
      session: { puzzleId: subject.puzzleId, sessionId: worldSessionId, props: mechanismProps, interactive },
    });
  }, [worldSessionId, subject, mechanismProps, interactive]);
  useEffect(() => {
    if (worldSessionId === undefined) return undefined;
    return () => {
      if (worldStageStore.getState().session?.sessionId === worldSessionId) {
        worldStageStore.setState({ session: null, focusedControlId: null });
      }
    };
  }, [worldSessionId]);

  // Panel motion: measured once on mount (no transform applied yet), reused for the scale-out.
  useLayoutEffect(() => {
    const element = panelRef.current;
    if (!driven || !element || (phase !== "settling" && phase !== "closing")) return;
    const { deviceRect, reduceMotion } = presentationStore.getState();
    if (phase === "settling" || !motion.current) {
      const box = element.getBoundingClientRect();
      motion.current = panelMotion(
        { left: box.left, top: box.top, width: box.width, height: box.height },
        deviceRect,
        elementZoomScale(element),
      );
      element.style.transformOrigin = motion.current.origin;
      element.dataset.startScale = motion.current.startScale.toFixed(3);
    }
    animatePanel(element, phase, motion.current, reduceMotion);
  }, [driven, phase, sessionId]);

  // Focus: first control of the mechanism once the panel is interactive; the canvas after.
  const mounted = active !== null;
  useEffect(() => {
    if (!driven || !interactive || !panelRef.current) return;
    const panel = panelRef.current;
    const stage = panel.querySelector<HTMLElement>(".nd-puzzle__stage");
    const target = (stage ? focusableElements(stage)[0] : undefined) ?? focusableElements(panel)[0];
    if (target && !panel.contains(document.activeElement)) target.focus({ preventScroll: true });
  }, [driven, interactive, sessionId]);
  useEffect(() => {
    if (!driven || !mounted) return undefined;
    return () => focusCanvas();
  }, [driven, mounted]);

  if (!active) return null;

  const definition = CANONICAL_PUZZLES[active.puzzleId];
  const spec = presentationSpec(active.puzzleId);
  const Mechanism = getPuzzleComponent(active.puzzleId);
  const amateur = progress.sleuthMode === "amateur";
  const hazardous = isHazardousPuzzle(active.puzzleId);
  const chain = STORY_INDEX.hintChainsByPuzzle.get(active.puzzleId);
  const revealed = chain ? (progress.revealedHintTiers[chain.chainId] ?? 0) : 0;

  const askHint = () => {
    setHintSignal((value) => value + 1);
    if (chain && amateur) requestHint(chain.chainId);
  };

  const hintCards = (
    <>
      {chain && amateur && revealed > 0 && (
        <aside className="nd-card" aria-label="Hints" style={{ maxWidth: "40rem" }}>
          {chain.amateur.progressiveHints.slice(0, revealed).map((hint, tier) => (
            <p key={tier}>{resolveText(hint)}</p>
          ))}
        </aside>
      )}
      {chain && !amateur && hintSignal > 0 && (
        <aside className="nd-card" aria-label="Reference notes" style={{ maxWidth: "40rem" }}>
          <p className="nd-muted">Reference notes worth re-reading:</p>
          {chain.master.requiredDeductionClueIds.map((clueId) => (
            <p key={clueId}>
              {progress.clues.includes(clueId)
                ? resolveText(CANONICAL_CLUES[clueId].title)
                : "A clue you have not found yet."}
            </p>
          ))}
        </aside>
      )}
    </>
  );
  const devButtons = import.meta.env.DEV && (
    <div className="nd-segmented">
      <button type="button" className="nd-btn nd-dev nd-hud-interactive" onClick={solve}>
        Dev Bypass: Solve
      </button>
      {hazardous && (
        <button type="button" className="nd-btn nd-dev nd-hud-interactive" onClick={fail}>
          Dev: Trigger hazard
        </button>
      )}
    </div>
  );
  const hintLabel = amateur ? `Hint${chain ? ` (${Math.min(3, revealed)}/3)` : ""}` : "Reference notes";

  if (worldMode && worldEntry && mechanismProps) {
    return (
      <WorldPuzzleStrip
        sessionId={active.sessionId}
        manifest={worldEntry.manifest}
        interactive={interactive}
        {...(driven ? { phase } : {})}
        title={resolveText(definition.displayTitle)}
        rule={resolveText(amateur ? definition.difficultyRules.amateurSummary : definition.difficultyRules.masterSummary)}
        {...(spec.plateText ? { plateText: resolveText(spec.plateText) } : {})}
        hintLabel={hintLabel}
        inputModality={inputModality}
        onHint={askHint}
        onReset={() => setResetSignal((value) => value + 1)}
        onClose={close}
        hints={hintCards}
        dev={devButtons}
        resolveText={resolveText}
      />
    );
  }

  return (
    <div
      className="nd-scrim"
      data-puzzle-id={active.puzzleId}
      {...(driven ? { "data-presentation": phase } : {})}
    >
      <section
        ref={panelRef}
        className="nd-hud-frame nd-panel nd-puzzle"
        role="dialog"
        aria-modal="true"
        aria-label={resolveText(definition.displayTitle)}
        data-device-frame={spec.frame}
        data-panel={spec.panel}
        {...(driven ? { "data-presentation-phase": phase } : {})}
        inert={!interactive}
      >
        <header className="nd-panel__header">
          <div>
            <h2 className="nd-hud-heading nd-panel__title">{resolveText(definition.displayTitle)}</h2>
            <p className="nd-muted" style={{ margin: 0 }}>
              {resolveText(
                amateur ? definition.difficultyRules.amateurSummary : definition.difficultyRules.masterSummary,
              )}
            </p>
          </div>
          {spec.plateText && (
            <div className="nd-puzzle__plate-slot">
              <p className="nd-puzzle__plate" data-testid="maker-plate">
                {resolveText(spec.plateText)}
              </p>
            </div>
          )}
          <button type="button" className="nd-btn nd-hud-interactive" onClick={close}>
            <Glyph action="cancel" context="closeup" />
            Step back
          </button>
        </header>

        <div className="nd-puzzle__stage">
          {Mechanism ? (
            <Suspense fallback={<p className="nd-muted">Setting up the mechanism…</p>}>
              <Mechanism
                key={active.sessionId}
                puzzleId={active.puzzleId}
                definition={definition}
                sleuthMode={progress.sleuthMode}
                inputModality={inputModality}
                era={progress.era}
                graphicsTier={graphicsTier}
                inventory={progress.inventory}
                clues={progress.clues}
                isReplay={active.replay}
                resetSignal={resetSignal}
                hintSignal={hintSignal}
                resolveText={resolveText}
                onSolved={solve}
                onFailed={fail}
                onExit={close}
                playCue={playCue}
                rumble={rumble}
              />
            </Suspense>
          ) : (
            <article className="nd-card" style={{ maxWidth: "40rem" }}>
              <p>{resolveText(definition.narrativeHook)}</p>
              <p className="nd-muted">
                {String(definition.triInputSpec[INPUT_SUMMARY_KEY[inputModality]])}
              </p>
              <p className="nd-muted">
                This mechanism is installed in Step 3B. The close-up frame, hints, reset, Second
                Chance and story hooks around it are live.
              </p>
            </article>
          )}

          {chain && amateur && revealed > 0 && (
            <aside className="nd-card" aria-label="Hints" style={{ maxWidth: "40rem" }}>
              {chain.amateur.progressiveHints.slice(0, revealed).map((hint, tier) => (
                <p key={tier}>{resolveText(hint)}</p>
              ))}
            </aside>
          )}
          {chain && !amateur && hintSignal > 0 && (
            <aside className="nd-card" aria-label="Reference notes" style={{ maxWidth: "40rem" }}>
              <p className="nd-muted">Reference notes worth re-reading:</p>
              {chain.master.requiredDeductionClueIds.map((clueId) => (
                <p key={clueId}>
                  {progress.clues.includes(clueId)
                    ? resolveText(CANONICAL_CLUES[clueId].title)
                    : "A clue you have not found yet."}
                </p>
              ))}
            </aside>
          )}
        </div>

        <footer className="nd-puzzle__footer">
          <div className="nd-segmented">
            <button type="button" className="nd-btn nd-hud-interactive" data-hud-action="hint" onClick={askHint}>
              <Glyph action="hint" context="closeup" />
              {amateur ? `Hint${chain ? ` (${Math.min(3, revealed)}/3)` : ""}` : "Reference notes"}
            </button>
            <button
              type="button"
              className="nd-btn nd-hud-interactive"
              data-hud-action="reset"
              onClick={() => setResetSignal((value) => value + 1)}
            >
              <Glyph action="reset" context="closeup" />
              Reset
            </button>
          </div>
          {import.meta.env.DEV && (
            <div className="nd-segmented">
              <button type="button" className="nd-btn nd-dev nd-hud-interactive" onClick={solve}>
                Dev Bypass: Solve
              </button>
              {hazardous && (
                <button type="button" className="nd-btn nd-dev nd-hud-interactive" onClick={fail}>
                  Dev: Trigger hazard
                </button>
              )}
            </div>
          )}
        </footer>
      </section>
    </div>
  );
}
