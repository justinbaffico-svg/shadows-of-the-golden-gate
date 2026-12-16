import {
  BRISK_KEYS,
  DUALSENSE_BUTTONS,
  GAMEPAD_BRISK_BUTTONS,
  WALK_KEYS,
  mapGamepadButton,
  mapKey,
} from "./bindings.js";
import { playHapticPattern, type HapticScheduler } from "./haptics.js";
import { ModalityTracker, detectModalityFromEvent } from "./modality.js";
import type {
  GameAction,
  HapticPatternId,
  InputContext,
  InputFrame,
  InputModality,
} from "./types.js";
import {
  MAX_INPUT_DT_SECONDS,
  POINTER_LOCK_MAX_EVENT_PX,
  lockedLookDelta,
  normalizeWalk,
  pointerLookDelta,
  radialDeadZone,
  stickLookDelta,
  stickWalk,
} from "./units.js";

/**
 * Tri-platform input layer (docs/05 §3, spec §5).
 *
 * One manager listens to keyboard, pointer (mouse / touch roles by pointerId) and the
 * Web Gamepad API, and reduces them to a per-frame `InputFrame`. It has no React or
 * Three.js dependency; `window`, `navigator.getGamepads` and the clock are injectable.
 *
 * Conventions:
 * - `pointer` coordinates are client CSS pixels (same origin as `getBoundingClientRect`).
 * - A click/tap is reported as `pointer.tapped` for the caller to ray-pick. While the
 *   pointer is locked a click has no meaningful position, so it is reported as `interact`.
 * - Pointer lock (mouse-look) is only ever requested in the `free` context, by a plain click
 *   on the target, and only while the caller allows it (`setPointerLockAllowed`). The click
 *   that engages the lock is consumed. Leaving `free` or withdrawing permission releases the
 *   lock. When the browser cannot or will not lock the mouse (no Pointer Lock API, an unfocused
 *   or embedded view, a refused request), the same click still enters mouse-look: moving the
 *   mouse with no button held turns the camera ("hover look"), and Esc leaves it exactly like a
 *   held lock (one press, pause menu). Click-and-drag look keeps working either way.
 * - A linear conversation step (a dialogue line or an inspection bark) may keep a lock that is
 *   already held (`setLockPolicy({ retained: true })`), so mouse-look survives talking. There a
 *   locked click is `interact` (advance) and an unlocked click both advances (`pointer.tapped`)
 *   and re-captures the mouse. A click on the HUD (not the target) can re-capture too, when the
 *   runtime's `setLockResumeCheck` says the conversation continues or just ended.
 * - Esc is `menu` while exploring (`free` / `classic`) and `cancel` inside a close-up or panel.
 *   While the mouse is locked, Esc (or any browser-side release of the lock, e.g. the browser's
 *   own Esc handling) opens the pause menu in ONE step: the release and the menu are the same
 *   press, never two. A click on the HUD that resumes (Resume, a closed panel) is a user gesture
 *   and re-captures the mouse straight away, past the browser's no-gesture re-lock cooldown.
 * - A key the UI already handled (`defaultPrevented`, e.g. arrow keys in a choice list) is not
 *   also reported as a game action.
 * - Keys pressed while a text field has focus are ignored (except Esc); Enter/Space on a
 *   focused button or link is left to the browser.
 */

export interface InputManagerOptions {
  readonly getGamepads?: () => readonly (Gamepad | null)[];
  /** Millisecond clock; defaults to `performance.now()`. */
  readonly now?: () => number;
  /** Timer used to sequence haptic pulses; defaults to `setTimeout`. */
  readonly schedule?: HapticScheduler;
  readonly initialModality?: InputModality;
  readonly initialContext?: InputContext;
}

type PointerRole = "look" | "stick" | "tap";
type FlickDirection = "up" | "down" | "left" | "right";

interface PointerTrack {
  readonly id: number;
  readonly type: "mouse" | "touch" | "pen";
  role: PointerRole;
  readonly startMs: number;
  lastX: number;
  lastY: number;
  travelPx: number;
  dragging: boolean;
}

interface PointerLikeEvent {
  readonly type: string;
  readonly pointerId?: number;
  readonly pointerType?: string;
  readonly clientX?: number;
  readonly clientY?: number;
  readonly movementX?: number;
  readonly movementY?: number;
  readonly button?: number;
  /** Buttons held during a move (0 = none). */
  readonly buttons?: number;
  preventDefault?: () => void;
}

interface KeyLikeEvent {
  readonly type: string;
  readonly code?: string;
  readonly repeat?: boolean;
  readonly target?: unknown;
  readonly defaultPrevented?: boolean;
  readonly ctrlKey?: boolean;
  readonly metaKey?: boolean;
  readonly altKey?: boolean;
  preventDefault?: () => void;
}

