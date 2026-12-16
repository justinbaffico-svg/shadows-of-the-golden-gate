export const WATCH_ENTRIES = [
  { watch: "Middle watch", start: 0, bells: 6, direction: -1 },
  { watch: "Forenoon watch", start: 8, bells: 4, direction: 1 },
  { watch: "First watch", start: 20, bells: 4, direction: -1 },
] as const;
export const watchHour = (entry: (typeof WATCH_ENTRIES)[number]) =>
  entry.start + entry.bells / 2;
export type SafeState = {
  dial: number;
  stage: number;
  direction: number;
  travel: number;
  message: string;
};
export const initialSafe = (): SafeState => ({
  dial: 0,
  stage: 0,
  direction: 0,
  travel: 0,
  message: "Read the ship log, turn Left–Right–Left, and seat each tumbler.",
});
export function rotateSafe(s: SafeState, direction: number): SafeState {
  if (s.stage >= 3) return s;
  const d = Math.sign(direction);
  return {
    ...s,
    dial: (s.dial + d + 24) % 24,
    direction: d,
    travel: s.direction === d ? s.travel + 1 : 1,
  };
}
export function seatSafe(s: SafeState): SafeState {
  const e = WATCH_ENTRIES[s.stage];
  if (!e) return s;
  return s.dial === watchHour(e) && s.direction === e.direction && s.travel > 0
    ? {
        ...s,
        stage: s.stage + 1,
        travel: 0,
        message:
          s.stage === 2
            ? "The lock releases."
            : "Tumbler seated. Reverse direction for the next watch.",
      }
    : {
        ...initialSafe(),
        message:
          "The tumblers slipped. Begin again at Middle Watch, turning left.",
      };
}
