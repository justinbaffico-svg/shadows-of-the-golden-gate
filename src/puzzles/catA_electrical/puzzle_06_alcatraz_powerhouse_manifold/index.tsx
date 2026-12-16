import { useMemo, useRef } from "react";
import type { PuzzleComponentProps } from "../../types.js";
import {
  Gauge,
  Knob,
  Lamp,
  Plate,
  PuzzleBoard,
  Screws,
  useAutoFocus,
  usePuzzleMachine,
  useRotate,
  useSignalPulse,
  useTicker,
} from "../kit/index.js";
import {
  PRESSURE_MAX,
  ROUTE_WANTS_CLOSED,
  SWITCH_IDS,
  SWITCH_NAME,
  VALVE_NAME,
  WORKING_MAX,
  WORKING_MIN,
  inSyncWindow,
  inWorkingBand,
  isRouteClear,
  isScopeLive,
  isSteamBalanced,
  powerhouseLogic,
  suggestedControls,
  syncWindowDeg,
  type LineId,
  type PowerhouseState,
  type SwitchId,
  type ValveId,
} from "./logic.js";
import "./styles.css";

/**
 * Puzzle 06 — Alcatraz Three-Phase Powerhouse & Steam Manifold (Act V, powerhouse).
 *
 * One riveted iron board: the steam manifold with its two pressure gauges and three handwheels,
 * a strip of salt-corroded switchgear with the 400A cartridge fuse clips, and the synchroscope
 * with its illuminated breaker push-button.
 *
 *   Amateur — independent valves, a slow sweep and a lit sync window on the dial.
 *   Master  — coupled valves, a brisk sweep, a narrow unlit window.
 */

const VALVE_PLATE: Readonly<Record<ValveId, string>> = { a: "Line A", x: "Crossover", b: "Line B" };
const LINE_NAME: Readonly<Record<LineId, string>> = { a: "Line A", b: "Line B" };
/** Short engravings for the narrow bakelite plates under each blade. */
const SWITCH_PLATE: Readonly<Record<SwitchId, string>> = {
  diesel: "Diesel",
  exciter: "Exciter",
  citadel: "Citadel",
  laundry: "Laundry",
  dock: "Dock",
};
const WHEEL_SPOKES = [0, 60, 120, 180, 240, 300];
const DIAL_TICKS = Array.from({ length: 12 }, (_, index) => index * 30);

function windowArc(halfWidthDeg: number, radius: number): string {
  const point = (degrees: number) => {
    const radians = ((degrees - 90) * Math.PI) / 180;
    return `${(60 + radius * Math.cos(radians)).toFixed(2)} ${(60 + radius * Math.sin(radians)).toFixed(2)}`;
  };
  return `M ${point(-halfWidthDeg)} A ${radius} ${radius} 0 0 1 ${point(halfWidthDeg)}`;
}

function HandwheelArt() {
  return (
    <svg viewBox="0 0 60 60" className="p06-wheel" aria-hidden="true">
      <circle cx="30" cy="30" r="24" className="p06-wheel__rim" />
      <circle cx="30" cy="30" r="24" className="p06-wheel__rim-glint" />
      {WHEEL_SPOKES.map((spoke) => (
        <rect key={spoke} x="28" y="8" width="4" height="22" rx="1.6" className="p06-wheel__spoke" transform={`rotate(${spoke} 30 30)`} />
      ))}
      <circle cx="30" cy="30" r="8" className="p06-wheel__hub" />
      <rect x="27" y="27" width="6" height="6" className="p06-wheel__nut" />
      <circle cx="30" cy="6" r="2.4" className="p06-wheel__index" />
    </svg>
  );
}

