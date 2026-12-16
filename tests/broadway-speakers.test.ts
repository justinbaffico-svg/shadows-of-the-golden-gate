import { PerspectiveCamera, Vector3 } from "three";
import { afterEach, describe, expect, it } from "vitest";
import { InputManager } from "../src/engine/input/index.js";
import { EngineRuntime } from "../src/engine/runtime/EngineRuntime.js";
import { standeeTargets } from "../src/scenes/CharacterStandees.js";
import { ZONE_SCENES } from "../src/scenes/index.js";
import { createGameStore, createMemorySaveStorage, settingsStore } from "../src/state/index.js";
import { buildPlaytestProgress } from "../src/state/playtest-cases.js";

const zoneId = "zone_7b_cellhouse_broadway";
const talk = ZONE_SCENES[zoneId]!.hotspots.find(h => h.hotspotId === "hotspot_7b_dialogue_broadway_double_cross")!;
const rect = { left: 0, top: 0, width: 1280, height: 720 };
const posts = [
  { id: "suspect_palace", nodeId: "node_7b_cell_14d_front", feet: [-33.75, 9.002, -63.5], turns: 0, pan: -0.44336 },
  { id: "suspect_presidio", nodeId: "node_7b_broadway_south_aisle", feet: [-31.9, 9.002, -62.9], turns: 2, pan: -0.32550 },
] as const;

function setup(stopBefore = "act5_broadway_confrontation_and_hatch", zoneId: "zone_7a_alcatraz_powerhouse" | "zone_7b_cellhouse_broadway" = "zone_7b_cellhouse_broadway") {
  settingsStore.getState().update({ pointerLockLook: false });
  const progress = buildPlaytestProgress({
    id: stopBefore, title: stopBefore, stopBefore, zoneId, description: "", cameraNode: "", seenCinematics: [],
  }, "master");
  const store = createGameStore({ services: { storage: createMemorySaveStorage() } });
  store.setState({ phase: "playing", progress: { ...progress, zoneId }, seenCinematics: ["C1"] });
  const input = new InputManager({ getGamepads: () => [] });
  const runtime = new EngineRuntime({ store, input, initialTier: "mobile", onFootstep: () => undefined });
  const camera = new PerspectiveCamera(62, 16 / 9, 0.08, 260);
  const rig = runtime.controller;
  let now = 0;
  const frame = () => {
    runtime.frame(1 / 60, now += 1000 / 60, { camera, rect });
    camera.position.copy(rig.pose.eye);
    camera.quaternion.copy(rig.pose.quaternion);
    camera.updateMatrixWorld();
  };
  const surface = new EventTarget();
  const win = Object.assign(new EventTarget(), { document: new EventTarget() });
  input.attach(surface as HTMLElement, win as unknown as Window);
  function point(type: string, p: Vector3) {
    const { x, y } = p.clone().project(camera);
    expect(Math.max(Math.abs(x), Math.abs(y))).toBeLessThan(1);
    surface.dispatchEvent(Object.assign(new Event(type), {
      clientX: rect.width * (1 + x) / 2, clientY: rect.height * (1 - y) / 2,
      pointerId: 1, pointerType: "mouse", button: 0, buttons: type === "pointerdown" ? 1 : 0,
      isPrimary: true, movementX: 0, movementY: 0,
    }));
  }
  frame();
  return { store, rig, runtime, input, camera, frame, point };
}

afterEach(() => settingsStore.getState().reset());

