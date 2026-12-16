import type { GameAction, InputContext } from "./types.js";

/**
 * Context-dependent bindings from docs/05 §3 (Laptop keyboard and PS5 DualSense).
 * Every binding here is edge-triggered by the InputManager.
 */

/** W3C "standard" gamepad button indices as reported for a DualSense. */
export const DUALSENSE_BUTTONS = {
  cross: 0,
  circle: 1,
  square: 2,
  triangle: 3,
  l1: 4,
  r1: 5,
  l2: 6,
  r2: 7,
  create: 8,
  options: 9,
  l3: 10,
  r3: 11,
  dpadUp: 12,
  dpadDown: 13,
  dpadLeft: 14,
  dpadRight: 15,
  ps: 16,
  touchpad: 17,
} as const;

const B = DUALSENSE_BUTTONS;

const GAMEPAD_BINDINGS: Readonly<Record<InputContext, Readonly<Record<number, GameAction>>>> = {
  // 3D Free-Roam: ✕ examine, ○ cancel item, △ notebook, □ phone, L1/R1 cycle item,
  // D-Pad quick-selects the inventory bar, R3/touchpad switches to Classic.
  free: {
    [B.cross]: "interact",
    [B.circle]: "cancel",
    [B.triangle]: "notebook",
    [B.square]: "phone",
    [B.l1]: "cycle_item_prev",
    [B.r1]: "cycle_item_next",
    [B.create]: "map",
    [B.options]: "menu",
    [B.l3]: "shimmer",
    [B.r3]: "toggle_nav",
    [B.touchpad]: "toggle_nav",
    [B.dpadUp]: "dpad_up",
    [B.dpadDown]: "dpad_down",
    [B.dpadLeft]: "dpad_left",
    [B.dpadRight]: "dpad_right",
  },
  // Classic Node: ✕ click/advance, ○ step back (reported as `cancel`; the rig maps it to
  // "previous node"), L1/R1 turn 90°, D-Pad snaps between facing-aware node directions.
  classic: {
    [B.cross]: "interact",
    [B.circle]: "cancel",
    [B.triangle]: "notebook",
    [B.square]: "phone",
    [B.l1]: "turn_left",
    [B.r1]: "turn_right",
    [B.create]: "map",
    [B.options]: "menu",
    [B.l3]: "shimmer",
    [B.r3]: "toggle_nav",
    [B.touchpad]: "toggle_nav",
    [B.dpadUp]: "step_forward",
    [B.dpadDown]: "step_back",
    [B.dpadLeft]: "step_left",
    [B.dpadRight]: "step_right",
  },
  // Close-up puzzle / dialogue: ✕ confirm, ○ exit, △ hint, □ reset, L1/R1 rotate dial,
  // D-Pad snaps between switches / dialogue lines, R3/touchpad toggles cursor vs. snap.
  closeup: {
    [B.cross]: "interact",
    [B.circle]: "cancel",
    [B.triangle]: "hint",
    [B.square]: "reset",
    [B.l1]: "turn_left",
    [B.r1]: "turn_right",
    [B.options]: "menu",
    [B.r3]: "toggle_cursor_snap",
    [B.touchpad]: "toggle_cursor_snap",
    [B.dpadUp]: "dpad_up",
    [B.dpadDown]: "dpad_down",
    [B.dpadLeft]: "dpad_left",
    [B.dpadRight]: "dpad_right",
  },
  // HUD panels (notebook, phone, map, title): △/□ toggle their panel, L1/R1 switch tabs.
  menu: {
    [B.cross]: "interact",
    [B.circle]: "cancel",
    [B.triangle]: "notebook",
    [B.square]: "phone",
    [B.l1]: "cycle_item_prev",
    [B.r1]: "cycle_item_next",
    [B.create]: "map",
    [B.options]: "menu",
    [B.dpadUp]: "dpad_up",
    [B.dpadDown]: "dpad_down",
    [B.dpadLeft]: "dpad_left",
    [B.dpadRight]: "dpad_right",
  },
};

export function mapGamepadButton(index: number, context: InputContext): GameAction | undefined {
  return GAMEPAD_BINDINGS[context][index];
}

/** Buttons that mean "brisk walk" while held in Free-Roam (L2 / R2). */
export const GAMEPAD_BRISK_BUTTONS: readonly number[] = [B.l2, B.r2];

const PANEL_KEYS: Readonly<Record<string, GameAction>> = {
  KeyI: "inventory",
  KeyJ: "notebook",
  KeyP: "phone",
  KeyM: "map",
};

const KEY_BINDINGS: Readonly<Record<InputContext, Readonly<Record<string, GameAction>>>> = {
  free: {
    ...PANEL_KEYS,
    KeyE: "interact",
    Enter: "interact",
    Space: "interact",
    Tab: "toggle_nav",
    Escape: "menu",
    KeyH: "shimmer",
    KeyU: "toggle_hud",
    Comma: "cycle_item_prev",
    Period: "cycle_item_next",
  },
  classic: {
    ...PANEL_KEYS,
    KeyE: "interact",
    Enter: "interact",
    Space: "interact",
    Tab: "toggle_nav",
    Escape: "menu",
    KeyH: "shimmer",
    KeyU: "toggle_hud",
    KeyW: "step_forward",
    ArrowUp: "step_forward",
    KeyS: "step_back",
    ArrowDown: "step_back",
    KeyA: "step_left",
    KeyD: "step_right",
    ArrowLeft: "turn_left",
    ArrowRight: "turn_right",
  },
  closeup: {
    KeyE: "interact",
    Enter: "interact",
    Space: "interact",
    Escape: "cancel",
    KeyH: "hint",
    KeyR: "reset",
    KeyJ: "notebook",
    BracketLeft: "turn_left",
    BracketRight: "turn_right",
    KeyW: "dpad_up",
    ArrowUp: "dpad_up",
    KeyS: "dpad_down",
    ArrowDown: "dpad_down",
    KeyA: "dpad_left",
    ArrowLeft: "dpad_left",
    KeyD: "dpad_right",
    ArrowRight: "dpad_right",
  },
  menu: {
    ...PANEL_KEYS,
    Enter: "interact",
    Escape: "cancel",
    ArrowUp: "dpad_up",
    ArrowDown: "dpad_down",
    ArrowLeft: "dpad_left",
    ArrowRight: "dpad_right",
  },
};

export function mapKey(code: string, context: InputContext): GameAction | undefined {
  return KEY_BINDINGS[context][code];
}

/** Held (non-edge) Free-Roam walk keys → signed axis contribution. */
export const WALK_KEYS: Readonly<Record<string, { forward: number; strafe: number }>> = {
  KeyW: { forward: 1, strafe: 0 },
  ArrowUp: { forward: 1, strafe: 0 },
  KeyS: { forward: -1, strafe: 0 },
  ArrowDown: { forward: -1, strafe: 0 },
  KeyA: { forward: 0, strafe: -1 },
  ArrowLeft: { forward: 0, strafe: -1 },
  KeyD: { forward: 0, strafe: 1 },
  ArrowRight: { forward: 0, strafe: 1 },
};

export const BRISK_KEYS: readonly string[] = ["ShiftLeft", "ShiftRight"];
