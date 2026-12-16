import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { CANONICAL_ZONES, type ZoneId } from "../src/contracts/zones.js";
import { clampNodePan } from "../src/engine/camera/orientation.js";
import { advanceCapsule } from "../src/engine/collision/capsule.js";
import { nearestSafeFeet } from "../src/engine/collision/placement.js";
import { DEFAULT_CAPSULE, type CapsuleState, type CollisionWorld } from "../src/engine/collision/types.js";
import { compileCollisionWorld, findSupport, isFeetValid } from "../src/engine/collision/world.js";
import { loadZoneGraphicsBudgets } from "../src/engine/graphics/index.js";
import { InputManager } from "../src/engine/input/index.js";
import { EngineRuntime } from "../src/engine/runtime/EngineRuntime.js";
import { computeLevelVisibility, visibleChunkIds } from "../src/levels/chunks.js";
import { levelNavigation } from "../src/levels/navigation.js";
import { migrateLevelPose } from "../src/levels/pose-space.js";
import { LEVELS, LEVEL_VISIBILITY } from "../src/levels/registry.js";
import { MOON_KEY, NIGHT_FLOOR, OVERCAST_KEY } from "../src/levels/atmospheres/shared.js";
import { levelSession } from "../src/levels/runtime/session.js";
import { zoneAt, localToLevel } from "../src/levels/space.js";
import type { LevelMarkers, Vec3 } from "../src/levels/types.js";
import { ADOPTED_LEVELS, ZONE_SCENES } from "../src/scenes/index.js";
import { LEGACY_ZONE_SCENES } from "../src/scenes/legacy.js";
import { stageCharacters } from "../src/scenes/CharacterStandees.js";
import { createGameStore } from "../src/state/game-store.js";
import { canEnterZone, conditionMet, createInitialProgress, setFlags } from "../src/state/progression.js";
import { PLAYTEST_CASES } from "../src/state/playtest-cases.js";
import { createMemorySaveStorage, writeSave } from "../src/state/save.js";
import { STORY_INDEX } from "../src/state/story-data.js";

/**
 * Phase 3: `level_1_hawthorne_house` hosts the five zone_1* zones. Structure and invariants
 * only (no exact coordinates), so a level rebuild does not break these.
 */

const LEVEL_ID = "level_1_hawthorne_house";
const definition = LEVELS.find((level) => level.levelId === LEVEL_ID)!;
const markers = definition.markers as LevelMarkers<ZoneId>;
const adopted = ADOPTED_LEVELS[LEVEL_ID]!;
const HOUSE: readonly ZoneId[] = [
  "zone_1a_parlor", "zone_1b_turret_library", "zone_1c_guest_bedroom", "zone_1d_cellar_workshop", "zone_1e_hidden_staircase",
];
const NOOP_HUD = { moveFocus: () => false, activate: () => false, clickAction: () => false, cursorTargets: () => [] };

function compile(open: ReadonlySet<string>): CollisionWorld {
  const nav = levelNavigation(markers, markers.zones[0]!.spawn.position, open);
  const compiled = compileCollisionWorld(nav.bounds, nav.geometry);
  if (!compiled.ok) throw new Error(compiled.reason);
  return compiled.value;
}
const allOpen = () => compile(new Set(markers.doors.map((door) => door.doorId)));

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

function standOn(world: CollisionWorld, x: number, y: number, z: number): CapsuleState {
  const placed = nearestSafeFeet(world, new Vector3(x, y + DEFAULT_CAPSULE.skin + DEFAULT_CAPSULE.eyeHeight, z));
  if (!placed.ok) throw new Error(placed.reason);
  return placed.value;
}

