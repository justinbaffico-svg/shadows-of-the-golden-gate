import {
  usePuzzleMachine,
  type MachineOptions,
  type MachineState,
  type PuzzleLogic,
} from "../catA_electrical/kit/machine.js";
import { usePartPoses, useWorldFeedback, useWorldInput, useWorldModel, useWorldStatus } from "./hooks.js";
import type { PartPose, WorldInput, WorldPuzzleViewProps } from "./types.js";

interface DeviceView<S, A> extends MachineOptions {
  toAction(state: S, input: WorldInput): A | undefined;
  afterAction?(before: S, after: S, action: A): void;
  describe(state: S): Record<string, string>;
  poses(state: S): Record<string, PartPose>;
}

/** The reducer owns every cue and rumble. Forward its cue without adding another rumble. */
export function useDevice<S extends MachineState, A>(
  props: WorldPuzzleViewProps,
  logic: PuzzleLogic<S, A>,
  view: DeviceView<S, A>,
) {
  const feedback = useWorldFeedback(props);
  const machine = usePuzzleMachine(logic, { ...props, playCue: (cue) => feedback({ cue, rumble: null }) }, view);
  const { state, stateRef, dispatch, caption } = machine;
  const model = useWorldModel();
  useWorldInput((input) => {
    const before = stateRef.current;
    const action = view.toAction(before, input);
    if (action) {
      dispatch(action);
      view.afterAction?.(before, stateRef.current, action);
    }
  });
  usePartPoses(model, view.poses(state));
  useWorldStatus({ controls: view.describe(state), caption: caption.text, solved: state.status === "solved" });
  return { ...machine, model };
}
