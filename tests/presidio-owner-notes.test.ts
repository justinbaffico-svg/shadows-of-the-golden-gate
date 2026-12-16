import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { ZoneId } from "../src/contracts/zones.js";
import { DualNavController } from "../src/engine/camera/DualNavController.js";
import { advanceCapsule } from "../src/engine/collision/capsule.js";
import { nearestSafeFeet } from "../src/engine/collision/placement.js";
import { DEFAULT_CAPSULE, type CapsuleState, type CollisionWorld } from "../src/engine/collision/types.js";
import { compileCollisionWorld } from "../src/engine/collision/world.js";
import { levelNavigation } from "../src/levels/navigation.js";
import { LevelDriver } from "../src/levels/runtime/level-driver.js";
import { LEVELS } from "../src/levels/registry.js";
import type { LevelMarkers } from "../src/levels/types.js";
import { ADOPTED_LEVELS, ZONE_SCENES } from "../src/scenes/index.js";

const LEVEL_ID = "level_2_presidio";
const PRESIDIO_ZONES: readonly ZoneId[] = [
  "zone_2a_military_archive",
  "zone_2b_battery_overlook",
  "zone_2c_plotting_bunker",
];
const definition = LEVELS.find((entry) => entry.levelId === LEVEL_ID)!;
const markers = definition.markers as LevelMarkers<ZoneId>;
const adopted = ADOPTED_LEVELS[LEVEL_ID]!;
const ALL_OPEN = new Set(markers.doors.map((door) => door.doorId));

function compilePresidio(openDoors: ReadonlySet<string> = ALL_OPEN): CollisionWorld {
  const nav = levelNavigation(markers, markers.zones[0]!.spawn.position, openDoors);
  const compiled = compileCollisionWorld(nav.bounds, nav.geometry);
  if (!compiled.ok) throw new Error(compiled.reason);
  return compiled.value;
}

function walkWaypoints(
  world: CollisionWorld,
  start: CapsuleState,
  waypoints: readonly (readonly [number, number])[],
): CapsuleState {
  let state = start;
  for (const [tx, tz] of waypoints) {
    for (let tick = 0; tick < 120 * 12; tick += 1) {
      const dx = tx - state.feet.x;
      const dz = tz - state.feet.z;
      const distance = Math.hypot(dx, dz);
      if (distance < 0.05) break;
      const speed = Math.min(2.4, Math.max(0.8, distance * 6));
      const next = advanceCapsule(
        world,
        state,
        new Vector3((dx / distance) * speed, 0, (dz / distance) * speed),
        1 / 120,
      );
      if (!next.ok) throw new Error(next.reason);
      state = next.value;
    }
    const final = Math.hypot(state.feet.x - tx, state.feet.z - tz);
    expect(final, `waypoint (${tx}, ${tz})`).toBeLessThan(0.25);
  }
  return state;
}

