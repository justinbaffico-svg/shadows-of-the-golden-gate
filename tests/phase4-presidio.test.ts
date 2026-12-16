import { readFileSync } from "node:fs";
import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { ZoneId } from "../src/contracts/zones.js";
import { advanceCapsule } from "../src/engine/collision/capsule.js";
import { nearestSafeFeet } from "../src/engine/collision/placement.js";
import { DEFAULT_CAPSULE, type CapsuleState, type CollisionWorld } from "../src/engine/collision/types.js";
import { compileCollisionWorld, isFeetValid } from "../src/engine/collision/world.js";
import { loadZoneGraphicsBudgets } from "../src/engine/graphics/index.js";
import { InputManager } from "../src/engine/input/index.js";
import { EngineRuntime } from "../src/engine/runtime/EngineRuntime.js";
import { NIGHT_FLOOR, ENCLOSED_MIN_FILL } from "../src/levels/atmospheres/shared.js";
import { computeLevelVisibility, visibleChunkIds } from "../src/levels/chunks.js";
import { levelNavigation } from "../src/levels/navigation.js";
import { LEVELS, LEVEL_ATMOSPHERES, LEVEL_VISIBILITY } from "../src/levels/registry.js";
import { zoneAt, localToLevel } from "../src/levels/space.js";
import type { LevelMarkers, Vec3 } from "../src/levels/types.js";
import { ADOPTED_LEVELS, ZONE_SCENES } from "../src/scenes/index.js";
import { LEGACY_ZONE_SCENES } from "../src/scenes/legacy.js";
import { stageCharacters } from "../src/scenes/CharacterStandees.js";
import { createGameStore } from "../src/state/game-store.js";
import { canEnterZone, conditionMet, createInitialProgress, setFlags } from "../src/state/progression.js";
import { createMemorySaveStorage, writeSave } from "../src/state/save.js";

/**
 * Phase 4: `level_2_presidio` hosts the archive (2a), the battery overlook with the woodland trail
 * (2b) and the plotting bunker (2c) as one continuous level. Structure and invariants only, so a
 * rebuild that moves furniture does not break these.
 */

const LEVEL_ID = "level_2_presidio";
const definition = LEVELS.find((level) => level.levelId === LEVEL_ID)!;
const markers = definition.markers as LevelMarkers<ZoneId>;
const adopted = ADOPTED_LEVELS[LEVEL_ID]!;
const PRESIDIO: readonly ZoneId[] = ["zone_2a_military_archive", "zone_2b_battery_overlook", "zone_2c_plotting_bunker"];
const NOOP_HUD = { moveFocus: () => false, activate: () => false, clickAction: () => false, cursorTargets: () => [] };

function compile(open: ReadonlySet<string>, omit?: readonly string[]): CollisionWorld {
  const nav = levelNavigation(markers, markers.zones[0]!.spawn.position, open, omit);
  const compiled = compileCollisionWorld(nav.bounds, nav.geometry);
  if (!compiled.ok) throw new Error(compiled.reason);
  return compiled.value;
}
const allOpen = () => compile(new Set(markers.doors.map((door) => door.doorId)));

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

const spawnOf = (zoneId: ZoneId) => markers.zones.find((zone) => zone.zoneId === zoneId)!.spawn.position;

