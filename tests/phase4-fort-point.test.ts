import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { ZoneId } from "../src/contracts/zones.js";
import { advanceCapsule } from "../src/engine/collision/capsule.js";
import { nearestSafeFeet, walkComponentAt } from "../src/engine/collision/placement.js";
import { DEFAULT_CAPSULE, type CapsuleState, type CollisionWorld } from "../src/engine/collision/types.js";
import { compileCollisionWorld, isFeetValid } from "../src/engine/collision/world.js";
import { visibleChunkIds } from "../src/levels/chunks.js";
import { levelNavigation } from "../src/levels/navigation.js";
import { NIGHT_FLOOR } from "../src/levels/atmospheres/shared.js";
import { LEVELS, LEVEL_ATMOSPHERES, LEVEL_VISIBILITY } from "../src/levels/registry.js";
import { zoneAt } from "../src/levels/space.js";
import type { LevelMarkers } from "../src/levels/types.js";
import { ADOPTED_LEVELS, ZONE_SCENES } from "../src/scenes/index.js";
import { LEGACY_ZONE_SCENES } from "../src/scenes/legacy.js";
import { FORT_ZONE_ORIGINS, WATER_LEVEL_Y, buildGrate, levelToZoneLocal } from "../src/scenes/loc4_fort_point/FortStoryProps.js";
import { canEnterZone, conditionMet, createInitialProgress, setFlags } from "../src/state/progression.js";

/**
 * Phase 4: `level_4_fort_point` hosts the four zone_4* zones as one continuous level. Structure and
 * invariants only (no exact coordinates), so a level rebuild does not break these.
 */

const LEVEL_ID = "level_4_fort_point";
const definition = LEVELS.find((level) => level.levelId === LEVEL_ID)!;
const markers = definition.markers as LevelMarkers<ZoneId>;
const adopted = ADOPTED_LEVELS[LEVEL_ID]!;
const FORT: readonly ZoneId[] = ["zone_4a_fort_courtyard", "zone_4b_powder_magazine", "zone_4c_barbette_roof", "zone_4d_counterscarp_gallery"];

function compile(open: ReadonlySet<string>): CollisionWorld {
  const nav = levelNavigation(markers, markers.zones[0]!.spawn.position, open);
  const compiled = compileCollisionWorld(nav.bounds, nav.geometry);
  if (!compiled.ok) throw new Error(compiled.reason);
  return compiled.value;
}

function standOn(world: CollisionWorld, x: number, y: number, z: number): CapsuleState {
  const placed = nearestSafeFeet(world, new Vector3(x, y + DEFAULT_CAPSULE.skin + DEFAULT_CAPSULE.eyeHeight, z));
  if (!placed.ok) throw new Error(placed.reason);
  return placed.value;
}

function walk(world: CollisionWorld, start: CapsuleState, waypoints: readonly (readonly [number, number])[]): CapsuleState {
  let state = start;
  for (const [x, z] of waypoints) {
    for (let tick = 0; tick < 120 * 20; tick += 1) {
      const dx = x - state.feet.x;
      const dz = z - state.feet.z;
      const distance = Math.hypot(dx, dz);
      if (distance < 0.04) break;
      const speed = Math.min(1.4, distance * 6);
      const next = advanceCapsule(world, state, new Vector3((dx / distance) * speed, 0, (dz / distance) * speed), 1 / 120);
      if (!next.ok) throw new Error(next.reason);
      state = next.value;
    }
  }
  return state;
}

