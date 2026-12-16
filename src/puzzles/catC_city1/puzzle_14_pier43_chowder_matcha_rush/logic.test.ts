import { describe, expect, it } from "vitest";
import { SLEUTH_MODES } from "../../../contracts/puzzles.js";
import { replay } from "../../catA_electrical/kit/machine.js";
import {
  BURNT_MS,
  DARK_MS,
  EMPTY_TRAY,
  RUSH_RULES,
  STREAK_TO_WIN,
  TOASTED_MS,
  WHISKS_NEEDED,
  chowderRushLogic,
  makeTicket,
  nextStation,
  ticketText,
  toastLevelAt,
  trayMatches,
  type RushAction,
  type RushState,
  type StationId,
  type Ticket,
} from "./logic.js";

const press = (station: StationId): RushAction => ({ type: "station", station });
const wait = (dtMs: number): RushAction => ({ type: "tick", dtMs });

/** Drive a state forward with the policy the Amateur shimmer shows, until `done`. */
function playUntil(start: RushState, done: (state: RushState) => boolean): RushState {
  let state = start;
  for (let step = 0; step < 2000 && !done(state); step += 1) {
    const station = nextStation(state);
    state = chowderRushLogic.reduce(state, station ? press(station) : wait(100));
  }
  return state;
}

