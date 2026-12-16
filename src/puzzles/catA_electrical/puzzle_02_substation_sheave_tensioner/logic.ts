import type { SleuthMode } from "../../../contracts/puzzles.js";
import { NO_FX, type Fx, type MachineState, type PuzzleLogic } from "../kit/machine.js";

/**
 * Puzzle 02 — 600V DC Cable Car Substation & Spinning Sheave Tensioner (pure logic).
 *
 * Stage 1 — electrical isolation. The 600V traction busbar feeds three auxiliary feeder breaker
 * relays through the MAIN disconnect. A mechanical interlock bar chains the feeders: feeder II
 * will not trip until feeder I is open, feeder III not until feeder II is open (and they re-close
 * in the reverse order). Opening MAIN while any feeder still carries traction load draws a
 * 600-volt arc: the Second Chance hazard. Opening it on a dead bus isolates the vault.
 *
 * Stage 2 — cable tension. The 1.25-inch haulage rope runs across five grooved idler pulleys
 * A–E and hangs a hydraulic counterweight. Rope tension = counterweight × (1 + the ratios of the
 * engaged idlers). The rope slips unless it wraps at least three idlers, and it cannot wrap two
 * neighbouring idlers. Throwing the sheave clutch tests the rig: it holds only at exactly
 * 14,500 lbs.
 *
 * Canonical solution (story-dag `hint_02_substation_sheave`): trip feeders 1 → 3, then MAIN;
 * route the rope over idlers A, C and E.
 */

export const TARGET_TENSION_LBS = 14_500;

export const RELAY_IDS = ["feeder_1", "feeder_2", "feeder_3", "main"] as const;
export type RelayId = (typeof RELAY_IDS)[number];
export const FEEDER_IDS = ["feeder_1", "feeder_2", "feeder_3"] as const;
export type FeederId = (typeof FEEDER_IDS)[number];

export interface RelaySpec {
  /** Plain name, engraved on the Amateur plates. */
  readonly name: string;
  /** Schematic wire number: the only label on Master. */
  readonly wire: string;
  /** Traction load carried while closed (amperes). */
  readonly amps: number;
}

export const RELAYS: Readonly<Record<RelayId, RelaySpec>> = {
  feeder_1: { name: "Feeder I", wire: "#151-F", amps: 180 },
  feeder_2: { name: "Feeder II", wire: "#217-F", amps: 140 },
  feeder_3: { name: "Feeder III", wire: "#305-F", amps: 220 },
  main: { name: "Main Disconnect", wire: "#402-DC", amps: 0 },
};

/** The ground return on the schematic card. It has no relay: it is never broken. */
export const GROUND_WIRE = "#118-GND";

/**
 * Left-to-right order of the four relays on the switchboard. Amateur mounts them in service
 * order; on Master a past repair left them out of order, so the schematic wire numbers are the
 * only way to tell which is which.
 */
export function relayBoardOrder(mode: SleuthMode): readonly RelayId[] {
  return mode === "amateur"
    ? ["feeder_1", "feeder_2", "feeder_3", "main"]
    : ["feeder_2", "main", "feeder_3", "feeder_1"];
}

export const PULLEY_IDS = ["A", "B", "C", "D", "E"] as const;
export type PulleyId = (typeof PULLEY_IDS)[number];

/** Mechanical ratio each idler adds to the counterweight's pull when the rope wraps it. */
export const PULLEY_RATIO: Readonly<Record<PulleyId, number>> = {
  A: 0.6,
  B: 0.7,
  C: 0.8,
  D: 0.9,
  E: 0.5,
};

export const COUNTERWEIGHT_MIN_LBS = 3_000;
export const COUNTERWEIGHT_MAX_LBS = 7_000;
export const COUNTERWEIGHT_STEP_LBS = 250;

export type Stage = "isolate" | "tension";
export type SlipReason = "too_few_wraps" | "neighbouring_idlers";

export interface SubstationState extends MachineState {
  readonly stage: Stage;
  /** true = closed (carrying current). */
  readonly relays: Readonly<Record<RelayId, boolean>>;
  /** true = swung into the rope path. */
  readonly pulleys: Readonly<Record<PulleyId, boolean>>;
  readonly counterweightLbs: number;
  /** Bumps whenever a throw is refused, so the view can rattle the control once. */
  readonly refusals: number;
  readonly lastRefused: string | null;
}

export type SubstationAction =
  | { readonly type: "relay"; readonly relay: RelayId }
  | { readonly type: "pulley"; readonly pulley: PulleyId }
  | { readonly type: "trim"; readonly direction: -1 | 1 }
  | { readonly type: "clutch" };

