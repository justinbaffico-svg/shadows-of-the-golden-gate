import { PerspectiveCamera, Vector3 } from "three";
import { statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { ZoneId } from "../src/contracts/zones.js";
import { advanceCapsule } from "../src/engine/collision/capsule.js";
import { nearestSafeFeet } from "../src/engine/collision/placement.js";
import { DEFAULT_CAPSULE, type CapsuleState, type CollisionWorld } from "../src/engine/collision/types.js";
import { compileCollisionWorld, isFeetValid } from "../src/engine/collision/world.js";
import { loadZoneGraphicsBudgets } from "../src/engine/graphics/index.js";
import { InputManager } from "../src/engine/input/index.js";
import { EngineRuntime } from "../src/engine/runtime/EngineRuntime.js";
import { visibleChunkIds } from "../src/levels/chunks.js";
import { levelNavigation } from "../src/levels/navigation.js";
import { NIGHT_FLOOR } from "../src/levels/atmospheres/shared.js";
import { LEVELS, LEVEL_ATMOSPHERES, LEVEL_VISIBILITY } from "../src/levels/registry.js";
import { zoneAt, localToLevel } from "../src/levels/space.js";
import type { LevelMarkers } from "../src/levels/types.js";
import { ADOPTED_LEVELS, ZONE_SCENES } from "../src/scenes/index.js";
import { LEGACY_ZONE_SCENES } from "../src/scenes/legacy.js";
import { createGameStore } from "../src/state/game-store.js";
import { canEnterZone, conditionMet, createInitialProgress } from "../src/state/progression.js";
import { buildPlaytestProgress, PLAYTEST_CASES } from "../src/state/playtest-cases.js";
import { createMemorySaveStorage, writeSave } from "../src/state/save.js";

/**
 * Phase 4: `level_5b_cliff_house_1907` hosts the 1907 throwback (ocean parlor 5b1, turret camera
 * obscura 5b2, dynamo cellar 5b3) as one continuous level. Structure and invariants only, so a rebuild
 * that moves furniture does not break these.
 */

const LEVEL_ID = "level_5b_cliff_house_1907";
const definition = LEVELS.find((level) => level.levelId === LEVEL_ID)!;
const markers = definition.markers as LevelMarkers<ZoneId>;
const adopted = ADOPTED_LEVELS[LEVEL_ID]!;
const CLIFF_1907: readonly ZoneId[] = ["zone_5b1_1907_ocean_parlor", "zone_5b2_1907_camera_obscura", "zone_5b3_1907_edison_dynamo"];
const NOOP_HUD = { moveFocus: () => false, activate: () => false, clickAction: () => false, cursorTargets: () => [] };
const F0 = 12.32;
const F1 = 17.0;
const F3 = 26.36;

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
const footZone = (body: CapsuleState) => zoneAt(markers, [body.feet.x, body.feet.y - DEFAULT_CAPSULE.skin + 0.01, body.feet.z]);

describe("Phase 4 Cliff House 1907: registration and adoption", () => {
  it("hosts exactly the three 1907 zones, with a storm atmosphere, the Pacific backdrop and sea water", () => {
    expect([...adopted.zoneIds].sort()).toEqual([...CLIFF_1907].sort());
    for (const zoneId of CLIFF_1907) expect(ZONE_SCENES[zoneId]?.level?.levelId).toBe(LEVEL_ID);
    const atmosphere = LEVEL_ATMOSPHERES[LEVEL_ID]!;
    expect(atmosphere.exterior?.backdropPreset).toBe("pacificFromLandsEnd");
    expect(atmosphere.exterior?.water?.y).toBeLessThan(0);
    expect(atmosphere.night).toBeDefined();
    expect(atmosphere.colorGrade).toBe("throwback1907");
    for (const chunkId of atmosphere.exterior!.chunkIds) expect(markers.chunks.some((chunk) => chunk.chunkId === chunkId), chunkId).toBe(true);
  });

  it("keeps hotspot and camera-node ID sets, targets and conditions of every 1907 zone", () => {
    for (const zoneId of CLIFF_1907) {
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

  it("drives parlor -> stair tower and parlor -> service stair by doors; the 2026 return stays a plain hotspot", () => {
    for (const zoneId of CLIFF_1907) {
      for (const hotspot of LEGACY_ZONE_SCENES[zoneId]!.hotspots) {
        if (hotspot.target.kind !== "transition") continue;
        const doorId = adopted.doorByHotspot[hotspot.hotspotId];
        if (!CLIFF_1907.includes(hotspot.target.targetZoneId)) {
          expect(doorId, hotspot.hotspotId).toBeUndefined();
          continue;
        }
        expect(doorId, hotspot.hotspotId).toBeDefined();
        const door = markers.doors.find((entry) => entry.doorId === doorId)!;
        expect([door.fromZoneId, door.toZoneId].sort()).toEqual([zoneId, hotspot.target.targetZoneId].sort());
      }
    }
    const story = markers.doors.filter((door) => door.fromZoneId !== door.toZoneId).map((door) => door.doorId).sort();
    expect(story).toEqual(["dynamo_stair_door", "turret_stair_door"]);
  });

  it("has no walkable link to the 2026 zones: every support lies in a 1907 zone volume", () => {
    for (const support of markers.nav.supports) {
      const centre: [number, number, number] = [(support.minXZ[0] + support.maxXZ[0]) / 2, support.y + 0.01, (support.minXZ[1] + support.maxXZ[1]) / 2];
      expect(CLIFF_1907, support.id).toContain(zoneAt(markers, centre));
    }
  });

  it("gives every 1907 zone its story-reactive Props with a GPU cost", () => {
    for (const zoneId of CLIFF_1907) {
      expect(LEGACY_ZONE_SCENES[zoneId]!.Props, zoneId).toBeTypeOf("function");
      expect(LEGACY_ZONE_SCENES[zoneId]!.propsGpu?.mobile.nonInstancedDrawCalls, zoneId).toBeGreaterThan(0);
    }
  });

  it("is several times the old footprint (about 900 m2 indoors) and keeps the old rooms' floors inside it", () => {
    const area = markers.nav.supports.filter((s) => !/_tread_|_door_/.test(s.id))
      .reduce((sum, s) => sum + (s.maxXZ[0] - s.minXZ[0]) * (s.maxXZ[1] - s.minXZ[1]), 0);
    expect(area).toBeGreaterThan(1100);
    for (const zoneId of CLIFF_1907) {
      const legacy = LEGACY_ZONE_SCENES[zoneId]!;
      const origin = markers.zones.find((zone) => zone.zoneId === zoneId)!.origin;
      for (const floor of legacy.walkBounds.floors) {
        const centre = localToLevel(origin, [(floor.min[0] + floor.max[0]) / 2, 0, (floor.min[2] + floor.max[2]) / 2]);
        expect(zoneAt(markers, [centre[0], centre[1] + 0.01, centre[2]]), zoneId).toBe(zoneId);
      }
    }
  });
});

describe("Phase 4 Cliff House 1907: collision and walking", () => {
  const world = allOpen();
  const stairs = new Map<string, { id: string; y: number; minXZ: readonly [number, number]; maxXZ: readonly [number, number] }[]>();
  for (const support of markers.nav.supports) {
    const match = /^(.*)_tread_\d+$/.exec(support.id);
    if (match) stairs.set(match[1]!, [...(stairs.get(match[1]!) ?? []), support]);
  }

  it("builds every stair tread by tread with risers <= 0.30 m", () => {
    expect([...stairs.keys()].sort()).toEqual(["porch_steps", "stair_n1", "stair_n2", "stair_s1a", "stair_s1b", "stair_s2a", "stair_s2b"]);
    for (const treads of stairs.values()) {
      const ys = treads.map((t) => t.y).sort((a, b) => a - b);
      for (let i = 1; i < ys.length; i += 1) expect(ys[i]! - ys[i - 1]!).toBeLessThanOrEqual(0.3);
    }
  });

  it("every zone spawn is a valid pose inside its own zone", () => {
    for (const zone of markers.zones) {
      const placed = standOn(world, zone.spawn.position[0], zone.spawn.position[1], zone.spawn.position[2]);
      expect(isFeetValid(world, placed.feet)).toBe(true);
      expect(zoneAt(markers, [placed.feet.x, placed.feet.y, placed.feet.z])).toBe(zone.zoneId);
    }
  });

  it("walks from the parlor up the stair tower, past the tea gallery, into the turret camera obscura", () => {
    const [sx, sy, sz] = spawnOf("zone_5b1_1907_ocean_parlor");
    let body = standOn(world, sx, sy, sz);
    const legs: { readonly to: readonly (readonly [number, number])[]; readonly zone: ZoneId }[] = [
      { to: [[-7.5, 4.0], [-8.1, 5.8]], zone: "zone_5b1_1907_ocean_parlor" },
      { to: [[-9.6, 5.8], [-9.6, 6.15], [-13.9, 6.15], [-14.5, 6.15], [-18.7, 6.15], [-19.7, 6.15]], zone: "zone_5b2_1907_camera_obscura" },
      { to: [[-19.7, 3.4], [-19.7, 2.0]], zone: "zone_5b2_1907_camera_obscura" },
      { to: [[-19.7, 4.65], [-18.6, 4.65], [-15.5, 4.65], [-14.6, 4.65], [-11.4, 4.65], [-10.05, 4.65]], zone: "zone_5b2_1907_camera_obscura" },
      { to: [[-10.05, 3.4], [-10.05, 2.6]], zone: "zone_5b2_1907_camera_obscura" },
    ];
    for (const leg of legs) {
      body = walk(world, body, leg.to);
      const [x, z] = leg.to[leg.to.length - 1]!;
      expect(Math.hypot(body.feet.x - x, body.feet.z - z), `stuck at (${body.feet.x.toFixed(2)}, ${body.feet.y.toFixed(2)}, ${body.feet.z.toFixed(2)}) before (${x}, ${z})`).toBeLessThan(0.15);
      expect(footZone(body)).toBe(leg.zone);
    }
    expect(body.feet.y).toBeGreaterThan(F3 - 0.05);
  });

  it("walks from the tea gallery out onto the sea balcony (zone 5b2)", () => {
    let body = standOn(world, -19.7, 22.04, 2.0);
    body = walk(world, body, [[-13.0, -2.0], [-14.5, -5.5], [-14.5, -8.0], [-14.5, -9.5]]);
    expect(Math.hypot(body.feet.x + 14.5, body.feet.z + 9.5), `stuck at (${body.feet.x.toFixed(2)}, ${body.feet.z.toFixed(2)})`).toBeLessThan(0.15);
    expect(footZone(body)).toBe("zone_5b2_1907_camera_obscura");
  });

  it("walks from the parlor down the service stair into the dynamo cellar", () => {
    const [sx, sy, sz] = spawnOf("zone_5b1_1907_ocean_parlor");
    let body = standOn(world, sx, sy, sz);
    body = walk(world, body, [[7.5, 4.0], [8.1, 5.6], [9.5, 5.6], [13.84, 5.6], [14.84, 5.6], [18.9, 5.6], [20.6, 5.6], [21.2, 3.0], [23.0, -1.1]]);
    expect(Math.hypot(body.feet.x - 23.0, body.feet.z + 1.1), `stuck at (${body.feet.x.toFixed(2)}, ${body.feet.z.toFixed(2)})`).toBeLessThan(0.15);
    expect(footZone(body)).toBe("zone_5b3_1907_edison_dynamo");
    expect(body.feet.y).toBeLessThan(F0 + 0.1);
  });

  it("walks the sea veranda from the bar door to the north terrace", () => {
    const [sx, sy, sz] = spawnOf("zone_5b1_1907_ocean_parlor");
    let body = standOn(world, sx, sy, sz);
    body = walk(world, body, [[-3.6, 4.4], [-4.2, -2.0], [-4.2, -4.6], [-8.0, -5.0], [-11.6, -6.2], [-11.6, -8.0], [-11.6, -9.4], [10.0, -9.4], [21.0, -9.4], [24.0, -6.0], [28.0, 0.0]]);
    expect(Math.hypot(body.feet.x - 28.0, body.feet.z), `stuck at (${body.feet.x.toFixed(2)}, ${body.feet.z.toFixed(2)})`).toBeLessThan(0.15);
    expect(footZone(body)).toBe("zone_5b1_1907_ocean_parlor");
    expect(body.feet.y).toBeCloseTo(F1 + DEFAULT_CAPSULE.skin, 2);
  });

  it("keeps the stair tower and the cellar shut from the parlor while their doors are closed", () => {
    const shut = compile(new Set());
    const [sx, sy, sz] = spawnOf("zone_5b1_1907_ocean_parlor");
    const a = walk(shut, standOn(shut, sx, sy, sz), [[-7.5, 4.0], [-8.1, 5.8], [-9.8, 5.8]]);
    expect(footZone(a)).toBe("zone_5b1_1907_ocean_parlor");
    const b = walk(shut, standOn(shut, sx, sy, sz), [[7.5, 4.0], [8.1, 5.6], [9.8, 5.6]]);
    expect(footZone(b)).toBe("zone_5b1_1907_ocean_parlor");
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
    for (const zoneId of CLIFF_1907) {
      const mobile = markers.lights.filter((light) => light.kind === "point" && light.minTier === "mobile" && light.zoneIds.includes(zoneId));
      expect(mobile.length, zoneId).toBeGreaterThanOrEqual(2);
    }
  });
});

describe("Phase 4 Cliff House 1907: chunk visibility and budgets", () => {
  const config = LEVEL_VISIBILITY[LEVEL_ID]!;

  it("draws the main floor only from 5b1, the furnished parlor from 5b1 and the turret stair, the tower and turret only from 5b2, the cellar only from 5b3, the shell from all", () => {
    expect([...visibleChunkIds(markers, "zone_5b1_1907_ocean_parlor", "mobile", undefined, config)].sort()).toEqual(["main", "parlor", "shell"]);
    expect([...visibleChunkIds(markers, "zone_5b2_1907_camera_obscura", "mobile", undefined, config)].sort()).toEqual(["parlor", "shell", "tower", "turret"]);
    expect([...visibleChunkIds(markers, "zone_5b2_1907_camera_obscura", "mobile", F1 + 1.62, config)].sort()).toEqual(["parlor", "shell", "tower"]);
    expect([...visibleChunkIds(markers, "zone_5b3_1907_edison_dynamo", "mobile", undefined, config)].sort()).toEqual(["cellar", "shell"]);
  });

  it("stays inside every hosted zone's tier budget (level geometry plus props)", () => {
    const budgets = loadZoneGraphicsBudgets().zones;
    for (const zoneId of CLIFF_1907) {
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

describe("Phase 4 Cliff House 1907: doors against the story", () => {
  it("opens both stair doors in the 1907 era; neither zone is enterable from 2026", () => {
    const present = createInitialProgress("amateur");
    const throwback = { ...present, era: "1907" as const, timeOfDay: "storm_1907" as const, zoneId: "zone_5b1_1907_ocean_parlor" as const };
    for (const [doorId, target] of [["turret_stair_door", "zone_5b2_1907_camera_obscura"], ["dynamo_stair_door", "zone_5b3_1907_edison_dynamo"]] as const) {
      const hotspot = ZONE_SCENES.zone_5b1_1907_ocean_parlor!.hotspots.find((h) => h.hotspotId === sideHotspot(doorId, "zone_5b1_1907_ocean_parlor"))!;
      expect(canEnterZone(throwback, target).ok && conditionMet(throwback, hotspot.condition), doorId).toBe(true);
      expect(canEnterZone(present, target).ok, `${doorId} from 2026`).toBe(false);
    }
  });

  it("through the engine: a saved parlor pose loads in the level and the tower door opens", () => {
    const storage = createMemorySaveStorage();
    const legacy = LEGACY_ZONE_SCENES.zone_5b1_1907_ocean_parlor!;
    const progress = buildPlaytestProgress(PLAYTEST_CASES.find((entry) => entry.id === "cliff-house-1907")!, "amateur");
    expect(progress.zoneId).toBe("zone_5b1_1907_ocean_parlor");
    writeSave(storage, "slot_1", {
      progress, secondChance: null, seenCinematics: ["C1"], dialogue: null,
      nav: { zoneId: "zone_5b1_1907_ocean_parlor", mode: "free", pan: { yaw: 0, pitch: 0 },
        feet: [legacy.walkBounds.spawn[0], DEFAULT_CAPSULE.skin, legacy.walkBounds.spawn[2]], yaw: 0, pitch: 0 },
    });
    const { store, runtime, frame } = makeRuntime(storage);
    expect(store.getState().loadSlot("slot_1")).toBe(true);
    frame(3);
    const driver = runtime.level!;
    expect(driver.levelId).toBe(LEVEL_ID);
    expect(runtime.controller.zoneId).toBe("zone_5b1_1907_ocean_parlor");
    expect(isFeetValid(runtime.controller.collisionWorld!, runtime.controller.capsuleState!.feet)).toBe(true);
    expect(driver.interact(sideHotspot("turret_stair_door", "zone_5b1_1907_ocean_parlor"))?.kind).toBe("opening");
    frame(60);
    expect(driver.isDoorOpen("turret_stair_door")).toBe(true);
    runtime.dispose();
  });
});

describe("Phase 4 Cliff House 1907: camera nodes", () => {
  const world = compile(new Set());

  it("puts every Classic camera node in open air inside its own zone", () => {
    for (const zoneId of CLIFF_1907) {
      for (const node of ZONE_SCENES[zoneId]!.cameraNodes) {
        const [x, y, z] = node.position;
        const inside = world.solids.some((s) => x > s.minX && x < s.maxX && y > s.minY && y < s.maxY && z > s.minZ && z < s.maxZ);
        expect(inside, node.nodeId).toBe(false);
        expect(zoneAt(markers, [x, y - 1.6, z]), node.nodeId).toBe(zoneId);
      }
    }
  });
});

// docs/11 B6 items 1 to 4, 7, 8 (look slice)
describe("Phase 4 Cliff House 1907: look slice (docs/11 B6)", () => {
  it("keeps 12 or more Mobile draw calls of headroom in the parlor and a glb under the 14.7 MB it had", () => {
    const budgets = loadZoneGraphicsBudgets().zones;
    const parlor = budgets.find((zone) => zone.zoneId === "zone_5b1_1907_ocean_parlor")!.tiers.mobile;
    const gpu = ZONE_SCENES["zone_5b1_1907_ocean_parlor"]!.gpu.mobile;
    expect(parlor.maxDrawCalls - gpu.nonInstancedDrawCalls).toBeGreaterThanOrEqual(12);
    expect(statSync("public/assets/levels/level_5b_cliff_house_1907.glb").size).toBeLessThan(14_690_212);
  });

  it("takes the shared night floor at the storm evening", () => {
    const night = LEVEL_ATMOSPHERES[LEVEL_ID]!.night!;
    expect(night.ambient!.intensity).toBeGreaterThanOrEqual(NIGHT_FLOOR.interior.ambient.intensity);
    expect(night.hemisphere!.intensity).toBeGreaterThanOrEqual(NIGHT_FLOOR.outdoor.hemisphere.intensity);
  });

  it("carries the camera obscura picture and the oil lamp in the turret chunk", () => {
    const turret = markers.chunks.find((chunk) => chunk.chunkId === "turret")!;
    expect(turret.nodes.some((node) => node.includes("paintingSeascape"))).toBe(true);
    expect(markers.lights.some((light) => light.id === "obscura_oil_lamp" && light.zoneIds.includes("zone_5b2_1907_camera_obscura"))).toBe(true);
  });
});
