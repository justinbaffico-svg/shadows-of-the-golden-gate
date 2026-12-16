export { PuzzleHost } from "./PuzzleHost.js";
export {
  PUZZLE_LOADERS,
  getPuzzleComponent,
  isPuzzleRegistered,
  registerPuzzle,
  registerPuzzleComponent,
  unregisterPuzzle,
  unregisteredPuzzleIds,
  type PuzzleLoader,
} from "./PuzzleRegistry.js";
export type { PuzzleComponent, PuzzleComponentProps } from "./types.js";
