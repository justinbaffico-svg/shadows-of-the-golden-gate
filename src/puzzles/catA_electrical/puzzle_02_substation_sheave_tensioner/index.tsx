import { useEffect, useRef, type CSSProperties } from "react";
import type { PuzzleComponentProps } from "../../types.js";
import {
  Gauge,
  Knob,
  Plate,
  PuzzleBoard,
  Screws,
  Tag,
  useAutoFocus,
  usePuzzleMachine,
  useRotate,
  useSignalPulse,
} from "../kit/index.js";
import {
  COUNTERWEIGHT_MIN_LBS,
  COUNTERWEIGHT_STEP_LBS,
  FEEDER_IDS,
  GROUND_WIRE,
  PULLEY_IDS,
  PULLEY_RATIO,
  RELAYS,
  TARGET_TENSION_LBS,
  busLoadAmps,
  isBusLive,
  isRelayLive,
  pulleyContributionLbs,
  relayBoardOrder,
  slipReason,
  substationLogic,
  suggestedControls,
  tensionLbs,
  type PulleyId,
  type RelayId,
  type SubstationState,
} from "./logic.js";
import "./styles.css";

/**
 * Puzzle 02 — 600V DC Cable Car Substation & Spinning Sheave Tensioner (Act II, cable vault).
 *
 * Left: a marble 600V switchboard — copper busbar, traction ammeter, three feeder breaker
 * relays and the main disconnect on one interlock bar. Right: the sheave pit behind a lock-out
 * gate — five grooved idlers, the haulage rope, a hydraulic counterweight and the sheave clutch.
 *
 *   Amateur — live copper glows red and dead copper green; relays carry plain names; the
 *             tension gauge has a green band, a numeric plate and per-idler contribution plates.
 *   Master  — bare copper, relays labelled by schematic wire number only (and mounted out of
 *             order), idlers stamped with mechanical ratios: trace the schematic and compute.
 *
 * Hazard: opening the main disconnect while a feeder still carries load draws the 600V arc.
 */

const ROPE_BASE_Y = 27;
const ROPE_TOP_Y = 10.4;

function formatLbs(lbs: number): string {
  return lbs.toLocaleString("en-US");
}

function ropePath(pulleys: SubstationState["pulleys"]): string {
  let d = `M 0 ${ROPE_BASE_Y}`;
  PULLEY_IDS.forEach((pulley, index) => {
    if (!pulleys[pulley]) return;
    const x = 10 + 20 * index;
    d +=
      ` L ${x - 10} ${ROPE_BASE_Y}` +
      ` C ${x - 8.4} ${ROPE_BASE_Y} ${x - 9} ${ROPE_TOP_Y} ${x} ${ROPE_TOP_Y}` +
      ` C ${x + 9} ${ROPE_TOP_Y} ${x + 8.4} ${ROPE_BASE_Y} ${x + 10} ${ROPE_BASE_Y}`;
  });
  return `${d} L 100 ${ROPE_BASE_Y}`;
}

/** A knife-blade breaker relay: slate base, copper jaw and blade, bakelite grip. */
function RelayArt() {
  return (
    <svg viewBox="0 0 60 100" className="p02-relay__art" aria-hidden="true">
      <rect x="8" y="4" width="44" height="92" rx="5" className="p02-relay__base" />
      <rect x="11" y="7" width="38" height="3.5" rx="1.75" className="p02-relay__base-glint" />
      <g className="p02-relay__jaw">
        <rect x="21" y="13" width="5.5" height="15" rx="1.5" />
        <rect x="33.5" y="13" width="5.5" height="15" rx="1.5" />
      </g>
      <circle cx="30" cy="78" r="8" className="p02-relay__hinge" />
      <g className="p02-relay__blade">
        <rect x="26.6" y="15" width="6.8" height="64" rx="1.6" className="p02-relay__copper" />
        <rect x="28" y="18" width="1.4" height="56" className="p02-relay__copper-glint" />
        <rect x="15" y="5" width="30" height="13" rx="6.5" className="p02-relay__grip" />
        <rect x="19" y="7.4" width="22" height="2.6" rx="1.3" className="p02-relay__grip-glint" />
      </g>
      <circle cx="30" cy="78" r="2.8" className="p02-relay__pin" />
    </svg>
  );
}

