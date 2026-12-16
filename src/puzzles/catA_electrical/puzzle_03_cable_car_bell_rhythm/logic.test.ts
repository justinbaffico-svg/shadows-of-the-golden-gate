import { describe, expect, it } from "vitest";
import { SLEUTH_MODES, type SleuthMode } from "../../../contracts/puzzles.js";
import { replay } from "../kit/machine.js";
import {
  DEMO_TAIL_MS,
  HOLD_MS,
  LEAD_IN_MS,
  TIMING_WINDOW_MS,
  bellRhythmLogic,
  currentSignal,
  signalSpanMs,
  signalsFor,
  type BellAction,
  type BellState,
} from "./logic.js";

/** Tick through the mechanic's demonstration until it is the sleuth's turn; returns [state, t]. */
function toEcho(mode: SleuthMode, from?: BellState, startT = 0): [BellState, number] {
  let state = from ?? bellRhythmLogic.create(mode);
  let t = startT;
  for (let guard = 0; guard < 2000 && state.phase !== "echo"; guard += 1) {
    state = bellRhythmLogic.reduce(state, { type: "tick", t });
    t += 25;
  }
  expect(state.phase).toBe("echo");
  return [state, t];
}

/** Ring the current signal with a per-beat timing offset (ms) added to the cadence. */
function ring(state: BellState, t0: number, offsets: readonly number[] = []): BellState {
  const signal = currentSignal(state);
  let next = state;
  signal.beats.forEach((beat, index) => {
    const land = t0 + beat.at + (offsets[index] ?? 0);
    next = bellRhythmLogic.reduce(next, { type: "press", t: land - (beat.kind === "clang" ? HOLD_MS + 30 : 50) });
    next = bellRhythmLogic.reduce(next, { type: "release", t: land });
  });
  return next;
}

describe("Puzzle 03 — cable car bell rhythm", () => {
  for (const mode of SLEUTH_MODES) {
    it(`is solvable on ${mode} with a metronome-perfect performance`, () => {
      const end = replay(bellRhythmLogic, mode);
      expect(end.status).toBe("solved");
      expect(end.signalIndex).toBe(3);
      expect(end.attempts).toBe(0);
    });

    it(`rings four signals on ${mode}, the fourth being tap, hold-release, tap, tap`, () => {
      const signals = signalsFor(mode);
      expect(signals).toHaveLength(4);
      expect(signals[3]?.beats.map((beat) => beat.kind)).toEqual(["ding", "clang", "ding", "ding"]);
      // Every hold-release leaves room to pull and hold the cord after the previous stroke.
      for (const signal of signals) {
        signal.beats.forEach((beat, index) => {
          const previous = signal.beats[index - 1];
          if (beat.kind === "clang" && previous) expect(beat.at - previous.at).toBeGreaterThan(HOLD_MS + 150);
        });
      }
    });
  }

  it("uses the contract's timing windows and syncopates the Master harbor signal", () => {
    expect(TIMING_WINDOW_MS).toEqual({ amateur: 180, master: 95 });
    const straight = signalsFor("amateur")[3]?.beats.map((beat) => beat.at);
    const syncopated = signalsFor("master")[3]?.beats.map((beat) => beat.at);
    expect(syncopated).not.toEqual(straight);
  });

  it("demonstrates every beat with a bell cue, a rumble and a caption before the sleuth's turn", () => {
    let state = bellRhythmLogic.create("amateur");
    const cues: string[] = [];
    for (let t = 0; state.phase === "demo" && t < 10_000; t += 20) {
      state = bellRhythmLogic.reduce(state, { type: "tick", t });
      for (const fx of state.fx) {
        if (!fx.cue) continue;
        cues.push(fx.cue);
        expect(fx.rumble).toBe("cable_bell_resonance");
        expect(fx.say).toBeTruthy();
      }
      if (state.fx.length > 0) state = { ...state, fx: [] };
    }
    expect(cues).toEqual(["sfx_cable_car_bell_single", "sfx_cable_car_bell_single"]);
    expect(state.phase).toBe("echo");
  });

  it("ignores the cord while the mechanic is still ringing", () => {
    const armed = bellRhythmLogic.reduce(bellRhythmLogic.create("master"), { type: "tick", t: 0 });
    expect(bellRhythmLogic.reduce(armed, { type: "press", t: 10 })).toBe(armed);
    expect(bellRhythmLogic.reduce(armed, { type: "release", t: 60 })).toBe(armed);
  });

  it("passes a beat 140 ms late on Amateur but replays the signal on Master", () => {
    const [amateur, ta] = toEcho("amateur");
    const lenient = ring(amateur, ta + 300, [0, 140]);
    expect(lenient.phase).toBe("pass");
    expect(lenient.strikes[1]?.errorMs).toBe(140);

    const [master, tm] = toEcho("master");
    const strict = ring(master, tm + 300, [0, 140]);
    expect(strict.phase).toBe("demo");
    expect(strict.lastVerdict).toBe("late");
    expect(strict.attempts).toBe(1);
    expect(strict.signalIndex).toBe(0);
    expect(strict.status).toBe("open");
  });

  it("replays the signal on an early stroke, a wrong stroke, or a stalled cadence: never a dead end", () => {
    const [echo, t] = toEcho("amateur");
    expect(ring(echo, t + 300, [0, -260]).lastVerdict).toBe("early");

    // Signal one is two taps: holding the cord rings a clang instead.
    let wrong = bellRhythmLogic.reduce(echo, { type: "press", t: t + 100 });
    wrong = bellRhythmLogic.reduce(wrong, { type: "release", t: t + 100 + HOLD_MS + 50 });
    expect(wrong.lastVerdict).toBe("wrong_stroke");
    expect(wrong.fx[0]?.cue).toBe("sfx_cable_car_bell_double");

    let stalled = bellRhythmLogic.reduce(echo, { type: "press", t: t + 100 });
    stalled = bellRhythmLogic.reduce(stalled, { type: "release", t: t + 150 });
    expect(stalled.strikes).toHaveLength(1);
    stalled = bellRhythmLogic.reduce(stalled, { type: "tick", t: t + 150 + 600 + TIMING_WINDOW_MS.amateur + 1 });
    expect(stalled.lastVerdict).toBe("too_slow");
    expect(stalled.phase).toBe("demo");

    // After any miss the same signal can still be rung clean.
    const [again, t2] = toEcho("amateur", stalled, t + 2000);
    expect(ring(again, t2 + 300).phase).toBe("pass");
  });

  it("waits indefinitely for the first stroke and lets the sleuth hear the signal again", () => {
    const [echo, t] = toEcho("master");
    expect(bellRhythmLogic.reduce(echo, { type: "tick", t: t + 600_000 })).toBe(echo);
    const replayed = bellRhythmLogic.reduce(echo, { type: "replay", t: t + 10 });
    expect(replayed.phase).toBe("demo");
    expect(replayed.attempts).toBe(0);
    const [back] = toEcho("master", replayed, t + 20);
    expect(back.phase).toBe("echo");
  });

  it("times the demonstration from lead-in to tail", () => {
    const signal = signalsFor("amateur")[0]!;
    const [, t] = toEcho("amateur");
    expect(t).toBeGreaterThanOrEqual(LEAD_IN_MS + signalSpanMs(signal) + DEMO_TAIL_MS);
  });

  it("ignores every action once solved", () => {
    const end = replay(bellRhythmLogic, "amateur");
    const poke: BellAction = { type: "press", t: 9_999_999 };
    expect(bellRhythmLogic.reduce(end, poke)).toBe(end);
  });
});
