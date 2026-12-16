import { useEffect, useId, useLayoutEffect, useRef, useState, type FocusEvent, type MouseEvent, type ReactNode } from "react";
import type { InputModality } from "../../contracts/puzzles.js";
import { useSettings } from "../../state/settings.js";
import { Glyph } from "../../ui/common.js";
import { useRotate } from "../catA_electrical/kit/input.js";
import { defaultStepControl, sourceForModality } from "./input.js";
import { worldViewEntry } from "./registry.js";
import { sendWorldInput, useWorldStage, worldStageStore } from "./store.js";
import type { WorldControlSpec, WorldViewManifest } from "./types.js";
import "./world.css";

/**
 * The slim host strip (docs/12 section 3.1 "Host"): one title line, the caption, the control
 * row and Hint, Reset, Step back. It is a quiet aid under the mechanism, which is the subject.
 *
 * The control row has one real button per control: the keyboard and DualSense focus order
 * (the engine's D-pad snap and Cross / Enter already work on HUD buttons) and the screen-reader
 * list of control states. While the player works the device with the mouse or a finger the row
 * is collapsed to the control last touched (the others stay focusable for assistive tech);
 * keys or a controller expand it to the full list, and only then do the 3D focus ring and the
 * per-control sub-frames follow focus. The strip keeps one height in both states and publishes
 * it (`stripPx`), so the camera frames the device in the space above it without moving.
 */

export interface WorldPuzzleStripProps {
  readonly sessionId: number;
  readonly manifest: WorldViewManifest;
  readonly interactive: boolean;
  /** Presentation phase, when the viewport drives it (data attribute for styling and QA). */
  readonly phase?: string;
  readonly title: string;
  readonly rule: string;
  readonly plateText?: string;
  readonly hintLabel: string;
  readonly inputModality: InputModality;
  readonly onHint: () => void;
  readonly onReset: () => void;
  readonly onClose: () => void;
  /** Hint cards and dev buttons, as the panel shows them (drawn above the strip). */
  readonly hints?: ReactNode;
  readonly dev?: ReactNode;
  readonly resolveText: (text: string) => string;
}

