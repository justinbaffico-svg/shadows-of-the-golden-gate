import { describe, expect, it } from "vitest";
// @ts-expect-error plain ESM script
import { TARGETS, enclosedZonesFromSource, evaluate, parseStillName, pixelMetrics } from "../scripts/qa-still-metrics.mjs";

const solid = (r: number, g: number, b: number, n = 100) => {
  const d = new Uint8ClampedArray(n * 4);
  for (let i = 0; i < n; i += 1) d.set([r, g, b, 255], i * 4);
  return d;
};
const row = (zone: string, time: string, dark: number, hot = 0) => ({ level: "level_x", zone, shot: "01-wide", time, dark, hot });

describe("D1 still metrics", () => {
  it("measures dark and hot fractions", () => {
    expect(pixelMetrics(solid(5, 5, 5), 0.1, 0.9, 0.05)).toEqual({ dark: 1, hot: 0 });
    expect(pixelMetrics(solid(250, 250, 250), 0.1, 0.9, 0.05)).toEqual({ dark: 0, hot: 1 });
    expect(pixelMetrics(solid(250, 200, 100), 0.1, 0.9, 0.05).hot).toBe(0);
  });
  it("parses still names and enclosed zones", () => {
    expect(parseStillName("6a_lagoon_pavilion-07-wide-night.jpg")).toEqual({ zone: "6a_lagoon_pavilion", shot: "07-wide", time: "night" });
    expect(parseStillName("6a_lagoon_pavilion-sheet.jpg")).toBeNull();
    expect([...enclosedZonesFromSource("zone_3e_vault: enclosedZone({\n a: {\n zone_5a3_cave: {\n ...enclosedZone({")]).toEqual(["zone_3e_vault", "zone_5a3_cave"]);
  });
  it("flags dark, hot and parity failures and passes good stills", () => {
    const enclosed = new Set(["vault"]);
    const bad = evaluate([row("vault", "day", 0.3, 0.05), row("vault", "night", 0.7), row("yard", "night", 0.5)], enclosed, new Set());
    expect(bad.map((w: { check: string }) => w.check).sort()).toEqual(["d1-dark-fraction", "d1-dark-fraction", "d1-dark-fraction", "d1-day-night-parity", "d1-hot-fraction"]);
    const good = evaluate([row("vault", "day", 0.1), row("vault", "night", 0.12), row("yard", "night", TARGETS.darkOutdoor)], enclosed, new Set());
    expect(good).toEqual([]);
  });
});
