import { Mesh, BoxGeometry, Group, MeshStandardMaterial, Vector3, Quaternion } from "three";
import { describe, expect, it, vi } from "vitest";
import { DualNavController } from "../src/engine/camera/DualNavController.js";
import { advanceCapsule } from "../src/engine/collision/capsule.js";
import { nearestSafeFeet } from "../src/engine/collision/placement.js";
import { DEFAULT_CAPSULE, type CapsuleState, type CollisionWorld } from "../src/engine/collision/types.js";
import { compileCollisionWorld, findSupport } from "../src/engine/collision/world.js";
import { adoptLevel } from "../src/levels/adopt.js";
import { isNodeVisible, levelZoneGpu, visibleChunkIds } from "../src/levels/chunks.js";
import rawFixture from "../src/levels/data/level_0_fixture.markers.json";
import {
  FIXTURE_ZONE_A,
  FIXTURE_ZONE_B,
  adoptFixture,
  createFixtureLegacyModules,
  fixtureDefinition,
  fixtureTransitionHotspotId,
  type FixtureZoneId,
} from "../src/levels/fixture.js";
import {
  applyLevelMaterials,
  getEmissiveMaterial,
  getGlassMaterial,
  parseLevelMaterialName,
  resolveLevelMaterial,
} from "../src/levels/materials.js";
import { initialOpenDoors, levelNavigation } from "../src/levels/navigation.js";
import { migrateLevelPose } from "../src/levels/pose-space.js";
import { LevelDriver, type LevelNavHost, type LevelZoneAuthority } from "../src/levels/runtime/level-driver.js";
import { doorPromptStore, levelSession } from "../src/levels/runtime/session.js";
import { ZoneTracker } from "../src/levels/runtime/zone-tracker.js";
import { LevelMarkersSchema } from "../src/levels/schema.js";
import { localQuaternionToLevel, localToLevel, levelToLocal, rotateQuarter, zoneAt } from "../src/levels/space.js";
import type { AdoptedLevel, LevelMarkers, Vec3 } from "../src/levels/types.js";
import { getPbrMaterial } from "../src/scenes/shared/materials.js";
import { createGameStore } from "../src/state/game-store.js";
import { canEnterZone } from "../src/state/progression.js";
import { createMemorySaveStorage } from "../src/state/save.js";
import { CANONICAL_ZONES, ZONE_IDS } from "../src/contracts/zones.js";
import { ZONE_SCENES } from "../src/scenes/index.js";
import { LEGACY_ZONE_SCENES } from "../src/scenes/legacy.js";
import { strictestBudget, verifyLevel } from "../src/levels/verify.js";
import { LEVELS } from "../src/levels/registry.js";
import { loadZoneGraphicsBudgets } from "../src/engine/graphics/index.js";

/**
 * Phase 2 continuous-level engine (docs/specs/phase2-level-pipeline.md). Assertions are on
 * structure and invariants of the fixture, never on exact coordinates, so a fixture rebuild
 * does not break them.
 */

const definition = fixtureDefinition();
const markers = definition.markers;
const fixtureClone = (): typeof rawFixture => JSON.parse(JSON.stringify(rawFixture));

function zoneMarker(zoneId: FixtureZoneId) {
  return markers.zones.find((zone) => zone.zoneId === zoneId)!;
}

function compileLevel(openDoors: ReadonlySet<string> = initialOpenDoors(markers)): CollisionWorld {
  const nav = levelNavigation(markers, zoneMarker(FIXTURE_ZONE_A).spawn.position, openDoors);
  const compiled = compileCollisionWorld(nav.bounds, nav.geometry);
  if (!compiled.ok) throw new Error(compiled.reason);
  return compiled.value;
}

function placeAt(world: CollisionWorld, feet: Vec3): CapsuleState {
  const placed = nearestSafeFeet(world, new Vector3(feet[0], feet[1] + DEFAULT_CAPSULE.eyeHeight, feet[2]));
  if (!placed.ok) throw new Error(placed.reason);
  return placed.value;
}

/** Steer the real capsule stepper through waypoints (XZ) at walking speed. */
function walk(world: CollisionWorld, start: CapsuleState, waypoints: readonly (readonly [number, number])[]) {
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
      if (next.value.feet.distanceTo(state.feet) < 1e-7 && tick > 240) break; // stuck
      state = next.value;
    }
  }
  return state;
}

