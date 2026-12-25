import { useEffect, useRef, type RefObject } from "react";
import { WHEEL_NOTCH_PX } from "./world/input.js";

/** Firefox reports a mouse wheel in lines; one line is about this many CSS px. */
const LINE_PX = 16;
const PAGE_PX = 400;

export interface WheelTrack {
  /** Unspent scroll, in CSS px. */
  readonly carried: number;
  /** When the last step was sent (ms), for controls that must not be hurried. */
  readonly steppedAt: number;
}

export const IDLE_WHEEL: WheelTrack = { carried: 0, steppedAt: -Infinity };

/**
 * One wheel event -> at most one detent. A trackpad sends dozens of tiny events per swipe and a mouse
 * one large event per notch, so small deltas add up to `WHEEL_NOTCH_PX` and a large one still counts
 * once. `down` is +1. With `minIntervalMs`, scrolling faster than that is dropped, not queued.
 */
export function trackWheel(
  track: WheelTrack,
  event: Pick<WheelEvent, "deltaY" | "deltaMode">,
  now: number,
  minIntervalMs = 0,
): { readonly track: WheelTrack; readonly step: -1 | 0 | 1 } {
  const px = event.deltaY * (event.deltaMode === 1 ? LINE_PX : event.deltaMode === 2 ? PAGE_PX : 1);
  if (!Number.isFinite(px) || px === 0) return { track, step: 0 };
  if (now - track.steppedAt < minIntervalMs) return { track: { ...track, carried: 0 }, step: 0 };
  // Turning back starts from zero, so a reversal answers at once.
  const carried = Math.sign(px) === -Math.sign(track.carried) ? px : track.carried + px;
  if (Math.abs(carried) < WHEEL_NOTCH_PX) return { track: { ...track, carried }, step: 0 };
  return { track: { carried: 0, steppedAt: now }, step: carried > 0 ? 1 : -1 };
}

/** Turn a control with the wheel or trackpad. Not passive, so the panel behind it never scrolls. */
export function useWheelSteps(
  ref: RefObject<HTMLElement | null>,
  onStep: ((down: -1 | 1) => void) | undefined,
  minIntervalMs = 0,
): void {
  const live = useRef(onStep);
  live.current = onStep;
  const active = onStep !== undefined;
  useEffect(() => {
    const element = ref.current;
    if (!element || !active) return undefined;
    let track = IDLE_WHEEL;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const result = trackWheel(track, event, performance.now(), minIntervalMs);
      track = result.track;
      if (result.step !== 0) live.current?.(result.step);
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [ref, active, minIntervalMs]);
}
