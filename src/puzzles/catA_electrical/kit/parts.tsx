import {
  useRef,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type Ref,
} from "react";
import type { InputModality, PuzzleDefinition } from "../../../contracts/puzzles.js";
import type { Caption } from "./machine.js";
import "./kit.css";

/**
 * Tactile Kit — the shared physical vocabulary: a fixed-aspect mechanism board, an engraved
 * brass telegraph strip, rotary knobs, Weston-style analog meters, jewel lamps and nameplates.
 *
 * Sizing rule: the board is a CSS size container, so art is sized in `cqw` and scales with the
 * panel, while every `.tk-ctl` keeps a hard 44px minimum hit target (the board itself never
 * shrinks below `minWidth`; on a small phone the host's stage scrolls instead).
 */

const SUMMARY_KEY: Readonly<Record<InputModality, "mouseKeyboardSummary" | "mobileTouchSummary" | "ps5DualSenseSummary">> = {
  mouse_keyboard: "mouseKeyboardSummary",
  mobile_touch: "mobileTouchSummary",
  ps5_dualsense: "ps5DualSenseSummary",
};

export type BoardSkin = "slate" | "marble" | "mahogany" | "iron" | "counter" | "lightbox" | "stone" | "velvet";

export interface PuzzleBoardProps {
  readonly ref?: Ref<HTMLDivElement>;
  /** Accessible name of the mechanism (the host already shows the title). */
  readonly label: string;
  readonly definition: PuzzleDefinition;
  readonly modality: InputModality;
  readonly caption: Caption;
  /** Width / height of the board. */
  readonly ratio?: number;
  readonly minWidth?: number;
  readonly maxWidth?: number;
  readonly skin?: BoardSkin;
  readonly className?: string;
  /** `"solved"` / `"failed"` drive the board-wide flourish classes. */
  readonly status?: "open" | "solved" | "failed";
  /** Extra device hint appended to the canonical tri-input summary. */
  readonly controlsNote?: string;
  readonly children: ReactNode;
  /** Rendered above the board inside the root (drag ghosts, full-bleed flashes). */
  readonly overlay?: ReactNode;
}

export function PuzzleBoard({
  ref,
  label,
  definition,
  modality,
  caption,
  ratio = 16 / 9,
  minWidth = 600,
  maxWidth = 1000,
  skin = "slate",
  className,
  status = "open",
  controlsNote,
  children,
  overlay,
}: PuzzleBoardProps) {
  const style = {
    "--tk-ratio": String(ratio),
    "--tk-min-w": `${minWidth}px`,
    "--tk-max-w": `${maxWidth}px`,
  } as CSSProperties;
  return (
    <div
      ref={ref}
      className={`tk-root${className ? ` ${className}` : ""}`}
      data-modality={modality}
      data-status={status}
      style={style}
    >
      <div className={`tk-board tk-skin-${skin}`} role="group" aria-label={label}>
        {/* The board is the size container; this layer is where `cqw` / `em` resolve against it. */}
        <div className="tk-board__face">{children}</div>
      </div>
      {overlay}
      <div className="tk-footer">
        <p className="tk-telegraph" role="status" aria-live="polite">
          <span key={caption.seq} className="tk-telegraph__line">
            {caption.text}
          </span>
        </p>
        <p className="tk-controls">
          {definition.triInputSpec[SUMMARY_KEY[modality]]}
          {controlsNote ? ` ${controlsNote}` : ""}
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Knob */

export interface KnobProps {
  /** `data-ctl` id: what `useRotate` reports when this knob has focus / is under the wheel. */
  readonly ctl: string;
  readonly label: string;
  readonly valueText?: string;
  /** Visual rotation of the knob art, in degrees (clockwise). */
  readonly angle: number;
  /** One detent clockwise (+1) or counter-clockwise (-1). */
  readonly onStep: (direction: -1 | 1) => void;
  /** Degrees of pointer drag per detent. */
  readonly stepDeg?: number;
  /**
   * What ✕ / Enter does. `"side"` (default for pointers) turns toward the tapped half; a
   * keyboard or controller press always uses `pressDirection`.
   */
  readonly pressDirection?: -1 | 1;
  readonly disabled?: boolean;
  readonly autoFocus?: boolean;
  readonly className?: string;
  readonly style?: CSSProperties;
  /** The art that rotates. */
  readonly children: ReactNode;
  /** Static art drawn over the knob (index marks, engraved scale). */
  readonly overlay?: ReactNode;
}

function pointerAngle(element: HTMLElement, clientX: number, clientY: number): number {
  const rect = element.getBoundingClientRect();
  return (Math.atan2(clientY - (rect.top + rect.height / 2), clientX - (rect.left + rect.width / 2)) * 180) / Math.PI;
}

/** A rotary control: drag around its centre, tap a side, scroll, L1 / R1, or ✕ to step. */
export function Knob({
  ctl,
  label,
  valueText,
  angle,
  onStep,
  stepDeg = 15,
  pressDirection = 1,
  disabled,
  autoFocus,
  className,
  style,
  children,
  overlay,
}: KnobProps) {
  const drag = useRef<{ pointerId: number; last: number; carried: number; moved: boolean } | null>(null);
  const dragged = useRef(false);

  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (disabled || event.button !== 0) return;
    dragged.current = false;
    drag.current = {
      pointerId: event.pointerId,
      last: pointerAngle(event.currentTarget, event.clientX, event.clientY),
      carried: 0,
      moved: false,
    };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic pointers (tests) cannot be captured.
    }
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const state = drag.current;
    if (!state || state.pointerId !== event.pointerId) return;
    const now = pointerAngle(event.currentTarget, event.clientX, event.clientY);
    let delta = now - state.last;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    state.last = now;
    state.carried += delta;
    while (Math.abs(state.carried) >= stepDeg) {
      const direction = state.carried > 0 ? 1 : -1;
      state.carried -= direction * stepDeg;
      state.moved = true;
      dragged.current = true;
      onStep(direction);
    }
  };
  const endDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (drag.current?.pointerId === event.pointerId) drag.current = null;
  };
  const onClick = (event: ReactMouseEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (dragged.current) {
      dragged.current = false;
      return;
    }
    // `detail === 0`: keyboard or the engine's ✕ → `click()`; there is no pointer position.
    if (event.detail === 0) {
      onStep(pressDirection);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    onStep(event.clientX < rect.left + rect.width / 2 ? -1 : 1);
  };

  return (
    <button
      type="button"
      className={`tk-ctl tk-knob${className ? ` ${className}` : ""}`}
      data-ctl={ctl}
      data-autofocus={autoFocus ? "" : undefined}
      aria-label={valueText ? `${label}: ${valueText}` : label}
      aria-roledescription="dial"
      disabled={disabled}
      style={style}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onClick={onClick}
    >
      <span className="tk-knob__turn" style={{ transform: `rotate(${angle}deg)` }}>
        {children}
      </span>
      {overlay}
    </button>
  );
}

