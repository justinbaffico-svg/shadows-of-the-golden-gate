import type { SleuthMode } from "../../../contracts/puzzles.js";
import { NO_FX, type Fx, type MachineState, type PuzzleLogic } from "../../catA_electrical/kit/machine.js";

/**
 * Puzzle 15 — Victorian Stained-Glass Transom Restoration (pure logic).
 *
 * The 1886 fanlight is a half-round of lead came inside a rectangular transom, 20 channels in all:
 *
 *   ring 0  the sunburst rosette (one half-disc)
 *   ring 1  3 inner wedges        (60° each)
 *   ring 2  7 middle panes        (180/7° each)
 *   ring 3  7 outer arch bevels   (180/7° each, aligned with the panes)
 *   ring 4  2 corner spandrels    (the transom's upper corners, outside the arch)
 *
 * Twenty loose shards in ruby, amber and emerald must be seated so that no two shards of one
 * colour share a lead line (meeting only at a point is fine). A shard only fits a channel of its
 * own cut, and only once it has been turned square to the came (`turns === 0`).
 *
 * The slot polygons and the lead-line adjacency graph are generated from the ring data below, so
 * the tests can check them. With the rosette amber, this graph has exactly eight proper
 * 3-colourings; the shard supply narrows that to a mirror pair, and Amateur's two pre-leaded
 * corner spandrels leave exactly one.
 *
 *   Amateur — corner anchors pre-seated and locked; clashing neighbours are called out.
 *   Master  — empty frame; a finished-but-wrong window only says that light is bleeding somewhere.
 */

export const GLASS_COLORS = ["ruby", "amber", "emerald"] as const;
export type GlassColor = (typeof GLASS_COLORS)[number];

export const SHAPE_CLASSES = ["sunburst", "wedge", "pane", "arch", "spandrel"] as const;
export type ShapeClass = (typeof SHAPE_CLASSES)[number];

export const SHAPE_LABEL: Readonly<Record<ShapeClass, string>> = {
  sunburst: "sunburst rosette",
  wedge: "inner wedge",
  pane: "middle pane",
  arch: "arch bevel",
  spandrel: "corner spandrel",
};

/** Ring boundaries of the fan, in window units (the fan's outer radius is 100). */
export const FAN_RADII = [25, 50, 75, 100] as const;
export const RING_COUNTS = { wedge: 3, pane: 7, arch: 7 } as const;

export type SlotId = string;
export type ShardId = string;

export interface SlotSpec {
  readonly id: SlotId;
  readonly shape: ShapeClass;
  /** 0 rosette, 1 wedges, 2 panes, 3 arch bevels, 4 spandrels. */
  readonly ring: 0 | 1 | 2 | 3 | 4;
  /** Angular span in degrees: 0 is the left end of the sill, 90 the crown, 180 the right end. */
  readonly a0: number;
  readonly a1: number;
  readonly r0: number;
  readonly r1: number;
  readonly label: string;
}

function ringSlots(
  shape: "wedge" | "pane" | "arch",
  ring: 1 | 2 | 3,
  r0: number,
  r1: number,
): SlotSpec[] {
  const count = RING_COUNTS[shape];
  return Array.from({ length: count }, (_, index) => ({
    id: `${shape}_${index}`,
    shape,
    ring,
    a0: (180 * index) / count,
    a1: (180 * (index + 1)) / count,
    r0,
    r1,
    label: `${SHAPE_LABEL[shape]} ${index + 1} of ${count}`,
  }));
}

export const SLOTS: readonly SlotSpec[] = [
  { id: "sun", shape: "sunburst", ring: 0, a0: 0, a1: 180, r0: 0, r1: FAN_RADII[0], label: "sunburst rosette" },
  ...ringSlots("wedge", 1, FAN_RADII[0], FAN_RADII[1]),
  ...ringSlots("pane", 2, FAN_RADII[1], FAN_RADII[2]),
  ...ringSlots("arch", 3, FAN_RADII[2], FAN_RADII[3]),
  { id: "spandrel_l", shape: "spandrel", ring: 4, a0: 0, a1: 90, r0: FAN_RADII[3], r1: 142, label: "left corner spandrel" },
  { id: "spandrel_r", shape: "spandrel", ring: 4, a0: 90, a1: 180, r0: FAN_RADII[3], r1: 142, label: "right corner spandrel" },
];

export const SLOT_IDS: readonly SlotId[] = SLOTS.map((slot) => slot.id);
export const SLOT_BY_ID: Readonly<Record<SlotId, SlotSpec>> = Object.fromEntries(SLOTS.map((slot) => [slot.id, slot]));