export default function AlcatrazPowerhouse(props: PuzzleComponentProps) {
  const { definition, inputModality, sleuthMode, hintSignal } = props;
  const rootRef = useRef<HTMLDivElement>(null);
  const { state, dispatch, caption } = usePuzzleMachine(powerhouseLogic, props, {
    intro: "Dead since 1963. Seat the fuse, equalise the steam, route the diesel current, then catch the needle at twelve.",
    solvedDelayMs: 1900,
  });
  const amateur = sleuthMode === "amateur";
  const hinting = useSignalPulse(hintSignal) && amateur;
  const nudged = hinting ? suggestedControls(state) : [];
  const initiallySeized = useMemo(() => powerhouseLogic.create(sleuthMode).seized, [sleuthMode]);

  const solved = state.status === "solved";
  const live = isScopeLive(state);
  const balanced = isSteamBalanced(state);
  const route = isRouteClear(state);
  const inWindow = inSyncWindow(state);
  const tripping = state.tripMs > 0;
  const windowDeg = syncWindowDeg(state.mode);

  useTicker(state.status === "open", (dtMs) => dispatch({ type: "tick", dtMs }));
  useAutoFocus(rootRef);
  useRotate(rootRef, (direction, ctl) => {
    if (!ctl) return;
    const [kind, id] = ctl.split(":");
    if (kind === "valve") dispatch({ type: "turn_valve", valve: id as ValveId, direction });
    else if (kind === "switch") dispatch({ type: "pull_switch", id: id as SwitchId });
  });

  const pressureGauge = (line: LineId) => {
    const psi = state.pressure[line];
    return (
      <div className={`p06-line p06-line--${line}`}>
        <Gauge
          value={psi}
          min={0}
          max={PRESSURE_MAX}
          sweep={120}
          legend="LBS / SQ IN"
          majors={[0, 40, 80, 120, 160]}
          minorCount={16}
          zones={[{ from: WORKING_MIN, to: WORKING_MAX, tone: "good" }]}
          jitter={!inWorkingBand(psi) && psi > WORKING_MAX}
          ariaValueText={`${psi} pounds per square inch`}
        />
        {amateur && (
          <Plate tone="enamel" className="p06-line__readout">
            {psi} psi
          </Plate>
        )}
      </div>
    );
  };

  const valve = (id: ValveId, autoFocus = false) => {
    const ctl = `valve:${id}`;
    return (
      <div className={`p06-valve p06-valve--${id}`}>
        <Plate className="p06-valve__plate">{VALVE_PLATE[id]}</Plate>
        <Knob
          ctl={ctl}
          label={VALVE_NAME[id]}
          valueText={
            id === "x"
              ? `${LINE_NAME.a} ${state.pressure.a} psi, ${LINE_NAME.b} ${state.pressure.b} psi`
              : `${state.pressure[id]} psi`
          }
          angle={state.valveTurns[id] * 40}
          stepDeg={40}
          onStep={(direction) => dispatch({ type: "turn_valve", valve: id, direction })}
          disabled={solved}
          autoFocus={autoFocus}
          className={`p06-valve__knob${nudged.includes(ctl) ? " tk-nudge" : ""}`}
        >
          <HandwheelArt />
        </Knob>
      </div>
    );
  };

  const knifeSwitch = (id: SwitchId) => {
    const ctl = `switch:${id}`;
    const closed = state.closed[id];
    const crusted = initiallySeized[id] > 0;
    const rattled = state.seized[id] < initiallySeized[id];
    const right = closed === ROUTE_WANTS_CLOSED[id];
    return (
      <div key={id} className="p06-switch-unit">
        <button
          type="button"
          className={`tk-ctl p06-switch ${closed ? "is-closed" : "is-open"}${nudged.includes(ctl) ? " tk-nudge" : ""}`}
          data-ctl={ctl}
          data-wheel="off"
          disabled={solved}
          aria-label={`${SWITCH_NAME[id]} knife switch: ${closed ? "closed" : "open"}${state.seized[id] > 0 ? ", seized with corrosion" : ""}`}
          onClick={() => dispatch({ type: "pull_switch", id })}
        >
          <svg viewBox="0 0 60 92" className="p06-switch__art" aria-hidden="true">
            <rect x="8" y="3" width="44" height="86" rx="5" className="p06-switch__base" />
            <g className="p06-switch__jaw">
              <rect x="21" y="9" width="6" height="15" rx="1.5" />
              <rect x="33" y="9" width="6" height="15" rx="1.5" />
            </g>
            <rect x="19" y="68" width="22" height="11" rx="3" className="p06-switch__hinge" />
            <g
              key={`${id}-${state.seized[id]}`}
              className={`p06-switch__blade${rattled ? " is-rattled" : ""}`}
            >
              <rect x="27" y="11" width="6" height="63" rx="1.5" className="p06-switch__copper" />
              <rect x="28.3" y="13" width="1.4" height="58" className="p06-switch__copper-glint" />
              <rect x="17" y="24" width="26" height="11" rx="5.5" className="p06-switch__grip" />
              <rect x="20" y="26" width="20" height="2.2" rx="1.1" className="p06-switch__grip-glint" />
            </g>
            <circle cx="30" cy="73.5" r="2.6" className="p06-switch__pin" />
            {crusted && (
              <g className="p06-switch__crust">
                <circle cx="23" cy="13" r="5" />
                <circle cx="37" cy="20" r="4" />
                <circle cx="25" cy="72" r="5.5" />
                <circle cx="38" cy="76" r="3.5" />
              </g>
            )}
          </svg>
        </button>
        <span className="p06-switch-unit__row">
          {amateur && <Lamp on={right} tone={right ? "green" : "red"} className="p06-switch-unit__lamp" />}
          <Plate tone="bakelite" className="p06-switch-unit__plate">
            {SWITCH_PLATE[id]}
          </Plate>
        </span>
      </div>
    );
  };

  return (
    <PuzzleBoard
      ref={rootRef}
      label="Alcatraz powerhouse steam manifold, switchgear and synchroscope"
      definition={definition}
      modality={inputModality}
      caption={caption}
      status={state.status}
      skin="iron"
      className="p06"
      controlsNote={
        inputModality === "ps5_dualsense"
          ? "L1 / R1 turn the focused handwheel."
          : "Drag a handwheel, scroll over it, or tap its left or right half."
      }
    >
      <Screws />

      <div className="p06-manifold">
        <svg viewBox="0 0 300 160" preserveAspectRatio="none" className="p06-pipes" aria-hidden="true">
          <g className="p06-pipes__body">
            <path d="M 24 12 H 276" />
            <path d="M 50 12 V 150" />
            <path d="M 250 12 V 150" />
            <path d="M 50 128 H 250" />
          </g>
          <g className="p06-pipes__glint">
            <path d="M 24 9.5 H 276" />
            <path d="M 47 12 V 150" />
            <path d="M 247 12 V 150" />
            <path d="M 50 125.5 H 250" />
          </g>
        </svg>
        {pressureGauge("a")}
        <div className="p06-manifold__mid">
          <Plate className="p06-manifold__title">Steam Manifold</Plate>
          <span className="p06-status">
            <Lamp on={balanced} tone="green" label="Steam equalised" />
            <span>{balanced ? "Equalised" : "Unequal"}</span>
          </span>
          {!amateur && <span className="p06-manifold__note">Each line valve bleeds its neighbour.</span>}
        </div>
        {pressureGauge("b")}
        {valve("a")}
        {valve("x")}
        {valve("b")}
      </div>

      <div className="p06-scope">
        <div className={`p06-dial${live ? " is-live" : ""}${inWindow && amateur ? " is-window" : ""}`}>
          {state.zeroCount > 0 && <span key={state.zeroCount} className="p06-dial__pulse" aria-hidden="true" />}
          <svg viewBox="0 0 120 120" className="p06-dial__art" role="img" aria-label={`Synchroscope: ${live ? "needle turning" : "dead"}`}>
            <circle cx="60" cy="60" r="58" className="p06-dial__bezel" />
            <circle cx="60" cy="60" r="51" className="p06-dial__face" />
            {DIAL_TICKS.map((tick) => (
              <line key={tick} x1="60" y1="12" x2="60" y2={tick === 0 ? 22 : 17} className="p06-dial__tick" transform={`rotate(${tick} 60 60)`} />
            ))}
            {amateur && <path d={windowArc(windowDeg, 44)} className="p06-dial__window" />}
            <path d="M 60 10 L 56.4 3.2 H 63.6 Z" className="p06-dial__index" />
            <text x="33" y="50" textAnchor="middle" className="p06-dial__word">
              SLOW
            </text>
            <text x="87" y="50" textAnchor="middle" className="p06-dial__word">
              FAST
            </text>
            <path d="M 42 40 A 24 24 0 0 0 27 55 m 0 0 l -1.6 -5 m 1.6 5 l 4.6 -2.6" className="p06-dial__arrow" />
            <path d="M 78 40 A 24 24 0 0 1 93 55 m 0 0 l 1.6 -5 m -1.6 5 l -4.6 -2.6" className="p06-dial__arrow" />
            <text x="60" y="88" textAnchor="middle" className="p06-dial__name">
              SYNCHROSCOPE
            </text>
            <g className="p06-dial__needle" style={{ transform: `rotate(${state.phaseDeg.toFixed(2)}deg)`, transformOrigin: "60px 60px" }}>
              <path d="M 58.4 70 L 60 17 L 61.6 70 Z" />
              <path d="M 59.1 30 L 60 17 L 60.9 30 Z" className="p06-dial__needle-tip" />
            </g>
            <circle cx="60" cy="60" r="5.5" className="p06-dial__hub" />
            <path d="M 18 30 Q 60 4 102 30 Q 60 18 18 30 Z" className="p06-dial__glare" />
          </svg>
        </div>

        <div className="p06-scope__side">
          <div className="p06-lamps">
            <span className="p06-status">
              <Lamp on={live} tone="amber" label="Exciter live" />
              <span>Exciter</span>
            </span>
            <span className="p06-status">
              <Lamp on={route} tone="green" label="Citadel route clear" />
              <span>Route</span>
            </span>
            <span className="p06-status">
              <Lamp on={solved} tone="blue" label="Citadel 1859 circuit energised" />
              <span>Citadel</span>
            </span>
          </div>
          <button
            type="button"
            className={`tk-ctl p06-sync${live ? " is-live" : ""}${inWindow && amateur ? " is-window" : ""}${tripping ? " is-trip" : ""}${solved ? " is-locked" : ""}${nudged.includes("sync") ? " tk-nudge" : ""}`}
            data-ctl="sync"
            data-wheel="off"
            disabled={solved}
            aria-label={`Synchroscope breaker push-button${solved ? ": breaker closed" : ""}`}
            onClick={() => dispatch({ type: "press_sync" })}
          >
            <span key={state.trips} className="p06-sync__cap">
              <span className="p06-sync__word">{solved ? "Locked" : "Close"}</span>
            </span>
          </button>
        </div>
      </div>

      <div className="p06-gear">
        <div className={`p06-gear__bus${live ? " is-live" : ""}`} aria-hidden="true" />
        <div className="p06-fuse-unit">
          <button
            type="button"
            className={`tk-ctl p06-fuse${state.fuseSeated ? " is-seated" : ""}${nudged.includes("fuse") ? " tk-nudge" : ""}`}
            data-ctl="fuse"
            data-autofocus=""
            data-wheel="off"
            disabled={solved}
            aria-label={state.fuseSeated ? "400 amp cartridge fuse: seated in its clips" : "Empty fuse clips: seat the 400 amp cartridge fuse"}
            onClick={() => dispatch({ type: "seat_fuse" })}
          >
            <svg viewBox="0 0 120 64" className="p06-fuse__art" aria-hidden="true">
              <rect x="4" y="6" width="112" height="40" rx="4" className="p06-fuse__base" />
              <g className="p06-fuse__clip">
                <rect x="13" y="12" width="9" height="28" rx="2" />
                <rect x="98" y="12" width="9" height="28" rx="2" />
              </g>
              <g className="p06-fuse__cartridge">
                <rect x="10" y="22" width="14" height="8" rx="1.5" className="p06-fuse__knife" />
                <rect x="96" y="22" width="14" height="8" rx="1.5" className="p06-fuse__knife" />
                <rect x="24" y="15" width="72" height="22" rx="4" className="p06-fuse__tube" />
                <rect x="24" y="15" width="12" height="22" rx="3" className="p06-fuse__ferrule" />
                <rect x="84" y="15" width="12" height="22" rx="3" className="p06-fuse__ferrule" />
                <rect x="38" y="18" width="44" height="3" rx="1.5" className="p06-fuse__tube-glint" />
                <text x="60" y="30.5" textAnchor="middle" className="p06-fuse__rating">
                  400 AMP
                </text>
              </g>
            </svg>
          </button>
          <Plate tone="bakelite" className="p06-switch-unit__plate">
            Main Fuse
          </Plate>
        </div>
        {SWITCH_IDS.map(knifeSwitch)}
      </div>
    </PuzzleBoard>
  );
}

export type { PowerhouseState };
