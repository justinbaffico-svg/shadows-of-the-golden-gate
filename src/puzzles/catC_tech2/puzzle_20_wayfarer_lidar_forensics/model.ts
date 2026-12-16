import type { SleuthMode } from "../../../contracts/puzzles.js";
export const LIDAR_EVIDENCE = [
  {
    frame: 10,
    label: "Octagonal case in alley",
    description:
      "A figure leaves the tradesman alley carrying an eight-sided brass case.",
  },
  {
    frame: 30,
    label: "Deliberate cufflink drop",
    description:
      "The figure bends and releases a small metal object onto the curb.",
  },
  {
    frame: 50,
    label: "SUV rooftop scanner + permit",
    description:
      "The parked SUV has a raised rooftop scanner and a federal Presidio parking transponder.",
  },
] as const;
export type LidarState = {
  frame: number;
  threshold: number;
  lidar: boolean;
  tagged: number[];
};
export const initialLidar = (): LidarState => ({
  frame: 0,
  threshold: 0,
  lidar: false,
  tagged: [],
});
export function lidarFrame(frame: number, mode: SleuthMode) {
  return mode === "amateur" ? Math.round(frame / 10) * 10 : Math.round(frame);
}
export function tagLidar(s: LidarState, evidence: number): LidarState {
  const target = LIDAR_EVIDENCE[evidence];
  return target &&
    [
      s.frame >= 5 && s.frame < 26,
      s.frame >= 26 && s.frame <= 37,
      s.frame >= 40,
    ][evidence] &&
    s.threshold >= 45 &&
    s.threshold <= 75 &&
    s.lidar
    ? { ...s, tagged: [...new Set([...s.tagged, evidence])] }
    : s;
}
export type ScanPoint = {
  x: number;
  y: number;
  z: number;
  intensity: number;
  kind: "scene" | "fog" | "case" | "cufflink" | "scanner" | "person" | "permit";
};
/** Deterministic 905nm scene samples. Object geometry changes with acquisition time,
 * so the cufflink's falling trajectory and the actor's motion are visible in 3D. */
export function scanPoints(frame: number): ScanPoint[] {
  const points: ScanPoint[] = [];
  const add = (
    x: number,
    y: number,
    z: number,
    intensity: number,
    kind: ScanPoint["kind"] = "scene",
  ) => points.push({ x, y, z, intensity, kind });
  for (let x = -6; x <= 6; x += 0.25)
    for (let y = 0; y <= 5; y += 0.25) {
      if (!(x > -0.9 && x < 0.9 && y < 2.7)) add(x, y, -3, 0.7);
    }
  for (let x = -6; x <= 6; x += 0.35)
    for (let z = -3; z <= 5; z += 0.35) add(x, 0, z, 0.65);
  const px = -1 + frame * 0.035,
    pz = -2 + frame * 0.06,
    bend = Math.max(0, 1 - Math.abs(frame - 30) / 10);
  for (let y = 0.3; y < 1.9 - bend * 0.45; y += 0.1)
    for (let a = 0; a < Math.PI * 2; a += 0.35)
      add(px + Math.cos(a) * 0.22, y, pz + Math.sin(a) * 0.14, 0.83, "person");
  for (let a = 0; a < Math.PI * 2; a += 0.15)
    add(
      px + Math.cos(a) * 0.18,
      2 - bend * 0.45 + Math.sin(a) * 0.18,
      pz,
      0.86,
      "person",
    );
  for (let t = 0; t <= 1; t += 0.06)
    add(
      px + 0.18 + t * 0.5,
      1.4 - t * (0.2 + bend * 0.9),
      pz + 0.15,
      0.84,
      "person",
    );
  if (frame < 26)
    for (let j = 0; j < 8; j++)
      for (let t = 0; t < 1; t += 0.15) {
        const a = (j * Math.PI) / 4,
          b = ((j + 1) * Math.PI) / 4;
        add(
          px + 0.65 + (Math.cos(a) * (1 - t) + Math.cos(b) * t) * 0.32,
          1 + (Math.sin(a) * (1 - t) + Math.sin(b) * t) * 0.32,
          pz + 0.2,
          0.92,
          "case",
        );
      }
  if (frame >= 26) {
    const cy = Math.max(0.05, 0.9 - (frame - 26) * 0.13);
    for (let a = 0; a < 6.3; a += 0.2)
      add(
        0.7 + Math.cos(a) * 0.065,
        cy + Math.sin(a) * 0.065,
        0.05,
        0.94,
        "cufflink",
      );
  }
  for (let x = 2.5; x <= 4.3; x += 0.15)
    for (let z = 1; z <= 4; z += 0.15) {
      add(x, 1.3, z, 0.8);
      if (z > 1.6 && z < 3.4) add(x, 2.1, z, 0.81);
    }
  if (frame >= 40)
    for (let a = 0; a < 6.3; a += 0.12)
      for (let y = 2.1; y < 2.5; y += 0.08)
        add(
          3.4 + Math.cos(a) * 0.25,
          y,
          2.5 + Math.sin(a) * 0.25,
          0.95,
          "scanner",
        );
  if (frame >= 40)
    for (let x = 3.5; x < 3.95; x += 0.035)
      for (let y = 1.5; y < 1.75; y += 0.035) add(x, y, 1, 0.9, "permit");
  for (let i = 0; i < 1200; i++) {
    const n = Math.sin(i * 12.9898 + frame * 0.02) * 43758.5453,
      m = Math.sin(i * 7.234) * 21341.13;
    add(
      (n - Math.floor(n)) * 16 - 8,
      (m - Math.floor(m)) * 7,
      ((i * 47) % 101) / 10 - 4,
      0.1 + (i % 30) / 100,
      "fog",
    );
  }
  return points;
}
export const visibleScanPoints = (frame: number, threshold: number) =>
  scanPoints(frame).filter((p) => p.intensity >= threshold / 100);
