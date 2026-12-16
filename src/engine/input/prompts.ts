import type { GameAction, InputContext, InputModality } from "./types.js";

/**
 * On-screen button prompts that swap with the detected modality
 * (`E / Click` vs `Tap` vs PlayStation `✕ ○ □ △ L1 R1`), per docs/05 §3.
 */

export interface ActionPrompt {
  readonly glyph: string;
  readonly label: string;
}

const LABELS: Readonly<Record<GameAction, string>> = {
  interact: "Examine",
  cancel: "Back",
  notebook: "Notebook",
  phone: "Phone",
  inventory: "Inventory",
  map: "Transit Map",
  menu: "Menu",
  toggle_nav: "Switch View",
  step_forward: "Step Forward",
  step_back: "Step Back",
  step_left: "Step Left",
  step_right: "Step Right",
  turn_left: "Turn Left",
  turn_right: "Turn Right",
  dpad_up: "Up",
  dpad_down: "Down",
  dpad_left: "Left",
  dpad_right: "Right",
  cycle_item_prev: "Previous Item",
  cycle_item_next: "Next Item",
  hint: "Hint",
  reset: "Reset",
  toggle_cursor_snap: "Cursor / Snap",
  shimmer: "Shimmer Clues",
  toggle_hud: "Toggle HUD",
};

function labelFor(action: GameAction, context: InputContext): string {
  if (action === "interact") {
    if (context === "classic") return "Select";
    if (context === "closeup" || context === "menu") return "Confirm";
    return "Examine";
  }
  if (action === "cancel") {
    if (context === "closeup") return "Exit Close-Up";
    if (context === "classic") return "Previous Node";
    return "Back";
  }
  if (action === "toggle_nav") {
    return context === "classic" ? "Switch to 3D Free-Roam" : "Switch to Classic";
  }
  if ((action === "turn_left" || action === "turn_right") && context === "closeup") {
    return action === "turn_left" ? "Rotate Counter-Clockwise" : "Rotate Clockwise";
  }
  if ((action === "cycle_item_prev" || action === "cycle_item_next") && context === "menu") {
    return action === "cycle_item_prev" ? "Previous Tab" : "Next Tab";
  }
  if (action === "notebook" && context === "closeup") {
    return "Reference Notes";
  }
  return LABELS[action];
}

function keyboardGlyph(action: GameAction, context: InputContext): string {
  switch (action) {
    case "interact":
      if (context === "free") return "E / Click";
      if (context === "classic") return "Click";
      return "Click / Enter";
    case "cancel":
      return "Esc";
    case "menu":
      return "Esc";
    case "notebook":
      return "J";
    case "phone":
      return "P";
    case "inventory":
      return "I";
    case "map":
      return "M";
    case "toggle_nav":
      return "Tab";
    case "step_forward":
      return "W / ↑";
    case "step_back":
      return "S / ↓";
    case "step_left":
      return "A";
    case "step_right":
      return "D";
    case "turn_left":
      return context === "closeup" ? "[" : "←";
    case "turn_right":
      return context === "closeup" ? "]" : "→";
    case "dpad_up":
      return "↑";
    case "dpad_down":
      return "↓";
    case "dpad_left":
      return "←";
    case "dpad_right":
      return "→";
    case "cycle_item_prev":
      return ",";
    case "cycle_item_next":
      return ".";
    case "hint":
      return "H";
    case "reset":
      return "R";
    case "toggle_cursor_snap":
      return "Mouse";
    case "shimmer":
      return "H";
    case "toggle_hud":
      return "U";
  }
}

function touchGlyph(action: GameAction): string {
  switch (action) {
    case "turn_left":
    case "turn_right":
    case "dpad_left":
    case "dpad_right":
    case "dpad_up":
    case "dpad_down":
      return "Swipe";
    case "step_forward":
    case "step_back":
    case "step_left":
    case "step_right":
      return "Tap ›";
    case "toggle_cursor_snap":
      return "Touch";
    default:
      return "Tap";
  }
}

function dualSenseGlyph(action: GameAction, context: InputContext): string {
  switch (action) {
    case "interact":
      return "✕";
    case "cancel":
      return "○";
    case "notebook":
      // △ is "Puzzle Hint / Reference Notes" in a close-up.
      return "△";
    case "hint":
      return "△";
    case "phone":
      return "□";
    case "reset":
      return "□";
    case "inventory":
      return "D-Pad";
    case "map":
      return "CREATE";
    case "menu":
      return "OPTIONS";
    case "toggle_nav":
    case "toggle_cursor_snap":
      return "R3";
    case "turn_left":
      return "L1";
    case "turn_right":
      return "R1";
    case "cycle_item_prev":
      return "L1";
    case "cycle_item_next":
      return "R1";
    case "step_forward":
      return context === "classic" ? "D-Pad ↑" : "L-Stick ↑";
    case "step_back":
      return context === "classic" ? "D-Pad ↓" : "L-Stick ↓";
    case "step_left":
      return context === "classic" ? "D-Pad ←" : "L-Stick ←";
    case "step_right":
      return context === "classic" ? "D-Pad →" : "L-Stick →";
    case "dpad_up":
      return "D-Pad ↑";
    case "dpad_down":
      return "D-Pad ↓";
    case "dpad_left":
      return "D-Pad ←";
    case "dpad_right":
      return "D-Pad →";
    case "shimmer":
      return "L3";
    case "toggle_hud":
      return "L2 + R2";
  }
}

export function getActionPrompt(
  action: GameAction,
  modality: InputModality,
  context: InputContext,
): ActionPrompt {
  const label = labelFor(action, context);
  switch (modality) {
    case "mouse_keyboard":
      return { glyph: keyboardGlyph(action, context), label };
    case "mobile_touch":
      return { glyph: touchGlyph(action), label };
    case "ps5_dualsense":
      return { glyph: dualSenseGlyph(action, context), label };
  }
}
