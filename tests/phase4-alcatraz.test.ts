import { PerspectiveCamera, Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { ZoneId } from "../src/contracts/zones.js";
import { advanceCapsule } from "../src/engine/collision/capsule.js";
import { nearestSafeFeet } from "../src/engine/collision/placement.js";
import { DEFAULT_CAPSULE, type CapsuleState, type CollisionWorld } from "../src/engine/collision/types.js";
import { compileCollisionWorld, isFeetValid } from "../src/engine/collision/world.js";
import { InputManager } from "../src/engine/input/index.js";
import { EngineRuntime } from "../src/engine/runtime/EngineRuntime.js";
import { resolveAtmosphere } from "../src/levels/atmosphere.js";
import { NIGHT_FLOOR } from "../src/levels/atmospheres/shared.js";
import { visibleChunkIds } from "../src/levels/chunks.js";
import { levelNavigation } from "../src/levels/navigation.js";
import { LEVELS, LEVEL_ATMOSPHERES, LEVEL_VISIBILITY } from "../src/levels/registry.js";
import { zoneAt } from "../src/levels/space.js";
import type { LevelMarkers } from "../src/levels/types.js";
import { ADOPTED_LEVELS, ZONE_SCENES } from "../src/scenes/index.js";
import { LEGACY_ZONE_SCENES } from "../src/scenes/legacy.js";
import { ALCATRAZ_PANORAMA, CITADEL_WATER } from "../src/scenes/loc7_alcatraz/alcatraz_level_props.js";
import { createGameStore } from "../src/state/game-store.js";
import { canEnterZone, conditionMet, createInitialProgress, setFlags } from "../src/state/progression.js";
import { PLAYTEST_CASES } from "../src/state/playtest-cases.js";
import { createMemorySaveStorage } from "../src/state/save.js";
import { STORY_INDEX } from "../src/state/story-data.js";

/**
 * Phase 4: `level_7_alcatraz` hosts zones 7a (dock, powerhouse, island road), 7b (cellhouse Broadway) and
 * 7c (the 1859 citadel under it). Structure and invariants only (no exact coordinates), so a rebuild does
 * not break these.
 */

const LEVEL_ID = "level_7_alcatraz";
const definition = LEVELS.find((level) => level.levelId === LEVEL_ID)!;
const markers = definition.markers as LevelMarkers<ZoneId>;
const adopted = ADOPTED_LEVELS[LEVEL_ID]!;
const ZA = "zone_7a_alcatraz_powerhouse";
const ZB = "zone_7b_cellhouse_broadway";
const ZC = "zone_7c_brick_citadel_vault";
const ZONES: readonly ZoneId[] = [ZA, ZB, ZC];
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
    for (let tick = 0; tick < 120 * 40; tick += 1) {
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

type Support = LevelMarkers<ZoneId>["nav"]["supports"][number];
const centre = (s: Support) => [(s.minXZ[0] + s.maxXZ[0]) / 2, (s.minXZ[1] + s.maxXZ[1]) / 2] as const;
const support = (id: string) => markers.nav.supports.find((s) => s.id === id)!;

describe("Phase 4 Alcatraz: registration and adoption", () => {
  it("hosts exactly the three Alcatraz zones with the bay as level water and the island's own panorama", () => {
    expect([...adopted.zoneIds].sort()).toEqual([...ZONES].sort());
    for (const zoneId of ZONES) expect(ZONE_SCENES[zoneId]?.level?.levelId).toBe(LEVEL_ID);
    const exterior = LEVEL_ATMOSPHERES[LEVEL_ID]?.exterior;
    expect(exterior?.water?.y).toBeLessThan(0);
    // the shared presets all show Alcatraz itself: the island draws its own (city, both bridges, Marin)
    expect(exterior?.backdropPreset).toBeUndefined();
    expect(ALCATRAZ_PANORAMA.filter((layer) => layer.kind === "bridge")).toHaveLength(2);
    expect(LEVEL_ATMOSPHERES[LEVEL_ID]?.night?.ambient?.intensity ?? 0).toBeGreaterThanOrEqual(0.6);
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

  it("drives every in-level transition by a door", () => {
    for (const zoneId of ZONES) {
      for (const hotspot of LEGACY_ZONE_SCENES[zoneId]!.hotspots) {
        if (hotspot.target.kind !== "transition") continue;
        const doorId = adopted.doorByHotspot[hotspot.hotspotId];
        expect(doorId, hotspot.hotspotId).toBeDefined();
        const door = markers.doors.find((entry) => entry.doorId === doorId)!;
        expect([door.fromZoneId, door.toZoneId].sort()).toEqual([zoneId, hotspot.target.targetZoneId].sort());
      }
    }
    expect(markers.doors.map((d) => d.doorId).sort()).toEqual(["cellhouse_door", "citadel_hatch"]);
  });

  it("gives every hosted zone Props and their GPU cost; the cistern water sits between basin floor and gallery floor", () => {
    for (const zoneId of ZONES) {
      expect(LEGACY_ZONE_SCENES[zoneId]!.Props).toBeTypeOf("function");
      expect(LEGACY_ZONE_SCENES[zoneId]!.propsGpu?.mobile.nonInstancedDrawCalls).toBeGreaterThanOrEqual(3);
    }
    expect(CITADEL_WATER.y).toBeLessThan(0);
    expect(CITADEL_WATER.y - 0.65).toBeGreaterThan(-1.2);       // the C10 drain cue lowers it 0.65 m, still above the basin floor
  });

  it("is several times the old footprint (more than 2,700 m2 of walkable supports)", () => {
    const area = markers.nav.supports.reduce((sum, s) => sum + (s.maxXZ[0] - s.minXZ[0]) * (s.maxXZ[1] - s.minXZ[1]), 0);
    expect(area).toBeGreaterThan(2700);
  });
});

describe("Phase 4 Alcatraz: collision", () => {
  const world = compile(new Set(markers.doors.map((door) => door.doorId)));
  const stairs = new Map<string, Support[]>();
  for (const s of markers.nav.supports) {
    const match = /^(.*)_tread_\d+$/.exec(s.id);
    if (match) stairs.set(match[1]!, [...(stairs.get(match[1]!) ?? []), s]);
  }

  it.each([...stairs.keys()])("walks the %s up and down with the real capsule stepper", (name) => {
    const treads = [...stairs.get(name)!].sort((a, b) => a.y - b.y);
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

  it("walks from the dock up the island road to the cellhouse, down Broadway and the citadel stair into the vault", () => {
    const dock = markers.zones.find((zone) => zone.zoneId === ZA)!.spawn.position;
    let state = standOn(world, dock[0], dock[1], dock[2]);
    const route: (readonly [number, number])[] = [];
    route.push([-16, dock[2]], centre(support("f0_tread_01")), centre(support("l0")));
    for (const f of ["f1", "f2", "f3", "f4"]) {
      const treads = [...stairs.get(f)!].sort((a, b) => a.y - b.y);
      const a = centre(treads[0]!);
      const b = centre(treads[treads.length - 1]!);
      route.push([a[0], a[1] + 0.8], a, b, [b[0], b[1] - 0.9]);
    }
    const sill = centre(support("cell_door_sill_b"));
    route.push([sill[0], sill[1] + 1.2], sill, [sill[0], sill[1] - 2.0]);
    state = walk(world, state, route);
    expect(zoneAt(markers, [state.feet.x, state.feet.y, state.feet.z])).toBe(ZB);
    const treads = [...stairs.get("citadel_stair")!].sort((a, b) => b.y - a.y);
    const lip = centre(treads[0]!);
    const foot = centre(treads[treads.length - 1]!);
    state = walk(world, state, [[lip[0], lip[1] + 1.0], lip, foot, [foot[0], foot[1] - 1.5]]);
    expect(state.feet.y).toBeLessThan(4);
    expect(zoneAt(markers, [state.feet.x, state.feet.y, state.feet.z])).toBe(ZC);
  });
});

describe("Phase 4 Alcatraz: chunk visibility", () => {
  const config = LEVEL_VISIBILITY[LEVEL_ID] ?? {};

  it("outside sees the island and the cellhouse shell, never the cell blocks or the citadel", () => {
    const outside = visibleChunkIds(markers, ZA, "mobile", 1.6, config);
    expect(outside.has("island") && outside.has("yard")).toBe(true);
    expect(outside.has("cellhouse") || outside.has("vault") || outside.has("shaft")).toBe(false);
  });

  it("Broadway sees its cells, the shell and the stair under the grate but not the citadel", () => {
    const broadway = visibleChunkIds(markers, ZB, "mobile", 10.6, config);
    expect(broadway.has("cellhouse") && broadway.has("yard") && broadway.has("shaft")).toBe(true);
    expect(broadway.has("vault") || broadway.has("island")).toBe(false);
  });

  it("the citadel sees the cellhouse only from the upper stair, looking up through the hatch", () => {
    expect(visibleChunkIds(markers, ZC, "mobile", 5.1, config).has("cellhouse")).toBe(false);
    expect(visibleChunkIds(markers, ZC, "mobile", 9.0, config).has("cellhouse")).toBe(true);
    expect(visibleChunkIds(markers, ZC, "mobile", 5.1, config).has("vault")).toBe(true);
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

describe("Phase 4 Alcatraz: doors against the story", () => {
  const verdict = (progress: ReturnType<typeof createInitialProgress>, doorId: string, side: ZoneId) => {
    const door = markers.doors.find((entry) => entry.doorId === doorId)!;
    const target = door.fromZoneId === side ? door.toZoneId : door.fromZoneId;
    const hotspot = ZONE_SCENES[side]!.hotspots.find((h) => h.hotspotId === sideHotspot(doorId, side))!;
    return canEnterZone(progress, target).ok && conditionMet(progress, hotspot.condition);
  };

  it("the cellhouse door holds until power is restored; the floor hatch holds until it is unlocked", () => {
    const night = { ...createInitialProgress("amateur"), timeOfDay: "night" as const };
    expect(verdict(night, "cellhouse_door", ZA)).toBe(false);
    expect(verdict(night, "citadel_hatch", ZB)).toBe(false);
    for (const flag of ["solved_puzzle_06_alcatraz_powerhouse", "passage_7b_alcatraz_citadel_hatch_open"]) {
      expect(STORY_INDEX.dag.nodes.some((node) => (node as { setsFlags?: readonly string[] }).setsFlags?.includes(flag as never)), flag).toBe(true);
    }
    // (setFlags re-derives the clock from the story state; Act V is night only, so pin it)
    const powered = { ...setFlags(night, ["solved_puzzle_06_alcatraz_powerhouse" as never]).progress, timeOfDay: "night" as const };
    expect(verdict(powered, "cellhouse_door", ZA)).toBe(true);
    expect(verdict(powered, "citadel_hatch", ZB)).toBe(false);
    const open = { ...setFlags(powered, ["passage_7b_alcatraz_citadel_hatch_open" as never]).progress, timeOfDay: "night" as const };
    expect(verdict(open, "citadel_hatch", ZB)).toBe(true);
    // the way back is never gated
    expect(verdict(night, "cellhouse_door", ZB)).toBe(true);
    expect(verdict(night, "citadel_hatch", ZC)).toBe(true);
  });

  it("loads the Act V test case in the level at the dock, both navigation modes; the cellhouse door refuses", () => {
    const testCase = PLAYTEST_CASES.find((entry) => entry.id === "alcatraz")!;
    for (const navMode of ["classic", "free"] as const) {
      const { store, runtime, frame } = makeRuntime();
      expect(store.getState().loadPlaytest("alcatraz", "amateur", navMode)).toBe(true);
      frame(30);
      expect(store.getState().progress.zoneId).toBe(ZA);
      expect(runtime.level?.levelId).toBe(LEVEL_ID);
      if (navMode === "classic") expect(runtime.controller.currentNodeId).toBe(testCase.cameraNode);
      else expect(isFeetValid(runtime.controller.collisionWorld!, runtime.controller.capsuleState!.feet)).toBe(true);
      expect(runtime.level!.interact(sideHotspot("cellhouse_door", ZA))?.kind).toBe("blocked");
      runtime.dispose();
    }
  });
});

describe("Phase 4 Alcatraz: camera nodes and cinematics", () => {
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

  it("the C10 treasury shot's node faces the vault door and the grate node looks down at the hatch", () => {
    const facing = (zoneId: ZoneId, nodeId: string, target: readonly [number, number, number]) => {
      const node = ZONE_SCENES[zoneId]!.cameraNodes.find((n) => n.nodeId === nodeId)!;
      const forward = new Vector3(0, 0, -1).applyQuaternion(new Quaternion(...node.quaternion));
      const to = new Vector3(target[0] - node.position[0], target[1] - node.position[1], target[2] - node.position[2]).normalize();
      return forward.dot(to);
    };
    const door = ZONE_SCENES[ZC]!.hotspots.find((h) => h.hotspotId === "hotspot_7c_triad_vault_door")!.position;
    expect(facing(ZC, "node_7c_columbiad_triad_door", door)).toBeGreaterThan(0.9);
    const grate = ZONE_SCENES[ZB]!.hotspots.find((h) => h.hotspotId === "hotspot_7b_citadel_iron_grating")!.position;
    expect(facing(ZB, "node_7b_citadel_floor_grate", grate)).toBeGreaterThan(0.85);
  });

  it("keeps the treasury door and cistern prop names the C10 / S4 cinematics drive", async () => {
    const source = await import("node:fs").then((fs) => fs.readFileSync(new URL("../src/scenes/loc7_alcatraz/alcatraz_level_props.tsx", import.meta.url), "utf8"));
    expect(source).toContain('name="prop-triad_vault_door"');
    expect(source).toContain('name="prop-cistern_water"');
  });
});

describe("Phase 4 Alcatraz: look slice (docs/11 B4)", () => {
  const atmosphere = LEVEL_ATMOSPHERES[LEVEL_ID]!;
  const near = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);

  it("takes the shared night floor outdoors, so the dock, road and walls stay above the black point", () => {
    const night = resolveAtmosphere(atmosphere, ZA, true);
    expect(night.ambient.intensity).toBeGreaterThanOrEqual(NIGHT_FLOOR.outdoor.ambient.intensity);
    expect(night.hemisphere.intensity).toBeGreaterThanOrEqual(NIGHT_FLOOR.outdoor.hemisphere.intensity);
    expect(night.lampGlow).toBe(1);
  });

  it("looks the same by day and by night in the roofed cellhouse and the underground citadel", () => {
    for (const zoneId of [ZB, ZC]) {
      const day = resolveAtmosphere(atmosphere, zoneId, false);
      const night = resolveAtmosphere(atmosphere, zoneId, true);
      expect(night.ambient, zoneId).toEqual(day.ambient);
      expect(night.hemisphere, zoneId).toEqual(day.hemisphere);
      expect(night.fog, zoneId).toEqual(day.fog);
      expect(night.key.intensity, zoneId).toBe(0);
      expect(night.lampGlow, zoneId).toBe(day.lampGlow);
      expect(night.environmentIntensity, zoneId).toBe(day.environmentIntensity);
    }
    // the citadel reflects no sky map at all (the map is brighter by day) and keeps the enclosed-zone fill floor
    expect(resolveAtmosphere(atmosphere, ZC, true).environmentIntensity).toBe(0);
    expect(resolveAtmosphere(atmosphere, ZC, true).ambient.intensity).toBeGreaterThanOrEqual(0.5);
  });

  it("hangs a lamp over the treasury door and three enamel pendants over the generator floor", () => {
    const lights = markers.lights;
    const lamp = lights.find((l) => l.id === "vault_door_lamp")!;
    expect(lamp.zoneIds).toContain(ZC);
    const door = ZONE_SCENES[ZC]!.hotspots.find((h) => h.hotspotId === "hotspot_7c_triad_vault_door")!.position;
    expect(near([lamp.position[0], 0, lamp.position[2]], [door[0], 0, door[2]])).toBeLessThan(4);
    const pendants = lights.filter((l) => l.id.startsWith("ph_enamel_"));
    expect(pendants).toHaveLength(3);
    for (const pendant of pendants) {
      expect(pendant.zoneIds).toEqual([ZA]);
      expect(pendant.minTier).toBe("laptop");
      expect(pendant.castShadow).toBe(false);
    }
  });
});
