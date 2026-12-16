/**
 * Step 3A follow-up — Classic sight-line occlusion, four-way turning, walkable stairs and
 * free-roam recovery from authored shots inside props.
 *
 * Synthetic fixtures isolate each rule; the real-data audits then prove, across all 29
 * registered zones, that no hotspot was made unreachable and that every authored flight of
 * steps can be walked end to end. Headless: real rendering is not exercised here.
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import {
  DualNavController,
  lookFromQuaternion,
  rollOfQuaternion,
  type NavFrameInput,
  type NavZone,
} from "../src/engine/camera/index.js";
import {
  AUTHORED_NAVIGATION,
  DEFAULT_CAPSULE,
  UNWALKABLE_STAIRS,
  compileCollisionWorld,
  deriveNavigationGeometry,
  hasLineOfSight,
  isFeetValid,
  sightLineBlockers,
} from "../src/engine/collision/index.js";
import { LEGACY_CLASSIC_HOTSPOTS } from "../src/engine/camera/legacy-classic-hotspots.js";
import { InputManager } from "../src/engine/input/index.js";
import { EngineRuntime } from "../src/engine/runtime/index.js";
// Authored zone-local modules (Phase 3 level-hosted zones are covered by tests/phase3-hawthorne-house.test.ts).
import { ZONE_SCENES as PRODUCTION_ZONES } from "../src/scenes/index.js";
import { LEGACY_ZONE_SCENES as ZONE_SCENES } from "../src/scenes/legacy.js";
import type { CameraNodeTransform, HotspotAnchor3D } from "../src/scenes/types.js";
import { createGameStore, createMemorySaveStorage } from "../src/state/index.js";

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const IDLE: NavFrameInput = { walk: { forward: 0, strafe: 0 }, brisk: false, lookDelta: { yaw: 0, pitch: 0 } };
const FORWARD: NavFrameInput = { ...IDLE, walk: { forward: 1, strafe: 0 } };
const zones = Object.values(ZONE_SCENES).filter((zone): zone is NonNullable<typeof zone> => zone !== null);

function settle(controller: DualNavController, frames = 240): void {
  for (let i = 0; i < frames; i += 1) controller.update(1 / 60, IDLE);
}

function node(nodeId: string, position: [number, number, number], yawBound = 0.5): CameraNodeTransform {
  return {
    nodeId,
    position,
    quaternion: [0, 0, 0, 1], // facing -Z (north)
    panBounds: { yaw: [-yawBound, yawBound], pitch: [-0.4, 0.4] },
    neighbors: {},
  };
}

function hotspot(hotspotId: string, position: [number, number, number]): HotspotAnchor3D {
  return { hotspotId, position, interactionRadiusMeters: 2, target: { kind: "bark", barkId: hotspotId } };
}

/** A 10 x 10 m room with one crate between the south node and the north wall. */
function crateRoom(extra: Partial<NavZone> = {}): NavZone {
  return {
    zoneId: "test_crate_room",
    cameraNodes: [
      { ...node("south", [0, 1.6, 3]), neighbors: { north: "side" } },
      { ...node("side", [3.5, 1.6, -3]), neighbors: { south: "south" } },
    ],
    walkBounds: {
      spawn: [0, 0, 3],
      floors: [{ min: [-5, 0, -5], max: [5, 0.2, 5] }],
      obstacles: [{ min: [-1, 0, -1], max: [1, 2.4, 0] }],
    },
    hotspots: [
      hotspot("behind_crate", [0, 1.2, -3]),
      hotspot("on_crate", [0, 2.4, 0]),
      hotspot("open_floor", [-3, 1.2, 0]),
    ],
    ...extra,
  };
}

const visibleIds = (controller: DualNavController): string[] =>
  controller.visibleHotspots().map((entry) => entry.hotspot.hotspotId).sort();

function classicAt(controller: DualNavController, nodeId: string, quarterTurns = 0, pitch = 0) {
  return controller.restore({
    zoneId: controller.zoneId,
    mode: "classic",
    nodeId,
    pan: { yaw: 0, pitch },
    quarterTurns,
    yaw: 0,
    pitch: 0,
  });
}