/** Traction current on the busbar: zero once MAIN is open. */
export function busLoadAmps(state: SubstationState): number {
  if (!state.relays.main) return 0;
  return FEEDER_IDS.reduce((sum, feeder) => (state.relays[feeder] ? sum + RELAYS[feeder].amps : sum), 0);
}

export function isBusLive(state: SubstationState): boolean {
  return state.relays.main;
}

/** The load side of a relay is energised. */
export function isRelayLive(state: SubstationState, relay: RelayId): boolean {
  return state.relays.main && state.relays[relay];
}

/** Why the interlock bar refuses to move a feeder, or null if it is free. */
export function feederInterlock(state: SubstationState, feeder: FeederId): string | null {
  const index = FEEDER_IDS.indexOf(feeder);
  if (state.relays[feeder]) {
    const upstream = FEEDER_IDS[index - 1];
    if (upstream && state.relays[upstream]) return upstream;
    return null;
  }
  const downstream = FEEDER_IDS[index + 1];
  if (downstream && !state.relays[downstream]) return downstream;
  return null;
}

export function engagedPulleys(state: SubstationState): readonly PulleyId[] {
  return PULLEY_IDS.filter((pulley) => state.pulleys[pulley]);
}

export function tensionLbs(state: SubstationState): number {
  const ratio = engagedPulleys(state).reduce((sum, pulley) => sum + PULLEY_RATIO[pulley], 1);
  return Math.round(state.counterweightLbs * ratio);
}

/** What one idler adds at the current counterweight (the Amateur contribution plates). */
export function pulleyContributionLbs(state: SubstationState, pulley: PulleyId): number {
  return Math.round(state.counterweightLbs * PULLEY_RATIO[pulley]);
}

export function slipReason(state: SubstationState): SlipReason | null {
  const engaged = PULLEY_IDS.map((pulley) => state.pulleys[pulley]);
  if (engaged.some((on, index) => on && engaged[index + 1] === true)) return "neighbouring_idlers";
  if (engaged.filter(Boolean).length < 3) return "too_few_wraps";
  return null;
}

function refuse(state: SubstationState, control: string, fx: Fx): SubstationState {
  return { ...state, refusals: state.refusals + 1, lastRefused: control, fx: [fx] };
}

function formatLbs(lbs: number): string {
  return lbs.toLocaleString("en-US");
}

function relayName(state: SubstationState, relay: RelayId): string {
  return state.mode === "amateur" ? RELAYS[relay].name : `Relay ${RELAYS[relay].wire}`;
}

function reduceRelay(state: SubstationState, relay: RelayId): SubstationState {
  if (state.stage !== "isolate") return state;

  if (relay === "main") {
    if (FEEDER_IDS.some((feeder) => state.relays[feeder])) {
      return {
        ...state,
        status: "failed",
        relays: { ...state.relays, main: false },
        fx: [
          {
            cue: "sfx_electric_arc_buzz",
            rumble: "electric_arc_buzz",
            say: `CRACK! A blue 600-volt arc leaps the main disconnect: it was pulled with ${busLoadAmps(state)} amperes still on the bus.`,
          },
        ],
      };
    }
    return {
      ...state,
      stage: "tension",
      relays: { ...state.relays, main: false },
      lastRefused: null,
      fx: [
        {
          cue: "sfx_knife_switch_clunk",
          rumble: "heavy_knife_switch_clunk",
          say: "CLUNK. Main disconnect open on a dead bus. The vault is isolated: the sheave pit gate swings free.",
        },
      ],
    };
  }

  const blocker = feederInterlock(state, relay);
  if (blocker) {
    return refuse(state, `relay:${relay}`, {
      cue: "sfx_locked_latch_rattle",
      rumble: "brass_tumbler_click",
      say: `Clack. The interlock bar holds ${relayName(state, relay)} fast: another feeder must move first.`,
    });
  }
  const closing = !state.relays[relay];
  const next: SubstationState = {
    ...state,
    relays: { ...state.relays, [relay]: closing },
    lastRefused: null,
    fx: NO_FX,
  };
  const load = busLoadAmps(next);
  return {
    ...next,
    fx: [
      {
        cue: "sfx_knife_switch_clunk",
        rumble: "heavy_knife_switch_clunk",
        say: `CLUNK. ${relayName(state, relay)} ${closing ? "closed" : "tripped"}. ${
          load === 0 ? "The busbar carries no load." : `Bus load ${load} amperes.`
        }`,
      },
    ],
  };
}

