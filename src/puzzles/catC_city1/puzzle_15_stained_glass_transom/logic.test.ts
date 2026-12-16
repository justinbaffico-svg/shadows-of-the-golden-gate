import { describe, expect, it } from "vitest";
import { SLEUTH_MODES } from "../../../contracts/puzzles.js";
import { replay } from "../../catA_electrical/kit/machine.js";
import { LOOSE_SHAPES, SLOT_SHAPES, WINDOW } from "./geometry.js";
import {
  ADJACENCY,
  GLASS_COLORS,
  LEAD_LINES,
  REFERENCE_COLORS,
  SHAPE_CLASSES,
  SHARDS,
  SHARD_BY_ID,
  SLOTS,
  SLOT_BY_ID,
  SLOT_IDS,
  TRAY_ORDER,
  conflictSlots,
  conflicts,
  isComplete,
  isSnapped,
  seatedColor,
  slotOf,
  suggestedControls,
  transomLogic,
  trayShards,
  type GlassColor,
  type ShapeClass,
  type SlotId,
  type TransomAction,
  type TransomState,
} from "./logic.js";

/** Every way of dealing the 20 shards into channels of their own cut, as slot → colour maps. */
function* arrangements(): Generator<Record<SlotId, GlassColor>> {
  const classes = SHAPE_CLASSES.map((shape) => ({
    slots: SLOTS.filter((slot) => slot.shape === shape).map((slot) => slot.id),
    supply: Object.fromEntries(
      GLASS_COLORS.map((color) => [color, SHARDS.filter((shard) => shard.shape === shape && shard.color === color).length]),
    ) as Record<GlassColor, number>,
  }));
  const colours: Record<SlotId, GlassColor> = {};
  function* fill(classIndex: number, slotIndex: number): Generator<Record<SlotId, GlassColor>> {
    const group = classes[classIndex];
    if (!group) {
      yield { ...colours };
      return;
    }
    const slot = group.slots[slotIndex];
    if (slot === undefined) {
      yield* fill(classIndex + 1, 0);
      return;
    }
    for (const color of GLASS_COLORS) {
      if (group.supply[color] === 0) continue;
      // Prune: a clash with an already-coloured neighbour can never be undone later.
      if ((ADJACENCY[slot] ?? []).some((neighbour) => colours[neighbour] === color)) continue;
      group.supply[color] -= 1;
      colours[slot] = color;
      yield* fill(classIndex, slotIndex + 1);
      delete colours[slot];
      group.supply[color] += 1;
    }
  }
  yield* fill(0, 0);
}