describe("Hotspot sight-line occlusion", () => {
  it("blocks a sight line through a prop and allows a surface hit at the endpoint", () => {
    const zone = crateRoom();
    const geometry = deriveNavigationGeometry(zone.walkBounds, zone.zoneId);
    if (!geometry.ok) throw new Error(geometry.reason);
    const compiled = compileCollisionWorld(zone.walkBounds, geometry.value);
    if (!compiled.ok) throw new Error(compiled.reason);
    const world = compiled.value;
    const eye = new Vector3(0, 1.6, 3);

    expect(hasLineOfSight(world, eye, new Vector3(0, 1.2, -3))).toBe(false);
    expect(sightLineBlockers(world, eye, new Vector3(0, 1.2, -3))).toEqual(["obstacle:0"]);
    expect(hasLineOfSight(world, eye, new Vector3(0, 2.4, 0))).toBe(true);
    expect(hasLineOfSight(world, eye, new Vector3(0, 1.0, -0.05))).toBe(true);
    // A legacy anchor buried near the front can be seen from that face, but not through the back.
    const embedded = new Vector3(0, 1.0, -0.24);
    expect(hasLineOfSight(world, eye, embedded)).toBe(false);
    expect(hasLineOfSight(world, eye, embedded, { allowEmbeddedTarget: true })).toBe(true);
    expect(hasLineOfSight(world, new Vector3(0, 1.6, -3), embedded, { allowEmbeddedTarget: true })).toBe(false);
    // Looking over the top of the crate clears it.
    expect(hasLineOfSight(world, new Vector3(0, 3.2, 3), new Vector3(0, 2.8, -3))).toBe(true);
    // A camera already inside a prop's box is not blinded by that box.
    expect(hasLineOfSight(world, new Vector3(0, 1.6, -0.5), new Vector3(0, 1.2, -3))).toBe(true);
    // Grazing along a face is not a hit.
    expect(hasLineOfSight(world, new Vector3(1, 1, 3), new Vector3(1, 1, -3))).toBe(true);
  });

  it("makes a hotspot behind a prop unclickable until the sleuth moves to a clear view", () => {
    const controller = new DualNavController({ zone: crateRoom() });
    expect(controller.classicSightLineFallbackHotspotIds).toEqual([]);
    expect(classicAt(controller, "south").ok).toBe(true);
    // From the south node the crate hides what is behind it; the item on the crate and the
    // hotspot out on the open floor are fine.
    expect(visibleIds(controller)).toEqual(["on_crate", "open_floor"]);

    // The side node faces north; one quarter turn left brings the hotspot into a clear view.
    expect(classicAt(controller, "side", 1).ok).toBe(true);
    expect(visibleIds(controller)).toContain("behind_crate");
  });

  it("reports an authored hotspot sealed behind walls and keeps it unclickable", () => {
    const zone = crateRoom({
      hotspots: [hotspot("sealed", [0, 1.2, -0.5]), hotspot("open_floor", [-4, 1.2, 3])],
      walkBounds: {
        spawn: [0, 0, 3],
        floors: [{ min: [-5, 0, -5], max: [5, 0.2, 5] }],
        // A thin screen in front of a target that itself sits well inside a second, larger box.
        obstacles: [
          { min: [-2.5, 0, 0.5], max: [2.5, 2.4, 0.6] },
          { min: [-2.5, 0, -1.6], max: [2.5, 2.4, -1.5] },
          { min: [2.4, 0, -1.6], max: [2.5, 2.4, 0.6] },
          { min: [-2.5, 0, -1.6], max: [-2.4, 2.4, 0.6] },
        ],
      },
    });
    const controller = new DualNavController({ zone });
    expect(controller.classicSightLineFallbackHotspotIds).toEqual([]);
    expect(controller.diagnostics.some((d) => d.includes("sealed") && d.includes("no unobstructed"))).toBe(true);
    expect(classicAt(controller, "south").ok).toBe(true);
    expect(visibleIds(controller)).not.toContain("sealed");
    expect(controller.canReachHotspot(zone.hotspots[0]!)).toBe(false);
  });

  it("filters out a hotspot in reach behind a wall, including from the shimmer preview", () => {
    const hidden = { ...hotspot("hidden", [0, 1.2, -1.2]), interactionRadiusMeters: 5 };
    const marked = {
      ...hotspot("marked", [0, 1.2, -1.2]),
      markerPosition: [0, 1.2, 0.1] as const,
      interactionRadiusMeters: 5,
    };
    const distant = hotspot("distant", [3.8, 1.2, -2.5]);
    const controller = new DualNavController({
      zone: crateRoom({ hotspots: [hidden, marked, distant] }), initialMode: "free",
    });
    expect(controller.state).toBe("free");
    expect(controller.nearbyHotspots().map(({ hotspot }) => hotspot.hotspotId)).toEqual(["marked"]);
    expect(visibleIds(controller)).toEqual(["marked"]);
    expect(controller.canReachHotspot(hidden)).toBe(false);
    expect(controller.canReachHotspot(marked)).toBe(true);
  });

  it("blocks a sight line through a floor support", () => {
    const zone = crateRoom({
      walkBounds: {
        spawn: [0, 0, 3],
        floors: [
          { min: [-5, 0, -5], max: [5, 0, 5] },
          { min: [-2, 2.5, -2], max: [2, 2.5, 2] },
        ],
        obstacles: [],
      },
    });
    const compiled = compileCollisionWorld(zone.walkBounds, {
      supports: [
        { id: "lower", floorIndex: 0, y: 0, minXZ: [-5, -5], maxXZ: [5, 5] },
        { id: "upper", floorIndex: 1, y: 2.5, minXZ: [-2, -2], maxXZ: [2, 2] },
      ],
      stepLinks: [],
      extraSolids: [],
    });
    if (!compiled.ok) throw new Error(compiled.reason);
    const { value: world } = compiled;
    const target = new Vector3(0, 1, 0);
    expect(hasLineOfSight(world, new Vector3(0, 4, 1), target)).toBe(false);
    expect(hasLineOfSight(world, new Vector3(0, 1, 1), target)).toBe(true);
  });
});

