import { useEffect, useSyncExternalStore } from "react";
import { gameStore } from "../state/index.js";

/**
 * Full screen support. The browser owns the truth (the player can leave with Esc or the OS), so
 * the UI only ever reads `document.fullscreenElement` and re-reads it on `fullscreenchange`.
 * Nothing is persisted: browsers refuse to enter full screen without a user gesture, so "on" could
 * never be restored on the next load anyway.
 */

type FullscreenElement = {
  requestFullscreen?: (options?: FullscreenOptions) => Promise<void>;
  webkitRequestFullscreen?: () => Promise<void> | void;
};

/** The slice of `Document` this module touches; tests pass a fake. */
export interface FullscreenDocument {
  readonly documentElement: FullscreenElement;
  readonly fullscreenEnabled?: boolean;
  readonly webkitFullscreenEnabled?: boolean;
  readonly fullscreenElement?: unknown;
  readonly webkitFullscreenElement?: unknown;
  exitFullscreen?: () => Promise<void>;
  webkitExitFullscreen?: () => Promise<void> | void;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
}

const CHANGE_EVENTS = ["fullscreenchange", "webkitfullscreenchange"] as const;

function browserDocument(): FullscreenDocument | undefined {
  return typeof document === "undefined" ? undefined : (document as unknown as FullscreenDocument);
}

/** False where the API is missing or disabled (iPhone Safari, sandboxed iframes). */
export function isFullscreenSupported(doc: FullscreenDocument | undefined = browserDocument()): boolean {
  if (!doc) return false;
  const root = doc.documentElement;
  const hasRequest = typeof root.requestFullscreen === "function" || typeof root.webkitRequestFullscreen === "function";
  if (!hasRequest) return false;
  if (doc.fullscreenEnabled === false || doc.webkitFullscreenEnabled === false) return false;
  return true;
}

export function isFullscreenActive(doc: FullscreenDocument | undefined = browserDocument()): boolean {
  if (!doc) return false;
  return Boolean(doc.fullscreenElement ?? doc.webkitFullscreenElement);
}

/** Enter or leave full screen. Must be called from a user gesture. Resolves to whether it acted. */
export async function toggleFullscreen(doc: FullscreenDocument | undefined = browserDocument()): Promise<boolean> {
  if (!doc || !isFullscreenSupported(doc)) return false;
  try {
    if (isFullscreenActive(doc)) {
      if (doc.exitFullscreen) await doc.exitFullscreen();
      else await doc.webkitExitFullscreen?.();
    } else if (doc.documentElement.requestFullscreen) {
      await doc.documentElement.requestFullscreen();
    } else {
      await doc.documentElement.webkitRequestFullscreen?.();
    }
    return true;
  } catch {
    // The browser refused (no gesture, policy). The state stays whatever the browser reports.
    return false;
  }
}

/** The slice of `navigator.keyboard` (Keyboard Lock API, Chromium) this module touches. */
export interface KeyboardLockApi {
  lock?: (keyCodes?: string[]) => Promise<void>;
  unlock?: () => void;
}

/**
 * While full screen, ask the browser to hand Esc to the page (hold Esc to leave full screen
 * instead). Without this a single Esc both frees the mouse and drops full screen, so the pause
 * menu and full screen collide. F, the Full screen switch and holding Esc leave full screen. A
 * no-op where Keyboard Lock is missing (Firefox, Safari): there Esc keeps its browser meaning.
 */
export function syncEscapeKeyboardLock(
  doc: FullscreenDocument | undefined = browserDocument(),
  keyboard: KeyboardLockApi | undefined = (globalThis as { navigator?: { keyboard?: KeyboardLockApi } }).navigator?.keyboard,
): void {
  if (!doc || !keyboard) return;
  try {
    if (isFullscreenActive(doc)) void keyboard.lock?.(["Escape"])?.catch?.(() => undefined);
    else keyboard.unlock?.();
  } catch {
    // Keyboard Lock is a refinement; never break full screen over it.
  }
}

/** Subscribe to real full screen changes; returns an unsubscribe. */
export function subscribeFullscreen(listener: () => void, doc: FullscreenDocument | undefined = browserDocument()): () => void {
  if (!doc) return () => undefined;
  for (const type of CHANGE_EVENTS) doc.addEventListener(type, listener);
  return () => {
    for (const type of CHANGE_EVENTS) doc.removeEventListener(type, listener);
  };
}

/**
 * The click handler for a Full Screen control. With the desktop shell it calls the native toggle
 * with NO arguments: React would otherwise hand its click event to the Electron context bridge,
 * which cannot clone it and throws.
 */
export function fullscreenToggle(native: { toggle(): void } | undefined): (...ignored: unknown[]) => void {
  return native ? () => native.toggle() : () => void toggleFullscreen();
}

/** `supported` hides the control; `active` mirrors the browser's real state. */
export function useFullscreen(): { readonly supported: boolean; readonly active: boolean; readonly toggle: () => void } {
  const native = typeof window === "undefined" ? undefined : window.sotggDesktop?.fullscreen;
  const supported = useSyncExternalStore(() => () => undefined, () => Boolean(native) || isFullscreenSupported(), () => false);
  const active = useSyncExternalStore(native?.subscribe ?? subscribeFullscreen, native?.active ?? isFullscreenActive, () => false);
  return { supported, active, toggle: fullscreenToggle(native) };
}

interface HotkeyEvent {
  readonly code: string;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly altKey: boolean;
  readonly repeat?: boolean;
  readonly defaultPrevented: boolean;
  readonly target: unknown;
}

function isTextTarget(target: unknown): boolean {
  const el = target as { tagName?: string; isContentEditable?: boolean } | null;
  if (!el || typeof el.tagName !== "string") return false;
  const tag = el.tagName.toUpperCase();
  if (tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable === true) return true;
  if (tag !== "INPUT") return false;
  const type = String((target as { type?: string }).type ?? "text").toLowerCase();
  return !["checkbox", "radio", "button", "submit", "range", "reset", "image", "file", "color"].includes(type);
}

/**
 * Decide whether a key press is the full screen shortcut. F is free globally (InputManager has no
 * KeyF binding). The examine overlay owns F for Flip, and open puzzles may take any key, so
 * those, text fields and anything a handler already consumed are left alone. Bare F only, so
 * Ctrl/Cmd+F (browser find) keeps working.
 */
export function isFullscreenHotkey(
  event: HotkeyEvent,
  context: { readonly examining: boolean; readonly puzzleOpen: boolean },
): boolean {
  if (event.defaultPrevented || event.repeat) return false;
  if (event.ctrlKey || event.metaKey || event.altKey) return false;
  if (event.code !== "KeyF") return false;
  if (context.examining || context.puzzleOpen) return false;
  if (isTextTarget(event.target)) return false;
  return true;
}

/** Mount once near the app root: F toggles full screen where the API exists. */
export function useFullscreenHotkey(): void {
  useEffect(() => {
    const native = window.sotggDesktop?.fullscreen;
    if (!native && !isFullscreenSupported()) return;
    const onKey = (event: KeyboardEvent) => {
      const state = gameStore.getState();
      if (!isFullscreenHotkey(event, { examining: state.examineSubject !== null, puzzleOpen: state.activePuzzle !== null })) return;
      event.preventDefault();
      if (native) native.toggle();
      else void toggleFullscreen();
    };
    window.addEventListener("keydown", onKey);
    const unsubscribe = native ? undefined : subscribeFullscreen(() => syncEscapeKeyboardLock());
    return () => {
      window.removeEventListener("keydown", onKey);
      unsubscribe?.();
    };
  }, []);
}