export function WorldPuzzleStrip(props: WorldPuzzleStripProps) {
  const { manifest, interactive, sessionId, inputModality, resolveText } = props;
  const status = useWorldStage((state) => state.status);
  const mode = useWorldStage((state) => state.session?.props.sleuthMode);
  const reference = worldViewEntry(manifest.puzzleId)?.reference;
  const [referenceSession, setReferenceSession] = useState<number | null>(null);
  const referenceOpen = interactive && referenceSession === sessionId;
  const referenceId = useId();
  const texts = useWorldStage((state) => state.controls);
  const caption = useWorldStage((state) => state.caption);
  const focusedControlId = useWorldStage((state) => state.focusedControlId);
  const activeControlId = useWorldStage((state) => state.activeControlId);
  const navigating = useWorldStage((state) => state.navigating);
  const subFrameIndex = useWorldStage((state) => state.subFrameIndex);
  const reduceMotion = useSettings((settings) => settings.reduceMotion);
  const rootRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  /** True while the strip itself moves focus (the open focus): no sub-frame for that. */
  const autoFocusing = useRef(false);
  const subFrames = manifest.subFrames ?? [];
  const gamepad = inputModality === "ps5_dualsense";

  // `PuzzleHost` publishes the session to the stage (from the start of the push-in, before
  // this strip mounts); the strip only reads and steers it.

  // A controller always walks the list.
  useEffect(() => {
    if (gamepad) worldStageStore.setState({ navigating: true });
  }, [gamepad, sessionId]);

  // Publish the strip's height for the camera framing (GameViewport reads `stripPx`).
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const publish = () => {
      const px = Math.round(root.getBoundingClientRect().height || root.offsetHeight);
      if (px > 0 && worldStageStore.getState().stripPx !== px) worldStageStore.setState({ stripPx: px });
    };
    publish();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(publish);
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  const source = sourceForModality(inputModality);
  const step = (direction: -1 | 1, controlId: string | null) => {
    const control =
      manifest.controls.find((entry) => entry.id === (controlId ?? worldStageStore.getState().focusedControlId)) ??
      defaultStepControl(manifest.controls);
    if (!control || control.drag.kind === "press") return;
    sendWorldInput({ kind: "step", controlId: control.id, delta: direction, source });
  };
  useRotate(railRef, step, interactive && status === "ready");

  // First control takes focus once the mechanism is live (docs/12 section 2.6 rule 4), without
  // moving the camera: the puzzle opens on the whole device.
  useEffect(() => {
    if (!interactive || status !== "ready") return;
    const rail = railRef.current;
    const first = rail?.querySelector<HTMLButtonElement>("button[data-ctl]");
    if (!first || rail?.contains(document.activeElement)) return;
    autoFocusing.current = true;
    try {
      first.focus({ preventScroll: true });
    } finally {
      autoFocusing.current = false;
    }
  }, [interactive, status, sessionId]);

  const activate = (control: WorldControlSpec, event: MouseEvent<HTMLButtonElement>) => {
    // `detail === 0`: Enter, Space or the engine's Cross click, not a pointer.
    sendWorldInput({ kind: "activate", controlId: control.id, source: event.detail === 0 ? source : "pointer" });
  };
  const focusControl = (control: WorldControlSpec, event: FocusEvent<HTMLButtonElement>) => {
    // Keys (a visible focus) or a controller: the player is walking the list. Not the open focus.
    let byKeys = false;
    try {
      byKeys = event.currentTarget.matches(":focus-visible");
    } catch {
      byKeys = false;
    }
    const walking = !autoFocusing.current && (gamepad || byKeys);
    const navigatingNow = walking || worldStageStore.getState().navigating;
    const frame = walking && control.subFrame ? subFrames.findIndex((entry) => entry.id === control.subFrame) : -2;
    worldStageStore.setState({
      focusedControlId: control.id,
      ...(navigatingNow ? { navigating: true } : {}),
      ...(frame > -2 ? { subFrameIndex: frame } : {}),
    });
  };
  const cycleFrame = () => {
    const next = subFrameIndex + 1 >= subFrames.length ? -1 : subFrameIndex + 1;
    worldStageStore.setState({ subFrameIndex: next });
  };

  // Collapsed: the control last touched on the device (else the focused one, else the first).
  const shownId = navigating ? null : (activeControlId ?? focusedControlId ?? manifest.controls[0]?.id ?? null);
  const expanded = navigating;

  return (
    <div
      ref={rootRef}
      className="nd-world-strip"
      data-puzzle-id={manifest.puzzleId}
      data-expanded={expanded ? "true" : "false"}
      data-reduce-motion={reduceMotion ? "true" : undefined}
      {...(props.phase ? { "data-presentation": props.phase } : {})}
    >
      <div className="nd-world-strip__above">
        {reference && mode && referenceOpen && (
          <aside id={referenceId} className="nd-card" aria-label={reference.label} tabIndex={0}>
            <reference.Content mode={mode} />
          </aside>
        )}
        {props.hints}
        {props.dev && <div className="nd-world-strip__dev">{props.dev}</div>}
      </div>
      <section
        className="nd-hud-frame nd-panel nd-world-strip__panel"
        role="region"
        aria-label={props.title}
        data-world-status={status}
        inert={!interactive}
        onKeyDownCapture={(event) => {
          // Any key inside the strip (Tab, arrows, Enter) means the list is in use.
          if (event.key !== "Escape" && !worldStageStore.getState().navigating) worldStageStore.setState({ navigating: true });
        }}
      >
        <header className="nd-world-strip__header">
          <h2 className="nd-hud-heading nd-panel__title nd-world-strip__title">{props.title}</h2>
          {reference && mode && (
            <button type="button" className="nd-btn nd-hud-interactive nd-world-strip__back"
              aria-expanded={referenceOpen} aria-controls={referenceOpen ? referenceId : undefined}
              onClick={() => setReferenceSession(referenceOpen ? null : sessionId)}>
              {reference.label}
            </button>
          )}
          <button type="button" className="nd-btn nd-hud-interactive nd-world-strip__back" onClick={props.onClose}>
            <Glyph action="cancel" context="closeup" />
            Step back
          </button>
          <div className="nd-world-strip__details">
            <p className="nd-muted nd-world-strip__rule">{props.rule}</p>
            {props.plateText && (
              <p className="nd-world-strip__plate" data-testid="maker-plate">
                {props.plateText}
              </p>
            )}
          </div>
        </header>

        <p className="nd-world-strip__caption" aria-live="polite">
          {status === "ready" ? caption : "Setting up the mechanism…"}
        </p>

        <div className="nd-world-strip__row">
          <div ref={railRef} className="nd-world-strip__controls" role="group" aria-label="Controls">
            {manifest.controls.map((control) => {
              const text = texts[control.id];
              const tucked = shownId !== null && control.id !== shownId;
              return (
                <button
                  key={control.id}
                  type="button"
                  className={`nd-btn nd-hud-interactive nd-world-strip__control${tucked ? " nd-world-strip__control--tucked" : ""}`}
                  data-ctl={control.id}
                  data-wheel={control.drag.kind === "press" ? "off" : undefined}
                  data-focused={focusedControlId === control.id ? "true" : undefined}
                  onClick={(event) => activate(control, event)}
                  onFocus={(event) => focusControl(control, event)}
                  onBlur={() => {
                    if (worldStageStore.getState().focusedControlId === control.id) {
                      worldStageStore.setState({ focusedControlId: null });
                    }
                  }}
                >
                  <span className="nd-world-strip__label">{resolveText(control.label)}</span>
                  {text && <span className="nd-world-strip__state">{resolveText(text)}</span>}
                </button>
              );
            })}
          </div>

          <div className="nd-segmented nd-world-strip__actions">
            <button type="button" className="nd-btn nd-hud-interactive" data-hud-action="hint" onClick={props.onHint}>
              <Glyph action="hint" context="closeup" />
              {props.hintLabel}
            </button>
            <button type="button" className="nd-btn nd-hud-interactive" data-hud-action="reset" onClick={props.onReset}>
              <Glyph action="reset" context="closeup" />
              Reset
            </button>
            {subFrames.length > 0 && (
              <button type="button" className="nd-btn nd-hud-interactive" data-world-frame onClick={cycleFrame}>
                {subFrameIndex < 0 ? "Closer view" : subFrameIndex + 1 < subFrames.length ? "Next view" : "Whole device"}
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
