import { useEffect, useRef, type CSSProperties } from "react";
import type { PuzzleComponentProps } from "../../types.js";
import {
  Knob,
  Lamp,
  Plate,
  PuzzleBoard,
  Screws,
  clamp,
  useAutoFocus,
  useCarry,
  usePuzzleMachine,
  useRotate,
  useSignalPulse,
} from "../../catA_electrical/kit/index.js";
import {
  CAM_TRAIN,
  GEAR_TEETH,
  ORACLE_PHASES,
  PRISM_TARGET_DEG,
  SPINDLE_NUMERALS,
  TOKENS,
  TOKEN_IDS,
  glintStrength,
  isPrismAligned,
  oracleLogic,
  suggestedControls,
  trayGears,
  type GearId,
  type OraclePhase,
  type OracleState,
} from "./logic.js";
import "./styles.css";

/**
 * Puzzle 18 — Hacked 1907 Cliff House Automaton, "The Golden Gate Oracle" (Wharf penny arcade).
 *
 * The left of the cabinet is the automaton behind its glass; the right is whatever the sleuth
 * has opened so far: the optical bench behind the eyes, the modern edge-AI board bolted over
 * the brass, and finally the 1907 cam train under the dropped apron.
 *
 *   Amateur — the infrared cone is drawn (and turns green on target), record years are tabbed
 *             on the chips, a notebook card recalls 17·11·23·13·19, tooth counts are engraved
 *             large, and a jammed train keeps the cams that were right.
 *   Master  — only a glint on the pinhole lens, bare records, no card, small engraving, and a
 *             jam throws every cam back to the tray.
 */

const STATION_LABEL: Readonly<Record<OraclePhase, string>> = {
  camera: "I · Eye",
  riddle: "II · Voice",
  clockwork: "III · Works",
};

/* Optical bench geometry, in the bench SVG's own units. */
const BENCH = { w: 200, h: 130 } as const;
const LED = { x: 52, y: 27 } as const;
const PINHOLE = { x: 148, y: 27 } as const;
const PRISM = { x: 100, y: 96 } as const;

/** Mirror-reflects the LED's beam off the prism face tilted `tilt` degrees from level. */
function reflectedRay(tilt: number): { readonly x: number; readonly y: number } {
  const length = Math.hypot(PRISM.x - LED.x, PRISM.y - LED.y);
  const dx = (PRISM.x - LED.x) / length;
  const dy = (PRISM.y - LED.y) / length;
  const radians = (tilt * Math.PI) / 180;
  const nx = Math.sin(radians);
  const ny = -Math.cos(radians);
  const dot = dx * nx + dy * ny;
  return { x: dx - 2 * dot * nx, y: dy - 2 * dot * ny };
}

/** A spur-gear outline with exactly `teeth` teeth, centred in a 60-unit box. */
function gearOutline(teeth: number): string {
  const outer = 16.5 + teeth * 0.46;
  const root = outer - 3.7;
  const step = (Math.PI * 2) / teeth;
  const point = (radius: number, angle: number) =>
    `${(30 + radius * Math.cos(angle)).toFixed(2)} ${(30 + radius * Math.sin(angle)).toFixed(2)}`;
  let path = "";
  for (let tooth = 0; tooth < teeth; tooth += 1) {
    const angle = tooth * step - Math.PI / 2;
    path +=
      `${tooth === 0 ? "M" : "L"}${point(root, angle - step * 0.5)} L${point(root, angle - step * 0.3)} ` +
      `L${point(outer, angle - step * 0.16)} L${point(outer, angle + step * 0.16)} L${point(root, angle + step * 0.3)} `;
  }
  return `${path}Z`;
}

function GearArt({ gear, bold }: { readonly gear: GearId; readonly bold: boolean }) {
  const teeth = GEAR_TEETH[gear];
  const web = (16.5 + teeth * 0.46 - 3.7) * 0.62;
  return (
    <svg viewBox="0 0 60 60" className="p18-gear-art" aria-hidden="true">
      <path d={gearOutline(teeth)} className="p18-gear-art__rim" />
      {Array.from({ length: 5 }, (_hole, hole) => {
        const angle = (hole * Math.PI * 2) / 5 - Math.PI / 2;
        return (
          <circle
            key={hole}
            cx={30 + web * Math.cos(angle)}
            cy={30 + web * Math.sin(angle)}
            r={web * 0.24}
            className="p18-gear-art__hole"
          />
        );
      })}
      <circle cx="30" cy="30" r="7.4" className="p18-gear-art__hub" />
      <path d="M17 17 A18.4 18.4 0 0 1 36 12.6" className="p18-gear-art__glint" />
      <text x="30" y={bold ? 33.4 : 32} textAnchor="middle" className={`p18-gear-art__count${bold ? " is-bold" : ""}`}>
        {teeth}
      </text>
    </svg>
  );
}