/** A grooved cast-iron idler pulley, face-on. */
function IdlerArt() {
  return (
    <svg viewBox="0 0 40 40" className="p02-idler__art" aria-hidden="true">
      <circle cx="20" cy="20" r="19" className="p02-idler__rim" />
      <circle cx="20" cy="20" r="16.2" className="p02-idler__groove" />
      <circle cx="20" cy="20" r="13.6" className="p02-idler__web" />
      {[0, 72, 144, 216, 288].map((angle) => (
        <rect key={angle} x="18.4" y="6.6" width="3.2" height="13.4" rx="1.2" className="p02-idler__spoke" transform={`rotate(${angle} 20 20)`} />
      ))}
      <circle cx="20" cy="20" r="5" className="p02-idler__hub" />
      <circle cx="20" cy="20" r="1.8" className="p02-idler__pin" />
      <path d="M8 11 A15 15 0 0 1 20 5" className="p02-idler__glint" />
    </svg>
  );
}

export default function SubstationSheaveTensioner(props: PuzzleComponentProps) {
  const { definition, inputModality, sleuthMode, hintSignal } = props;
  const rootRef = useRef<HTMLDivElement>(null);
  const { state, dispatch, caption } = usePuzzleMachine(substationLogic, props, {
    intro: "600 volts on the bus. Drop the feeder load before you touch the main disconnect.",
    solvedDelayMs: 2400,
  });
  const amateur = sleuthMode === "amateur";
  const hinting = useSignalPulse(hintSignal) && amateur;
  const nudged = hinting ? suggestedControls(state) : [];
  const isolating = state.stage === "isolate";
  const solved = state.status === "solved";
  const failed = state.status === "failed";
  const order = relayBoardOrder(state.mode);

  useAutoFocus(rootRef);

  // Opening the gate disables the relays, which drops DOM focus: hand it to the first idler.
  const stage = state.stage;
  useEffect(() => {
    if (stage !== "tension") return;
    rootRef.current?.querySelector<HTMLElement>('[data-ctl="pulley:A"]')?.focus({ preventScroll: true });
  }, [stage]);

  useRotate(rootRef, (direction, ctl) => {
    const [kind, id] = (ctl ?? "").split(":");
    if (kind === "relay") {
      // L1 pulls a blade open, R1 pushes it home.
      const relay = id as RelayId;
      if ((direction === -1) === state.relays[relay]) dispatch({ type: "relay", relay });
    } else if (kind === "pulley") {
      const pulley = id as PulleyId;
      if ((direction === 1) !== state.pulleys[pulley]) dispatch({ type: "pulley", pulley });
    } else if (!isolating) {
      dispatch({ type: "trim", direction });
    }
  });

  const tension = tensionLbs(state);
  const slip = slipReason(state);
  const load = busLoadAmps(state);
  const busLive = isBusLive(state);
  const tone = (live: boolean) => (amateur ? (live ? " is-live" : " is-dead") : "");
  const rattle = (ctl: string) => (state.lastRefused === ctl ? state.refusals : 0);
  const mainColumn = order.indexOf("main");
  const rope = ropePath(state.pulleys);

  return (
    <PuzzleBoard
      ref={rootRef}
      label="600 volt substation switchboard and sheave pit"
      definition={definition}
      modality={inputModality}
      caption={caption}
      status={state.status}
      skin="slate"
      className={`p02${solved ? " is-running" : ""}`}
      controlsNote={
        inputModality === "mouse_keyboard" ? "[ pulls a focused blade open, ] closes it; scroll the handwheel." : undefined
      }
    >
      <Screws />

      {/* ------------------------------------------------ 600V switchboard */}
      <section className="p02-board" aria-label="600 volt switchboard">
        <div className="p02-board__top">
          <Gauge
            className="p02-board__meter"
            value={load}
            min={0}
            max={600}
            legend="AMPERES D.C."
            majors={[0, 200, 400, 600]}
            minorCount={12}
            zones={amateur ? [{ from: 0, to: 20, tone: "good" }, { from: 20, to: 600, tone: "danger" }] : []}
            ariaValueText={`${load} amperes`}
          />
          <div className="p02-board__warn">
            <Plate tone="enamel" className="p02-danger">
              Danger · 600 Volts
            </Plate>
            {amateur ? (
              <p className="p02-rule">
                Drop every feeder before the main. Interlock bar trips I, then II, then III.
              </p>
            ) : (
              <p className="p02-rule">Relays remounted 1954. Refer to schematic.</p>
            )}
          </div>
        </div>

        <div className="p02-bank" style={{ "--cols": order.length } as CSSProperties}>
          <div className={`p02-bus${tone(busLive)}`} aria-hidden="true" />
          {order.map((relay) => {
            const spec = RELAYS[relay];
            const closed = state.relays[relay];
            const isMain = relay === "main";
            const ctl = `relay:${relay}`;
            // The main's lower terminal is the incoming feed from the rotary: always live.
            const loadSideLive = isMain ? true : isRelayLive(state, relay);
            const name = amateur ? spec.name : `Relay ${spec.wire}`;
            return (
              <div key={relay} className="p02-cell">
                <span className={`p02-stub p02-stub--top${tone(busLive)}`} aria-hidden="true" />
                <button
                  type="button"
                  className={`tk-ctl p02-relay ${closed ? "is-closed" : "is-open"}${amateur && isMain ? " is-main" : ""}${
                    nudged.includes(ctl) ? " tk-nudge" : ""
                  }`}
                  data-ctl={ctl}
                  data-wheel="off"
                  data-autofocus={relay === order[0] ? "" : undefined}
                  disabled={!isolating || failed}
                  aria-pressed={closed}
                  aria-label={`${name}: ${closed ? "closed" : "open"}${
                    !isMain && amateur ? `, ${closed && busLive ? spec.amps : 0} amperes` : ""
                  }`}
                  onClick={() => dispatch({ type: "relay", relay })}
                >
                  <span key={rattle(ctl)} className={rattle(ctl) ? "p02-rattle" : undefined}>
                    <RelayArt />
                  </span>
                </button>
                <span className={`p02-stub p02-stub--bottom${tone(loadSideLive)}`} aria-hidden="true" />
                <Plate tone={amateur && isMain ? "enamel" : "brass"} className="p02-cell__plate">
                  {amateur ? (isMain ? "Main" : spec.name) : spec.wire}
                </Plate>
                {!isolating && <span className="p02-lockout" aria-hidden="true" />}
              </div>
            );
          })}
          <span className="p02-interlock" aria-hidden="true" />
        </div>

        {amateur ? (
          <div className="p02-legend" aria-hidden="true">
            <span className="p02-legend__chip is-live" /> live copper
            <span className="p02-legend__chip is-dead" /> de-energised
          </div>
        ) : (
          <div className="p02-schematic" role="note" aria-label="Substation schematic card">
            <strong>{RELAYS.main.wire}</strong> 600V traction main, from rotary
            <br />
            {FEEDER_IDS.map((feeder, index) => (
              <span key={feeder}>
                {index === FEEDER_IDS.length - 1 ? "└" : "├"} <strong>{RELAYS[feeder].wire}</strong> feeder{" "}
                {["I", "II", "III"][index]} · {RELAYS[feeder].amps} A
                <br />
              </span>
            ))}
            <strong>{GROUND_WIRE}</strong> rail return, never broken
            <br />
            <em>Interlock bar: I, II, III. Main last, on a dead bus.</em>
          </div>
        )}
      </section>

      {/* ------------------------------------------------------ Sheave pit */}
      <section className={`p02-pit${isolating ? " is-locked" : ""}`} aria-label="Sheave pit">
        <div className="p02-conduit" aria-hidden="true">
          <span className={`p02-tap${isolating ? "" : " is-visible"}${solved ? " is-found" : ""}`}>
            <i className="p02-tap__led" />
            <i className="p02-tap__aerial" />
          </span>
          {solved && <Tag className="p02-tap__tag">not on the schematic</Tag>}
        </div>
        <Plate className="p02-pit__title">Sheave Pit · 1¼ in. Haulage Rope</Plate>

        <div className="p02-run">
          <svg viewBox="0 0 100 50" className="p02-rope" preserveAspectRatio="none" aria-hidden="true">
            <path d={rope} className="p02-rope__shadow" />
            <path d={rope} className="p02-rope__core" />
            <path d={rope} className="p02-rope__lay" />
          </svg>
          {PULLEY_IDS.map((pulley) => {
            const engaged = state.pulleys[pulley];
            const ctl = `pulley:${pulley}`;
            return (
              <button
                key={pulley}
                type="button"
                className={`tk-ctl p02-idler ${engaged ? "is-engaged" : "is-clear"}${nudged.includes(ctl) ? " tk-nudge" : ""}`}
                data-ctl={ctl}
                data-wheel="off"
                disabled={isolating || solved}
                aria-pressed={engaged}
                aria-label={`Idler pulley ${pulley}: ${engaged ? "in the rope path" : "clear of the rope"}, ${
                  amateur
                    ? `adds ${formatLbs(pulleyContributionLbs(state, pulley))} pounds`
                    : `ratio ${PULLEY_RATIO[pulley]} to 1`
                }`}
                onClick={() => dispatch({ type: "pulley", pulley })}
              >
                <span className="p02-idler__arm" aria-hidden="true" />
                <span className="p02-idler__wheel">
                  <IdlerArt />
                </span>
                <span className="p02-idler__plate">
                  <b>{pulley}</b>
                  {amateur ? `+${formatLbs(pulleyContributionLbs(state, pulley))}` : `${PULLEY_RATIO[pulley]} : 1`}
                </span>
              </button>
            );
          })}
        </div>

        <div className="p02-rig">
          <div className="p02-weight">
            <Knob
              ctl="trim"
              label="Hydraulic counterweight handwheel"
              valueText={`${formatLbs(state.counterweightLbs)} pounds`}
              angle={((state.counterweightLbs - COUNTERWEIGHT_MIN_LBS) / COUNTERWEIGHT_STEP_LBS) * 22.5}
              onStep={(direction) => dispatch({ type: "trim", direction })}
              stepDeg={18}
              disabled={isolating || solved}
              className={`p02-handwheel${nudged.includes("trim") ? " tk-nudge" : ""}`}
            >
              <svg viewBox="0 0 60 60" aria-hidden="true">
                <circle cx="30" cy="30" r="26" className="p02-handwheel__rim" />
                <circle cx="30" cy="30" r="20.5" className="p02-handwheel__gap" />
                {[0, 60, 120].map((angle) => (
                  <rect key={angle} x="27.6" y="5" width="4.8" height="50" rx="2" className="p02-handwheel__spoke" transform={`rotate(${angle} 30 30)`} />
                ))}
                <circle cx="30" cy="30" r="7" className="p02-handwheel__hub" />
                <circle cx="30" cy="7.5" r="3.4" className="p02-handwheel__spinner" />
              </svg>
            </Knob>
            <div className="p02-weight__plates">
              <Plate>Counterweight</Plate>
              <Plate tone="enamel" className="p02-readout">
                {formatLbs(state.counterweightLbs)} lbs
              </Plate>
            </div>
          </div>

          <div className="p02-tension">
            <Gauge
              className="p02-tension__meter"
              value={tension / 1000}
              min={0}
              max={20}
              legend="ROPE LBS × 1000"
              majors={[0, 5, 10, 15, 20]}
              minorCount={20}
              zones={amateur ? [{ from: 14, to: 15, tone: "good" }] : []}
              jitter={!isolating && slip !== null}
              dead={isolating}
              ariaValueText={amateur && !isolating ? `${formatLbs(tension)} pounds` : undefined}
            />
            {amateur && (
              <Plate tone="enamel" className="p02-readout">
                {isolating ? "— lbs" : `${formatLbs(tension)} of ${formatLbs(TARGET_TENSION_LBS)}`}
              </Plate>
            )}
            {!amateur && <Plate className="p02-target">Grip holds at {formatLbs(TARGET_TENSION_LBS)}</Plate>}
          </div>

          <button
            type="button"
            className={`tk-ctl p02-clutch${nudged.includes("clutch") ? " tk-nudge" : ""}`}
            data-ctl="clutch"
            data-wheel="off"
            disabled={isolating || solved}
            aria-label="Sheave clutch lever: throw to test the rope"
            onClick={() => dispatch({ type: "clutch" })}
          >
            <span key={rattle("clutch")} className={`p02-clutch__body${rattle("clutch") ? " p02-rattle" : ""}`}>
              <svg viewBox="0 0 70 70" aria-hidden="true">
                <g className="p02-sheave">
                  <circle cx="35" cy="38" r="27" className="p02-idler__rim" />
                  <circle cx="35" cy="38" r="23" className="p02-idler__groove" />
                  <circle cx="35" cy="38" r="19.5" className="p02-idler__web" />
                  {[0, 45, 90, 135].map((angle) => (
                    <rect key={angle} x="33" y="19" width="4" height="38" rx="1.5" className="p02-idler__spoke" transform={`rotate(${angle} 35 38)`} />
                  ))}
                  <circle cx="35" cy="38" r="6.5" className="p02-idler__hub" />
                </g>
                <g className="p02-clutch__lever">
                  <rect x="33" y="6" width="4" height="34" rx="2" className="p02-clutch__rod" />
                  <circle cx="35" cy="7" r="5.6" className="p02-clutch__knob" />
                </g>
              </svg>
            </span>
            <Plate className="p02-clutch__plate">Clutch</Plate>
          </button>
        </div>

        {isolating && (
          <div className="p02-gate" aria-hidden="true">
            <Plate tone="enamel" className="p02-gate__plate">
              Locked Out · Bus Live
            </Plate>
          </div>
        )}
      </section>

      {failed && (
        <div
          className="tk-arc-flash"
          style={{ "--arc-x": `${4 + (38 * (mainColumn + 0.5)) / order.length}%`, "--arc-y": "48%" } as CSSProperties}
        />
      )}
    </PuzzleBoard>
  );
}
