import type { SleuthMode } from "../../../contracts/puzzles.js";
import { NO_FX, type Fx, type MachineState, type PuzzleLogic } from "../kit/machine.js";

/**
 * Puzzle 01 — Victorian Knob-and-Tube Fuse & Knife-Switch Box (pure logic).
 *
 * The 1890s cellar panel feeds two 110V risers. Each of the five house circuits has a
 * double-throw copper knife switch: UP lands it on Riser A, DOWN on Riser B, CENTRE leaves it
 * open. Circuits on the same riser are in parallel, so their currents add (I = P / V). Each riser
 * is protected by one glass plug fuse; the other four of the six fuses wait in the spare rack.
 *
 * The house relay latches — parlor sconces lit, dumbwaiter motor turning — only when all five
 * circuits are closed, neither riser fuse has blown, and the dumbwaiter's brake coil rides the
 * same riser as its motor (the brake is tapped off the motor feed).
 *
 * Canonical solution (story-dag `hint_01_victorian_fuse_box`): the 30A fuse on the dumbwaiter
 * riser, the 20A fuse on the parlor riser.
 */

export const SUPPLY_VOLTS = 110;

export const FUSE_IDS = ["f10a", "f10b", "f15a", "f15b", "f20", "f30"] as const;
export type FuseId = (typeof FUSE_IDS)[number];

export const FUSE_RATING: Readonly<Record<FuseId, number>> = {
  f10a: 10,
  f10b: 10,
  f15a: 15,
  f15b: 15,
  f20: 20,
  f30: 30,
};

export const RISER_IDS = ["a", "b"] as const;
export type RiserId = (typeof RISER_IDS)[number];

export const SOCKET_IDS = ["riser_a", "riser_b", "rack_1", "rack_2", "rack_3", "rack_4"] as const;
export type SocketId = (typeof SOCKET_IDS)[number];

const RACK_SOCKETS: readonly SocketId[] = ["rack_1", "rack_2", "rack_3", "rack_4"];
const RISER_SOCKET: Readonly<Record<RiserId, SocketId>> = { a: "riser_a", b: "riser_b" };

export const RISER_NAME: Readonly<Record<RiserId, string>> = {
  a: "Riser A",
  b: "Riser B",
};

export const LOAD_IDS = ["sconces", "chandelier", "motor", "brake", "hall"] as const;
export type LoadId = (typeof LOAD_IDS)[number];

export interface LoadSpec {
  readonly name: string;
  readonly watts: number;
  /** Extra line lettered on the cloth tag. */
  readonly note?: string;
}

export const LOADS: Readonly<Record<LoadId, LoadSpec>> = {
  sconces: { name: "Parlor Sconces", watts: 1100 },
  chandelier: { name: "Parlor Chandelier", watts: 880 },
  motor: { name: "Dumbwaiter Motor", watts: 1650 },
  brake: { name: "Hoist Brake Coil", watts: 770, note: "rides the motor's riser" },
  hall: { name: "Back Hall Lamps", watts: 330 },
};

/** I = P / V at the panel's 110 volts. */
export function loadAmps(load: LoadId): number {
  return LOADS[load].watts / SUPPLY_VOLTS;
}

/** Knife-switch position: on Riser A, open, or on Riser B. */
export type Throw = RiserId | "off";

export interface FuseBoxState extends MachineState {
  /** Every socket always holds exactly one of the six fuses. */
  readonly sockets: Readonly<Record<SocketId, FuseId>>;
  readonly blown: readonly FuseId[];
  readonly throws: Readonly<Record<LoadId, Throw>>;
  /** Socket whose fuse has been unscrewed and is waiting to be swapped. */
  readonly selected: SocketId | null;
}

export type FuseBoxAction =
  | { readonly type: "tap_socket"; readonly socket: SocketId }
  | { readonly type: "cycle_fuse"; readonly socket: SocketId; readonly direction: -1 | 1 }
  | { readonly type: "throw"; readonly load: LoadId; readonly to: Throw };

/** One notch toward Riser A (-1, up) or Riser B (+1, down). */
export function nudgedThrow(current: Throw, direction: -1 | 1): Throw {
  if (direction === -1) return current === "b" ? "off" : "a";
  return current === "a" ? "off" : "b";
}

/** ✕ on a switch: open → Riser A → Riser B → open. */
export function cycledThrow(current: Throw): Throw {
  return current === "off" ? "a" : current === "a" ? "b" : "off";
}

