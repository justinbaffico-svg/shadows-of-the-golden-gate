import { Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { ZoneId } from "../src/contracts/zones.js";
import { DualNavController } from "../src/engine/camera/DualNavController.js";
import { advanceCapsule } from "../src/engine/collision/capsule.js";
import { hasLineOfSight } from "../src/engine/collision/line-of-sight.js";
import { nearestSafeFeet, walkComponentAt } from "../src/engine/collision/placement.js";
import { DEFAULT_CAPSULE, type CapsuleState, type CollisionWorld } from "../src/engine/collision/types.js";
import { compileCollisionWorld, isFeetValid } from "../src/engine/collision/world.js";
import { loadZoneGraphicsBudgets } from "../src/engine/graphics/index.js";
import { visibleChunkIds } from "../src/levels/chunks.js";
import { levelNavigation } from "../src/levels/navigation.js";
import { LEVELS, LEVEL_ATMOSPHERES, LEVEL_VISIBILITY } from "../src/levels/registry.js";
import { zoneAt } from "../src/levels/space.js";
import type { LevelMarkers } from "../src/levels/types.js";
import { ADOPTED_LEVELS, ZONE_SCENES } from "../src/scenes/index.js";
import { LEGACY_ZONE_SCENES } from "../src/scenes/legacy.js";
import { standeeTargets } from "../src/scenes/CharacterStandees.js";
import { buildWharfOracleGeometry, wharfOracleGpu } from "../src/scenes/loc3_wharf/WharfOracle.js";
import { addGpu, wharfCardsGpu } from "../src/scenes/loc3_wharf/WharfFindCards.js";
import { isHotspotEligible } from "../src/state/hotspots.js";
import { canEnterZone, conditionMet, createInitialProgress, enterZone, setFlags } from "../src/state/progression.js";

/**
 * Phase 4: `level_3_wharf` hosts the five zone_3* zones (Fisherman's Wharf district) as one
 * continuous level. Structure and invariants only (no exact coordinates), so a rebuild of the
 * level does not break these.
 */

const LEVEL_ID = "level_3_wharf";
const definition = LEVELS.find((level) => level.levelId === LEVEL_ID)!;
const markers = definition.markers as LevelMarkers<ZoneId>;
const adopted = ADOPTED_LEVELS[LEVEL_ID]!;
const WHARF: readonly ZoneId[] = [
  "zone_3a_cable_turnaround", "zone_3b_pier43_boardwalk", "zone_3c_penny_arcade", "zone_3d_chandlery_office", "zone_3e_cable_sheave_vault",
];

function compile(open: ReadonlySet<string>): CollisionWorld {
  const nav = levelNavigation(markers, markers.zones[0]!.spawn.position, open);
  const compiled = compileCollisionWorld(nav.bounds, nav.geometry);
  if (!compiled.ok) throw new Error(compiled.reason);
  return compiled.value;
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

function standOn(world: CollisionWorld, x: number, y: number, z: number): CapsuleState {
  const placed = nearestSafeFeet(world, new Vector3(x, y + DEFAULT_CAPSULE.skin + DEFAULT_CAPSULE.eyeHeight, z));
  if (!placed.ok) throw new Error(placed.reason);
  return placed.value;
}

function sideHotspot(doorId: string, zoneId: ZoneId): string {
  return Object.entries(adopted.doorByHotspot).find(([hotspotId, id]) => id === doorId && adopted.hotspotZone[hotspotId] === zoneId)![0];
}

describe("Phase 4 wharf: registration and adoption", () => {
  it("hosts exactly the five wharf zones", () => {
    expect([...adopted.zoneIds].sort()).toEqual([...WHARF].sort());
    for (const zoneId of WHARF) expect(ZONE_SCENES[zoneId]?.level?.levelId).toBe(LEVEL_ID);
  });

  it("keeps hotspot and camera-node ID sets, targets and conditions of every wharf zone", () => {
    for (const zoneId of WHARF) {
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
    for (const zoneId of WHARF) {
      for (const hotspot of LEGACY_ZONE_SCENES[zoneId]!.hotspots) {
        if (hotspot.target.kind !== "transition") continue;
        const doorId = adopted.doorByHotspot[hotspot.hotspotId];
        if (!WHARF.includes(hotspot.target.targetZoneId)) {
          expect(doorId, hotspot.hotspotId).toBeUndefined();
          continue;
        }
        expect(doorId, hotspot.hotspotId).toBeDefined();
        const door = markers.doors.find((entry) => entry.doorId === doorId)!;
        expect([door.fromZoneId, door.toZoneId].sort()).toEqual([zoneId, hotspot.target.targetZoneId].sort());
      }
    }
  });

  it("gives the arcade, chandlery and vault their story props with a GPU cost", () => {
    for (const zoneId of ["zone_3c_penny_arcade", "zone_3d_chandlery_office", "zone_3e_cable_sheave_vault"] as const) {
      expect(LEGACY_ZONE_SCENES[zoneId]!.Props).toBeTypeOf("function");
      expect(LEGACY_ZONE_SCENES[zoneId]!.propsGpu?.mobile.nonInstancedDrawCalls).toBeGreaterThan(0);
    }
  });

  it("supplies the sky, the waterfront skyline and the bay water through the level atmosphere", () => {
    const exterior = LEVEL_ATMOSPHERES[LEVEL_ID]!.exterior!;
    expect(exterior.backdropPreset).toBe("sfNorthWaterfront");
    expect(exterior.water?.y).toBeLessThan(-3);
    expect(exterior.chunkIds.every((id) => markers.chunks.some((chunk) => chunk.chunkId === id))).toBe(true);
  });
});

describe("Phase 4 wharf: collision", () => {
  const world = compile(new Set(markers.doors.map((door) => door.doorId)));
  const stairs = new Map<string, { id: string; y: number; minXZ: readonly [number, number]; maxXZ: readonly [number, number] }[]>();
  for (const support of markers.nav.supports) {
    const match = /^(.*)_tread_\d+$/.exec(support.id);
    if (match) stairs.set(match[1]!, [...(stairs.get(match[1]!) ?? []), support]);
  }

  it("has the three real stairs (substation, trapdoor, boat landing)", () => {
    expect([...stairs.keys()].sort()).toEqual(["hatch_stair", "landing_stair", "trap_stair"]);
    for (const treads of stairs.values()) {
      const ys = treads.map((t) => t.y).sort((a, b) => a - b);
      for (let i = 1; i < ys.length; i += 1) expect(ys[i]! - ys[i - 1]!).toBeLessThanOrEqual(0.3 + 1e-6);
    }
  });

  it.each(["hatch_stair", "landing_stair", "trap_stair"])("walks the %s up and down with the real capsule stepper", (name) => {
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

  it("is about 3,000 m2 of walkable floor (several times the old five zones)", () => {
    const area = markers.nav.supports.reduce((sum, s) => sum + (s.maxXZ[0] - s.minXZ[0]) * (s.maxXZ[1] - s.minXZ[1]), 0);
    expect(area).toBeGreaterThan(2500);
  });

  it.each([
    { act: "2", pose: "dante_coiling_rope", id: "hotspot_3b_dialogue_dante_act2", node: "node_3b_charter_boat_booth" },
    { act: "5", pose: "dante_launch_ready", id: "hotspot_3b_dialogue_dante_act5_alliance", node: "node_3b_fog_bell_slip" },
  ])("stages Dante's Act $act pose and talk hotspot on clear deck in view of the named shot", ({ act, pose, id, node }) => {
    const zoneId = "zone_3b_pier43_boardwalk";
    const scene = ZONE_SCENES[zoneId]!;
    const start = createInitialProgress("amateur");
    const progress = act === "5" ? setFlags(start, ["act5_started", "cleared_dante_via_lidar"]).progress : start;
    const character = standeeTargets(zoneId, progress, "mobile").find((entry) => entry.characterId === "suspect_wharf")!;
    const hotspot = scene.hotspots.find((entry) => entry.hotspotId === id)!;
    const camera = scene.cameraNodes.find((entry) => entry.nodeId === node)!;
    const eye = new Vector3(...camera.position);
    const head = new Vector3(...character.head);
    const facing = new Vector3(0, 0, -1).applyQuaternion(new Quaternion(...camera.quaternion));
    expect(character.pose).toBe(pose);
    expect(character.hotspotIds).toEqual([id]);
    expect([character.base[0], character.base[2]]).toEqual([hotspot.position[0], hotspot.position[2]]);
    const feet = new Vector3(...character.base);
    feet.y += DEFAULT_CAPSULE.skin;
    expect(isFeetValid(world, feet)).toBe(true);
    expect(hasLineOfSight(world, eye, head, { targetMargin: 0 })).toBe(true);
    expect(facing.dot(head.sub(eye).normalize())).toBeGreaterThan(0.98);
    expect(conditionMet(progress, hotspot.condition)).toBe(true);
  });

  it("shows the gated chart and launch markers within reach at the counter and gangway", () => {
    const scene = ZONE_SCENES.zone_3b_pier43_boardwalk!;
    const chart = "hotspot_3b_clue_bay_shoal_radar_vectors";
    const gangway = ["hotspot_3b_puzzle_midnight_radar_launch", "hotspot_3b_transit_to_7a_alcatraz"];
    let progress = createInitialProgress("amateur");
    const controller = new DualNavController({
      zone: scene,
      initialMode: "free",
      isHotspotEligible: (hotspot) => isHotspotEligible(progress, hotspot),
    });
    const faceNorth = (x: number, z: number) => {
      const feet = new Vector3(x, DEFAULT_CAPSULE.skin, z);
      expect(isFeetValid(world, feet)).toBe(true);
      expect(controller.restore({ ...controller.snapshot(), mode: "free", feet: feet.toArray(), yaw: 0, pitch: -0.18 }).ok).toBe(true);
    };
    const nearby = () => controller.nearbyHotspots().map(({ hotspot }) => hotspot.hotspotId);
    const inView = () => controller.visibleHotspots().map(({ hotspot }) => hotspot.hotspotId);

    faceNorth(5.6, -17.45);
    expect(nearby()).not.toContain(chart);
    progress = setFlags(progress, ["dante_allied_for_alcatraz", "time_is_night"]).progress;
    expect(nearby()).toContain(chart);
    expect(inView()).toContain(chart);

    faceNorth(8.6, -25.03);
    expect(nearby()).toContain("hotspot_3b_puzzle_midnight_radar_launch");
    expect(nearby()).not.toContain("hotspot_3b_transit_to_7a_alcatraz");
    expect(inView()).toContain("hotspot_3b_puzzle_midnight_radar_launch");
    expect(inView()).not.toContain("hotspot_3b_transit_to_7a_alcatraz");

    progress = setFlags(progress, ["solved_puzzle_24_midnight_radar"]).progress;
    expect(nearby()).toEqual(expect.arrayContaining(gangway));
    expect(inView()).toEqual(expect.arrayContaining(gangway));
  });
});

describe("Phase 4 wharf: doors against the story", () => {
  const verdict = (progress: ReturnType<typeof createInitialProgress>, doorId: string, side: ZoneId) => {
    const door = markers.doors.find((entry) => entry.doorId === doorId)!;
    const target = door.fromZoneId === side ? door.toZoneId : door.fromZoneId;
    const hotspot = ZONE_SCENES[side]!.hotspots.find((h) => h.hotspotId === sideHotspot(doorId, side))!;
    return canEnterZone(progress, target).ok && conditionMet(progress, hotspot.condition);
  };

  it("the pier gate starts open; the arcade door opens freely; the chandlery stays bolted until the fog-bell snoop", () => {
    expect(markers.doors.find((door) => door.doorId === "pier_gate_3a_3b")?.startsOpen).toBe(true);
    const progress = createInitialProgress("amateur");
    expect(verdict(progress, "arcade_door_3c", "zone_3b_pier43_boardwalk")).toBe(true);
    // Double-bolted from the pier and from the vault stair before the snoop (bark_act2_wharf_009).
    expect(verdict(progress, "chandlery_door_3d", "zone_3b_pier43_boardwalk")).toBe(false);
    expect(verdict(progress, "shanghai_trapdoor_3e", "zone_3e_cable_sheave_vault")).toBe(false);
    // Anyone already inside can always leave by either way out.
    const inside = { ...progress, zoneId: "zone_3d_chandlery_office" as const };
    expect(canEnterZone(inside, "zone_3d_chandlery_office").ok).toBe(true);
    expect(verdict(inside, "shanghai_trapdoor_3e", "zone_3d_chandlery_office")).toBe(true);
    expect(verdict(inside, "chandlery_door_3d", "zone_3d_chandlery_office")).toBe(true);
    for (const flag of ["snoop_dante_fog_bell_active", "snooped_dante_chandlery_office"] as const) {
      const open = setFlags(progress, [flag]).progress;
      expect(canEnterZone(open, "zone_3d_chandlery_office").ok, flag).toBe(true);
      expect(enterZone(open, "zone_3d_chandlery_office").progress.zoneId, flag).toBe("zone_3d_chandlery_office");
    }
  });

  it("the substation hatch stays locked from the street until the vault passage flag is set (and always opens from below)", () => {
    const fresh = createInitialProgress("amateur");
    expect(verdict(fresh, "substation_hatch_3e", "zone_3a_cable_turnaround")).toBe(false);
    expect(verdict(fresh, "substation_hatch_3e", "zone_3e_cable_sheave_vault")).toBe(true);
    const open = setFlags(fresh, ["passage_3e_wharf_sheave_vault_open" as never]).progress;
    expect(verdict(open, "substation_hatch_3e", "zone_3a_cable_turnaround")).toBe(true);
  });

  it("with the hatch shut the street cannot reach the vault; with it open it can", () => {
    const others = markers.doors.filter((door) => door.doorId !== "substation_hatch_3e" && door.doorId !== "shanghai_trapdoor_3e").map((d) => d.doorId);
    const vault = markers.zones.find((zone) => zone.zoneId === "zone_3e_cable_sheave_vault")!.spawn.position;
    const street = markers.zones.find((zone) => zone.zoneId === "zone_3a_cable_turnaround")!.spawn.position;
    const shut = compile(new Set(others));
    const open = compile(new Set([...others, "substation_hatch_3e"]));
    const connected = (w: CollisionWorld) => {
      const a = standOn(w, street[0], street[1], street[2]);
      const b = standOn(w, vault[0], vault[1], vault[2]);
      return walkComponentAt(w, a.feet) === walkComponentAt(w, b.feet);
    };
    expect(connected(shut)).toBe(false);
    expect(connected(open)).toBe(true);
  });
});

describe("Phase 4 wharf: chunk visibility and budgets", () => {
  const config = LEVEL_VISIBILITY[LEVEL_ID]!;

  it("draws the exterior from surface zones, excludes it from the underground vault, and draws each interior from its own zone", () => {
    for (const zoneId of WHARF) {
      const chunks = visibleChunkIds(markers, zoneId, "mobile", undefined, config);
      expect(chunks.has("waterfront"), zoneId).toBe(zoneId !== "zone_3e_cable_sheave_vault");
    }
    expect(visibleChunkIds(markers, "zone_3a_cable_turnaround", "mobile", undefined, config).has("arcade")).toBe(false);
    expect(visibleChunkIds(markers, "zone_3c_penny_arcade", "mobile", undefined, config).has("arcade")).toBe(true);
    expect(visibleChunkIds(markers, "zone_3e_cable_sheave_vault", "mobile", undefined, config).has("vault")).toBe(true);
  });

  it("stays within each zone's tier budget (level geometry plus props)", () => {
    const budgets = loadZoneGraphicsBudgets().zones;
    for (const zoneId of WHARF) {
      const gpu = ZONE_SCENES[zoneId]!.gpu;
      const limit = budgets.find((b) => b.zoneId === zoneId)!.tiers;
      for (const tier of ["mobile", "laptop", "ultra"] as const) {
        expect(gpu[tier].nonInstancedTriangles, `${zoneId} ${tier}`).toBeLessThanOrEqual(limit[tier].maxVisibleTriangles);
        expect(gpu[tier].nonInstancedDrawCalls, `${zoneId} ${tier}`).toBeLessThanOrEqual(limit[tier].maxDrawCalls);
        expect(gpu[tier].pointLights.length).toBeLessThanOrEqual(limit[tier].maxActivePointLights);
      }
    }
  });

  it.each(["mobile", "laptop", "ultra"] as const)("counts the actual %s Oracle mesh batches in the props budget", (tier) => {
    const geometries = Object.values(buildWharfOracleGeometry(tier));
    const triangles = geometries.reduce((sum, geometry) => sum + (geometry.index?.count ?? geometry.getAttribute("position").count) / 3, 0);
    for (const geometry of geometries) geometry.dispose();
    expect(wharfOracleGpu[tier].nonInstancedTriangles).toBe(triangles);
    expect(wharfOracleGpu[tier].nonInstancedDrawCalls).toBe(geometries.length);
    // The merged cabinet frees Mobile draws in the arcade (it was 15 separate meshes).
    expect(geometries.length).toBeLessThanOrEqual(9);
    // Every story state draws no more than the worst case (drawer open, ring in it).
    for (const state of [{ open: false, ring: false }, { open: true, ring: false }]) {
      const smaller = Object.values(buildWharfOracleGeometry(tier, state));
      const count = smaller.reduce((sum, geometry) => sum + (geometry.index?.count ?? geometry.getAttribute("position").count) / 3, 0);
      for (const geometry of smaller) geometry.dispose();
      expect(count).toBeLessThan(triangles);
    }
    const budget = LEGACY_ZONE_SCENES.zone_3c_penny_arcade!.propsGpu!;
    expect(budget).toEqual(addGpu(wharfOracleGpu, wharfCardsGpu("3c")));
  });

  it("never lets a point light cast shadows", () => {
    for (const light of markers.lights) if (light.kind === "point") expect(light.castShadow, light.id).toBe(false);
  });
});
