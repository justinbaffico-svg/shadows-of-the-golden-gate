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
import { computeLevelVisibility, visibleChunkIds } from "../src/levels/chunks.js";
import { levelNavigation } from "../src/levels/navigation.js";
import { LEVELS, LEVEL_ATMOSPHERES, LEVEL_VISIBILITY } from "../src/levels/registry.js";
import { zoneAt } from "../src/levels/space.js";
import type { LevelMarkers } from "../src/levels/types.js";
import { ADOPTED_LEVELS, ZONE_SCENES } from "../src/scenes/index.js";
import { LEGACY_ZONE_SCENES } from "../src/scenes/legacy.js";
import { LANDS_END_WATER } from "../src/scenes/loc5_cliff_house/lands_end_level_props.js";
import { createGameStore } from "../src/state/game-store.js";
import { canEnterZone, conditionMet, createInitialProgress, setFlags } from "../src/state/progression.js";
import { PLAYTEST_CASES } from "../src/state/playtest-cases.js";
import { createMemorySaveStorage } from "../src/state/save.js";
import { STORY_INDEX } from "../src/state/story-data.js";

/**
 * Phase 4: `level_5a_lands_end` hosts zones 5a1 (terrace), 5a2 (Sutro Baths ruins) and 5a3 (basalt sea
 * cave). Structure and invariants only (no exact coordinates), so a level rebuild does not break these.
 */

const LEVEL_ID = "level_5a_lands_end";
const definition = LEVELS.find((level) => level.levelId === LEVEL_ID)!;
const markers = definition.markers as LevelMarkers<ZoneId>;
const adopted = ADOPTED_LEVELS[LEVEL_ID]!;
const ZONES: readonly ZoneId[] = ["zone_5a1_lands_end_terrace", "zone_5a2_sutro_baths_ruins", "zone_5a3_basalt_sea_cave"];
const NOOP_HUD = { moveFocus: () => false, activate: () => false, clickAction: () => false, cursorTargets: () => [] };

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

