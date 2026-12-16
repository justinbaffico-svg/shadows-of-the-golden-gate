import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { startPresentationSounds } from "./sounds.js";
import { PRESENTATION_IDLE, type PresentationPhase } from "./machine.js";
import { presentationStore } from "./store.js";

let played: string[] = [];
let stop: () => void;

function go(phase: PresentationPhase, extra: Record<string, unknown> = {}): void {
  presentationStore.setState({ phase, puzzleId: "puzzle_01" as never, sessionId: 1, enteredAtMs: 0, ...extra });
}
function reset(reduceMotion = false): void {
  presentationStore.setState({ ...PRESENTATION_IDLE, driven: true, held: false, blurred: false, reduceMotion, solvedSessionId: null });
}

const FULL = [
  "sfx_puzzle_push_in_whoosh",
  "sfx_puzzle_panel_settle",
  "sfx_puzzle_panel_release",
  "sfx_puzzle_camera_return_whoosh",
];

beforeEach(() => {
  reset();
  played = [];
  stop = startPresentationSounds(cue => {
    played.push(cue);
  });
});
afterEach(() => stop());

describe("puzzle presentation sounds", () => {
  it("plays each cue exactly once across a full open and close", () => {
    go("pushing");
    go("pushing", { enteredAtMs: 5 });
    go("settling");
    go("open");
    go("closing");
    go("returning");
    go("returning", { enteredAtMs: 9 });
    reset();
    expect(played).toEqual(FULL);
  });

  it("ignores store writes that do not change the phase", () => {
    go("pushing");
    presentationStore.setState({ tier: "mobile", blurred: true });
    presentationStore.setState({ deviceRect: null });
    expect(played).toEqual(["sfx_puzzle_push_in_whoosh"]);
  });

  it("reduce motion skips both whooshes and keeps settle and release", () => {
    reset(true);
    go("pushing");
    go("settling");
    go("open");
    go("closing");
    go("returning");
    reset(true);
    expect(played).toEqual(["sfx_puzzle_panel_settle", "sfx_puzzle_panel_release"]);
  });

  it("a puzzle opened without a push-in plays only the settle", () => {
    go("settling");
    go("open");
    expect(played).toEqual(["sfx_puzzle_panel_settle"]);
  });

  it("stays silent for the close and return of a solved puzzle", () => {
    go("pushing");
    go("settling");
    go("open");
    go("open", { solvedAtMs: 100 });
    go("closing", { solvedAtMs: null });
    go("returning");
    reset();
    expect(played).toEqual(["sfx_puzzle_push_in_whoosh", "sfx_puzzle_panel_settle"]);
  });

  it("an unsolved session after a solved one is not muted", () => {
    go("open", { solvedAtMs: 100 });
    go("closing", { solvedAtMs: null });
    go("returning");
    reset();
    played = [];
    go("pushing", { sessionId: 2 });
    go("settling", { sessionId: 2 });
    go("open", { sessionId: 2 });
    go("closing", { sessionId: 2 });
    go("returning", { sessionId: 2 });
    expect(played).toEqual(FULL);
  });

  it("a push-in cancelled before the panel mounted plays the return whoosh once", () => {
    go("pushing");
    go("returning");
    reset();
    expect(played).toEqual(["sfx_puzzle_push_in_whoosh", "sfx_puzzle_camera_return_whoosh"]);
  });

  it("plays nothing for a forced reset to idle", () => {
    go("open");
    played = [];
    reset();
    expect(played).toEqual([]);
  });

  it("stops listening after unsubscribe and survives a throwing player", () => {
    stop();
    go("pushing");
    expect(played).toEqual([]);
    reset();
    stop = startPresentationSounds(() => {
      throw new Error("no audio");
    });
    expect(() => go("pushing")).not.toThrow();
  });
});