/** Radius of the floating virtual walk stick in CSS pixels. */
export const TOUCH_STICK_RADIUS_PX = 56;
const TOUCH_STICK_DEAD_ZONE = 0.12;
/** Touch stick deflection at which walking becomes brisk (phones have no Shift key). */
const TOUCH_BRISK_MAGNITUDE = 0.95;
const TAP_SLOP_PX: Readonly<Record<PointerTrack["type"], number>> = { mouse: 4, pen: 8, touch: 12 };
const TAP_MAX_DURATION_MS = 500;
/** Classic-mode left-stick flick thresholds (arm above, re-arm below). */
const FLICK_PRESS = 0.6;
const FLICK_RELEASE = 0.35;
const GAMEPAD_ACTIVITY_AXIS = 0.3;
/**
 * After the player leaves pointer lock with Esc, browsers refuse a new lock for about a second;
 * a click in that window is treated as an ordinary click instead of a failed capture.
 */
const RELOCK_COOLDOWN_MS = 1100;
/** The Esc that released the lock already opened the menu; its keydown must not also toggle it. */
const ESC_AFTER_UNLOCK_GRACE_MS = 250;

export interface LookScales {
  /** Mouse look (drag and pointer lock). */
  readonly mouse: number;
  /** Touch drag and right stick. */
  readonly other: number;
}

const EMPTY_ACTIONS: ReadonlySet<GameAction> = new Set();

function defaultGetGamepads(): readonly (Gamepad | null)[] {
  const nav = (globalThis as { navigator?: Navigator }).navigator;
  if (!nav || typeof nav.getGamepads !== "function") return [];
  try {
    return nav.getGamepads();
  } catch {
    return [];
  }
}

function defaultNow(): number {
  const perf = (globalThis as { performance?: { now(): number } }).performance;
  return perf ? perf.now() : Date.now();
}

function targetKind(target: unknown): "editable" | "activatable" | "none" {
  if (typeof target !== "object" || target === null) return "none";
  const element = target as { tagName?: string; isContentEditable?: boolean; getAttribute?: (name: string) => string | null };
  const tag = typeof element.tagName === "string" ? element.tagName.toUpperCase() : "";
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || element.isContentEditable === true) {
    return "editable";
  }
  if (tag === "BUTTON" || tag === "A" || tag === "SUMMARY") return "activatable";
  const role = typeof element.getAttribute === "function" ? element.getAttribute("role") : null;
  return role === "button" || role === "link" || role === "tab" || role === "menuitem" ? "activatable" : "none";
}

export class InputManager {
  private readonly getGamepads: () => readonly (Gamepad | null)[];
  private readonly now: () => number;
  private readonly schedule: HapticScheduler | undefined;
  private readonly tracker: ModalityTracker;
  private readonly modalityListeners = new Set<(modality: InputModality) => void>();

  private context: InputContext;
  private target: HTMLElement | undefined;
  private win: Window | undefined;
  private detachFn: (() => void) | undefined;
  private disposed = false;

  private readonly keysDown = new Set<string>();
  private readonly pressedQueue = new Set<GameAction>();
  private readonly pointers = new Map<number, PointerTrack>();
  /** Touch / pen drag look in CSS px. */
  private lookPx = { x: 0, y: 0 };
  /** Mouse drag look in CSS px (unlocked fallback). */
  private mouseLookPx = { x: 0, y: 0 };
  /** Raw pointer-lock movement counts. */
  private lockedLookPx = { x: 0, y: 0 };
  private lookScales: LookScales = { mouse: 1, other: 1 };
  private pointerLockAllowed = false;
  /** A linear conversation step may keep (and re-take) the lock outside `free`. */
  private lockRetained = false;
  private lockResumeCheck: (() => boolean) | undefined;
  private wasLocked = false;
  private relockBlockedUntilMs = Number.NEGATIVE_INFINITY;
  private lockReleasedAtMs = Number.NEGATIVE_INFINITY;
  /** Set while we release the lock ourselves (no browser re-lock cooldown applies then). */
  private releasingLock = false;
  /** Click-once mouse-look without a pointer lock (the browser refused or cannot lock). */
  private hoverLook = false;
  private lastPointer: { x: number; y: number } | null = null;
  private hoverPosition: { x: number; y: number } | null = null;
  private tapQueued = false;
  private stick: { pointerId: number; originX: number; originY: number; x: number; y: number } | null = null;

  /** `null` means "resynchronise without producing edges" (startup, focus regained). */
  private padButtons: boolean[] | null = null;
  private padIndex: number | null = null;
  private flick: Record<FlickDirection, boolean> = { up: false, down: false, left: false, right: false };
  private cancelRumble: (() => void) | undefined;
  private fallbackModality: InputModality;

  constructor(options: InputManagerOptions = {}) {
    this.getGamepads = options.getGamepads ?? defaultGetGamepads;
    this.now = options.now ?? defaultNow;
    this.schedule = options.schedule;
    this.context = options.initialContext ?? "classic";
    const initial = options.initialModality ?? "mouse_keyboard";
    this.tracker = new ModalityTracker(initial);
    this.fallbackModality = initial === "ps5_dualsense" ? "mouse_keyboard" : initial;
  }

