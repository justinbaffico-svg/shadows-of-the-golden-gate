import { PerspectiveCamera, Scene, type WebGLRenderer } from "three";
import { describe, expect, it } from "vitest";
import { PerformanceGovernor } from "../PerformanceGovernor.js";

function fakeRenderer() {
  const info = {
    autoReset: true,
    render: { triangles: 0, calls: 0 },
    reset() {
      this.render.triangles = 0;
      this.render.calls = 0;
    },
  };
  const renderer = {
    info,
    shadowMap: { enabled: true, autoUpdate: true, needsUpdate: false, render: () => undefined },
    render(scene: Scene, camera: PerspectiveCamera) {
      if (info.autoReset) info.reset();
      // A scene pass, then onAfterRender as WebGLRenderer does.
      const isMain = scene.name === "main";
      info.render.triangles += isMain ? 10_000 : 1;
      info.render.calls += isMain ? 50 : 1;
      (scene.onAfterRender as (...args: unknown[]) => void)(renderer, scene, camera);
    },
  };
  return renderer;
}

describe("PerformanceGovernor with a post-processing draw callback", () => {
  it("measures visible load from the first scene pass and counts every pass in the total", () => {
    const renderer = fakeRenderer();
    const governor = new PerformanceGovernor({ zoneId: "zone_1a_parlor", preset: "laptop", now: () => 0 });
    const scene = new Scene();
    scene.name = "main";
    const quad = new Scene();
    const camera = new PerspectiveCamera();
    const draw = () => {
      renderer.render(scene, camera); // composer scene pass
      renderer.render(scene, camera); // e.g. AO normal pre-pass of the same scene
      renderer.render(quad, camera); // full-screen effect pass
    };
    for (let frame = 1; frame <= 180; frame += 1) {
      governor.renderFrame(renderer as unknown as WebGLRenderer, scene, camera, (frame * 1000) / 60, draw);
    }
    expect(governor.metrics.peakVisibleTriangles).toBe(10_000);
    expect(governor.metrics.peakVisibleDrawCalls).toBe(50);
    expect(governor.metrics.meanTrianglesPerFrame).toBe(20_001);
    // The hook is restored after every frame.
    expect(scene.onAfterRender).toBe(Scene.prototype.onAfterRender);
  });
});