export function riserFuse(state: FuseBoxState, riser: RiserId): FuseId {
  return state.sockets[RISER_SOCKET[riser]];
}

export function isBlown(state: FuseBoxState, fuse: FuseId): boolean {
  return state.blown.includes(fuse);
}

/** Current the closed circuits would draw from a riser (regardless of its fuse). */
export function riserDemandAmps(state: FuseBoxState, riser: RiserId): number {
  return LOAD_IDS.reduce((sum, load) => (state.throws[load] === riser ? sum + loadAmps(load) : sum), 0);
}

export function riserHolds(state: FuseBoxState, riser: RiserId): boolean {
  return !isBlown(state, riserFuse(state, riser));
}

/** Current actually flowing: zero through a blown fuse. */
export function riserAmps(state: FuseBoxState, riser: RiserId): number {
  return riserHolds(state, riser) ? riserDemandAmps(state, riser) : 0;
}

export function isEnergised(state: FuseBoxState, load: LoadId): boolean {
  const riser = state.throws[load];
  return riser !== "off" && riserHolds(state, riser);
}

/** The motor is live but its brake coil is not released on the same riser. */
export function isMotorBraked(state: FuseBoxState): boolean {
  return (
    isEnergised(state, "motor") &&
    !(isEnergised(state, "brake") && state.throws.brake === state.throws.motor)
  );
}

function relayLatches(state: FuseBoxState): boolean {
  return LOAD_IDS.every((load) => isEnergised(state, load)) && !isMotorBraked(state);
}

/** Blow any riser fuse carrying more than its rating, then test the house relay. */
function settle(state: FuseBoxState, fx: Fx[]): FuseBoxState {
  let blown = state.blown;
  for (const riser of RISER_IDS) {
    const fuse = state.sockets[RISER_SOCKET[riser]];
    if (blown.includes(fuse)) continue;
    const demand = riserDemandAmps(state, riser);
    if (demand > FUSE_RATING[fuse] + 1e-9) {
      blown = [...blown, fuse];
      fx.push({
        cue: "sfx_glass_fuse_blow",
        rumble: "electric_arc_buzz",
        say: `POP! The ${FUSE_RATING[fuse]}-amp fuse on ${RISER_NAME[riser]} blew. Tap the sooty fuse to re-thread its link.`,
      });
    }
  }
  const next: FuseBoxState = { ...state, blown, fx };
  if (!relayLatches(next)) return next;
  fx.push({
    cue: "sfx_dumbwaiter_pulley_glide",
    rumble: "default",
    say: "The house relay latches. Parlor sconces glow and the dumbwaiter motor hums to life.",
  });
  return { ...next, status: "solved", selected: null };
}

function swapSockets(
  sockets: Readonly<Record<SocketId, FuseId>>,
  first: SocketId,
  second: SocketId,
): Readonly<Record<SocketId, FuseId>> {
  return { ...sockets, [first]: sockets[second], [second]: sockets[first] };
}

function socketLabel(socket: SocketId): string {
  if (socket === "riser_a") return RISER_NAME.a;
  if (socket === "riser_b") return RISER_NAME.b;
  return "the spare rack";
}