function reduce(state: SubstationState, action: SubstationAction): SubstationState {
  if (state.status !== "open") return state;

  switch (action.type) {
    case "relay":
      return reduceRelay(state, action.relay);

    case "pulley": {
      if (state.stage !== "tension") return state;
      const engaging = !state.pulleys[action.pulley];
      return {
        ...state,
        pulleys: { ...state.pulleys, [action.pulley]: engaging },
        lastRefused: null,
        fx: [
          {
            cue: "sfx_cannon_traverse_crank",
            rumble: "brass_tumbler_click",
            say: engaging
              ? `Idler ${action.pulley} swung up into the rope path.`
              : `Idler ${action.pulley} dropped clear of the rope.`,
          },
        ],
      };
    }

    case "trim": {
      if (state.stage !== "tension") return state;
      const lbs = Math.min(
        COUNTERWEIGHT_MAX_LBS,
        Math.max(COUNTERWEIGHT_MIN_LBS, state.counterweightLbs + action.direction * COUNTERWEIGHT_STEP_LBS),
      );
      if (lbs === state.counterweightLbs) return state;
      return {
        ...state,
        counterweightLbs: lbs,
        lastRefused: null,
        fx: [{ rumble: "brass_tumbler_click", say: `Hydraulic counterweight set to ${formatLbs(lbs)} lbs.` }],
      };
    }

    case "clutch": {
      if (state.stage !== "tension") return state;
      const slip = slipReason(state);
      if (slip) {
        return refuse(state, "clutch", {
          cue: "sfx_cannon_traverse_crank",
          rumble: "cannon_gear_grind",
          say:
            slip === "too_few_wraps"
              ? "The sheave turns but the rope squeals and slips: too little wrap to bite. It needs three idlers."
              : "The rope jams where it tries to bend around two neighbouring idlers. It slips off the groove.",
        });
      }
      const tension = tensionLbs(state);
      if (tension !== TARGET_TENSION_LBS) {
        const amateur = state.mode === "amateur";
        return refuse(state, "clutch", {
          cue: "sfx_cannon_traverse_crank",
          rumble: "cannon_gear_grind",
          say:
            tension < TARGET_TENSION_LBS
              ? `The rope sags and the grip will not hold${amateur ? ` at ${formatLbs(tension)} lbs` : ""}: too slack.`
              : `The rope sings like a wire${amateur ? ` at ${formatLbs(tension)} lbs` : ""}: too tight. Ease the counterweight.`,
        });
      }
      return {
        ...state,
        status: "solved",
        lastRefused: null,
        fx: [
          {
            cue: "sfx_cable_car_bell_single",
            rumble: "default",
            say: "The sheave spins up at exactly 14,500 lbs. And there, spliced into the conduit: a wiretap that does not belong.",
          },
        ],
      };
    }
  }
}

function create(mode: SleuthMode): SubstationState {
  return {
    mode,
    status: "open",
    fx: NO_FX,
    stage: "isolate",
    relays: { feeder_1: true, feeder_2: true, feeder_3: true, main: true },
    // The saboteur left the rope on two idlers only, with the counterweight bled down.
    pulleys: { A: false, B: true, C: false, D: true, E: false },
    counterweightLbs: 3_500,
    refusals: 0,
    lastRefused: null,
  };
}

/** Feeders 1 → 3, MAIN, rope over A · C · E, counterweight to 5,000 lbs (5,000 × 2.9 = 14,500). */
function solution(): readonly SubstationAction[] {
  const trims: SubstationAction[] = Array.from({ length: 6 }, () => ({ type: "trim", direction: 1 }));
  return [
    { type: "relay", relay: "feeder_1" },
    { type: "relay", relay: "feeder_2" },
    { type: "relay", relay: "feeder_3" },
    { type: "relay", relay: "main" },
    { type: "pulley", pulley: "B" },
    { type: "pulley", pulley: "D" },
    { type: "pulley", pulley: "A" },
    { type: "pulley", pulley: "C" },
    { type: "pulley", pulley: "E" },
    ...trims,
    { type: "clutch" },
  ];
}

/** Controls worth a look next, for the Amateur hint shimmer. */
export function suggestedControls(state: SubstationState): readonly string[] {
  if (state.status !== "open") return [];
  if (state.stage === "isolate") {
    const next = FEEDER_IDS.find((feeder) => state.relays[feeder]);
    return [next ? `relay:${next}` : "relay:main"];
  }
  const wrong = PULLEY_IDS.filter((pulley) => state.pulleys[pulley] !== (pulley === "A" || pulley === "C" || pulley === "E"));
  if (wrong.length > 0) return wrong.map((pulley) => `pulley:${pulley}`);
  return tensionLbs(state) === TARGET_TENSION_LBS ? ["clutch"] : ["trim"];
}

export const substationLogic: PuzzleLogic<SubstationState, SubstationAction> = {
  puzzleId: "puzzle_02_substation_sheave_tensioner",
  create,
  reduce,
  ...(import.meta.env?.DEV !== false ? { solution } : {}),
};
