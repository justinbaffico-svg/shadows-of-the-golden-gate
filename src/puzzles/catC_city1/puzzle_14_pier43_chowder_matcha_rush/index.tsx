import { useRef, type ReactNode } from "react";
import type { PuzzleComponentProps } from "../../types.js";
import {
  Gauge,
  PuzzleBoard,
  useAutoFocus,
  usePuzzleMachine,
  useRotate,
  useTicker,
} from "../../catA_electrical/kit/index.js";
import {
  BURNT_MS,
  DARK_MS,
  RUSH_RULES,
  STREAK_TO_WIN,
  TOASTED_MS,
  WHISKS_NEEDED,
  chowderRushLogic,
  nextStation,
  ticketText,
  toastLevelAt,
  type Patron,
  type RushState,
  type StationId,
  type ToastLevel,
  type Tray,
} from "./logic.js";
import "./styles.css";

/**
 * Puzzle 14 — Pier 43 Sourdough Chowder & Startup Matcha Rush (repeatable chore, the Wharf).
 *
 * The counter at lunch rush: order slips clipped to a brass rail, the tray being built in the
 * middle, the dockside kitchen stations in one row and the startup drinks bar in the next.
 *
 *   Amateur — two patient tickets, single-modifier orders, and the next correct station shimmers.
 *   Master  — three brisk tickets, drink-plus-boule founder orders, no shimmer.
 */

const FOOD_ROW: readonly StationId[] = ["boule", "knife", "toaster", "chowder", "cioppino", "crab", "chives", "tabasco"];
const DRINK_ROW: readonly StationId[] = ["matcha", "whisk", "oat", "sweet", "cold_brew"];

const STATION_LABEL: Readonly<Record<StationId, string>> = {
  boule: "Boule bin",
  knife: "Hollow",
  toaster: "Toaster",
  chowder: "Chowder",
  cioppino: "Cioppino",
  crab: "Crab",
  chives: "Chives",
  tabasco: "Tabasco",
  matcha: "Matcha",
  whisk: "Whisk",
  oat: "Oat milk",
  sweet: "Syrup",
  cold_brew: "Nitro tap",
  trash: "Start over",
  serve: "Serve!",
};

const TOAST_WORD: Readonly<Record<ToastLevel, string>> = { 0: "pale", 1: "toasted", 2: "extra dark", 3: "burnt" };
const PATRON_LABEL: Readonly<Record<Patron, string>> = { dock: "Dock crew", founder: "Founder" };
const TICK_MS = 100;

/** A crabber's watch cap or a founder's hoodie, in a dozen strokes. */
function PatronArt({ who }: { readonly who: Patron }) {
  return (
    <svg viewBox="0 0 20 20" className={`p14-patron p14-patron--${who}`} aria-hidden="true">
      {who === "founder" && <path d="M2.5 20 Q2.5 5 10 3.2 Q17.5 5 17.5 20 Z" className="p14-patron__hood" />}
      <circle cx="10" cy="11" r="5.2" className="p14-patron__face" />
      {who === "dock" ? (
        <>
          <path d="M4.6 9.4 Q5 3 10 3 Q15 3 15.4 9.4 Z" className="p14-patron__cap" />
          <rect x="4.2" y="8.2" width="11.6" height="2.3" rx="1.1" className="p14-patron__cuff" />
          <path d="M6.6 14 Q10 18.4 13.4 14 Z" className="p14-patron__beard" />
        </>
      ) : (
        <>
          <rect x="6" y="9.6" width="3.4" height="2.4" rx="1" className="p14-patron__specs" />
          <rect x="10.6" y="9.6" width="3.4" height="2.4" rx="1" className="p14-patron__specs" />
          <path d="M9.4 10.6 H10.6" className="p14-patron__specs" />
        </>
      )}
    </svg>
  );
}

