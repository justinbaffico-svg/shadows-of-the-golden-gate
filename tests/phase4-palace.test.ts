import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { ZoneId } from "../src/contracts/zones.js";
import { advanceCapsule } from "../src/engine/collision/capsule.js";
import { nearestSafeFeet, walkComponentAt } from "../src/engine/collision/placement.js";
import { DEFAULT_CAPSULE, type CapsuleState, type CollisionWorld } from "../src/engine/collision/types.js";
import { compileCollisionWorld, isFeetValid } from "../src/engine/collision/world.js";
import { loadZoneGraphicsBudgets } from "../src/engine/graphics/index.js";
import { resolveAtmosphere } from "../src/levels/atmosphere.js";
import { visibleChunkIds } from "../src/levels/chunks.js";
import { levelNavigation } from "../src/levels/navigation.js";
import { LEVELS, LEVEL_ATMOSPHERES, LEVEL_VISIBILITY } from "../src/levels/registry.js";
import { zoneAt } from "../src/levels/space.js";
import type { LevelMarkers } from "../src/levels/types.js";
import { ADOPTED_LEVELS, ZONE_SCENES } from "../src/scenes/index.js";
import { LEGACY_ZONE_SCENES } from "../src/scenes/legacy.js";
import { canEnterZone, conditionMet, createInitialProgress, setFlags } from "../src/state/progression.js";

/**
 * Phase 4: `level_6_palace` hosts the three zone_6* zones (Palace of Fine Arts) as one continuous
 * level: lagoon promenade and keynote, rotunda precinct, and the chamber under the rotunda floor.
 * Structure and invariants only (no exact coordinates), so a rebuild of the level does not break these.
 */

const LEVEL_ID = "level_6_palace";
const definition = LEVELS.find((level) => level.levelId === LEVEL_ID)!;
const markers = definition.markers as LevelMarkers<ZoneId>;
const adopted = ADOPTED_LEVELS[LEVEL_ID]!;
const PALACE: readonly ZoneId[] = ["zone_6a_lagoon_pavilion", "zone_6b_whispering_rotunda", "zone_6c_sub_plinth_chamber"];

function compile(open: ReadonlySet<string>): CollisionWorld {
  const nav = levelNavigation(markers, markers.zones[0]!.spawn.position, open);
  const compiled = compileCollisionWorld(nav.bounds, nav.geometry);
  if (!compiled.ok) throw new Error(compiled.reason);
  return compiled.value;
}