describe("Puzzle 15 — stained-glass transom", () => {
  for (const mode of SLEUTH_MODES) {
    it(`is solvable on ${mode}: every channel filled, shapes fit, no like colours share a lead line`, () => {
      const end = replay(transomLogic, mode);
      expect(end.status).toBe("solved");
      expect(isComplete(end)).toBe(true);
      expect(conflicts(end)).toEqual([]);
      expect(trayShards(end)).toEqual([]);
      for (const slot of SLOTS) {
        const shard = SHARD_BY_ID[end.seats[slot.id] as string];
        expect(shard?.shape).toBe(slot.shape);
        expect(shard?.color).toBe(REFERENCE_COLORS[slot.id]);
      }
      expect(end.fx.some((fx) => fx.cue === "sfx_exposition_chime_harmonic")).toBe(true);
    });
  }

  it("has exactly 20 channels and 20 shards, three colours, matching cuts", () => {
    expect(SLOTS).toHaveLength(20);
    expect(SHARDS).toHaveLength(20);
    expect(new Set(TRAY_ORDER).size).toBe(20);
    expect(new Set(SHARDS.map((shard) => shard.color))).toEqual(new Set(GLASS_COLORS));
    for (const shape of SHAPE_CLASSES) {
      expect(SHARDS.filter((shard) => shard.shape === shape)).toHaveLength(
        SLOTS.filter((slot) => slot.shape === shape).length,
      );
    }
  });

  it("generates a symmetric, irreflexive lead-line graph from the ring data", () => {
    // 3 rosette-wedge + 2 wedge-wedge + 9 wedge-pane + 6 pane-pane + 7 pane-arch + 6 arch-arch
    // + 8 arch-spandrel (the crown bevel touches both corners).
    expect(LEAD_LINES).toHaveLength(41);
    for (const slot of SLOT_IDS) {
      expect(ADJACENCY[slot]).not.toContain(slot);
      for (const neighbour of ADJACENCY[slot] ?? []) expect(ADJACENCY[neighbour]).toContain(slot);
    }
    // Spot checks against the drawing.
    expect([...(ADJACENCY.sun ?? [])].sort()).toEqual(["wedge_0", "wedge_1", "wedge_2"]);
    expect([...(ADJACENCY.arch_3 ?? [])].sort()).toEqual(["arch_2", "arch_4", "pane_3", "spandrel_l", "spandrel_r"]);
    expect(ADJACENCY.pane_2).toEqual(expect.arrayContaining(["wedge_0", "wedge_1", "pane_1", "pane_3", "arch_2"]));
    // The two spandrels meet only at the crown point: corners touching is fine.
    expect(ADJACENCY.spandrel_l).not.toContain("spandrel_r");
    // The window is mirror-symmetric, so its graph must be too.
    const mirror = (slot: SlotId): SlotId => {
      if (slot === "sun") return slot;
      if (slot === "spandrel_l") return "spandrel_r";
      if (slot === "spandrel_r") return "spandrel_l";
      const [shape, index] = slot.split("_") as [ShapeClass, string];
      const count = SLOTS.filter((candidate) => candidate.shape === shape).length;
      return `${shape}_${count - 1 - Number(index)}`;
    };
    for (const [a, b] of LEAD_LINES) expect(ADJACENCY[mirror(a)]).toContain(mirror(b));
  });

  it("admits exactly two valid restorations from the shard supply (a mirror pair), one with Amateur's anchors", () => {
    const valid = [...arrangements()];
    expect(valid).toHaveLength(2);
    expect(valid).toContainEqual(REFERENCE_COLORS);
    // Ruby and emerald alternate round the amber rosette in both.
    for (const colours of valid) {
      expect(colours.sun).toBe("amber");
      expect([colours.wedge_0, colours.wedge_1, colours.wedge_2]).toEqual(["ruby", "emerald", "ruby"]);
    }
    const start = transomLogic.create("amateur");
    const anchored = valid.filter((colours) =>
      start.locked.every((slot) => colours[slot] === seatedColor(start, slot)),
    );
    expect(anchored).toEqual([REFERENCE_COLORS]);
  });

  it("pre-seats and locks the corner anchors on Amateur only", () => {
    const amateur = transomLogic.create("amateur");
    expect(amateur.locked).toEqual(["spandrel_l", "spandrel_r"]);
    expect(isSnapped(amateur, "spandrel_l")).toBe(true);
    expect(trayShards(amateur)).toHaveLength(18);
    const pulled = transomLogic.reduce(amateur, { type: "place", shard: "spandrel_ruby_1", slot: "tray" });
    expect(pulled.seats).toEqual(amateur.seats);
    expect(transomLogic.reduce(amateur, { type: "rotate", shard: "spandrel_ruby_1", direction: 1 })).toBe(amateur);

    const master = transomLogic.create("master");
    expect(master.locked).toEqual([]);
    expect(trayShards(master)).toHaveLength(20);
    expect(SLOT_IDS.every((slot) => master.seats[slot] === null)).toBe(true);
  });

  it("refuses a shard cut for another channel, and only snaps one turned square", () => {
    const start = transomLogic.create("master");
    const wrongCut = transomLogic.reduce(start, { type: "place", shard: "pane_amber_1", slot: "arch_0" });
    expect(wrongCut.seats.arch_0).toBeNull();
    expect(wrongCut.fx[0]?.say).toMatch(/different channel/);

    const shard = SHARDS.find((candidate) => candidate.shape === "arch" && start.turns[candidate.id] !== 0)
      ?.id as string;
    expect(shard).toBeDefined();
    let state = transomLogic.reduce(start, { type: "place", shard, slot: "arch_0" });
    expect(state.seats.arch_0).toBe(shard);
    expect(isSnapped(state, "arch_0")).toBe(false);
    expect(state.fx.some((fx) => fx.cue)).toBe(false);
    while (!isSnapped(state, "arch_0")) state = transomLogic.reduce(state, { type: "rotate", shard, direction: 1 });
    expect(state.fx[0]?.cue).toBe("sfx_safe_tumbler_click");
    expect(state.fx[0]?.rumble).toBe("brass_tumbler_click");
  });

  it("swaps, displaces and returns shards without ever losing one", () => {
    const square = (state: TransomState, shard: string): TransomState => {
      let next = state;
      while (next.turns[shard] !== 0) next = transomLogic.reduce(next, { type: "rotate", shard, direction: -1 });
      return next;
    };
    let state = transomLogic.create("master");
    for (const shard of ["arch_ruby_1", "arch_amber_1", "arch_emerald_1"]) state = square(state, shard);
    state = transomLogic.reduce(state, { type: "place", shard: "arch_ruby_1", slot: "arch_0" });
    state = transomLogic.reduce(state, { type: "place", shard: "arch_amber_1", slot: "arch_1" });
    // Seated shard onto an occupied channel: they trade places.
    state = transomLogic.reduce(state, { type: "place", shard: "arch_ruby_1", slot: "arch_1" });
    expect(state.seats.arch_0).toBe("arch_amber_1");
    expect(state.seats.arch_1).toBe("arch_ruby_1");
    // Tray shard onto an occupied channel: the occupant goes back to the tray.
    state = transomLogic.reduce(state, { type: "place", shard: "arch_emerald_1", slot: "arch_1" });
    expect(slotOf(state, "arch_ruby_1")).toBeNull();
    expect(trayShards(state)).toContain("arch_ruby_1");
    state = transomLogic.reduce(state, { type: "place", shard: "arch_emerald_1", slot: "tray" });
    expect(state.seats.arch_1).toBeNull();
    const everywhere = [...trayShards(state), ...SLOT_IDS.flatMap((slot) => state.seats[slot] ?? [])];
    expect(everywhere.sort()).toEqual([...TRAY_ORDER].sort());
  });

  it("flags like colours across a lead line, but not across a corner", () => {
    let state = transomLogic.create("amateur");
    const seat = (shard: string, slot: SlotId) => {
      while (state.turns[shard] !== 0) state = transomLogic.reduce(state, { type: "rotate", shard, direction: 1 });
      state = transomLogic.reduce(state, { type: "place", shard, slot });
    };
    seat("arch_ruby_1", "arch_5"); // shares a lead line with the ruby right spandrel
    expect(conflicts(state)).toEqual([["arch_5", "spandrel_r"]]);
    expect([...conflictSlots(state)].sort()).toEqual(["arch_5", "spandrel_r"]);
    expect(state.fx.at(-1)?.say).toMatch(/pulsing pair/);
    expect(suggestedControls(state)).toEqual(["slot:arch_5", "slot:spandrel_r"]);
    seat("arch_ruby_1", "arch_0"); // now only beside the emerald left spandrel
    expect(conflicts(state)).toEqual([]);
  });

  it("does not complete a full window with a clash, and Master is not told where it is", () => {
    const script = [...transomLogic.solution!("master")];
    // Seat the two spandrels the wrong way round: each now clashes with its arch bevels.
    const swapped: TransomAction[] = script.map((action) =>
      action.type === "place" && action.slot === "spandrel_l"
        ? { ...action, slot: "spandrel_r" }
        : action.type === "place" && action.slot === "spandrel_r"
          ? { ...action, slot: "spandrel_l" }
          : action,
    );
    const end = replay(transomLogic, "master", swapped);
    expect(isComplete(end)).toBe(true);
    expect(end.status).toBe("open");
    expect(conflicts(end).length).toBeGreaterThan(0);
    // The final say (after the last placement) is the Master "bleeding light" line.
    const last = swapped.at(-1) as TransomAction;
    const before = replay(transomLogic, "master", swapped.slice(0, -1));
    const after = transomLogic.reduce(before, last);
    expect(after.fx.at(-1)?.say).toMatch(/light bleeds/);
    expect(after.fx.at(-1)?.say).not.toMatch(/pulsing/);
    // Never a dead end: trading the spandrels back finishes the window.
    const fixed = transomLogic.reduce(end, {
      type: "place",
      shard: end.seats.spandrel_l as string,
      slot: "spandrel_r",
    });
    expect(fixed.status).toBe("solved");
  });

  it("walks the Amateur hint from the outer arch inward", () => {
    const start = transomLogic.create("amateur");
    const [slot, shard] = suggestedControls(start);
    expect(slot).toBe("slot:arch_0");
    expect(shard).toMatch(/^shard:arch_ruby_/);
  });

  it("keeps drawing geometry and logic in step", () => {
    for (const slot of SLOTS) {
      const shape = SLOT_SHAPES[slot.id];
      expect(shape?.points.length).toBeGreaterThan(3);
      expect(shape?.clip.startsWith("polygon(")).toBe(true);
      // Every channel's button is >= 25 window units across: 47px on the 640px-minimum board.
      expect(Math.min(shape?.hitBox.w ?? 0, shape?.hitBox.h ?? 0)).toBeGreaterThanOrEqual(24.9);
      expect(shape?.box.x).toBeGreaterThanOrEqual(WINDOW.frame - 1e-6);
      expect((shape?.box.x ?? 0) + (shape?.box.w ?? 0)).toBeLessThanOrEqual(WINDOW.width - WINDOW.frame + 1e-6);
    }
    for (const shape of SHAPE_CLASSES) expect(LOOSE_SHAPES[shape].reach).toBeGreaterThan(10);
    expect(Object.keys(SLOT_BY_ID)).toHaveLength(20);
  });

  it("ignores every action once solved", () => {
    const end = replay(transomLogic, "amateur");
    expect(transomLogic.reduce(end, { type: "place", shard: "sunburst_amber_1", slot: "tray" })).toBe(end);
  });
});
