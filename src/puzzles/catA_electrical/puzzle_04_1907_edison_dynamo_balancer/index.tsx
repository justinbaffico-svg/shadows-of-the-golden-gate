import { useEffect, useRef, useState } from "react";
import type { PuzzleComponentProps } from "../../types.js";
import {
  Gauge,
  Knob,
  Lamp,
  Plate,
  PuzzleBoard,
  Screws,
  Tag,
  useAutoFocus,
  usePuzzleMachine,
  useRotate,
  useSignalPulse,
  useTicker,
} from "../kit/index.js";
import {
  DYNAMO_IDS,
  DYNAMO_NAME,
  TARGET_VOLTS,
  TRIM_PARTS,
  TRIM_RANGE,
  bandVolts,
  dynamoBalancerLogic,
  hasBrushes,
  inBand,
  isArmed,
  sparkLevel,
  speedFraction,
  spikeActive,
  suggestedControls,
  voltsOf,
  type DynamoId,
  type DynamoState,
  type TrimPart,
} from "./logic.js";
import "./styles.css";

/**
 * Puzzle 04 — 1907 Cliff House Edison Bipolar Dynamo Balancer (Act III throwback, dynamo room).
 *
 * A marble paralleling board between two spinning Edison bipolar machines. Each has a steam
 * governor handwheel, a field rheostat walking over brass studs, and a carbon-brush rocker; the
 * Weston voltmeters above them must both settle in the green band at 115 V before the copper
 * paralleling switch will hold.
 *
 *   Amateur — wide green bands, gentle storm drift.
 *   Master  — narrow bands and periodic load spikes from the arcade lamps upstairs.
 */

const METER_MIN = 70;
const METER_MAX = 150;
const FULL_SPEED_DEG_PER_MS = 0.62;

const TRIM_LABEL: Readonly<Record<TrimPart, string>> = {
  governor: "Governor",
  field: "Field",
  brush: "Brushes",
};

const TRIM_LONG_LABEL: Readonly<Record<TrimPart, string>> = {
  governor: "steam governor valve",
  field: "field rheostat",
  brush: "carbon-brush rocker",
};

function trimAngle(part: TrimPart, value: number): number {
  if (part === "governor") return value * 30;
  if (part === "field") return -135 + (value / TRIM_RANGE.field.max) * 270;
  return value * 9;
}

function trimValueText(part: TrimPart, value: number): string {
  if (part === "governor") return `notch ${value} of ${TRIM_RANGE.governor.max}`;
  if (part === "field") return `stud ${value} of ${TRIM_RANGE.field.max}`;
  return value === 0 ? "centre notch" : `${Math.abs(value)} ${Math.abs(value) === 1 ? "notch" : "notches"} ${value > 0 ? "forward" : "back"}`;
}

const FIELD_STUDS = Array.from({ length: 21 }, (_, index) => {
  const radians = ((-135 + index * 13.5 - 90) * Math.PI) / 180;
  return { x: 30 + 24.5 * Math.cos(radians), y: 30 + 24.5 * Math.sin(radians) };
});

const BRUSH_TICKS = Array.from({ length: 11 }, (_, index) => {
  const radians = (((index - 5) * 9 - 90) * Math.PI) / 180;
  const inner = index === 5 ? 21 : 23.5;
  return {
    x1: 30 + inner * Math.cos(radians),
    y1: 30 + inner * Math.sin(radians),
    x2: 30 + 27 * Math.cos(radians),
    y2: 30 + 27 * Math.sin(radians),
  };
});