describe("Classic four-way turning", () => {
  it("turns a full quarter each time, all the way round, with a level horizon", () => {
    const controller = new DualNavController({ zone: crateRoom() });
    classicAt(controller, "south");
    const yaws: number[] = [];
    for (let turn = 0; turn < 4; turn += 1) {
      controller.turnQuarter(-1); // left
      settle(controller, 120);
      yaws.push(lookFromQuaternion(controller.pose.quaternion, 0).yaw);
      expect(Math.abs(rollOfQuaternion(controller.pose.quaternion))).toBeLessThan(1e-9);
    }
    expect(yaws[0]).toBeCloseTo(Math.PI / 2, 5);
    expect(Math.abs(yaws[1]!)).toBeCloseTo(Math.PI, 5);
    expect(yaws[2]).toBeCloseTo(-Math.PI / 2, 5);
    expect(yaws[3]).toBeCloseTo(0, 5);
    expect(controller.snapshot().quarterTurns).toBe(4);
    // The eye never leaves the node while turning.
    expect(controller.pose.eye.toArray()).toEqual([0, 1.6, 3]);
  });

  it("brings a hotspot behind the camera on screen, which the authored pan range alone cannot", () => {
    const zone = crateRoom({ hotspots: [hotspot("door_behind", [0, 1.4, 4.8])] });
    const controller = new DualNavController({ zone });
    classicAt(controller, "south");
    // Pan as far as the authored range allows: the door behind the camera never appears.
    controller.update(1 / 60, { ...IDLE, lookDelta: { yaw: 9, pitch: 0 } });
    expect(visibleIds(controller)).toEqual([]);
    controller.update(1 / 60, { ...IDLE, lookDelta: { yaw: -18, pitch: 0 } });
    expect(visibleIds(controller)).toEqual([]);

    controller.turnQuarter(1);
    controller.turnQuarter(1);
    settle(controller, 120);
    expect(visibleIds(controller)).toEqual(["door_behind"]);
  });

  it("keeps the facing across save / Second Chance snapshots and resets it on arrival", () => {
    const controller = new DualNavController({ zone: crateRoom() });
    classicAt(controller, "south");
    controller.turnQuarter(-1);
    settle(controller, 120);
    const snapshot = controller.snapshot();
    expect(snapshot.quarterTurns).toBe(1);
    const yaw = lookFromQuaternion(controller.pose.quaternion, 0).yaw;

    controller.turnQuarter(-1);
    settle(controller, 120);
    expect(controller.restore(snapshot).ok).toBe(true);
    expect(lookFromQuaternion(controller.pose.quaternion, 0).yaw).toBeCloseTo(yaw, 9);

    // A snapshot written before facings existed still restores (to the authored shot).
    expect(controller.restore({ zoneId: controller.zoneId, mode: "classic", nodeId: "south", pan: { yaw: 0, pitch: 0 }, yaw: 0, pitch: 0 }).ok).toBe(true);
    expect(lookFromQuaternion(controller.pose.quaternion, 0).yaw).toBeCloseTo(0, 9);

    controller.turnQuarter(1);
    settle(controller, 120);
    expect(controller.goToNode("side").ok).toBe(true);
    settle(controller, 600);
    expect(controller.currentNodeId).toBe("side");
    expect(controller.snapshot().quarterTurns).toBe(0);
    expect(lookFromQuaternion(controller.pose.quaternion, 0).yaw).toBeCloseTo(0, 6);
  });

  it("returns to the turned view after a close-up inspection", () => {
    const controller = new DualNavController({ zone: crateRoom() });
    classicAt(controller, "south");
    controller.turnQuarter(-1);
    settle(controller, 120);
    const before = controller.pose.quaternion.clone();
    expect(controller.beginInspection("open_floor").ok).toBe(true);
    settle(controller, 240);
    expect(controller.state).toBe("inspect");
    expect(controller.endInspection().ok).toBe(true);
    settle(controller, 240);
    expect(controller.state).toBe("classic");
    expect(controller.pose.quaternion.angleTo(before)).toBeLessThan(1e-6);
    expect(controller.snapshot().quarterTurns).toBe(1);
  });
});