describe("Phase 4 Fort Point: registration and adoption", () => {
  it("hosts exactly the four Fort Point zones", () => {
    expect([...adopted.zoneIds].sort()).toEqual([...FORT].sort());
    for (const zoneId of FORT) expect(ZONE_SCENES[zoneId]?.level?.levelId).toBe(LEVEL_ID);
  });

  it("keeps hotspot and camera-node ID sets, targets and conditions of every Fort Point zone", () => {
    for (const zoneId of FORT) {
      const legacy = LEGACY_ZONE_SCENES[zoneId]!;
      const level = ZONE_SCENES[zoneId]!;
      expect(level.hotspots.map((h) => h.hotspotId).sort()).toEqual(legacy.hotspots.map((h) => h.hotspotId).sort());
      expect(level.cameraNodes.map((n) => n.nodeId).sort()).toEqual(legacy.cameraNodes.map((n) => n.nodeId).sort());
      for (const hotspot of level.hotspots) {
        const source = legacy.hotspots.find((h) => h.hotspotId === hotspot.hotspotId)!;
        expect(JSON.stringify(hotspot.target)).toBe(JSON.stringify(source.target));
        expect(JSON.stringify(hotspot.condition)).toBe(JSON.stringify(source.condition));
      }
    }
  });

  it("drives every in-fort transition by a door; the Presidio link stays a plain transit hotspot outside the gate", () => {
    for (const zoneId of FORT) {
      for (const hotspot of LEGACY_ZONE_SCENES[zoneId]!.hotspots) {
        if (hotspot.target.kind !== "transition") continue;
        const doorId = adopted.doorByHotspot[hotspot.hotspotId];
        if (!FORT.includes(hotspot.target.targetZoneId)) {
          expect(doorId).toBeUndefined();
          continue;
        }
        expect(doorId, hotspot.hotspotId).toBeDefined();
        const door = markers.doors.find((entry) => entry.doorId === doorId)!;
        expect([door.fromZoneId, door.toZoneId].sort()).toEqual([zoneId, hotspot.target.targetZoneId].sort());
      }
    }
    const transit = ZONE_SCENES.zone_4a_fort_courtyard!.hotspots.find((h) => h.hotspotId === "hotspot_4a_transition_to_2a_presidio_trail")!;
    // south of the fort's outer wall, on the approach plaza
    expect(transit.position[2]).toBeGreaterThan(18);
    expect(zoneAt(markers, [transit.position[0], 0, transit.position[2]])).toBe("zone_4a_fort_courtyard");
  });

  it("has exactly one door for each pair of connected zones, all story doors", () => {
    // the magazine grate is a same-zone trap door (B3-2), not a connection between zones
    const pairs = markers.doors.filter((door) => door.fromZoneId !== door.toZoneId).map((door) => [door.fromZoneId, door.toZoneId].sort().join("|")).sort();
    expect(pairs).toEqual([
      "zone_4a_fort_courtyard|zone_4b_powder_magazine",
      "zone_4a_fort_courtyard|zone_4c_barbette_roof",
      "zone_4a_fort_courtyard|zone_4d_counterscarp_gallery",
      "zone_4b_powder_magazine|zone_4c_barbette_roof",
    ]);
    expect(markers.doors.filter((door) => door.fromZoneId === door.toZoneId).map((door) => door.doorId)).toEqual(["magazine_grate_4b"]);
  });

  it("gives every zone Props with a GPU cost; the water origins match the markers", () => {
    for (const zoneId of FORT) {
      expect(LEGACY_ZONE_SCENES[zoneId]!.Props).toBeTypeOf("function");
      expect(LEGACY_ZONE_SCENES[zoneId]!.propsGpu?.mobile.nonInstancedDrawCalls).toBeGreaterThan(0);
      const zone = markers.zones.find((entry) => entry.zoneId === zoneId)!;
      const origin = FORT_ZONE_ORIGINS[zoneId as keyof typeof FORT_ZONE_ORIGINS];
      expect([...origin.position]).toEqual([...zone.origin.position]);
      expect(origin.yawQuarterTurns).toBe(zone.origin.yawQuarterTurns);
      // the plane lands at level y -2.6 whatever the zone
      expect(levelToZoneLocal(zoneId as keyof typeof FORT_ZONE_ORIGINS, [0, WATER_LEVEL_Y, 0])[1] + zone.origin.position[1]).toBeCloseTo(WATER_LEVEL_Y, 6);
    }
    // the munition grate changes with the trap: shut with its drop bar, or swung open
    expect(buildGrate(true).length).toBe(buildGrate(false).length + 1);
  });

  it("looks along the overhead deck from Fort Point, distinct from the Presidio bluff", () => {
    const atmosphere = LEVEL_ATMOSPHERES[LEVEL_ID]!;
    expect(atmosphere.exterior?.backdropPreset).toBe("fortPoint");
    expect(atmosphere.night).toBeDefined();
  });

  it("takes the shared night floor outdoors and keeps the enclosed zones the same by day and night (docs/11 A1)", () => {
    const atmosphere = LEVEL_ATMOSPHERES[LEVEL_ID]!;
    const night = atmosphere.night!;
    expect(night.ambient!.intensity).toBeGreaterThanOrEqual(NIGHT_FLOOR.outdoor.ambient.intensity);
    expect(night.hemisphere!.intensity).toBeGreaterThanOrEqual(NIGHT_FLOOR.outdoor.hemisphere.intensity);
    for (const zone of ["zone_4b_powder_magazine", "zone_4d_counterscarp_gallery"] as const) {
      const look = atmosphere.zones![zone]!;
      expect(look.night, `${zone} has no night override`).toBeUndefined();
      expect(look.lampGlow).toBe(1);
      expect(look.ambient!.intensity).toBeGreaterThanOrEqual(0.5);
    }
  });
});