  get modality(): InputModality {
    return this.tracker.current;
  }

  get activeContext(): InputContext {
    return this.context;
  }

  onModalityChange(listener: (modality: InputModality) => void): () => void {
    this.modalityListeners.add(listener);
    return () => {
      this.modalityListeners.delete(listener);
    };
  }

  setContext(context: InputContext): void {
    if (context === this.context) {
      this.enforceLock();
      return;
    }
    this.context = context;
    if (context !== "free") this.hoverLook = false;
    // Mouse-look belongs to Free-Roam (and to a linear conversation step that keeps it): any
    // panel, puzzle, choice list or Classic needs the cursor.
    this.enforceLock();
    // Held movement must not leak into a panel, and a half-finished drag must not
    // become a look/pan in the new context.
    this.stick = null;
    this.resetLook();
    for (const track of this.pointers.values()) {
      track.role = "tap";
    }
  }

  /** Per-device look multipliers (settings), applied in `poll`. */
  setLookScales(scales: LookScales): void {
    const sane = (value: number) => (Number.isFinite(value) && value > 0 ? value : 1);
    this.lookScales = { mouse: sane(scales.mouse), other: sane(scales.other) };
  }

  /**
   * Whether a click may capture the mouse for mouse-look. The caller (engine runtime) decides
   * from settings, nav mode, overlays and device; withdrawing permission releases a held lock.
   */
  setPointerLockAllowed(allowed: boolean): void {
    this.pointerLockAllowed = allowed;
    this.enforceLock();
  }

  /**
   * Both lock permissions at once, without releasing anything yet: call before `setContext`
   * each frame so a context change (dialogue starts / ends) never sees a stale half of the
   * policy. `allowed`: a click may capture the mouse in `free`. `retained`: outside `free`, a
   * held lock is kept and a click may re-take it (linear dialogue lines and barks).
   */
  setLockPolicy(policy: { readonly allowed: boolean; readonly retained: boolean }): void {
    this.pointerLockAllowed = policy.allowed;
    this.lockRetained = policy.retained;
  }

  /**
   * Asked on a HUD click (one that did not land on the target) while the mouse is free, after the
   * UI handled it: true re-captures the mouse with that click's user activation.
   */
  setLockResumeCheck(check: (() => boolean) | undefined): void {
    this.lockResumeCheck = check;
  }

  get pointerLocked(): boolean {
    return this.isPointerLocked();
  }

  /** Mouse-look is on: either the pointer lock or the hover-look fallback. */
  get mouseLookActive(): boolean {
    return this.isPointerLocked() || (this.hoverLook && this.context === "free");
  }

  private lockWanted(): boolean {
    return this.context === "free" ? this.pointerLockAllowed : this.lockRetained;
  }

  private enforceLock(): void {
    if (this.lockWanted()) return;
    this.hoverLook = false;
    this.releasePointerLock();
  }

  /** Releases the pointer lock if this manager's target holds it. */
  releasePointerLock(): void {
    if (!this.isPointerLocked()) return;
    this.releasingLock = true;
    try {
      this.win?.document?.exitPointerLock?.();
    } catch {
      // Already released by the browser.
      this.releasingLock = false;
    }
  }

  /**
   * Starts listening. Keyboard, blur and gamepad events bind to `win`; pointer events
   * bind to `target` (normally the canvas). Returns a detach function.
   */
  attach(target: HTMLElement, win?: Window): () => void {
    this.detachFn?.();
    const resolvedWindow = win ?? (globalThis as { window?: Window }).window;
    this.target = target;
    this.win = resolvedWindow;

    const removers: (() => void)[] = [];
    const listen = (
      emitter: { addEventListener?: unknown; removeEventListener?: unknown } | undefined | null,
      type: string,
      handler: (event: never) => void,
      options?: AddEventListenerOptions,
    ) => {
      if (!emitter || typeof emitter.addEventListener !== "function") return;
      (emitter as EventTarget).addEventListener(type, handler as EventListener, options);
      removers.push(() => (emitter as EventTarget).removeEventListener(type, handler as EventListener, options));
    };

    listen(target, "pointerdown", this.handlePointerDown);
    listen(target, "pointermove", this.handlePointerMove);
    listen(target, "pointerup", this.handlePointerUp);
    listen(target, "pointercancel", this.handlePointerCancel);
    listen(target, "lostpointercapture", this.handlePointerCancel);
    listen(target, "contextmenu", this.handleContextMenu);
    // HUD buttons are siblings of the canvas (the title has no canvas at all).
    // Observe their pointer modality without capturing their clicks or queuing world input.
    const observeHudPointer = (event: PointerEvent) => {
      if (event.target === target) return;
      if (event.type === "pointerdown") {
        this.observe({ source: event.pointerType === "touch" ? "touch" : "mouse_button" });
      } else if (event.pointerType === "mouse") {
        this.observe({ source: "mouse_move", distancePx: Math.hypot(event.movementX, event.movementY) });
      }
    };
    listen(resolvedWindow, "pointerdown", observeHudPointer, { capture: true });
    listen(resolvedWindow, "pointermove", observeHudPointer, { capture: true });
    listen(resolvedWindow, "keydown", this.handleKeyDown);
    listen(resolvedWindow, "keyup", this.handleKeyUp);
    listen(resolvedWindow, "blur", this.handleFocusLoss);
    listen(resolvedWindow, "gamepadconnected", this.handleGamepadConnected);
    listen(resolvedWindow, "gamepaddisconnected", this.handleGamepadDisconnected);
    listen(resolvedWindow?.document, "visibilitychange", this.handleVisibility);
    listen(resolvedWindow?.document, "pointerlockchange", this.handlePointerLockChange);
    listen(resolvedWindow?.document, "pointerlockerror", this.handlePointerLockError);
    listen(resolvedWindow, "click", this.handleWindowClick);

    if (this.tracker.current === "mouse_keyboard" && typeof resolvedWindow?.matchMedia === "function") {
      try {
        if (resolvedWindow.matchMedia("(pointer: coarse)").matches) {
          this.fallbackModality = "mobile_touch";
          this.setModality("mobile_touch");
        }
      } catch {
        // matchMedia is advisory only.
      }
    }

    const detach = () => {
      this.releasePointerLock();
      for (const remove of removers.splice(0)) remove();
      if (this.detachFn === detach) {
        this.detachFn = undefined;
        this.target = undefined;
        this.win = undefined;
      }
      this.clear();
    };
    this.detachFn = detach;
    return detach;
  }

