import { readFileSync } from "node:fs";
import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { DEFAULT_CAPSULE, advanceCapsule, compileCollisionWorld, isFeetValid } from "../engine/collision/index.js";
import type { CollisionWorld } from "../engine/collision/index.js";
import { initialOpenDoors, levelNavigation } from "./navigation.js";
import type { LevelMarkers } from "./types.js";

const markers = JSON.parse(readFileSync(new URL("./data/level_4_fort_point.markers.json", import.meta.url), "utf8")) as LevelMarkers;

function world(open: ReadonlySet<string>): CollisionWorld {
  const nav = levelNavigation(markers, markers.zones[0]!.spawn.position, open);
  const compiled = compileCollisionWorld(nav.bounds, nav.geometry);
  if (!compiled.ok) throw new Error(compiled.reason);
  return compiled.value;
}

/** Walk the capsule from `start` with a fixed velocity for `seconds`; return where it ends. */
function walk(w: CollisionWorld, start: Vector3, velocity: Vector3, seconds = 8): Vector3 {
  let state = { feet: start.clone(), velocity: new Vector3(), supportId: "" };
  for (let i = 0; i < seconds * 60; i++) {
    const r = advanceCapsule(w, state, velocity, 1 / 60);
    if (!r.ok) break;
    state = r.value;
  }
  return state.feet;
}

describe("level_4_fort_point: magazine grate (B3-2)", () => {
  const door = markers.doors.find((d) => d.doorId === "magazine_grate_4b");
  it("is a kit door that starts open, with a solid", () => {
    expect(door).toBeDefined();
    expect(door!.solidId).toBe("door_magazine_grate_4b");
    expect(door!.startsOpen).toBe(true);
    expect(markers.nav.solids.some((s) => s.id === door!.solidId)).toBe(true);
    for (const id of ["grate_post_w_4b", "grate_post_e_4b"]) expect(markers.nav.solids.some((s) => s.id === id)).toBe(true);
  });
  const solid = markers.nav.solids.find((s) => s.id === "door_magazine_grate_4b")!;
  // hall side is z (three) > solid.max[2]; gallery/chamber side beyond it is more negative z.
  const start = new Vector3(0.3, 3.6 + DEFAULT_CAPSULE.skin, solid.max[2] + 3.0);
  const north = new Vector3(0, 0, -3);

  it("a shut grate stops the player on the hall side", () => {
    const end = walk(world(new Set()), start, north);
    expect(end.z).toBeGreaterThan(solid.max[2]);
  });
  it("an open grate lets the player through to the chamber", () => {
    const end = walk(world(initialOpenDoors(markers)), start, north);
    expect(end.z).toBeLessThan(solid.min[2]);
  });
});

describe("level_4_fort_point: cannon carriages (B3-3)", () => {
  const carriages = markers.nav.solids.filter((s) => /^columbiad_.*_carriage$/.test(s.id));
  const roof = carriages.filter((s) => s.id.startsWith("columbiad_roof_"));
  const bay = carriages.filter((s) => s.id.startsWith("columbiad_bay_"));
  it("has one carriage solid per gun (5 on the roof deck, 1 in the bays)", () => {
    expect(roof.length).toBe(5);
    expect(bay.length).toBe(1);
  });
  it("rejects feet at every gun pivot", () => {
    const w = world(initialOpenDoors(markers));
    for (const c of carriages) {
      const feet = new Vector3((c.min[0] + c.max[0]) / 2, c.min[1] + DEFAULT_CAPSULE.skin, (c.min[2] + c.max[2]) / 2);
      expect(isFeetValid(w, feet), c.id).toBe(false);
    }
  });
  it("still lets the player walk the roof deck beside the guns", () => {
    const w = world(initialOpenDoors(markers));
    const c = roof[0]!;
    const feet = new Vector3(c.max[0] + 1.5, c.min[1] + DEFAULT_CAPSULE.skin, (c.min[2] + c.max[2]) / 2);
    expect(isFeetValid(w, feet)).toBe(true);
  });
});

describe("level_4_fort_point: door reveals (B3-7)", () => {
  // The leaf now stands 0.2 m inside the wall behind a granite surround; the door solid is still the
  // whole doorway, so a shut door blocks it and an open one frees it, whatever the leaf's depth.
  for (const id of ["wtower_t2_4b", "wtower_roof_4c", "etower_roof_4c"]) {
    it(`${id} keeps a doorway-sized solid`, () => {
      const door = markers.doors.find((d) => d.doorId === id);
      expect(door).toBeDefined();
      const solid = markers.nav.solids.find((s) => s.id === door!.solidId);
      expect(solid).toBeDefined();
      expect(solid!.max[1] - solid!.min[1]).toBeGreaterThanOrEqual(2.2);
      const widest = Math.max(solid!.max[0] - solid!.min[0], solid!.max[2] - solid!.min[2]);
      expect(widest).toBeGreaterThanOrEqual(0.9);
    });
  }
});