const EPSILON = 1e-6;

/** Do two channels share a lead line of real length (not just a point)? */
export function sharesLeadLine(a: SlotSpec, b: SlotSpec): boolean {
  if (a.id === b.id) return false;
  if (a.ring === b.ring) {
    // Neighbours round the same ring share the radial came between them. The two spandrels
    // meet only at the crown point, and there is only one rosette.
    if (a.ring === 0 || a.ring === 4) return false;
    return Math.abs(a.a1 - b.a0) < EPSILON || Math.abs(b.a1 - a.a0) < EPSILON;
  }
  if (Math.abs(a.ring - b.ring) !== 1) return false;
  // Adjacent rings share the arc of came wherever their angular spans overlap.
  return Math.min(a.a1, b.a1) - Math.max(a.a0, b.a0) > EPSILON;
}

/** Every lead line in the window, as unordered slot pairs. */
export const LEAD_LINES: readonly (readonly [SlotId, SlotId])[] = SLOTS.flatMap((a, index) =>
  SLOTS.slice(index + 1)
    .filter((b) => sharesLeadLine(a, b))
    .map((b) => [a.id, b.id] as const),
);

export const ADJACENCY: Readonly<Record<SlotId, readonly SlotId[]>> = Object.fromEntries(
  SLOTS.map((slot) => [
    slot.id,
    LEAD_LINES.flatMap(([a, b]) => (a === slot.id ? [b] : b === slot.id ? [a] : [])),
  ]),
);

export interface ShardSpec {
  readonly id: ShardId;
  readonly shape: ShapeClass;
  readonly color: GlassColor;
}

/** What survived the break-in: 8 amber, 6 ruby and 6 emerald shards. */
const SUPPLY: readonly (readonly [ShapeClass, GlassColor, number])[] = [
  ["sunburst", "amber", 1],
  ["wedge", "ruby", 2],
  ["wedge", "emerald", 1],
  ["pane", "amber", 4],
  ["pane", "emerald", 2],
  ["pane", "ruby", 1],
  ["arch", "amber", 3],
  ["arch", "ruby", 2],
  ["arch", "emerald", 2],
  ["spandrel", "emerald", 1],
  ["spandrel", "ruby", 1],
];

export const SHARDS: readonly ShardSpec[] = SUPPLY.flatMap(([shape, color, count]) =>
  Array.from({ length: count }, (_, index) => ({ id: `${shape}_${color}_${index + 1}`, shape, color })),
);

export const SHARD_BY_ID: Readonly<Record<ShardId, ShardSpec>> = Object.fromEntries(
  SHARDS.map((shard) => [shard.id, shard]),
);

/** Fixed tray cells: the shards jumbled (7 is coprime with 20, so this is a permutation). */
export const TRAY_ORDER: readonly ShardId[] = SHARDS.map((_, index) => (SHARDS[(index * 7 + 3) % SHARDS.length] as ShardSpec).id);

/**
 * The restoration this module's `solution` builds (and the only one Amateur's anchors allow):
 * ruby and emerald alternate round the amber rosette, per `hint_15_stained_glass_transom`.
 */
export const REFERENCE_COLORS: Readonly<Record<SlotId, GlassColor>> = {
  sun: "amber",
  wedge_0: "ruby",
  wedge_1: "emerald",
  wedge_2: "ruby",
  pane_0: "amber",
  pane_1: "emerald",
  pane_2: "amber",
  pane_3: "ruby",
  pane_4: "amber",
  pane_5: "emerald",
  pane_6: "amber",
  arch_0: "ruby",
  arch_1: "amber",
  arch_2: "ruby",
  arch_3: "amber",
  arch_4: "emerald",
  arch_5: "amber",
  arch_6: "emerald",
  spandrel_l: "emerald",
  spandrel_r: "ruby",
};

const AMATEUR_ANCHORS: Readonly<Record<SlotId, ShardId>> = {
  spandrel_l: "spandrel_emerald_1",
  spandrel_r: "spandrel_ruby_1",
};

export type Placement = SlotId | "tray";

export interface TransomState extends MachineState {
  /** Which shard lies in each channel (seated square or still loose on top). */
  readonly seats: Readonly<Record<SlotId, ShardId | null>>;
  /** Quarter-turns each shard is away from square to the came, 0..3. */
  readonly turns: Readonly<Record<ShardId, number>>;
  /** Channels already leaded in; their shards cannot be lifted or turned. */
  readonly locked: readonly SlotId[];
}