  /** HUD buttons (touch Inspect, chevrons, mode toggle) feed the same edge queue. */
  injectAction(action: GameAction): void {
    if (this.disposed) return;
    this.pressedQueue.add(action);
  }

  rumble(pattern: HapticPatternId): void {
    if (this.disposed) return;
    this.cancelRumble?.();
    this.cancelRumble = playHapticPattern(this.findGamepad(), pattern, this.schedule);
  }

  /** Releases every held key, pointer role, stick and pending edge (focus loss, zone load). */
  clear(): void {
    this.hoverLook = false;
    this.keysDown.clear();
    this.pressedQueue.clear();
    this.pointers.clear();
    this.stick = null;
    this.resetLook();
    this.tapQueued = false;
    this.padButtons = null;
    this.flick = { up: false, down: false, left: false, right: false };
    this.cancelRumble?.();
    this.cancelRumble = undefined;
  }

  dispose(): void {
    if (this.disposed) return;
    this.detachFn?.();
    this.clear();
    this.modalityListeners.clear();
    this.disposed = true;
  }

  /** Call exactly once per displayed frame. */
  poll(dtSeconds: number, viewport: { width: number; height: number }): InputFrame {
    const dt = Number.isFinite(dtSeconds) ? Math.min(Math.max(dtSeconds, 0), MAX_INPUT_DT_SECONDS) : 0;
    const context = this.context;
    const held = new Set<GameAction>();

    let walkForward = 0;
    let walkStrafe = 0;
    let brisk = false;
    let lookYaw = 0;
    let lookPitch = 0;
    let cursorX = 0;
    let cursorY = 0;

    // --- Keyboard -----------------------------------------------------------------
    for (const code of this.keysDown) {
      const action = mapKey(code, context);
      if (action) held.add(action);
      if (context === "free") {
        const axis = WALK_KEYS[code];
        if (axis) {
          walkForward += axis.forward;
          walkStrafe += axis.strafe;
        }
      }
    }
    if (context === "free" && BRISK_KEYS.some((code) => this.keysDown.has(code))) {
      brisk = true;
    }

    // --- Pointer look (displacement, consumed once, never scaled by dt) -----------
    if (context === "free" || context === "classic") {
      const { mouse, other } = this.lookScales;
      const touch = pointerLookDelta(this.lookPx.x, this.lookPx.y, viewport);
      const drag = pointerLookDelta(this.mouseLookPx.x, this.mouseLookPx.y, viewport);
      const locked = lockedLookDelta(this.lockedLookPx.x, this.lockedLookPx.y);
      lookYaw += touch.yaw * other + (drag.yaw + locked.yaw) * mouse;
      lookPitch += touch.pitch * other + (drag.pitch + locked.pitch) * mouse;
    }
    this.resetLook();

    // --- Touch virtual stick ------------------------------------------------------
    let touchStick: InputFrame["touchStick"] = null;
    if (this.stick && context === "free") {
      const { originX, originY, x, y } = this.stick;
      touchStick = { active: true, originX, originY, x, y };
      const magnitude = Math.hypot(x, y);
      if (magnitude > TOUCH_STICK_DEAD_ZONE) {
        // Linear response after the dead zone (the 1.5-power curve is for analog sticks).
        const scaled = (Math.min(magnitude, 1) - TOUCH_STICK_DEAD_ZONE) / (1 - TOUCH_STICK_DEAD_ZONE);
        walkForward += (-y / magnitude) * scaled;
        walkStrafe += (x / magnitude) * scaled;
        if (magnitude >= TOUCH_BRISK_MAGNITUDE) brisk = true;
      }
    } else if (this.tracker.current === "mobile_touch" && context === "free") {
      touchStick = { active: false, originX: 0, originY: 0, x: 0, y: 0 };
    }

    // --- Gamepad (standard mapping only) ------------------------------------------
    const pad = this.findGamepad();
    if (pad) {
      const buttons = pad.buttons.map((button) => button.pressed || button.value > 0.5);
      const previous = this.padButtons;
      let active = false;
      for (let index = 0; index < buttons.length; index += 1) {
        if (!buttons[index]) continue;
        const action = mapGamepadButton(index, context);
        if (action) held.add(action);
        if (previous && !previous[index]) {
          active = true;
          if (action) this.pressedQueue.add(action);
        }
      }
      if (previous && (context === "free" || context === "classic")) {
        const bothTriggers = Boolean(buttons[DUALSENSE_BUTTONS.l2] && buttons[DUALSENSE_BUTTONS.r2]);
        const prevBothTriggers = Boolean(previous[DUALSENSE_BUTTONS.l2] && previous[DUALSENSE_BUTTONS.r2]);
        if (bothTriggers && !prevBothTriggers) {
          active = true;
          this.pressedQueue.add("toggle_hud");
        }
      }
      this.padButtons = buttons;

      const left = radialDeadZone(pad.axes[0] ?? 0, pad.axes[1] ?? 0);
      const right = radialDeadZone(pad.axes[2] ?? 0, pad.axes[3] ?? 0);
      const rawLeft = Math.hypot(pad.axes[0] ?? 0, pad.axes[1] ?? 0);
      const rawRight = Math.hypot(pad.axes[2] ?? 0, pad.axes[3] ?? 0);
      if (rawLeft > GAMEPAD_ACTIVITY_AXIS || rawRight > GAMEPAD_ACTIVITY_AXIS) active = true;

      if (context === "free") {
        const walk = stickWalk(left);
        walkForward += walk.forward;
        walkStrafe += walk.strafe;
        if (GAMEPAD_BRISK_BUTTONS.some((index) => buttons[index])) brisk = true;
      } else if (context === "classic") {
        // Left stick: step forward/back and turn the node, one edge per flick.
        this.updateFlick("up", -(pad.axes[1] ?? 0), "step_forward");
        this.updateFlick("down", pad.axes[1] ?? 0, "step_back");
        this.updateFlick("left", -(pad.axes[0] ?? 0), "turn_left");
        this.updateFlick("right", pad.axes[0] ?? 0, "turn_right");
      } else {
        cursorX = left.x;
        cursorY = left.y;
      }
      if (context !== "classic") {
        this.flick = { up: false, down: false, left: false, right: false };
      }
      if (context !== "menu") {
        // Free: smooth look. Classic: free-pan within the node. Close-up: rotate artifact / dial.
        const look = stickLookDelta(right, dt);
        const scale = context === "free" || context === "classic" ? this.lookScales.other : 1;
        lookYaw += look.yaw * scale;
        lookPitch += look.pitch * scale;
      }
      if (active) this.observe({ source: "gamepad" });
    } else {
      this.padButtons = null;
    }

    const walk = context === "free" ? normalizeWalk(walkForward, walkStrafe) : { forward: 0, strafe: 0 };
    const pressed: ReadonlySet<GameAction> =
      this.pressedQueue.size > 0 ? new Set(this.pressedQueue) : EMPTY_ACTIONS;
    this.pressedQueue.clear();
    const tapped = this.tapQueued;
    this.tapQueued = false;
    const position = this.lastPointer ?? this.hoverPosition;

    return {
      modality: this.tracker.current,
      walk,
      brisk: context === "free" && brisk,
      look: { yaw: lookYaw + 0, pitch: lookPitch + 0 },
      cursorStick: { x: cursorX + 0, y: cursorY + 0 },
      pressed,
      held,
      pointer: position ? { x: position.x, y: position.y, tapped } : null,
      touchStick,
      pointerLocked: this.isPointerLocked(),
      mouseLook: this.mouseLookActive,
    };
  }