// Route: spawn -> stair foot (west of the rail) -> up the flight -> landing -> through the door.
function doorCentre(): Vec3 {
  const door = markers.doors[0]!;
  const solid = markers.nav.solids.find((entry) => entry.id === door.solidId)!;
  return [(solid.min[0] + solid.max[0]) / 2, solid.min[1], (solid.min[2] + solid.max[2]) / 2];
}

function stairRoute(): (readonly [number, number])[] {
  const treads = markers.nav.supports.filter((support) => /stair_tread/.test(support.id)).sort((a, b) => a.y - b.y);
  const first = treads[0]!;
  const last = treads[treads.length - 1]!;
  const midZ = (first.minXZ[1] + first.maxXZ[1]) / 2;
  const door = doorCentre();
  return [
    [first.minXZ[0] - 0.35, midZ],
    [last.maxXZ[0] + 0.4, midZ],
    [door[0] - 0.45, door[2]],
  ];
}

describe("Phase 2 markers schema", () => {
  it("parses the fixture with the strict v1.1 schema (chunks included)", () => {
    const parsed = LevelMarkersSchema.safeParse(rawFixture);
    expect(parsed.success, parsed.success ? "" : JSON.stringify(parsed.error.issues.slice(0, 3))).toBe(true);
    expect(markers.chunks.length).toBeGreaterThan(0);
  });

  it("rejects a shadow-casting point light", () => {
    const raw = fixtureClone();
    const point = raw.lights.find((light) => light.kind === "point")!;
    point.castShadow = true;
    expect(LevelMarkersSchema.safeParse(raw).success).toBe(false);
  });
});