/** The tray being assembled, drawn layer by layer from the logic's tray state. */
function TrayArt({ tray, inOven }: { readonly tray: Tray; readonly inOven: boolean }) {
  const { boule, soup, crab, drink } = tray;
  const garnishY = crab > 0 ? 38 : 37;
  return (
    <svg viewBox="0 0 240 72" className="p14-tray" aria-hidden="true">
      <rect x="3" y="20" width="234" height="48" rx="9" className="p14-tray__base" />
      <rect x="9" y="25" width="222" height="37" rx="6" className="p14-tray__well" />
      <rect x="14" y="28" width="212" height="4" rx="2" className="p14-tray__glint" />

      {inOven && (
        <>
          <ellipse cx="82" cy="44" rx="36" ry="16" className="p14-tray__ghost" />
          <text x="82" y="47" textAnchor="middle" className="p14-tray__note">
            in the oven
          </text>
        </>
      )}

      {boule && (
        <g className={`p14-boule is-toast-${boule.toast}`}>
          <ellipse cx="82" cy="60" rx="38" ry="5" className="p14-shadow" />
          <ellipse cx="82" cy="43" rx="39" ry="19" className="p14-boule__crust" />
          <ellipse cx="74" cy="34" rx="20" ry="6" className="p14-boule__sheen" />
          {!boule.hollowed && (
            <path d="M58 40 q8 -9 16 0 M74 43 q8 -9 16 0 M90 40 q8 -9 16 0" className="p14-boule__score" />
          )}
          {boule.hollowed && (
            <ellipse cx="82" cy="38" rx="26" ry="10.5" className={`p14-boule__well${soup ? ` is-${soup}` : ""}`} />
          )}
          {soup && (
            <>
              <ellipse cx="74" cy="36" rx="9" ry="3" className="p14-soup__sheen" />
              {soup === "chowder" ? (
                <path d="M70 41 h4 M86 36 h4 M92 41 h3" className="p14-soup__clam" />
              ) : (
                <path d="M68 40 q3 -3 6 0 M88 37 q3 -3 6 0" className="p14-soup__shell" />
              )}
              <path d="M70 26 q-4 -6 0 -11 M82 24 q-4 -6 0 -12 M94 26 q-4 -6 0 -11" className="p14-steam" />
            </>
          )}
        </g>
      )}

      {crab > 0 && (
        <g className={`p14-crab${crab === 2 ? " is-cracked" : ""}`}>
          <ellipse cx="82" cy="46" rx="44" ry="16" className="p14-crab__plate" />
          <ellipse cx="82" cy="45" rx="35" ry="11.5" className="p14-crab__plate-well" />
          <path d="M66 42 L52 36 M66 46 L50 46 M67 50 L54 55 M98 42 L112 36 M98 46 L114 46 M97 50 L110 55" className="p14-crab__leg" />
          <ellipse cx={crab === 2 ? 55 : 60} cy="33" rx="7" ry="4.6" className="p14-crab__claw" />
          <ellipse cx={crab === 2 ? 109 : 104} cy="33" rx="7" ry="4.6" className="p14-crab__claw" />
          <ellipse cx="82" cy="43" rx="18" ry="11" className="p14-crab__shell" />
          <circle cx="76" cy="33.5" r="1.6" className="p14-crab__eye" />
          <circle cx="88" cy="33.5" r="1.6" className="p14-crab__eye" />
          {crab === 2 && <path d="M70 36 l5 5 l-4 4 l6 4 l-3 5 M92 37 l-4 6 l5 3 l-3 6" className="p14-crab__crack" />}
        </g>
      )}

      {tray.chives && (
        <path
          d={`M70 ${garnishY} l3 -2 M78 ${garnishY + 3} l3 1 M86 ${garnishY - 2} l2 2 M92 ${garnishY + 2} l3 -1 M82 ${garnishY + 5} l-3 1`}
          className="p14-chives"
        />
      )}
      {tray.tabasco && (
        <g className="p14-tabasco">
          <circle cx="73" cy={garnishY + 4} r="1.5" />
          <circle cx="84" cy={garnishY - 1} r="1.7" />
          <circle cx="91" cy={garnishY + 5} r="1.4" />
          <circle cx="79" cy={garnishY + 1} r="1.2" />
        </g>
      )}

      {drink?.base === "matcha" && (
        <g className="p14-matcha">
          <ellipse cx="184" cy="61" rx="24" ry="4" className="p14-shadow" />
          <path d="M158 36 Q160 60 172 60 H196 Q208 60 210 36 Z" className="p14-matcha__bowl" />
          <ellipse cx="184" cy="36" rx="26" ry="7" className="p14-matcha__rim" />
          <ellipse cx="184" cy="36.5" rx="22.5" ry="5.4" className={`p14-matcha__tea${drink.oat ? " is-oat" : ""}`} />
          {Array.from({ length: Math.min(drink.whisks, WHISKS_NEEDED) }, (_, index) => (
            <ellipse key={index} cx={174 + index * 10} cy={36 + (index % 2)} rx="5" ry="1.8" className="p14-matcha__froth" />
          ))}
        </g>
      )}
      {drink?.base === "cold_brew" && (
        <g className="p14-brew">
          <ellipse cx="184" cy="62" rx="16" ry="3.4" className="p14-shadow" />
          <path d="M170 12 L173 60 H195 L198 12 Z" className={`p14-brew__glass${drink.oat ? " is-oat" : ""}`} />
          <path d="M171 20 L172 12 H196 L197 20 Z" className="p14-brew__foam" />
          <path d="M177 24 v28 M184 26 v28 M191 24 v28" className="p14-brew__cascade" />
          <path d="M174 15 L176 56" className="p14-brew__glint" />
        </g>
      )}
      {drink?.oat && <path d="M176 35 q8 -5 16 0 q-8 5 -16 0" className="p14-oat-swirl" transform={drink.base === "cold_brew" ? "translate(0 -18)" : undefined} />}
      {drink &&
        Array.from({ length: drink.sweet }, (_, index) => (
          <path key={index} d={`M${218 + index * 9} 30 q4.5 7 0 10 q-4.5 -3 0 -10`} className="p14-syrup-drop" />
        ))}
    </svg>
  );
}