  // --- internals --------------------------------------------------------------------

  private updateFlick(direction: FlickDirection, value: number, action: GameAction): void {
    if (!this.flick[direction] && value >= FLICK_PRESS) {
      this.flick[direction] = true;
      this.pressedQueue.add(action);
    } else if (this.flick[direction] && value <= FLICK_RELEASE) {
      this.flick[direction] = false;
    }
  }

  private findGamepad(): Gamepad | null {
    let pads: readonly (Gamepad | null)[];
    try {
      pads = this.getGamepads();
    } catch {
      return null;
    }
    const usable = (pad: Gamepad | null | undefined): pad is Gamepad =>
      !!pad && pad.connected !== false && pad.mapping === "standard";
    if (this.padIndex !== null) {
      const preferred = pads.find((pad) => pad?.index === this.padIndex);
      if (usable(preferred)) return preferred;
    }
    for (const pad of pads) {
      if (usable(pad)) {
        if (this.padIndex !== pad.index) {
          this.padIndex = pad.index;
          this.padButtons = null;
        }
        return pad;
      }
    }
    // An unmapped controller needs an explicit adapter; it is ignored here.
    return null;
  }

  private setModality(next: InputModality): void {
    const before = this.tracker.current;
    if (before !== next) this.tracker.force(next);
    this.notifyIfChanged(before);
  }