describe("Phase 2 adoptLevel", () => {
  const legacy = createFixtureLegacyModules(markers);
  const adopted = adoptLevel(markers, legacy);

  it("keeps hotspot and camera node ID sets, targets and conditions exactly", () => {
    for (const zoneId of adopted.zoneIds) {
      const before = legacy[zoneId];
      const after = adopted.modules[zoneId];
      expect(after.hotspots.map((h) => h.hotspotId).sort()).toEqual(before.hotspots.map((h) => h.hotspotId).sort());
      expect(after.cameraNodes.map((n) => n.nodeId).sort()).toEqual(before.cameraNodes.map((n) => n.nodeId).sort());
      for (const hotspot of after.hotspots) {
        const source = before.hotspots.find((h) => h.hotspotId === hotspot.hotspotId)!;
        expect(JSON.stringify(hotspot.target)).toBe(JSON.stringify(source.target));
        expect(JSON.stringify(hotspot.condition)).toBe(JSON.stringify(source.condition));
      }
      for (const node of after.cameraNodes) {
        const source = before.cameraNodes.find((n) => n.nodeId === node.nodeId)!;
        expect(node.neighbors).toEqual(source.neighbors);
        expect(node.panBounds).toEqual(source.panBounds);
      }
    }
  });

  it("marker overrides win over the origin transform; others are origin-transformed", () => {
    for (const override of markers.hotspots) {
      const hotspot = adopted.modules[override.zoneId].hotspots.find((h) => h.hotspotId === override.hotspotId)!;
      expect(hotspot.position).toEqual(override.position);
      if (override.interactionRadiusMeters) expect(hotspot.interactionRadiusMeters).toBe(override.interactionRadiusMeters);
    }
    for (const zoneId of adopted.zoneIds) {
      const transition = adopted.modules[zoneId].hotspots.find((h) => h.hotspotId === fixtureTransitionHotspotId(zoneId))!;
      const source = legacy[zoneId].hotspots.find((h) => h.hotspotId === transition.hotspotId)!;
      expect(transition.position).toEqual(localToLevel(zoneMarker(zoneId).origin, source.position));
    }
    for (const override of markers.cameraNodes) {
      const node = adopted.modules[override.zoneId].cameraNodes.find((n) => n.nodeId === override.nodeId)!;
      expect(node.position).toEqual(override.position);
      expect(node.quaternion).toEqual(override.quaternion);
    }
  });

  it("maps same-level transition hotspots onto the door and records highlight nodes", () => {
    const door = markers.doors[0]!;
    expect(adopted.doorByHotspot[fixtureTransitionHotspotId(FIXTURE_ZONE_A)]).toBe(door.doorId);
    expect(adopted.doorByHotspot[fixtureTransitionHotspotId(FIXTURE_ZONE_B)]).toBe(door.doorId);
    for (const override of markers.hotspots) {
      expect(adopted.highlightNodes[override.hotspotId]).toEqual(override.highlightNodes ?? undefined);
    }
  });

  it("gives every hosted zone the whole level's navigation with its own spawn", () => {
    for (const zoneId of adopted.zoneIds) {
      const module = adopted.modules[zoneId];
      expect(module.level?.levelId).toBe(markers.levelId);
      expect(module.level?.navigation.supports).toHaveLength(markers.nav.supports.length);
      expect(module.walkBounds.spawn).toEqual([...zoneMarker(zoneId).spawn.position]);
      expect(module.level?.spawnYawRad).toBe(zoneMarker(zoneId).spawn.yawRad);
    }
  });

  it("applies quarter-turn yaw origins exactly (positions and orientations)", () => {
    expect(rotateQuarter([1, 0, 0], 1)).toEqual([0, 0, -1]);
    expect(rotateQuarter([0, 0, -1], 1)).toEqual([-1, 0, 0]);
    expect(rotateQuarter([1, 2, 3], 4)).toEqual([1, 2, 3]);
    const raw = fixtureClone();
    raw.zones[1]!.origin.yawQuarterTurns = 1;
    raw.hotspots = raw.hotspots.filter((entry) => entry.zoneId !== FIXTURE_ZONE_B);
    raw.cameraNodes = raw.cameraNodes.filter((entry) => entry.zoneId !== FIXTURE_ZONE_B);
    const turned = fixtureDefinition(raw).markers;
    const origin = turned.zones[1]!.origin;
    const synthetic = createFixtureLegacyModules(markers); // zone-local data authored at yaw 0
    const result = adoptLevel(turned, synthetic);
    const local = synthetic[FIXTURE_ZONE_B].hotspots[0]!.position;
    const expected = rotateQuarter(local, 1);
    expect(result.modules[FIXTURE_ZONE_B].hotspots[0]!.position).toEqual([
      expected[0] + origin.position[0],
      expected[1] + origin.position[1],
      expected[2] + origin.position[2],
    ]);
    expect(levelToLocal(origin, localToLevel(origin, [0.3, 1, -2]))).toEqual([0.3, 1, -2]);
    // A node looking down -Z locally looks down -X after one counter-clockwise quarter turn.
    const node = result.modules[FIXTURE_ZONE_B].cameraNodes[0]!;
    const forward = new Vector3(0, 0, -1).applyQuaternion(new Quaternion(...node.quaternion));
    expect(forward.x).toBeCloseTo(-1, 6);
    expect(forward.z).toBeCloseTo(0, 6);
    expect(localQuaternionToLevel(origin, [0, 0, 0, 1])[1]).toBeCloseTo(Math.SQRT1_2, 9);
  });

  it("rotates a directional anchor in a rotated zone, including when its position has an override", () => {
    const raw = fixtureClone();
    raw.zones[1]!.origin.yawQuarterTurns = 1;
    const turned = fixtureDefinition(raw).markers;
    const synthetic = createFixtureLegacyModules(markers);
    const source = synthetic[FIXTURE_ZONE_B];
    const original = source.hotspots[0]!;
    const facing = { normal: [0, 9, 2] as const, halfAngleDeg: 35 };
    const result = adoptLevel(turned, {
      ...synthetic,
      [FIXTURE_ZONE_B]: { ...source, hotspots: [{ ...original, facing }, ...source.hotspots.slice(1)] },
    });
    const adopted = result.modules[FIXTURE_ZONE_B].hotspots[0]!;
    expect(adopted.position).toEqual(turned.hotspots.find((h) => h.hotspotId === original.hotspotId)!.position);
    expect(adopted.facing).toEqual({ normal: [2, 9, 0], halfAngleDeg: 35 });
  });

  it("leaves every zone no registered level hosts exactly as authored", () => {
    const hosted = new Set(LEVELS.flatMap((level) => level.markers.zones.map((zone) => zone.zoneId)));
    for (const zoneId of ZONE_IDS) {
      if (hosted.has(zoneId)) expect(ZONE_SCENES[zoneId]?.level?.levelId).toBeDefined();
      else expect(ZONE_SCENES[zoneId]).toBe(LEGACY_ZONE_SCENES[zoneId]);
    }
  });
});