export type TransomAction =
  | { readonly type: "place"; readonly shard: ShardId; readonly slot: Placement }
  | { readonly type: "rotate"; readonly shard: ShardId; readonly direction: -1 | 1 };

const mod4 = (value: number) => ((value % 4) + 4) % 4;

export function slotOf(state: TransomState, shard: ShardId): SlotId | null {
  return SLOT_IDS.find((slot) => state.seats[slot] === shard) ?? null;
}

export function isLockedShard(state: TransomState, shard: ShardId): boolean {
  const slot = slotOf(state, shard);
  return slot !== null && state.locked.includes(slot);
}

/** Seated and turned square, so the bevel has dropped into the lead channel. */
export function isSnapped(state: TransomState, slot: SlotId): boolean {
  const shard = state.seats[slot];
  return shard != null && state.turns[shard] === 0;
}

export function seatedColor(state: TransomState, slot: SlotId): GlassColor | null {
  const shard = state.seats[slot];
  return shard == null ? null : (SHARD_BY_ID[shard] as ShardSpec).color;
}

/** Lead lines with the same colour on both sides. */
export function conflicts(state: TransomState): readonly (readonly [SlotId, SlotId])[] {
  return LEAD_LINES.filter(([a, b]) => {
    const color = seatedColor(state, a);
    return color !== null && color === seatedColor(state, b);
  });
}

export function conflictSlots(state: TransomState): ReadonlySet<SlotId> {
  return new Set(conflicts(state).flat());
}

export function isComplete(state: TransomState): boolean {
  return SLOT_IDS.every((slot) => isSnapped(state, slot));
}

export function trayShards(state: TransomState): readonly ShardId[] {
  return TRAY_ORDER.filter((shard) => slotOf(state, shard) === null);
}

function describe(shard: ShardSpec): string {
  return `${shard.color} ${SHAPE_LABEL[shard.shape]}`;
}

/** Report clashes (Amateur only) and test whether the window is finished. */
function settle(state: TransomState, fx: Fx[], touched: SlotId | null): TransomState {
  const clashes = conflicts(state);
  if (state.mode === "amateur" && touched !== null && clashes.some((pair) => pair.includes(touched))) {
    fx.push({ say: "Two shards of one colour now share a lead line: the pulsing pair." });
  }
  const next: TransomState = { ...state, fx };
  if (!isComplete(next)) return next;
  if (clashes.length > 0) {
    fx.push({
      say:
        state.mode === "amateur"
          ? "Every shard is seated, but the pulsing neighbours share a colour across a lead line."
          : "Every shard is seated, yet the light bleeds where two like colours meet. Something must trade places.",
    });
    return next;
  }
  fx.push({
    cue: "sfx_exposition_chime_harmonic",
    rumble: "default",
    say: "The last bevel seats and the lightbox blooms through {{suspects.suspect_victorian.firstName}}'s 1886 fanlight, whole again.",
  });
  return { ...next, status: "solved" };
}

function snapFx(shard: ShardSpec): Fx {
  return {
    cue: "sfx_safe_tumbler_click",
    rumble: "brass_tumbler_click",
    say: `Click. The ${describe(shard)} drops into its lead channel.`,
  };
}

function reduce(state: TransomState, action: TransomAction): TransomState {
  if (state.status !== "open") return state;
  const shard = SHARD_BY_ID[action.shard];
  if (!shard) return state;
  const from = slotOf(state, shard.id);
  const anchored = from !== null && state.locked.includes(from);

  if (action.type === "rotate") {
    if (anchored) return state;
    const turned = mod4((state.turns[shard.id] ?? 0) + action.direction);
    const next: TransomState = { ...state, turns: { ...state.turns, [shard.id]: turned }, fx: NO_FX };
    if (from === null) return next; // Turned in the hand or the tray: silent.
    const fx: Fx[] = [
      turned === 0
        ? snapFx(shard)
        : { rumble: "brass_tumbler_click", say: `The ${describe(shard)} still rocks on the came. Keep turning it.` },
    ];
    return settle(next, fx, turned === 0 ? from : null);
  }

  if (anchored) {
    return { ...state, fx: [{ say: "That corner anchor is already leaded in." }] };
  }
  if (action.slot === "tray") {
    if (from === null) return state;
    return {
      ...state,
      seats: { ...state.seats, [from]: null },
      fx: [{ say: `The ${describe(shard)} goes back in the tray.` }],
    };
  }
  const target = SLOT_BY_ID[action.slot];
  if (!target || target.id === from) return state;
  if (state.locked.includes(target.id)) {
    return { ...state, fx: [{ say: "That corner anchor is already leaded in." }] };
  }
  if (target.shape !== shard.shape) {
    return {
      ...state,
      fx: [{ say: `The ${describe(shard)} was cut for a different channel: that one takes a ${SHAPE_LABEL[target.shape]}.` }],
    };
  }
  // The channel's old occupant trades places (same cut, so it fits) or returns to the tray.
  const occupant = state.seats[target.id] ?? null;
  const seats = { ...state.seats, [target.id]: shard.id };
  if (from !== null) seats[from] = occupant;
  const square = state.turns[shard.id] === 0;
  const fx: Fx[] = [
    square
      ? snapFx(shard)
      : { say: `The ${describe(shard)} rocks on the came. Turn it until the bevel drops into the channel.` },
  ];
  return settle({ ...state, seats }, fx, target.id);
}

