import { Euler, Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { easePose } from "./hooks.js";
import { TAP_SLOP_PX, beginDrag, defaultStepControl, endDrag, hitUv, moveDrag, screenAngleDelta, sourceForModality, wheelSteps } from "./input.js";
import { faceQuaternion, mountFromAnchor, mountToWorld, subFramePose } from "./mount.js";
import { dialDetentPose, focusOutline, glassFusePose, handwheelPose, knifeSwitchPose, knifeThrowOf, needleGaugePose, sparkOpacity } from "./parts/index.js";
import { worldStageLive, WORLD_STAGE_INITIAL } from "./store.js";
import type { WorldControlSpec } from "./types.js";
import { resolvePuzzleView } from "./view-mode.js";

const ROTARY: WorldControlSpec = { id: "dial", label: "Dial", drag: { kind: "rotary", detentDegrees: 15 } };
const LINEAR: WorldControlSpec = { id: "lever", label: "Lever", drag: { kind: "linear", axis: "y", detentPx: 20 } };
const PRESS: WorldControlSpec = { id: "button", label: "Button", drag: { kind: "press" } };

describe("view choice per session (owner decision D4)", () => {
  it("auto: world on Laptop and Ultra, panel on Mobile; panel and world force; no view means panel", () => {
    expect(resolvePuzzleView("auto", "laptop", true)).toBe("world");
    expect(resolvePuzzleView("auto", "ultra", true)).toBe("world");
    expect(resolvePuzzleView("auto", "mobile", true)).toBe("panel");
    expect(resolvePuzzleView("world", "mobile", true)).toBe("world");
    expect(resolvePuzzleView("panel", "ultra", true)).toBe("panel");
    for (const setting of ["auto", "world", "panel"] as const) {
      for (const tier of ["mobile", "laptop", "ultra"] as const) expect(resolvePuzzleView(setting, tier, false)).toBe("panel");
    }
  });

  it("the stage is live only while it shows a session that has not failed", () => {
    expect(worldStageLive(WORLD_STAGE_INITIAL)).toBe(false);
    const shown = { ...WORLD_STAGE_INITIAL, shown: { puzzleId: "puzzle_15_stained_glass_transom" as const, sessionId: 3 } };
    expect(worldStageLive({ ...shown, status: "loading" })).toBe(true);
    expect(worldStageLive({ ...shown, status: "ready" })).toBe(true);
    expect(worldStageLive({ ...shown, status: "failed" })).toBe(false);
  });
});

describe("input mapping (mouse, touch, keyboard, DualSense)", () => {
  it("a rotary drag sends one step per detent, clockwise positive, and is not a tap", () => {
    const centre = { x: 100, y: 100 };
    let track = beginDrag(ROTARY, "pointer", 150, 100, centre);
    const sent: number[] = [];
    // Quarter turn clockwise on screen (right -> bottom) in small moves: 90 / 15 = 6 detents.
    for (let degrees = 5; degrees <= 90; degrees += 5) {
      const a = (degrees * Math.PI) / 180;
      const result = moveDrag(track, 100 + 50 * Math.cos(a), 100 + 50 * Math.sin(a));
      track = result.track;
      for (const input of result.inputs) if (input.kind === "step") sent.push(input.delta);
    }
    expect(sent).toEqual([1, 1, 1, 1, 1, 1]);
    expect(endDrag(track)).toBeNull();
    expect(screenAngleDelta(centre, 150, 100, 100, 50)).toBeCloseTo(-90);
  });

  it("a linear drag steps per detentPx along its axis (down = +1)", () => {
    let track = beginDrag(LINEAR, "touch", 0, 0, { x: 0, y: 0 });
    const result = moveDrag(track, 3, 45);
    track = result.track;
    expect(result.inputs.map((input) => (input.kind === "step" ? input.delta : 0))).toEqual([1, 1]);
    expect(moveDrag(track, 3, 0).inputs.map((input) => (input.kind === "step" ? input.delta : 0))).toEqual([-1, -1]);
    expect(result.inputs[0]).toMatchObject({ controlId: "lever", source: "touch" });
  });

  it("a short press is an activate with the hit position; past the tap slop it is not", () => {
    const track = moveDrag(beginDrag(PRESS, "pointer", 10, 10, { x: 0, y: 0 }), 12, 11).track;
    expect(endDrag(track, { u: 0.2, v: -0.5 })).toEqual({ kind: "activate", controlId: "button", source: "pointer", at: { u: 0.2, v: -0.5 } });
    const moved = moveDrag(beginDrag(PRESS, "pointer", 10, 10, { x: 0, y: 0 }), 10 + TAP_SLOP_PX, 10).track;
    expect(endDrag(moved)).toBeNull();
  });

  it("the wheel steps rotary and linear controls per notch and ignores presses", () => {
    const first = wheelSteps(ROTARY, 0, 100);
    expect(first.inputs.map((input) => (input.kind === "step" ? input.delta : 0))).toEqual([1, 1]);
    expect(first.carried).toBe(20);
    expect(wheelSteps(ROTARY, first.carried, -60).inputs).toHaveLength(1);
    expect(wheelSteps(PRESS, 0, 400).inputs).toEqual([]);
  });

  it("hit positions normalise to -1..1 with +v up, and strip input is tagged by modality", () => {
    const box = { min: { x: -0.1, y: -0.2 }, max: { x: 0.1, y: 0.2 } };
    const hit = hitUv({ x: 0.1, y: 0.1 }, box);
    expect(hit.u).toBe(1);
    expect(hit.v).toBeCloseTo(0.5);
    expect(hitUv({ x: -1, y: -1 }, box)).toEqual({ u: -1, v: -1 });
    expect(sourceForModality("ps5_dualsense")).toBe("gamepad");
    expect(sourceForModality("mouse_keyboard")).toBe("keyboard");
    expect(sourceForModality("mobile_touch")).toBe("touch");
    expect(defaultStepControl([PRESS, LINEAR, ROTARY])?.id).toBe("lever");
  });
});

describe("mount resolver", () => {
  it("turns model +Z onto the anchor's face normal with +Y up", () => {
    for (const normal of [[-1, 0, 0], [0, 0, 1], [0.6, 0, 0.8], [0, 0, -1]] as const) {
      const q = new Quaternion(...faceQuaternion(normal));
      const z = new Vector3(0, 0, 1).applyQuaternion(q);
      const y = new Vector3(0, 1, 0).applyQuaternion(q);
      expect(z.x).toBeCloseTo(normal[0]);
      expect(z.z).toBeCloseTo(normal[2]);
      expect(y.y).toBeCloseTo(1);
    }
  });

  it("faces a device without a normal toward the camera, horizontally", () => {
    const mount = mountFromAnchor({ hotspotId: "h", focus: [0, 1, 0] }, [0, 1.7, 3]);
    expect(mount.source).toBe("camera");
    const point = mountToWorld(mount, [0, 0, 1]);
    expect(point[0]).toBeCloseTo(0);
    expect(point[1]).toBeCloseTo(1);
    expect(point[2]).toBeCloseTo(1);
  });

  it("a sub-frame's camera looks at its target from its eye", () => {
    const mount = mountFromAnchor({ hotspotId: "h", focus: [5, 1, 0], faceNormal: [-1, 0, 0] }, [0, 0, 0]);
    const pose = subFramePose(mount, { id: "near", label: "Near", eye: [0, 0, 0.4], target: [0, 0, 0] });
    expect(pose.eye[0]).toBeCloseTo(4.6);
    const forward = new Vector3(0, 0, -1).applyQuaternion(new Quaternion(...pose.quaternion));
    expect(forward.x).toBeCloseTo(1);
  });
});

describe("shared parts are pure functions of state", () => {
  it("knife switch, gauge, handwheel and dial", () => {
    expect(knifeSwitchPose(0).rotation).toEqual([0, 0, 0]);
    // A (-1) tips the free end (+Z) up: the rotated +Z axis has a positive Y component.
    const tipY = (pose: ReturnType<typeof knifeSwitchPose>) => new Vector3(0, 0, 1).applyEuler(new Euler(...(pose.rotation ?? [0, 0, 0]))).y;
    expect(tipY(knifeSwitchPose(-1))).toBeGreaterThan(0.5);
    expect(tipY(knifeSwitchPose(1))).toBeLessThan(-0.5);
    expect(knifeThrowOf("a", "a", "b")).toBe(-1);
    expect(knifeThrowOf("off", "a", "b")).toBe(0);
    const sweep = (250 * Math.PI) / 180;
    expect(needleGaugePose(0, 0, 100).rotation?.[2]).toBeCloseTo(sweep / 2);
    expect(needleGaugePose(100, 0, 100).rotation?.[2]).toBeCloseTo(-sweep / 2);
    expect(needleGaugePose(500, 0, 100).rotation?.[2]).toBeCloseTo(-sweep / 2);
    expect(handwheelPose(3, 12).rotation?.[2]).toBeCloseTo(-Math.PI / 2);
    expect(handwheelPose(12, 12, 0.01).offset?.[2]).toBeCloseTo(0.01);
    // +1 (a clockwise drag) turns the dial clockwise as seen from +Z: a negative Z rotation.
    expect(dialDetentPose(0, 24).rotation).toEqual([0, 0, 0]);
    expect(dialDetentPose(6, 24).rotation?.[2]).toBeCloseTo(-Math.PI / 2);
    expect(dialDetentPose(1, 24).rotation?.[2]).toBeCloseTo(-Math.PI / 12);
    expect(dialDetentPose(-1, 24).rotation?.[2]).toBeCloseTo((-23 * Math.PI) / 12);
    expect(glassFusePose({ seated: false }).visible).toBe(false);
    expect(glassFusePose({ seated: true, lifted: true }).offset?.[2]).toBeGreaterThan(0);
  });

  it("eased poses take the short way round a dial wrap", () => {
    const next = easePose({ offset: [0, 0, 0], rotation: [0, 0, (23 * Math.PI) / 12], scale: 1 }, { rotation: [0, 0, 0] }, 0.5);
    expect(next.rotation[2]).toBeGreaterThan((23 * Math.PI) / 12);
  });

  it("spark flash and focus outline", () => {
    expect(sparkOpacity(-1, 260)).toBe(0);
    expect(sparkOpacity(30, 260)).toBeGreaterThan(0.9);
    expect(sparkOpacity(260, 260)).toBe(0);
    const outline = focusOutline({ min: new Vector3(-1, -1, 0), max: new Vector3(1, 1, 0.5) }, 0);
    expect(outline).toHaveLength(4);
    expect(outline.every((point) => point.z > 0.5)).toBe(true);
  });
});