describe("Phase 2 level collision", () => {
  it("walks the stair chain end to end with the real capsule stepper", () => {
    const world = compileLevel();
    const start = placeAt(world, zoneMarker(FIXTURE_ZONE_A).spawn.position);
    const [foot, top] = stairRoute();
    const atTop = walk(world, start, [foot!, top!]);
    const landingY = Math.max(...markers.nav.supports.filter((s) => /stair_tread/.test(s.id)).map((s) => s.y));
    expect(atTop.feet.y).toBeCloseTo(landingY + DEFAULT_CAPSULE.skin, 4);
    expect(zoneAt(markers, [atTop.feet.x, atTop.feet.y, atTop.feet.z])).toBe(FIXTURE_ZONE_A);
  });

  it("blocks at the shut door, passes once it is open, and every recompile bumps the revision", () => {
    const shut = compileLevel();
    const route = stairRoute();
    const door = doorCentre();
    const beyond: readonly [number, number] = [door[0] + 1.2, door[2]];
    const stopped = walk(shut, placeAt(shut, zoneMarker(FIXTURE_ZONE_A).spawn.position), [...route, beyond]);
    expect(zoneAt(markers, [stopped.feet.x, stopped.feet.y, stopped.feet.z])).toBe(FIXTURE_ZONE_A);
    expect(stopped.feet.x).toBeLessThan(door[0]);

    const open = compileLevel(new Set([markers.doors[0]!.doorId]));
    expect(open.revision).toBeGreaterThan(shut.revision);
    expect(open.solids.length).toBe(shut.solids.length - 1);
    const through = walk(open, placeAt(open, zoneMarker(FIXTURE_ZONE_A).spawn.position), [...route, beyond]);
    expect(zoneAt(markers, [through.feet.x, through.feet.y, through.feet.z])).toBe(FIXTURE_ZONE_B);
  });
});

// ---------------------------------------------------------------------------------------

interface DriverHarness {
  readonly driver: LevelDriver<FixtureZoneId>;
  readonly controller: DualNavController;
  readonly authority: LevelZoneAuthority<FixtureZoneId> & { allow: boolean; zone: FixtureZoneId };
  readonly adopted: AdoptedLevel<FixtureZoneId>;
}

function harness(): DriverHarness {
  const adopted = adoptFixture();
  const module = adopted.modules[FIXTURE_ZONE_A];
  const controller = new DualNavController({
    zone: { ...module, hotspots: [] },
    initialMode: "free",
    embeddedNodePolicy: "trust-authored-shot",
  });
  const authority = {
    allow: true,
    zone: FIXTURE_ZONE_A as FixtureZoneId,
    canEnter: vi.fn(() => authority.allow),
    enterSeamless: vi.fn((zoneId: FixtureZoneId) => {
      if (!authority.allow) return false;
      controller.switchZoneSeamless({ ...adopted.modules[zoneId], hotspots: [] });
      authority.zone = zoneId;
      return true;
    }),
    hasVisited: vi.fn(() => false),
    blocked: vi.fn(),
    doorOpened: vi.fn(),
  };
  const driver = new LevelDriver<FixtureZoneId>(adopted, controller, authority, FIXTURE_ZONE_A);
  return { driver, controller, authority, adopted };
}

function teleport(controller: DualNavController, feet: Vec3): void {
  const result = controller.placeFeet(new Vector3(...feet));
  if (!result.ok) throw new Error(result.reason);
}

/** A walkable point inside zone B just past the door. */
function insideB(world: CollisionWorld): Vec3 {
  const door = doorCentre();
  const placed = placeAt(world, [door[0] + 1, door[1], door[2]]);
  return [placed.feet.x, placed.feet.y, placed.feet.z];
}

