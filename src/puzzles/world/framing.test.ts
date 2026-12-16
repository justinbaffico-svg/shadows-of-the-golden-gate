import { PerspectiveCamera, Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { defaultFrameInsets, subFrameInArea, wholeDeviceFrame } from "./framing.js";
import { mountFromAnchor, mountToWorld } from "./mount.js";
import { sightBox, sightPlanes } from "./sight.js";
import type { Vec3 } from "./types.js";

/** Screen position (CSS px) of a mount-space point from a pose. */
function project(pose: { eye: Vec3; quaternion: readonly [number, number, number, number] }, viewport: { width: number; height: number }, point: Vec3) {
  const camera = new PerspectiveCamera(62, viewport.width / viewport.height, 0.08, 100);
  camera.position.set(...pose.eye);
  camera.quaternion.copy(new Quaternion(...pose.quaternion));
  camera.updateMatrixWorld();
  const p = new Vector3(...point).project(camera);
  return { x: ((p.x + 1) / 2) * viewport.width, y: ((1 - p.y) / 2) * viewport.height };
}

const mount = mountFromAnchor({ hotspotId: "h", focus: [3, 1.5, -2], faceNormal: [-1, 0, 0] }, [0, 1.5, -2]);
const bounds = { min: [-0.4, -0.5, -0.2], max: [0.4, 0.5, 0.1] } as const;

describe("tier B framing: the device fills the space the strip leaves free", () => {
  for (const viewport of [{ width: 1280, height: 720 }, { width: 390, height: 844 }]) {
    it(`centres and fits the whole device above the strip at ${viewport.width} x ${viewport.height}`, () => {
      const insets = defaultFrameInsets(viewport, viewport.width > 640 ? 153 : 265);
      const pose = wholeDeviceFrame({ mount, bounds, viewport, insets, camera: { fov: 62, near: 0.08 } });
      const corners: Vec3[] = [];
      for (const x of [bounds.min[0], bounds.max[0]]) for (const y of [bounds.min[1], bounds.max[1]]) corners.push([x, y, bounds.max[2]]);
      const points = corners.map((corner) => project(pose, viewport, mountToWorld(mount, corner)));
      const xs = points.map((p) => p.x);
      const ys = points.map((p) => p.y);
      // Inside the free area.
      expect(Math.min(...xs)).toBeGreaterThanOrEqual(insets.left - 0.5);
      expect(Math.max(...xs)).toBeLessThanOrEqual(viewport.width - insets.right + 0.5);
      expect(Math.min(...ys)).toBeGreaterThanOrEqual(insets.top - 0.5);
      expect(Math.max(...ys)).toBeLessThanOrEqual(viewport.height - insets.bottom + 0.5);
      // Centred in it.
      const centre = project(pose, viewport, mountToWorld(mount, [0, 0, bounds.max[2]]));
      expect(centre.y).toBeCloseTo((insets.top + viewport.height - insets.bottom) / 2, 0);
      expect(centre.x).toBeCloseTo((insets.left + viewport.width - insets.right) / 2, 0);
      // And the subject: the limiting axis is filled to the margin (90%).
      const fillY = (Math.max(...ys) - Math.min(...ys)) / (viewport.height - insets.top - insets.bottom);
      const fillX = (Math.max(...xs) - Math.min(...xs)) / (viewport.width - insets.left - insets.right);
      expect(Math.max(fillX, fillY)).toBeCloseTo(0.9, 2);
    });
  }

  it("a sub-frame keeps its view direction and puts its target at the centre of the free area", () => {
    const viewport = { width: 390, height: 844 };
    const insets = defaultFrameInsets(viewport, 265);
    const frame = { id: "f", label: "F", eye: [0, 0.2, 1.1] as Vec3, target: [0, 0.2, 0] as Vec3 };
    const pose = subFrameInArea({ mount, frame, viewport, insets, camera: { fov: 62, near: 0.08 } });
    const target = project(pose, viewport, mountToWorld(mount, frame.target));
    expect(target.y).toBeCloseTo((insets.top + viewport.height - insets.bottom) / 2, 0);
    expect(target.x).toBeCloseTo(viewport.width / 2, 0);
  });

  it("the sight box covers the space in front of the face only", () => {
    const box = sightBox(bounds);
    const planes = sightPlanes(mount, box);
    const inside = (local: Vec3) => planes.every((plane) => plane.distanceToPoint(new Vector3(...mountToWorld(mount, local))) < 0);
    expect(inside([0, 0, 0.6])).toBe(true);
    expect(inside([0.3, -0.4, 2])).toBe(true);
    expect(inside([0, 0, 0.05])).toBe(false); // the face itself
    expect(inside([0, 0, -0.5])).toBe(false); // behind the device
    expect(inside([0.8, 0, 0.6])).toBe(false); // beside it
    expect(inside([0, 0.9, 0.6])).toBe(false); // above it
  });
});
