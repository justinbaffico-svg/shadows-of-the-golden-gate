import { describe, expect, it } from "vitest";
import {
  CUTOUT_LIMIT_DEG,
  INERTIA_MS,
  INITIAL_VIEW,
  MIN_ON_SCREEN,
  applyDeadzone,
  clampPan,
  clampRotation,
  clampView,
  clampZoom,
  faceForYaw,
  fitObject,
  flipEdgeOnMs,
  flipYawAt,
  inertiaVelocity,
  isDetailDiscoverable,
  maxPanFor,
  normalizeDeg,
  panBy,
  rectInUnitSquare,
  rotateByDrag,
  sheetThicknessPx,
  zoomAbout,
  type ClampContext,
} from "./examine-math.js";

const viewport = { w: 1000, h: 600 };
const object = { w: 400, h: 300 };
const sheet: ClampContext = { shape: "sheet", maxZoom: 3, object, viewport };
const cutout: ClampContext = { shape: "cutout", maxZoom: 3, object: { w: 400, h: 400 }, viewport };

describe("face selection (check E2)", () => {
  it("is the front while cos(yaw) >= 0, at every quarter turn", () => {
    expect(faceForYaw(0)).toBe("front");
    expect(faceForYaw(90)).toBe("front");
    expect(faceForYaw(180)).toBe("back");
    expect(faceForYaw(270)).toBe("front");
    expect(faceForYaw(90.5)).toBe("back");
    expect(faceForYaw(269.5)).toBe("back");
    expect(faceForYaw(-180)).toBe("back");
    expect(faceForYaw(360)).toBe("front");
  });

  it("normalises angles into (-180, 180]", () => {
    expect(normalizeDeg(180)).toBe(180);
    expect(normalizeDeg(-180)).toBe(180);
    expect(normalizeDeg(270)).toBe(-90);
    expect(normalizeDeg(-450)).toBe(-90);
  });
});

describe("rotation clamps (check E2)", () => {
  it("sheet: yaw is free, pitch stops at 80", () => {
    for (const yaw of [0, 90, 180, 270, 725]) expect(clampRotation(yaw, 0, "sheet").yawDeg).toBe(yaw);
    expect(clampRotation(0, 95, "sheet").pitchDeg).toBe(80);
    expect(clampRotation(0, -95, "sheet").pitchDeg).toBe(-80);
  });

  it("cutout: yaw and pitch stay within 65 of the current face, so it is never seen edge-on", () => {
    expect(clampRotation(0, 0, "cutout")).toEqual({ yawDeg: 0, pitchDeg: 0 });
    expect(clampRotation(80, 0, "cutout").yawDeg).toBe(CUTOUT_LIMIT_DEG);
    expect(clampRotation(-80, 0, "cutout").yawDeg).toBe(-CUTOUT_LIMIT_DEG);
    expect(clampRotation(180, 0, "cutout").yawDeg).toBe(180);
    expect(clampRotation(100, 0, "cutout").yawDeg).toBe(180 - CUTOUT_LIMIT_DEG);
    // 270 is a quarter turn short of a whole turn, so it belongs to the front (centre 360).
    expect(clampRotation(270, 0, "cutout").yawDeg).toBe(360 - CUTOUT_LIMIT_DEG);
    expect(clampRotation(90, 0, "cutout").yawDeg).toBe(CUTOUT_LIMIT_DEG);
    expect(clampRotation(-100, 0, "cutout").yawDeg).toBe(-180 + CUTOUT_LIMIT_DEG);
    expect(clampRotation(0, 70, "cutout").pitchDeg).toBe(CUTOUT_LIMIT_DEG);
    // Dragging from the limit cannot cross the edge.
    let view = { ...INITIAL_VIEW };
    for (let step = 0; step < 50; step++) view = rotateByDrag(view, 40, 0, cutout);
    expect(view.yawDeg).toBe(CUTOUT_LIMIT_DEG);
    expect(faceForYaw(view.yawDeg)).toBe("front");
  });

  it("drag is 0.4 degrees per pixel", () => {
    const view = rotateByDrag(INITIAL_VIEW, 100, -50, sheet);
    expect(view.yawDeg).toBeCloseTo(40);
    expect(view.pitchDeg).toBeCloseTo(20);
  });
});