describe("Phase 4 Presidio: registration and adoption", () => {
  it("hosts exactly the three Presidio zones, with an atmosphere that brings the strait backdrop", () => {
    expect([...adopted.zoneIds].sort()).toEqual([...PRESIDIO].sort());
    for (const zoneId of PRESIDIO) expect(ZONE_SCENES[zoneId]?.level?.levelId).toBe(LEVEL_ID);
    const atmosphere = LEVEL_ATMOSPHERES[LEVEL_ID]!;
    expect(atmosphere.exterior?.backdropPreset).toBe("goldenGateStrait");
    expect(atmosphere.night).toBeDefined();
    for (const chunkId of atmosphere.exterior!.chunkIds) expect(markers.chunks.some((chunk) => chunk.chunkId === chunkId), chunkId).toBe(true);
  });

  it("keeps hotspot and camera-node ID sets, targets and conditions of every Presidio zone", () => {
    for (const zoneId of PRESIDIO) {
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

  it("drives the archive -> battery and battery -> bunker transitions by doors; transit links stay plain hotspots", () => {
    for (const zoneId of PRESIDIO) {
      for (const hotspot of LEGACY_ZONE_SCENES[zoneId]!.hotspots) {
        if (hotspot.target.kind !== "transition") continue;
        const doorId = adopted.doorByHotspot[hotspot.hotspotId];
        if (!PRESIDIO.includes(hotspot.target.targetZoneId)) {
          expect(doorId, hotspot.hotspotId).toBeUndefined();
          continue;
        }
        expect(doorId, hotspot.hotspotId).toBeDefined();
        const door = markers.doors.find((entry) => entry.doorId === doorId)!;
        expect([door.fromZoneId, door.toZoneId].sort()).toEqual([zoneId, hotspot.target.targetZoneId].sort());
      }
    }
    expect(markers.doors.map((door) => door.doorId).sort()).toEqual(["archive_front_door", "archive_rear_door", "bunker_map_rack"]);
    const rack = markers.doors.find((door) => door.doorId === "bunker_map_rack")!;
    expect(rack.motion.kind).toBe("slide");
    expect([rack.fromZoneId, rack.toZoneId]).toEqual(["zone_2b_battery_overlook", "zone_2c_plotting_bunker"]);
  });

  it("puts the archive's transit links at the post shuttle stop and the Fort Point link at the trailhead gate", () => {
    const transit = ZONE_SCENES.zone_2a_military_archive!.hotspots.filter((h) => h.hotspotId.startsWith("hotspot_2a_transit_"));
    expect(transit).toHaveLength(3);
    const shuttle = markers.nav.solids.find((solid) => solid.id === "shuttle_stop")!;
    for (const hotspot of transit) {
      // Outside the building, on the road side (three.js +Z is south, the post road).
      expect(hotspot.position[2]).toBeGreaterThan(65);
      expect(Math.hypot(hotspot.position[0] - (shuttle.min[0] + shuttle.max[0]) / 2, hotspot.position[2] - (shuttle.min[2] + shuttle.max[2]) / 2))
        .toBeLessThan(1.0);
    }
    const fort = ZONE_SCENES.zone_2b_battery_overlook!.hotspots.find((h) => h.hotspotId === "hotspot_2b_transition_fort_courtyard")!;
    const gate = markers.nav.solids.find((solid) => solid.id === "trailhead_gate")!;
    expect(Math.abs(fort.position[0] - gate.max[0])).toBeLessThan(1.0);
    expect(fort.position[2]).toBeGreaterThan(gate.min[2] - 0.3);
    expect(fort.position[2]).toBeLessThan(gate.max[2] + 0.3);
  });

  it("reserves props for each room on every tier, including the battery water", () => {
    for (const zone of PRESIDIO) {
      expect(LEGACY_ZONE_SCENES[zone]!.Props).toBeTypeOf("function");
      expect(LEGACY_ZONE_SCENES[zone]!.propsGpu!.mobile.nonInstancedDrawCalls).toBeGreaterThan(1);
    }
  });

  it("makes the level several times the old footprint and keeps the old rooms' floors inside it", () => {
    const area = markers.nav.supports.filter((s) => !/_tread_|_door_/.test(s.id))
      .reduce((sum, s) => sum + (s.maxXZ[0] - s.minXZ[0]) * (s.maxXZ[1] - s.minXZ[1]), 0);
    expect(area).toBeGreaterThan(1200);
    for (const zoneId of PRESIDIO) {
      const legacy = LEGACY_ZONE_SCENES[zoneId]!;
      const origin = markers.zones.find((zone) => zone.zoneId === zoneId)!.origin;
      for (const floor of legacy.walkBounds.floors) {
        // the legacy floor's centre lands on a support of the new level
        const centre = localToLevel(origin, [(floor.min[0] + floor.max[0]) / 2, 0, (floor.min[2] + floor.max[2]) / 2]);
        expect(zoneAt(markers, [centre[0], centre[1] + 0.01, centre[2]]), zoneId).toBe(zoneId);
      }
    }
  });
});

describe("Phase 4 Presidio: collision and walking", () => {
  const world = allOpen();
  const stairs = new Map<string, { id: string; y: number; minXZ: readonly [number, number]; maxXZ: readonly [number, number] }[]>();
  for (const support of markers.nav.supports) {
    const match = /^(.*)_tread_\d+$/.exec(support.id);
    if (match) stairs.set(match[1]!, [...(stairs.get(match[1]!) ?? []), support]);
  }

  it("has the battery stair (15 risers) and the bunker stair (20 risers), every riser <= 0.30 m", () => {
    expect(stairs.get("battery_stair")).toHaveLength(15);
    expect(stairs.get("bunker_stair")).toHaveLength(20);
    for (const treads of stairs.values()) {
      const ys = treads.map((t) => t.y).sort((a, b) => a - b);
      for (let i = 1; i < ys.length; i += 1) expect(ys[i]! - ys[i - 1]!).toBeLessThanOrEqual(0.3);
    }
  });

  it.each([...stairs.keys()])("walks the %s up and down with the real capsule stepper", (name) => {
    const treads = [...stairs.get(name)!].sort((a, b) => a.y - b.y);
    const centre = (t: (typeof treads)[number]) => [(t.minXZ[0] + t.maxXZ[0]) / 2, (t.minXZ[1] + t.maxXZ[1]) / 2] as const;
    const first = centre(treads[0]!);
    const second = centre(treads[1]!);
    const last = centre(treads[treads.length - 1]!);
    const len = Math.hypot(second[0] - first[0], second[1] - first[1]);
    const d = [(second[0] - first[0]) / len, (second[1] - first[1]) / len] as const;
    const below: [number, number] = [first[0] - d[0] * 0.7, first[1] - d[1] * 0.7];
    const above: [number, number] = [last[0] + d[0] * 0.7, last[1] + d[1] * 0.7];
    const footY = treads[0]!.y - 0.18;
    const start = standOn(world, below[0], footY, below[1]);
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

  it("walks on foot from the reading room, out of the rear door, along the trail, up to the deck and down into the bunker", () => {
    const [sx, sy, sz] = spawnOf("zone_2a_military_archive");
    let body = standOn(world, sx, sy, sz);
    const legs: { readonly to: readonly (readonly [number, number])[]; readonly zone: ZoneId }[] = [
      { to: [[1.2, 51.5], [3.35, 46.0], [3.35, 45.3], [3.35, 44.3]], zone: "zone_2b_battery_overlook" },
      { to: [[3.35, 42.2], [2.4, 39.5], [-1.6, 35.6], [-5.8, 31.0], [-6.1, 26.0], [-3.0, 21.0], [0.0, 17.4], [0.0, 13.4]],
        zone: "zone_2b_battery_overlook" },
      { to: [[0.0, 8.0], [0.0, 6.0], [3.0, 2.0], [4.2, -1.2]], zone: "zone_2b_battery_overlook" },
      { to: [[5.6, -1.2], [6.6, -1.2], [12.1, -1.2], [13.4, -1.2], [15.2, -1.2]], zone: "zone_2c_plotting_bunker" },
    ];
    for (const leg of legs) {
      body = walk(world, body, leg.to);
      const [x, z] = leg.to[leg.to.length - 1]!;
      expect(Math.hypot(body.feet.x - x, body.feet.z - z), `stuck before (${x}, ${z})`).toBeLessThan(0.15);
      expect(zoneAt(markers, [body.feet.x, body.feet.y - DEFAULT_CAPSULE.skin + 0.01, body.feet.z])).toBe(leg.zone);
    }
    // the bunker floor lies below grade, under the east emplacement
    expect(body.feet.y).toBeLessThan(spawnOf("zone_2b_battery_overlook")[1] - 3);
  });

  it("closes the archive from the trail and the battery from the bunker when their doors are shut", () => {
    const shut = compile(new Set());
    const [ax, ay, az] = spawnOf("zone_2a_military_archive");
    const inside = walk(shut, standOn(shut, ax, ay, az), [[1.2, 51.5], [3.35, 46.0], [3.35, 44.3]]);
    expect(zoneAt(markers, [inside.feet.x, inside.feet.y, inside.feet.z])).toBe("zone_2a_military_archive");
    const [bx, by, bz] = spawnOf("zone_2b_battery_overlook");
    const deck = walk(shut, standOn(shut, bx, by, bz), [[3.0, 2.0], [4.2, -1.2], [6.0, -1.2]]);
    expect(zoneAt(markers, [deck.feet.x, deck.feet.y, deck.feet.z])).toBe("zone_2b_battery_overlook");
    expect(deck.feet.x).toBeLessThan(4.9);
  });

  it("drops the solids of Laptop-only decor on Mobile only", () => {
    const omit = LEVEL_VISIBILITY[LEVEL_ID]!.mobileOmitSolids!;
    for (const id of omit) expect(markers.nav.solids.some((solid) => solid.id === id), id).toBe(true);
    const full = levelNavigation(markers, markers.zones[0]!.spawn.position);
    const mobile = levelNavigation(markers, markers.zones[0]!.spawn.position, undefined, omit);
    expect(full.bounds.obstacles.length - mobile.bounds.obstacles.length).toBe(omit.length);
  });

  it("keeps point lights shadowless and every zone lit by at least two Mobile-tier lights", () => {
    for (const light of markers.lights) if (light.kind === "point") expect(light.castShadow, light.id).toBe(false);
    for (const zoneId of PRESIDIO) {
      const mobile = markers.lights.filter((light) => light.kind === "point" && light.minTier === "mobile" && light.zoneIds.includes(zoneId));
      expect(mobile.length, zoneId).toBeGreaterThanOrEqual(2);
    }
  });
});

describe("Phase 4 Presidio: chunk visibility and budgets", () => {
  const config = LEVEL_VISIBILITY[LEVEL_ID]!;

  it("draws the archive, trail and trail flora from both 2a and 2b, the front only from 2a, the bunker only from 2c", () => {
    const a = visibleChunkIds(markers, "zone_2a_military_archive", "mobile", undefined, config);
    const b = visibleChunkIds(markers, "zone_2b_battery_overlook", "mobile", undefined, config);
    const c = visibleChunkIds(markers, "zone_2c_plotting_bunker", "mobile", undefined, config);
    expect([...a].sort()).toEqual(["front", "post"]);
    expect([...b].sort()).toEqual(["battery", "front", "post"]);
    expect([...c].sort()).toEqual(["battery", "bunker"]);
  });

  it("peeks into the bunker through the open map rack from the deck (Laptop), within the tier budget", () => {
    const door = markers.doors.find((entry) => entry.doorId === "bunker_map_rack")!;
    const solid = markers.nav.solids.find((entry) => entry.id === door.solidId)!;
    const eye: Vec3 = [solid.min[0] - 1.5, solid.min[1] + 1.62, (solid.min[2] + solid.max[2]) / 2];
    const shut = computeLevelVisibility({ markers, config, zoneId: "zone_2b_battery_overlook", tier: "laptop", eye, doorOpen: {} });
    expect(shut.chunks.has("bunker")).toBe(false);
    const budget = loadZoneGraphicsBudgets().zones.find((zone) => zone.zoneId === "zone_2b_battery_overlook")!;
    const open = computeLevelVisibility({
      markers, config, zoneId: "zone_2b_battery_overlook", tier: "laptop", eye, doorOpen: { [door.doorId]: 1 },
      budget: budget.tiers.laptop,
      propsGpuFor: (zoneId) => LEGACY_ZONE_SCENES[zoneId]?.propsGpu,
    });
    expect(open.chunks.has("bunker")).toBe(true);
  });

  it("stays inside every hosted zone's tier budget (level geometry plus props)", () => {
    const budgets = loadZoneGraphicsBudgets().zones;
    for (const zoneId of PRESIDIO) {
      const gpu = ZONE_SCENES[zoneId]!.gpu;
      const limit = budgets.find((zone) => zone.zoneId === zoneId)!.tiers;
      for (const tier of ["mobile", "laptop", "ultra"] as const) {
        expect(gpu[tier].nonInstancedTriangles, `${zoneId} ${tier} triangles`).toBeLessThanOrEqual(limit[tier].maxVisibleTriangles);
        expect(gpu[tier].nonInstancedDrawCalls, `${zoneId} ${tier} draws`).toBeLessThanOrEqual(limit[tier].maxDrawCalls);
        expect(gpu[tier].pointLights.length, `${zoneId} ${tier} lights`).toBeLessThanOrEqual(limit[tier].maxActivePointLights);
      }
    }
  });
});

// ---------------------------------------------------------------------------------------

function makeRuntime(storage = createMemorySaveStorage()) {
  const store = createGameStore({ services: { storage, playtestStorage: createMemorySaveStorage() } });
  const input = new InputManager({ getGamepads: () => [] });
  const runtime = new EngineRuntime({ store, input, hud: NOOP_HUD, onFootstep: () => undefined, initialTier: "laptop" });
  const camera = new PerspectiveCamera(62, 16 / 9, 0.08, 260);
  const rect = { left: 0, top: 0, width: 1280, height: 720 };
  let now = 0;
  const frame = (count = 1) => {
    for (let i = 0; i < count; i += 1) {
      now += 1000 / 60;
      runtime.frame(1 / 60, now, { camera, rect });
      camera.position.copy(runtime.controller.pose.eye);
      camera.quaternion.copy(runtime.controller.pose.quaternion);
      camera.updateMatrixWorld();
    }
  };
  return { store, runtime, frame };
}

function sideHotspot(doorId: string, zoneId: ZoneId): string {
  return Object.entries(adopted.doorByHotspot).find(([hotspotId, id]) => id === doorId && adopted.hotspotZone[hotspotId] === zoneId)![0];
}

describe("Phase 4 Presidio: doors against the story", () => {
  const verdict = (progress: ReturnType<typeof createInitialProgress>, doorId: string, side: ZoneId) => {
    const door = markers.doors.find((entry) => entry.doorId === doorId)!;
    const target = door.fromZoneId === side ? door.toZoneId : door.fromZoneId;
    const hotspot = ZONE_SCENES[side]!.hotspots.find((h) => h.hotspotId === sideHotspot(doorId, side))!;
    return canEnterZone(progress, target).ok && conditionMet(progress, hotspot.condition);
  };

  it("opens the rear door freely; keeps the map rack shut until the bunker passage is found", () => {
    const fresh = createInitialProgress("amateur");
    expect(verdict(fresh, "archive_rear_door", "zone_2a_military_archive")).toBe(true);
    expect(verdict(fresh, "archive_rear_door", "zone_2b_battery_overlook")).toBe(true);
    expect(verdict(fresh, "bunker_map_rack", "zone_2b_battery_overlook")).toBe(false);
    const open = setFlags(fresh, ["passage_2c_presidio_bunker_open" as never]).progress;
    expect(verdict(open, "bunker_map_rack", "zone_2b_battery_overlook")).toBe(true);
    expect(verdict(open, "bunker_map_rack", "zone_2c_plotting_bunker")).toBe(true);
  });

  it("through the engine: a saved archive pose loads in the level; the rear door opens, the rack refuses", () => {
    const storage = createMemorySaveStorage();
    const legacy = LEGACY_ZONE_SCENES.zone_2a_military_archive!;
    const progress = { ...createInitialProgress("amateur"), zoneId: "zone_2a_military_archive" as const };
    writeSave(storage, "slot_1", {
      progress, secondChance: null, seenCinematics: ["C1"], dialogue: null,
      nav: { zoneId: "zone_2a_military_archive", mode: "free", pan: { yaw: 0, pitch: 0 },
        feet: [legacy.walkBounds.spawn[0], DEFAULT_CAPSULE.skin, legacy.walkBounds.spawn[2]], yaw: 0, pitch: 0 },
    });
    const { store, runtime, frame } = makeRuntime(storage);
    expect(store.getState().loadSlot("slot_1")).toBe(true);
    frame(3);
    const driver = runtime.level!;
    expect(driver.levelId).toBe(LEVEL_ID);
    expect(runtime.controller.zoneId).toBe("zone_2a_military_archive");
    expect(isFeetValid(runtime.controller.collisionWorld!, runtime.controller.capsuleState!.feet)).toBe(true);
    expect(driver.interact(sideHotspot("archive_rear_door", "zone_2a_military_archive"))?.kind).toBe("opening");
    frame(60);
    expect(driver.isDoorOpen("archive_rear_door")).toBe(true);
    expect(driver.interact("hotspot_2b_transition_plotting_bunker")?.kind).toBe("blocked");
    runtime.dispose();
  });
});

describe("Phase 4 Presidio: characters and camera nodes", () => {
  const world = compile(new Set());
  const clearOfFurniture = (p: readonly [number, number, number], radius: number) =>
    world.solids.every((s) => p[0] + radius <= s.minX || p[0] - radius >= s.maxX || p[2] + radius <= s.minZ || p[2] - radius >= s.maxZ
      || p[1] + 1.5 <= s.minY || p[1] + 0.05 >= s.maxY);

  it("stages the curator inside the reference desk's U, on the floor and clear of the glb furniture", () => {
    const progress = { ...setFlags(createInitialProgress("amateur"), ["act1_started" as never]).progress, zoneId: "zone_2a_military_archive" as const };
    const staged = stageCharacters("zone_2a_military_archive", progress, "ultra");
    expect(staged.length).toBeGreaterThan(0);
    for (const character of staged) {
      const [x, y, z] = character.position;
      const support = markers.nav.supports.find((s) => Math.abs(s.y - y) < 1e-6 && x >= s.minXZ[0] && x <= s.maxXZ[0] && z >= s.minXZ[1] && z <= s.maxXZ[1]);
      expect(support, `${character.characterId} floor`).toBeDefined();
      expect(clearOfFurniture(character.position, 0.12), `${character.characterId} at ${character.position.map((v) => v.toFixed(2))}`).toBe(true);
    }
  });

  it("puts every Classic camera node in open air inside its own zone", () => {
    for (const zoneId of PRESIDIO) {
      for (const node of ZONE_SCENES[zoneId]!.cameraNodes) {
        const [x, y, z] = node.position;
        const inside = world.solids.some((s) => x > s.minX && x < s.maxX && y > s.minY && y < s.maxY && z > s.minZ && z < s.maxZ);
        expect(inside, node.nodeId).toBe(false);
        expect(zoneAt(markers, [x, y - 1.6, z]), node.nodeId).toBe(zoneId);
      }
    }
  });
});

describe("Phase 4 Presidio: look slice (docs/11 B7)", () => {
  const atmosphere = LEVEL_ATMOSPHERES[LEVEL_ID]!;

  it("never lights a night darker than the shared night floor, outdoors or on the battery", () => {
    for (const night of [atmosphere.night!, atmosphere.zones!.zone_2b_battery_overlook!.night!]) {
      expect(night.ambient!.intensity).toBeGreaterThanOrEqual(NIGHT_FLOOR.outdoor.ambient.intensity);
      expect(night.hemisphere!.intensity).toBeGreaterThanOrEqual(NIGHT_FLOOR.outdoor.hemisphere.intensity);
    }
  });

  it("keeps the bunker enclosed at or above the enclosed minimum fill, the same by day and night", () => {
    const bunker = atmosphere.zones!.zone_2c_plotting_bunker!;
    expect(bunker.ambient!.intensity).toBeGreaterThanOrEqual(ENCLOSED_MIN_FILL);
    expect(bunker.night).toBeUndefined();
  });

  it("builds the S3 ground: a Laptop-only two-tone lawn whose vertices carry COLOR_0 and the lamp bake", () => {
    const glb = readFileSync(new URL("../public/assets/levels/level_2_presidio.glb", import.meta.url));
    const json = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString("utf8")) as {
      nodes: { name?: string; mesh?: number }[];
      meshes: { primitives: { attributes: Record<string, number> }[] }[];
    };
    const named = json.nodes.filter((node) => node.mesh !== undefined);
    const lawn = named.filter((node) => /_laptop_pbr_grass_/.test(node.name ?? ""));
    expect(lawn.length).toBeGreaterThan(0);
    for (const node of lawn) {
      const attributes = json.meshes[node.mesh!]!.primitives[0]!.attributes;
      expect(attributes.COLOR_0, node.name).toBeDefined();
      expect(attributes._LAMP, node.name).toBeDefined();
    }
  });
});