  private observe(evidence: Parameters<ModalityTracker["observe"]>[0]): void {
    const before = this.tracker.current;
    this.tracker.observe(evidence, this.now());
    this.notifyIfChanged(before);
  }

  private notifyIfChanged(before: InputModality): void {
    const current = this.tracker.current;
    if (current === before) return;
    if (current !== "ps5_dualsense") this.fallbackModality = current;
    for (const listener of [...this.modalityListeners]) listener(current);
  }

  private isPointerLocked(): boolean {
    const locked = this.win?.document?.pointerLockElement;
    return !!locked && locked === this.target;
  }

  private resetLook(): void {
    this.lookPx = { x: 0, y: 0 };
    this.mouseLookPx = { x: 0, y: 0 };
    this.lockedLookPx = { x: 0, y: 0 };
  }

  private addLookPx(type: PointerTrack["type"], dx: number, dy: number, locked: boolean): void {
    if (locked && type !== "touch") {
      // Drop the occasional bogus jump some browsers report as the lock engages.
      if (Math.abs(dx) > POINTER_LOCK_MAX_EVENT_PX || Math.abs(dy) > POINTER_LOCK_MAX_EVENT_PX) return;
      this.lockedLookPx.x += dx;
      this.lockedLookPx.y += dy;
    } else if (type === "touch") {
      this.lookPx.x += dx;
      this.lookPx.y += dy;
    } else {
      this.mouseLookPx.x += dx;
      this.mouseLookPx.y += dy;
    }
  }

  /**
   * Asks for pointer lock on the target. Returns true when a request was actually issued (the
   * engaging click is then consumed); false when locking is not possible right now, so the
   * click keeps its ordinary meaning and drag-look stays the way to look around.
   */
  private requestPointerLock(): boolean {
    if (!this.lockWanted()) return false;
    if (this.issuePointerLock()) return true;
    if (this.context !== "free" || this.now() < this.relockBlockedUntilMs) return false;
    // No lock to be had from this browser or view: the click still enters mouse-look.
    this.hoverLook = true;
    this.resetLook();
    return true;
  }

  /** The browser refused a lock request: fall back to hover look if mouse-look is still wanted. */
  private lockRefused(): void {
    this.relockBlockedUntilMs = this.now() + RELOCK_COOLDOWN_MS;
    if (this.isPointerLocked()) return;
    if (this.context === "free" && !this.lockWanted()) return;
    this.hoverLook = true;
    this.resetLook();
  }

  /** `gesture`: called from a real click, which the browser accepts even right after an Esc release. */
  private issuePointerLock(gesture = false): boolean {
    if (!gesture && this.now() < this.relockBlockedUntilMs) return false;
    const target = this.target as (HTMLElement & { isConnected?: boolean }) | undefined;
    if (!target || typeof target.requestPointerLock !== "function" || target.isConnected === false) {
      return false;
    }
    try {
      const pending = target.requestPointerLock() as unknown;
      if (pending && typeof (pending as Promise<void>).then === "function") {
        (pending as Promise<void>).then(undefined, () => this.lockRefused());
      }
      return true;
    } catch {
      this.relockBlockedUntilMs = this.now() + RELOCK_COOLDOWN_MS;
      return false;
    }
  }

  private targetRect(): { left: number; width: number } | null {
    const target = this.target;
    if (!target || typeof target.getBoundingClientRect !== "function") return null;
    const rect = target.getBoundingClientRect();
    return rect.width > 0 ? { left: rect.left, width: rect.width } : null;
  }

  private readonly handlePointerDown = (event: PointerLikeEvent): void => {
    const type: PointerTrack["type"] =
      event.pointerType === "touch" ? "touch" : event.pointerType === "pen" ? "pen" : "mouse";
    const x = event.clientX ?? 0;
    const y = event.clientY ?? 0;
    const id = event.pointerId ?? 0;

    if (type === "touch") {
      this.observe({ source: "touch" });
    } else {
      if (detectModalityFromEvent(event) === "mouse_keyboard") this.observe({ source: "mouse_button" });
      if ((event.button ?? 0) !== 0) return; // Only the primary button looks or clicks.
    }

    let role: PointerRole = "tap";
    const roles = [...this.pointers.values()].map((track) => track.role);
    if (this.context === "free") {
      const rect = this.targetRect();
      const leftHalf = type === "touch" && rect !== null && x < rect.left + rect.width / 2;
      if (leftHalf && !this.stick) {
        role = "stick";
        this.stick = { pointerId: id, originX: x, originY: y, x: 0, y: 0 };
      } else if (!roles.includes("look")) {
        role = "look";
      }
    } else if (this.context === "classic" && !roles.includes("look")) {
      role = "look"; // Swipe / drag pans within the current node.
    }

    this.pointers.set(id, {
      id,
      type,
      role,
      startMs: this.now(),
      lastX: x,
      lastY: y,
      travelPx: 0,
      dragging: false,
    });
    this.lastPointer = { x, y };
    try {
      this.target?.setPointerCapture?.(id);
    } catch {
      // Capture is best-effort (synthetic events, already released pointers).
    }
  };