function create(mode: SleuthMode): TransomState {
  const seats: Record<SlotId, ShardId | null> = Object.fromEntries(SLOT_IDS.map((slot) => [slot, null]));
  // The shards lie jumbled in the tray, most of them turned out of true.
  const turns: Record<ShardId, number> = Object.fromEntries(
    TRAY_ORDER.map((shard, index) => [shard, (index * 3 + 1) % 4]),
  );
  const locked: SlotId[] = [];
  if (mode === "amateur") {
    for (const [slot, shard] of Object.entries(AMATEUR_ANCHORS)) {
      seats[slot] = shard;
      turns[shard] = 0;
      locked.push(slot);
    }
  }
  return { mode, status: "open", fx: NO_FX, seats, turns, locked };
}

/** Outer arch bevels first, then inward to the rosette (the order the hint chain teaches). */
export const RESTORATION_ORDER: readonly SlotId[] = [
  ...SLOT_IDS.filter((slot) => slot.startsWith("arch_")),
  "spandrel_l",
  "spandrel_r",
  ...SLOT_IDS.filter((slot) => slot.startsWith("pane_")),
  ...SLOT_IDS.filter((slot) => slot.startsWith("wedge_")),
  "sun",
];

function solution(mode: SleuthMode): readonly TransomAction[] {
  const start = create(mode);
  const used = new Set<ShardId>(Object.values(start.seats).filter((shard): shard is ShardId => shard !== null));
  const script: TransomAction[] = [];
  for (const slot of RESTORATION_ORDER) {
    if (start.seats[slot] != null) continue;
    const spec = SLOT_BY_ID[slot] as SlotSpec;
    const shard = SHARDS.find(
      (candidate) =>
        !used.has(candidate.id) && candidate.shape === spec.shape && candidate.color === REFERENCE_COLORS[slot],
    );
    if (!shard) throw new Error(`No ${REFERENCE_COLORS[slot]} ${spec.shape} shard left for ${slot}.`);
    used.add(shard.id);
    for (let turn = start.turns[shard.id] ?? 0; turn > 0; turn -= 1) {
      script.push({ type: "rotate", shard: shard.id, direction: -1 });
    }
    script.push({ type: "place", shard: shard.id, slot });
  }
  return script;
}

/**
 * Amateur hint shimmer, as `data-ctl` ids: a clashing pair first, then a shard still rocking on
 * the came, then the next empty channel (outer arch inward) with a tray shard that suits it.
 */
export function suggestedControls(state: TransomState): readonly string[] {
  if (state.status !== "open") return [];
  const clash = conflicts(state)[0];
  if (clash) return clash.map((slot) => `slot:${slot}`);
  const rocking = SLOT_IDS.find((slot) => state.seats[slot] != null && !isSnapped(state, slot));
  if (rocking) return [`slot:${rocking}`];
  const misplaced = SLOT_IDS.find((slot) => {
    const color = seatedColor(state, slot);
    return color !== null && color !== REFERENCE_COLORS[slot];
  });
  if (misplaced) return [`slot:${misplaced}`];
  const empty = RESTORATION_ORDER.find((slot) => state.seats[slot] == null);
  if (!empty) return [];
  const spec = SLOT_BY_ID[empty] as SlotSpec;
  const shard = trayShards(state).find((id) => {
    const candidate = SHARD_BY_ID[id] as ShardSpec;
    return candidate.shape === spec.shape && candidate.color === REFERENCE_COLORS[empty];
  });
  return shard ? [`slot:${empty}`, `shard:${shard}`] : [`slot:${empty}`];
}

export const transomLogic: PuzzleLogic<TransomState, TransomAction> = {
  puzzleId: "puzzle_15_stained_glass_transom",
  create,
  reduce,
  ...(import.meta.env?.DEV !== false ? { solution } : {}),
};
