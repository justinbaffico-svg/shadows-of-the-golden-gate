import { createStore } from "zustand/vanilla";

/**
 * Controller focus for the DOM HUD: D-Pad snapping between buttons / dialogue lines and the
 * target list for the Magnetic Sleuth Cursor. The engine's input loop drives these; nothing
 * here listens to devices itself.
 */

export type FocusDirection = "up" | "down" | "left" | "right";

export interface FocusRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

const FOCUSABLE_SELECTOR =
  'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]:not([tabindex="-1"])';

/** Layers that trap controller focus, lowest to highest; the last one present wins. */
const SCOPE_SELECTOR = ".nd-title, .nd-dialogue, .nd-scrim, .nd-world-strip, .nd-second-chance";

/**
 * Pure spatial pick: the candidate lying in `direction` from `from` that is nearest, with
 * sideways drift penalised so "down" prefers the button directly below. Returns -1 if none.
 */
export function pickSpatialNeighbor(
  from: FocusRect,
  candidates: readonly FocusRect[],
  direction: FocusDirection,
): number {
  const fx = from.left + from.width / 2;
  const fy = from.top + from.height / 2;
  let best = -1;
  let bestScore = Number.POSITIVE_INFINITY;
  candidates.forEach((rect, index) => {
    const dx = rect.left + rect.width / 2 - fx;
    const dy = rect.top + rect.height / 2 - fy;
    const along = direction === "left" ? -dx : direction === "right" ? dx : direction === "up" ? -dy : dy;
    const across = direction === "left" || direction === "right" ? Math.abs(dy) : Math.abs(dx);
    if (along <= 1) return;
    const score = along + across * 2.5;
    if (score < bestScore) {
      bestScore = score;
      best = index;
    }
  });
  return best;
}

export function activeFocusScope(doc: Document = document): HTMLElement | null {
  const scopes = doc.querySelectorAll<HTMLElement>(SCOPE_SELECTOR);
  return scopes.length > 0 ? (scopes[scopes.length - 1] ?? null) : null;
}

export function focusableElements(scope: HTMLElement): HTMLElement[] {
  return [...scope.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)].filter((element) => {
    if (element.matches(":disabled") || element.closest("[inert]")) return false;
    const rect = element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  });
}

/** D-Pad snap: move DOM focus one control in `direction` inside the top HUD layer. */
export function moveHudFocus(direction: FocusDirection, doc: Document = document): boolean {
  const scope = activeFocusScope(doc);
  if (!scope) return false;
  const elements = focusableElements(scope);
  if (elements.length === 0) return false;
  const current = doc.activeElement instanceof HTMLElement ? doc.activeElement : null;
  if (!current || !elements.includes(current)) {
    elements[0]?.focus();
    return true;
  }
  // The device rail scrolls horizontally. Offscreen controls can share screen space with
  // the fixed Hint and Reset buttons, so walk siblings until the end of the rail.
  if (current.matches(".nd-world-strip [data-ctl]") && (direction === "left" || direction === "right")) {
    const next = direction === "right" ? current.nextElementSibling : current.previousElementSibling;
    if (next instanceof HTMLButtonElement && next.hasAttribute("data-ctl")) {
      next.focus();
      next.scrollIntoView({ block: "nearest", inline: "nearest" });
      return true;
    }
  }
  // The transit pins author their own directional neighbors. At the map edge, allow
  // spatial navigation to continue to the surrounding route list and panel controls.
  if (current.matches("button[data-landmark]")) {
    const key = `Arrow${direction.charAt(0).toUpperCase()}${direction.slice(1)}`;
    current.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
    if (doc.activeElement !== current) return true;
  }
  const others = elements.filter((element) => element !== current);
  const index = pickSpatialNeighbor(
    current.getBoundingClientRect(),
    others.map((element) => element.getBoundingClientRect()),
    direction,
  );
  const next = others[index];
  if (!next) return false;
  next.focus();
  next.scrollIntoView({ block: "nearest", inline: "nearest" });
  return true;
}

/**
 * ✕ / Enter: click the focused control, or the layer's default action (`data-hud-default`,
 * e.g. "Continue") when nothing in the layer has focus yet.
 */
export function activateHudFocus(doc: Document = document): boolean {
  const scope = activeFocusScope(doc);
  if (!scope) return false;
  const current = doc.activeElement;
  if (current instanceof HTMLElement && scope.contains(current) && current !== scope) {
    current.click();
    return true;
  }
  const fallback = scope.querySelector<HTMLElement>("[data-hud-default]:not(:disabled)");
  if (fallback) {
    fallback.focus();
    fallback.click();
    return true;
  }
  // No default action: the first press only shows where focus is, so a blind ✕ never
  // fires whichever control happens to come first (Close, Delete, Overwrite).
  const first = focusableElements(scope)[0];
  if (!first) return false;
  first.focus();
  return true;
}

/** Click a named HUD control in the top layer (`data-hud-action="hint" | "reset" | …`). */
export function clickHudAction(action: string, doc: Document = document): boolean {
  const scope = activeFocusScope(doc);
  const element = scope?.querySelector<HTMLElement>(`[data-hud-action="${action}"]:not(:disabled)`);
  if (!element) return false;
  element.click();
  return true;
}

export interface HudCursorTarget {
  readonly id: string;
  readonly element: HTMLElement;
  readonly x: number;
  readonly y: number;
}

/** Centre points of every control in the top HUD layer, for the magnetic cursor. */
export function hudCursorTargets(doc: Document = document): readonly HudCursorTarget[] {
  const scope = activeFocusScope(doc);
  if (!scope) return [];
  return focusableElements(scope).map((element, index) => {
    const rect = element.getBoundingClientRect();
    return {
      id: `hud-${index}`,
      element,
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
  });
}

/** Magnetic Sleuth Cursor state, written by the input loop and drawn by `<SleuthCursor>`. */
export interface SleuthCursorView {
  /** Session switch. Instruments can reserve the stick even when the player opts in. */
  readonly enabled: boolean;
  readonly visible: boolean;
  readonly x: number;
  readonly y: number;
  readonly captured: boolean;
}

export const sleuthCursorStore = createStore<SleuthCursorView>(() => ({
  enabled: true,
  visible: false,
  x: 0,
  y: 0,
  captured: false,
}));
