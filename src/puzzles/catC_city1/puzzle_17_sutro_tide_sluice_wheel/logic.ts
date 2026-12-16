import type { SleuthMode } from "../../../contracts/puzzles.js";
import { NO_FX, type Fx, type MachineState, type PuzzleLogic } from "../../catA_electrical/kit/machine.js";

/**
 * Puzzle 17 — Sutro Baths Tide-Table & Sluice Wheel (pure logic).
 *
 * A container-pouring puzzle in the flooded ruins. Four rusted sluice gates join the basins:
 *
 *   Gate I    Upper basin    → West pool       (the old flume)
 *   Gate II   Middle pool    → West pool       (the weir)
 *   Gate III  Cave threshold → Middle pool     (the cave culvert into the Middle sump)
 *   Gate IV   West pool      → the Pacific     (the ocean surge gate; needs its valve wheel)
 *
 * Gates I–III hang on one corroded chain drive: opening one drops the other two shut. Gate IV has
 * its own wheel and stays where it is put. Water runs through an open gate until its source is
 * dry — except the culvert, which backs up once the Middle pool is brim-full.
 *
 * The West pool sits behind the crumbling seawall. Anything above the wall's 6 ft limit overtops
 * it, sluices down the overflow race and refloods the cave threshold: a setback, never a dead end.
 *
 * Release the cave latch below 1.5 ft with the ocean surge gate shut.
 *
 *   Amateur — ebb tide only.
 *   Master  — every third crank of any gate a Pacific swell arrives: through an open surge gate it
 *             dumps 3 ft into the West pool before that crank's water moves.
 *
 * Canonical order (story-dag `hint_17_sutro_sluice`): fit the wheel on Gate IV, empty the West
 * pool to the ocean, run Middle into West, run the cave threshold into Middle, shut the surge gate.
 */

export const POOL_IDS = ["upper", "middle", "west", "cave"] as const;
export type PoolId = (typeof POOL_IDS)[number];

export const GATE_IDS = ["g1", "g2", "g3", "g4"] as const;
export type GateId = (typeof GATE_IDS)[number];

const INNER_GATES: readonly GateId[] = ["g1", "g2", "g3"];

export interface GateSpec {
  readonly numeral: string;
  readonly name: string;
  readonly from: PoolId;
  readonly to: PoolId | "ocean";
}

export const GATES: Readonly<Record<GateId, GateSpec>> = {
  g1: { numeral: "I", name: "Upper flume gate", from: "upper", to: "west" },
  g2: { numeral: "II", name: "Middle weir gate", from: "middle", to: "west" },
  g3: { numeral: "III", name: "Cave culvert gate", from: "cave", to: "middle" },
  g4: { numeral: "IV", name: "Ocean surge gate", from: "west", to: "ocean" },
};

export const POOL_NAME: Readonly<Record<PoolId | "ocean", string>> = {
  upper: "Upper basin",
  middle: "Middle pool",
  west: "West pool",
  cave: "cave threshold",
  ocean: "Pacific",
};

/** Brim of each basin in feet. The West pool's brim is the seawall's overflow limit. */
export const CAPACITY_FT: Readonly<Record<PoolId, number>> = { upper: 9, middle: 6, west: 6, cave: 8 };
export const START_FT: Readonly<Record<PoolId, number>> = { upper: 9, middle: 5, west: 4, cave: 4.5 };

/** The cave threshold must drop below this to wade into the Point Lobos tunnel. */
export const GOAL_FT = 1.5;
export const SURGE_EVERY = 3;
export const SURGE_FT = 3;

export interface SluiceState extends MachineState {
  readonly levels: Readonly<Record<PoolId, number>>;
  readonly open: Readonly<Record<GateId, boolean>>;
  readonly wheelFitted: boolean;
  /** Gate cranks so far (fitting the wheel is not one). */
  readonly moves: number;
  /** What the last crank did, for the view's water animation. */
  readonly flowed: readonly GateId[];
  readonly overtoppedFt: number;
  readonly surge: "none" | "entered" | "blocked";
}

