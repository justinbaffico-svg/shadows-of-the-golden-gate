import { useRef, type CSSProperties } from "react";
import type { PuzzleComponentProps } from "../../types.js";
import {
  Plate,
  PuzzleBoard,
  useAutoFocus,
  usePuzzleMachine,
  useRotate,
  useSignalPulse,
} from "../../catA_electrical/kit/index.js";
import {
  CAPACITY_FT,
  GATES,
  GATE_IDS,
  GOAL_FT,
  POOL_NAME,
  SURGE_EVERY,
  cranksUntilSurge,
  formatFeet,
  suggestedGate,
  sutroSluiceLogic,
  tideMarkReading,
  toRoman,
  type GateId,
  type PoolId,
  type SluiceState,
} from "./logic.js";
import "./styles.css";

/**
 * Puzzle 17 — Sutro Baths Tide-Table & Sluice Wheel (Act III, Cliff House ruins).
 *
 * A cutaway of the flooded ruins at ebb tide: the Upper basin on its terrace, the cave threshold,
 * the Middle and West pools, the crumbling seawall and the Pacific beyond it. Four rusted iron
 * sluice wheels sit in the masonry between them.
 *
 *   Amateur — an enamel depth plate (feet) on every basin wall and flow arrows on each gate.
 *   Master  — Roman-numeral masonry tide marks only, and every third crank brings a Pacific swell.
 */

const POOL_LABEL: Readonly<Record<PoolId, string>> = {
  upper: "Upper Basin",
  middle: "Middle Pool",
  west: "West Pool",
  cave: "Cave Threshold",
};

/** Which carved marks get a numeral (every mark on the low walls, every third on the tall basin). */
function labelledMarks(pool: PoolId): readonly number[] {
  const all = Array.from({ length: CAPACITY_FT[pool] }, (_, index) => index + 1);
  return pool === "upper" ? all.filter((ft) => ft % 3 === 0) : all;
}

function Pool({ pool, state, amateur }: { readonly pool: PoolId; readonly state: SluiceState; readonly amateur: boolean }) {
  const level = state.levels[pool];
  const capacity = CAPACITY_FT[pool];
  const labelled = labelledMarks(pool);
  const reading = amateur ? formatFeet(level) : tideMarkReading(level);
  return (
    <div
      className={`p17-pool p17-pool--${pool}`}
      role="img"
      aria-label={`${POOL_LABEL[pool]}: ${reading}`}
      style={{ "--fill": String(level / capacity) } as CSSProperties}
    >
      <div className="p17-pool__water">
        <i className="p17-pool__surface" />
      </div>
      <div className="p17-pool__marks" aria-hidden="true">
        {Array.from({ length: capacity }, (_, index) => index + 1).map((ft) => (
          <span key={ft} className="p17-mark" style={{ bottom: `${(ft / capacity) * 100}%` }}>
            {labelled.includes(ft) ? (amateur ? ft : toRoman(ft)) : ""}
          </span>
        ))}
      </div>
      {pool === "cave" && (
        <span className="p17-datum" style={{ bottom: `${(GOAL_FT / capacity) * 100}%` }} aria-hidden="true">
          {amateur ? `${GOAL_FT} ft` : "◎"}
        </span>
      )}
      <span className="p17-pool__name" aria-hidden="true">
        {POOL_LABEL[pool]}
      </span>
      {amateur && (
        <Plate tone="enamel" className="p17-pool__depth">
          {formatFeet(level)}
        </Plate>
      )}
    </div>
  );
}