/** One 48 x 40 icon per station. `state` only matters to the toaster, whisk and syrup. */
function StationArt({ station, state }: { readonly station: StationId; readonly state: RushState }): ReactNode {
  switch (station) {
    case "boule":
      return (
        <>
          <path d="M6 20 H42 L38 37 H10 Z" className="p14-i-basket" />
          <path d="M9 26 H39 M11 32 H37" className="p14-i-weave" />
          <ellipse cx="18" cy="17" rx="10" ry="7" className="p14-i-loaf" />
          <ellipse cx="31" cy="15" rx="10" ry="7" className="p14-i-loaf" />
          <path d="M26 13 q5 -4 10 0" className="p14-i-score" />
        </>
      );
    case "knife":
      return (
        <>
          <path d="M5 30 L33 9 Q39 6 37 13 L12 33 Z" className="p14-i-blade" />
          <path d="M9 31 l2 -3 l2 2 l2 -3 l2 2 l2 -3 l2 2 l2 -3" className="p14-i-serration" />
          <rect x="32" y="3" width="13" height="6.5" rx="3" transform="rotate(-37 38 6)" className="p14-i-handle" />
        </>
      );
    case "toaster": {
      const ms = state.toasterMs;
      const level = ms === null ? 0 : toastLevelAt(ms);
      return (
        <>
          <rect x="4" y="5" width="40" height="30" rx="4" className="p14-i-oven" />
          <rect x="8" y="9" width="26" height="17" rx="2" className={`p14-i-window${ms !== null ? " is-hot" : ""}`} />
          {ms !== null && <ellipse cx="21" cy="19" rx="9.5" ry="5.5" className={`p14-i-toasting is-toast-${level}`} />}
          <circle cx="39.5" cy="13" r="2.6" className="p14-i-dial" />
          <circle cx="39.5" cy="22" r="2.6" className="p14-i-dial" />
          {/* Doneness bar: notches at toasted and extra dark, the end is charcoal. */}
          <rect x="8" y="29" width="32" height="3.4" rx="1.7" className="p14-i-track" />
          <rect
            x="8"
            y="29"
            width={ms === null ? 0 : Math.min(32, (ms / BURNT_MS) * 32)}
            height="3.4"
            rx="1.7"
            className={`p14-i-progress is-toast-${level}`}
          />
          <path
            d={`M${8 + (TOASTED_MS / BURNT_MS) * 32} 27.6 v6.2 M${8 + (DARK_MS / BURNT_MS) * 32} 27.6 v6.2`}
            className="p14-i-notch"
          />
        </>
      );
    }
    case "chowder":
    case "cioppino":
      return (
        <>
          <path d="M8 16 H40 V28 Q40 37 31 37 H17 Q8 37 8 28 Z" className={`p14-i-pot is-${station}`} />
          <ellipse cx="24" cy="16" rx="16" ry="4.5" className={`p14-i-soup is-${station}`} />
          <path d="M4 19 h4 M40 19 h4" className="p14-i-potear" />
          <path d="M30 15 L42 3" className="p14-i-ladle" />
          <path d="M17 10 q-3 -4 0 -8 M25 9 q-3 -4 0 -8" className="p14-steam" />
        </>
      );
    case "crab":
      return (
        <>
          <path d="M14 24 L5 20 M14 28 L4 29 M34 24 L43 20 M34 28 L44 29" className="p14-crab__leg" />
          <ellipse cx="9" cy="14" rx="5.5" ry="3.8" className="p14-crab__claw" />
          <ellipse cx="39" cy="14" rx="5.5" ry="3.8" className="p14-crab__claw" />
          <ellipse cx="24" cy="25" rx="12.5" ry="8.5" className="p14-crab__shell" />
          <circle cx="20" cy="17.5" r="1.4" className="p14-crab__eye" />
          <circle cx="28" cy="17.5" r="1.4" className="p14-crab__eye" />
          <rect x="29" y="2" width="12" height="6.5" rx="1.6" transform="rotate(24 35 5)" className="p14-i-mallet" />
          <path d="M34 8 L28 17" className="p14-i-ladle" />
        </>
      );
    case "chives":
      return (
        <>
          <path d="M14 36 L10 6 M19 36 L18 4 M24 36 L25 5 M29 36 L32 4 M34 36 L39 7" className="p14-i-chive" />
          <rect x="11" y="24" width="26" height="5" rx="2" className="p14-i-twine" />
        </>
      );
    case "tabasco":
      return (
        <>
          <rect x="20.5" y="2" width="7" height="6" rx="1" className="p14-i-cap" />
          <path d="M21 8 H27 V13 Q33 16 33 23 V35 Q33 38 30 38 H18 Q15 38 15 35 V23 Q15 16 21 13 Z" className="p14-i-hot" />
          <path d="M17 22 L24 18 L31 22 L24 31 Z" className="p14-i-hotlabel" />
        </>
      );
    case "matcha":
      return (
        <>
          <rect x="9" y="10" width="20" height="27" rx="3" className="p14-i-tin" />
          <rect x="9" y="10" width="20" height="6" rx="3" className="p14-i-tinlid" />
          <circle cx="19" cy="26" r="6" className="p14-i-tinseal" />
          <path d="M33 34 L44 8" className="p14-i-scoop" />
          <ellipse cx="33.5" cy="33" rx="3.6" ry="2.2" className="p14-i-powder" />
        </>
      );
    case "whisk": {
      const turns = state.tray.drink?.base === "matcha" ? state.tray.drink.whisks : 0;
      return (
        <g className="p14-i-whisk" style={{ transform: `rotate(${turns * 120}deg)` }}>
          <rect x="21" y="2" width="6" height="15" rx="2.4" className="p14-i-bamboo" />
          <path d="M24 16 L11 37 M24 16 L16 38 M24 16 L21 39 M24 16 L27 39 M24 16 L32 38 M24 16 L37 37" className="p14-i-tines" />
          <rect x="20" y="15" width="8" height="3" rx="1.2" className="p14-i-twine" />
        </g>
      );
    }
    case "oat":
      return (
        <>
          <path d="M13 9 H33 L36 13 V34 Q36 38 32 38 H16 Q12 38 12 34 Z" className="p14-i-pitcher" />
          <path d="M36 17 H41 Q45 17 45 22 V26 Q45 30 41 30 H36" className="p14-i-pitcher-handle" />
          <path d="M15 18 H33 V34 Q33 36 31 36 H17 Q15 36 15 34 Z" className="p14-i-oatmilk" />
          <path d="M24 22 v10 M24 24 l-3 -2 M24 27 l3 -2 M24 30 l-3 -2" className="p14-i-oatstalk" />
        </>
      );
    case "sweet": {
      const sweet = state.tray.drink?.sweet ?? 0;
      return (
        <>
          <path d="M22 4 H34 V8 H26 V13" className="p14-i-pump" />
          <rect x="15" y="13" width="18" height="25" rx="4" className="p14-i-syrup" />
          <rect x="18" y="21" width="12" height="9" rx="1.5" className="p14-i-syruplabel" />
          {[0, 1].map((pip) => (
            <circle key={pip} cx={21 + pip * 6} cy="25.5" r="1.9" className={`p14-i-pip${pip < sweet ? " is-on" : ""}`} />
          ))}
        </>
      );
    }
    case "cold_brew":
      return (
        <>
          <rect x="6" y="20" width="36" height="18" rx="4" className="p14-i-keg" />
          <path d="M6 26 H42 M6 32 H42" className="p14-i-hoop" />
          <rect x="21" y="12" width="6" height="10" className="p14-i-tap" />
          <path d="M24 13 L24 2" className="p14-i-taphandle" />
          <circle cx="24" cy="3.6" r="3.4" className="p14-i-tapknob" />
        </>
      );
    case "trash":
      return (
        <>
          <rect x="11" y="6" width="26" height="4.6" rx="2" className="p14-i-binlid" />
          <rect x="20" y="2.5" width="8" height="4" rx="1.6" className="p14-i-binlid" />
          <path d="M13 12 H35 L33 37 H15 Z" className="p14-i-bin" />
          <path d="M19 16 L20 33 M24 16 V33 M29 16 L28 33" className="p14-i-binrib" />
        </>
      );
    case "serve":
      return (
        <>
          <rect x="6" y="31" width="36" height="6" rx="3" className="p14-i-bellbase" />
          <path d="M10 31 Q10 11 24 11 Q38 11 38 31 Z" className="p14-i-bell" />
          <path d="M15 27 Q15 16 22 14.5" className="p14-i-bellglint" />
          <rect x="22" y="4.5" width="4" height="7" rx="1.6" className="p14-i-bellpin" />
          <circle cx="24" cy="4.4" r="3" className="p14-i-bellpin" />
        </>
      );
  }
}