describe("Puzzle 14 — Pier 43 chowder & matcha rush", () => {
  for (const mode of SLEUTH_MODES) {
    it(`is winnable on ${mode}: five accurate orders in a row inside one rush`, () => {
      const script = chowderRushLogic.solution!(mode);
      const end = replay(chowderRushLogic, mode);
      expect(end.status).toBe("solved");
      expect(end.streak).toBe(STREAK_TO_WIN);
      expect(end.rush).toBe(0);
      expect(end.refusals).toBe(0);
      expect(script.filter((action) => action.type === "station" && action.station === "serve")).toHaveLength(
        STREAK_TO_WIN,
      );
      const elapsed = script.reduce((sum, action) => sum + (action.type === "tick" ? action.dtMs : 0), 0);
      expect(elapsed).toBeLessThan(RUSH_RULES[mode].patienceMs);
    });

    it(`writes deterministic tickets on ${mode}`, () => {
      for (let n = 0; n < 30; n += 1) {
        const ticket = makeTicket(mode, 1, n);
        expect(ticket).toEqual(makeTicket(mode, 1, n));
        expect(ticket.food !== null || ticket.drink !== null).toBe(true);
        expect(ticketText(ticket).length).toBeGreaterThan(10);
      }
      expect(chowderRushLogic.create(mode).queue).toHaveLength(RUSH_RULES[mode].queueSize);
    });

    it(`can serve every ticket the ${mode} generator can write`, () => {
      for (let n = 0; n < 40; n += 1) {
        const ticket = makeTicket(mode, 2, n);
        const start: RushState = { ...chowderRushLogic.create(mode), queue: [ticket], selected: 0 };
        const ready = playUntil(start, (state) => nextStation(state) === "serve");
        expect(trayMatches(ready.tray, ready.toasterMs, ticket), ticketText(ticket)).toBe(true);
        const served = chowderRushLogic.reduce(ready, press("serve"));
        expect(served.streak).toBe(1);
        expect(served.tray).toEqual(EMPTY_TRAY);
      }
    });
  }

  it("keeps Amateur to single orders and gives Master multi-modifier founder combos", () => {
    const amateur = Array.from({ length: 60 }, (_, n) => makeTicket("amateur", 0, n));
    const master = Array.from({ length: 60 }, (_, n) => makeTicket("master", 0, n));
    expect(amateur.every((ticket) => (ticket.food === null) !== (ticket.drink === null))).toBe(true);
    expect(master.some((ticket) => ticket.who === "founder" && ticket.food !== null && ticket.drink !== null)).toBe(true);
    expect(RUSH_RULES.master.patienceMs).toBeLessThan(RUSH_RULES.amateur.patienceMs);
    expect(RUSH_RULES.master.queueSize).toBeGreaterThan(RUSH_RULES.amateur.queueSize);
  });

  it("refuses to ladle soup until the boule is hollowed AND toasted", () => {
    let state = chowderRushLogic.create("amateur");
    state = chowderRushLogic.reduce(state, press("chowder"));
    expect(state.tray.soup).toBeNull();
    state = chowderRushLogic.reduce(state, press("boule"));
    state = chowderRushLogic.reduce(state, press("toaster")); // whole boule: refused
    expect(state.toasterMs).toBeNull();
    state = chowderRushLogic.reduce(state, press("knife"));
    state = chowderRushLogic.reduce(state, press("chowder")); // hollow but raw: refused
    expect(state.tray.soup).toBeNull();
    state = chowderRushLogic.reduce(state, press("toaster"));
    expect(state.tray.boule).toBeNull();
    state = chowderRushLogic.reduce(state, wait(TOASTED_MS));
    expect(state.fx.some((fx) => fx.cue === "sfx_sourdough_timer_ding")).toBe(true);
    state = chowderRushLogic.reduce(state, press("toaster"));
    expect(state.tray.boule).toEqual({ hollowed: true, toast: 1 });
    state = chowderRushLogic.reduce(state, press("chowder"));
    expect(state.tray.soup).toBe("chowder");
  });

  it("toasts by time: toasted, extra dark, then charcoal that must be thrown out", () => {
    expect(toastLevelAt(TOASTED_MS - 1)).toBe(0);
    expect(toastLevelAt(TOASTED_MS)).toBe(1);
    expect(toastLevelAt(DARK_MS)).toBe(2);
    expect(toastLevelAt(BURNT_MS)).toBe(3);
    const burnt = replay(chowderRushLogic, "master", [press("boule"), press("knife"), press("toaster"), wait(BURNT_MS)]);
    expect(burnt.fx.some((fx) => fx.cue === "sfx_glass_fuse_blow")).toBe(true);
    const pulled = chowderRushLogic.reduce(burnt, press("toaster"));
    expect(pulled.toasterMs).toBeNull();
    expect(pulled.tray.boule).toBeNull();
    expect(pulled.status).toBe("open");
  });

  it("needs three turns of the whisk before a matcha counts", () => {
    const ticket: Ticket = {
      id: 1,
      who: "founder",
      food: null,
      drink: { base: "matcha", oat: false, sweet: 0 },
      patienceMs: 1000,
      maxPatienceMs: 1000,
    };
    let state: RushState = { ...chowderRushLogic.create("amateur"), queue: [ticket] };
    state = chowderRushLogic.reduce(state, press("matcha"));
    for (let turn = 1; turn < WHISKS_NEEDED; turn += 1) state = chowderRushLogic.reduce(state, press("whisk"));
    expect(trayMatches(state.tray, state.toasterMs, ticket)).toBe(false);
    state = chowderRushLogic.reduce(state, press("whisk"));
    expect(trayMatches(state.tray, state.toasterMs, ticket)).toBe(true);
  });

  it("refuses a wrong tray, resets the streak, and never fails the puzzle", () => {
    let state: RushState = { ...chowderRushLogic.create("master"), streak: 3 };
    state = chowderRushLogic.reduce(state, press("serve")); // empty tray: scolded, streak kept
    expect(state.streak).toBe(3);
    // Unsweetened black cold brew alone is on neither menu.
    state = chowderRushLogic.reduce(state, press("cold_brew"));
    expect(state.queue.some((ticket) => trayMatches(state.tray, state.toasterMs, ticket))).toBe(false);
    state = chowderRushLogic.reduce(state, press("serve"));
    expect(state.streak).toBe(0);
    expect(state.refusals).toBe(1);
    expect(state.status).toBe("open");
    expect(state.tray.drink).not.toBeNull(); // the tray comes back so it can be fixed or binned
    state = chowderRushLogic.reduce(state, press("trash"));
    expect(state.tray).toEqual(EMPTY_TRAY);
  });

  it("serves the matching customer even when another ticket is selected", () => {
    const start = chowderRushLogic.create("amateur");
    const other = chowderRushLogic.reduce(start, { type: "select", ticket: 1 });
    expect(other.selected).toBe(1);
    // Build ticket 0's order while ticket 1 is the selected one.
    const built = playUntil({ ...other, selected: 0 }, (state) => nextStation(state) === "serve");
    const served = chowderRushLogic.reduce({ ...built, selected: 1 }, press("serve"));
    expect(served.streak).toBe(1);
    expect(served.queue[0]?.id).not.toBe(start.queue[0]?.id);
  });

  it("lets impatient customers walk: Master loses the streak, Amateur keeps it", () => {
    for (const mode of SLEUTH_MODES) {
      const start: RushState = { ...chowderRushLogic.create(mode), streak: 2 };
      const after = chowderRushLogic.reduce(start, wait(RUSH_RULES[mode].patienceMs));
      expect(after.queue.map((ticket) => ticket.id)).not.toEqual(start.queue.map((ticket) => ticket.id));
      expect(after.streak).toBe(mode === "master" ? 0 : 2);
      expect(after.status).toBe("open");
    }
  });

  it("re-opens for a second seating when the rush clock runs out instead of failing", () => {
    const start: RushState = { ...chowderRushLogic.create("master"), streak: 4, rushLeftMs: 50 };
    const after = chowderRushLogic.reduce(start, wait(100));
    expect(after.status).toBe("open");
    expect(after.rush).toBe(1);
    expect(after.streak).toBe(0);
    expect(after.rushLeftMs).toBe(RUSH_RULES.master.rushMs);
    expect(after.queue).toHaveLength(RUSH_RULES.master.queueSize);
    // The second seating is just as winnable.
    expect(playUntil(after, (state) => state.status !== "open").status).toBe("solved");
  });

  it("stays silent on an uneventful tick and ignores everything once solved", () => {
    const quiet = chowderRushLogic.reduce(chowderRushLogic.create("amateur"), wait(16));
    expect(quiet.fx).toHaveLength(0);
    const end = replay(chowderRushLogic, "amateur");
    expect(chowderRushLogic.reduce(end, press("boule"))).toBe(end);
    expect(chowderRushLogic.reduce(end, wait(1000))).toBe(end);
  });
});