describe("Phase 2 doors and zone tracking", () => {
  it("debounces zone changes by 150 ms", () => {
    const tracker = new ZoneTracker(markers);
    const a = zoneMarker(FIXTURE_ZONE_A).spawn.position;
    const b = zoneMarker(FIXTURE_ZONE_B).spawn.position;
    expect(tracker.update(0, a, FIXTURE_ZONE_A)).toBeUndefined();
    expect(tracker.update(10, b, FIXTURE_ZONE_A)).toBeUndefined();
    expect(tracker.update(159, b, FIXTURE_ZONE_A)).toBeUndefined();
    expect(tracker.update(160, b, FIXTURE_ZONE_A)).toBe(FIXTURE_ZONE_B);
    // Stepping back before the debounce elapses cancels the candidate.
    expect(tracker.update(200, b, FIXTURE_ZONE_A)).toBeUndefined();
    expect(tracker.update(250, a, FIXTURE_ZONE_A)).toBeUndefined();
    expect(tracker.update(500, b, FIXTURE_ZONE_A)).toBeUndefined();
    expect(tracker.lastValid(FIXTURE_ZONE_A)).toEqual([...a]);
  });

  it("opens the door through its transition hotspot, animates, removes the solid with a recompile", () => {
    const { driver, controller, authority } = harness();
    const before = controller.collisionWorld!;
    const solids = before.solids.length;
    expect(doorPromptStore.getState().labels[fixtureTransitionHotspotId(FIXTURE_ZONE_A)]).toBe("Open");
    const result = driver.interact(fixtureTransitionHotspotId(FIXTURE_ZONE_A));
    expect(result?.kind).toBe("opening");
    expect(authority.doorOpened).toHaveBeenCalledTimes(1);
    expect(controller.collisionWorld).toBe(before); // still solid while the leaf swings
    driver.frame(0.3, 0, false);
    expect(levelSession(markers.levelId).getState().doorOpen[markers.doors[0]!.doorId]).toBeCloseTo(0.5, 5);
    driver.frame(0.31, 300, false);
    const after = controller.collisionWorld!;
    expect(after.revision).toBeGreaterThan(before.revision);
    expect(after.solids.length).toBe(solids - 1);
    expect(doorPromptStore.getState().labels[fixtureTransitionHotspotId(FIXTURE_ZONE_A)]).toBeUndefined();
    expect(driver.hidesHotspot(fixtureTransitionHotspotId(FIXTURE_ZONE_A), "free")).toBe(true);
    expect(driver.hidesHotspot(fixtureTransitionHotspotId(FIXTURE_ZONE_A), "classic")).toBe(false);
  });

  it("refused doors give the blocked feedback and stay shut", () => {
    const { driver, controller, authority } = harness();
    authority.allow = false;
    const revision = controller.collisionWorld!.revision;
    expect(driver.interact(fixtureTransitionHotspotId(FIXTURE_ZONE_A))?.kind).toBe("blocked");
    expect(authority.blocked).toHaveBeenCalledWith(FIXTURE_ZONE_B);
    driver.frame(1, 0, false);
    expect(controller.collisionWorld!.revision).toBe(revision);
    expect(driver.isDoorOpen(markers.doors[0]!.doorId)).toBe(false);
  });

  it("a seamless change keeps the body, the mode and the world (no respawn, no reload)", () => {
    const { driver, controller, authority } = harness();
    driver.interact(fixtureTransitionHotspotId(FIXTURE_ZONE_A));
    driver.settleDoors();
    const world = controller.collisionWorld!;
    const target = insideB(world);
    teleport(controller, target);
    const controllerRevision = controller.revision;
    driver.frame(0.016, 1000, true);
    driver.frame(0.016, 1100, true);
    expect(authority.enterSeamless).not.toHaveBeenCalled();
    driver.frame(0.016, 1160, true);
    expect(authority.enterSeamless).toHaveBeenCalledTimes(1);
    expect(controller.zoneId).toBe(FIXTURE_ZONE_B);
    expect(controller.revision).toBe(controllerRevision); // loadZone bumps this; a seamless swap does not
    expect(controller.state).toBe("free");
    expect(controller.collisionWorld).toBe(world);
    expect(controller.capsuleState!.feet.toArray()).toEqual(target);
    expect(driver.consumeSeamless(FIXTURE_ZONE_B)).toBe(true);
    expect(levelSession(markers.levelId).getState().zoneId).toBe(FIXTURE_ZONE_B);
  });

  it("a refused zone change pushes the player back to the last valid position", () => {
    const { driver, controller, authority } = harness();
    driver.interact(fixtureTransitionHotspotId(FIXTURE_ZONE_A));
    driver.settleDoors();
    const world = controller.collisionWorld!;
    const landing = controller.capsuleState!.feet.toArray() as unknown as Vec3;
    driver.frame(0.016, 0, true); // records the spawn as the last valid zone-A position
    authority.allow = false;
    teleport(controller, insideB(world));
    driver.frame(0.016, 100, true);
    driver.frame(0.016, 300, true);
    expect(authority.enterSeamless).toHaveBeenCalledTimes(1);
    expect(driver.pushBackCount).toBe(1);
    expect(controller.zoneId).toBe(FIXTURE_ZONE_A);
    const feet = controller.capsuleState!.feet;
    expect(zoneAt(markers, [feet.x, feet.y, feet.z])).toBe(FIXTURE_ZONE_A);
    expect(feet.distanceTo(new Vector3(...landing))).toBeLessThan(1e-6);
  });

  it("re-derives door state on load: doors between visited, enterable zones auto-open", () => {
    const { driver, authority, controller } = harness();
    vi.mocked(authority.hasVisited).mockReturnValue(true);
    const before = controller.collisionWorld!.revision;
    driver.enter(FIXTURE_ZONE_A);
    expect(driver.isDoorOpen(markers.doors[0]!.doorId)).toBe(true);
    expect(controller.collisionWorld!.revision).toBeGreaterThan(before);
  });

  it("pulses highlight nodes only for the targeted hotspot", () => {
    const { driver } = harness();
    const override = markers.hotspots[0]!;
    driver.setFocus(override.hotspotId);
    expect(levelSession(markers.levelId).getState().highlightNodes).toEqual(override.highlightNodes);
    driver.setFocus(undefined);
    expect(levelSession(markers.levelId).getState().highlightNodes).toEqual([]);
  });

  it("store travelTo seamless: no fade transition, still commits and gates", () => {
    const store = createGameStore({ services: { storage: createMemorySaveStorage(), playtestStorage: createMemorySaveStorage() } });
    store.getState().newCase("amateur");
    const from = store.getState().progress.zoneId;
    const target = ZONE_IDS.find(
      (zoneId) => zoneId !== from && CANONICAL_ZONES[zoneId].landmarkId === CANONICAL_ZONES[from].landmarkId
        && canEnterZone(store.getState().progress, zoneId).ok,
    )!;
    expect(target).toBeDefined();
    expect(store.getState().travelTo(target, undefined, { seamless: true })).toBe(true);
    expect(store.getState().progress.zoneId).toBe(target);
    expect(store.getState().transition).toBeNull();
    expect(store.getState().travelTo(from)).toBe(true);
    expect(store.getState().transition?.kind).toBe("walk");
    const refused = ZONE_IDS.find((zoneId) => !canEnterZone(store.getState().progress, zoneId).ok)!;
    const toasts = store.getState().toasts.length;
    expect(store.getState().travelTo(refused, undefined, { seamless: true })).toBe(false);
    expect(store.getState().toasts.length).toBe(toasts);
  });
});

