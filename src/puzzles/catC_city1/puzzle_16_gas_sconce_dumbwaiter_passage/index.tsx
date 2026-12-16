import { useRef, type CSSProperties, type MouseEvent as ReactMouseEvent } from "react";
import type { PuzzleComponentProps } from "../../types.js";
import {
  Knob,
  Plate,
  PuzzleBoard,
  Screws,
  useAutoFocus,
  useCarry,
  usePuzzleMachine,
  useRotate,
  useSignalPulse,
} from "../../catA_electrical/kit/index.js";
import {
  BALANCE_LB,
  CAR_LB,
  COUNTERWEIGHT_LB,
  VALVE_NAMES,
  VALVE_TARGETS,
  WEIGHT_IDS,
  WEIGHT_LB,
  passageLogic,
  shelfLoadLb,
  suggestedControls,
  valveOpening,
  valvesAligned,
  type CarStop,
  type WeightId,
} from "./logic.js";
import "./styles.css";

/**
 * Puzzle 16 — Wainscoting Gas-Sconce & Dumbwaiter Secret Passage (Act I, parlor).
 *
 * Left: the parlor wall — three ancestor portraits over three brass gasoliers, each with a
 * gas-cock key, above the wainscot that hides the 1886 staircase. Right: a cutaway of the
 * dumbwaiter shaft with its rack of iron sash weights and the hoist rope.
 *
 *   Amateur — the Notebook sketch of the portrait angles is pinned to the wainscot (once the
 *             portraits have been inspected), each key has a degree readout, and a spring scale
 *             reads the shelf load against the balance weight.
 *   Master  — only the miniature portraits, an engraved 45 degree tick ring, and the cast
 *             weight plates on the car and counterweight.
 */

const PORTRAIT_CLUE = "clue_hawthorne_family_portraits";

/** Car `top` in percent of the shaft height for each stop. */
const CAR_TOP: Readonly<Record<CarStop, number>> = { top: 5, midway: 38, sill: 61, pit: 71 };
const CAR_STOP_LABEL: Readonly<Record<CarStop, string>> = {
  top: "at the ceiling stop",
  midway: "hanging midway between floors",
  sill: "at the cellar loading sill",
  pit: "down in the cellar pit",
};

/** The little thumb-key, drawn pointing "up" at 0 degrees; the pierced disc is the pointing end. */
function KeyGlyph({ angle, cx, cy, scale }: { readonly angle: number; readonly cx: number; readonly cy: number; readonly scale: number }) {
  return (
    <g transform={`translate(${cx} ${cy}) rotate(${angle}) scale(${scale})`}>
      <rect x="-1.6" y="-9" width="3.2" height="13" rx="1.2" className="p16-glyph__blade" />
      <circle cx="0" cy="-9" r="3.4" className="p16-glyph__blade" />
      <circle cx="0" cy="-9" r="1.1" className="p16-glyph__eye" />
      <circle cx="0" cy="0" r="2.6" className="p16-glyph__hub" />
    </g>
  );
}