/* ----------------------------------------------------------------- Gauge */

export interface GaugeZone {
  readonly from: number;
  readonly to: number;
  readonly tone: "good" | "warn" | "danger";
}

export interface GaugeProps {
  readonly value: number;
  readonly min: number;
  readonly max: number;
  /** Engraved legend under the pivot, e.g. "VOLTS D.C.". */
  readonly legend: string;
  /** Values that get a long tick and a numeral. */
  readonly majors?: readonly number[];
  /** Number of short ticks between `min` and `max`. */
  readonly minorCount?: number;
  readonly zones?: readonly GaugeZone[];
  /** Total needle sweep in degrees, centred straight up. */
  readonly sweep?: number;
  /** Needle hidden and face dimmed (dead instrument on Master, de-energised bus, …). */
  readonly dead?: boolean;
  /** Needle trembles (overload, sparking brushes). */
  readonly jitter?: boolean;
  readonly className?: string;
  readonly style?: CSSProperties;
  /** Spoken value for assistive tech, e.g. "115 volts". Omit to hide the reading. */
  readonly ariaValueText?: string;
}

const ZONE_COLOR: Readonly<Record<GaugeZone["tone"], string>> = {
  good: "#3f8f58",
  warn: "#c98a1e",
  danger: "#b3321f",
};

const GAUGE_CX = 50;
const GAUGE_CY = 56;

function polar(radius: number, degrees: number): [number, number] {
  const radians = ((degrees - 90) * Math.PI) / 180;
  return [GAUGE_CX + radius * Math.cos(radians), GAUGE_CY + radius * Math.sin(radians)];
}

