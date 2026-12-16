import { readFileSync } from "node:fs";
import { Group, Light, Mesh } from "three";
import { describe, expect, it } from "vitest";
import { resolveAtmosphere, type ResolvedAtmosphere } from "../levels/atmosphere.js";
import { levelForZone } from "../levels/registry.js";
import type { LevelLight } from "../levels/types.js";
import {
  breathingAmount, breathingOffset, breathingPhase, keyInQuadSpace, lampFalloff, nearestStandeeLamp,
  standeeChest, standeeLighting, STANDEE_LAMP_RANGE_METERS, type StandeeLighting,
} from "./standee-lighting.js";
import { createStandeeMesh, STANDEE_TRIANGLES_PER_FIGURE } from "./standee-material.js";

const finite = (lighting: StandeeLighting) =>
  [...lighting.ambient, ...lighting.key, ...lighting.towardKey].every((v) => Number.isFinite(v));
const luminance = (c: readonly number[]) => 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;

function lamp(id: string, position: readonly [number, number, number], zoneIds: readonly string[] = ["zone_x"], intensity = 5): LevelLight {
  return { id, kind: "point", position, color: "#ffbf80", intensity, distance: 9, castShadow: false, minTier: "mobile", zoneIds };
}

const NIGHT: ResolvedAtmosphere = {
  environmentIntensity: 0.7,
  fog: { color: "#222e4a", density: 0.014 },
  ambient: { color: "#6d7694", intensity: 1.25 },
  hemisphere: { sky: "#5f76a6", ground: "#3d3228", intensity: 1.2 },
  key: { color: "#a9bfe6", intensity: 1.5, direction: [0.46, -0.8, 0.38] },
  lampGlow: 1,
};

describe("standee lighting (check C1)", () => {
  it("day outdoor zone: the level key, warm-white, from above", () => {
    const level = levelForZone("zone_3b_pier43_boardwalk")!;
    const atmosphere = resolveAtmosphere(level.atmosphere, "zone_3b_pier43_boardwalk", false);
    const lighting = standeeLighting({ atmosphere, lights: level.markers.lights, zoneId: "zone_3b_pier43_boardwalk", base: [3.35, 0, -20.22], heightMeters: 1.88 });
    expect(lighting.source).toEqual({ kind: "level_key" });
    expect(lighting.towardKey[1]).toBeGreaterThan(0.5);
    expect(luminance(lighting.key)).toBeGreaterThan(0.05);
    expect(luminance(lighting.ambient)).toBeGreaterThan(0.3);
    expect(finite(lighting)).toBe(true);
  });

  it("night outdoor zone with a lamp 3 m away: the lamp is the key, warm and pointing at it", () => {
    const base = [10, 0, 10] as const;
    const chest = standeeChest(base, 1.7);
    const near = lamp("near", [chest[0] + 3, chest[1], chest[2]]);
    const lighting = standeeLighting({ atmosphere: NIGHT, lights: [near, lamp("far", [chest[0], chest[1], chest[2] + 5.5])], zoneId: "zone_x", base, heightMeters: 1.7 });
    expect(lighting.source).toEqual({ kind: "lamp", lightId: "near", distance: 3 });
    expect(lighting.towardKey[0]).toBeCloseTo(1, 6);
    expect(lighting.key[0]).toBeGreaterThan(lighting.key[2]);
    expect(finite(lighting)).toBe(true);
    // Night is darker than day on the same figure.
    const day = standeeLighting({ atmosphere: { ...NIGHT, ambient: { color: "#f4eee4", intensity: 0.95 }, hemisphere: { sky: "#e4e8ec", ground: "#5a4a38", intensity: 0.85 }, environmentIntensity: 0.9, lampGlow: 0 }, lights: [near], zoneId: "zone_x", base, heightMeters: 1.7 });
    expect(luminance(lighting.ambient)).toBeLessThan(luminance(day.ambient));
  });

  it("the Palace pavilion figure at night takes the stage key lamp above the podium", () => {
    const level = levelForZone("zone_6a_lagoon_pavilion")!;
    const atmosphere = resolveAtmosphere(level.atmosphere, "zone_6a_lagoon_pavilion", true);
    const lighting = standeeLighting({ atmosphere, lights: level.markers.lights, zoneId: "zone_6a_lagoon_pavilion", base: [0, 0.75, -4.6], heightMeters: 1.7 });
    expect(lighting.source.kind).toBe("lamp");
    expect(lighting.source.kind === "lamp" && lighting.source.lightId).toBe("stage_key");
    expect(finite(lighting)).toBe(true);
  });

  it("enclosed zone: no level key, lit by its own lamps, same by day and by night", () => {
    const level = levelForZone("zone_1d_cellar_workshop")!;
    const input = { lights: level.markers.lights, zoneId: "zone_1d_cellar_workshop", base: [-7.14, -2.7, -2.6] as const, heightMeters: 1.8 };
    const day = standeeLighting({ ...input, atmosphere: resolveAtmosphere(level.atmosphere, input.zoneId, false) });
    const night = standeeLighting({ ...input, atmosphere: resolveAtmosphere(level.atmosphere, input.zoneId, true) });
    expect(day.source.kind).toBe("lamp");
    expect(day).toEqual(night);
    expect(finite(day)).toBe(true);
  });

  it("picks no lamp beyond 6 m, none in daylight, none from another zone", () => {
    const chest = standeeChest([0, 0, 0], 1.8);
    const at = (d: number) => [chest[0] + d, chest[1], chest[2]] as const;
    expect(nearestStandeeLamp([lamp("a", at(STANDEE_LAMP_RANGE_METERS + 0.01))], "zone_x", chest, 1)).toBeUndefined();
    expect(nearestStandeeLamp([lamp("a", at(5.9))], "zone_x", chest, 1)?.light.id).toBe("a");
    expect(nearestStandeeLamp([lamp("a", at(2))], "zone_x", chest, 0.5)).toBeUndefined();
    expect(nearestStandeeLamp([lamp("a", at(2), ["zone_y"])], "zone_x", chest, 1)).toBeUndefined();
    const lighting = standeeLighting({ atmosphere: NIGHT, lights: [lamp("a", at(6.5))], zoneId: "zone_x", base: [0, 0, 0], heightMeters: 1.8 });
    expect(lighting.source).toEqual({ kind: "level_key" });
  });

  it("never returns NaN, even for degenerate input", () => {
    const degenerate: ResolvedAtmosphere = { ...NIGHT, environmentIntensity: undefined, key: { color: "#ffffff", intensity: 1, direction: [0, 0, 0] } };
    const chest = standeeChest([0, 0, 0], 0);
    for (const lighting of [
      standeeLighting({ atmosphere: degenerate, lights: [], zoneId: "zone_x", base: [0, 0, 0], heightMeters: 0 }),
      standeeLighting({ atmosphere: NIGHT, lights: [lamp("on-top", chest)], zoneId: "zone_x", base: [0, 0, 0], heightMeters: 0 }),
      standeeLighting({ atmosphere: { ...NIGHT, lampGlow: 1 }, lights: [lamp("zero", [1, 1, 1], ["zone_x"], 0)], zoneId: "zone_x", base: [0, 0, 0], heightMeters: 1 }),
    ]) expect(finite(lighting)).toBe(true);
    expect(Number.isFinite(lampFalloff(0, 9))).toBe(true);
    expect(lampFalloff(9, 9)).toBe(0);
    for (const yaw of [0, 1, Math.PI, -2]) {
      const { local, dir2D } = keyInQuadSpace([0, 0, 0], yaw);
      expect([...local, ...dir2D].every(Number.isFinite)).toBe(true);
    }
  });

  it("projects the key into the billboard: a light to the camera's right is +x, straight above is +y", () => {
    // yaw 0: the quad faces +Z (camera on +Z), its right is +X.
    expect(keyInQuadSpace([1, 0, 0], 0).dir2D).toEqual([1, 0]);
    expect(keyInQuadSpace([0, 1, 0], 1.2).dir2D).toEqual([0, 1]);
    // yaw pi/2: the quad faces +X, its right is -Z.
    const turned = keyInQuadSpace([0, 0, -1], Math.PI / 2);
    expect(turned.dir2D[0]).toBeCloseTo(1, 6);
    // Light from straight behind the figure: no in-plane direction, no rim.
    expect(keyInQuadSpace([0, 0, -1], 0).dir2D).toEqual([0, 0]);
  });
});