/** An oval ancestor portrait. The painted gasolier at the sitter's shoulder holds the clue. */
function Portrait({ index }: { readonly index: number }) {
  const angle = VALVE_TARGETS[index] ?? 0;
  return (
    <svg viewBox="0 0 60 76" className="p16-portrait" role="img" aria-label={`Ancestor portrait above the ${(VALVE_NAMES[index] ?? "").toLowerCase()} gasolier, painted beside a gas key`}>
      <ellipse cx="30" cy="38" rx="29" ry="37" className="p16-portrait__gilt" />
      <ellipse cx="30" cy="38" rx="25.5" ry="33.5" className="p16-portrait__gilt-inner" />
      <ellipse cx="30" cy="38" rx="23.5" ry="31.5" className="p16-portrait__canvas" />
      <clipPath id={`p16-oval-${index}`}>
        <ellipse cx="30" cy="38" rx="23.5" ry="31.5" />
      </clipPath>
      <g clipPath={`url(#p16-oval-${index})`}>
        <ellipse cx="22" cy="30" rx="22" ry="26" className="p16-portrait__light" />
        {/* Sitter: shoulders, collar, head, and a period flourish per ancestor. */}
        <path d="M2 76 Q4 54 22 51 Q40 54 42 76 Z" className={`p16-portrait__coat p16-portrait__coat--${index}`} />
        <path d="M17 52 L22 60 L27 52 Z" className="p16-portrait__collar" />
        <ellipse cx="22" cy="40" rx="7.6" ry="9.4" className="p16-portrait__face" />
        {index === 0 && (
          <>
            <rect x="13" y="20" width="18" height="12" rx="1.5" className="p16-portrait__hair" />
            <rect x="10" y="31" width="24" height="2.6" rx="1.3" className="p16-portrait__hair" />
            <path d="M16 45 Q22 49 28 45 Q22 47 16 45 Z" className="p16-portrait__hair" />
          </>
        )}
        {index === 1 && (
          <>
            <path d="M13.5 40 Q12 27 22 27 Q32 27 30.5 40 Q29 32 22 32 Q15 32 13.5 40 Z" className="p16-portrait__hair" />
            <circle cx="22" cy="25.5" r="4.6" className="p16-portrait__hair" />
            <path d="M16 53 Q22 57 28 53" className="p16-portrait__lace" />
          </>
        )}
        {index === 2 && (
          <>
            <path d="M13.6 34 Q14 27 22 27 Q30 27 30.4 34 Z" className="p16-portrait__hair" />
            <rect x="12" y="33" width="21" height="2.4" rx="1.2" className="p16-portrait__hair" />
            <path d="M14.5 44 Q22 56 29.5 44 Q22 50 14.5 44 Z" className="p16-portrait__hair" />
            <circle cx="15" cy="62" r="1.2" className="p16-portrait__button" />
            <circle cx="15" cy="68" r="1.2" className="p16-portrait__button" />
          </>
        )}
        {/* The painted gasolier: bracket, shade, flame — and its key, turned just so. */}
        <path d="M54 58 Q44 58 44 46" className="p16-portrait__bracket" />
        <path d="M40.5 46 L47.5 46 L46 38 L42 38 Z" className="p16-portrait__shade" />
        <path d="M44 37 Q41.6 32 44 28 Q46.4 32 44 37 Z" className="p16-portrait__flame" />
        <circle cx="44" cy="58" r="6.4" className="p16-portrait__rosette" />
        <KeyGlyph angle={angle} cx={44} cy={58} scale={0.62} />
      </g>
      <path d="M9 22 Q16 8 32 5" className="p16-portrait__varnish" />
    </svg>
  );
}

/** Brass bracket, etched tulip shade and a flame that grows and yellows as the cock opens. */
function Gasolier({ opening }: { readonly opening: number }) {
  const scale = 0.32 + opening * 0.95;
  return (
    <svg viewBox="0 0 80 62" className="p16-sconce" aria-hidden="true">
      <circle cx="40" cy="24" r="26" className="p16-sconce__glow" style={{ opacity: 0.12 + opening * 0.6 }} />
      <path d="M40 62 Q40 50 28 50 Q18 50 18 42 Q18 36 26 36" className="p16-sconce__arm" />
      <path d="M40 62 Q40 50 52 50 Q62 50 62 42 Q62 36 54 36" className="p16-sconce__arm" />
      <path d="M40 62 L40 40" className="p16-sconce__arm p16-sconce__arm--stem" />
      <rect x="35" y="36" width="10" height="5" rx="1.5" className="p16-sconce__burner" />
      <g className="p16-sconce__flame" style={{ transform: `scale(${scale.toFixed(3)})` }}>
        <path d="M40 37 Q31 26 40 8 Q49 26 40 37 Z" className="p16-sconce__flame-outer" style={{ opacity: 0.25 + opening * 0.75 }} />
        <path d="M40 37 Q35.5 30 40 20 Q44.5 30 40 37 Z" className="p16-sconce__flame-core" />
      </g>
      <path d="M26 38 Q22 22 30 10 Q40 4 50 10 Q58 22 54 38 Z" className="p16-sconce__shade" />
      <path d="M30 13 Q27 22 29 33" className="p16-sconce__shade-glint" />
    </svg>
  );
}