  private readonly handlePointerMove = (event: PointerLikeEvent): void => {
    const id = event.pointerId ?? 0;
    const x = event.clientX ?? 0;
    const y = event.clientY ?? 0;
    const locked = this.isPointerLocked();
    const track = this.pointers.get(id);

    if (!track) {
      if (event.pointerType === "touch") return;
      // Hovering mouse: position for cursors/highlights, plus pointer-lock look.
      const dx = locked ? event.movementX ?? 0 : this.hoverPosition ? x - this.hoverPosition.x : 0;
      const dy = locked ? event.movementY ?? 0 : this.hoverPosition ? y - this.hoverPosition.y : 0;
      if (!locked) {
        this.hoverPosition = { x, y };
        if (this.pointers.size === 0) this.lastPointer = { x, y };
        // Hover look: no button held, no lock. Skip the jump when the cursor re-enters elsewhere.
        if (this.hoverLook && this.context === "free" && (event.buttons ?? 0) === 0
          && Math.abs(dx) <= POINTER_LOCK_MAX_EVENT_PX && Math.abs(dy) <= POINTER_LOCK_MAX_EVENT_PX) {
          this.addLookPx("mouse", dx, dy, false);
        }
      } else if (this.context === "free" || this.context === "classic") {
        this.addLookPx("mouse", dx, dy, true);
      }
      const moved = Math.hypot(dx, dy);
      if (moved > 0) this.observe({ source: "mouse_move", distancePx: moved });
      return;
    }

    const dx = locked && track.type === "mouse" ? event.movementX ?? 0 : x - track.lastX;
    const dy = locked && track.type === "mouse" ? event.movementY ?? 0 : y - track.lastY;
    track.lastX = x;
    track.lastY = y;
    track.travelPx += Math.hypot(dx, dy);
    if (track.type !== "touch") this.hoverPosition = { x, y };
    if (!locked) this.lastPointer = { x, y };

    if (track.role === "stick" && this.stick && this.stick.pointerId === id) {
      let offsetX = x - this.stick.originX;
      let offsetY = y - this.stick.originY;
      const length = Math.hypot(offsetX, offsetY);
      if (length > TOUCH_STICK_RADIUS_PX) {
        // Floating stick: drag the origin along so the thumb never leaves the ring.
        const excess = (length - TOUCH_STICK_RADIUS_PX) / length;
        this.stick.originX += offsetX * excess;
        this.stick.originY += offsetY * excess;
        offsetX = x - this.stick.originX;
        offsetY = y - this.stick.originY;
      }
      this.stick.x = offsetX / TOUCH_STICK_RADIUS_PX;
      this.stick.y = offsetY / TOUCH_STICK_RADIUS_PX;
      return;
    }

    if (track.role === "look") {
      // Displacement inside the tap slop is discarded so a click never nudges the view.
      if (!track.dragging && track.travelPx > TAP_SLOP_PX[track.type]) track.dragging = true;
      if (track.dragging) this.addLookPx(track.type, dx, dy, locked);
    }
  };

  private readonly handlePointerUp = (event: PointerLikeEvent): void => {
    const id = event.pointerId ?? 0;
    const track = this.pointers.get(id);
    if (!track) return;
    this.releasePointer(id);
    const quick = this.now() - track.startMs <= TAP_MAX_DURATION_MS;    if (quick && track.travelPx <= TAP_SLOP_PX[track.type]) {
      if (this.isPointerLocked() && track.type === "mouse") {
        this.pressedQueue.add("interact");
      } else if (track.type === "mouse" && this.context === "free" && !this.hoverLook && this.requestPointerLock()) {
        // The click that captures the mouse only captures it.
      } else {
        // A linear conversation step: the click advances it AND takes mouse-look back.
        if (track.type === "mouse" && this.context !== "free") this.requestPointerLock();
        this.lastPointer = { x: event.clientX ?? track.lastX, y: event.clientY ?? track.lastY };
        this.tapQueued = true;
      }
    }
  };

  private readonly handlePointerCancel = (event: PointerLikeEvent): void => {
    this.releasePointer(event.pointerId ?? 0);
  };

  private releasePointer(id: number): void {
    this.pointers.delete(id);
    if (this.stick?.pointerId === id) this.stick = null;
    try {
      this.target?.releasePointerCapture?.(id);
    } catch {
      // Already released.
    }
  }