describe("Presidio owner notes: bastion/bunker exits & mobile case glass", () => {
  it("keeps display-case glass chunks present on Mobile as well as Laptop and Ultra", () => {
    const post = markers.chunks.find((chunk) => chunk.chunkId === "post")!;
    // Case panes authored on the Mobile tier render across all three tiers (Mobile, Laptop, Ultra).
    expect(post.nodes.some((node) => node.startsWith("STATIC_post_mobile_glass"))).toBe(true);
    expect(post.stats.mobile.triangles).toBeGreaterThan(0);
    expect(post.stats.laptop.triangles).toBeGreaterThanOrEqual(post.stats.mobile.triangles);
    expect(post.stats.ultra.triangles).toBeGreaterThanOrEqual(post.stats.laptop.triangles);
  });

  it("forms a strongly connected Classic camera-node graph in every Presidio zone", () => {
    for (const zoneId of PRESIDIO_ZONES) {
      const nodes = ZONE_SCENES[zoneId]!.cameraNodes;
      const adj = new Map<string, string[]>(
        nodes.map((node) => [
          node.nodeId,
          Object.values(node.neighbors).filter((id): id is string => Boolean(id)),
        ]),
      );
      for (const source of nodes) {
        const seen = new Set<string>([source.nodeId]);
        const queue = [source.nodeId];
        while (queue.length > 0) {
          const cur = queue.shift()!;
          for (const next of adj.get(cur) ?? []) {
            if (!seen.has(next)) {
              seen.add(next);
              queue.push(next);
            }
          }
        }
        expect([...adj.keys()].filter((id) => !seen.has(id)), `${zoneId} from ${source.nodeId}`).toEqual([]);
      }
    }
  });

  it("can see and enter/exit every Presidio zone transition from a nearby Classic node", () => {
    const checks: readonly {
      readonly zoneId: ZoneId;
      readonly nodeId: string;
      readonly hotspotId: string;
      readonly maxDist: number;
    }[] = [
      {
        zoneId: "zone_2a_military_archive",
        nodeId: "node_2a_battery_terrace_door",
        hotspotId: "hotspot_2a_transition_battery_overlook",
        maxDist: 2.5,
      },
      {
        zoneId: "zone_2b_battery_overlook",
        nodeId: "node_2b_archive_rear_stoop",
        hotspotId: "hotspot_2b_transition_military_archive",
        maxDist: 2.5,
      },
      {
        zoneId: "zone_2b_battery_overlook",
        nodeId: "node_2b_bunker_map_alcove",
        hotspotId: "hotspot_2b_transition_plotting_bunker",
        maxDist: 2.5,
      },
      {
        zoneId: "zone_2c_plotting_bunker",
        nodeId: "node_2c_vestibule_map_rack",
        hotspotId: "hotspot_2c_transition_battery_overlook",
        maxDist: 2.5,
      },
    ];

    for (const { zoneId, nodeId, hotspotId, maxDist } of checks) {
      const zone = ZONE_SCENES[zoneId]!;
      const controller = new DualNavController({
        zone,
        embeddedNodePolicy: "trust-authored-shot",
        startNodeId: nodeId,
      });
      const restored = controller.restore({
        zoneId,
        mode: "classic",
        nodeId,
        pan: { yaw: 0, pitch: 0 },
        quarterTurns: 0,
        yaw: 0,
        pitch: 0,
      });
      expect(restored.ok, `${zoneId}/${nodeId}`).toBe(true);
      const visible = controller.visibleHotspots().find((entry) => entry.hotspot.hotspotId === hotspotId);
      expect(visible, `${hotspotId} must be visible from ${nodeId}`).toBeDefined();
      expect(visible!.distance).toBeLessThanOrEqual(maxDist);
    }
  });

  it("walks round-trip in Free-Roam across archive, exterior trail, bastion overlook, vestibule, and bunker", () => {
    const world = compilePresidio(ALL_OPEN);
    const placed = nearestSafeFeet(world, new Vector3(0, 14.2, 54));
    if (!placed.ok) throw new Error(placed.reason);
    const loopWaypoints: readonly (readonly [number, number])[] = [
      // Reading room -> rear stoop -> woods trail -> battery stair -> west deck
      [3.35, 45.2],
      [3.35, 43.2],
      [3.35, 38.5],
      [0.0, 26.0],
      [0.0, 14.0],
      [0.0, 6.0],
      // South traverse walkway -> east overlook bench & interpretive panel -> back to west deck
      [3.5, 7.2],
      [14.0, 7.2],
      [16.0, 2.0],
      [20.5, 3.2],
      [15.0, -3.1],
      [14.0, 7.2],
      [3.5, 7.2],
      // Into vestibule behind map rack -> bunker stairs -> plotting bunker -> and back out to reading room
      [4.2, -1.2],
      [5.9, -1.2],
      [13.2, -1.2],
      [15.2, -1.2],
      [16.8, 1.2],
      [20.4, 1.2],
      [20.4, -2.6],
      [16.6, -2.6],
      [15.2, -1.2],
      [13.2, -1.2],
      [12.1, -1.2],
      [5.9, -1.2],
      [4.2, -1.2],
      [0.0, 6.0],
      [0.0, 14.0],
      [3.35, 38.5],
      [3.35, 45.2],
      [0.0, 54.0],
    ];
    const end = walkWaypoints(world, placed.value, loopWaypoints);
    expect(Math.hypot(end.feet.x - 0, end.feet.z - 54)).toBeLessThan(0.25);
  });

  it("lets a player inside the bastion vestibule open a shut bunker_map_rack in Free-Roam and walk out", () => {
    const worldShut = compilePresidio(new Set());
    const startPlaced = nearestSafeFeet(worldShut, new Vector3(6.2, 16.35, -1.2));
    if (!startPlaced.ok) throw new Error(startPlaced.reason);

    const controller = new DualNavController({
      zone: ZONE_SCENES.zone_2c_plotting_bunker!,
      initialMode: "free",
    });
    // Face West (-X, yaw = Math.PI / 2) and walk up against the shut map rack inside vestibule.
    controller.placeFeet(startPlaced.value.feet);
    const snapBefore = controller.snapshot();
    controller.update(1 / 60, {
      walk: { forward: 0, strafe: 0 },
      brisk: false,
      lookDelta: { yaw: Math.PI / 2 - snapBefore.yaw, pitch: -snapBefore.pitch },
    });
    for (let i = 0; i < 60; i += 1) {
      controller.update(1 / 60, { walk: { forward: 1, strafe: 0 }, brisk: false, lookDelta: { yaw: 0, pitch: 0 } });
    }
    const atRack = controller.capsuleState!;
    expect(atRack.feet.x).toBeGreaterThan(5.02);
    expect(atRack.feet.x).toBeLessThan(5.4);

    // The exit hotspot stays in front of the player even pressed right up against the shut rack.
    const visible = controller.visibleHotspots().find(
      (entry) => entry.hotspot.hotspotId === "hotspot_2c_transition_battery_overlook",
    );
    expect(visible, "hotspot_2c_transition_battery_overlook must stay targetable from inside vestibule").toBeDefined();
    expect(visible!.distance).toBeLessThan(visible!.hotspot.interactionRadiusMeters);

    const driver = new LevelDriver(
      adopted,
      controller,
      {
        canEnter: (zoneId) => zoneId === "zone_2b_battery_overlook",
        hasVisited: () => false,
        enterSeamless: () => true,
        blocked: () => undefined,
      },
      "zone_2c_plotting_bunker",
    );
    const outcome = driver.interact("hotspot_2c_transition_battery_overlook");
    expect(outcome).toEqual({ kind: "opening", doorId: "bunker_map_rack" });
    driver.settleDoors();
    expect(driver.isDoorOpen("bunker_map_rack")).toBe(true);

    // Place back at vestibule pose on settled world and walk out onto west deck (x < 4.5).
    controller.placeFeet(atRack.feet);
    for (let i = 0; i < 120; i += 1) {
      controller.update(1 / 60, { walk: { forward: 1, strafe: 0 }, brisk: false, lookDelta: { yaw: 0, pitch: 0 } });
    }
    expect(controller.capsuleState!.feet.x).toBeLessThan(4.5);
  });
});
