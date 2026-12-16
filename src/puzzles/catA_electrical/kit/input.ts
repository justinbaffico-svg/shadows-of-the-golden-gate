import { useEffect, useRef, type RefObject } from "react";

/**
 * Tactile Kit — the input the engine does not deliver to a close-up.
 *
 * The engine's HUD loop already gives every puzzle, for free:
 *   D-Pad / WASD / arrows → spatial focus snap between the puzzle's `<button>` controls
 *   ✕ / Enter / Space / E → `click()` on the focused control
 *   ○ / Esc, △ / H, □ / R → step back, hint, reset
 * so a mechanism built from real, focusable HTML buttons is controller-playable with no extra
 * code. What it does not forward is rotation (L1 / R1, `[` / `]`, scroll wheel) or raw button
 * hold timing — those live here.
 */

/** W3C "standard" gamepad indices as a DualSense reports them. */
export const PAD = {
  cross: 0,
  circle: 1,
  square: 2,
  triangle: 3,
  l1: 4,
  r1: 5,
  l2: 6,
  r2: 7,
} as const;

function readPads(): readonly (Gamepad | null)[] {
  try {
    return typeof navigator !== "undefined" && typeof navigator.getGamepads === "function"
      ? navigator.getGamepads()
      : [];
  } catch {
    return [];
  }
}

function padButtonDown(index: number): boolean {
  for (const pad of readPads()) {
    const button = pad?.buttons[index];
    if (button && (button.pressed || button.value > 0.5)) return true;
  }
  return false;
}

/**
 * Raw DualSense button edges (press and release), polled once per animation frame. Use for
 * mechanisms that care how long a button is held — the engine only reports the press.
 */
export function usePadButtons(
  buttons: readonly number[],
  onEdge: (button: number, down: boolean) => void,
  active = true,
): void {
  const callback = useRef(onEdge);
  callback.current = onEdge;
  const key = buttons.join(",");
  useEffect(() => {
    if (!active || typeof requestAnimationFrame !== "function") return;
    const watched = key.split(",").map(Number);
    const down = new Map<number, boolean>();
    let frame = 0;
    const loop = () => {
      for (const index of watched) {
        const now = padButtonDown(index);
        if (now !== (down.get(index) ?? false)) {
          down.set(index, now);
          callback.current(index, now);
        }
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [active, key]);
}

/** The `data-ctl` id of the control that holds focus inside `root`, or null. */
export function focusedControl(root: HTMLElement | null): string | null {
  if (!root || typeof document === "undefined") return null;
  const active = document.activeElement;
  if (!(active instanceof HTMLElement) || !root.contains(active)) return null;
  return active.closest<HTMLElement>("[data-ctl]")?.dataset.ctl ?? null;
}

export type RotateHandler = (direction: -1 | 1, ctl: string | null) => void;

const REPEAT_DELAY_MS = 340;
const REPEAT_EVERY_MS = 95;
const WHEEL_NOTCH = 40;

/**
 * Rotation input for dials, valves, gobos and cams.
 *
 *   L1 / R1 (hold to repeat)  and  `[` / `]`  → rotate the *focused* control
 *   scroll wheel                              → rotate the control *under the pointer*
 *
 * `ctl` is the control's `data-ctl` id, or null when focus is elsewhere so the puzzle can fall
 * back to its primary dial.
 */
export function useRotate(
  rootRef: RefObject<HTMLElement | null>,
  onRotate: RotateHandler,
  active = true,
): void {
  const callback = useRef(onRotate);
  callback.current = onRotate;

  const repeat = useRef<{ timeout?: ReturnType<typeof setTimeout>; interval?: ReturnType<typeof setInterval> }>({});
  const stopRepeat = () => {
    clearTimeout(repeat.current.timeout);
    clearInterval(repeat.current.interval);
    repeat.current = {};
  };

  usePadButtons(
    [PAD.l1, PAD.r1],
    (button, down) => {
      stopRepeat();
      if (!down) return;
      const direction = button === PAD.l1 ? -1 : 1;
      const fire = () => callback.current(direction, focusedControl(rootRef.current));
      fire();
      repeat.current.timeout = setTimeout(() => {
        repeat.current.interval = setInterval(fire, REPEAT_EVERY_MS);
      }, REPEAT_DELAY_MS);
    },
    active,
  );

  useEffect(() => stopRepeat, []);

  useEffect(() => {
    if (!active || typeof window === "undefined") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.code !== "BracketLeft" && event.code !== "BracketRight") return;
      event.preventDefault();
      callback.current(event.code === "BracketLeft" ? -1 : 1, focusedControl(rootRef.current));
    };
    window.addEventListener("keydown", onKey);

    const root = rootRef.current;
    let carried = 0;
    const onWheel = (event: WheelEvent) => {
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-ctl]") : null;
      if (!target || target.dataset.wheel === "off") return;
      event.preventDefault();
      carried += event.deltaY;
      while (Math.abs(carried) >= WHEEL_NOTCH) {
        const direction = carried > 0 ? 1 : -1;
        carried -= direction * WHEEL_NOTCH;
        callback.current(direction, target.dataset.ctl ?? null);
      }
    };
    root?.addEventListener("wheel", onWheel, { passive: false });

    return () => {
      window.removeEventListener("keydown", onKey);
      root?.removeEventListener("wheel", onWheel);
    };
  }, [active, rootRef]);
}

/**
 * Puts focus on the puzzle's first control (`[data-autofocus]`, else the first `.tk-ctl`) when the
 * close-up opens, so D-Pad / arrows start on the mechanism rather than the host's Step Back.
 */
export function useAutoFocus(rootRef: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const target =
      root.querySelector<HTMLElement>("[data-autofocus]:not(:disabled)") ??
      root.querySelector<HTMLElement>(".tk-ctl:not(:disabled)");
    target?.focus({ preventScroll: true });
  }, [rootRef]);
}
