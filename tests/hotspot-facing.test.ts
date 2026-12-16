import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { isOnHotspotFront } from "../src/engine/camera/hotspot-facing.js";
import type { HotspotAnchor3D } from "../src/scenes/types.js";

const hotspot: HotspotAnchor3D = {
  hotspotId: "test_face",
  position: [3, 2, 4],
  markerPosition: [8, 2, 4],
  interactionRadiusMeters: 2,
  target: { kind: "bark", barkId: "test_face" },
};

const eyeAt = (degrees: number) => {
  const angle = degrees * Math.PI / 180;
  return new Vector3(3 + Math.sin(angle), 1, 4 + Math.cos(angle));
};

describe("directional hotspot cone", () => {
  it("uses the horizontal, unscaled facing from the interaction position", () => {
    const front = { ...hotspot, facing: { normal: [0, 50, 2] as const } };
    expect(isOnHotspotFront(front, eyeAt(0))).toBe(true);
    expect(isOnHotspotFront(front, eyeAt(180))).toBe(false);
    expect(isOnHotspotFront(front, eyeAt(90))).toBe(false);
    expect(isOnHotspotFront(front, eyeAt(70))).toBe(true);
    expect(isOnHotspotFront(front, eyeAt(70.01))).toBe(false);
  });

  it("honors a custom inclusive half-angle and rejects a missing horizontal direction", () => {
    const narrow = { ...hotspot, facing: { normal: [0, 0, 1] as const, halfAngleDeg: 35 } };
    expect(isOnHotspotFront(narrow, eyeAt(-35))).toBe(true);
    expect(isOnHotspotFront(narrow, eyeAt(-35.01))).toBe(false);
    expect(isOnHotspotFront(narrow, new Vector3(3, 7, 4))).toBe(false);
    expect(isOnHotspotFront({ ...hotspot, facing: { normal: [0, 2, 0] } }, eyeAt(0))).toBe(false);
    expect(isOnHotspotFront(hotspot, eyeAt(180))).toBe(true);
  });
});