function stationStatus(station: StationId, state: RushState): string {
  const { tray, toasterMs } = state;
  switch (station) {
    case "toaster":
      return toasterMs === null ? "empty" : `boule inside, ${TOAST_WORD[toastLevelAt(toasterMs)]}`;
    case "whisk":
      return tray.drink?.base === "matcha" ? `${Math.min(tray.drink.whisks, WHISKS_NEEDED)} of ${WHISKS_NEEDED} turns` : "";
    case "sweet":
      return tray.drink ? ["unsweetened", "half-sweet", "full-sweet"][tray.drink.sweet] ?? "" : "";
    case "oat":
      return tray.drink?.oat ? "added" : "";
    case "chives":
      return tray.chives ? "on" : "";
    case "tabasco":
      return tray.tabasco ? "on" : "";
    default:
      return "";
  }
}

function describeTray(state: RushState): string {
  const { tray, toasterMs } = state;
  const parts: string[] = [];
  if (toasterMs !== null) parts.push("boule in the toaster oven");
  if (tray.boule) {
    parts.push(`${tray.boule.hollowed ? "hollowed" : "whole"} boule, ${TOAST_WORD[tray.boule.toast]}`);
    if (tray.soup) parts.push(tray.soup === "chowder" ? "clam chowder" : "cioppino");
  }
  if (tray.crab > 0) parts.push(tray.crab === 2 ? "cracked crab" : "whole crab on the block");
  if (tray.chives) parts.push("chives");
  if (tray.tabasco) parts.push("tabasco");
  if (tray.drink) {
    const sweet = ["unsweetened", "half-sweet", "full-sweet"][tray.drink.sweet];
    const base = tray.drink.base === "matcha" ? `matcha (${Math.min(tray.drink.whisks, WHISKS_NEEDED)} of ${WHISKS_NEEDED} whisks)` : "nitro cold brew";
    parts.push(`${sweet} ${tray.drink.oat ? "oat-milk " : ""}${base}`);
  }
  return parts.length > 0 ? parts.join(", ") : "empty";
}

