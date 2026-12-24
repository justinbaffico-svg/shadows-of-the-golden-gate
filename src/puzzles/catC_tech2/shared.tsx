import {
  useEffect,
  useRef,
  useState,
  Children,
  type CSSProperties,
  type ReactNode,
  type ComponentProps,
} from "react";
import type { PuzzleComponentProps } from "../types.js";
import "./tech.css";
import { sleuthCursorStore } from "../../ui/focus-nav.js";
import type { InputModality } from "../../contracts/puzzles.js";
import { useGameStore } from "../../state/index.js";
import { useWheelSteps } from "../wheel.js";
export const TECH_TOUCH_TARGET = 52;
export const clamp = (n: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, n));
export const wrap = (n: number, size: number) => ((n % size) + size) % size;
export function MetalButton({
  children,
  className = "",
  ...props
}: ComponentProps<"button">) {
  return (
    <button
      type="button"
      {...props}
      className={`tech-button nd-hud-interactive ${className}`}
      style={{
        minWidth: TECH_TOUCH_TARGET,
        minHeight: TECH_TOUCH_TARGET,
        ...props.style,
      }}
    >
      {children}
    </button>
  );
}
/** How to work the panel, for the device in hand only. */
const RIG_HELP: Readonly<Record<InputModality, string>> = {
  mouse_keyboard: "Click: use · drag or scroll a dial: turn · [ ]: turn selected control · Tab / arrows: select · Esc: step back",
  mobile_touch: "Tap: use · drag a dial: turn",
  ps5_dualsense: "D-Pad: select · ✕: operate · L1/R1: turn selected control · ○: step back",
};
export function Rig({
  children,
  title,
  note,
  status,
  brass = false,
  left = [],
  mid = [],
  a,
  noteLeft = false,
}: {
  children: ReactNode;
  title: string;
  note: ReactNode;
  status?: string;
  brass?: boolean;
  /** Laptop layout only: indices of the children (screen) shown in the left column. */
  left?: number[];
  /** Laptop layout only: indices of the children (ledgers) shown in a middle column, under the note. */
  mid?: number[];
  /** Laptop layout only: share of the width for the left column, as a CSS fr value. */
  a?: string;
  /** Laptop layout only: show the note under the screen (left column) instead of at the top of the right one. */
  noteLeft?: boolean;
}) {
  const items = Children.toArray(children);
  const modality = useGameStore((state) => state.engine.inputModality);
  const noteBlock = <div className="tech-note">{note}</div>;
  const cols = mid.length > 0 ? 3 : 2;
  return (
    <section
      className={`tech-rig ${brass ? "tech-brass" : ""}`}
      aria-label={title}
      data-cols={cols}
      style={a ? ({ "--tech-a": a } as CSSProperties) : undefined}
    >
      <header className="tech-nameplate">
        <span aria-hidden>✦</span> {title} <span aria-hidden>✦</span>
      </header>
      <div className="tech-col tech-col--a">
        {items.filter((_, i) => left.includes(i))}
        {noteLeft && cols === 2 && noteBlock}
      </div>
      {cols === 3 && (
        <div className="tech-col tech-col--m">
          {noteBlock}
          {items.filter((_, i) => mid.includes(i))}
        </div>
      )}
      <div className="tech-col tech-col--b">
        {cols === 2 && !noteLeft && noteBlock}
        {items.filter((_, i) => !left.includes(i) && !mid.includes(i))}
        <output className="tech-status" aria-live="polite">
          {status || "Instrument ready."}
        </output>
      </div>
      <p className="tech-help">
        {RIG_HELP[modality]}
      </p>
    </section>
  );
}
export function Dial({
  label,
  value,
  display,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  display?: string;
  min: number;
  max: number;
  step?: number;
  onChange: (n: number) => void;
}) {
  const drag = useRef<{ x: number; y: number; value: number } | null>(null);
  const dragged = useRef(false);
  const face = useRef<HTMLButtonElement>(null);
  useWheelSteps(face, (down) => onChange(clamp(value - down * step, min, max)));
  return (
    <div className="tech-dial-unit">
      <label>{label}</label>
      <div className="tech-dial-row">
        <MetalButton
          aria-label={`Decrease ${label}`}
          onClick={() => onChange(clamp(value - step, min, max))}
        >
          −
        </MetalButton>
        <MetalButton
          ref={face}
          className="tech-dial"
          aria-label={`${label}: ${display ?? value}. Drag to turn`}
          data-rotate-control
          onClick={() => {
            if (!dragged.current) onChange(value >= max ? min : value + step);
            dragged.current = false;
          }}
          onKeyDown={(e) => {
            if (e.key === "[" || e.key === "]") {
              e.preventDefault();
              onChange(clamp(value + (e.key === "]" ? step : -step), min, max));
            }
          }}
          onPointerDown={(e) => {
            dragged.current = false;
            drag.current = { x: e.clientX, y: e.clientY, value };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (drag.current) {
              const d =
                e.clientX - drag.current.x - (e.clientY - drag.current.y);
              if (Math.abs(d) > 5) dragged.current = true;
              onChange(
                clamp(drag.current.value + Math.round(d / 14) * step, min, max),
              );
            }
          }}
          onPointerUp={() => {
            drag.current = null;
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
        >
          <span
            className="tech-needle"
            style={{
              transform: `rotate(${-130 + (260 * (value - min)) / (max - min)}deg)`,
            }}
          />
          <strong>{display ?? value}</strong>
        </MetalButton>
        <MetalButton
          aria-label={`Increase ${label}`}
          onClick={() => onChange(clamp(value + step, min, max))}
        >
          +
        </MetalButton>
      </div>
    </div>
  );
}
/** EngineRuntime owns D-pad, Cross and Circle. Only the otherwise unused close-up
 * bumpers and analog axes are sampled here; no duplicate confirm/back processing. */
export function useTechInput(
  rotate: (direction: number) => void,
  analog?: (pad: Gamepad, dt: number) => void,
) {
  const live = useRef({ rotate, analog });
  live.current = { rotate, analog };
  useEffect(() => {
    // The stick belongs to the physical instrument. Suppress the HUD magnetic
    // cursor so its stale capture cannot steal a D-pad focused Cross press.
    // Restore the player's cursor preference when this close-up unmounts.
    const cursorEnabled = sleuthCursorStore.getState().enabled;
    sleuthCursorStore.setState({
      enabled: false,
      visible: false,
      captured: false,
    });
    const unsubscribeCursor = sleuthCursorStore.subscribe((state) => {
      if (state.enabled)
        sleuthCursorStore.setState({
          enabled: false,
          visible: false,
          captured: false,
        });
    });
    let frame = 0,
      prev: boolean[] | null = null,
      last = 0,
      repeat = 0;
    const key = (e: KeyboardEvent) => {
      if (e.key === "[" || e.key === "]") {
        if ((e.target as HTMLElement)?.hasAttribute("data-rotate-control"))
          return;
        e.preventDefault();
        live.current.rotate(e.key === "]" ? 1 : -1);
      }
    };
    const poll = (now: number) => {
      const dt = Math.min((now - last) / 1000 || 0, 0.05);
      last = now;
      const pad = Array.from(navigator.getGamepads?.() ?? []).find(
        (p) => p?.connected && p.mapping === "standard",
      );
      if (pad) {
        const b = pad.buttons.map((v) => v.pressed);
        if (prev) {
          for (const index of [4, 5])
            if (b[index] && (!prev[index] || now > repeat)) {
              live.current.rotate(index === 4 ? -1 : 1);
              repeat = now + 180;
            }
          live.current.analog?.(pad, dt);
        }
        prev = b;
      } else prev = null;
      frame = requestAnimationFrame(poll);
    };
    window.addEventListener("keydown", key);
    frame = requestAnimationFrame(poll);
    return () => {
      cancelAnimationFrame(frame);
      unsubscribeCursor();
      sleuthCursorStore.setState({ enabled: cursorEnabled });
      window.removeEventListener("keydown", key);
    };
  }, []);
}
export function useOutcome(
  props: PuzzleComponentProps,
  solved: boolean,
  failed = false,
) {
  const sent = useRef(false);
  const generationKey = `${props.resetSignal}:${props.sleuthMode}`;
  const generation = useRef(generationKey);
  useEffect(() => {
    if (generation.current !== generationKey) {
      generation.current = generationKey;
      sent.current = false;
      return;
    }
    if (sent.current || (!solved && !failed)) return;
    sent.current = true;
    if (failed) props.onFailed();
    else props.onSolved();
  }, [solved, failed, generationKey, props.onFailed, props.onSolved]);
}
export function useMechanism<S>(
  props: PuzzleComponentProps,
  initial: () => S,
): [S, React.Dispatch<React.SetStateAction<S>>] {
  const [state, set] = useState(initial);
  useEffect(() => set(initial()), [props.resetSignal, props.sleuthMode]);
  return [state, set];
}
export function feedback(props: PuzzleComponentProps) {
  props.rumble();
  props.playCue("sfx_safe_tumbler_click");
}
