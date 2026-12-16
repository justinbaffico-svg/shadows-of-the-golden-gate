import { Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { quaternionFromLook } from "../../engine/camera/orientation.js";
import { panelMotion } from "../PuzzleHost.js";
import {
  anchorForHotspot,
  deviceFaceCorners,
  firstAnchorInZone,
  metasForZone,
  projectDeviceRect,
  resolveAnchor,
  toInspectionMeta,
} from "./inspection-meta.js";

/** Check A3 (docs/12 section 2.9): `toInspectionMeta` follows the section 2.3 table. */
describe("toInspectionMeta", () => {
  const hotspot = { position: [1, 2, 3] as const };

  it("defaults: focus on the hotspot, 0.57 m sphere, sight-line framing, no target colliders", () => {
    const meta = toInspectionMeta({ hotspotId: "h" }, hotspot);
    expect(meta.focus.toArray()).toEqual([1, 2, 3]);
    expect(meta.boundsRadius).toBeCloseTo(0.5 * Math.hypot(0.7, 0.7) * 1.15, 12);
    expect(meta.boundsRadius).toBeCloseTo(0.57, 2);
    expect(meta.preferredViewDirection).toBeUndefined();
    expect(meta.targetColliderIds).toEqual([]);
  });

  it("prefers the marker position over the interaction position", () => {
    const meta = toInspectionMeta({ hotspotId: "h" }, { position: [1, 2, 3], markerPosition: [4, 5, 6] });
    expect(meta.focus.toArray()).toEqual([4, 5, 6]);
  });

  it("overrides: offset focus, face size, reversed face normal, colliders", () => {
    const meta = toInspectionMeta(
      {
        hotspotId: "h",
        focusOffset: [0.5, -0.25, 1],
        faceNormal: [0, 0, 1],
        faceSize: [1.2, 0.5],
        targetColliderIds: ["obstacle:3"],
      },
      { position: [1, 2, 3], markerPosition: [4, 5, 6] },
    );
    expect(meta.focus.toArray()).toEqual([4.5, 4.75, 7]);
    expect(meta.boundsRadius).toBeCloseTo(0.5 * Math.hypot(1.2, 0.5) * 1.15, 12);
    expect(meta.preferredViewDirection?.toArray()).toEqual([-0, -0, -1]);
    expect(meta.targetColliderIds).toEqual(["obstacle:3"]);
  });
});

describe("device face geometry", () => {
  it("builds an upright rectangle on the face plane when a normal is given", () => {
    const anchor = resolveAnchor(
      "puzzle_01_victorian_fuse_box",
      { hotspotId: "h", faceNormal: [0, 0, 1], faceSize: [1, 0.5] },
      { position: [0, 1, 0] },
    );
    const corners = deviceFaceCorners(anchor, new Quaternion());
    const xs = corners.map((c) => c.x);
    const ys = corners.map((c) => c.y);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(1, 9);
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(0.5, 9);
    for (const corner of corners) expect(corner.z).toBeCloseTo(0, 9);
  });

  it("uses a camera-facing square of side 2 * boundsRadius without a normal", () => {
    const anchor = resolveAnchor("puzzle_01_victorian_fuse_box", { hotspotId: "h" }, { position: [0, 0, -2] });
    const view = quaternionFromLook({ yaw: 0, pitch: 0 });
    const corners = deviceFaceCorners(anchor, view);
    expect(corners[0].distanceTo(corners[1])).toBeCloseTo(2 * anchor.boundsRadius, 9);
    expect(corners[1].distanceTo(corners[2])).toBeCloseTo(2 * anchor.boundsRadius, 9);
  });

  it("projects a centred face to a centred rectangle in CSS pixels", () => {
    const anchor = resolveAnchor("puzzle_01_victorian_fuse_box", { hotspotId: "h" }, { position: [0, 0, -2] });
    const quaternion = quaternionFromLook({ yaw: 0, pitch: 0 });
    const rect = { left: 100, top: 50, width: 1280, height: 720 };
    const projected = projectDeviceRect(deviceFaceCorners(anchor, quaternion), {
      eye: new Vector3(0, 0, 0),
      quaternion,
      fov: 62,
      aspect: 1280 / 720,
      near: 0.08,
    }, rect)!;
    expect(projected.left + projected.width / 2).toBeCloseTo(100 + 640, 6);
    expect(projected.top + projected.height / 2).toBeCloseTo(50 + 360, 6);
    const expectedHeight = ((2 * anchor.boundsRadius) / 2 / Math.tan((62 * Math.PI) / 360)) * 360;
    expect(projected.height).toBeCloseTo(expectedHeight, 6);
  });

  it("refuses to project a face behind the camera", () => {
    const anchor = resolveAnchor("puzzle_01_victorian_fuse_box", { hotspotId: "h" }, { position: [0, 0, 2] });
    const quaternion = quaternionFromLook({ yaw: 0, pitch: 0 });
    expect(projectDeviceRect(deviceFaceCorners(anchor, quaternion), {
      eye: new Vector3(), quaternion, fov: 62, aspect: 1, near: 0.08,
    }, { left: 0, top: 0, width: 100, height: 100 })).toBeNull();
  });
});

describe("zone lookups", () => {
  it("hands the camera one meta per device hotspot of the zone", () => {
    const metas = metasForZone("zone_1d_cellar_workshop");
    expect(Object.keys(metas).sort()).toEqual([
      "hotspot_1d_puzzle_01_victorian_fuse_box",
      "hotspot_1d_puzzle_15_stained_glass_transom",
      "hotspot_1d_puzzle_16_dumbwaiter_car",
    ]);
    expect(metasForZone("zone_2c_plotting_bunker")).toEqual({});
  });

  it("finds the anchor of the opening hotspot, or the first device in the zone", () => {
    expect(anchorForHotspot("puzzle_16_gas_sconce_dumbwaiter_passage", "zone_1d_cellar_workshop", "hotspot_1d_puzzle_16_dumbwaiter_car")?.hotspotId)
      .toBe("hotspot_1d_puzzle_16_dumbwaiter_car");
    expect(anchorForHotspot("puzzle_01_victorian_fuse_box", "zone_1d_cellar_workshop", "hotspot_1d_puzzle_16_dumbwaiter_car")).toBeUndefined();
    expect(firstAnchorInZone("puzzle_09_columbiad_cannon_sight", "zone_4c_barbette_roof")?.hotspotId)
      .toBe("hotspot_4c_puzzle_columbiad_cannon_sight");
    expect(firstAnchorInZone("puzzle_09_columbiad_cannon_sight", "zone_4a_fort_courtyard")).toBeUndefined();
    expect(firstAnchorInZone("puzzle_09_columbiad_cannon_sight", "zone_1a_parlor")).toBeUndefined();
  });
});

describe("panel scale-in", () => {
  const panel = { left: 100, top: 50, width: 1000, height: 600 };

  it("starts at the device height over the panel height, clamped to [0.25, 0.9], from the device centre", () => {
    expect(panelMotion(panel, { left: 500, top: 200, width: 200, height: 300 })).toEqual({ origin: "500.0px 300.0px", startScale: 0.5 });
    expect(panelMotion(panel, { left: 0, top: 0, width: 10, height: 10 }).startScale).toBe(0.25);
    expect(panelMotion(panel, { left: 0, top: 0, width: 900, height: 900 }).startScale).toBe(0.9);
  });

  it("grows from screen centre when there is no device rectangle", () => {
    expect(panelMotion(panel, null).origin).toBe("500.0px 300.0px");
  });
});