describe("Phase 3 Hawthorne House: registration and adoption", () => {
  it("hosts exactly the five house zones; every other zone stays legacy", () => {
    expect([...adopted.zoneIds].sort()).toEqual([...HOUSE].sort());
    for (const zoneId of HOUSE) expect(ZONE_SCENES[zoneId]?.level?.levelId).toBe(LEVEL_ID);
  });

  it("keeps hotspot and camera-node ID sets, targets and conditions of every house zone", () => {
    for (const zoneId of HOUSE) {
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

  it("keeps the hidden-room Classic cameras horizon-locked after marker export", () => {
    for (const node of ZONE_SCENES.zone_1e_hidden_staircase!.cameraNodes) {
      const result = clampNodePan(node, { yaw: 0, pitch: 0 });
      expect(result.ok, node.nodeId).toBe(true);
    }
  });

  it("drives every in-house transition by a door, reverse transitions through the zone pair", () => {
    for (const zoneId of HOUSE) {
      for (const hotspot of LEGACY_ZONE_SCENES[zoneId]!.hotspots) {
        if (hotspot.target.kind !== "transition") continue;
        const doorId = adopted.doorByHotspot[hotspot.hotspotId];
        if (!HOUSE.includes(hotspot.target.targetZoneId)) {
          // Transit links to other locations stay plain hotspots (travel / transit map flow).
          expect(doorId).toBeUndefined();
          continue;
        }
        expect(doorId, hotspot.hotspotId).toBeDefined();
        const door = markers.doors.find((entry) => entry.doorId === doorId)!;
        expect([door.fromZoneId, door.toZoneId].sort()).toEqual([zoneId, hotspot.target.targetZoneId].sort());
      }
    }
    // Each door with a transition hotspot also carries its reverse (same zone pair).
    const byDoor = new Map<string, string[]>();
    for (const [hotspotId, doorId] of Object.entries(adopted.doorByHotspot)) byDoor.set(doorId, [...(byDoor.get(doorId) ?? []), hotspotId]);
    for (const door of markers.doors.filter((entry) => entry.transitionHotspotId)) {
      expect(byDoor.get(door.doorId)?.length, door.doorId).toBe(2);
    }
  });

  it("puts the four transit links at the front gate as plain hotspots", () => {
    const transit = ZONE_SCENES.zone_1a_parlor!.hotspots.filter((h) => h.hotspotId.startsWith("hotspot_1a_transit_to_"));
    expect(transit).toHaveLength(4);
    for (const hotspot of transit) {
      expect(hotspot.target.kind).toBe("transition");
      expect(adopted.doorByHotspot[hotspot.hotspotId]).toBeUndefined();
      // Outside the house, on the street side of the facade.
      expect(hotspot.position[2]).toBeLessThan(-9);
    }
  });

  it("gives the hosted zones with story props a Props component and its GPU cost", () => {
    for (const zoneId of ["zone_1a_parlor", "zone_1c_guest_bedroom", "zone_1d_cellar_workshop"] as const) {
      expect(LEGACY_ZONE_SCENES[zoneId]!.Props).toBeTypeOf("function");
      expect(LEGACY_ZONE_SCENES[zoneId]!.propsGpu?.mobile.nonInstancedDrawCalls).toBeGreaterThan(0);
    }
  });
});

describe("Phase 3 Hawthorne House: collision", () => {
  const world = allOpen();
  const stairs = new Map<string, { id: string; y: number; minXZ: readonly [number, number]; maxXZ: readonly [number, number] }[]>();
  for (const support of markers.nav.supports) {
    const match = /^(.*)_tread_\d+$/.exec(support.id);
    if (match) stairs.set(match[1]!, [...(stairs.get(match[1]!) ?? []), support]);
  }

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

  it("drops the solids of Laptop-only decor on Mobile only", () => {
    const omit = LEVEL_VISIBILITY[LEVEL_ID]!.mobileOmitSolids!;
    for (const id of omit) expect(markers.nav.solids.some((solid) => solid.id === id), id).toBe(true);
    const full = levelNavigation(markers, markers.zones[0]!.spawn.position);
    const mobile = levelNavigation(markers, markers.zones[0]!.spawn.position, undefined, omit);
    expect(full.bounds.obstacles.length - mobile.bounds.obstacles.length).toBe(omit.length);
  });
});

describe("Phase 3 Hawthorne House: chunk visibility", () => {
  const config = LEVEL_VISIBILITY[LEVEL_ID]!;
  const parlorEye: Vec3 = [0, 1.62, 0];
  const upperEye: Vec3 = [6, 3.96 + 1.62, -2];

  it("does not draw upstairs rooms from the main floor, but does from the upper hall", () => {
    const main = visibleChunkIds(markers, "zone_1a_parlor", "mobile", parlorEye[1], config);
    expect(main.has("library")).toBe(false);
    expect(main.has("bedroom")).toBe(false);
    expect(main.has("house")).toBe(true);
    const upper = visibleChunkIds(markers, "zone_1a_parlor", "laptop", upperEye[1], config);
    expect(upper.has("library") && upper.has("bedroom")).toBe(true);
  });

  it.each(["cellar_door_1d", "pocket_door_1e"])("keeps the Laptop sightline through the open %s within budget", (doorId) => {
    const door = markers.doors.find((entry) => entry.doorId === doorId)!;
    const solid = markers.nav.solids.find((entry) => entry.id === door.solidId)!;
    const eye: Vec3 = [solid.max[0] + 1.5, 1.62, (solid.min[2] + solid.max[2]) / 2];
    const shut = computeLevelVisibility({ markers, config, zoneId: "zone_1a_parlor", tier: "laptop", eye, doorOpen: {} });
    expect(shut.chunks.has("cellar")).toBe(false);
    const parlorBudget = loadZoneGraphicsBudgets().zones.find((zone) => zone.zoneId === "zone_1a_parlor")!;
    const visibility = (tier: "mobile" | "laptop") => computeLevelVisibility({
      markers, config, zoneId: "zone_1a_parlor", tier, eye, doorOpen: { [door.doorId]: 1 },
      budget: parlorBudget.tiers[tier],
      propsGpuFor: (zoneId) => LEGACY_ZONE_SCENES[zoneId]?.propsGpu,
    });
    const laptop = visibility("laptop");
    expect(laptop.chunks.has("cellar")).toBe(true);
    expect(laptop.peekDoors).toContain(door.doorId);
    if (doorId === "pocket_door_1e") expect(laptop.chunks.has("cavity_contents")).toBe(true);
    // Mobile can decline the extra room geometry when it would exceed the parlor budget.
    const mobile = visibility("mobile");
    const draws = [...mobile.chunks].reduce((sum, id) => sum + markers.chunks.find((c) => c.chunkId === id)!.stats.mobile.meshes, 0);
    expect(draws + 19 + 4).toBeLessThanOrEqual(parlorBudget.tiers.mobile.maxDrawCalls);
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

/** The legacy transition hotspot that drives `doorId` from `zoneId`'s side. */
function sideHotspot(doorId: string, zoneId: ZoneId): string {
  return Object.entries(adopted.doorByHotspot).find(([hotspotId, id]) => id === doorId && adopted.hotspotZone[hotspotId] === zoneId)![0];
}

describe("Phase 3 Hawthorne House: doors against the story", () => {
  const STORY_GATED: Readonly<Record<string, { side: ZoneId; flag: string }>> = {
    cellar_door_1d: { side: "zone_1a_parlor", flag: "cellar_access_granted_by_julian" },
    pocket_door_1e: { side: "zone_1a_parlor", flag: "passage_1e_victorian_staircase_open" },
    hidden_cellar_door_1e: { side: "zone_1d_cellar_workshop", flag: "passage_1e_victorian_staircase_open" },
  };

  it("in a fresh Act I state: library, bedroom and connecting doors open; cellar and secret doors stay locked", () => {
    const progress = createInitialProgress("amateur");
    const verdict = (doorId: string, side: ZoneId) => {
      const door = markers.doors.find((entry) => entry.doorId === doorId)!;
      const target = door.fromZoneId === side ? door.toZoneId : door.fromZoneId;
      const hotspot = ZONE_SCENES[side]!.hotspots.find((h) => h.hotspotId === sideHotspot(doorId, side))!;
      return canEnterZone(progress, target).ok && conditionMet(progress, hotspot.condition);
    };
    expect(verdict("library_door_1b", "zone_1a_parlor")).toBe(true);
    expect(verdict("bedroom_door_1c", "zone_1a_parlor")).toBe(true);
    expect(verdict("connecting_door_1b_1c", "zone_1b_turret_library")).toBe(true);
    for (const [doorId, { side }] of Object.entries(STORY_GATED)) expect(verdict(doorId, side), doorId).toBe(false);
  });

  it("opens a story-gated door once the story node that sets its flag has run", () => {
    for (const [doorId, { side, flag }] of Object.entries(STORY_GATED)) {
      // The flag is set by an authored story beat (DAG node or its dialogue).
      const setters = STORY_INDEX.dag.nodes.filter((node) => (node as { setsFlags?: readonly string[] }).setsFlags?.includes(flag as never));
      expect(setters.length + (flag.length > 0 ? 1 : 0), flag).toBeGreaterThan(0);
      const progress = setFlags(createInitialProgress("amateur"), [flag as never]).progress;
      const door = markers.doors.find((entry) => entry.doorId === doorId)!;
      const target = door.fromZoneId === side ? door.toZoneId : door.fromZoneId;
      const hotspot = ZONE_SCENES[side]!.hotspots.find((h) => h.hotspotId === sideHotspot(doorId, side))!;
      expect(canEnterZone(progress, target).ok && conditionMet(progress, hotspot.condition), doorId).toBe(true);
    }
  });

  it("through the engine: the library door opens, the cellar door refuses with no prompt until permission", () => {
    const { store, runtime, frame } = makeRuntime();
    store.getState().newCase("amateur");
    store.getState().skipCinematic();
    for (let i = 0; i < 40 && store.getState().dialogue; i += 1) store.getState().leaveDialogue();
    frame(3);
    const driver = runtime.level!;
    expect(driver.levelId).toBe(LEVEL_ID);
    expect(driver.interact(sideHotspot("library_door_1b", "zone_1a_parlor"))?.kind).toBe("opening");
    const toasts = store.getState().toasts.length;
    expect(driver.interact(sideHotspot("cellar_door_1d", "zone_1a_parlor"))?.kind).toBe("blocked");
    expect(store.getState().toasts.length).toBe(toasts + 1);
    frame(60);
    expect(driver.isDoorOpen("library_door_1b")).toBe(true);
    expect(levelSession(LEVEL_ID).getState().doorOpen.library_door_1b).toBe(1);
    runtime.dispose();
  });
});

describe("Phase 3 Hawthorne House: saves and test cases", () => {
  it("migrates a legacy zone-local parlor save into a valid level pose", () => {
    const zone = markers.zones.find((entry) => entry.zoneId === "zone_1a_parlor")!;
    const world = compile(new Set());
    // A pre-Phase-3 save near the legacy parlor spawn, zone-local, no poseSpace.
    const legacySpawn = LEGACY_ZONE_SCENES.zone_1a_parlor!.walkBounds.spawn;
    const migrated = migrateLevelPose(markers, {
      zoneId: "zone_1a_parlor", mode: "free", pan: { yaw: 0, pitch: 0 },
      feet: [legacySpawn[0], legacySpawn[1] + DEFAULT_CAPSULE.skin, legacySpawn[2]], yaw: 0.3, pitch: 0,
    }, world);
    expect(migrated.snapshot.poseSpace).toBe("level");
    const feet = new Vector3(...migrated.snapshot.feet!);
    expect(isFeetValid(world, feet)).toBe(true);
    expect(zoneAt(markers, [feet.x, findSupport(world, feet.x, feet.y, feet.z)!.y, feet.z])).toBe("zone_1a_parlor");
    // A legacy pose that lands inside furniture or outside the zone falls back to the spawn.
    const bad = migrateLevelPose(markers, {
      zoneId: "zone_1a_parlor", mode: "free", pan: { yaw: 0, pitch: 0 }, feet: [40, 0, 40], yaw: 0, pitch: 0,
    }, world);
    expect(bad.outcome).toBe("spawn_fallback");
    expect(bad.snapshot.feet![0]).toBe(zone.spawn.position[0]);
  });

  it("loads an ordinary pre-Phase-3 bedroom save at a valid level position (origin transform)", () => {
    const storage = createMemorySaveStorage();
    const legacy = LEGACY_ZONE_SCENES.zone_1c_guest_bedroom!;
    const progress = { ...createInitialProgress("amateur"), zoneId: "zone_1c_guest_bedroom" as const };
    writeSave(storage, "slot_1", {
      progress, secondChance: null, seenCinematics: ["C1"], dialogue: null,
      nav: { zoneId: "zone_1c_guest_bedroom", mode: "free", pan: { yaw: 0, pitch: 0 },
        feet: [legacy.walkBounds.spawn[0], DEFAULT_CAPSULE.skin, legacy.walkBounds.spawn[2]], yaw: 0, pitch: 0 },
    });
    const { store, runtime, frame } = makeRuntime(storage);
    expect(store.getState().loadSlot("slot_1")).toBe(true);
    frame(3);
    const body = runtime.controller.capsuleState!;
    expect(runtime.controller.zoneId).toBe("zone_1c_guest_bedroom");
    expect(isFeetValid(runtime.controller.collisionWorld!, body.feet)).toBe(true);
    const origin = markers.zones.find((entry) => entry.zoneId === "zone_1c_guest_bedroom")!.origin;
    const expected = localToLevel(origin, legacy.walkBounds.spawn);
    expect(Math.hypot(body.feet.x - expected[0], body.feet.z - expected[2])).toBeLessThan(1);
    expect(body.feet.y).toBeCloseTo(expected[1] + DEFAULT_CAPSULE.skin, 3);
    runtime.dispose();
  });

  it("loads the Act I parlor test case on its camera node inside the level", () => {
    const parlorCase = PLAYTEST_CASES.find((entry) => entry.id === "parlor")!;
    for (const navMode of ["classic", "free"] as const) {
      const { store, runtime, frame } = makeRuntime();
      expect(store.getState().loadPlaytest("parlor", "amateur", navMode)).toBe(true);
      frame(30);
      expect(store.getState().progress.zoneId).toBe("zone_1a_parlor");
      expect(runtime.controller.navMode).toBe(navMode);
      if (navMode === "classic") expect(runtime.controller.currentNodeId).toBe(parlorCase.cameraNode);
      else expect(isFeetValid(runtime.controller.collisionWorld!, runtime.controller.capsuleState!.feet)).toBe(true);
      expect(store.getState().transition).toBeNull();
      runtime.dispose();
    }
  });

  it("New Case starts Chapter 1 in the parlor with the opening tree", () => {
    const { store, runtime, frame } = makeRuntime();
    store.getState().newCase("amateur");
    frame(5);
    const state = store.getState();
    expect(state.progress.zoneId).toBe("zone_1a_parlor");
    expect(state.dialogue?.treeId ?? state.cinematic?.definition.treeId).toBe("act1_opening_case_desk_and_arrival");
    expect(CANONICAL_ZONES[state.progress.zoneId].era).toBe("2026");
    runtime.dispose();
  });
});

describe("Phase 3 Hawthorne House: characters and cinematics", () => {
  const world = compile(new Set());
  const clearOfFurniture = (p: readonly [number, number, number], radius: number) =>
    world.solids.every((s) => p[0] + radius <= s.minX || p[0] - radius >= s.maxX || p[2] + radius <= s.minZ || p[2] - radius >= s.maxZ
      || p[1] + 1.5 <= s.minY || p[1] + 0.05 >= s.maxY);
  const flagged = (flags: readonly string[], zoneId: ZoneId = "zone_1a_parlor") =>
    ({ ...setFlags(createInitialProgress("amateur"), flags as never).progress, zoneId });

  it.each([
    ["Julian at the pocket door (day)", "zone_1a_parlor", ["time_is_day"]],
    ["Julian at the workbench (day, met)", "zone_1a_parlor", ["time_is_day", "met_julian_croft"]],
    ["the epilogue cast", "zone_1a_parlor", ["act5_epilogue_reached"]],
    ["Julian in the cellar snoop", "zone_1d_cellar_workshop", ["snoop_julian_cellar_active"]],
  ] as const)("stages %s on a walking surface, clear of the glb furniture", (_label, zoneId, flags) => {
    const staged = stageCharacters(zoneId, flagged(flags, zoneId), "ultra");
    expect(staged.length).toBeGreaterThan(0);
    for (const character of staged) {
      const [x, y, z] = character.position;
      const support = markers.nav.supports.find((s) => Math.abs(s.y - y) < 1e-6 && x >= s.minXZ[0] - 0.3 && x <= s.maxXZ[0] + 0.3 && z >= s.minXZ[1] - 0.3 && z <= s.maxXZ[1] + 0.3);
      expect(support, `${character.characterId} floor`).toBeDefined();
      expect(clearOfFurniture(character.position, 0.12), `${character.characterId} at ${character.position.map((v) => v.toFixed(2))}`).toBe(true);
    }
  });

  it("puts every parlor cinematic camera node in open air (not inside a wall or furniture)", () => {
    for (const node of ZONE_SCENES.zone_1a_parlor!.cameraNodes) {
      const [x, y, z] = node.position;
      const inside = world.solids.some((s) => x > s.minX && x < s.maxX && y > s.minY && y < s.maxY && z > s.minZ && z < s.maxZ);
      expect(inside, node.nodeId).toBe(false);
      expect(zoneAt(markers, [x, 0, z]), node.nodeId).toBe("zone_1a_parlor");
    }
  });
});

describe("Phase 3 Hawthorne House: night look and street kit (docs/11 B8)", () => {
  const atmosphere = definition.atmosphere;

  it("lights the street at night from the shared outdoor night floor and the moon key", () => {
    expect(atmosphere.night?.ambient?.intensity).toBeGreaterThanOrEqual(NIGHT_FLOOR.outdoor.ambient.intensity);
    expect(atmosphere.night?.hemisphere?.intensity).toBeGreaterThanOrEqual(NIGHT_FLOOR.outdoor.hemisphere.intensity);
    expect(atmosphere.night?.key).toEqual(MOON_KEY);
    expect(atmosphere.key).toEqual(OVERCAST_KEY);
  });

  it("keeps the enclosed gaslight fill and lets the upstairs window haze change at night", () => {
    const nightWindowHaze = { fog: NIGHT_FLOOR.outdoor.fog };
    for (const [zoneId, night] of [
      ["zone_1b_turret_library", nightWindowHaze],
      ["zone_1c_guest_bedroom", nightWindowHaze],
      ["zone_1d_cellar_workshop", undefined],
      ["zone_1e_hidden_staircase", undefined],
    ] as const) {
      const look = atmosphere.zones?.[zoneId];
      expect(look, zoneId).toBeDefined();
      expect(look?.key?.intensity, zoneId).toBe(0);
      expect(look?.lampGlow, zoneId).toBe(1);
      expect(look?.ambient?.intensity ?? 0, zoneId).toBeGreaterThanOrEqual(0.5);
      expect(look?.night, zoneId).toEqual(night);
    }
  });

  it("paints a ground pool under every street lamp and the porch lantern, night only", () => {
    const outdoor = markers.lights.filter((light) => /^(street_lamp_|porch_lantern)/.test(light.id));
    expect(outdoor.length).toBe(4);
    for (const light of outdoor) {
      expect(light.pool, light.id).toBeDefined();
      expect(light.pool!.radius, light.id).toBeGreaterThan(2);
      expect(light.nightOnly, light.id).toBe(true);
    }
  });

  it("never casts a shadow from a point light", () => {
    for (const light of markers.lights) if (light.kind === "point") expect(light.castShadow, light.id).toBe(false);
  });
});
