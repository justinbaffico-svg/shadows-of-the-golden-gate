import { readFileSync } from "node:fs";
import { PerspectiveCamera, Triangle, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { LEVEL_ATMOSPHERES } from "../src/levels/registry.js";
import { ZONE_SCENES } from "../src/scenes/index.js";
import { ALCATRAZ_PANORAMA } from "../src/scenes/loc7_alcatraz/alcatraz_level_props.js";
import { BACKDROP_PRESETS, buildBackdropGeometry, type BackdropLayer } from "../src/scenes/shared/backdrop.js";
import { BAY_SPANS, deckHeight, spanFootprint } from "../src/scenes/shared/bay-bridge.js";
import { polar } from "../src/scenes/shared/bay-geometry.js";

describe("San Francisco views", () => {
  it("frames two separated towers from the actual Classic Presidio parapet", () => {
    const preset = LEVEL_ATMOSPHERES.level_2_presidio!.exterior!.backdropPreset!;
    const span = BACKDROP_PRESETS[preset].find((layer) => layer.kind === "bridge")!;
    expect(span).toBe(BAY_SPANS.presidio);
    const node = ZONE_SCENES.zone_2b_battery_overlook!.cameraNodes.find((n) => n.nodeId === "node_2b_azimuth_parapet")!;
    // Match GameViewport at the desktop 16:9 review size.
    const camera = new PerspectiveCamera(62, 16 / 9, 0.08, 260);
    camera.position.fromArray(node.position);
    camera.quaternion.fromArray(node.quaternion);
    camera.updateMatrixWorld();
    const xs = span.towers.map(([angle, distance]) => {
      const project = (h: number) => new Vector3(...polar(angle, distance, span.water + h)).project(camera);
      const top = project(span.height);
      const foot = project(0);
      for (const p of [top, foot]) expect(Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z))).toBeLessThan(1);
      expect(top.y - foot.y).toBeGreaterThan(0.25);
      return top.x;
    });
    // NDC spans [-1, 1]. The two old bearings projected to one vertical line.
    expect(Math.abs(xs[1]! - xs[0]!)).toBeGreaterThan(0.48);
  });

  it("continues the existing Fort Point approach at the end of the modelled road", () => {
    const preset = LEVEL_ATMOSPHERES.level_4_fort_point!.exterior!.backdropPreset!;
    const span = BAY_SPANS.fort;
    expect(BACKDROP_PRESETS[preset]).toContain(span);
    const [x0, z0, x1, z1] = spanFootprint(span);
    expect([x0, z0, x1]).toEqual([0, -156, 0]);
    expect(z1).toBeLessThan(z0);
    expect(span.water + deckHeight(span)).toBeCloseTo(34.75);
  });

  it("shows only the natural coastline from 1907, even on an unobstructed sightline", () => {
    const preset = LEVEL_ATMOSPHERES.level_5b_cliff_house_1907!.exterior!.backdropPreset!;
    const layers: readonly BackdropLayer[] = BACKDROP_PRESETS[preset];
    const shores = layers.filter((l) => l.kind === "shore" && ["coast", "marin", "ridge"].includes(l.art));
    const storm = buildBackdropGeometry(layers, { timeOfDay: "storm_1907", hazeColor: "#778899" });
    const natural = buildBackdropGeometry(shores, { timeOfDay: "day", hazeColor: "#778899" });
    expect(shores.length).toBeGreaterThan(0);
    for (const attr of ["position", "uv"]) expect(storm.getAttribute(attr).array).toEqual(natural.getAttribute(attr).array);
    storm.dispose();
    natural.dispose();
  });

  it.each(["day", "night"] as const)("keeps every %s panorama in one valid mesh within its triangle allowance", (timeOfDay) => {
    for (const [name, layers] of Object.entries({ ...BACKDROP_PRESETS, alcatraz: ALCATRAZ_PANORAMA })) {
      const geometry = buildBackdropGeometry(layers, { timeOfDay, hazeColor: "#98aabb" });
      const position = geometry.getAttribute("position");
      expect(geometry.index).toBeNull();
      expect(geometry.groups).toHaveLength(0);
      expect(position.count / 3, name).toBeLessThanOrEqual(1600);
      for (const attr of ["position", "uv", "color"]) {
        const values = geometry.getAttribute(attr);
        expect(values.count).toBe(position.count);
        expect(values.array.every(Number.isFinite)).toBe(true);
      }
      expect(geometry.getAttribute("uv").array.every((v) => v >= 0 && v <= 1)).toBe(true);
      const tri = new Triangle();
      let minArea = Infinity;
      for (let i = 0; i < position.count; i += 3) {
        tri.a.fromBufferAttribute(position, i);
        tri.b.fromBufferAttribute(position, i + 1);
        tri.c.fromBufferAttribute(position, i + 2);
        minArea = Math.min(minArea, tri.getArea());
      }
      expect(minArea, name).toBeGreaterThan(0);
      geometry.dispose();
    }
  });

  it("ships matching day and night WebP sizes including the smaller mobile sheets", () => {
    for (const time of ["day", "night"]) {
      for (const mobile of [false, true]) {
        const path = `public/assets/art/environment/bay-${time}${mobile ? "-mobile" : ""}.webp`;
        const bytes = readFileSync(path);
        // Extended WebP stores canvas dimensions minus one as two 24-bit fields.
        expect(bytes.toString("ascii", 8, 16)).toBe("WEBPVP8X");
        expect([bytes.readUIntLE(24, 3) + 1, bytes.readUIntLE(27, 3) + 1]).toEqual(mobile ? [1024, 512] : [2048, 1024]);
      }
    }
  });
});