/**
 * Street-side points the Classic rail never frames. Each has a Classic equivalent in the
 * same zone: the parked Wayfarer opens the same transit map as the front stoop.
 */
const FREE_ROAM_ONLY_HOTSPOTS: ReadonlySet<string> = new Set(["hotspot_1a_wayfarer_curb"]);
/**
 * Camera nodes on level geometry the legacy zone-local room never had: the Alcatraz island road
 * (7a). The legacy audits below run on those rooms; tests/find-standard-alcatraz.test.ts drops to
 * Free-Roam from these nodes on the level itself.
 */
const LEVEL_ONLY_CAMERA_NODES: ReadonlySet<string> = new Set([
  "node_7a_road_foot", "node_7a_road_l1", "node_7a_road_l2", "node_7a_road_l3", "node_7a_cellhouse_forecourt",
]);

describe("real-zone audit: every hotspot stays reachable in Classic", () => {
  it("can bring every production hotspot on screen from some camera node", () => {
    let total = 0;
    const unreachable: string[] = [];
    const exempt: string[] = [];
    for (const zone of Object.values(PRODUCTION_ZONES)) {
      if (!zone) continue;
      const controller = new DualNavController({ zone, embeddedNodePolicy: "trust-authored-shot" });
      exempt.push(...controller.classicSightLineFallbackHotspotIds);
      const seen = new Set<string>();
      for (const cameraNode of zone.cameraNodes) {
        const [pitchMin, pitchMax] = cameraNode.panBounds.pitch;
        for (let quarter = 0; quarter < 4; quarter += 1) {
          for (const pitch of [0, pitchMin, pitchMax]) {
            if (!classicAt(controller, cameraNode.nodeId, quarter, pitch).ok) continue;
            for (const entry of controller.visibleHotspots()) seen.add(entry.hotspot.hotspotId);
          }
        }
      }
      total += zone.hotspots.length;
      for (const anchor of zone.hotspots) {
        if (!seen.has(anchor.hotspotId) && !FREE_ROAM_ONLY_HOTSPOTS.has(anchor.hotspotId)) unreachable.push(`${zone.zoneId}/${anchor.hotspotId}`);
      }
    }
    // Includes the individual Hawthorne, Presidio, Wharf, Lands End, Palace, Fort Point, Alcatraz and Cliff House 1907 finds.
    expect(total).toBe(354);
    expect(unreachable).toEqual([]);
    expect(exempt.every((id) => LEGACY_CLASSIC_HOTSPOTS.has(id))).toBe(true);
  });

  it("drops to Free-Roam from all 194 legacy-room camera nodes, including the shots inside props", () => {
    let nodes = 0;
    const refused: string[] = [];
    for (const zone of zones) {
      for (const cameraNode of zone.cameraNodes) {
        if (LEVEL_ONLY_CAMERA_NODES.has(cameraNode.nodeId)) continue;
        nodes += 1;
        const controller = new DualNavController({
          zone,
          embeddedNodePolicy: "trust-authored-shot",
          startNodeId: cameraNode.nodeId,
        });
        const before = controller.pose.eye.clone();
        const toggled = controller.toggleMode();
        if (!toggled.ok) { refused.push(`${cameraNode.nodeId}: ${toggled.reason}`); continue; }
        // Zero snap: the first frame of the drop is still the authored shot.
        expect(controller.pose.eye.distanceTo(before)).toBe(0);
        settle(controller, 600);
        expect(controller.state, cameraNode.nodeId).toBe("free");
        const feet = controller.capsuleState!.feet;
        expect(isFeetValid(controller.collisionWorld!, feet), cameraNode.nodeId).toBe(true);
        expect(Math.hypot(feet.x - cameraNode.position[0], feet.z - cameraNode.position[2]), cameraNode.nodeId)
          .toBeLessThanOrEqual(3 + 1e-6);
      }
    }
    expect(nodes).toBe(194);
    expect(refused).toEqual([]);
  });
});