describe("Phase 2 chunk visibility", () => {
  const raw = fixtureClone();
  // Make the study chunk private to zone B so Mobile/Laptop culling is observable.
  const study = raw.chunks.find((chunk) => chunk.visibleFromZones.length > 0 && chunk.chunkId !== raw.chunks[0]!.chunkId) ?? raw.chunks[0]!;
  study.visibleFromZones = [FIXTURE_ZONE_B];
  const culled = fixtureDefinition(raw).markers as LevelMarkers<FixtureZoneId>;

  it("culls chunks not visible from the current zone across Mobile, Laptop and Ultra", () => {
    const all = new Set(culled.chunks.map((chunk) => chunk.chunkId));
    expect(visibleChunkIds(culled, null, "ultra")).toEqual(all);
    for (const tier of ["mobile", "laptop", "ultra"] as const) {
      expect(visibleChunkIds(culled, FIXTURE_ZONE_A, tier).has(study.chunkId)).toBe(false);
      expect(visibleChunkIds(culled, FIXTURE_ZONE_B, tier).has(study.chunkId)).toBe(true);
    }
    const node = study.nodes.find((name) => !culled.tierNodes.laptopOnly.includes(name) && !culled.tierNodes.ultraOnly.includes(name))!;
    expect(isNodeVisible(culled, node, FIXTURE_ZONE_A, "laptop")).toBe(false);
    expect(isNodeVisible(culled, node, FIXTURE_ZONE_A, "ultra")).toBe(false);
    expect(isNodeVisible(culled, node, FIXTURE_ZONE_B, "ultra")).toBe(true);
  });

  it("tier nodes hide below their tier", () => {
    for (const node of markers.tierNodes.laptopOnly) {
      expect(isNodeVisible(markers, node, FIXTURE_ZONE_A, "mobile")).toBe(false);
    }
    for (const node of markers.tierNodes.ultraOnly) {
      expect(isNodeVisible(markers, node, FIXTURE_ZONE_A, "laptop")).toBe(false);
      expect(isNodeVisible(markers, node, null, "ultra")).toBe(true);
    }
  });

  it("per-zone GPU descriptors sum the visible chunks and cap lights per tier", () => {
    const gpuA = levelZoneGpu(culled, FIXTURE_ZONE_A);
    const gpuB = levelZoneGpu(culled, FIXTURE_ZONE_B);
    expect(gpuA.laptop.nonInstancedTriangles).toBeLessThan(gpuB.laptop.nonInstancedTriangles + study.stats.laptop.triangles + 1);
    expect(gpuA.laptop.nonInstancedTriangles).toBe(culled.stats.laptop.triangles - study.stats.laptop.triangles);
    expect(gpuA.ultra.nonInstancedTriangles).toBe(culled.stats.ultra.triangles - study.stats.ultra.triangles);
    expect(gpuA.mobile.pointLights.length).toBeLessThanOrEqual(2);
    expect(gpuA.mobile.shadowCasterCount).toBe(0);
    for (const tier of ["mobile", "laptop", "ultra"] as const) {
      for (const light of gpuB[tier].pointLights) {
        expect(light.castShadow).toBe(false);
        expect(light.maxDistanceMeters).toBeLessThanOrEqual(6);
      }
    }
  });
});