export type SluiceAction =
  | { readonly type: "fit_wheel" }
  | { readonly type: "release_latch" }
  /** Omit `open` to toggle. */
  | { readonly type: "turn"; readonly gate: GateId; readonly open?: boolean };

export function formatFeet(feet: number): string {
  return `${Number.isInteger(feet) ? feet : feet.toFixed(1)} ft`;
}

const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"] as const;

export function toRoman(value: number): string {
  return ROMAN[value] ?? String(value);
}

/** How a Master sleuth reads a depth off the carved tide marks. */
export function tideMarkReading(feet: number): string {
  if (feet <= 0) return "dry";
  const below = Math.floor(feet);
  if (below === feet) return `at mark ${toRoman(below)}`;
  return below === 0 ? "below mark I" : `between marks ${toRoman(below)} and ${toRoman(below + 1)}`;
}

/** Master only: cranks left before the next swell (1 = the very next crank). 0 on Amateur. */
export function cranksUntilSurge(state: SluiceState): number {
  if (state.mode !== "master") return 0;
  return SURGE_EVERY - (state.moves % SURGE_EVERY);
}

export function isCaveLow(state: SluiceState): boolean {
  return state.levels.cave < GOAL_FT;
}

interface Settled {
  readonly levels: Record<PoolId, number>;
  readonly flowed: GateId[];
  readonly overtoppedFt: number;
}

/** Let the water find its level through whatever is open. */
function settle(start: Readonly<Record<PoolId, number>>, open: Readonly<Record<GateId, boolean>>): Settled {
  const levels = { ...start };
  const flowed: GateId[] = [];
  let overtoppedFt = 0;
  const mark = (gate: GateId) => {
    if (!flowed.includes(gate)) flowed.push(gate);
  };
  const overtop = () => {
    const excess = levels.west - CAPACITY_FT.west;
    if (excess <= 0) return;
    levels.west = CAPACITY_FT.west;
    levels.cave = Math.min(CAPACITY_FT.cave, levels.cave + excess);
    overtoppedFt += excess;
  };

  for (let pass = 0; pass < 12; pass += 1) {
    let moved = false;
    overtop();
    for (const gate of INNER_GATES) {
      if (!open[gate]) continue;
      const { from, to } = GATES[gate];
      if (to === "ocean") continue;
      // Into the West pool everything runs (and may overtop); the culvert backs up at the brim.
      const amount = to === "west" ? levels[from] : Math.min(levels[from], CAPACITY_FT[to] - levels[to]);
      if (amount <= 0) continue;
      levels[from] -= amount;
      levels[to] += amount;
      mark(gate);
      moved = true;
      overtop();
    }
    if (open.g4 && levels.west > 0) {
      levels.west = 0;
      mark("g4");
      moved = true;
    }
    if (!moved) break;
  }
  return { levels, flowed, overtoppedFt };
}

function describe(
  gate: GateId,
  nowOpen: boolean,
  dropped: readonly GateId[],
  result: Settled,
  surge: SluiceState["surge"],
): string {
  const parts: string[] = [];
  if (surge === "entered") parts.push("A Pacific swell barrels in through the open surge gate!");
  if (surge === "blocked") parts.push("A swell booms against the shut surge gate.");
  parts.push(`Gate ${GATES[gate].numeral} groans ${nowOpen ? "open" : "shut"}.`);
  if (dropped.length > 0) {
    parts.push(`The chain drops Gate ${dropped.map((id) => GATES[id].numeral).join(" and ")} shut.`);
  }
  if (result.overtoppedFt > 0) {
    parts.push(
      `The West pool overtops the crumbling seawall: ${formatFeet(result.overtoppedFt)} sluices down the overflow race into the cave threshold!`,
    );
  } else {
    const inner = result.flowed.find((id) => id !== "g4");
    if (inner) {
      parts.push(`The ${POOL_NAME[GATES[inner].from]} runs into the ${POOL_NAME[GATES[inner].to]}.`);
    } else if (result.flowed.includes("g4")) {
      parts.push("The West pool drains out to sea on the ebb.");
    }
  }
  return parts.join(" ");
}

