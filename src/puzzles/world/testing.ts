import type { SleuthMode } from "../../contracts/puzzles.js";
import type { MachineState, PuzzleLogic } from "../catA_electrical/kit/machine.js";
import type { WorldInput, WorldViewManifest } from "./types.js";

/**
 * Check B1 helpers (docs/12 section 3.6), WebGL-free. A view keeps its input-to-action mapping
 * pure (`toActions(state, input)`), so the tests can drive the real rules through it.
 */

/** The `type` (or `kind`) field of an action, for "dispatches no action the logic does not define". */
export function actionTypesOf(actions: readonly unknown[]): Set<string> {
  const types = new Set<string>();
  for (const action of actions) {
    if (action && typeof action === "object") {
      const record = action as { type?: unknown; kind?: unknown };
      const tag = typeof record.type === "string" ? record.type : typeof record.kind === "string" ? record.kind : undefined;
      if (tag) types.add(tag);
    }
  }
  return types;
}

export interface ReplayThroughViewResult<S, A> {
  readonly state: S;
  /** Every action the view produced, in order. */
  readonly dispatched: readonly A[];
  /** Inputs that the test asked for but whose control id is not in the manifest. */
  readonly unknownControls: readonly string[];
}

/**
 * Replay a `PuzzleLogic`'s canonical solution through a world view: for each solution action,
 * `inputsFor(state, action)` names the player inputs that should produce it; the view's
 * `toActions` turns them back into actions, which go through the real reducer.
 */
export function replayThroughView<S extends MachineState, A>(options: {
  readonly logic: PuzzleLogic<S, A>;
  readonly mode: SleuthMode;
  readonly manifest: Pick<WorldViewManifest, "controls">;
  readonly inputsFor: (state: S, action: A) => readonly WorldInput[];
  readonly toActions: (state: S, input: WorldInput) => readonly A[];
  readonly actions?: readonly A[];
}): ReplayThroughViewResult<S, A> {
  const { logic, mode, manifest } = options;
  const ids = new Set(manifest.controls.map((control) => control.id));
  let state = logic.create(mode);
  const dispatched: A[] = [];
  const unknownControls: string[] = [];
  for (const target of options.actions ?? logic.solution!(mode)) {
    for (const input of options.inputsFor(state, target)) {
      if (!ids.has(input.controlId)) unknownControls.push(input.controlId);
      for (const action of options.toActions(state, input)) {
        dispatched.push(action);
        state = logic.reduce(state, action);
      }
    }
  }
  return { state, dispatched, unknownControls };
}

/**
 * The `model.ts` counterpart: replay inputs through a view's pure `apply(state, input)` (which
 * calls the model's own functions) from the model's initial state.
 */
export function replayModelInputs<S>(initial: S, apply: (state: S, input: WorldInput) => S, inputs: readonly WorldInput[]): S {
  let state = initial;
  for (const input of inputs) state = apply(state, input);
  return state;
}