describe("walkable stairs", () => {
  function freeAt(zoneId: keyof typeof ZONE_SCENES, nodeId: string, yaw: number): DualNavController {
    const controller = new DualNavController({
      zone: ZONE_SCENES[zoneId]!,
      embeddedNodePolicy: "trust-authored-shot",
      startNodeId: nodeId,
    });
    expect(controller.toggleMode().ok, nodeId).toBe(true);
    settle(controller, 240);
    expect(controller.state).toBe("free");
    const look = controller.snapshot();
    controller.update(1 / 60, { ...IDLE, lookDelta: { yaw: yaw - look.yaw, pitch: -look.pitch } });
    return controller;
  }

  function walk(controller: DualNavController, seconds: number): number[] {
    const heights: number[] = [];
    for (let i = 0; i < seconds * 60; i += 1) {
      controller.update(1 / 60, FORWARD);
      const feet = controller.capsuleState!.feet;
      expect(isFeetValid(controller.collisionWorld!, feet)).toBe(true);
      heights.push(feet.y);
    }
    return heights;
  }

  it("walks down the Lands End stone steps through the parapet opening and back up", () => {
    const controller = freeAt("zone_5a1_lands_end_terrace", "node_5a1_sutro_stairhead", 0);
    // The directional exit is on the terrace side of the gate.
    expect(controller.nearbyHotspots().map((entry) => entry.hotspot.hotspotId))
      .toContain("hotspot_5a1_to_sutro_baths_stairs");
    const heights = walk(controller, 4);
    const bottom = controller.capsuleState!;
    // Five 0.28 m drops; the sixth tread is under the leading edge of the foot.
    expect(bottom.feet.y).toBeCloseTo(-1.4 + DEFAULT_CAPSULE.skin, 6);
    expect(bottom.feet.z).toBeLessThan(-10.4);
    expect(bottom.supportId).toBe("sutro_tread_4");
    // Never a drop of more than one rise between consecutive frames, and never a climb on the way down.
    for (let i = 1; i < heights.length; i += 1) {
      const delta = heights[i]! - heights[i - 1]!;
      expect(delta).toBeLessThanOrEqual(1e-9);
      expect(delta).toBeGreaterThanOrEqual(-0.28 - 1e-6);
    }

    controller.update(1 / 60, { ...IDLE, lookDelta: { yaw: Math.PI, pitch: 0 } });
    walk(controller, 4);
    expect(controller.capsuleState!.feet.y).toBeCloseTo(DEFAULT_CAPSULE.skin, 6);
    expect(controller.capsuleState!.feet.z).toBeGreaterThan(-7.4);
    // And the rig can still find its way back onto the Classic rail.
    expect(controller.toggleMode().ok).toBe(true);
    settle(controller, 600);
    expect(controller.state).toBe("classic");
  });

  it("offers the Sutro Baths gate at the stairhead and walks through it into the baths zone", () => {
    // Phase 4: zone 5a1 is hosted by level_5a_lands_end, where the old in-zone flight became the stairhead
    // gate (door `stairhead_gate`, carrying hotspot_5a1_to_sutro_baths_stairs) and a 67-tread descent.
    const store = createGameStore({ services: { storage: createMemorySaveStorage() } });
    store.getState().newCase("amateur");
    store.getState().skipDialogue();
    store.setState({
      dialogue: null,
      transition: null,
      progress: { ...store.getState().progress, zoneId: "zone_5a1_lands_end_terrace" },
    });
    const runtime = new EngineRuntime({
      store,
      input: new InputManager({ getGamepads: () => [] }),
      hud: { moveFocus: () => false, activate: () => false, clickAction: () => false, cursorTargets: () => [] },
    });
    const view = { rect: { left: 0, top: 0, width: 1280, height: 720 } };
    runtime.frame(1 / 60, 16, view);
    expect(runtime.controller.zoneId).toBe("zone_5a1_lands_end_terrace");
    // On the terrace in front of the gate (level space: the terrace is at y 12), facing the sea.
    const placed = runtime.controller.restore({
      zoneId: "zone_5a1_lands_end_terrace",
      mode: "free",
      pan: { yaw: 0, pitch: 0 },
      feet: [-5.5, 12 + DEFAULT_CAPSULE.skin, -6.9],
      yaw: 0,
      pitch: 0,
    });
    expect(placed.ok).toBe(true);
    runtime.frame(1 / 60, 32, view);
    expect(store.getState().engine.focusedHotspotId).toBe("hotspot_5a1_to_sutro_baths_stairs");

    // Interact opens the gate (no fade); walking on down the first flight changes zone seamlessly.
    store.services.sendAction!("interact");
    let now = 48;
    for (let i = 0; i < 60; i += 1) runtime.frame(1 / 60, (now += 16), view);
    expect(runtime.level!.isDoorOpen("stairhead_gate")).toBe(true);
    for (let i = 0; i < 60 * 5; i += 1) {
      runtime.controller.update(1 / 60, FORWARD);
      runtime.frame(1 / 60, (now += 16), view);
    }
    expect(runtime.controller.capsuleState!.feet.y).toBeLessThan(12.0 - 0.5);
    expect(store.getState().progress.zoneId).toBe("zone_5a2_sutro_baths_ruins");
    runtime.dispose();
  });

  it("cannot walk off the side of the stair or through the parapet beside it", () => {
    const controller = freeAt("zone_5a1_lands_end_terrace", "node_5a1_sutro_stairhead", 0);
    walk(controller, 1.6); // part-way down
    expect(controller.capsuleState!.feet.y).toBeLessThan(-0.2);
    controller.update(1 / 60, { ...IDLE, lookDelta: { yaw: Math.PI / 2, pitch: 0 } }); // face west
    walk(controller, 3);
    // The stair is 2.8 m wide (x -6.9..-4.1); the body stops a radius inside its west edge.
    expect(controller.capsuleState!.feet.x).toBeGreaterThanOrEqual(-6.9 + DEFAULT_CAPSULE.radius);

    // From the terrace, the parapet east of the opening is still a wall.
    const terrace = freeAt("zone_5a1_lands_end_terrace", "node_5a1_seal_rocks_parapet", 0);
    walk(terrace, 4);
    expect(terrace.capsuleState!.feet.y).toBeCloseTo(DEFAULT_CAPSULE.skin, 6);
    expect(terrace.capsuleState!.feet.z).toBeGreaterThan(-7.4);
  });

  it("steps up onto the keynote stage, stops at the lectern, and steps back down", () => {
    const controller = freeAt("zone_6a_lagoon_pavilion", "node_6a_lagoon_promenade_center", 0);
    walk(controller, 8);
    const onStage = controller.capsuleState!;
    expect(onStage.feet.y).toBeCloseTo(0.26 + DEFAULT_CAPSULE.skin, 6);
    // Walked north along x = 0 until the lectern (z -7.075) stopped the capsule.
    expect(onStage.feet.z).toBeLessThan(-6);
    expect(onStage.feet.z).toBeGreaterThan(-7.075 + DEFAULT_CAPSULE.radius - 1e-3);

    controller.update(1 / 60, { ...IDLE, lookDelta: { yaw: Math.PI, pitch: 0 } });
    walk(controller, 6);
    expect(controller.capsuleState!.feet.y).toBeCloseTo(DEFAULT_CAPSULE.skin, 6);
    expect(controller.capsuleState!.feet.z).toBeGreaterThan(-3);
  });

  it("keeps the authored treads in step with the meshes that draw them", () => {
    // The meshes live in the legacy room, the shared stair opening in the zone data file.
    const scene = ["", ".legacy"]
      .map((part) => readFileSync(resolve(ROOT_DIR, `src/scenes/loc5_cliff_house/zone_5a1_lands_end_terrace${part}.tsx`), "utf8"))
      .join("\n");
    // Stair group origin, per-step offsets and tread box: the numbers the sidecar is derived from.
    expect(scene).toContain('<group position={[-5.5, -0.41, -8.26]} name="sutro-descending-stairs">');
    expect(scene).toContain("position={[0, -step * 0.28, -step * 0.45]}");
    expect(scene).toContain("<boxGeometry args={[2.8, 0.26, 0.52]} />");
    expect(scene).toContain("const SUTRO_STAIR_OPENING = [-6.9, -4.1] as const;");

    const treads = AUTHORED_NAVIGATION.zone_5a1_lands_end_terrace!.supports
      .filter((support) => support.id.startsWith("sutro_tread_"));
    expect(treads).toHaveLength(6);
    treads.forEach((tread, index) => {
      // Mesh top = group y + half box height - rise * index.
      expect(tread.y).toBeCloseTo(-0.41 + 0.13 - 0.28 * index, 9);
      // Mesh north edge = group z - half box depth - run * index.
      expect(tread.minXZ[1]).toBeCloseTo(-8.26 - 0.26 - 0.45 * index, 9);
      expect(tread.minXZ[0]).toBeCloseTo(-5.5 - 1.4, 9);
      expect(tread.maxXZ[0]).toBeCloseTo(-5.5 + 1.4, 9);
    });

    const stage = readFileSync(resolve(ROOT_DIR, "src/scenes/loc6_palace/zone_6a_lagoon_pavilion.legacy.tsx"), "utf8");
    expect(stage).toContain('<group name="keynote_floating_stage" position={[0, 0.08, -6.2]}>');
    expect(stage).toContain("<cylinderGeometry args={[4.4, 4.6, 0.36, 24]} />");
    for (const support of AUTHORED_NAVIGATION.zone_6a_lagoon_pavilion!.supports) {
      expect(support.y).toBeCloseTo(0.08 + 0.18, 9);
      // Every corner of each rectangle lies on the 4.4 m stage disc.
      for (const x of [support.minXZ[0], support.maxXZ[0]]) {
        for (const z of [support.minXZ[1], support.maxXZ[1]]) {
          expect(Math.hypot(x, z + 6.2)).toBeLessThanOrEqual(4.4 + 1e-9);
        }
      }
    }
  });

  it("says plainly that the hidden-staircase spiral is not walkable", () => {
    expect(Object.keys(UNWALKABLE_STAIRS)).toEqual(["zone_1e_hidden_staircase"]);
    const controller = new DualNavController({
      zone: ZONE_SCENES.zone_1e_hidden_staircase!,
      embeddedNodePolicy: "trust-authored-shot",
    });
    expect(controller.diagnostics.some((d) => d.includes("camera-only"))).toBe(true);
    // The stairwell floor is still walkable and the elevated shot still converts cleanly.
    expect(classicAt(controller, "staircase_mid_landing").ok).toBe(true);
    expect(controller.toggleMode().ok).toBe(true);
    settle(controller, 240);
    expect(controller.capsuleState!.feet.y).toBeCloseTo(DEFAULT_CAPSULE.skin, 9);
  });
});
