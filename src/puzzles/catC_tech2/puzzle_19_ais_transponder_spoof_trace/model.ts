import type { SleuthMode } from "../../../contracts/puzzles.js";
export const AIS_SEGMENTS = [
  {
    from: "Pier 43",
    to: "Bell A",
    distance: 0.8,
    minutes: 4,
    wake: "Heavy diesel wake · 00:12",
  },
  {
    from: "Bell A",
    to: "Shoal B",
    distance: 1.4,
    minutes: 2,
    wake: "No wake at Shoal B · 00:14",
  },
  {
    from: "Shoal B",
    to: "Bell C",
    distance: 1.2,
    minutes: 6,
    wake: "Heavy diesel wake · 00:20",
  },
] as const;
export const RSSI_STATIONS = [
  { x: 20, y: 65, r: 30, label: "Fort receiver" },
  { x: 50, y: 25, r: 40, label: "North receiver" },
  { x: 80, y: 65, r: 30, label: "Pier receiver" },
] as const;
export type AisState = {
  frame: number;
  tagged: number;
  speed: number;
  radii: number[];
  x: number;
  y: number;
};
export const initialAis = (): AisState => ({
  frame: 0,
  tagged: -1,
  speed: 12,
  radii: [10, 10, 10],
  x: 50,
  y: 50,
});
export const knots = (segment: (typeof AIS_SEGMENTS)[number]) =>
  segment.distance / (segment.minutes / 60);
export function aisSolved(s: AisState, mode: SleuthMode) {
  return (
    s.tagged === 1 &&
    (mode === "amateur" || s.speed === 42) &&
    RSSI_STATIONS.every(
      (p, i) =>
        s.radii[i] === p.r &&
        Math.abs(Math.hypot(s.x - p.x, s.y - p.y) - p.r) < 1,
    )
  );
}
