import type { SleuthMode } from "../../../contracts/puzzles.js";
import { NO_FX, type MachineState, type PuzzleLogic } from "../../catA_electrical/kit/machine.js";

/**
 * Throwaway rules for the B0 fixture (not a real puzzle): a pump handwheel raises the pressure
 * one 10 psi detent at a time and a knife switch sends it to line A or B. Solved when the
 * gauge reads the target and the switch is on B. Shaped like a real `PuzzleLogic` so the host is
 * proven against the kit's own machine hook.
 */

export type FixtureThrow = "a" | "off" | "b";

export interface FixtureState extends MachineState {
  readonly wheel: number;
  readonly blade: FixtureThrow;
}

export type FixtureAction =
  | { readonly type: "turn"; readonly delta: -1 | 1 }
  | { readonly type: "throw"; readonly position: FixtureThrow };

export const FIXTURE_ACTION_TYPES = ["turn", "throw"] as const;
export const WHEEL_DETENTS = 12;
export const PSI_PER_DETENT = 10;

export function targetDetent(mode: SleuthMode): number {
  return mode === "amateur" ? 4 : 7;
}

export function pressurePsi(state: Pick<FixtureState, "wheel">): number {
  return state.wheel * PSI_PER_DETENT;
}

function settle(state: FixtureState): FixtureState {
  const solved = state.blade === "b" && state.wheel === targetDetent(state.mode);
  return solved ? { ...state, status: "solved", fx: [{ cue: "sfx_knife_switch_clunk", say: "Line B holds pressure." }] } : state;
}

export const fixtureLogic: PuzzleLogic<FixtureState, FixtureAction> = {
  puzzleId: "puzzle_15_stained_glass_transom",
  create: (mode) => ({ mode, status: "open", fx: NO_FX, wheel: 0, blade: "off" }),
  reduce(state, action) {
    if (state.status !== "open") return state;
    if (action.type === "turn") {
      const wheel = Math.min(WHEEL_DETENTS - 1, Math.max(0, state.wheel + action.delta));
      if (wheel === state.wheel) return state;
      return settle({ ...state, wheel, fx: [{ cue: "sfx_safe_tumbler_click", rumble: "brass_tumbler_click" }] });
    }
    if (action.position === state.blade) return state;
    return settle({ ...state, blade: action.position, fx: [{ cue: "sfx_knife_switch_clunk", rumble: "heavy_knife_switch_clunk" }] });
  },
  solution(mode) {
    const turns: FixtureAction[] = Array.from({ length: targetDetent(mode) }, () => ({ type: "turn", delta: 1 }));
    return [...turns, { type: "throw", position: "b" }];
  },
};