/** A Weston-style moving-coil panel meter: cream face, brass bezel, blued-steel needle. */
export function Gauge({
  value,
  min,
  max,
  legend,
  majors = [],
  minorCount = 20,
  zones = [],
  sweep = 100,
  dead,
  jitter,
  className,
  style,
  ariaValueText,
}: GaugeProps) {
  const toAngle = (v: number) => {
    const t = Math.min(1, Math.max(0, (v - min) / (max - min)));
    return -sweep / 2 + t * sweep;
  };
  const arc = (from: number, to: number, radius: number) => {
    const [x1, y1] = polar(radius, toAngle(from));
    const [x2, y2] = polar(radius, toAngle(to));
    return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius} ${radius} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
  };
  const minors = Array.from({ length: minorCount + 1 }, (_, index) => min + ((max - min) * index) / minorCount);
  return (
    <svg
      className={`tk-gauge${dead ? " is-dead" : ""}${jitter ? " is-jitter" : ""}${className ? ` ${className}` : ""}`}
      style={style}
      viewBox="0 0 100 70"
      role="img"
      aria-label={ariaValueText ? `${legend}: ${ariaValueText}` : legend}
    >
      <rect x="1" y="1" width="98" height="68" rx="7" className="tk-gauge__bezel" />
      <rect x="4.5" y="4.5" width="91" height="61" rx="4.5" className="tk-gauge__face" />
      {zones.map((zone, index) => (
        <path
          key={index}
          d={arc(zone.from, zone.to, 40)}
          fill="none"
          stroke={ZONE_COLOR[zone.tone]}
          strokeWidth="4.2"
          opacity="0.82"
        />
      ))}
      <path d={arc(min, max, 43)} fill="none" className="tk-gauge__scale" strokeWidth="0.7" />
      {minors.map((v, index) => {
        const [x1, y1] = polar(43, toAngle(v));
        const [x2, y2] = polar(40.4, toAngle(v));
        return <line key={index} x1={x1} y1={y1} x2={x2} y2={y2} className="tk-gauge__scale" strokeWidth="0.45" />;
      })}
      {majors.map((v) => {
        const a = toAngle(v);
        const [x1, y1] = polar(43, a);
        const [x2, y2] = polar(37.4, a);
        const [tx, ty] = polar(31.5, a);
        return (
          <g key={v}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} className="tk-gauge__scale" strokeWidth="1" />
            <text x={tx} y={ty + 2} textAnchor="middle" className="tk-gauge__numeral">
              {v}
            </text>
          </g>
        );
      })}
      <text x={GAUGE_CX} y="45" textAnchor="middle" className="tk-gauge__legend">
        {legend}
      </text>
      <g
        className="tk-gauge__needle"
        style={{ transform: `rotate(${toAngle(dead ? min : value).toFixed(2)}deg)`, transformOrigin: `${GAUGE_CX}px ${GAUGE_CY}px` }}
      >
        <path d={`M ${GAUGE_CX - 0.9} ${GAUGE_CY + 6} L ${GAUGE_CX} ${GAUGE_CY - 41} L ${GAUGE_CX + 0.9} ${GAUGE_CY + 6} Z`} />
      </g>
      <circle cx={GAUGE_CX} cy={GAUGE_CY} r="4.2" className="tk-gauge__hub" />
      <circle cx={GAUGE_CX} cy={GAUGE_CY} r="1.3" fill="#1b1410" />
      <path d="M 8 9 Q 50 2 92 9 L 92 20 Q 50 12 8 22 Z" className="tk-gauge__glare" />
    </svg>
  );
}

/* ----------------------------------------------------------- Small parts */

export type LampTone = "amber" | "green" | "red" | "blue" | "white";

/** A faceted jewel pilot lamp. Decorative unless given a `label` (then it is announced). */
export function Lamp({
  on,
  tone = "amber",
  label,
  blink,
  className,
  style,
}: {
  readonly on: boolean;
  readonly tone?: LampTone;
  readonly label?: string;
  readonly blink?: boolean;
  readonly className?: string;
  readonly style?: CSSProperties;
}) {
  return (
    <span
      className={`tk-lamp tk-lamp--${tone}${on ? " is-on" : ""}${blink ? " is-blink" : ""}${className ? ` ${className}` : ""}`}
      style={style}
      role={label ? "img" : undefined}
      aria-label={label ? `${label}: ${on ? "lit" : "dark"}` : undefined}
      aria-hidden={label ? undefined : true}
    />
  );
}

/** An engraved brass nameplate with two screw heads. */
export function Plate({
  children,
  tone = "brass",
  className,
  style,
}: {
  readonly children: ReactNode;
  readonly tone?: "brass" | "enamel" | "bakelite" | "copper";
  readonly className?: string;
  readonly style?: CSSProperties;
}) {
  return (
    <span className={`tk-plate tk-plate--${tone}${className ? ` ${className}` : ""}`} style={style}>
      {children}
    </span>
  );
}

/** A hand-lettered paper / cloth tag on a string. */
export function Tag({
  children,
  className,
  style,
}: {
  readonly children: ReactNode;
  readonly className?: string;
  readonly style?: CSSProperties;
}) {
  return (
    <span className={`tk-tag${className ? ` ${className}` : ""}`} style={style}>
      {children}
    </span>
  );
}

/** Four slotted screw heads pinned to the corners of the nearest positioned ancestor. */
export function Screws() {
  return (
    <>
      <i className="tk-screw tk-screw--tl" aria-hidden="true" />
      <i className="tk-screw tk-screw--tr" aria-hidden="true" />
      <i className="tk-screw tk-screw--bl" aria-hidden="true" />
      <i className="tk-screw tk-screw--br" aria-hidden="true" />
    </>
  );
}