function walk(world: CollisionWorld, start: CapsuleState, waypoints: readonly (readonly [number, number])[]): CapsuleState {
  let state = start;
  for (const [x, z] of waypoints) {
    for (let tick = 0; tick < 120 * 30; tick += 1) {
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

function standOn(world: CollisionWorld, x: number, y: number, z: number): CapsuleState {
  const placed = nearestSafeFeet(world, new Vector3(x, y + DEFAULT_CAPSULE.skin + DEFAULT_CAPSULE.eyeHeight, z));
  if (!placed.ok) throw new Error(placed.reason);
  return placed.value;
}

function sideHotspot(doorId: string, zoneId: ZoneId): string {
  return Object.entries(adopted.doorByHotspot).find(([hotspotId, id]) => id === doorId && adopted.hotspotZone[hotspotId] === zoneId)![0];
}

describe("Phase 4 palace: registration and adoption", () => {
  it("hosts exactly the three palace zones", () => {
    expect([...adopted.zoneIds].sort()).toEqual([...PALACE].sort());
    for (const zoneId of PALACE) expect(ZONE_SCENES[zoneId]?.level?.levelId).toBe(LEVEL_ID);
  });

  it("keeps hotspot and camera-node ID sets, targets and conditions of every palace zone", () => {
    for (const zoneId of PALACE) {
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

  it("drives every same-level transition by a door; transit links to other landmarks stay plain hotspots", () => {
    for (const zoneId of PALACE) {
      for (const hotspot of LEGACY_ZONE_SCENES[zoneId]!.hotspots) {
        if (hotspot.target.kind !== "transition") continue;
        const doorId = adopted.doorByHotspot[hotspot.hotspotId];
        if (!PALACE.includes(hotspot.target.targetZoneId)) {
          expect(doorId, hotspot.hotspotId).toBeUndefined();
          continue;
        }
        expect(doorId, hotspot.hotspotId).toBeDefined();
        const door = markers.doors.find((entry) => entry.doorId === doorId)!;
        expect([door.fromZoneId, door.toZoneId].sort()).toEqual([zoneId, hotspot.target.targetZoneId].sort());
      }
    }
  });

  it("gives every palace zone its story props with a GPU cost, the urn keeping its cinematic name", () => {
    for (const zoneId of PALACE) {
      expect(LEGACY_ZONE_SCENES[zoneId]!.Props).toBeTypeOf("function");
      expect(LEGACY_ZONE_SCENES[zoneId]!.propsGpu?.mobile.nonInstancedDrawCalls).toBeGreaterThan(0);
    }
    expect(String(LEGACY_ZONE_SCENES.zone_6b_whispering_rotunda!.Props)).toContain("prop-travertine_urn_pedestal");
  });

  it("supplies the sky, the Marina panorama and the lagoon through the level atmosphere", () => {
    const exterior = LEVEL_ATMOSPHERES[LEVEL_ID]!.exterior!;
    expect(exterior.backdropPreset).toBe("marinaPalace");
    expect(exterior.water?.y).toBeLessThan(0);
    expect(exterior.chunkIds.every((id) => markers.chunks.some((chunk) => chunk.chunkId === id))).toBe(true);
  });

  it("keeps the lagoon water plane out of the chamber and the hatch stair", () => {
    const water = LEVEL_ATMOSPHERES[LEVEL_ID]!.exterior!.water!;
    const [cx, cz] = water.center!;
    const [sx, sz] = water.size!;
    const chamber = markers.zones.find((zone) => zone.zoneId === "zone_6c_sub_plinth_chamber")!;
    for (const box of chamber.volumes) {
      const overlapsPlan = box.max[0] > cx - sx / 2 && box.min[0] < cx + sx / 2 && box.max[2] > cz - sz / 2 && box.min[2] < cz + sz / 2;
      const crossesWater = box.min[1] < water.y && box.max[1] > water.y;
      expect(overlapsPlan && crossesWater).toBe(false);
    }
  });
});

describe("Phase 4 palace: collision", () => {
  const world = compile(new Set(markers.doors.map((door) => door.doorId)));
  const stairs = new Map<string, { id: string; y: number; minXZ: readonly [number, number]; maxXZ: readonly [number, number] }[]>();
  for (const support of markers.nav.supports) {
    const match = /^(.*)_tread_\d+$/.exec(support.id);
    if (match) stairs.set(match[1]!, [...(stairs.get(match[1]!) ?? []), support]);
  }

  it("has the real hatch stair (15 treads, rise <= 0.30) and the stage steps", () => {
    expect([...stairs.keys()].sort()).toEqual(["hatch_stair", "stage_steps"]);
    expect(stairs.get("hatch_stair")!.length).toBe(15);
    for (const treads of stairs.values()) {
      const ys = treads.map((t) => t.y).sort((a, b) => a - b);
      for (let i = 1; i < ys.length; i += 1) expect(ys[i]! - ys[i - 1]!).toBeLessThanOrEqual(0.3 + 1e-6);
    }
  });

  it.each(["hatch_stair", "stage_steps"])("walks the %s up and down with the real capsule stepper", (name) => {
    const treads = [...stairs.get(name)!].sort((a, b) => a.y - b.y);
    const centre = (t: (typeof treads)[number]) => [(t.minXZ[0] + t.maxXZ[0]) / 2, (t.minXZ[1] + t.maxXZ[1]) / 2] as const;
    const first = centre(treads[0]!);
    const second = centre(treads[1]!);
    const last = centre(treads[treads.length - 1]!);
    const len = Math.hypot(second[0] - first[0], second[1] - first[1]);
    const d = [(second[0] - first[0]) / len, (second[1] - first[1]) / len] as const;
    const below: [number, number] = [first[0] - d[0] * 0.7, first[1] - d[1] * 0.7];
    const above: [number, number] = [last[0] + d[0] * 0.7, last[1] + d[1] * 0.7];
    const start = standOn(world, below[0], treads[0]!.y - 0.25, below[1]);
    const top = walk(world, start, [[first[0], first[1]], [last[0], last[1]], above]);
    expect(top.feet.y, `${name} top`).toBeGreaterThanOrEqual(treads[treads.length - 1]!.y);
    const back = walk(world, top, [[last[0], last[1]], [first[0], first[1]], below]);
    expect(back.feet.y, `${name} bottom`).toBeCloseTo(start.feet.y, 3);
  });

  it("every zone spawn is a valid pose inside its own zone", () => {
    for (const zone of markers.zones) {
      const placed = standOn(world, zone.spawn.position[0], zone.spawn.position[1], zone.spawn.position[2]);
      expect(isFeetValid(world, placed.feet)).toBe(true);
      expect(zoneAt(markers, [placed.feet.x, placed.feet.y, placed.feet.z])).toBe(zone.zoneId);
    }
  });

  it("is about 3,500 m2 of walkable floor", () => {
    const area = markers.nav.supports.reduce((sum, s) => sum + (s.maxXZ[0] - s.minXZ[0]) * (s.maxXZ[1] - s.minXZ[1]), 0);
    expect(area).toBeGreaterThan(3000);
  });
});

describe("Phase 4 palace: doors against the story", () => {
  const verdict = (progress: ReturnType<typeof createInitialProgress>, doorId: string, side: ZoneId) => {
    const door = markers.doors.find((entry) => entry.doorId === doorId)!;
    const target = door.fromZoneId === side ? door.toZoneId : door.fromZoneId;
    const hotspot = ZONE_SCENES[side]!.hotspots.find((h) => h.hotspotId === sideHotspot(doorId, side))!;
    return canEnterZone(progress, target).ok && conditionMet(progress, hotspot.condition);
  };

  it("the precinct gate stands open between the lagoon and the rotunda", () => {
    expect(markers.doors.find((door) => door.doorId === "palace_gate_6a_6b")?.startsOpen).toBe(true);
  });

  it("the hatch stays shut from the rotunda until the sub-plinth passage flag is set (and always opens from below)", () => {
    const fresh = createInitialProgress("amateur");
    expect(verdict(fresh, "sub_plinth_hatch_6c", "zone_6b_whispering_rotunda")).toBe(false);
    expect(verdict(fresh, "sub_plinth_hatch_6c", "zone_6c_sub_plinth_chamber")).toBe(true);
    const open = setFlags(fresh, ["passage_6c_palace_sub_plinth_open" as never]).progress;
    expect(verdict(open, "sub_plinth_hatch_6c", "zone_6b_whispering_rotunda")).toBe(true);
  });

  it("with the hatch shut the rotunda cannot reach the chamber; with it open it can", () => {
    const gate = ["palace_gate_6a_6b"];
    const chamber = markers.zones.find((zone) => zone.zoneId === "zone_6c_sub_plinth_chamber")!.spawn.position;
    const rotunda = markers.zones.find((zone) => zone.zoneId === "zone_6b_whispering_rotunda")!.spawn.position;
    const connected = (w: CollisionWorld) => {
      const a = standOn(w, rotunda[0], rotunda[1], rotunda[2]);
      const b = standOn(w, chamber[0], chamber[1], chamber[2]);
      return walkComponentAt(w, a.feet) === walkComponentAt(w, b.feet);
    };
    expect(connected(compile(new Set(gate)))).toBe(false);
    expect(connected(compile(new Set([...gate, "sub_plinth_hatch_6c"])))).toBe(true);
  });
});

describe("Phase 4 palace: chunk visibility and budgets", () => {
  const config = LEVEL_VISIBILITY[LEVEL_ID]!;

  it("draws the grounds outdoors, the rotunda from every zone and the chamber only from 6c", () => {
    for (const zoneId of PALACE) expect(visibleChunkIds(markers, zoneId, "mobile", undefined, config).has("rotunda"), zoneId).toBe(true);
    expect(visibleChunkIds(markers, "zone_6a_lagoon_pavilion", "mobile", undefined, config).has("grounds")).toBe(true);
    expect(visibleChunkIds(markers, "zone_6a_lagoon_pavilion", "mobile", undefined, config).has("chamber")).toBe(false);
    expect(visibleChunkIds(markers, "zone_6c_sub_plinth_chamber", "mobile", undefined, config).has("chamber")).toBe(true);
    expect(visibleChunkIds(markers, "zone_6c_sub_plinth_chamber", "mobile", undefined, config).has("grounds")).toBe(false);
  });

  it("stays within each zone's tier budget (level geometry plus props)", () => {
    const budgets = loadZoneGraphicsBudgets().zones;
    for (const zoneId of PALACE) {
      const gpu = ZONE_SCENES[zoneId]!.gpu;
      const limit = budgets.find((b) => b.zoneId === zoneId)!.tiers;
      for (const tier of ["mobile", "laptop", "ultra"] as const) {
        expect(gpu[tier].nonInstancedTriangles, `${zoneId} ${tier}`).toBeLessThanOrEqual(limit[tier].maxVisibleTriangles);
        expect(gpu[tier].nonInstancedDrawCalls, `${zoneId} ${tier}`).toBeLessThanOrEqual(limit[tier].maxDrawCalls);
        expect(gpu[tier].pointLights.length).toBeLessThanOrEqual(limit[tier].maxActivePointLights);
        expect(gpu[tier].shadowPassTrianglesPerLight).toBeLessThanOrEqual(limit[tier].maxShadowPassTrianglesPerLight);
      }
    }
  });

  it("never lets a point light cast shadows", () => {
    for (const light of markers.lights) if (light.kind === "point") expect(light.castShadow, light.id).toBe(false);
  });
});

describe("Phase 4 palace: look slice (docs/11 B5)", () => {
  const atmosphere = LEVEL_ATMOSPHERES[LEVEL_ID]!;
  const nodeNames = definition.markers.chunks.flatMap((chunk) => chunk.nodes);

  it("lights the underground chamber the same by day and by night", () => {
    const day = resolveAtmosphere(atmosphere, "zone_6c_sub_plinth_chamber", false);
    const night = resolveAtmosphere(atmosphere, "zone_6c_sub_plinth_chamber", true);
    expect({ ...night, key: night.key.intensity }).toEqual({ ...day, key: day.key.intensity });
    expect(day.ambient.intensity).toBeGreaterThanOrEqual(0.55);
    expect(day.key.intensity).toBe(0);
    expect(day.environmentIntensity).toBe(0);
  });

  it("keeps the outdoor night above the shared night floor", () => {
    const night = resolveAtmosphere(atmosphere, "zone_6a_lagoon_pavilion", true);
    expect(night.ambient.intensity).toBeGreaterThanOrEqual(1.25);
    expect(night.hemisphere.intensity).toBeGreaterThanOrEqual(1.2);
  });

  it("builds the kit pieces the look slice asks for", () => {
    // glb nodes are merged per chunk, tier and material: radial paving, fine lawn, leaf cards, the keynote slide
    for (const part of ["STATIC_rotunda_laptop_pbr_paving", "STATIC_grounds_laptop_pbr_grass", "STATIC_grounds_laptop_pbr_foliageCard", "STATIC_grounds_mobile_pbr_paintingSeascape", "STATIC_grounds_mobile_pbr_redBrick"]) {
      expect(nodeNames.some((node) => node.startsWith(part)), part).toBe(true);
    }
  });
});
