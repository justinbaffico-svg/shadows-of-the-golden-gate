import {
  useRef,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import type { PuzzleComponentProps } from "../../types.js";
import {
  Gauge,
  Lamp,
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
  FUSE_RATING,
  LOADS,
  LOAD_IDS,
  RISER_NAME,
  SUPPLY_VOLTS,
  cycledThrow,
  fuseBoxLogic,
  isBlown,
  isEnergised,
  isMotorBraked,
  loadAmps,
  nudgedThrow,
  riserAmps,
  riserDemandAmps,
  riserFuse,
  riserHolds,
  suggestedControls,
  type FuseBoxState,
  type FuseId,
  type LoadId,
  type RiserId,
  type SocketId,
  type Throw,
} from "./logic.js";
import "./styles.css";

/**
 * Puzzle 01 — Victorian Knob-and-Tube Fuse & Knife-Switch Box (Act I, cellar workshop).
 *
 * A slate switchboard in an oak case: two Weston ammeters, two porcelain riser fuse blocks, five
 * double-throw copper knife switches between a pair of copper bus bars, and a rack of spare
 * glass plug fuses.
 *
 *   Amateur — the ammeters are live and each cloth tag carries its amperage.
 *   Master  — the ammeters are dead and the tags give watts only: work it out with I = P / V.
 */

const RISER_PURPOSE: Readonly<Record<RiserId, string>> = { a: "Upper bus", b: "Lower bus" };
const RACK: readonly SocketId[] = ["rack_1", "rack_2", "rack_3", "rack_4"];
const SWIPE_PX = 14;

function formatWatts(watts: number): string {
  return `${watts.toLocaleString("en-US")} W`;
}

/** A glass plug fuse seen face-on: threaded brass shell, mica window, fusible link. */
function FuseArt({ fuse, blown }: { readonly fuse: FuseId; readonly blown: boolean }) {
  const rating = FUSE_RATING[fuse];
  return (
    <svg viewBox="0 0 60 60" className="p01-fuse-art" aria-hidden="true">
      <circle cx="30" cy="30" r="28" className="p01-fuse-art__shell" />
      <circle cx="30" cy="30" r="24.5" className="p01-fuse-art__thread" />
      {/* Mica window over the stamped rating disc; the fusible link shows in the lower slot. */}
      <circle cx="30" cy="30" r="20.5" className={`p01-fuse-art__glass${blown ? " is-blown" : ""}`} />
      <text x="30" y="31" textAnchor="middle" className="p01-fuse-art__amps">
        {rating}
      </text>
      <rect x="15.5" y="35.5" width="29" height="8.5" rx="4.25" className="p01-fuse-art__slot" />
      {blown ? (
        <>
          <path d="M18.5 40 L24 38.6" className="p01-fuse-art__link" />
          <path d="M36 41.2 L41.5 40" className="p01-fuse-art__link" />
          <ellipse cx="30" cy="38" rx="15" ry="9" className="p01-fuse-art__soot" />
        </>
      ) : (
        <path d="M18.5 40 Q24 36.4 30 40 T41.5 40" className="p01-fuse-art__link" />
      )}
      <path d="M15.5 21 A17 17 0 0 1 35 13.6" className="p01-fuse-art__glint" />
    </svg>
  );
}

function ThrowLabel(position: Throw): string {
  return position === "off" ? "open" : `on ${RISER_NAME[position]}`;
}

export default function VictorianFuseBox(props: PuzzleComponentProps) {
  const { definition, inputModality, sleuthMode, hintSignal } = props;
  const rootRef = useRef<HTMLDivElement>(null);
  const { state, dispatch, stateRef, caption } = usePuzzleMachine(fuseBoxLogic, props, {
    intro: "Six glass fuses, five knife switches, two risers. Close every circuit without blowing a fuse.",
  });
  const amateur = sleuthMode === "amateur";
  const hinting = useSignalPulse(hintSignal) && amateur;
  const nudged = hinting ? suggestedControls(state) : [];

  useAutoFocus(rootRef);
  useRotate(rootRef, (direction, ctl) => {
    if (!ctl) return;
    const [kind, id] = ctl.split(":");
    if (kind === "socket") {
      dispatch({ type: "cycle_fuse", socket: id as SocketId, direction });
    } else if (kind === "switch") {
      const load = id as LoadId;
      // L1 raises the blade toward Riser A. R1 lowers it toward Riser B.
      dispatch({ type: "throw", load, to: nudgedThrow(stateRef.current.throws[load], direction) });
    }
  });

  const swipe = useRef<{ pointerId: number; y: number; done: boolean } | null>(null);
  const swiped = useRef(false);

  const switchHandlers = (load: LoadId) => ({
    onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (event.button !== 0) return;
      swiped.current = false;
      swipe.current = { pointerId: event.pointerId, y: event.clientY, done: false };
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Synthetic pointers cannot be captured.
      }
    },
    onPointerMove: (event: ReactPointerEvent<HTMLButtonElement>) => {
      const gesture = swipe.current;
      if (!gesture || gesture.done || gesture.pointerId !== event.pointerId) return;
      const dy = event.clientY - gesture.y;
      if (Math.abs(dy) < SWIPE_PX) return;
      gesture.done = true;
      swiped.current = true;
      dispatch({ type: "throw", load, to: nudgedThrow(stateRef.current.throws[load], dy < 0 ? -1 : 1) });
    },
    onPointerUp: () => {
      swipe.current = null;
    },
    onPointerCancel: () => {
      swipe.current = null;
    },
    onClick: (event: ReactMouseEvent<HTMLButtonElement>) => {
      if (swiped.current) {
        swiped.current = false;
        return;
      }
      // Read the live state, not this render's: two presses can land before a re-render.
      const current = stateRef.current.throws[load];
      if (event.detail === 0) {
        dispatch({ type: "throw", load, to: cycledThrow(current) });
        return;
      }
      const rect = event.currentTarget.getBoundingClientRect();
      const upper = event.clientY < rect.top + rect.height / 2;
      dispatch({ type: "throw", load, to: nudgedThrow(current, upper ? -1 : 1) });
    },
  });

  const socketButton = (socket: SocketId, extraClass: string, autoFocus = false) => {
    const fuse = state.sockets[socket];
    const blown = isBlown(state, fuse);
    const selected = state.selected === socket;
    const ctl = `socket:${socket}`;
    const place = socket === "riser_a" ? RISER_NAME.a : socket === "riser_b" ? RISER_NAME.b : "Spare rack";
    return (
      <button
        key={socket}
        type="button"
        className={`tk-ctl p01-socket ${extraClass}${selected ? " is-selected" : ""}${nudged.includes(ctl) ? " tk-nudge" : ""}`}
        data-ctl={ctl}
        data-autofocus={autoFocus ? "" : undefined}
        aria-pressed={selected}
        aria-label={`${place} fuse socket: ${FUSE_RATING[fuse]} amp fuse${blown ? ", blown" : ""}`}
        onClick={() => dispatch({ type: "tap_socket", socket })}
      >
        <span className="p01-socket__well" />
        <span className="p01-socket__fuse">
          <FuseArt fuse={fuse} blown={blown} />
        </span>
      </button>
    );
  };

  const riserBlock = (riser: RiserId) => {
    const fuse = riserFuse(state, riser);
    const rating = FUSE_RATING[fuse];
    const holds = riserHolds(state, riser);
    const amps = riserAmps(state, riser);
    return (
      <div className={`p01-riser p01-riser--${riser}`}>
        <Gauge
          className="p01-riser__meter"
          value={amps}
          min={0}
          max={40}
          legend="AMPERES"
          majors={[0, 10, 20, 30, 40]}
          minorCount={20}
          zones={
            amateur
              ? [
                  { from: 0, to: rating, tone: "good" },
                  { from: rating, to: 40, tone: "danger" },
                ]
              : []
          }
          dead={!amateur}
          ariaValueText={amateur ? `${amps.toFixed(0)} amperes` : undefined}
        />
        {socketButton(riser === "a" ? "riser_a" : "riser_b", "p01-socket--riser", riser === "a")}
        <div className="p01-riser__plates">
          <Plate>{RISER_NAME[riser]}</Plate>
          <span className="p01-riser__sub">{RISER_PURPOSE[riser]}</span>
          {amateur && (
            <Plate tone="enamel" className="p01-riser__readout">
              {holds ? `${riserDemandAmps(state, riser).toFixed(0)} A of ${rating} A` : "Fuse blown"}
            </Plate>
          )}
        </div>
      </div>
    );
  };

  const busLive = (riser: RiserId) => riserHolds(state, riser) && riserDemandAmps(state, riser) > 0;

  return (
    <PuzzleBoard
      ref={rootRef}
      label="Victorian fuse and knife-switch panel"
      definition={definition}
      modality={inputModality}
      caption={caption}
      status={state.status}
      skin="slate"
      className="p01"
      controlsNote={
        inputModality === "mouse_keyboard"
          ? "Click the top or bottom of a switch, or use [ and ] on a focused one."
          : undefined
      }
    >
      <Screws />

      <div className="p01-top">
        {riserBlock("a")}
        <div className="p01-card">
          <Plate tone="enamel" className="p01-card__head">
            {SUPPLY_VOLTS} Volt Service
          </Plate>
          <p className="p01-card__rule">
            House relay latches when all five circuits are closed and both risers hold.
          </p>
          <Tag className="p01-card__note">
            I = P ÷ V
            <br />
            parallel loads add
          </Tag>
        </div>
        {riserBlock("b")}
      </div>

      <div className="p01-bank">
        <div className={`p01-bus p01-bus--a${busLive("a") ? " is-live" : ""}`} aria-hidden="true">
          <span>A</span>
        </div>
        <div className={`p01-bus p01-bus--b${busLive("b") ? " is-live" : ""}`} aria-hidden="true">
          <span>B</span>
        </div>

        {LOAD_IDS.map((load, index) => {
          const position = state.throws[load];
          const live = isEnergised(state, load);
          const braked = load === "motor" && isMotorBraked(state);
          const ctl = `switch:${load}`;
          const spec = LOADS[load];
          return (
            <div
              key={load}
              className="p01-unit"
              style={{ "--col": index + 1, "--tilt": `${index % 2 === 0 ? -1.6 : 1.4}deg` } as CSSProperties}
            >
              <Lamp
                on={live}
                tone={braked ? "red" : "amber"}
                blink={braked}
                label={spec.name}
                className="p01-unit__lamp"
              />
              <button
                type="button"
                className={`tk-ctl p01-switch is-${position}${nudged.includes(ctl) ? " tk-nudge" : ""}`}
                data-ctl={ctl}
                data-wheel="off"
                aria-label={`${spec.name} knife switch: ${ThrowLabel(position)}`}
                {...switchHandlers(load)}
              >
                <svg viewBox="0 0 60 120" preserveAspectRatio="none" className="p01-switch__art" aria-hidden="true">
                  <rect x="9" y="4" width="42" height="112" rx="7" className="p01-switch__base" />
                  <rect x="12" y="7" width="36" height="5" rx="2.5" className="p01-switch__base-glint" />
                  {/* Jaws: copper spring clips the blade seats into. */}
                  <g className="p01-switch__jaw">
                    <rect x="22" y="12" width="5" height="14" rx="1.5" />
                    <rect x="33" y="12" width="5" height="14" rx="1.5" />
                    <rect x="22" y="94" width="5" height="14" rx="1.5" />
                    <rect x="33" y="94" width="5" height="14" rx="1.5" />
                  </g>
                  <circle cx="30" cy="60" r="7" className="p01-switch__hinge" />
                  <g className="p01-switch__blade">
                    <rect x="27" y="14" width="6" height="48" rx="1.5" className="p01-switch__copper" />
                    <rect x="28.2" y="16" width="1.4" height="44" className="p01-switch__copper-glint" />
                    <rect x="17" y="27" width="26" height="11" rx="5.5" className="p01-switch__grip" />
                    <rect x="20" y="29" width="20" height="2.4" rx="1.2" className="p01-switch__grip-glint" />
                  </g>
                  <circle cx="30" cy="60" r="2.6" className="p01-switch__pin" />
                </svg>
              </button>
              <Tag className="p01-unit__tag">
                <strong>{spec.name}</strong>
                <br />
                {formatWatts(spec.watts)}
                {amateur && (
                  <>
                    {" "}
                    <span className="p01-unit__amps">= {loadAmps(load).toFixed(0)} A</span>
                  </>
                )}
                {spec.note && (
                  <>
                    <br />
                    <em>{spec.note}</em>
                  </>
                )}
              </Tag>
            </div>
          );
        })}
      </div>

      <div className="p01-rack">
        <Plate className="p01-rack__plate">Spare Fuses</Plate>
        <div className="p01-rack__grid">{RACK.map((socket) => socketButton(socket, "p01-socket--rack"))}</div>
      </div>
    </PuzzleBoard>
  );
}

export type { FuseBoxState };
