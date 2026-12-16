/**
 * Tactile Kit — shared by `src/puzzles/catA_electrical/` and `src/puzzles/catC_city1/`.
 * See `machine.ts` (pure logic contract), `input.ts` (rotation / raw pad edges), `carry.ts`
 * (pick-up-and-place) and `parts.tsx` (board, knob, gauge, lamp, plates).
 */
export {
  NO_FX,
  clamp,
  replay,
  seededRandom,
  usePuzzleMachine,
  useSignalPulse,
  useTicker,
  type AnyPuzzleLogic,
  type Caption,
  type Fx,
  type HapticPattern,
  type Machine,
  type MachineOptions,
  type MachineState,
  type PuzzleLogic,
  type PuzzleStatus,
} from "./machine.js";
export {
  PAD,
  focusedControl,
  useAutoFocus,
  usePadButtons,
  useRotate,
  type RotateHandler,
} from "./input.js";
export { useCarry, type Carry, type CarryOptions, type PieceProps, type SlotProps } from "./carry.js";
export {
  Gauge,
  Knob,
  Lamp,
  Plate,
  PuzzleBoard,
  Screws,
  Tag,
  type BoardSkin,
  type GaugeProps,
  type GaugeZone,
  type KnobProps,
  type LampTone,
  type PuzzleBoardProps,
} from "./parts.js";