/** A cast-iron sash weight: eye, tapered body, the poundage cast into its face. */
function WeightArt({ weight }: { readonly weight: WeightId }) {
  const lb = WEIGHT_LB[weight];
  const half = 9 + Math.sqrt(lb) * 3.4;
  return (
    <svg viewBox="0 0 60 48" className="p16-weight-art" aria-hidden="true">
      <circle cx="30" cy="8" r="4.6" className="p16-weight-art__eye" />
      <path
        d={`M${30 - half * 0.72} 13 L${30 + half * 0.72} 13 L${30 + half} 43 Q30 47 ${30 - half} 43 Z`}
        className="p16-weight-art__body"
      />
      <path d={`M${30 - half * 0.6} 16 L${30 - half * 0.82} 40`} className="p16-weight-art__glint" />
      <text x="30" y="33" textAnchor="middle" className="p16-weight-art__lb">
        {lb}
      </text>
      <text x="30" y="40.5" textAnchor="middle" className="p16-weight-art__unit">
        LB
      </text>
    </svg>
  );
}

export default function GasSconceDumbwaiterPassage(props: PuzzleComponentProps) {
  const { definition, inputModality, sleuthMode, hintSignal, clues } = props;
  const rootRef = useRef<HTMLDivElement>(null);
  const { state, dispatch, caption, say } = usePuzzleMachine(passageLogic, props, {
    solvedDelayMs: 2400,
    intro: "Three gas keys upstairs, one dumbwaiter below. The portraits know the angles; the iron knows the balance.",
  });
  const amateur = sleuthMode === "amateur";
  const hinting = useSignalPulse(hintSignal) && amateur;
  const nudged = hinting ? suggestedControls(state) : [];
  const sketchKnown = clues.includes(PORTRAIT_CLUE);
  const load = shelfLoadLb(state);
  const aligned = valvesAligned(state);

  useAutoFocus(rootRef);
  useRotate(rootRef, (direction, ctl) => {
    if (!ctl?.startsWith("valve:")) return;
    dispatch({ type: "turn_valve", valve: Number(ctl.slice(6)), direction });
  });

  const carry = useCarry<WeightId>(rootRef, {
    canPick: (weight) => state.status === "open" && !state.shelf.includes(weight),
    onPlace: (weight, slot) => {
      if (slot === "shelf") dispatch({ type: "load", weight });
    },
    onSlotTap: () => {
      const last = state.shelf[state.shelf.length - 1];
      if (last) dispatch({ type: "unload", weight: last });
      else say("The shelf is empty. Lift a sash weight off the rack first.");
    },
  });

  const weightButton = (weight: WeightId) => {
    const loaded = state.shelf.includes(weight);
    const ctl = `weight:${weight}`;
    const piece = carry.pieceProps(weight);
    return (
      <button
        key={weight}
        type="button"
        className={`tk-ctl tk-piece p16-weight${loaded ? " is-loaded" : ""}${nudged.includes(ctl) ? " tk-nudge" : ""}`}
        data-ctl={ctl}
        data-wheel="off"
        data-held={piece["data-held"]}
        aria-pressed={loaded || piece["aria-pressed"]}
        aria-label={`${WEIGHT_LB[weight]} pound iron sash weight, ${loaded ? "on the dumbwaiter shelf" : "on the rack"}`}
        onPointerDown={loaded ? undefined : piece.onPointerDown}
        onClick={(event: ReactMouseEvent<HTMLElement>) => {
          if (loaded) {
            dispatch({ type: "unload", weight });
            return;
          }
          // Keyboard / ✕ has no pointer to carry with: load straight onto the shelf.
          if (event.detail === 0) {
            carry.release();
            dispatch({ type: "load", weight });
            return;
          }
          piece.onClick(event);
        }}
      >
        <span className="p16-weight__peg" aria-hidden="true" />
        {loaded ? <span className="p16-weight__gone">on shelf</span> : <WeightArt weight={weight} />}
      </button>
    );
  };

  const carStyle = { "--car-top": `${CAR_TOP[state.car]}%`, "--cw-top": `${78 - CAR_TOP[state.car]}%` } as CSSProperties;

  return (
    <PuzzleBoard
      ref={rootRef}
      label="Parlor gasoliers and cellar dumbwaiter"
      definition={definition}
      modality={inputModality}
      caption={caption}
      status={state.status}
      skin="mahogany"
      className="p16"
      controlsNote={
        inputModality === "mouse_keyboard"
          ? "Drag a key around, tap either side of it, scroll over it, or use [ and ]. Drag weights onto the car."
          : undefined
      }
      overlay={
        carry.ghost && carry.held ? (
          <div className="tk-ghost p16-ghost" style={{ left: carry.ghost.x, top: carry.ghost.y }}>
            <WeightArt weight={carry.held} />
          </div>
        ) : null
      }
    >
      <Screws />

      {/* ------------------------------------------------ Parlor wall */}
      <div className={`p16-wall${aligned ? " is-aligned" : ""}`}>
        <div className="p16-units">
          {VALVE_TARGETS.map((_, index) => {
            const angle = state.valves[index] ?? 0;
            const ctl = `valve:${index}`;
            const name = VALVE_NAMES[index] ?? "";
            return (
              <div key={index} className="p16-unit">
                <Portrait index={index} />
                <Gasolier opening={valveOpening(angle)} />
                <Knob
                  ctl={ctl}
                  label={`${name} gasolier gas key`}
                  valueText={amateur ? `${angle} degrees` : `flame ${Math.round(valveOpening(angle) * 100)} percent`}
                  angle={angle}
                  stepDeg={15}
                  autoFocus={index === 0}
                  disabled={state.status !== "open"}
                  className={`p16-key${nudged.includes(ctl) ? " tk-nudge" : ""}`}
                  onStep={(direction) => dispatch({ type: "turn_valve", valve: index, direction })}
                  overlay={
                    <svg viewBox="0 0 60 60" className="p16-key__ring" aria-hidden="true">
                      {Array.from({ length: 8 }, (_tick, tick) => (
                        <line
                          key={tick}
                          x1="30"
                          y1={tick === 0 ? 1.5 : 2.5}
                          x2="30"
                          y2={tick % 2 === 0 ? 8 : 6}
                          transform={`rotate(${tick * 45} 30 30)`}
                          className={tick === 0 ? "p16-key__tick p16-key__tick--zero" : "p16-key__tick"}
                        />
                      ))}
                    </svg>
                  }
                >
                  <svg viewBox="0 0 60 60" className="p16-key__art" aria-hidden="true">
                    <rect x="26.4" y="9" width="7.2" height="34" rx="2.6" className="p16-key__blade" />
                    <circle cx="30" cy="12.5" r="7.6" className="p16-key__blade" />
                    <circle cx="30" cy="12.5" r="2.7" className="p16-key__eye" />
                    <rect x="28" y="14" width="1.4" height="24" className="p16-key__glint" />
                    <circle cx="30" cy="30" r="8.2" className="p16-key__hub" />
                    <circle cx="30" cy="30" r="2.4" className="p16-key__pin" />
                  </svg>
                </Knob>
                {amateur && (
                  <Plate tone="enamel" className="p16-unit__readout">
                    {angle}°
                  </Plate>
                )}
              </div>
            );
          })}
        </div>

        <div className="p16-wainscot">
          <div className="p16-stair" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </div>
          <div className="p16-secret" aria-hidden="true">
            <span className="p16-secret__panel" />
          </div>
          <div className="p16-rail" aria-hidden="true" />
          {amateur && (
            <div className="p16-sketch" role="note" aria-label="Notebook sketch">
              <span className="p16-sketch__head">Notebook</span>
              {sketchKnown ? (
                <div className="p16-sketch__dials">
                  {VALVE_TARGETS.map((target, index) => (
                    <figure key={index}>
                      <svg viewBox="0 0 30 30" aria-hidden="true">
                        <circle cx="15" cy="15" r="12.5" className="p16-sketch__ring" />
                        <line x1="15" y1="2.5" x2="15" y2="5.5" className="p16-sketch__ring" />
                        <KeyGlyph angle={target} cx={15} cy={15} scale={0.86} />
                      </svg>
                      <figcaption>{target}°</figcaption>
                    </figure>
                  ))}
                </div>
              ) : (
                <p className="p16-sketch__todo">
                  Nothing sketched yet. The three ancestor portraits in the Turret Library each have a gasolier painted in
                  — look at the keys.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* --------------------------------------------- Dumbwaiter shaft */}
      <div className="p16-hoist">
        <div className="p16-shaft" style={carStyle}>
          <span className="p16-shaft__floor p16-shaft__floor--parlor">Parlor</span>
          <span className="p16-shaft__floor p16-shaft__floor--cellar">Cellar</span>
          <span className="p16-shaft__joist" aria-hidden="true" />
          <span className={`p16-shaft__latch${state.car === "midway" ? " is-met" : ""}`} aria-hidden="true" />
          <span className="p16-shaft__sheave" aria-hidden="true" />
          <span className="p16-shaft__rope p16-shaft__rope--car" aria-hidden="true" />
          <span className="p16-shaft__rope p16-shaft__rope--cw" aria-hidden="true" />
          <span className="p16-cw" aria-hidden="true">
            <b>{COUNTERWEIGHT_LB}</b>
            <small>LB</small>
          </span>
          <button
            type="button"
            className="tk-ctl p16-car"
            data-ctl="shelf"
            data-wheel="off"
            aria-label={`Dumbwaiter car, ${CAR_STOP_LABEL[state.car]}. Shelf holds ${
              state.shelf.length === 0 ? "nothing" : state.shelf.map((weight) => `${WEIGHT_LB[weight]} pounds`).join(", ")
            }`}
            {...carry.slotProps("shelf")}
          >
            <span className="p16-car__plate">Car {CAR_LB} lb</span>
            <span className="p16-car__hatch" />
            <span className="p16-car__shelf">
              {state.shelf.map((weight) => (
                <i key={weight} style={{ "--lb": WEIGHT_LB[weight] } as CSSProperties}>
                  {WEIGHT_LB[weight]}
                </i>
              ))}
            </span>
          </button>
        </div>

        <button
          type="button"
          className={`tk-ctl p16-rope${nudged.includes("rope") ? " tk-nudge" : ""}`}
          data-ctl="rope"
          data-wheel="off"
          aria-label="Pull the hoist rope"
          disabled={state.status !== "open"}
          onClick={() => {
            carry.release();
            dispatch({ type: "pull_rope" });
          }}
        >
          {/* Keyed by pull count so every tug replays the animation without remounting the button. */}
          <span key={state.pulls} className={`p16-rope__pull${state.pulls > 0 ? " is-tugged" : ""}`}>
            <span className="p16-rope__line" />
            <span className="p16-rope__toggle" />
          </span>
        </button>

        <div className="p16-rack">
          <Plate className="p16-rack__plate">Iron</Plate>
          {WEIGHT_IDS.map(weightButton)}
        </div>

        {amateur ? (
          <Plate tone="enamel" className="p16-scale">
            Shelf {load} lb · balances at {BALANCE_LB} lb
          </Plate>
        ) : (
          <Plate tone="bakelite" className="p16-scale">
            Car {CAR_LB} · Counterweight {COUNTERWEIGHT_LB}
          </Plate>
        )}
      </div>
    </PuzzleBoard>
  );
}