function stationState(state: OracleState, phase: OraclePhase): "done" | "live" | "wait" {
  if (state.status === "solved") return "done";
  const now = ORACLE_PHASES.indexOf(state.phase);
  const index = ORACLE_PHASES.indexOf(phase);
  return index < now ? "done" : index === now ? "live" : "wait";
}

export default function HackedGoldenGateOracle(props: PuzzleComponentProps) {
  const { definition, inputModality, sleuthMode, hintSignal, resolveText } = props;
  const rootRef = useRef<HTMLDivElement>(null);
  const oracleRef = useRef<SVGSVGElement>(null);
  const { state, dispatch, caption, say } = usePuzzleMachine(oracleLogic, props, {
    solvedDelayMs: 3200,
    intro: "Glass eyes follow you across the arcade. Somewhere behind them a red LED is counting faces.",
  });
  const amateur = sleuthMode === "amateur";
  const hinting = useSignalPulse(hintSignal) && amateur;
  const nudged = hinting ? suggestedControls(state) : [];
  const nudge = (ctl: string) => (nudged.includes(ctl) ? " tk-nudge" : "");
  const open = state.status === "open";

  useAutoFocus(rootRef);

  // Each lock swaps the controls on the bench, so hand focus to the new mechanism.
  const phaseSeen = useRef(state.phase);
  useEffect(() => {
    if (phaseSeen.current === state.phase) return;
    phaseSeen.current = state.phase;
    rootRef.current?.querySelector<HTMLElement>("[data-autofocus]:not(:disabled)")?.focus({ preventScroll: true });
  }, [state.phase]);

  // The automaton's eyes follow whatever the sleuth is pointing at or has focused.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const look = (clientX: number, clientY: number) => {
      const oracle = oracleRef.current;
      if (!oracle) return;
      const rect = oracle.getBoundingClientRect();
      const lx = clamp((clientX - (rect.left + rect.width / 2)) / Math.max(1, rect.width * 1.6), -1, 1);
      const ly = clamp((clientY - (rect.top + rect.height * 0.36)) / Math.max(1, rect.height * 0.7), -1, 1);
      oracle.style.setProperty("--lx", lx.toFixed(2));
      oracle.style.setProperty("--ly", ly.toFixed(2));
    };
    const onMove = (event: PointerEvent) => look(event.clientX, event.clientY);
    const onFocus = (event: FocusEvent) => {
      if (!(event.target instanceof HTMLElement)) return;
      const rect = event.target.getBoundingClientRect();
      look(rect.left + rect.width / 2, rect.top + rect.height / 2);
    };
    root.addEventListener("pointermove", onMove);
    root.addEventListener("focusin", onFocus);
    return () => {
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("focusin", onFocus);
    };
  }, []);

  useRotate(rootRef, (direction, ctl) => {
    // The prism is the only dial; L1 / R1 reach it from the clamp screw too.
    if (state.phase !== "camera") return;
    if (ctl === null || ctl === "prism" || ctl === "clamp") dispatch({ type: "turn_prism", direction });
  });

  const carry = useCarry<GearId>(rootRef, {
    canPick: (gear) => open && state.phase === "clockwork" && !state.spindles.includes(gear),
    onPlace: (gear, slot) => {
      if (slot.startsWith("spindle:")) dispatch({ type: "seat_gear", gear, spindle: Number(slot.slice(8)) });
    },
    onSlotTap: (slot) => {
      const spindle = Number(slot.slice(8));
      if (state.spindles[spindle]) dispatch({ type: "unseat_gear", spindle });
      else say("That spindle is bare. Lift a cam from the tray first.");
    },
  });

  /* ------------------------------------------------ Phase 1: optical bench */

  const bench = () => {
    const tilt = state.prismAngle - PRISM_TARGET_DEG;
    const ray = reflectedRay(tilt);
    const aligned = isPrismAligned(state);
    const reach = 150;
    const end = { x: PRISM.x + ray.x * reach, y: PRISM.y + ray.y * reach };
    // Where the thrown-back beam crosses the eye housing, if it gets there at all.
    const hitX = ray.y < -0.05 ? PRISM.x + ray.x * ((PINHOLE.y - PRISM.y) / ray.y) : null;
    const glint = glintStrength(state.prismAngle);
    return (
      <div className="p18-bench" key="camera">
        <div className="p18-bench__scene">
          <svg viewBox={`0 0 ${BENCH.w} ${BENCH.h}`} className="p18-bench__svg" aria-hidden="true">
            <rect x="18" y="8" width="164" height="38" rx="6" className="p18-bench__housing" />
            <rect x="22" y="11" width="156" height="3" rx="1.5" className="p18-bench__housing-glint" />
            <circle cx={LED.x} cy={LED.y} r="12" className="p18-bench__barrel" />
            <circle cx={LED.x} cy={LED.y} r="6.5" className="p18-bench__led" />
            <circle cx={PINHOLE.x} cy={PINHOLE.y} r="12" className="p18-bench__barrel" />
            <circle cx={PINHOLE.x} cy={PINHOLE.y} r="7.5" className="p18-bench__lens" />
            <circle cx={PINHOLE.x} cy={PINHOLE.y} r="1.6" className="p18-bench__pinhole" />
            <text x={LED.x} y="44" textAnchor="middle" className="p18-bench__engraving">
              IR LED
            </text>
            <text x={PINHOLE.x} y="44" textAnchor="middle" className="p18-bench__engraving">
              PINHOLE
            </text>
            <path d="M88 14 h24 M100 14 v-6" className="p18-bench__wire" />
            <rect x="72" y="104" width="56" height="14" rx="3" className="p18-bench__rail" />
            <rect x="60" y="116" width="80" height="8" rx="2" className="p18-bench__rail" />

            {amateur && (
              <g className={`p18-beam${aligned ? " is-aligned" : ""}`}>
                <path
                  d={`M${LED.x} ${LED.y} L${PRISM.x - 5} ${PRISM.y} L${PRISM.x + 5} ${PRISM.y} Z`}
                  className="p18-beam__cone"
                />
                <path
                  d={`M${PRISM.x} ${PRISM.y} L${(end.x - ray.y * 9).toFixed(1)} ${(end.y + ray.x * 9).toFixed(1)} L${(
                    end.x +
                    ray.y * 9
                  ).toFixed(1)} ${(end.y - ray.x * 9).toFixed(1)} Z`}
                  className="p18-beam__cone"
                />
                <line x1={LED.x} y1={LED.y} x2={PRISM.x} y2={PRISM.y} className="p18-beam__ray" />
                <line x1={PRISM.x} y1={PRISM.y} x2={end.x.toFixed(1)} y2={end.y.toFixed(1)} className="p18-beam__ray" />
                {hitX !== null && hitX > 10 && hitX < 190 && (
                  <g transform={`translate(${hitX.toFixed(1)} ${PINHOLE.y})`} className="p18-beam__hit">
                    <circle r="4.6" />
                    <path d="M-8 0 H8 M0 -8 V8" />
                  </g>
                )}
              </g>
            )}
            {/* The specular flare on the pinhole lens: all a Master sleuth gets. */}
            <g
              className="p18-glint"
              style={{ opacity: (amateur ? glint * 0.5 : glint * glint).toFixed(3) }}
              transform={`translate(${PINHOLE.x} ${PINHOLE.y}) scale(${(0.5 + glint * 0.9).toFixed(3)})`}
            >
              <circle r="6" />
              <path d="M-15 0 L0 -1.4 L15 0 L0 1.4 Z M0 -15 L1.4 0 L0 15 L-1.4 0 Z" />
            </g>
          </svg>

          <Knob
            ctl="prism"
            label="Beveled prism on its brass mount"
            valueText={
              amateur ? (aligned ? "beam on the pinhole" : "beam off the pinhole") : `glint ${Math.round(glint * 100)} percent`
            }
            angle={tilt}
            stepDeg={3}
            autoFocus
            disabled={!open}
            className={`p18-prism${nudge("prism")}`}
            style={{ left: `${(PRISM.x / BENCH.w) * 100}%`, top: `${(PRISM.y / BENCH.h) * 100}%` }}
            onStep={(direction) => dispatch({ type: "turn_prism", direction })}
          >
            <svg viewBox="0 0 60 60" className="p18-prism__art" aria-hidden="true">
              <path d="M5 30 L55 30 L30 55 Z" className="p18-prism__glass" />
              <path d="M12 33 L48 33 L30 51 Z" className="p18-prism__bevel" />
              <rect x="4" y="27.6" width="52" height="3.6" rx="1.2" className="p18-prism__mirror" />
              <path d="M9 28.6 H34" className="p18-prism__mirror-glint" />
              <circle cx="30" cy="30" r="2.2" className="p18-prism__pivot" />
            </svg>
          </Knob>

          <button
            type="button"
            className={`tk-ctl p18-clamp${nudge("clamp")}`}
            data-ctl="clamp"
            data-wheel="off"
            aria-label="Clamp the prism with the thumbscrew"
            disabled={!open}
            onClick={() => dispatch({ type: "clamp_prism" })}
          >
            <svg viewBox="0 0 60 60" aria-hidden="true">
              <path d="M8 22 Q16 10 27 22 L27 32 L33 32 L33 22 Q44 10 52 22 Q44 30 33 34 L27 34 Q16 30 8 22 Z" className="p18-clamp__wing" />
              <rect x="26" y="30" width="8" height="22" rx="1.5" className="p18-clamp__stem" />
              <path d="M26 36 h8 M26 40 h8 M26 44 h8 M26 48 h8" className="p18-clamp__thread" />
            </svg>
            <span>Clamp</span>
          </button>

          <div className="p18-bench__status">
            <Lamp on tone="red" blink label="Face-recognition LED" />
            <Plate tone="bakelite">Face-ID live</Plate>
          </div>
        </div>
      </div>
    );
  };

  /* --------------------------------------------- Phase 2: the gatekeeper */

  const riddle = () => (
    <div className="p18-pcb" key="riddle">
      <i className="p18-pcb__ribbon" aria-hidden="true" />
      <div className="p18-oled" role="note" aria-label="Gatekeeper screen">
        <span className="p18-oled__head">GATEKEEPER 0.9 · edge build · face-id: BLIND</span>
        <span>guardrail: i open for my maker. i never contradict my ground truth.</span>
        <span className="p18-oled__prompt">
          {state.refusals === 0
            ? "> present two records i hold as true"
            : `> ${state.refusals} pair${state.refusals === 1 ? "" : "s"} reconciled. present two records`}
          <i className="p18-oled__cursor" />
        </span>
      </div>
      <div className="p18-chips">
        {TOKEN_IDS.map((token, index) => {
          const spec = TOKENS[token];
          const picked = state.picked === token;
          return (
            <button
              key={token}
              type="button"
              className={`tk-ctl p18-chip${picked ? " is-picked" : ""}${nudge(`token:${token}`)}`}
              data-ctl={`token:${token}`}
              data-autofocus={index === 0 ? "" : undefined}
              data-wheel="off"
              aria-pressed={picked}
              disabled={!open}
              onClick={() => dispatch({ type: "pick_token", token })}
            >
              <span className="p18-chip__pins" aria-hidden="true" />
              {amateur && <b className="p18-chip__year">{spec.year}</b>}
              <span className="p18-chip__text">{resolveText(spec.record)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  /* ------------------------------------------- Phase 3: the 1907 cam train */

  const clockwork = () => {
    const tray = trayGears(state);
    const solved = state.status === "solved";
    return (
      <div className={`p18-works${solved ? " is-running" : ""}`} key="clockwork">
        <div className="p18-train">
          {state.spindles.map((gear, spindle) => {
            const ctl = `spindle:${spindle}`;
            const numeral = SPINDLE_NUMERALS[spindle] ?? "";
            return (
              <button
                key={spindle}
                type="button"
                className={`tk-ctl p18-spindle${gear ? " is-seated" : ""}${nudge(ctl)}`}
                data-ctl={ctl}
                data-wheel="off"
                style={{ "--spin": `${(gear ? 240 / GEAR_TEETH[gear] : 1).toFixed(2)}s`, "--dir": spindle % 2 === 0 ? "normal" : "reverse" } as CSSProperties}
                aria-label={`Spindle ${numeral}: ${gear ? `${GEAR_TEETH[gear]}-tooth cam` : "bare"}`}
                disabled={!open}
                {...carry.slotProps(ctl)}
              >
                <span className="p18-spindle__post" aria-hidden="true" />
                {gear && (
                  <span className="p18-spindle__gear" key={gear}>
                    <GearArt gear={gear} bold={amateur} />
                  </span>
                )}
                <span className="p18-spindle__numeral" aria-hidden="true">
                  {numeral}
                </span>
              </button>
            );
          })}
        </div>

        <div className="p18-tray">
          {tray.map((gear, index) => {
            const ctl = `gear:${gear}`;
            return (
              <button
                key={gear}
                type="button"
                className={`tk-ctl tk-piece p18-gear${nudge(ctl)}`}
                data-ctl={ctl}
                data-autofocus={index === 0 ? "" : undefined}
                data-wheel="off"
                aria-label={`${GEAR_TEETH[gear]}-tooth brass cam in the tray`}
                disabled={!open}
                {...carry.pieceProps(gear)}
              >
                <GearArt gear={gear} bold={amateur} />
              </button>
            );
          })}
          {tray.length === 0 && <span className="p18-tray__empty">tray empty</span>}
        </div>

        <div className="p18-works__foot">
          {amateur ? (
            <div className="p18-card" role="note" aria-label="Notebook card">
              <span className="p18-card__head">{resolveText("{{throwbackProtagonist.firstName}}'s setting, 1907")}</span>
              <span className="p18-card__ratio">
                {CAM_TRAIN.map((gear) => GEAR_TEETH[gear]).join(" · ")}
              </span>
              <span className="p18-card__foot">cams, spindle I to V</span>
            </div>
          ) : (
            <Plate tone="copper" className="p18-works__maker">
              Cams I – V · set 1907
            </Plate>
          )}
          <button
            type="button"
            className={`tk-ctl p18-crank${nudge("crank")}`}
            data-ctl="crank"
            data-wheel="off"
            aria-label="Turn the clockwork crank"
            disabled={!open}
            onClick={() => {
              carry.release();
              dispatch({ type: "crank" });
            }}
          >
            <span key={state.cranks} className={`p18-crank__arm${state.cranks > 0 ? " is-turned" : ""}`}>
              <svg viewBox="0 0 60 60" aria-hidden="true">
                <circle cx="30" cy="30" r="9" className="p18-crank__boss" />
                <rect x="27" y="6" width="6" height="26" rx="3" className="p18-crank__lever" />
                <circle cx="30" cy="8" r="6.4" className="p18-crank__knob" />
                <circle cx="30" cy="30" r="2.6" className="p18-crank__pin" />
              </svg>
            </span>
            <span className="p18-crank__label">Crank</span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <PuzzleBoard
      ref={rootRef}
      label="The Golden Gate Oracle fortune-teller cabinet"
      definition={definition}
      modality={inputModality}
      caption={caption}
      status={state.status}
      skin="mahogany"
      className="p18"
      controlsNote={
        inputModality === "mouse_keyboard"
          ? "Drag the prism round, tap either side of it, scroll, or use [ and ]. Drag cams onto spindles."
          : undefined
      }
      overlay={
        carry.ghost && carry.held ? (
          <div className="tk-ghost p18-ghost" style={{ left: carry.ghost.x, top: carry.ghost.y }}>
            <GearArt gear={carry.held} bold={amateur} />
          </div>
        ) : null
      }
    >
      <Screws />

      {/* ---------------------------------------------------- The automaton */}
      <div className="p18-cabinet">
        <Plate className="p18-cabinet__marquee">The Golden Gate Oracle</Plate>
        <div className="p18-window">
          <svg
            ref={oracleRef}
            viewBox="0 0 120 170"
            preserveAspectRatio="xMidYMid slice"
            className="p18-oracle"
            data-phase={state.status === "solved" ? "solved" : state.phase}
            role="img"
            aria-label="A turbaned clockwork fortune-teller behind glass"
          >
            <rect x="0" y="0" width="120" height="170" className="p18-oracle__night" />
            {[
              [18, 22],
              [98, 30],
              [30, 58],
              [104, 72],
              [12, 96],
              [86, 14],
            ].map(([x, y], star) => (
              <path key={star} d={`M${x} ${(y ?? 0) - 3} l1 2 l2 1 l-2 1 l-1 2 l-1 -2 l-2 -1 l2 -1 Z`} className="p18-oracle__star" />
            ))}
            {/* Robe and shoulders */}
            <path d="M8 170 Q10 112 44 104 L76 104 Q110 112 112 170 Z" className="p18-oracle__robe" />
            <path d="M44 104 L60 132 L76 104" className="p18-oracle__trim" />
            <path d="M60 132 V170" className="p18-oracle__trim" />
            <rect x="52" y="90" width="16" height="18" rx="4" className="p18-oracle__skin" />
            {/* Head */}
            <ellipse cx="60" cy="70" rx="21" ry="25" className="p18-oracle__skin" />
            <path d="M60 68 L57 80 H63" className="p18-oracle__line" />
            <path d="M44 84 Q52 79 60 84 Q68 79 76 84 Q68 90 60 86 Q52 90 44 84 Z" className="p18-oracle__moustache" />
            <path d="M52 91 Q60 95 68 91" className="p18-oracle__line" />
            <g className="p18-oracle__voice">
              <rect x="54" y="88.4" width="2" height="5" />
              <rect x="59" y="88.4" width="2" height="5" />
              <rect x="64" y="88.4" width="2" height="5" />
            </g>
            <path d="M41 58 Q47 54 53 57 M67 57 Q73 54 79 58" className="p18-oracle__line" />
            {/* Glass eyes */}
            <ellipse cx="48" cy="65" rx="6.6" ry="4.6" className="p18-oracle__eye" />
            <ellipse cx="72" cy="65" rx="6.6" ry="4.6" className="p18-oracle__eye" />
            <g className="p18-oracle__pupils">
              <circle cx="48" cy="65" r="3" className="p18-oracle__iris" />
              <circle cx="72" cy="65" r="3" className="p18-oracle__iris" />
              <circle cx="48" cy="65" r="1.3" className="p18-oracle__pupil" />
              <circle cx="72" cy="65" r="1.3" className="p18-oracle__pupil" />
            </g>
            <circle cx="79.4" cy="62.2" r="1.3" className="p18-oracle__led" />
            {/* Turban */}
            <path d="M36 56 Q30 30 60 26 Q90 30 84 56 Q72 44 60 50 Q48 44 36 56 Z" className="p18-oracle__turban" />
            <path d="M40 50 Q52 34 78 36 M44 54 Q58 40 82 46" className="p18-oracle__turban-fold" />
            <circle cx="60" cy="42" r="5" className="p18-oracle__jewel" />
            <path d="M60 37 Q56 22 62 12 Q66 22 60 37 Z" className="p18-oracle__plume" />
            {/* Hands and the dealing tray */}
            <ellipse cx="60" cy="146" rx="15" ry="13" className="p18-oracle__ball" />
            <path d="M52 140 Q56 134 62 137" className="p18-oracle__ball-glint" />
            <path d="M22 150 Q34 136 48 146 Q40 156 26 158 Z" className="p18-oracle__skin" />
            <path d="M98 150 Q86 136 72 146 Q80 156 94 158 Z" className="p18-oracle__skin p18-oracle__hand" />
            {/* Curtains and glass */}
            <path d="M0 0 H50 Q30 16 14 60 Q10 30 0 44 Z" className="p18-oracle__curtain" />
            <path d="M120 0 H70 Q90 16 106 60 Q110 30 120 44 Z" className="p18-oracle__curtain" />
            <path d="M0 0 H120 V10 Q60 22 0 10 Z" className="p18-oracle__pelmet" />
            <path d="M10 150 L60 14 L74 14 L24 150 Z" className="p18-oracle__glass" />
          </svg>
        </div>
        <div className="p18-cup" aria-hidden={state.status !== "solved"}>
          <span className="p18-cup__slot" />
          {state.status === "solved" && (
            <svg viewBox="0 0 60 40" className="p18-ring" role="img" aria-label="A heavy brass ring lies in the delivery cup">
              <ellipse cx="30" cy="24" rx="17" ry="10" className="p18-ring__band" />
              <ellipse cx="30" cy="24" rx="11" ry="5.6" className="p18-ring__bore" />
              <path d="M22 12 L30 6 L38 12 L30 17 Z" className="p18-ring__signet" />
              <path d="M16 21 Q22 14 30 14" className="p18-ring__glint" />
            </svg>
          )}
        </div>
      </div>

      {/* ------------------------------------------------------- The works */}
      <div className="p18-bay">
        <div className="p18-stations">
          {ORACLE_PHASES.map((phase) => {
            const status = stationState(state, phase);
            return (
              <span key={phase} className={`p18-station is-${status}`}>
                <Lamp
                  on={status !== "wait"}
                  tone={status === "done" ? "green" : "amber"}
                  blink={status === "live"}
                  label={`Lock ${STATION_LABEL[phase]}: ${status === "done" ? "open" : status === "live" ? "in hand" : "waiting"}`}
                />
                <Plate tone={status === "wait" ? "bakelite" : "brass"}>{STATION_LABEL[phase]}</Plate>
              </span>
            );
          })}
        </div>
        <div className="p18-panel">
          {state.phase === "camera" ? bench() : state.phase === "riddle" ? riddle() : clockwork()}
        </div>
      </div>
    </PuzzleBoard>
  );
}
