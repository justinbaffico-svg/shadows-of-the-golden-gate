import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { PuzzleComponentProps } from "../../types.js";
import {
  Lamp,
  PAD,
  Plate,
  PuzzleBoard,
  Screws,
  useAutoFocus,
  usePadButtons,
  usePuzzleMachine,
  useRotate,
  useSignalPulse,
  useTicker,
} from "../kit/index.js";
import {
  HOLD_MS,
  LEAD_IN_MS,
  TIMING_WINDOW_MS,
  bellRhythmLogic,
  currentSignal,
  signalSpanMs,
  signalsFor,
  type Beat,
  type BeatKind,
  type SignalSpec,
} from "./logic.js";
import "./styles.css";

/**
 * Puzzle 03 — Authentic San Francisco Cable Car Bell Rhythm Challenge (Act II, turnaround).
 *
 * A brass gripman's bell hangs inside the *pendulum ring*: a brass hoop on which every beat of
 * a signal is a pip (one dot = ding, twin dots = clang-clang) and a bob sweeps in time. The ring
 * is the visual accessibility aid: the whole challenge can be played with the sound off.
 *
 *   Amateur — ±180 ms; during the sleuth's turn the ring keeps the target pips and their timing
 *             bands, and each signal card shows its stroke notation.
 *   Master  — ±95 ms; the pips vanish after the demonstration (ring it from memory, only your
 *             own strokes are plotted) and the harbor signal is syncopated.
 *
 * Cord input: pointer press / release, Space, DualSense ✕ or R2 — hold time decides the stroke.
 */

const RING_CX = 100;
const RING_CY = 100;
const RING_R = 84;
const RING_START_DEG = -135;
const RING_SWEEP_DEG = 270;
/** Lead-in / tail-out shown on the ring either side of the signal. */
const RING_PAD_MS = 300;

function ringPoint(radius: number, degrees: number): [number, number] {
  const radians = ((degrees - 90) * Math.PI) / 180;
  return [RING_CX + radius * Math.cos(radians), RING_CY + radius * Math.sin(radians)];
}

function ringAngle(signal: SignalSpec, offsetMs: number): number {
  const total = signalSpanMs(signal) + RING_PAD_MS * 2;
  const fraction = Math.min(1, Math.max(0, (offsetMs + RING_PAD_MS) / total));
  return RING_START_DEG + RING_SWEEP_DEG * fraction;
}

function ringArc(radius: number, fromDeg: number, toDeg: number): string {
  const [x1, y1] = ringPoint(radius, fromDeg);
  const [x2, y2] = ringPoint(radius, toDeg);
  const large = toDeg - fromDeg > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius} ${radius} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

/** One dot for a ding, twin dots for the double clang: shape, not just colour, tells them apart. */
function Pip({
  kind,
  radius,
  degrees,
  size,
  className,
}: {
  readonly kind: BeatKind;
  readonly radius: number;
  readonly degrees: number;
  readonly size: number;
  readonly className: string;
}) {
  if (kind === "ding") {
    const [x, y] = ringPoint(radius, degrees);
    return <circle cx={x} cy={y} r={size} className={className} />;
  }
  const spread = (size * 1.15 * 180) / (Math.PI * radius);
  const [x1, y1] = ringPoint(radius, degrees - spread);
  const [x2, y2] = ringPoint(radius, degrees + spread);
  return (
    <g className={className}>
      <circle cx={x1} cy={y1} r={size * 0.86} />
      <circle cx={x2} cy={y2} r={size * 0.86} />
    </g>
  );
}

function Notation({ beats }: { readonly beats: readonly Beat[] }) {
  return (
    <span className="p03-notation" aria-hidden="true">
      {beats.map((beat, index) => (
        <i key={index} className={beat.kind === "ding" ? "p03-note" : "p03-note p03-note--double"} />
      ))}
    </span>
  );
}

