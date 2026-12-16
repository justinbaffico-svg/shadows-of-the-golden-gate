import { Group, PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it, vi } from "vitest";
import { CinematicCamera, sampleCinematicCamera } from "../src/cinematics/camera.js";
import { CinematicProps } from "../src/cinematics/props.js";
import type { EngineCinematicShot } from "../src/contracts/cinematics.js";
import { CINEMATICS, getCinematic } from "../src/data/cinematics/index.js";
import { validateCinematics } from "../src/data/cinematics/validate.js";
import { CINEMATIC_VALIDATION_ASSETS } from "../src/data/cinematics/validation-assets.js";
import { levelForZone } from "../src/levels/registry.js";
import { localToLevel } from "../src/levels/space.js";
import { clipperReveal, PAINTING_OPEN_RAD, SAFE_DOOR_OPEN_RAD } from "../src/scenes/loc3_wharf/WharfStoryProps.js";
import { stageCharacters, standeeTargets } from "../src/scenes/CharacterStandees.js";
import { ZONE_SCENES } from "../src/scenes/index.js";
import { createInitialProgress } from "../src/state/progression.js";

describe("Story close-ups in adopted rooms", () => {
  it("hands off to a view of the host and keeps the reunion in frame during the closing drift", () => {
    const progress = { ...createInitialProgress("amateur"), flags: ["solved_puzzle_13_assay_triad_vault"] as const };
    const cast = standeeTargets("zone_1a_parlor", progress, "laptop");
    expect(cast).toHaveLength(4);
    const handoff = getCinematic("C10")!.handoff;
    const node = ZONE_SCENES.zone_1a_parlor!.cameraNodes.find(n => n.nodeId === handoff.cameraNode)!;
    const camera = new PerspectiveCamera(62, 1.6, 0.05, 100);
    camera.position.fromArray(node.position);
    camera.quaternion.fromArray(node.quaternion);
    camera.updateMatrixWorld();
    const host = new Vector3(...cast.find(c => c.characterId === "client")!.head).project(camera);
    expect(Math.abs(host.x)).toBeLessThan(0.25);
    expect(Math.abs(host.y)).toBeLessThan(0.4);
    expect(Math.abs(host.z)).toBeLessThan(1);

    const shot = getCinematic("C11")!.shots[0] as EngineCinematicShot;
    for (const fraction of [0, 0.5, 1]) {
      const pose = sampleCinematicCamera(shot, fraction, false)!;
      camera.position.copy(pose.eye);
      camera.quaternion.copy(pose.quaternion);
      camera.updateMatrixWorld();
      for (const member of cast) {
        const head = new Vector3(...member.head).project(camera);
        expect(Math.abs(head.x)).toBeLessThan(0.8);
        expect(Math.abs(head.y)).toBeLessThan(0.55);
        expect(Math.abs(head.z)).toBeLessThan(1);
      }
    }
  });

  it("reserves the arcade for the Oracle until the mechanic's entrance, even with the witness flag set", () => {
    const progress = { ...createInitialProgress("amateur"), flags: ["witnessed_oracle_cloned_voice"] as const };
    const shots = getCinematic("C2")!.shots;
    const cast = shots.map(s => s.emptyStage ? [] : stageCharacters("zone_3c_penny_arcade", progress, "laptop", s.standees));
    expect(cast.map(figures => figures.map(f => f.characterId))).toEqual([[], [], ["suspect_cable"]]);
    expect(stageCharacters("zone_3c_penny_arcade", progress, "laptop")).toHaveLength(1);
  });

  // Physical subjects in room space, independent of the camera marks.
  for (const [id, name, point] of [
    ["C5", "oracle-tray", [5.9, 0.69, -3.145]],
    ["C7", "safe-painting", [2.2, 1.65, -6.47]],
    ["C7", "alley-window", [4, 1.675, -2.2]],
  ] as const) {
    it(`centres the ${name} throughout the shot with both motion settings`, () => {
      const shot = getCinematic(id)!.shots.find(s => s.id === name) as EngineCinematicShot;
      const origin = levelForZone(shot.zoneId)!.markers.zones.find(z => z.zoneId === shot.zoneId)!.origin;
      const subject = new Vector3(...localToLevel(origin, point));
      for (const reduced of [true, false]) for (const fraction of [0, 0.5, 1]) {
        const pose = sampleCinematicCamera(shot, fraction, reduced)!;
        const camera = new PerspectiveCamera(62, 1.6, 0.05, 100);
        camera.position.copy(pose.eye);
        camera.quaternion.copy(pose.quaternion);
        camera.updateMatrixWorld();
        const p = subject.clone().project(camera);
        expect(Math.abs(p.x)).toBeLessThan(0.2);
        expect(Math.abs(p.y)).toBeLessThan(0.25);
        expect(Math.abs(p.z)).toBeLessThan(1);
      }
    });
  }

  it("slides a rigid tray without accumulating offsets or squeezing the ring", () => {
    const scene = new Group(), booth = new Group(), tray = new Group();
    const cue = getCinematic("C5")!.shots[0]!.propCues![0]!;
    booth.name = cue.prop;
    tray.name = "oracle-fortune-tray";
    tray.userData = { openZ: 0.455, closedZ: 0.215 };
    scene.add(booth);
    booth.add(tray);
    const props = new CinematicProps();
    for (const t of [0, 1, 0, 1]) {
      props.apply(scene, cue, t);
      expect(tray.position.z).toBeCloseTo(t ? 0.215 : 0.455);
      expect(tray.scale.z).toBe(1);
    }
  });

  it("swings the painting left before opening the safe to the right", () => {
    expect(Math.abs(clipperReveal(0).painting)).toBe(0);
    expect(clipperReveal(0.19)).toEqual({ painting: PAINTING_OPEN_RAD, door: 0 });
    expect(clipperReveal(1)).toEqual({ painting: PAINTING_OPEN_RAD, door: SAFE_DOOR_OPEN_RAD });
  });

  it.each(["C5", "C7"])("%s holds the evidence in view before an instantaneous reduced-motion cut", id => {
    const director = new CinematicCamera(), camera = new PerspectiveCamera(), scene = new Group();
    const definition = getCinematic(id)!;
    const shot = definition.shots[0] as EngineCinematicShot;
    const playback = { definition, token: 1, beatIndex: 0, shotIndex: 0, visualZoneId: shot.zoneId, shotStartedAt: 0, returnMode: "classic" } as const;
    const apply = vi.spyOn(director.props, "apply");
    const poses = [0, 0.1, 0.25, 0.9].map(fraction => {
      director.render(camera, scene, playback, fraction, true);
      return camera.position.toArray();
    });
    expect(poses.every(p => p.every((value, index) => value === poses[0]![index]))).toBe(true);
    expect(apply.mock.calls.map(([, , time]) => time)).toEqual([0, 0, 1, 1]);
  });

  it("rejects a close-up that would push through its subject", () => {
    const broken = CINEMATICS.map(c => c.id === "C5" ? {
      ...c, shots: c.shots.map(s => s.id === "oracle-tray" ? { ...s, meters: 2 } : s),
    } : c);
    expect(validateCinematics(broken, CINEMATIC_VALIDATION_ASSETS)).toContainEqual(expect.stringContaining("crosses its subject"));
  });
});