function reduce(state: FuseBoxState, action: FuseBoxAction): FuseBoxState {
  if (state.status !== "open") return state;

  switch (action.type) {
    case "tap_socket": {
      const fuse = state.sockets[action.socket];
      if (state.selected === null && isBlown(state, fuse)) {
        const fx: Fx[] = [
          { rumble: "brass_tumbler_click", say: `Fresh fuse wire threaded through the ${FUSE_RATING[fuse]}-amp fuse.` },
        ];
        return settle({ ...state, blown: state.blown.filter((id) => id !== fuse) }, fx);
      }
      if (state.selected === null) {
        return {
          ...state,
          selected: action.socket,
          fx: [{ say: `Unscrewed the ${FUSE_RATING[fuse]}-amp fuse from ${socketLabel(action.socket)}. Choose a socket to trade with.` }],
        };
      }
      if (state.selected === action.socket) {
        return { ...state, selected: null, fx: [{ say: "Fuse screwed back in." }] };
      }
      const incoming = state.sockets[state.selected];
      const fx: Fx[] = [
        {
          cue: "sfx_safe_tumbler_click",
          rumble: "brass_tumbler_click",
          say: `Seated the ${FUSE_RATING[incoming]}-amp fuse in ${socketLabel(action.socket)}.`,
        },
      ];
      return settle(
        { ...state, sockets: swapSockets(state.sockets, state.selected, action.socket), selected: null },
        fx,
      );
    }

    case "cycle_fuse": {
      // L1 / R1 on a riser socket: rotate through the spare rack like a five-fuse ring.
      if (action.socket !== "riser_a" && action.socket !== "riser_b") return state;
      const ring: readonly SocketId[] = [action.socket, ...RACK_SOCKETS];
      const fuses = ring.map((socket) => state.sockets[socket]);
      const sockets = { ...state.sockets };
      ring.forEach((socket, index) => {
        const from = (index + action.direction + ring.length) % ring.length;
        sockets[socket] = fuses[from] as FuseId;
      });
      const seated = sockets[action.socket];
      const fx: Fx[] = [
        {
          cue: "sfx_safe_tumbler_click",
          rumble: "brass_tumbler_click",
          say: `Seated the ${FUSE_RATING[seated]}-amp fuse in ${socketLabel(action.socket)}.`,
        },
      ];
      return settle({ ...state, sockets, selected: null }, fx);
    }

    case "throw": {
      if (state.throws[action.load] === action.to) return state;
      const where = action.to === "off" ? "opened" : `thrown to ${RISER_NAME[action.to]}`;
      const fx: Fx[] = [
        {
          cue: "sfx_knife_switch_clunk",
          rumble: "heavy_knife_switch_clunk",
          say: `CLUNK. ${LOADS[action.load].name} ${where}.`,
        },
      ];
      const next = settle({ ...state, throws: { ...state.throws, [action.load]: action.to } }, fx);
      if (next.status === "open" && next.fx.length === 1 && isMotorBraked(next)) {
        fx.push({ say: "The motor strains: its brake coil is not live on the same riser." });
      }
      return next;
    }
  }
}

function create(mode: SleuthMode): FuseBoxState {
  return {
    mode,
    status: "open",
    fx: NO_FX,
    // Whoever cut the power left the two smallest fuses in the risers.
    sockets: {
      riser_a: "f10a",
      riser_b: "f15a",
      rack_1: "f30",
      rack_2: "f10b",
      rack_3: "f20",
      rack_4: "f15b",
    },
    blown: [],
    throws: { sconces: "off", chandelier: "off", motor: "off", brake: "off", hall: "off" },
    selected: null,
  };
}

/** 20A to the parlor riser (10 + 8 = 18A), 30A to the dumbwaiter riser (15 + 7 + 3 = 25A). */
function solution(): readonly FuseBoxAction[] {
  return [
    { type: "tap_socket", socket: "rack_3" },
    { type: "tap_socket", socket: "riser_a" },
    { type: "tap_socket", socket: "rack_1" },
    { type: "tap_socket", socket: "riser_b" },
    { type: "throw", load: "sconces", to: "a" },
    { type: "throw", load: "chandelier", to: "a" },
    { type: "throw", load: "motor", to: "b" },
    { type: "throw", load: "brake", to: "b" },
    { type: "throw", load: "hall", to: "b" },
  ];
}

/**
 * Controls worth a second look, for the Amateur hint shimmer: a blown fuse first, then the two
 * big fuses, then whichever switches are still open.
 */
export function suggestedControls(state: FuseBoxState): readonly string[] {
  if (state.status !== "open") return [];
  const blownSocket = SOCKET_IDS.find((socket) => isBlown(state, state.sockets[socket]));
  if (blownSocket) return [`socket:${blownSocket}`];
  const where = (fuse: FuseId) => SOCKET_IDS.find((socket) => state.sockets[socket] === fuse) as SocketId;
  const big = where("f30");
  if (big !== "riser_a" && big !== "riser_b") return [`socket:${big}`, "socket:riser_b"];
  const other: SocketId = big === "riser_a" ? "riser_b" : "riser_a";
  if (FUSE_RATING[state.sockets[other]] < 15) return [`socket:${where("f20")}`, `socket:${other}`];
  return LOAD_IDS.filter((load) => state.throws[load] === "off").map((load) => `switch:${load}`);
}

export const fuseBoxLogic: PuzzleLogic<FuseBoxState, FuseBoxAction> = {
  puzzleId: "puzzle_01_victorian_fuse_box",
  create,
  reduce,
  ...(import.meta.env?.DEV !== false ? { solution } : {}),
};
