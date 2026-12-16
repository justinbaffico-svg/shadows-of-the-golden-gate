/**
 * First-look hitches: the entered zone is compiled and warm-drawn before it is revealed.
 */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  PREWARM_SETTLE_FRAMES,
  PREWARM_TIMEOUT_MS,
  ZonePrewarm,
  drawWarmFrame,
  sceneTextures,
  type PrewarmEntry,
  type PrewarmStep,
} from "../src/engine/graphics/prewarm.js";

function harness() {
  const log: string[] = [];
  let finish: () => void = () => undefined;
  let clock = 0;
  const prewarm = new ZonePrewarm();
  const job = {
    now: () => clock,
    compile: () => {
      log.push("compile");
      return new Promise<void>((resolve) => (finish = resolve));
    },
    warmRender: () => log.push("warmRender"),
  };
  return {
    log,
    prewarm,
    step: (entry: Partial<PrewarmEntry> = {}): PrewarmStep =>
      prewarm.step({ zoneId: "zone_a", levelId: "level_a", geometryReady: true, behindTransition: false, ...entry }, job),
    compiled: async () => {
      finish();
      await Promise.resolve();
      await Promise.resolve();
    },
    advance: (ms: number) => (clock += ms),
  };
}

async function runToRelease(h: ReturnType<typeof harness>, entry: Partial<PrewarmEntry> = {}) {
  for (let frame = 0; frame <= PREWARM_SETTLE_FRAMES; frame += 1) expect(h.step(entry)).toBe("hold");
  expect(h.step(entry)).toBe("hold"); // still compiling: nothing is drawn
  await h.compiled();
  expect(h.step(entry)).toBe("hold"); // the warm render draws this frame itself
  expect(h.step(entry)).toBe("release");
  expect(h.step(entry)).toBe("idle");
}

describe("ZonePrewarm", () => {
  it("compiles and warm-draws before the zone is revealed", async () => {
    const h = harness();
    expect(h.step({ geometryReady: false })).toBe("loading");
    expect(h.prewarm.pending).toBe(true);
    expect(h.log).toEqual([]);
    for (let frame = 0; frame <= PREWARM_SETTLE_FRAMES; frame += 1) expect(h.step()).toBe("hold");
    expect(h.log).toEqual(["compile"]);
    expect(h.step()).toBe("hold");
    expect(h.log).toEqual(["compile"]);
    await h.compiled();
    expect(h.step()).toBe("hold");
    expect(h.log).toEqual(["compile", "warmRender"]);
    expect(h.prewarm.pending).toBe(true);
    expect(h.step()).toBe("release");
    expect(h.prewarm.pending).toBe(false);
  });

  it("holds again behind a transition or a level change, not for a door walked through", async () => {
    const h = harness();
    await runToRelease(h);
    expect(h.step({ zoneId: "zone_b" })).toBe("idle");
    await runToRelease(h, { zoneId: "zone_c", behindTransition: true });
    await runToRelease(h, { zoneId: "zone_d", levelId: "level_b" });
  });

  it("ignores the compile of a zone that was left before it finished", async () => {
    const h = harness();
    for (let frame = 0; frame <= PREWARM_SETTLE_FRAMES; frame += 1) h.step();
    const next = { zoneId: "zone_b", levelId: "level_b" };
    expect(h.step({ ...next, geometryReady: false })).toBe("loading");
    await h.compiled();
    expect(h.step({ ...next, geometryReady: false })).toBe("loading");
    expect(h.log).toEqual(["compile"]);
    await runToRelease(h, next);
  });

  it("gives the view back if the compile never settles", () => {
    const h = harness();
    for (let frame = 0; frame <= PREWARM_SETTLE_FRAMES; frame += 1) h.step();
    h.advance(PREWARM_TIMEOUT_MS + 1);
    expect(h.step()).toBe("release");
    expect(h.step()).toBe("idle");
  });
});

describe("warm frame", () => {
  function fixture() {
    const ready = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    ready.needsUpdate = true;
    const scene = new THREE.Scene();
    const shown = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ map: ready }));
    const hidden = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ map: new THREE.Texture() }));
    hidden.visible = false;
    const neverCulled = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
    neverCulled.frustumCulled = false;
    scene.add(shown, hidden, neverCulled);
    return { scene, ready, shown, neverCulled };
  }

  it("collects only textures that have pixels", () => {
    const { scene, ready } = fixture();
    expect([...sceneTextures(scene)]).toEqual([ready]);
  });

  it("uploads textures first, draws unculled, then restores culling", () => {
    const { scene, shown, neverCulled } = fixture();
    const log: string[] = [];
    const renderer = {
      initTexture: () => log.push("initTexture"),
      info: { reset: () => undefined },
    } as unknown as THREE.WebGLRenderer;
    drawWarmFrame(renderer, scene, () => log.push(`draw culled=${shown.frustumCulled}`));
    expect(log).toEqual(["initTexture", "draw culled=false"]);
    expect(shown.frustumCulled).toBe(true);
    expect(neverCulled.frustumCulled).toBe(false);
  });
});