describe("Phase 4 Lands End: registration and adoption", () => {
  it("hosts exactly the three present-day Lands End zones; the 1907 zones stay legacy", () => {
    expect([...adopted.zoneIds].sort()).toEqual([...ZONES].sort());
    for (const zoneId of ZONES) expect(ZONE_SCENES[zoneId]?.level?.levelId).toBe(LEVEL_ID);
    for (const zoneId of ["zone_5b1_1907_ocean_parlor", "zone_5b2_1907_camera_obscura", "zone_5b3_1907_edison_dynamo"] as const) {
      expect(ZONE_SCENES[zoneId]?.level?.levelId).not.toBe(LEVEL_ID);
    }
    expect(LEVEL_ATMOSPHERES[LEVEL_ID]?.exterior?.backdropPreset).toBe("pacificFromLandsEnd");
  });

  it("keeps hotspot and camera-node ID sets, targets and conditions of every hosted zone", () => {
    for (const zoneId of ZONES) {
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

  it("drives the in-level transitions by doors; the mansion transit and the 1907 flashback stay plain hotspots", () => {
    for (const zoneId of ZONES) {
      for (const hotspot of LEGACY_ZONE_SCENES[zoneId]!.hotspots) {
        if (hotspot.target.kind !== "transition") continue;
        const doorId = adopted.doorByHotspot[hotspot.hotspotId];
        if (!ZONES.includes(hotspot.target.targetZoneId)) {
          expect(doorId, hotspot.hotspotId).toBeUndefined();
          continue;
        }
        expect(doorId, hotspot.hotspotId).toBeDefined();
        const door = markers.doors.find((entry) => entry.doorId === doorId)!;
        expect([door.fromZoneId, door.toZoneId].sort()).toEqual([zoneId, hotspot.target.targetZoneId].sort());
      }
    }
    expect(adopted.doorByHotspot.hotspot_5a3_flashback_to_1907_parlor).toBeUndefined();
    expect(adopted.doorByHotspot.hotspot_5a1_transit_to_mansion).toBeUndefined();
  });

  it("gives every hosted zone a Props component and its GPU cost, including the water planes", () => {
    for (const zoneId of ZONES) {
      expect(LEGACY_ZONE_SCENES[zoneId]!.Props).toBeTypeOf("function");
      expect(LEGACY_ZONE_SCENES[zoneId]!.propsGpu?.mobile.nonInstancedDrawCalls).toBeGreaterThanOrEqual(3);
    }
    // the basins drain below the flooded level, both under the deck top and above the basin floor
    expect(LANDS_END_WATER.baths.drained).toBeLessThan(LANDS_END_WATER.baths.flooded);
    expect(LANDS_END_WATER.baths.flooded).toBeLessThan(0);
    expect(LANDS_END_WATER.ocean.position[1]).toBeLessThan(LANDS_END_WATER.baths.drained);
  });

  it("is several times the old footprint (more than 4,000 m2 of walkable supports, D10; the old zones had about 630)", () => {
    const area = markers.nav.supports.reduce((sum, s) => sum + (s.maxXZ[0] - s.minXZ[0]) * (s.maxXZ[1] - s.minXZ[1]), 0);
    expect(area).toBeGreaterThan(4000);
  });
});

describe("Phase 4 Lands End: collision", () => {
  const world = compile(new Set(markers.doors.map((door) => door.doorId)));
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
    const start = standOn(world, below[0], treads[0]!.y - 0.18, below[1]);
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

  it("walks the whole descent from the terrace to the baths deck with the gate open", () => {
    const flights = ["f1", "f2", "f3", "f4", "f5"].map((name) => [...stairs.get(name)!].sort((a, b) => b.y - a.y));
    const centre = (t: { minXZ: readonly [number, number]; maxXZ: readonly [number, number] }) =>
      [(t.minXZ[0] + t.maxXZ[0]) / 2, (t.minXZ[1] + t.maxXZ[1]) / 2] as const;
    const terrace = markers.zones.find((zone) => zone.zoneId === "zone_5a1_lands_end_terrace")!.spawn.position;
    let state = standOn(world, terrace[0], terrace[1], terrace[2]);
    const route: (readonly [number, number])[] = [];
    const sill = markers.nav.supports.find((s) => s.id === "gate_sill_5a1")!;
    route.push(centre(sill));
    for (const treads of flights) {
      route.push(centre(treads[0]!), centre(treads[treads.length - 1]!));
    }
    const lastTread = flights[4]![flights[4]!.length - 1]!;
    const [lx, lz] = centre(lastTread);
    route.push([lx, lz - 0.9]);
    state = walk(world, state, route);
    expect(state.feet.y).toBeCloseTo(DEFAULT_CAPSULE.skin, 3);
    expect(zoneAt(markers, [state.feet.x, state.feet.y, state.feet.z])).toBe("zone_5a2_sutro_baths_ruins");
  });
});

/** Blender level metres (x north, y west, z up) to the three.js frame of the markers: (x, z, -y). */
const B = (x: number, y: number, z: number): [number, number, number] => [x, z, -y];

describe("Phase 4 Lands End: the L5a look slice's new ground (coast trail, tide-pool bench, ruin terrace)", () => {
  const world = compile(new Set(markers.doors.map((door) => door.doorId)));
  const supportUnder = (feet: { x: number; y: number; z: number }) =>
    markers.nav.supports.find(
      (s) => feet.x >= s.minXZ[0] - 0.3 && feet.x <= s.maxXZ[0] + 0.3 && feet.z >= s.minXZ[1] - 0.3 && feet.z <= s.maxXZ[1] + 0.3 && Math.abs(s.y - feet.y) < 0.25,
    );
  const at = (x: number, y: number, zBlender: number) => {
    const [tx, ty, tz] = B(x, y, zBlender);
    return standOn(world, tx, ty, tz);
  };
  const route = (pts: readonly (readonly [number, number])[]) => pts.map(([x, y]) => [x, -y] as const);

  it("walks the coast trail loop: down the west flight, past both overlooks, back up the east flight to the lawn", () => {
    let state = at(-53.0, 5.5, 12.0);                                  // meadow, inside the west gap
    state = walk(world, state, route([[-53.0, 8.0], [-53.0, 13.4], [-53.0, 14.2], [-53.0, 18.0], [-53.0, 14.2], [-30.0, 14.2]]));
    expect(state.feet.y).toBeCloseTo(9.48, 1);                          // on the trail (west overlook and back)
    state = walk(world, state, route([[-37.0, 14.2], [-37.0, 18.0], [-37.0, 14.2], [-23.0, 14.2], [-23.0, 12.6]]));
    expect(state.feet.y).toBeGreaterThan(9.6);                          // climbing the east flight
    state = walk(world, state, route([[-23.0, 8.0], [-23.0, 5.5]]));
    expect(state.feet.y).toBeCloseTo(12.0, 1);                          // back on the lawn
    expect(zoneAt(markers, [state.feet.x, state.feet.y, state.feet.z])).toBe("zone_5a1_lands_end_terrace");
  });

  it("walks the shore loop: breach steps, shelf A, apron, terrace, cove, cove steps, deck", () => {
    let state = at(16.0, 33.0, 0.0);                                    // baths deck above the breach
    state = walk(world, state, route([[16.0, 35.3], [16.0, 37.2], [11.0, 37.3], [9.3, 37.3], [7.0, 37.0], [1.5, 36.0], [1.5, 34.2]]));
    expect(state.feet.y).toBeGreaterThan(-1.2);                         // on the terrace steps
    state = walk(world, state, route([[1.5, 32.0], [6.0, 30.0], [10.5, 28.7], [12.4, 28.7], [14.8, 28.7], [16.0, 33.0]]));
    expect(state.feet.y).toBeCloseTo(0.0, 1);                           // back on the deck
    expect(zoneAt(markers, [state.feet.x, state.feet.y, state.feet.z])).toBe("zone_5a2_sutro_baths_ruins");
  });

  it("walks the tide-pool bench round the end of the intake pipe, from shelf C to shelf D", () => {
    let state = at(24.0, 43.0, -1.62);
    state = walk(world, state, route([[24.0, 46.5], [24.0, 52.0], [35.0, 52.0], [37.5, 51.5], [37.5, 41.5]]));
    expect(state.feet.y).toBeCloseTo(-1.62, 1);
    expect(state.feet.x).toBeGreaterThan(36.0);                         // east of the pipe
    expect(state.feet.z).toBeGreaterThan(-42.0);                        // far end of shelf D (y 41.5)
    expect(supportUnder(state.feet)).toBeDefined();
  });

  // (feet start x, y, z) and the outward push, Blender metres: 14 points on the new outer edges, pushed 6 m outward
  const EDGES: readonly (readonly [string, number, number, number, number, number])[] = [
    ["west overlook, west side", -55.5, 18.0, 9.48, -1, 0],
    ["west overlook, sea side", -53.0, 19.9, 9.48, 0, 1],
    ["middle overlook, sea side", -37.0, 19.9, 9.48, 0, 1],
    ["trail, between the overlooks", -46.0, 14.9, 9.48, 0, 1],
    ["trail, east of the overlooks", -28.0, 14.9, 9.48, 0, 1],
    ["trail, west end", -55.6, 14.2, 9.48, -1, 0],
    ["trail, east end", -22.4, 14.2, 9.48, 1, 0],
    ["shelf C, sea edge west", 20.0, 52.5, -1.62, 0, 1],
    ["shelf C, sea edge east", 31.0, 52.5, -1.62, 0, 1],
    ["shelf C, west edge", 10.6, 50.0, -1.62, -1, 0],
    ["shelf D, east edge", 42.4, 48.0, -1.62, 1, 0],
    ["shelf D, south edge", 39.5, 40.5, -1.62, 0, -1],
    ["ruin terrace, west edge", -8.2, 32.5, -0.9, -1, 0],
    ["ruin apron, sea edge", 4.0, 37.8, -1.62, 0, 1],
  ];
  it.each(EDGES)("cannot walk off the edge at %s (6 m outward stays on a support of the same zone)", (_name, x, y, z, dx, dy) => {
    const start = at(x, y, z);
    const zone = zoneAt(markers, [start.feet.x, start.feet.y, start.feet.z]);
    const end = walk(world, start, route([[x + dx * 6, y + dy * 6]]));
    expect(isFeetValid(world, end.feet)).toBe(true);
    expect(supportUnder(end.feet), "feet stay on a support").toBeDefined();
    expect(zoneAt(markers, [end.feet.x, end.feet.y, end.feet.z])).toBe(zone);
    expect(Math.hypot(end.feet.x - start.feet.x, end.feet.z - start.feet.z)).toBeLessThan(3.0);
  });
});

describe("Phase 4 Lands End: chunk visibility", () => {
  const config = LEVEL_VISIBILITY[LEVEL_ID] ?? {};

  it("the clifftop sees the coast and the portal but not the cave interior; the cave does not draw the coast", () => {
    const terrace = visibleChunkIds(markers, "zone_5a1_lands_end_terrace", "mobile", 13.6, config);
    expect(terrace.has("coast") && terrace.has("tunnel")).toBe(true);
    expect(terrace.has("cave")).toBe(false);
    const cave = visibleChunkIds(markers, "zone_5a3_basalt_sea_cave", "mobile", 1.3, config);
    expect(cave.has("cave") && cave.has("tunnel")).toBe(true);
    expect(cave.has("coast")).toBe(false);
  });

  it("gates the coast peek from the open flood door on Laptop by the tier budget", () => {
    const door = markers.doors.find((entry) => entry.doorId === "cave_flood_door")!;
    const solid = markers.nav.solids.find((entry) => entry.id === door.solidId)!;
    const eye = [solid.max[0] + 1.0, -0.36 + 1.62, (solid.min[2] + solid.max[2]) / 2] as const;
    const budget = loadZoneGraphicsBudgets().zones.find((zone) => zone.zoneId === "zone_5a3_basalt_sea_cave")!;
    const laptop = computeLevelVisibility({
      markers, config, zoneId: "zone_5a3_basalt_sea_cave", tier: "laptop", eye, doorOpen: { [door.doorId]: 1 },
      budget: budget.tiers.laptop, propsGpuFor: (zoneId) => LEGACY_ZONE_SCENES[zoneId]?.propsGpu,
    });
    // The peek is budget-gated at runtime (chunks.ts): the coast chunk is drawn from the open door only while the
    // cave's Laptop budget (115,000) holds the coast, cave and tunnel chunks, the standees and every zone's props. With the S3 outdoor kit
    // (rock shells, trees, tufts) the coast chunk alone is over that, so the gate must refuse it and stay within budget.
    const cost = (ids: readonly string[]) => markers.chunks.filter((c) => ids.includes(c.chunkId)).reduce((sum, c) => sum + c.stats.laptop.triangles, 0);
    const withCoast = cost([...new Set([...laptop.chunks, "coast"])]);
    expect(laptop.chunks.has("coast")).toBe(withCoast + 3000 <= budget.tiers.laptop.maxVisibleTriangles);
    expect(cost([...laptop.chunks])).toBeLessThanOrEqual(budget.tiers.laptop.maxVisibleTriangles);
  });
});

// ---------------------------------------------------------------------------------------

function makeRuntime() {
  const store = createGameStore({ services: { storage: createMemorySaveStorage(), playtestStorage: createMemorySaveStorage() } });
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

describe("Phase 4 Lands End: doors against the story", () => {
  const verdict = (progress: ReturnType<typeof createInitialProgress>, doorId: string, side: ZoneId) => {
    const door = markers.doors.find((entry) => entry.doorId === doorId)!;
    const target = door.fromZoneId === side ? door.toZoneId : door.fromZoneId;
    const hotspot = ZONE_SCENES[side]!.hotspots.find((h) => h.hotspotId === sideHotspot(doorId, side))!;
    return canEnterZone(progress, target).ok && conditionMet(progress, hotspot.condition);
  };

  it("the stairhead gate is free; the cave's flood door holds until puzzle 17 drains the basins", () => {
    const fresh = createInitialProgress("amateur");
    expect(verdict(fresh, "stairhead_gate", "zone_5a1_lands_end_terrace")).toBe(true);
    expect(verdict(fresh, "cave_flood_door", "zone_5a2_sutro_baths_ruins")).toBe(false);
    const flag = "passage_5a3_point_lobos_cave_open";
    expect(STORY_INDEX.dag.nodes.some((node) => (node as { setsFlags?: readonly string[] }).setsFlags?.includes(flag as never))).toBe(true);
    const drained = setFlags(fresh, [flag as never]).progress;
    expect(verdict(drained, "cave_flood_door", "zone_5a2_sutro_baths_ruins")).toBe(true);
  });

  it("loads the Cliff House test case in the level, both navigation modes, on its camera node", () => {
    const testCase = PLAYTEST_CASES.find((entry) => entry.id === "cliff-house")!;
    for (const navMode of ["classic", "free"] as const) {
      const { store, runtime, frame } = makeRuntime();
      expect(store.getState().loadPlaytest("cliff-house", "amateur", navMode)).toBe(true);
      frame(30);
      expect(store.getState().progress.zoneId).toBe("zone_5a1_lands_end_terrace");
      expect(runtime.level?.levelId).toBe(LEVEL_ID);
      if (navMode === "classic") expect(runtime.controller.currentNodeId).toBe(testCase.cameraNode);
      else expect(isFeetValid(runtime.controller.collisionWorld!, runtime.controller.capsuleState!.feet)).toBe(true);
      // through the engine: the gate opens, the cave door refuses before the sluices are solved
      expect(runtime.level!.interact(sideHotspot("stairhead_gate", "zone_5a1_lands_end_terrace"))?.kind).toBe("opening");
      expect(runtime.level!.interact(sideHotspot("cave_flood_door", "zone_5a2_sutro_baths_ruins"))?.kind).toBe("blocked");
      runtime.dispose();
    }
  });
});

describe("Phase 4 Lands End: camera nodes and cinematics", () => {
  const world = compile(new Set());

  it("puts every camera node in open air inside its own zone", () => {
    for (const zoneId of ZONES) {
      for (const node of ZONE_SCENES[zoneId]!.cameraNodes) {
        const [x, y, z] = node.position;
        const inside = world.solids.some((s) => x > s.minX && x < s.maxX && y > s.minY && y < s.maxY && z > s.minZ && z < s.maxZ);
        expect(inside, node.nodeId).toBe(false);
        expect(zoneAt(markers, [x, y - 1.5, z]), node.nodeId).toBe(zoneId);
      }
    }
  });

  it("keeps the chest and stereoscope prop names the C3 / C4 cinematics drive", async () => {
    const source = await import("node:fs").then((fs) => fs.readFileSync(new URL("../src/scenes/loc5_cliff_house/lands_end_level_props.tsx", import.meta.url), "utf8"));
    expect(source).toContain('name="prop-copper_dispatch_chest"');
    expect(source).toContain('name="prop-brass_stereoscope"');
  });
});