describe("Phase 4 Fort Point: collision", () => {
  const world = compile(new Set(markers.doors.map((door) => door.doorId)));
  const stairs = new Map<string, { y: number; minXZ: readonly [number, number]; maxXZ: readonly [number, number] }[]>();
  for (const support of markers.nav.supports) {
    const match = /^(.*)_tread_\d+$/.exec(support.id);
    if (match) stairs.set(match[1]!, [...(stairs.get(match[1]!) ?? []), support]);
  }

  it("has every tower flight and the gallery stair, rises <= 0.30 m", () => {
    expect(stairs.size).toBe(12 + 8 + 1);
    for (const treads of stairs.values()) {
      const sorted = [...treads].sort((a, b) => a.y - b.y);
      for (let i = 1; i < sorted.length; i += 1) expect(sorted[i]!.y - sorted[i - 1]!.y).toBeLessThanOrEqual(0.3 + 1e-6);
    }
  });

  it.each([...stairs.keys()])("walks %s up and down with the real capsule stepper", (name) => {
    const treads = [...stairs.get(name)!].sort((a, b) => a.y - b.y);
    const centre = (t: (typeof treads)[number]) => [(t.minXZ[0] + t.maxXZ[0]) / 2, (t.minXZ[1] + t.maxXZ[1]) / 2] as const;
    const first = centre(treads[0]!);
    const second = centre(treads[1]!);
    const last = centre(treads[treads.length - 1]!);
    const len = Math.hypot(second[0] - first[0], second[1] - first[1]);
    const d = [(second[0] - first[0]) / len, (second[1] - first[1]) / len] as const;
    const rise = treads[1]!.y - treads[0]!.y;
    const below: [number, number] = [first[0] - d[0] * 0.6, first[1] - d[1] * 0.6];
    const start = standOn(world, below[0], treads[0]!.y - rise, below[1]);
    const top = walk(world, start, [[first[0], first[1]], [last[0], last[1]]]);
    expect(top.feet.y, `${name} top`).toBeGreaterThanOrEqual(treads[treads.length - 1]!.y - 1e-3);
    const back = walk(world, top, [[first[0], first[1]], below]);
    expect(back.feet.y, `${name} bottom`).toBeCloseTo(start.feet.y, 3);
  });

  it("every zone spawn is a valid pose inside its own zone, all on one walk component", () => {
    const home = walkComponentAt(world, standOn(world, ...markers.zones[0]!.spawn.position).feet);
    for (const zone of markers.zones) {
      const placed = standOn(world, zone.spawn.position[0], zone.spawn.position[1], zone.spawn.position[2]);
      expect(isFeetValid(world, placed.feet)).toBe(true);
      expect(zoneAt(markers, [placed.feet.x, placed.feet.y, placed.feet.z])).toBe(zone.zoneId);
      expect(walkComponentAt(world, placed.feet)).toBe(home);
    }
  });

  it("with the doors shut, the courtyard cannot reach the magazine, the roof or the gallery", () => {
    const shut = compile(new Set());
    const courtyard = walkComponentAt(shut, standOn(shut, ...markers.zones.find((z) => z.zoneId === "zone_4a_fort_courtyard")!.spawn.position).feet);
    for (const zoneId of ["zone_4b_powder_magazine", "zone_4c_barbette_roof", "zone_4d_counterscarp_gallery"] as const) {
      const spawn = markers.zones.find((z) => z.zoneId === zoneId)!.spawn.position;
      expect(walkComponentAt(shut, standOn(shut, ...spawn).feet), zoneId).not.toBe(courtyard);
    }
  });
});

describe("Phase 4 Fort Point: visibility", () => {
  const config = LEVEL_VISIBILITY[LEVEL_ID] ?? {};

  it("draws the fort shell (its seaward and vestibule walls) from the gallery, and the gallery only from 4D", () => {
    const gallery = visibleChunkIds(markers, "zone_4d_counterscarp_gallery", "mobile", -0.8, config);
    expect(gallery.has("fort") && gallery.has("gallery") && gallery.has("vestibule")).toBe(true);
    expect(visibleChunkIds(markers, "zone_4a_fort_courtyard", "mobile", 1.62, config).has("gallery")).toBe(false);
    expect(visibleChunkIds(markers, "zone_4b_powder_magazine", "mobile", 5.2, config).has("hall")).toBe(true);
  });
});

describe("Phase 4 Fort Point: doors against the story", () => {
  const sideHotspot = (doorId: string, zoneId: ZoneId) =>
    Object.entries(adopted.doorByHotspot).find(([hotspotId, id]) => id === doorId && adopted.hotspotZone[hotspotId] === zoneId)![0];
  const verdict = (progress: ReturnType<typeof createInitialProgress>, doorId: string, side: ZoneId) => {
    const door = markers.doors.find((entry) => entry.doorId === doorId)!;
    const target = door.fromZoneId === side ? door.toZoneId : door.fromZoneId;
    const hotspot = ZONE_SCENES[side]!.hotspots.find((h) => h.hotspotId === sideHotspot(doorId, side))!;
    return canEnterZone(progress, target).ok && conditionMet(progress, hotspot.condition);
  };

  it("keeps the counterscarp ashlar shut until the passage is revealed; the tower doors are free", () => {
    const fresh = { ...createInitialProgress("amateur"), zoneId: "zone_4a_fort_courtyard" as ZoneId };
    expect(verdict(fresh, "counterscarp_ashlar_4d", "zone_4a_fort_courtyard")).toBe(false);
    expect(verdict(fresh, "wtower_t2_4b", "zone_4a_fort_courtyard")).toBe(true);
    expect(verdict(fresh, "wtower_roof_4c", "zone_4a_fort_courtyard")).toBe(true);
    const revealed = setFlags(fresh, ["passage_4d_fort_counterscarp_open" as never]).progress;
    expect(verdict(revealed, "counterscarp_ashlar_4d", "zone_4a_fort_courtyard")).toBe(true);
  });
});