/** A rusted cast-iron sluice wheel over its gate frame. */
function WheelArt({ fitted, open }: { readonly fitted: boolean; readonly open: boolean }) {
  const spokes = [0, 30, 60, 90, 120, 150];
  return (
    <svg viewBox="0 0 60 60" className="p17-gate__art" aria-hidden="true">
      <rect x="6" y="6" width="48" height="48" rx="5" className="p17-gate__frame" />
      <rect x="11" y="11" width="38" height="38" rx="3" className="p17-gate__well" />
      <rect x="13" y="13" width="34" height="34" rx="2" className="p17-gate__water" />
      <rect x="13" y="13" width="34" height="34" rx="2" className="p17-gate__plate" />
      {[10, 50].map((x) =>
        [10, 50].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.9" className="p17-gate__bolt" />),
      )}
      {fitted ? (
        <g className="p17-gate__wheel">
          <circle cx="30" cy="30" r="19" className="p17-gate__rim" />
          {spokes.map((angle) => (
            <line
              key={angle}
              x1="30"
              y1="11.5"
              x2="30"
              y2="48.5"
              transform={`rotate(${angle} 30 30)`}
              className="p17-gate__spoke"
            />
          ))}
          <circle cx="30" cy="30" r="5.2" className="p17-gate__hub" />
          <circle cx="30" cy="12.5" r="2.6" className="p17-gate__knob" />
        </g>
      ) : (
        <>
          <rect x="26" y="26" width="8" height="8" className="p17-gate__spindle" />
          <rect x="27.4" y="27.4" width="2" height="5.2" className="p17-gate__spindle-glint" />
        </>
      )}
      {open && <path d="M22 53 q4 -4 8 0 t8 0" className="p17-gate__ripple" />}
    </svg>
  );
}

