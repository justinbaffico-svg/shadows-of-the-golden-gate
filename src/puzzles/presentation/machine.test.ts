import { describe, expect, it } from "vitest";
import {
  CLOSE_MS,
  PRESENTATION_IDLE,
  PUSH_LIMIT_MS,
  SETTLE_MS,
  SOLVED_HOLD_MS,
  isHeldPhase,
  stepPresentation,
  withDeviceRect,
  type PresentationInput,
  type PresentationPhase,
  type PresentationState,
} from "./machine.js";

/** Check A2 (docs/12 section 2.9): fake clock, one step per 60 Hz frame. */
const FRAME_MS = 1000 / 60;
const PUZZLE = { puzzleId: "puzzle_01_victorian_fuse_box", sessionId: 7 } as const;

interface Run {
  state: PresentationState;
  now: number;
  readonly trace: { phase: PresentationPhase; now: number }[];
}

function run(): Run {
  return { state: PRESENTATION_IDLE, now: 0, trace: [] };
}

function step(r: Run, patch: Partial<PresentationInput> = {}): PresentationState {
  r.now += FRAME_MS;
  const input: PresentationInput = {
    nowMs: r.now,
    active: PUZZLE,
    cameraArrived: false,
    cameraHome: false,
    solvedSessionId: null,
    forceIdle: false,
    ...patch,
  };
  r.state = stepPresentation(r.state, input);
  r.trace.push({ phase: r.state.phase, now: r.now });
  return r.state;
}

function stepUntil(r: Run, phase: PresentationPhase, patch: Partial<PresentationInput> = {}, limit = 600): number {
  for (let i = 0; i < limit; i += 1) {
    if (step(r, patch).phase === phase) return r.now;
  }
  throw new Error(`never reached ${phase}; stuck in ${r.state.phase}`);
}

function toPhase(phase: PresentationPhase): Run {
  const r = run();
  if (phase === "idle") return r;
  stepUntil(r, "pushing");
  if (phase === "pushing") return r;
  stepUntil(r, "settling", { cameraArrived: true });
  if (phase === "settling") return r;
  stepUntil(r, "open");
  if (phase === "open") return r;
  stepUntil(r, "closing", { active: null });
  if (phase === "closing") return r;
  stepUntil(r, "returning", { active: null });
  return r;
}

describe("tier A presentation machine", () => {
  it("walks idle, pushing, settling, open, closing, returning, idle", () => {
    const r = run();
    expect(step(r, { active: null }).phase).toBe("idle");
    expect(step(r).phase).toBe("pushing");
    const pushedAt = r.now;
    expect(step(r).phase).toBe("pushing");
    const settledAt = stepUntil(r, "settling", { cameraArrived: true });
    expect(settledAt - pushedAt).toBeLessThan(PUSH_LIMIT_MS);
    const openedAt = stepUntil(r, "open");
    expect(openedAt - settledAt).toBeGreaterThanOrEqual(SETTLE_MS);
    expect(openedAt - settledAt).toBeLessThan(SETTLE_MS + FRAME_MS + 1e-6);
    for (let i = 0; i < 300; i += 1) expect(step(r).phase).toBe("open");
    expect(step(r, { active: null }).phase).toBe("closing");
    const closedAt = r.now;
    const returningAt = stepUntil(r, "returning", { active: null });
    expect(returningAt - closedAt).toBeGreaterThanOrEqual(CLOSE_MS);
    expect(step(r, { active: null }).phase).toBe("returning");
    expect(step(r, { active: null, cameraHome: true })).toBe(PRESENTATION_IDLE);
  });

  it("never stays in pushing longer than 1.5 s, even when the camera never arrives", () => {
    for (const patch of [{}, { cameraArrived: false }] as const) {
      const r = run();
      step(r);
      const pushedAt = r.now;
      const settledAt = stepUntil(r, "settling", patch);
      expect(settledAt - pushedAt).toBeLessThanOrEqual(PUSH_LIMIT_MS);
      expect(r.trace.filter((entry) => entry.phase === "pushing").every((entry) => entry.now - pushedAt <= PUSH_LIMIT_MS)).toBe(true);
    }
  });

  it("skips pushing when no push-in will happen (camera already there or no device in this zone)", () => {
    const r = run();
    expect(step(r, { cameraArrived: true }).phase).toBe("settling");
  });

  it("returns without a panel when the puzzle is cancelled during the push-in", () => {
    const r = toPhase("pushing");
    expect(step(r, { active: null }).phase).toBe("returning");
  });

  it("holds a solved result for 600 ms, then closes", () => {
    const r = toPhase("open");
    expect(step(r, { active: null, solvedSessionId: PUZZLE.sessionId }).phase).toBe("open");
    const solvedAt = r.now;
    expect(r.state.solvedAtMs).toBe(solvedAt);
    const closingAt = stepUntil(r, "closing", { active: null, solvedSessionId: PUZZLE.sessionId });
    expect(closingAt - solvedAt).toBeGreaterThanOrEqual(SOLVED_HOLD_MS);
    expect(closingAt - solvedAt).toBeLessThan(SOLVED_HOLD_MS + FRAME_MS + 1e-6);
  });

  it("does not hold a result solved in another session", () => {
    const r = toPhase("open");
    expect(step(r, { active: null, solvedSessionId: 99 }).phase).toBe("closing");
  });

  it("reaches idle from every phase on a forced reset, in one step", () => {
    for (const phase of ["idle", "pushing", "settling", "open", "closing", "returning"] as const) {
      const r = toPhase(phase);
      expect(r.state.phase).toBe(phase);
      expect(step(r, { forceIdle: true }).phase).toBe("idle");
      expect(isHeldPhase(r.state.phase)).toBe(false);
    }
    // Including the solved hold (render held, activePuzzle already cleared).
    const solved = toPhase("open");
    step(solved, { active: null, solvedSessionId: PUZZLE.sessionId });
    expect(step(solved, { active: null, forceIdle: true })).toBe(PRESENTATION_IDLE);
  });

  it("never holds the render without an active puzzle, except during the bounded solved hold", () => {
    const r = toPhase("open");
    step(r, { active: null, solvedSessionId: PUZZLE.sessionId });
    const start = r.now;
    for (let i = 0; i < 200; i += 1) {
      step(r, { active: null, solvedSessionId: PUZZLE.sessionId, cameraHome: true });
      if (isHeldPhase(r.state.phase)) expect(r.now - start).toBeLessThan(SOLVED_HOLD_MS + FRAME_MS);
    }
    expect(r.state.phase).toBe("idle");
  });

  it("returns home on a timeout if the rig never reports back", () => {
    const r = toPhase("returning");
    stepUntil(r, "idle", { active: null }, 400);
  });

  it("keeps the device rectangle set on settling", () => {
    const r = toPhase("settling");
    const rect = { left: 10, top: 20, width: 300, height: 200 };
    r.state = withDeviceRect(r.state, rect);
    expect(step(r).deviceRect).toBe(rect);
  });
});
