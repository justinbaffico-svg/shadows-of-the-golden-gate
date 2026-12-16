import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VoiceLinePlayer, type SubtitleFrame } from "../src/audio/VoiceLinePlayer.js";
import { LineClock, cinematicBeats, fractionInRange, overlayFollowsClock, shotForFraction, type CinematicPlayback } from "../src/cinematics/timeline.js";
import { getCinematic } from "../src/data/cinematics/index.js";
import { getDialogueTree } from "../src/state/catalog.js";
import type { SpokenLine } from "../src/contracts/dialogue.js";

const C1 = getCinematic("C1")!;
const PARLOR_LINE = "act1_opening_006";

function playbackAt(shotId: string): CinematicPlayback {
  const shotIndex = C1.shots.findIndex((shot) => shot.id === shotId);
  const beatIndex = cinematicBeats(C1).findIndex((beat) => beat.shotIndices.includes(shotIndex));
  return { definition: C1, token: 7, beatIndex, shotIndex, visualZoneId: "zone_1a_parlor", shotStartedAt: 0, returnMode: "free" };
}

describe("Opening cutscene camera clock", () => {
  it("never runs backwards, holds while the line loads and restarts per playback and line", () => {
    const clock = new LineClock();
    expect(clock.advance(1, "a")).toBe(0);
    expect(clock.advance(1, "a", { elapsedMs: 500, durationMs: 1000 })).toBe(0.5);
    // A late or stale report can hold the camera, never pull it back.
    expect(clock.advance(1, "a", { elapsedMs: 400, durationMs: 1000 })).toBe(0.5);
    expect(clock.advance(1, "a")).toBe(0.5);
    expect(clock.advance(1, "a", { elapsedMs: 5000, durationMs: 1000 })).toBe(1);
    expect(clock.advance(1, "b", { elapsedMs: 100, durationMs: 1000 })).toBe(0.1);
    expect(clock.advance(2, "b", { elapsedMs: 50, durationMs: 1000 })).toBe(0.05);
  });

  it("carries the parlor drift into the smashed-case push without a jump, a hold or a step back", () => {
    const duration = 14000;
    const clock = new LineClock();
    let playback = playbackAt("parlor-threshold");
    const samples: { shot: string; fraction: number }[] = [];
    // 60 Hz frames over the whole line, with the position jittering back by up to 8 ms now and then.
    for (let t = 0; t <= duration + 50; t += 1000 / 60) {
      const reported = Math.max(0, t - (Math.round(t) % 3 === 0 ? 8 : 0));
      const line = clock.advance(playback.token, PARLOR_LINE, { elapsedMs: reported, durationMs: duration });
      const index = shotForFraction(playback, line);
      if (index !== playback.shotIndex) playback = { ...playback, shotIndex: index };
      const shot = C1.shots[playback.shotIndex]!;
      samples.push({ shot: shot.id, fraction: fractionInRange(line, shot.lineRange) });
    }
    const order = samples.map((s) => s.shot).filter((id, i, all) => id !== all[i - 1]);
    expect(order).toEqual(["parlor-threshold", "smashed-case"]);
    for (let i = 1; i < samples.length; i++) {
      if (samples[i]!.shot !== samples[i - 1]!.shot) continue;
      expect(samples[i]!.fraction).toBeGreaterThanOrEqual(samples[i - 1]!.fraction);
      // At most two frames of travel (one frame is 0.24 % of a 7 s half line): no freeze-then-jump steps.
      expect(samples[i]!.fraction - samples[i - 1]!.fraction).toBeLessThan(0.005);
    }
    const cut = samples.findIndex((s) => s.shot === "smashed-case");
    expect(samples[cut - 1]!.fraction).toBeGreaterThan(0.995);
    expect(samples[cut]!.fraction).toBeLessThan(0.005);
    expect(samples.at(-1)!.fraction).toBe(1);
  });

  it("keeps the overlay off the clock for in-engine shots and on it for painted panels", () => {
    const shot = (id: string) => C1.shots.find((s) => s.id === id);
    for (const id of ["parlor-threshold", "smashed-case", "opened-chimney-and-contractor", "contractor-at-dialogue-anchor"]) {
      expect(overlayFollowsClock(shot(id), false), id).toBe(false);
    }
    for (const id of ["steiner-ride", "steiner-ride-curb", "house-gate", "case-desk"]) {
      expect(overlayFollowsClock(shot(id), false), id).toBe(true);
    }
    // Reduced motion cross-fades every shot in, which needs the clock.
    expect(overlayFollowsClock(shot("smashed-case"), true)).toBe(true);
  });
});

describe("Voice position for in-engine camera moves", () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "performance"] }));
  afterEach(() => vi.useRealTimers());

  it("advances every frame between sparse subtitle reports and stops with the line", async () => {
    const tree = getDialogueTree("act1_opening_case_desk_and_arrival")!;
    const line = Object.values(tree.nodes).flatMap((node) => node.lines).find((l) => l.lineId === PARLOR_LINE) as SpokenLine;
    const reports: SubtitleFrame[] = [];
    const player = new VoiceLinePlayer({ mode: "subtitles", context: () => undefined, destination: () => undefined,
      reverbBank: () => undefined, onSubtitle: (frame) => reports.push(frame) });
    const done = player.play(line);
    for (let i = 0; i < 20; i++) await Promise.resolve();
    const start = player.position()!;
    expect(start.lineId).toBe(PARLOR_LINE);
    expect(start.durationMs).toBeGreaterThan(2000);
    let previous = start.elapsedMs;
    let moved = 0;
    const reportsBefore = reports.length;
    for (let frame = 0; frame < 60; frame++) {
      vi.advanceTimersByTime(1000 / 60);
      const now = player.position()!.elapsedMs;
      expect(now).toBeGreaterThanOrEqual(previous);
      if (now > previous) moved += 1;
      previous = now;
    }
    // Every frame moves, although the subtitle reports for that second are far fewer.
    expect(moved).toBe(60);
    expect(reports.length - reportsBefore).toBeLessThan(30);
    expect(previous - start.elapsedMs).toBeCloseTo(1000, -1);
    player.stop();
    await done;
    expect(player.position()).toBeUndefined();
    player.dispose();
  });
});