describe("zoom (check E2)", () => {
  it("stays within [1, maxZoom]", () => {
    expect(clampZoom(0.5, 3)).toBe(1);
    expect(clampZoom(1, 3)).toBe(1);
    expect(clampZoom(3, 3)).toBe(3);
    expect(clampZoom(9, 3)).toBe(3);
    expect(clampZoom(9, 5)).toBe(5);
  });

  it("zooming about a point keeps that point under the cursor", () => {
    const point = { x: 120, y: -60 };
    const next = zoomAbout(INITIAL_VIEW, 2, point, sheet);
    expect(next.zoom).toBe(2);
    // The object point under the cursor before: (point - pan) / zoom.
    const before = { x: (point.x - INITIAL_VIEW.panX) / 1, y: (point.y - INITIAL_VIEW.panY) / 1 };
    const after = { x: (point.x - next.panX) / next.zoom, y: (point.y - next.panY) / next.zoom };
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });

  it("stops at max zoom and recentres at zoom 1", () => {
    let view = INITIAL_VIEW;
    for (let step = 0; step < 20; step++) view = zoomAbout(view, 1.15, { x: 150, y: 90 }, sheet);
    expect(view.zoom).toBe(3);
    const pinned = zoomAbout(view, 1.15, { x: 150, y: 90 }, sheet);
    expect(pinned).toEqual(view);
    for (let step = 0; step < 20; step++) view = zoomAbout(view, 1 / 1.15, { x: -200, y: 40 }, sheet);
    expect(view).toEqual({ ...INITIAL_VIEW, yawDeg: 0, pitchDeg: 0 });
  });
});

describe("pan (check E2)", () => {
  it("does nothing at zoom 1", () => {
    expect(panBy(INITIAL_VIEW, 300, 300, sheet)).toEqual(INITIAL_VIEW);
    expect(clampPan(200, -200, 1, object, viewport)).toEqual({ panX: 0, panY: 0 });
  });

  it("keeps 25 percent of the object on screen at each edge", () => {
    const zoom = 2;
    const shownW = object.w * zoom;
    const shownH = object.h * zoom;
    const edges = [
      { panX: 1e6, panY: 0 },
      { panX: -1e6, panY: 0 },
      { panX: 0, panY: 1e6 },
      { panX: 0, panY: -1e6 },
    ];
    for (const edge of edges) {
      const pan = clampPan(edge.panX, edge.panY, zoom, object, viewport);
      const visibleW = Math.min(pan.panX + shownW / 2, viewport.w / 2) - Math.max(pan.panX - shownW / 2, -viewport.w / 2);
      const visibleH = Math.min(pan.panY + shownH / 2, viewport.h / 2) - Math.max(pan.panY - shownH / 2, -viewport.h / 2);
      expect(visibleW).toBeGreaterThanOrEqual(MIN_ON_SCREEN * shownW - 1e-6);
      expect(visibleH).toBeGreaterThanOrEqual(MIN_ON_SCREEN * shownH - 1e-6);
      // And the clamp is tight: exactly 25 percent at the edge being pushed.
      if (edge.panX) expect(visibleW).toBeCloseTo(MIN_ON_SCREEN * shownW);
      if (edge.panY) expect(visibleH).toBeCloseTo(MIN_ON_SCREEN * shownH);
    }
  });

  it("an object larger than the screen still keeps the screen covered", () => {
    expect(maxPanFor(1000, 3, 600)).toBe(300 + 1500 - 600);
  });

  it("clampView re-applies the pan limit when zoom drops", () => {
    const zoomed = clampView({ ...INITIAL_VIEW, zoom: 3, panX: 900, panY: 0 }, sheet);
    const out = clampView({ ...zoomed, zoom: 1.2 }, sheet);
    expect(out.panX).toBeCloseTo(maxPanFor(object.w, 1.2, viewport.w));
  });
});