export default function SutroTideSluice(props: PuzzleComponentProps) {
  const { definition, inputModality, sleuthMode, hintSignal } = props;
  const rootRef = useRef<HTMLDivElement>(null);
  const { state, dispatch, caption } = usePuzzleMachine(sutroSluiceLogic, props, {
    intro: "Ebb tide. Four rusted sluice gates stand between the flooded baths and the sea-cave threshold.",
    solvedDelayMs: 2200,
  });
  const amateur = sleuthMode === "amateur";
  const hinting = useSignalPulse(hintSignal) && amateur;
  const nudge = hinting || !state.wheelFitted ? suggestedGate(state) : null;
  const untilSurge = cranksUntilSurge(state);

  const turn = (gate: GateId, open?: boolean) => {
    if (gate === "g4" && !state.wheelFitted && open === undefined) dispatch({ type: "fit_wheel" });
    else dispatch({ type: "turn", gate, open });
  };

  useAutoFocus(rootRef);
  useRotate(rootRef, (direction, ctl) => {
    if (!ctl?.startsWith("gate:")) return;
    // R1 / ] / wheel-down cranks a gate open, L1 / [ cranks it shut.
    turn(ctl.slice(5) as GateId, direction === 1);
  });

  const spilled = state.overtoppedFt > 0;

  return (
    <PuzzleBoard
      ref={rootRef}
      label="Sutro Baths sluice gates"
      definition={definition}
      modality={inputModality}
      caption={caption}
      status={state.status}
      skin="stone"
      className={`p17 ${amateur ? "is-amateur" : "is-master"}`}
      controlsNote={inputModality === "mouse_keyboard" ? "[ shuts and ] opens the focused gate." : undefined}
    >
      {/* Fog, headland and the masonry that ties the basins together. */}
      <svg className="p17-scene" viewBox="0 0 1000 553" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="p17-fog" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#9fb0b4" />
            <stop offset="0.55" stopColor="#6f8186" />
            <stop offset="1" stopColor="#3b4648" />
          </linearGradient>
        </defs>
        <rect width="1000" height="553" fill="url(#p17-fog)" opacity="0.5" />
        <path d="M0 250 L60 190 L150 215 L230 170 L300 200 L300 553 L0 553 Z" className="p17-scene__cliff" />
        <path d="M740 553 L740 298 L754 284 L772 296 L772 553 Z" className="p17-scene__seawall" />
        <path d="M748 318 l9 24 l-7 22 l10 28 M764 304 l-6 30 l7 20 l-5 38" className="p17-scene__crack" />
        {/* Gate I's flume: along the terrace, then down into the West pool. */}
        <path d="M300 176 L655 176 L655 300" className="p17-scene__flume-bed" />
        <path
          key={`flume-${state.moves}`}
          d="M300 176 L655 176 L655 300"
          className={`p17-scene__flume${state.flowed.includes("g1") ? " is-running" : ""}`}
        />
        {/* Culvert and weir channels behind Gates III and II. */}
        <path d="M180 400 L290 400 M460 400 L570 400 M740 400 L800 400" className="p17-scene__channel" />
        {/* The overflow race: seawall foot back to the cave. */}
        <path d="M770 514 L90 514" className="p17-scene__race" />
        <path
          key={`race-${state.moves}`}
          d="M770 514 L90 514"
          className={`p17-scene__race-water${spilled ? " is-spilling" : ""}`}
        />
        <path d="M112 502 L88 514 L112 526" className="p17-scene__race-arrow" />
        <text x="430" y="542" textAnchor="middle" className="p17-scene__label">
          OVERFLOW RACE
        </text>
        <text x="800" y="272" textAnchor="middle" className="p17-scene__label">
          SEAWALL
        </text>
      </svg>

      <div className={`p17-ocean${untilSurge === 1 ? " is-swelling" : ""}${state.surge !== "none" ? " is-surging" : ""}`} aria-hidden="true">
        <svg key={`sea-${state.moves}`} viewBox="0 0 200 40" preserveAspectRatio="none" className="p17-ocean__waves">
          <path d="M0 14 q12.5 -10 25 0 t25 0 t25 0 t25 0 t25 0 t25 0 t25 0 t25 0 V40 H0 Z" />
        </svg>
      </div>

      {(["upper", "cave", "middle", "west"] as const).map((pool) => (
        <Pool key={pool} pool={pool} state={state} amateur={amateur} />
      ))}

      {GATE_IDS.map((gate, index) => {
        const spec = GATES[gate];
        const open = state.open[gate];
        const bare = gate === "g4" && !state.wheelFitted;
        const flowing = state.flowed.includes(gate);
        return (
          <button
            key={gate}
            type="button"
            className={`tk-ctl p17-gate p17-gate--${gate}${open ? " is-open" : ""}${bare ? " is-bare" : ""}${
              nudge === gate ? " tk-nudge" : ""
            }`}
            data-ctl={`gate:${gate}`}
            data-autofocus={index === 3 ? "" : undefined}
            aria-pressed={open}
            aria-label={
              bare
                ? "Gate IV, ocean surge gate: bare spindle. Fit the valve wheel."
                : `Gate ${spec.numeral}, ${spec.name}: ${open ? "open" : "shut"}. Runs the ${POOL_NAME[spec.from]} into the ${POOL_NAME[spec.to]}.`
            }
            onClick={() => turn(gate)}
          >
            <WheelArt fitted={!bare} open={open} />
            <span className="p17-gate__numeral" aria-hidden="true">
              {spec.numeral}
            </span>
            {amateur && <span className={`p17-gate__arrow${open ? " is-live" : ""}`} aria-hidden="true" />}
            {flowing && <span key={state.moves} className="p17-gate__gush" aria-hidden="true" />}
            {bare && (
              <svg viewBox="0 0 40 40" className="p17-gate__loose" aria-hidden="true">
                <circle cx="20" cy="20" r="15" className="p17-gate__rim" />
                {[0, 60, 120].map((angle) => (
                  <line key={angle} x1="20" y1="5" x2="20" y2="35" transform={`rotate(${angle} 20 20)`} className="p17-gate__spoke" />
                ))}
                <circle cx="20" cy="20" r="4" className="p17-gate__hub" />
              </svg>
            )}
          </button>
        );
      })}

      <button type="button" className="tk-ctl p17-latch" data-ctl="latch"
        onClick={() => dispatch({ type: "release_latch" })}>
        Release cave latch
      </button>
      <div className="p17-plaque">
        <Plate>Ebb Tide</Plate>
        <p className="p17-plaque__rule">
          Drop the cave threshold below {amateur ? `${GOAL_FT} ft` : "the ring mark ◎"}, shut the surge gate and release the cave latch.
        </p>
        <p className="p17-plaque__rule">Gates I–III share one chain: opening one drops the others.</p>
        {!amateur && (
          <p className="p17-plaque__swell" role="img" aria-label={`Wave set: swell arrives in ${untilSurge} crank${untilSurge === 1 ? "" : "s"}`}>
            <span>Wave set</span>
            {Array.from({ length: SURGE_EVERY }, (_, index) => (
              <i key={index} className={index < SURGE_EVERY - untilSurge ? "is-past" : index === SURGE_EVERY - 1 ? "is-swell" : ""} />
            ))}
          </p>
        )}
      </div>
    </PuzzleBoard>
  );
}