describe("Broadway speakers sharing one confrontation", () => {
  for (const post of posts) {
    for (const mode of ["classic", "free"] as const) {
      for (const action of ["click", "interact"] as const) {
        it(`${mode} ${action} on ${post.id}'s torso focuses their own head and starts the conversation`, () => {
          const { store, rig, runtime, input, camera, frame, point } = setup();
          try {
            const speaker = standeeTargets(zoneId, store.getState().progress, "mobile").find(s => s.characterId === post.id)!;
            const torso = new Vector3(...speaker.base);
            torso.y += speaker.heightMeters * 0.55;
            expect(rig.restore({
              zoneId, mode, nodeId: post.nodeId, feet: post.feet, quarterTurns: post.turns,
              pan: { yaw: post.pan, pitch: -0.1 }, yaw: Math.atan2(post.feet[0] - torso.x, post.feet[2] - torso.z), pitch: -0.11,
            }).ok).toBe(true);
            frame();
            point("pointermove", torso);
            frame();
            expect(rig.navMode).toBe(mode);
            expect(runtime.focusedHotspot).toBe(talk);
            const marker = runtime.markers.find(m => m.kind === "focus")!;
            const head = new Vector3(...speaker.head).project(camera);
            expect(marker.x).toBeCloseTo(rect.width * (1 + head.x) / 2);
            expect(marker.y).toBeCloseTo(rect.height * (1 - head.y) / 2);
            if (action === "click") {
              point("pointerdown", torso);
              point("pointerup", torso);
            } else {
              // Play time can advance between selecting a body and pressing Interact.
              store.getState().tickPlayTime(1);
              input.injectAction("interact");
            }
            frame();
            expect(store.getState().dialogue?.treeId).toBe("tree_act5_broadway_double_cross");
          } finally {
            runtime.dispose();
          }
        });
      }
    }
  }

  it("keeps the cell partition opaque and evaluates each speaker's own 2.8 m radius", () => {
    const { rig, runtime } = setup();
    try {
      const nearby = (feet: readonly [number, number, number]) => {
        expect(rig.restore({ zoneId, mode: "free", feet, yaw: 0, pitch: 0, pan: { yaw: 0, pitch: 0 } }).ok).toBe(true);
        return rig.nearbyHotspots().filter(candidate => candidate.hotspot === talk);
      };
      const cell = nearby(posts[0].feet);
      expect(cell.map(c => c.speaker?.characterId)).toEqual(["suspect_palace"]);
      // The cell's head is under 2.8 m away, but the angle now passes through its north wall.
      expect(nearby([-34.5, 9.002, -65.6])).toHaveLength(0);
      expect(rig.canReachHotspot(talk)).toBe(false);
      expect(nearby(posts[1].feet).map(c => c.speaker?.characterId)).toEqual(["suspect_presidio"]);
      expect(rig.canReachHotspot(talk)).toBe(true);
      expect(rig.canReachHotspot(talk, cell[0]!.speaker)).toBe(false);
    } finally {
      runtime.dispose();
    }
  });

  it("keeps an unrelated dock speaker blocked from the steam manifold in Classic", () => {
    const zoneId = "zone_7a_alcatraz_powerhouse";
    const { rig, runtime } = setup("act5_puzzle_06_alcatraz_powerhouse", zoneId);
    try {
      const dockTalk = ZONE_SCENES[zoneId]!.hotspots.find(h => h.hotspotId === "hotspot_7a_dialogue_radar_and_powerhouse")!;
      const at = (nodeId: string) => {
        expect(rig.restore({ zoneId, mode: "classic", nodeId, yaw: 0, pitch: 0, pan: { yaw: 0, pitch: 0 } }).ok).toBe(true);
        return rig.canReachHotspot(dockTalk);
      };
      expect(at("node_7a_dock_landing")).toBe(true);
      expect(at("node_7a_steam_manifold")).toBe(false);
    } finally {
      runtime.dispose();
    }
  });

  it("does not open the conversation before the powerhouse solve even with the cell in sight", () => {
    const { rig, runtime } = setup("act5_puzzle_06_alcatraz_powerhouse");
    try {
      expect(rig.restore({ zoneId, mode: "free", feet: posts[0].feet, yaw: 1.35, pitch: 0, pan: { yaw: 0, pitch: 0 } }).ok).toBe(true);
      expect(rig.canReachHotspot(talk)).toBe(false);
      expect(rig.nearbyHotspots().some(c => c.hotspot === talk)).toBe(false);
    } finally {
      runtime.dispose();
    }
  });
});
