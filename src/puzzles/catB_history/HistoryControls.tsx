import { useRef, type CSSProperties, type ReactNode } from "react";
import type { InputModality } from "../../contracts/puzzles.js";
import { useWheelSteps } from "../wheel.js";
import type { HistoryAction, HistoryState } from "./model.js";

export interface Controls {
  s: HistoryState;
  send: (action: HistoryAction) => void;
  amateur: boolean;
  modality: InputModality;
}

export function Part({
  c,
  index,
  children,
  className = "",
  selected,
  style,
  rotate = false,
  wheelIntervalMs = 0,
}: {
  c: Controls;
  index: number;
  children: ReactNode;
  className?: string;
  selected?: boolean;
  style?: CSSProperties;
  rotate?: boolean;
  /** Fastest the wheel may turn this part; for loads that punish a jerk. */
  wheelIntervalMs?: number;
}) {
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const suppress = useRef(false);
  const button = useRef<HTMLButtonElement>(null);
  useWheelSteps(
    button,
    rotate ? (down) => c.send({ type: "turn", index, delta: -down }) : undefined,
    wheelIntervalMs,
  );
  return (
    <button
      ref={button}
      type="button"
      className={`hist-part nd-hud-interactive ${className}`}
      style={style}
      data-history-index={index}
      data-rotate={rotate || undefined}
      aria-pressed={selected}
      onClick={() => {
        if (suppress.current) {
          suppress.current = false;
          return;
        }
        c.send({ type: "press", index });
      }}
      onPointerDown={(event) => {
        if (!rotate) return;
        drag.current = { x: event.clientX, y: event.clientY, moved: false };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        const d = drag.current;
        if (!d) return;
        const distance = event.clientX - d.x - (event.clientY - d.y);
        if (Math.abs(distance) >= 16) {
          d.x = event.clientX;
          d.y = event.clientY;
          d.moved = true;
          c.send({ type: "turn", index, delta: Math.sign(distance) });
        }
      }}
      onPointerUp={() => {
        suppress.current = drag.current?.moved ?? false;
        drag.current = null;
      }}
      onPointerCancel={() => {
        drag.current = null;
        suppress.current = false;
      }}
    >
      {children}
    </button>
  );
}
export function Dial({
  c,
  index,
  label,
  value,
  unit = "°",
}: {
  c: Controls;
  index: number;
  label: string;
  value: number;
  unit?: string;
}) {
  return (
    <Part c={c} index={index} rotate className="hist-dial">
      <span className="hist-dial__face">
        <span
          className="hist-dial__needle"
          style={{ transform: `rotate(${value}deg)` }}
        />
        <span className="hist-dial__hub" />
      </span>
      <strong>{label}</strong>
      <span>
        {value}
        {unit}
      </span>
    </Part>
  );
}
