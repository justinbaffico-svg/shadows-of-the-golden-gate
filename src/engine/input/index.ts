export {
  GAME_ACTIONS,
  type CanvasRect,
  type GameAction,
  type HapticPatternId,
  type HapticPulse,
  type InputContext,
  type InputFrame,
  type InputModality,
  type Vector2Like,
} from "./types.js";
export {
  MAX_INPUT_DT_SECONDS,
  POINTER_LOCK_MAX_EVENT_PX,
  POINTER_LOCK_RADIANS_PER_PX,
  POINTER_LOOK_GAIN,
  STICK_CURVE_EXPONENT,
  STICK_DEAD_ZONE,
  STICK_PITCH_RATE,
  STICK_YAW_RATE,
  lockedLookDelta,
  normalizeWalk,
  pointerLookDelta,
  radialDeadZone,
  stickLookDelta,
  stickWalk,
} from "./units.js";
export {
  MODALITY_HYSTERESIS,
  ModalityTracker,
  detectModalityFromEvent,
  type ModalityEvidence,
} from "./modality.js";
export {
  BRISK_KEYS,
  DUALSENSE_BUTTONS,
  GAMEPAD_BRISK_BUTTONS,
  WALK_KEYS,
  mapGamepadButton,
  mapKey,
} from "./bindings.js";
export { getActionPrompt, type ActionPrompt } from "./prompts.js";
export {
  HAPTIC_PATTERNS,
  hapticPatternDurationMs,
  playHapticPattern,
  type HapticScheduler,
} from "./haptics.js";
export {
  MAGNETIC_CURSOR,
  cursorCanActivate,
  cursorToNdc,
  projectHotspot,
  projectPointUnclipped,
  updateMagneticCursor,
  type CursorState,
  type CursorTarget,
} from "./cursor.js";
export {
  InputManager,
  TOUCH_STICK_RADIUS_PX,
  type InputManagerOptions,
  type LookScales,
} from "./InputManager.js";
export { publishReticle, reticleStore, type ReticleState } from "./reticle.js";