describe("standee breathing", () => {
  it("phase is stable per character and spread between characters", () => {
    expect(breathingPhase("suspect_palace")).toBe(breathingPhase("suspect_palace"));
    expect(breathingPhase("suspect_palace")).not.toBe(breathingPhase("suspect_wharf"));
    for (const id of ["client", "suspect_victorian", "hooded_slicker"]) {
      expect(breathingPhase(id)).toBeGreaterThanOrEqual(0);
      expect(breathingPhase(id)).toBeLessThan(Math.PI * 2);
    }
  });

  it("moves the chest rows by at most 0.6 percent of the height, never the feet, and nothing under Reduce Motion", () => {
    const height = 1.8;
    let chestPeak = 0;
    for (let t = 0; t < 4.2; t += 0.05) {
      chestPeak = Math.max(chestPeak, Math.abs(breathingOffset(0.625, t, 0, height, breathingAmount(false))));
      expect(Math.abs(breathingOffset(0, t, 0, height, 1))).toBe(0);
      expect(Math.abs(breathingOffset(0.125, t, 0, height, 1))).toBe(0);
      expect(Math.abs(breathingOffset(0.625, t, 0, height, breathingAmount(true)))).toBe(0);
    }
    expect(chestPeak).toBeCloseTo(0.006 * height, 4);
  });
});

describe("standee scene graph (check C3)", () => {
  it("one mesh, 16 triangles, one material, no shadows, no lights", () => {
    const mesh = createStandeeMesh({ tier: "laptop", widthMeters: 1.1, heightMeters: 1.72, phase: 0 });
    const group = new Group();
    group.add(mesh);
    const meshes: Mesh[] = [];
    group.traverse((object) => {
      expect(object).not.toBeInstanceOf(Light);
      expect(object.castShadow).toBe(false);
      if (object instanceof Mesh) meshes.push(object);
    });
    expect(meshes).toHaveLength(1);
    expect(Array.isArray(meshes[0]!.material)).toBe(false);
    const geometry = meshes[0]!.geometry;
    const triangles = (geometry.index ? geometry.index.count : geometry.attributes.position!.count) / 3;
    expect(triangles).toBe(16);
    expect(STANDEE_TRIANGLES_PER_FIGURE).toBe(16);
    expect(geometry.groups.length).toBeLessThanOrEqual(1);
    mesh.geometry.dispose();
    mesh.material.dispose();
  });

  it("the standee sources create no light and never cast shadows", () => {
    for (const file of ["CharacterStandees.tsx", "standee-material.ts", "standee-lighting.ts"]) {
      const source = readFileSync(new URL(`./${file}`, import.meta.url), "utf8");
      expect(source).not.toMatch(/<(pointLight|spotLight|directionalLight|ambientLight|hemisphereLight|rectAreaLight)\b/);
      expect(source).not.toMatch(/new (PointLight|SpotLight|DirectionalLight|AmbientLight|HemisphereLight|RectAreaLight)\b/);
      expect(source).not.toMatch(/castShadow(=\{true\}|\s*=\s*true)/);
    }
  });
});