function TrimArt({ part }: { readonly part: TrimPart }) {
  if (part === "governor") {
    return (
      <svg viewBox="0 0 60 60" className="p04-knob-art" aria-hidden="true">
        <circle cx="30" cy="30" r="24" className="p04-wheel__rim" />
        <circle cx="30" cy="30" r="24" className="p04-wheel__rim-glint" />
        {[0, 72, 144, 216, 288].map((spoke) => (
          <rect key={spoke} x="28.2" y="8" width="3.6" height="22" rx="1.6" className="p04-wheel__spoke" transform={`rotate(${spoke} 30 30)`} />
        ))}
        <circle cx="30" cy="30" r="7.5" className="p04-wheel__hub" />
        <circle cx="30" cy="30" r="2.6" className="p04-wheel__nut" />
        <circle cx="30" cy="6" r="2.6" className="p04-wheel__index" />
      </svg>
    );
  }
  if (part === "field") {
    return (
      <svg viewBox="0 0 60 60" className="p04-knob-art" aria-hidden="true">
        <path d="M27.4 30 L28.8 7 L31.2 7 L32.6 30 Z" className="p04-arm__blade" />
        <rect x="27.6" y="3.4" width="4.8" height="6.4" rx="1.4" className="p04-arm__shoe" />
        <circle cx="30" cy="30" r="10.5" className="p04-arm__knob" />
        <circle cx="30" cy="30" r="6.5" className="p04-arm__knob-top" />
        <path d="M24.5 25 A8 8 0 0 1 33 22.6" className="p04-arm__glint" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 60 60" className="p04-knob-art" aria-hidden="true">
      <rect x="27.8" y="9" width="4.4" height="24" rx="2" className="p04-rocker__lever" />
      <ellipse cx="30" cy="8.5" rx="5.2" ry="6.4" className="p04-rocker__grip" />
      <path d="M27 5.5 A4 5 0 0 1 31.4 3.4" className="p04-arm__glint" />
      <rect x="15" y="27.5" width="30" height="5" rx="2.5" className="p04-rocker__yoke" />
      <rect x="11.5" y="25" width="6" height="10" rx="1.4" className="p04-rocker__carbon" />
      <rect x="42.5" y="25" width="6" height="10" rx="1.4" className="p04-rocker__carbon" />
      <circle cx="30" cy="30" r="5" className="p04-wheel__hub" />
    </svg>
  );
}

function TrimOverlay({ part, value }: { readonly part: TrimPart; readonly value: number }) {
  if (part === "field") {
    const lit = Math.round(value / 2);
    return (
      <svg viewBox="0 0 60 60" className="p04-knob-overlay" aria-hidden="true">
        {FIELD_STUDS.map((stud, index) => (
          <circle key={index} cx={stud.x} cy={stud.y} r="1.9" className={`p04-stud${index === lit ? " is-live" : ""}`} />
        ))}
      </svg>
    );
  }
  if (part === "brush") {
    return (
      <svg viewBox="0 0 60 60" className="p04-knob-overlay" aria-hidden="true">
        {BRUSH_TICKS.map((tick, index) => (
          <line key={index} {...tick} className="p04-tick" />
        ))}
      </svg>
    );
  }
  return null;
}

const COMMUTATOR_BARS = Array.from({ length: 12 }, (_, index) => index * 30);
const WINDING_TURNS = Array.from({ length: 9 }, (_, index) => 20 + index * 5.2);

/** An Edison bipolar machine seen from the commutator end: tall field limbs over the armature. */
function DynamoArt({
  spinDeg,
  brushNotch,
  brushes,
  sparks,
  running,
}: {
  readonly spinDeg: number;
  readonly brushNotch: number;
  readonly brushes: boolean;
  readonly sparks: number;
  readonly running: boolean;
}) {
  return (
    <svg viewBox="0 0 100 112" className="p04-dynamo__art" aria-hidden="true">
      <rect x="6" y="100" width="88" height="9" rx="2" className="p04-dyn__bed" />
      {/* Yoke and the two long field limbs. */}
      <rect x="15" y="5" width="70" height="12" rx="4" className="p04-dyn__iron" />
      {[21, 59].map((x) => (
        <g key={x}>
          <rect x={x} y="15" width="20" height="50" rx="3" className="p04-dyn__coil" />
          {WINDING_TURNS.map((y) => (
            <line key={y} x1={x + 1} y1={y} x2={x + 19} y2={y} className="p04-dyn__turn" />
          ))}
          <rect x={x - 1} y="15" width="22" height="4" rx="1.5" className="p04-dyn__band" />
          <rect x={x - 1} y="61" width="22" height="4" rx="1.5" className="p04-dyn__band" />
          <rect x={x + 3} y="20" width="2.4" height="40" rx="1.2" className="p04-dyn__coil-glint" />
        </g>
      ))}
      {/* Pole pieces embracing the armature. */}
      <path d="M13 64 H87 V96 Q87 102 81 102 H19 Q13 102 13 96 Z" className="p04-dyn__iron" />
      <circle cx="50" cy="82" r="21.5" className="p04-dyn__bore" />
      <g style={{ transform: `rotate(${spinDeg.toFixed(1)}deg)`, transformOrigin: "50px 82px" }}>
        <circle cx="50" cy="82" r="19" className="p04-dyn__armature" />
        {COMMUTATOR_BARS.map((bar) => (
          <line key={bar} x1="50" y1="64" x2="50" y2="72" className="p04-dyn__slot" transform={`rotate(${bar} 50 82)`} />
        ))}
        <circle cx="50" cy="82" r="9.5" className="p04-dyn__commutator" />
        {COMMUTATOR_BARS.map((bar) => (
          <line key={bar} x1="50" y1="72.5" x2="50" y2="78" className="p04-dyn__mica" transform={`rotate(${bar + 15} 50 82)`} />
        ))}
        <circle cx="50" cy="82" r="3.2" className="p04-dyn__shaft" />
        <rect x="49" y="79.2" width="2" height="2.4" className="p04-dyn__key" />
      </g>
      {brushes && (
        <g className="p04-dyn__rocker" style={{ transform: `rotate(${brushNotch * 7}deg)`, transformOrigin: "50px 82px" }}>
          <path d="M36 82 A14 14 0 0 1 64 82" className="p04-dyn__rocker-arm" />
          <rect x="34" y="78.5" width="6.6" height="7" rx="1" className="p04-dyn__carbon" />
          <rect x="59.4" y="78.5" width="6.6" height="7" rx="1" className="p04-dyn__carbon" />
          <rect x="48.6" y="62" width="2.8" height="8" rx="1.2" className="p04-dyn__rocker-arm" />
          {sparks > 0 && running && (
            <g className={`p04-dyn__sparks${sparks >= 2 ? " is-heavy" : ""}`}>
              <path d="M40.6 82 l3 -2.4 l-1 2.4 l3.4 0.6 l-3.2 1 l1.2 2.6 l-2.6 -1.8 Z" />
              <path d="M59.4 82 l-3 2.4 l1 -2.4 l-3.4 -0.6 l3.2 -1 l-1.2 -2.6 l2.6 1.8 Z" />
            </g>
          )}
        </g>
      )}
    </svg>
  );
}

export default function EdisonDynamoBalancer(props: PuzzleComponentProps) {
  const { definition, inputModality, sleuthMode, hintSignal } = props;
  const rootRef = useRef<HTMLDivElement>(null);
  const { state, dispatch, caption } = usePuzzleMachine(dynamoBalancerLogic, props, {
    intro:
      "{{throwbackProtagonist.firstName}}'s board: hold both Weston needles on 115 volts, then throw the paralleling switch.",
    solvedDelayMs: 1900,
  });
  const amateur = sleuthMode === "amateur";
  const hinting = useSignalPulse(hintSignal) && amateur;
  const nudged = hinting ? suggestedControls(state) : [];
  const band = bandVolts(state.mode);
  const armed = isArmed(state);
  const spike = spikeActive(state);
  const solved = state.status === "solved";

  // Armature angles are pure decoration: integrated here, never part of the logic.
  const spin = useRef<Record<DynamoId, number>>({ a: 0, b: 140 });
  const [, repaint] = useState(0);
  useTicker(true, (dtMs) => {
    for (const dynamo of DYNAMO_IDS) {
      spin.current[dynamo] = (spin.current[dynamo] + speedFraction(state, dynamo) * FULL_SPEED_DEG_PER_MS * dtMs) % 360;
    }
    if (state.status === "open") dispatch({ type: "tick", dtMs });
    else repaint((value) => (value + 1) % 1024);
  });

  useAutoFocus(rootRef);
  useRotate(rootRef, (direction, ctl) => {
    if (!ctl) return;
    const [dynamo, part] = ctl.split(":");
    if ((dynamo === "a" || dynamo === "b") && (TRIM_PARTS as readonly string[]).includes(part ?? "")) {
      dispatch({ type: "trim", dynamo, part: part as TrimPart, direction });
    }
  });

  // The brush-holder button disappears once the brushes are in; hand focus to the rocker.
  const seated = state.brushesSeated;
  useEffect(() => {
    if (!seated) return;
    const root = rootRef.current;
    if (!root || (document.activeElement && document.activeElement !== document.body && root.contains(document.activeElement))) return;
    root.querySelector<HTMLElement>('[data-ctl="b:brush"]')?.focus({ preventScroll: true });
  }, [seated]);

  const side = (dynamo: DynamoId) => {
    const volts = voltsOf(state, dynamo);
    const sparks = sparkLevel(state, dynamo);
    const trims = state.trims[dynamo];
    const live = hasBrushes(state, dynamo);
    return (
      <div className={`p04-side p04-side--${dynamo}`}>
        <div className="p04-side__top">
          <div className="p04-meter">
            <Gauge
              value={volts}
              min={METER_MIN}
              max={METER_MAX}
              sweep={110}
              legend="VOLTS D.C."
              majors={[70, 90, 110, 130, 150]}
              minorCount={16}
              zones={[{ from: TARGET_VOLTS - band, to: TARGET_VOLTS + band, tone: "good" }]}
              jitter={sparks >= 2 || (spike && live)}
              ariaValueText={`${Math.round(volts)} volts`}
            />
            <div className="p04-meter__row">
              <Lamp on={inBand(state, dynamo)} tone="green" label={`${DYNAMO_NAME[dynamo]} on 115 volts`} />
              <Plate>{DYNAMO_NAME[dynamo]}</Plate>
            </div>
          </div>
          <div className="p04-dynamo">
            <DynamoArt
              spinDeg={spin.current[dynamo]}
              brushNotch={trims.brush}
              brushes={live}
              sparks={sparks}
              running
            />
            {dynamo === "b" && !seated && (
              <button
                type="button"
                className={`tk-ctl p04-seat${nudged.includes("seat") ? " tk-nudge" : ""}`}
                data-ctl="seat"
                data-autofocus=""
                aria-label="Empty brush holder on Dynamo B: seat the carbon brush set"
                onClick={() => dispatch({ type: "seat_brushes" })}
              >
                <svg viewBox="0 0 40 40" aria-hidden="true">
                  <circle cx="20" cy="20" r="17" className="p04-seat__ring" />
                  <rect x="7" y="15.5" width="10" height="9" rx="1.5" className="p04-seat__carbon" />
                  <rect x="23" y="15.5" width="10" height="9" rx="1.5" className="p04-seat__carbon" />
                  <path d="M17 20 H23" className="p04-seat__pigtail" />
                </svg>
              </button>
            )}
          </div>
        </div>
        <div className="p04-trims">
          {TRIM_PARTS.map((part) => {
            const ctl = `${dynamo}:${part}`;
            const value = trims[part];
            return (
              <div key={part} className="p04-trim">
                <Knob
                  ctl={ctl}
                  label={`${DYNAMO_NAME[dynamo]} ${TRIM_LONG_LABEL[part]}`}
                  valueText={trimValueText(part, value)}
                  angle={trimAngle(part, value)}
                  stepDeg={part === "field" ? 7 : part === "governor" ? 30 : 9}
                  onStep={(direction) => dispatch({ type: "trim", dynamo, part, direction })}
                  disabled={solved}
                  autoFocus={dynamo === "a" && part === "governor" && seated}
                  className={`p04-knob p04-knob--${part}${nudged.includes(ctl) ? " tk-nudge" : ""}`}
                  overlay={<TrimOverlay part={part} value={value} />}
                >
                  <TrimArt part={part} />
                </Knob>
                <span className="p04-trim__label">{TRIM_LABEL[part]}</span>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const switchPose = solved ? "closed" : state.kickMs > 0 ? "kick" : "open";

  return (
    <PuzzleBoard
      ref={rootRef}
      label="Edison bipolar dynamo paralleling board"
      definition={definition}
      modality={inputModality}
      caption={caption}
      status={state.status}
      skin="marble"
      className="p04"
      controlsNote={
        inputModality === "ps5_dualsense"
          ? "D-Pad picks a dial; hold L1 / R1 to trim it."
          : "Drag a dial, scroll over it, or tap its left or right half. [ and ] trim the focused dial."
      }
    >
      <Screws />
      {side("a")}

      <div className="p04-centre">
        <Plate className="p04-centre__plate">Paralleling Board</Plate>
        <div className={`p04-arcade${spike ? " is-surge" : ""}`}>
          <div className="p04-arcade__lamps">
            <Lamp on tone="white" blink={spike} />
            <Lamp on tone="white" blink={spike} label={spike ? "Arcade lamps surging" : "Arcade lamps steady"} />
            <Lamp on tone="white" blink={spike} />
          </div>
          <span className="p04-arcade__label">Arcade lamps{spike ? ": surge!" : ""}</span>
        </div>
        <div className="p04-ready">
          <Lamp on={armed || solved} tone="green" label="Paralleling switch ready" />
          <span className="p04-ready__label">{solved ? "In parallel" : armed ? "Ready" : "Not matched"}</span>
        </div>
        <button
          type="button"
          className={`tk-ctl p04-parallel is-${switchPose}${nudged.includes("parallel") ? " tk-nudge" : ""}`}
          data-ctl="parallel"
          data-wheel="off"
          disabled={solved}
          aria-label={`Paralleling knife switch: ${solved ? "closed" : "open"}. ${armed ? "Both dynamos are on 115 volts." : "The dynamos are not matched."}`}
          onClick={() => dispatch({ type: "throw" })}
        >
          <svg viewBox="0 0 80 104" className="p04-parallel__art" aria-hidden="true">
            <rect x="8" y="4" width="64" height="96" rx="6" className="p04-parallel__base" />
            <rect x="12" y="8" width="56" height="4" rx="2" className="p04-parallel__base-glint" />
            <g className="p04-parallel__jaw">
              <rect x="24" y="12" width="6" height="16" rx="1.5" />
              <rect x="50" y="12" width="6" height="16" rx="1.5" />
            </g>
            <rect x="22" y="76" width="36" height="12" rx="3" className="p04-parallel__hinge" />
            <g key={state.kicks} className="p04-parallel__blade">
              <rect x="25" y="14" width="5" height="68" rx="1.5" className="p04-parallel__copper" />
              <rect x="50" y="14" width="5" height="68" rx="1.5" className="p04-parallel__copper" />
              <rect x="20" y="30" width="40" height="7" rx="2" className="p04-parallel__bridge" />
              <rect x="33" y="20" width="14" height="30" rx="7" className="p04-parallel__grip" />
              <rect x="36" y="23" width="3" height="22" rx="1.5" className="p04-parallel__grip-glint" />
            </g>
            <circle cx="27.5" cy="82" r="2.4" className="p04-parallel__pin" />
            <circle cx="52.5" cy="82" r="2.4" className="p04-parallel__pin" />
          </svg>
        </button>
        <Tag className="p04-centre__tag">
          Both needles on 115,
          <br />
          then throw.
        </Tag>
      </div>

      {side("b")}
    </PuzzleBoard>
  );
}

export type { DynamoState };