describe("Phase 2 save pose space", () => {
  const zoneB = zoneMarker(FIXTURE_ZONE_B);
  const world = compileLevel();
  const valid = insideB(compileLevel(new Set([markers.doors[0]!.doorId])));
  const support = findSupport(world, valid[0], valid[1], valid[2])!;

  it("transforms legacy zone-local poses by the origin, then validates them", () => {
    const local = levelToLocal(zoneB.origin, valid);
    const migrated = migrateLevelPose(markers, {
      zoneId: FIXTURE_ZONE_B, mode: "free", pan: { yaw: 0, pitch: 0 }, feet: local, yaw: 0.25, pitch: 0.1,
    }, world);
    expect(migrated.outcome).toBe("transformed");
    expect(migrated.snapshot.poseSpace).toBe("level");
    expect(migrated.snapshot.feet![0]).toBeCloseTo(valid[0], 9);
    expect(migrated.snapshot.feet![1]).toBeCloseTo(valid[1], 9);
    expect(migrated.snapshot.yaw).toBeCloseTo(0.25 + (zoneB.origin.yawQuarterTurns * Math.PI) / 2, 9);
    expect(support).toBeDefined();
  });

  it("keeps level-space poses and falls back to the spawn when off-support or outside the zone", () => {
    const kept = migrateLevelPose(markers, {
      zoneId: FIXTURE_ZONE_B, mode: "free", pan: { yaw: 0, pitch: 0 }, feet: valid, yaw: 1, pitch: 0, poseSpace: "level",
    }, world);
    expect(kept.outcome).toBe("unchanged");
    expect(kept.snapshot.feet).toEqual(valid);
    // A zone-A pose saved under zone B (wrong volume) falls back to B's spawn.
    const wrong = migrateLevelPose(markers, {
      zoneId: FIXTURE_ZONE_B, mode: "free", pan: { yaw: 0, pitch: 0 },
      feet: [...zoneMarker(FIXTURE_ZONE_A).spawn.position], yaw: 0, pitch: 0, poseSpace: "level",
    }, world);
    expect(wrong.outcome).toBe("spawn_fallback");
    expect(wrong.snapshot.feet![0]).toBe(zoneB.spawn.position[0]);
    expect(wrong.snapshot.yaw).toBe(zoneB.spawn.yawRad);
    // Classic snapshots carry node ids, which adoption never changes.
    const classic = migrateLevelPose(markers, { zoneId: FIXTURE_ZONE_B, mode: "classic", nodeId: "x", pan: { yaw: 0, pitch: 0 }, yaw: 0, pitch: 0 });
    expect(classic.snapshot.nodeId).toBe("x");
  });
});