export default function ChowderMatchaRush(props: PuzzleComponentProps) {
  const { definition, inputModality, sleuthMode } = props;
  const rootRef = useRef<HTMLDivElement>(null);
  const { state, dispatch, caption } = usePuzzleMachine(chowderRushLogic, props, {
    intro: "Lunch rush at the counter! Build each ticket's tray, then ring the bell. Five right in a row wins the quarters.",
    solvedDelayMs: 2000,
  });
  const amateur = sleuthMode === "amateur";
  const rules = RUSH_RULES[sleuthMode];
  // Amateur: the next correct station for the selected ticket always shimmers.
  const shimmer = amateur ? nextStation(state) : null;

  const carried = useRef(0);
  useTicker(state.status === "open", (dtMs) => {
    carried.current += dtMs;
    if (carried.current < TICK_MS) return;
    const step = carried.current;
    carried.current = 0;
    dispatch({ type: "tick", dtMs: step });
  });

  useAutoFocus(rootRef);
  useRotate(rootRef, (direction, ctl) => {
    // L1 / R1 on the whisk turn it; anywhere else they flip between the tickets on the rail.
    if (ctl === "station:whisk") {
      dispatch({ type: "station", station: "whisk" });
      return;
    }
    const count = state.queue.length;
    dispatch({ type: "select", ticket: (state.selected + direction + count) % count });
  });

  const station = (id: StationId, extra: Record<string, string | undefined> = {}) => {
    const status = stationStatus(id, state);
    return (
      <button
        key={id}
        type="button"
        className={`tk-ctl p14-st p14-st--${id}${shimmer === id ? " tk-nudge" : ""}`}
        data-ctl={`station:${id}`}
        data-wheel={id === "whisk" ? undefined : "off"}
        aria-label={`${STATION_LABEL[id]}${status ? `: ${status}` : ""}`}
        onClick={() => dispatch({ type: "station", station: id })}
        {...extra}
      >
        <svg viewBox="0 0 48 40" className="p14-st__art" aria-hidden="true">
          <StationArt station={id} state={state} />
        </svg>
        <span className="p14-st__label" aria-hidden="true">
          {STATION_LABEL[id]}
        </span>
        {state.lastStation === id && <i key={state.stationSeq} className="p14-st__flash" aria-hidden="true" />}
      </button>
    );
  };

  const rushLeftSec = state.rushLeftMs / 1000;
  const rushSec = rules.rushMs / 1000;

  return (
    <PuzzleBoard
      ref={rootRef}
      label="Pier 43 lunch counter"
      definition={definition}
      modality={inputModality}
      caption={caption}
      status={state.status}
      skin="counter"
      className="p14"
      controlsNote={
        inputModality === "ps5_dualsense"
          ? "L1 / R1 flips tickets, or turns the whisk."
          : inputModality === "mouse_keyboard"
            ? "R rings the bell; [ and ] flip tickets."
            : undefined
      }
    >
      <div className="p14-rail">
        <div className="p14-rail__bar" aria-hidden="true" />
        <div className="p14-rail__tickets">
          {state.queue.map((ticket, index) => {
            const patience = Math.max(0, ticket.patienceMs / ticket.maxPatienceMs);
            const selected = index === state.selected;
            return (
              <button
                // Keyed by rail slot, not ticket id, so a focused slip keeps focus when it is replaced.
                key={index}
                type="button"
                className={`tk-ctl p14-ticket p14-ticket--${ticket.who}${selected ? " is-selected" : ""}${patience < 0.25 ? " is-urgent" : ""}`}
                data-ctl={`ticket:${index}`}
                data-wheel="off"
                data-autofocus={index === 0 ? "" : undefined}
                aria-pressed={selected}
                aria-label={`Order ${ticket.id}, ${PATRON_LABEL[ticket.who]}: ${ticketText(ticket)} Patience ${Math.round(patience * 100)} percent.`}
                onClick={() => dispatch({ type: "select", ticket: index })}
              >
                <span className="p14-ticket__clip" aria-hidden="true" />
                <span className="p14-ticket__head" aria-hidden="true">
                  <PatronArt who={ticket.who} />
                  <span>
                    No. {ticket.id} · {PATRON_LABEL[ticket.who]}
                  </span>
                </span>
                <span className="p14-ticket__text" aria-hidden="true">
                  {ticketText(ticket)}
                </span>
                <span className="p14-ticket__patience" aria-hidden="true">
                  <i style={{ width: `${patience * 100}%` }} />
                </span>
              </button>
            );
          })}
        </div>
        <Gauge
          className="p14-rail__clock"
          value={rushLeftSec}
          min={0}
          max={rushSec}
          legend="RUSH · SEC"
          majors={[0, rushSec / 2, rushSec]}
          minorCount={10}
          zones={[
            { from: 0, to: rushSec * 0.2, tone: "danger" },
            { from: rushSec * 0.2, to: rushSec, tone: "good" },
          ]}
          ariaValueText={`${Math.ceil(rushLeftSec)} seconds of rush left`}
        />
      </div>

      <div className="p14-pass">
        <div className="p14-board" role="img" aria-label={`Streak: ${state.streak} of ${STREAK_TO_WIN} accurate orders in a row`}>
          <span className="p14-board__title">Lunch Rush</span>
          <span className="p14-board__rule">{STREAK_TO_WIN} right in a row</span>
          <span className="p14-board__coins">
            {Array.from({ length: STREAK_TO_WIN }, (_, index) => (
              <i key={index} className={index < state.streak ? "is-earned" : ""} />
            ))}
          </span>
        </div>
        <div className="p14-pass__tray" role="img" aria-label={`Tray: ${describeTray(state)}`}>
          <TrayArt tray={state.tray} inOven={state.toasterMs !== null} />
        </div>
      </div>

      <div className="p14-row p14-row--food">{FOOD_ROW.map((id) => station(id))}</div>
      <div className="p14-row p14-row--bar">
        {DRINK_ROW.map((id) => station(id))}
        <span className="p14-row__gap" aria-hidden="true" />
        {station("trash")}
        {/*
          The contract maps □ (Square) to "serve". In a close-up the engine routes □ / R to
          `[data-hud-action="reset"]` — it clicks the FIRST match in the close-up layer. The bell
          sits before the host's footer in DOM order, so it takes that press. The host's own Reset
          button stays clickable; "Start over" is this chore's reset for the tray in hand.
        */}
        {station("serve", { "data-hud-action": "reset" })}
      </div>
    </PuzzleBoard>
  );
}