  private readonly handleContextMenu = (event: PointerLikeEvent): void => {
    if (this.context === "free" || this.context === "classic") event.preventDefault?.();
  };

  private readonly handleKeyDown = (event: KeyLikeEvent): void => {
    const code = event.code;
    if (!code) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return; // Leave browser shortcuts alone.
    const kind = targetKind(event.target);
    if (kind === "editable" && code !== "Escape") return;
    // The UI consumed this key itself (choice-list arrows, puzzle rotate keys).
    if (event.defaultPrevented) return;
    if (code === "Escape") {
      if (this.isPointerLocked()) {
        // The page sees Esc while locked (keyboard lock in full screen, some browsers): release
        // the mouse ourselves and open the pause menu with this single press.
        this.observe({ source: "key" });
        if (!this.releasingLock) {
          this.releasePointerLock();
          this.pressedQueue.add("menu");
        }
        return;
      }
      if (this.hoverLook && this.context === "free") {
        // Leave hover look and open the pause menu with this one press, like a held lock.
        this.observe({ source: "key" });
        this.hoverLook = false;
        this.pressedQueue.add("menu");
        return;
      }
      if (this.now() - this.lockReleasedAtMs < ESC_AFTER_UNLOCK_GRACE_MS) {
        // The browser already released the mouse with this Esc and the lock change opened the menu.
        this.observe({ source: "key" });
        return;
      }
    }
    if (kind === "activatable" && (code === "Enter" || code === "Space")) return;
    // In a panel, Tab keeps its accessibility meaning (focus traversal).
    if (code === "Tab" && this.context !== "free" && this.context !== "classic") return;

    this.observe({ source: "key" });
    const action = mapKey(code, this.context);
    const isWalkKey = this.context === "free" && (code in WALK_KEYS || BRISK_KEYS.includes(code));
    if (action || isWalkKey) {
      if (code === "Tab" || code === "Space" || code.startsWith("Arrow")) event.preventDefault?.();
    }
    if (this.keysDown.has(code) || event.repeat) {
      this.keysDown.add(code);
      return;
    }
    this.keysDown.add(code);
    if (action) this.pressedQueue.add(action);
  };

  private readonly handleKeyUp = (event: KeyLikeEvent): void => {
    if (event.code) this.keysDown.delete(event.code);
  };

  private readonly handleFocusLoss = (): void => {
    this.clear();
  };

  private readonly handleVisibility = (): void => {
    if (this.win?.document?.visibilityState === "hidden") this.clear();
  };

  private readonly handlePointerLockChange = (): void => {
    const locked = this.isPointerLocked();
    if (locked === this.wasLocked) return;
    this.wasLocked = locked;
    if (locked) this.hoverLook = false;
    // Pending deltas belong to the previous mode (raw counts vs. CSS px).
    this.mouseLookPx = { x: 0, y: 0 };
    this.lockedLookPx = { x: 0, y: 0 };
    if (!locked) {
      this.lockReleasedAtMs = this.now();
      if (!this.releasingLock) {
        // The browser took the mouse back (Esc, alt-tab, OS). Browsers refuse an immediate re-lock
        // without a gesture, and the player needs the cursor: open the pause menu.
        this.relockBlockedUntilMs = this.now() + RELOCK_COOLDOWN_MS;
        if (this.lockWanted()) this.pressedQueue.add("menu");
      }
    }
    this.releasingLock = false;
  };

  /**
   * A HUD click (Continue, a choice, Step back) is a user gesture: when the runtime says the
   * conversation continues or just ended in Free-Roam, it re-captures the mouse so the player is
   * back in mouse-look without another click. Clicks on the target go through pointerup instead.
   */
  private readonly handleWindowClick = (event: PointerLikeEvent & { readonly target?: unknown }): void => {
    if (this.isPointerLocked() || !this.lockResumeCheck) return;
    if (event.pointerType === "touch" || event.pointerType === "pen" || (event.button ?? 0) !== 0) return;
    const target = this.target as (HTMLElement & { contains?: (node: unknown) => boolean }) | undefined;
    if (target && event.target && typeof target.contains === "function" && target.contains(event.target)) return;
    if (event.target === target) return;
    if (!this.lockResumeCheck()) return;
    this.issuePointerLock(true);
  };

  private readonly handlePointerLockError = (): void => {
    this.lockRefused();
  };

  private readonly handleGamepadConnected = (): void => {
    // Connection alone is not "use"; resynchronise so held buttons do not fire edges.
    this.padButtons = null;
  };

  private readonly handleGamepadDisconnected = (): void => {
    this.padButtons = null;
    this.padIndex = null;
    this.flick = { up: false, down: false, left: false, right: false };
    this.cancelRumble?.();
    this.cancelRumble = undefined;
    if (this.tracker.current === "ps5_dualsense" && !this.findGamepad()) {
      this.setModality(this.fallbackModality);
    }
  };
}