describe("Phase 2 glb material mapping", () => {
  it("parses placeholder names", () => {
    expect(parseLevelMaterialName("pbr:varnishedWood")).toEqual({ kind: "pbr", surface: "varnishedWood" });
    expect(parseLevelMaterialName("pbr:rug:4A1F1A")).toEqual({ kind: "pbr", surface: "rug", tint: "#4a1f1a" });
    expect(parseLevelMaterialName("glass")).toEqual({ kind: "glass" });
    expect(parseLevelMaterialName("emissive:ffd9a0")).toEqual({ kind: "emissive", color: "#ffd9a0" });
    expect(parseLevelMaterialName("pbr:marble").kind).toBe("unknown");
    expect(parseLevelMaterialName("pbr:rug:zzz").kind).toBe("unknown");
    expect(parseLevelMaterialName("Material.001").kind).toBe("unknown");
  });

  it("resolves to the shared library, glass and bloom-bright emissive", () => {
    expect(resolveLevelMaterial({ kind: "pbr", surface: "brass" }, "laptop")).toBe(getPbrMaterial("brass", "laptop"));
    expect(resolveLevelMaterial({ kind: "pbr", surface: "rug", tint: "#4a1f1a" }, "mobile")).toBe(
      getPbrMaterial("rug", "mobile", { color: "#4a1f1a" }),
    );
    expect(getGlassMaterial("laptop").transparent).toBe(true);
    expect(getEmissiveMaterial("#ffd9a0").emissiveIntensity).toBeGreaterThan(1);
  });

  it("swaps materials in place, re-resolves on a tier change and leaves unknown names alone", () => {
    const root = new Group();
    const named = (name: string) => Object.assign(new MeshStandardMaterial(), { name });
    const wood = new Mesh(new BoxGeometry(), named("pbr:woodFloor"));
    const odd = new Mesh(new BoxGeometry(), named("mystery"));
    const authoredOdd = odd.material;
    root.add(wood, odd);
    expect(applyLevelMaterials(root, "mobile")).toEqual(["mystery"]);
    expect(wood.material).toBe(getPbrMaterial("woodFloor", "mobile"));
    expect(odd.material).toBe(authoredOdd);
    applyLevelMaterials(root, "ultra");
    expect(wood.material).toBe(getPbrMaterial("woodFloor", "ultra"));
  });

  it("every material in the fixture markers' glb namespace parses (spot check via node names)", () => {
    for (const chunk of markers.chunks) {
      for (const node of chunk.nodes.filter((name) => name.startsWith("STATIC_"))) {
        const suffix = node.replace(/^STATIC_(?:[a-z0-9]+_)?(?:mobile|laptop|ultra)_/, "");
        const name = suffix.startsWith("pbr_") ? suffix.replace(/^pbr_([a-zA-Z]+)(?:_([0-9a-f]{6}))?$/, (_m, k, t) => (t ? `pbr:${k}:${t}` : `pbr:${k}`))
          : suffix.startsWith("emissive_") ? suffix.replace("emissive_", "emissive:") : suffix;
        expect(parseLevelMaterialName(name).kind, node).not.toBe("unknown");
      }
    }
  });
});

describe("Phase 2 verify:levels checks", () => {
  const glb = {
    nodeNames: [...new Set([
      ...markers.chunks.flatMap((chunk) => chunk.nodes),
      ...markers.doors.map((door) => door.nodeName),
      ...markers.tierNodes.laptopOnly,
      ...markers.tierNodes.ultraOnly,
    ])],
    rootMeshNodes: markers.chunks.flatMap((chunk) => chunk.nodes),
    materialNames: ["pbr:plaster", "glass", "emissive:ffd9a0"],
  };
  const run = (raw: unknown) => {
    const def = fixtureDefinition(raw);
    const legacy = createFixtureLegacyModules(def.markers);
    const budgets = loadZoneGraphicsBudgets().zones;
    return verifyLevel<FixtureZoneId>({
      raw,
      markers: def.markers,
      legacy,
      adopted: adoptLevel(def.markers, legacy),
      budgetFor: () => strictestBudget(budgets),
      glb,
    });
  };

  it("passes on the fixture", () => {
    expect(run(rawFixture).errors).toEqual([]);
  });

  it("catches overlapping volumes, a missing door solid and unknown glb nodes", () => {
    const raw = fixtureClone();
    (raw.zones[1]!.volumes[0]!.min as number[])[0] = raw.zones[1]!.volumes[0]!.min[0]! - 1;
    expect(run(raw).errors.some((error) => /overlap/.test(error))).toBe(true);
    const leaky = fixtureClone();
    leaky.nav.solids = leaky.nav.solids.filter((solid) => solid.id !== leaky.doors[0]!.solidId);
    expect(run(leaky).errors.some((error) => /without a door/.test(error))).toBe(true);
    const renamed = fixtureClone();
    renamed.doors[0]!.nodeName = "DOOR_missing";
    expect(run(renamed).errors.some((error) => /DOOR_missing/.test(error))).toBe(true);
  });
});
