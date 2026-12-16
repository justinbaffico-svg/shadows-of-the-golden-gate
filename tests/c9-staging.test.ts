import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { Group, PerspectiveCamera, Raycaster, Vector3, type Mesh } from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { resolveStandee } from "../src/art/standees-manifest.js";
import { CinematicCamera } from "../src/cinematics/camera.js";
import type { CinematicPlayback } from "../src/cinematics/timeline.js";
import { getCinematic } from "../src/data/cinematics/index.js";
import { levelForZone } from "../src/levels/registry.js";
import { originYawRad } from "../src/levels/space.js";
import { stageCharacters } from "../src/scenes/CharacterStandees.js";
import { AMBUSH_DRONE, SENTINEL_CENTER, chamberShot } from "../src/scenes/loc6_palace/PalaceStoryProps.js";
import { createInitialProgress } from "../src/state/progression.js";
import { loadLevelMeshes } from "./support/level-geometry.js";

const zone = "zone_6c_sub_plinth_chamber";
const definition = getCinematic("C9")!;
const { markers } = levelForZone(zone)!;
const origin = markers.zones.find(entry => entry.zoneId === zone)!.origin;
const glb = resolve(__dirname, "../public", markers.glb.replace(/^\/+/, ""));
function playback(shotIndex: number): CinematicPlayback {
  return { definition, token: 1, shotIndex, beatIndex: shotIndex, visualZoneId: zone, shotStartedAt: 0, returnMode: "classic" };
}

describe("C9 claim and theft in the adopted chamber", () => {
  it("retains the claimed ring only until the cut to the wakes", () => {
    expect(definition.shots.map((_, i) => chamberShot(playback(i)))).toEqual([
      "ring-deduction", "drone-ambush", "slicker-snatch", undefined, undefined, undefined,
    ]);
    expect(chamberShot(null)).toBeUndefined();
  });

  // All tiers of the actual level, including the lip of the drum. A source-only checkout
  // can still check screen bounds, the adopted transform and glove contact without a GLB.
  let meshes: Mesh[] = [];
  beforeAll(async () => {
    if (existsSync(glb)) meshes = [...(await loadLevelMeshes(glb)).meshes];
  });

  const views = [[16 / 10, false], [16 / 10, true], [16 / 9, false], [16 / 9, true]] as const;
  it.each(views)("keeps the ring, drone and hood visible at aspect %s, reduced = %s", (aspect, reduced) => {
    const director = new CinematicCamera();
    const camera = new PerspectiveCamera(62, aspect, .05, 100);
    const scene = new Group(), room = new Group(), ring = new Group();
    scene.add(room);
    room.position.fromArray(origin.position);
    room.rotation.y = originYawRad(origin);
    room.add(ring);
    ring.name = "prop-sentinel_ring";
    ring.position.fromArray(SENTINEL_CENTER);

    for (const [i, shot] of definition.shots.entries()) {
      if (!chamberShot(playback(i))) continue;
      const [actor] = stageCharacters(zone, createInitialProgress("amateur"), "mobile", shot.standees);
      const figure = new Group();
      if (actor) {
        figure.name = `standee-${actor.characterId}-${actor.pose}`;
        figure.position.fromArray(actor.position);
        scene.add(figure);
      }
      for (const fraction of [0, .43, .5, 1]) {
        director.render(camera, scene, playback(i), fraction, reduced);
        camera.updateMatrixWorld();
        const visible = (label: string, point: Vector3) => {
          const context = `${shot.id} @ ${fraction} ${label}`;
          const ndc = point.clone().project(camera);
          expect(Math.abs(ndc.x), context).toBeLessThan(.94);
          expect(ndc.y, context).toBeGreaterThan(-.5); // above the subtitle
          expect(ndc.y, context).toBeLessThan(.68); // below the letterbox with headroom
          expect(Math.abs(ndc.z), context).toBeLessThan(1);
          const delta = point.clone().sub(camera.position);
          const ray = new Raycaster(camera.position, delta.clone().normalize(), 0, delta.length() - .001);
          expect(ray.intersectObjects(meshes, false)[0]?.object.name, context).toBeUndefined();
          return ndc;
        };
        const rim = (x: number, z: number) => ring.localToWorld(new Vector3(x, 0, z));
        const left = visible("left rim", rim(-.29, 0));
        const right = visible("right rim", rim(.29, 0));
        expect(right.x - left.x).toBeGreaterThan(.27);
        visible("near rim", rim(0, .29));
        visible("far rim", rim(0, -.29));
        if (shot.id !== "ring-deduction") visible("drone", room.localToWorld(new Vector3(...AMBUSH_DRONE)));
        if (shot.id !== "slicker-snatch") continue;
        expect(actor?.pose).toBe("slicker_snatch");
        const art = resolveStandee(actor!.characterId, actor!.pose)!;
        // CharacterQuad faces its authored mark toward the eye. Sample opaque pixels
        // in the actual slicker_snatch painting, measured from its upper left.
        const facing = camera.position.clone().sub(new Vector3(...actor!.position));
        figure.rotation.y = Math.atan2(facing.x, facing.z);
        const pixel = (u: number, v: number) => figure.localToWorld(
          new Vector3((u - .5) * art.widthMeters, (1 - v) * art.heightMeters, 0));
        visible("hood", pixel(.26, .12));
        visible("face", pixel(.26, .26));
        const glove = pixel(.08, .425);
        visible("glove", glove);
        expect(glove.distanceTo(rim(.29, 0))).toBeLessThan(.04);
        if (reduced || fraction >= .5) {
          expect(ring.position.y).toBeGreaterThan(SENTINEL_CENTER[1] + .35);
          expect(ring.rotation.x).toBeGreaterThan(1);
        } else if (fraction === 0) {
          expect(ring.position.toArray()).toEqual(SENTINEL_CENTER);
        } else {
          expect(ring.position.y).toBeGreaterThan(SENTINEL_CENTER[1]);
          expect(ring.position.y).toBeLessThan(SENTINEL_CENTER[1] + .35);
        }
      }
    }
  });
});