describe("hidden detail discoverability", () => {
  const front = { minZoom: 1 };
  const back2 = { minZoom: 2 };
  it("needs its face within 60 degrees of the viewer", () => {
    expect(isDetailDiscoverable(front, "front", { yawDeg: 0, pitchDeg: 0, zoom: 1 })).toBe(true);
    expect(isDetailDiscoverable(front, "front", { yawDeg: 59, pitchDeg: 0, zoom: 1 })).toBe(true);
    expect(isDetailDiscoverable(front, "front", { yawDeg: 61, pitchDeg: 0, zoom: 1 })).toBe(false);
    expect(isDetailDiscoverable(front, "front", { yawDeg: 90, pitchDeg: 0, zoom: 1 })).toBe(false);
    expect(isDetailDiscoverable(front, "front", { yawDeg: 180, pitchDeg: 0, zoom: 1 })).toBe(false);
    expect(isDetailDiscoverable(front, "back", { yawDeg: 180, pitchDeg: 0, zoom: 1 })).toBe(true);
    expect(isDetailDiscoverable(front, "back", { yawDeg: 270, pitchDeg: 0, zoom: 1 })).toBe(false);
    expect(isDetailDiscoverable(front, "front", { yawDeg: 40, pitchDeg: 50, zoom: 1 })).toBe(false);
  });
  it("needs its zoom and its condition", () => {
    expect(isDetailDiscoverable(back2, "back", { yawDeg: 180, pitchDeg: 0, zoom: 1.99 })).toBe(false);
    expect(isDetailDiscoverable(back2, "back", { yawDeg: 180, pitchDeg: 0, zoom: 2 })).toBe(true);
    expect(isDetailDiscoverable(front, "front", { yawDeg: 0, pitchDeg: 0, zoom: 1 }, false)).toBe(false);
  });
});

describe("flip, inertia, sticks, layout", () => {
  it("a flip turns exactly half a turn in 350 ms and passes the cutout limits in under 120 ms", () => {
    expect(flipYawAt(0, 0)).toBe(0);
    expect(flipYawAt(0, 175)).toBeCloseTo(90);
    expect(flipYawAt(0, 350)).toBe(180);
    expect(flipYawAt(30, 1000)).toBe(210);
    expect(flipEdgeOnMs(90 - CUTOUT_LIMIT_DEG)).toBeLessThan(120);
  });

  it("drag inertia decays to nothing over 250 ms", () => {
    expect(inertiaVelocity(2, 0)).toBe(2);
    expect(inertiaVelocity(2, INERTIA_MS / 2)).toBeCloseTo(1);
    expect(inertiaVelocity(2, INERTIA_MS)).toBe(0);
    expect(inertiaVelocity(2, 900)).toBe(0);
  });

  it("stick deadzone", () => {
    expect(applyDeadzone(0.1)).toBe(0);
    expect(applyDeadzone(1)).toBe(1);
    expect(applyDeadzone(-1)).toBe(-1);
    expect(applyDeadzone(0.575)).toBeCloseTo(0.5);
  });

  it("fits the object into the stage with its aspect (cutouts square)", () => {
    const fitted = fitObject("sheet", [28, 21], { w: 1280, h: 500 });
    expect(fitted.w / fitted.h).toBeCloseTo(4 / 3, 1);
    expect(fitted.h).toBeLessThanOrEqual(500 * 0.78 + 1);
    const phone = fitObject("sheet", [28, 21], { w: 390, h: 560 });
    expect(phone.w).toBeLessThanOrEqual(390 * 0.8 + 1);
    const square = fitObject("cutout", [6, 22], { w: 1280, h: 500 });
    expect(square.w).toBe(square.h);
  });

  it("sheet edges are never thinner than 3 px", () => {
    expect(sheetThicknessPx(0.1, [28, 21], 500)).toBe(3);
    expect(sheetThicknessPx(3, [16, 16], 480)).toBeCloseTo(9);
    expect(sheetThicknessPx(50, [16, 16], 480)).toBe(12);
  });

  it("rects", () => {
    expect(rectInUnitSquare([0, 0, 1, 1])).toBe(true);
    expect(rectInUnitSquare([0.5, 0.5, 0.6, 0.1])).toBe(false);
    expect(rectInUnitSquare([-0.1, 0, 0.2, 0.2])).toBe(false);
    expect(rectInUnitSquare([0.1, 0.1, 0, 0.2])).toBe(false);
  });
});
