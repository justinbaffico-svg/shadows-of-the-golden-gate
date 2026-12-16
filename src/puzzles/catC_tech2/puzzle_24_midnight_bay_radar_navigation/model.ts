export type RadarState = {
  x: number;
  y: number;
  heading: number;
  throttle: number;
  time: number;
  started: boolean;
  failed: boolean;
  solved: boolean;
  buoys: number;
  message: string;
};
export const BUOYS = [
  { x: 50, y: 72 },
  { x: 50, y: 48 },
  { x: 50, y: 25 },
] as const;
export const initialRadar = (): RadarState => ({
  x: 50,
  y: 92,
  heading: 0,
  throttle: 0,
  time: 0,
  started: false,
  failed: false,
  solved: false,
  buoys: 0,
  message:
    "Engine idle at Pier 43. Read the bearing card, then engage the throttle.",
});
export const tidalDrift = (time: number) => 1.2 + 0.2 * Math.sin(time * 0.2);
export function patrolAt(time: number) {
  return {
    x: 75 + Math.sin(time * 0.6) * 5,
    y: 43 + Math.sin(time * 0.35) * 9,
  };
}
export function stepRadar(s: RadarState, dt: number): RadarState {
  if (s.failed || s.solved || !s.started) return s;
  const step = Math.max(0, Math.min(dt, 0.1)),
    time = s.time + step;
  const speed = s.throttle * 2;
  const x =
    s.x +
    (Math.sin((s.heading * Math.PI) / 180) * speed + tidalDrift(time)) * step;
  const y = s.y - Math.cos((s.heading * Math.PI) / 180) * speed * step;
  const patrol = patrolAt(time);
  const shoal = (x < 30 || x > 70) && y > 15;
  const searchlight = Math.hypot(x - 22, y - 48) < 14;
  const drone = Math.hypot(x - patrol.x, y - patrol.y) < 7;
  const failed = shoal || searchlight || drone || x < 5 || x > 95 || y < 3;
  let buoys = s.buoys;
  const next = BUOYS[buoys];
  if (next && y <= next.y && Math.abs(x - next.x) < 12) buoys++;
  const solved = !failed && buoys === 3 && y < 12 && Math.abs(x - 50) < 10;
  return {
    ...s,
    x,
    y,
    time,
    buoys,
    failed,
    solved,
    message: failed
      ? "Crossing compromised — Second Chance."
      : solved
        ? "Launch secured at the darkened service dock."
        : `Buoys cleared ${buoys}/3 · heading ${s.heading}°`,
  };
}
