import type { InputModality } from "./types.js";

/**
 * Pure classification of a DOM-ish event into the modality it is evidence for.
 * Returns `null` for events that say nothing about the device in use.
 */
export function detectModalityFromEvent(event: {
  readonly type: string;
  readonly pointerType?: string;
}): InputModality | null {
  const type = event.type;
  if (type.startsWith("gamepad")) {
    return type === "gamepaddisconnected" ? null : "ps5_dualsense";
  }
  if (type.startsWith("touch")) {
    return "mobile_touch";
  }
  if (type.startsWith("key")) {
    return "mouse_keyboard";
  }
  if (type.startsWith("pointer")) {
    return event.pointerType === "touch" ? "mobile_touch" : "mouse_keyboard";
  }
  if (type.startsWith("mouse") || type === "wheel") {
    return "mouse_keyboard";
  }
  return null;
}

export type ModalityEvidence =
  | { readonly source: "gamepad" }
  | { readonly source: "touch" }
  | { readonly source: "key" }
  | { readonly source: "mouse_button" }
  | { readonly source: "mouse_move"; readonly distancePx: number };

/** Chosen hysteresis defaults (engine decisions, not authored measurements). */
export const MODALITY_HYSTERESIS = {
  /** Mouse travel needed to take over from a gamepad/touch session. */
  mouseTakeoverPx: 32,
  /** Travel must accumulate within this window. */
  mouseWindowMs: 400,
  /** Mouse motion is ignored this long after meaningful gamepad activity. */
  gamepadGraceMs: 500,
  /** Browsers may synthesise mouse events shortly after a touch. */
  touchCompatibilityMs: 800,
} as const;

/**
 * "Last meaningful device wins", with hysteresis so mouse jitter (a bumped desk,
 * a synthetic post-touch mouse event) cannot steal prompts from an active
 * controller or touch session.
 */
export class ModalityTracker {
  private currentModality: InputModality;
  private lastGamepadMs = Number.NEGATIVE_INFINITY;
  private lastTouchMs = Number.NEGATIVE_INFINITY;
  private mouseTravelPx = 0;
  private mouseWindowStartMs = Number.NEGATIVE_INFINITY;

  constructor(initial: InputModality = "mouse_keyboard") {
    this.currentModality = initial;
  }

  get current(): InputModality {
    return this.currentModality;
  }

  force(modality: InputModality): void {
    this.currentModality = modality;
    this.mouseTravelPx = 0;
  }

  observe(evidence: ModalityEvidence, nowMs: number): InputModality {
    switch (evidence.source) {
      case "gamepad":
        this.lastGamepadMs = nowMs;
        this.mouseTravelPx = 0;
        this.currentModality = "ps5_dualsense";
        break;
      case "touch":
        this.lastTouchMs = nowMs;
        this.mouseTravelPx = 0;
        this.currentModality = "mobile_touch";
        break;
      case "key":
        this.currentModality = "mouse_keyboard";
        break;
      case "mouse_button":
        if (nowMs - this.lastTouchMs >= MODALITY_HYSTERESIS.touchCompatibilityMs) {
          this.currentModality = "mouse_keyboard";
        }
        break;
      case "mouse_move": {
        if (this.currentModality === "mouse_keyboard") {
          break;
        }
        if (
          nowMs - this.lastTouchMs < MODALITY_HYSTERESIS.touchCompatibilityMs ||
          nowMs - this.lastGamepadMs < MODALITY_HYSTERESIS.gamepadGraceMs
        ) {
          this.mouseTravelPx = 0;
          break;
        }
        if (nowMs - this.mouseWindowStartMs > MODALITY_HYSTERESIS.mouseWindowMs) {
          this.mouseWindowStartMs = nowMs;
          this.mouseTravelPx = 0;
        }
        this.mouseTravelPx += Math.abs(evidence.distancePx);
        if (this.mouseTravelPx >= MODALITY_HYSTERESIS.mouseTakeoverPx) {
          this.mouseTravelPx = 0;
          this.currentModality = "mouse_keyboard";
        }
        break;
      }
    }
    return this.currentModality;
  }
}