function reduce(state: SluiceState, action: SluiceAction): SluiceState {
  if (state.status !== "open") return state;

  if (action.type === "fit_wheel") {
    if (state.wheelFitted) return state;
    return {
      ...state,
      wheelFitted: true,
      flowed: [],
      overtoppedFt: 0,
      surge: "none",
      fx: [
        {
          cue: "sfx_brass_key_unlock",
          rumble: "brass_tumbler_click",
          say: "The rusted cast-iron wheel seats on Gate IV's square spindle.",
        },
      ],
    };
  }

  if (action.type === "release_latch") {
    const reading = state.mode === "amateur" ? formatFeet(state.levels.cave) : tideMarkReading(state.levels.cave);
    if (!isCaveLow(state) || state.open.g4) {
      const reason = state.open.g4 ? "The surge gate is open." : "Water still covers the threshold mark.";
      return { ...state, fx: [{ say: `The latch holds. Cave reading: ${reading}. ${reason}` }] };
    }
    return { ...state, status: "solved", fx: [{
      cue: "sfx_pocket_door_rumble", rumble: "default",
      say: `The cave reads ${reading}. The latch draws back and the basalt tunnel opens.`,
    }] };
  }

  const gate = action.gate;
  const target = action.open ?? !state.open[gate];
  if (gate === "g4" && !state.wheelFitted) {
    return { ...state, fx: [{ say: "Gate IV is a bare spindle. It needs its valve wheel before it will turn." }] };
  }
  if (state.open[gate] === target) return state;

  const open: Record<GateId, boolean> = { ...state.open, [gate]: target };
  const dropped: GateId[] = [];
  if (target && gate !== "g4") {
    for (const other of INNER_GATES) {
      if (other !== gate && open[other]) {
        open[other] = false;
        dropped.push(other);
      }
    }
  }

  const moves = state.moves + 1;
  const levels: Record<PoolId, number> = { ...state.levels };
  let surge: SluiceState["surge"] = "none";
  if (state.mode === "master" && moves % SURGE_EVERY === 0) {
    surge = open.g4 ? "entered" : "blocked";
    if (open.g4) levels.west += SURGE_FT;
  }

  const result = settle(levels, open);
  const fx: Fx[] = [
    {
      cue: "sfx_sluice_wheel_groan",
      rumble: "water_sluice_rumble",
      say: describe(gate, target, dropped, result, surge),
    },
  ];
  return {
    ...state,
    levels: result.levels,
    open,
    moves,
    flowed: result.flowed,
    overtoppedFt: result.overtoppedFt,
    surge,
    fx,
  };
}

function create(mode: SleuthMode): SluiceState {
  return {
    mode,
    status: "open",
    fx: NO_FX,
    levels: { ...START_FT },
    open: { g1: false, g2: false, g3: false, g4: false },
    wheelFitted: false,
    moves: 0,
    flowed: [],
    overtoppedFt: 0,
    surge: "none",
  };
}

/** The story hint's order; it also threads the Master swell (the third crank pours nothing west). */
function solution(): readonly SluiceAction[] {
  return [
    { type: "fit_wheel" },
    { type: "turn", gate: "g4", open: true },
    { type: "turn", gate: "g2", open: true },
    { type: "turn", gate: "g3", open: true },
    { type: "turn", gate: "g4", open: false },
    { type: "release_latch" },
  ];
}

/** The gate worth cranking next, for the Amateur hint shimmer. */
export function suggestedGate(state: SluiceState): GateId | null {
  if (state.status !== "open") return null;
  if (!state.wheelFitted) return "g4";
  if (isCaveLow(state)) return state.open.g4 ? "g4" : null;
  if (!state.open.g4) return "g4";
  if (state.levels.middle > 0) return state.open.g2 ? null : "g2";
  return state.open.g3 ? "g2" : "g3";
}

export const sutroSluiceLogic: PuzzleLogic<SluiceState, SluiceAction> = {
  puzzleId: "puzzle_17_sutro_tide_sluice_wheel",
  create,
  reduce,
  ...(import.meta.env?.DEV !== false ? { solution } : {}),
};