export default function CableCarBellRhythm(props: PuzzleComponentProps) {
  const { definition, inputModality, sleuthMode, hintSignal, resolveText } = props;
  const rootRef = useRef<HTMLDivElement>(null);
  const { state, dispatch, caption } = usePuzzleMachine(bellRhythmLogic, props, {
    intro: "Four passing signals. Watch the pendulum ring, then ring each one back.",
    solvedDelayMs: 2200,
  });
  const amateur = sleuthMode === "amateur";
  const hinting = useSignalPulse(hintSignal) && amateur;
  const mechanic = resolveText("{{suspects.suspect_cable.firstName}}");

  const [now, setNow] = useState(() => (typeof performance === "undefined" ? 0 : performance.now()));
  useTicker(state.status === "open", () => {
    const t = performance.now();
    dispatch({ type: "tick", t });
    setNow(t);
  });

  useAutoFocus(rootRef);

  const pull = () => dispatch({ type: "press", t: performance.now() });
  const letGo = () => dispatch({ type: "release", t: performance.now() });
  const replay = () => dispatch({ type: "replay", t: performance.now() });

  /** Only the cord owns raw hold timing. Other buttons keep the host's normal
   * Space / ✕ activation, so asking for a replay cannot also start a bell stroke. */
  const cordOwnsKeys = () => {
    const active = document.activeElement;
    if (!active || active === document.body) return true;
    return (rootRef.current?.contains(active) ?? false) && active.closest("[data-ctl]")?.getAttribute("data-ctl") === "cord";
  };

  const handlers = useRef({ pull, letGo, cordOwnsKeys });
  handlers.current = { pull, letGo, cordOwnsKeys };

  useEffect(() => {
    let spaceDown = false;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.ctrlKey || event.metaKey || event.altKey) return;
      if (!handlers.current.cordOwnsKeys()) return;
      event.preventDefault();
      if (event.repeat || spaceDown) return;
      spaceDown = true;
      handlers.current.pull();
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code !== "Space" || !spaceDown) return;
      event.preventDefault();
      spaceDown = false;
      handlers.current.letGo();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  // The engine only reports ✕ as a press; the bell needs to know how long it is held.
  const padHeld = useRef(new Set<number>());
  usePadButtons([PAD.cross, PAD.r2], (button, down) => {
    if (down) {
      if (button === PAD.cross && !cordOwnsKeys()) return;
      padHeld.current.add(button);
      pull();
    } else if (padHeld.current.delete(button)) {
      letGo();
    }
  });

  // L1 / R1 / [ ]: ask for the demonstration again.
  useRotate(rootRef, () => replay());

  const [pointerHeld, setPointerHeld] = useState(false);
  const onCordDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic pointers cannot be captured.
    }
    setPointerHeld(true);
    pull();
  };
  const onCordUp = () => {
    if (!pointerHeld) return;
    setPointerHeld(false);
    letGo();
  };

  const signals = signalsFor(state.mode);
  const signal = currentSignal(state);
  const windowMs = TIMING_WINDOW_MS[state.mode];
  const solved = state.status === "solved";
  const phase = state.phase;
  const pulled = state.pressAt !== null || pointerHeld;
  const clangReady = state.pressAt !== null && now - state.pressAt >= HOLD_MS;
  const canReplay = phase === "echo" && state.firstStrikeAt === null && state.pressAt === null && !solved;

  // Where the bob is on the ring, in ms from the signal's first beat (null = parked).
  let bobMs: number | null = null;
  if (phase === "demo" && state.phaseStart !== null) bobMs = now - (state.phaseStart + LEAD_IN_MS);
  else if (phase === "echo" && state.firstStrikeAt !== null) bobMs = now - state.firstStrikeAt;
  const bobDeg = ringAngle(signal, bobMs ?? -RING_PAD_MS * 0.5);
  const [bobX, bobY] = ringPoint(RING_R, bobDeg);

  const showTargets = phase !== "echo" || amateur;
  const statusText = solved
    ? "Four for four"
    : phase === "demo"
      ? `${mechanic} rings: watch`
      : phase === "echo"
        ? "Your turn: ring it back"
        : "Rung true";

  return (
    <PuzzleBoard
      ref={rootRef}
      label="Cable car bell and pendulum ring"
      definition={definition}
      modality={inputModality}
      caption={caption}
      status={state.status}
      skin="mahogany"
      className="p03"
      controlsNote={
        inputModality === "ps5_dualsense"
          ? "L1 or R1 asks to hear the signal again."
          : inputModality === "mouse_keyboard"
            ? "[ or ] asks to hear the signal again."
            : undefined
      }
    >
      <Screws />

      {/* ------------------------------------------------ Signal cards */}
      <ol className="p03-cards" aria-label="Passing signals">
        {signals.map((spec, index) => {
          const done = solved || index < state.signalIndex || (index === state.signalIndex && phase === "pass");
          const current = !solved && index === state.signalIndex;
          return (
            <li
              key={spec.name}
              className={`p03-card${done ? " is-done" : ""}${current ? " is-current" : ""}`}
              aria-current={current ? "step" : undefined}
            >
              <Lamp on={done || current} tone={done ? "green" : "amber"} blink={current && !done} label={spec.name} />
              <span className="p03-card__text">
                <strong>
                  {index + 1}. {spec.name}
                </strong>
                <em>{spec.meaning}</em>
              </span>
              {amateur && <Notation beats={spec.beats} />}
            </li>
          );
        })}
        <li className="p03-key" aria-hidden="true">
          <span>
            <i className="p03-note" /> tap: ding
          </span>
          <span>
            <i className="p03-note p03-note--double" /> hold, release: clang-clang
          </span>
        </li>
      </ol>

      {/* ------------------------------------------- Bell + pendulum ring */}
      <div className="p03-stage">
        <Plate className={`p03-status p03-status--${solved ? "pass" : phase}`}>{statusText}</Plate>
        <svg viewBox="0 0 200 200" className="p03-ring" role="img" aria-label={`Pendulum ring: ${statusText}`}>
          <defs>
            <linearGradient id="p03-brass" x1="0" y1="0" x2="1" y2="0.3">
              <stop offset="0" stopColor="#8a6620" />
              <stop offset="0.28" stopColor="#f6e2a4" />
              <stop offset="0.55" stopColor="#c9a14a" />
              <stop offset="1" stopColor="#6d4f18" />
            </linearGradient>
          </defs>
          <path d={ringArc(RING_R, RING_START_DEG, RING_START_DEG + RING_SWEEP_DEG)} className="p03-ring__hoop-shadow" />
          <path d={ringArc(RING_R, RING_START_DEG, RING_START_DEG + RING_SWEEP_DEG)} className="p03-ring__hoop" />
          <path d={ringArc(RING_R, RING_START_DEG, RING_START_DEG + RING_SWEEP_DEG)} className="p03-ring__hoop-glint" />

          {/* Amateur: the timing band around every beat while the sleuth is ringing. */}
          {amateur &&
            phase === "echo" &&
            signal.beats.map((beat, index) => (
              <path
                key={`band-${index}`}
                d={ringArc(RING_R, ringAngle(signal, beat.at - windowMs), ringAngle(signal, beat.at + windowMs))}
                className={`p03-ring__band${index < state.strikes.length ? " is-hit" : ""}`}
              />
            ))}

          {showTargets &&
            signal.beats.map((beat, index) => {
              const lit =
                solved ||
                phase === "pass" ||
                (phase === "demo" ? index < state.demoSounded : index < state.strikes.length);
              return (
                <Pip
                  key={`pip-${index}`}
                  kind={beat.kind}
                  radius={RING_R}
                  degrees={ringAngle(signal, beat.at)}
                  size={6.6}
                  className={`p03-pip${lit ? " is-lit" : ""}${phase === "echo" || phase === "pass" || solved ? " is-echo" : ""}`}
                />
              );
            })}

          {/* The sleuth's own strokes, plotted just inside the hoop. */}
          {(phase === "echo" || phase === "pass" || solved) &&
            state.strikes.map((strike, index) => (
              <Pip
                key={`strike-${index}`}
                kind={strike.kind}
                radius={RING_R - 15}
                degrees={ringAngle(signal, strike.at)}
                size={3.6}
                className="p03-strike"
              />
            ))}

          {/* The pendulum bob. */}
          {!solved && phase !== "pass" && (
            <g className={`p03-bob${bobMs === null ? " is-parked" : ""}`}>
              <line x1={RING_CX} y1={RING_CY - 44} x2={bobX} y2={bobY} className="p03-bob__rod" />
              <circle cx={bobX} cy={bobY} r="5.2" className="p03-bob__weight" />
            </g>
          )}

          {/* Sound made visible: ripples leave the bell on every stroke. */}
          {state.strikeCount > 0 && (
            <g key={state.strikeCount} className="p03-ripples">
              <circle cx={RING_CX} cy={RING_CY + 8} r="30" className="p03-ripple" />
              {state.lastStrikeKind === "clang" && (
                <circle cx={RING_CX} cy={RING_CY + 8} r="30" className="p03-ripple p03-ripple--second" />
              )}
            </g>
          )}

          <g key={`bell-${state.strikeCount}`} className={`p03-bell${state.strikeCount > 0 ? " is-struck" : ""}`}>
            <rect x="96" y="50" width="8" height="12" rx="2" className="p03-bell__yoke" />
            <path
              d="M100 60 C 82 60 76 78 74 100 C 73 114 66 124 58 130 L 142 130 C 134 124 127 114 126 100 C 124 78 118 60 100 60 Z"
              className="p03-bell__body"
            />
            <path d="M84 72 C 80 86 79 100 76 112" className="p03-bell__glint" />
            <rect x="56" y="128" width="88" height="7" rx="3.5" className="p03-bell__lip" />
            <circle cx="100" cy="140" r="6" className="p03-bell__clapper" />
          </g>
        </svg>
        <button
          type="button"
          className={`tk-ctl p03-again${hinting && canReplay ? " tk-nudge" : ""}`}
          data-ctl="again"
          data-wheel="off"
          disabled={!canReplay}
          aria-label={`Ask ${mechanic} to ring the signal again`}
          onClick={replay}
        >
          <Plate>Ring it again</Plate>
        </button>
      </div>

      {/* ------------------------------------------------------ The cord */}
      <button
        type="button"
        className={`tk-ctl p03-cord${pulled ? " is-pulled" : ""}${clangReady ? " is-clang" : ""}${
          phase === "echo" && !solved ? " is-live" : ""
        }${hinting && phase === "echo" ? " tk-nudge" : ""}`}
        data-ctl="cord"
        data-wheel="off"
        data-autofocus=""
        aria-label="Bell cord: tap for a ding, hold and release for a double clang"
        onPointerDown={onCordDown}
        onPointerUp={onCordUp}
        onPointerCancel={onCordUp}
        onContextMenu={(event) => event.preventDefault()}
        /* The stroke is timed from press and release above; a bare click() carries no hold time. */
        onClick={(event) => event.preventDefault()}
      >
        <span className="p03-cord__rope" aria-hidden="true" />
        <span className="p03-cord__handle" aria-hidden="true">
          <i />
        </span>
        <span className="p03-cord__hint" aria-hidden="true">
          {clangReady ? "release: clang-clang" : pulled ? "hold…" : "pull"}
        </span>
      </button>
    </PuzzleBoard>
  );
}
