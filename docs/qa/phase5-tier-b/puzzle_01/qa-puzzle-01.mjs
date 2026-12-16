/**
 * Brief B1 browser check: puzzle 01 (fuse box) in the world view, on the real game path.
 *
 *   npx vite --port 5282 --strictPort
 *   node docs/qa/phase5-tier-b/puzzle_01/qa-puzzle-01.mjs [--base http://127.0.0.1:5282] [--only laptop-amateur]
 *        [--out <dir>] [--reduce-motion]
 *
 * Laptop (auto, mouse and keyboard) and Mobile with `puzzleView: "world"` (touch), each on
 * Amateur and Master Sleuth: solves the box through the 3D controls only (taps, a twist on a
 * riser fuse, blade drags, the wheel, strip keys) and writes stills before, open,
 * mid-interaction and solved, plus `qa-report.json`, next to this file.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const here = dirname(fileURLToPath(import.meta.url));
const arg = (name) => {
  const index = process.argv.indexOf(name);
  return index > 0 ? process.argv[index + 1] : undefined;
};
const base = arg("--base") ?? "http://127.0.0.1:5282";
const outDir = arg("--out") ? resolve(arg("--out")) : here;
const reduceMotion = process.argv.includes("--reduce-motion");
const only = arg("--only");
const PUZZLE = "puzzle_01_victorian_fuse_box";
const plan = JSON.parse(await readFile(resolve(here, "../../phase5-tier-a/plan-report.json"), "utf8"));
const anchor = plan.anchors.find((entry) => entry.puzzleId === PUZZLE);
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"],
});
const report = { url: base, runs: [] };

async function boot(page, preset, puzzleView, mode) {
  await page.goto(base);
  await page.waitForFunction(() => document.querySelector(".nd-title, .nd-game-root") !== null, null, { timeout: 120000 });
  await page.evaluate(async ({ preset, puzzleView, anchor, mode, reduceMotion }) => {
    const { gameStore } = await import("/src/state/game-store.ts");
    const { settingsStore } = await import("/src/state/settings.ts");
    const { CINEMATICS } = await import("/src/data/cinematics/index.ts");
    settingsStore.getState().update({ preferredNavMode: "classic", reduceMotion, subtitles: false, puzzleView });
    settingsStore.getState().setGraphicsPreset(preset);
    gameStore.getState().newCase(mode);
    gameStore.getState().skipCinematic?.();
    gameStore.getState().skipDialogue?.();
    const progress = gameStore.getState().progress;
    gameStore.setState({
      dialogue: null, cinematic: null, bark: null, panel: null, transition: null, toasts: [],
      seenCinematics: CINEMATICS.map((definition) => definition.id),
      progress: { ...progress, zoneId: anchor.zoneId },
    });
  }, { preset, puzzleView, anchor, mode, reduceMotion });
  await page.waitForFunction((zoneId) => window.__sotgg?.runtime?.controller.zoneId === zoneId, anchor.zoneId, { timeout: 120000 });
  await page.waitForFunction(() => document.querySelector(".nd-level-loading") === null, null, { timeout: 120000 }).catch(() => undefined);
  await page.waitForTimeout(2500);
  const placed = await page.evaluate((anchor) => {
    const { runtime } = window.__sotgg;
    return runtime.controller.restore({ zoneId: anchor.zoneId, mode: "classic", nodeId: anchor.classic.nodeId, pan: { yaw: 0, pitch: 0 }, quarterTurns: anchor.classic.quarterTurns, yaw: 0, pitch: 0 }).ok;
  }, anchor);
  await page.waitForTimeout(900);
  return placed;
}

async function waitPhase(page, phase, timeoutMs) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const now = await page.evaluate(async () => (await import("/src/puzzles/presentation/store.ts")).presentationStore.getState().phase);
    if (now === phase) return Date.now() - start;
    await page.waitForTimeout(100);
  }
  throw new Error(`phase ${phase} not reached in ${timeoutMs} ms`);
}

async function open(page) {
  await page.evaluate(({ hotspotId, puzzleId }) => {
    const { runtime, gameStore } = window.__sotgg;
    runtime.controller.beginInspection(hotspotId);
    gameStore.setState({ activePuzzle: { puzzleId, sessionId: Math.floor(performance.now()), replay: true }, panel: null, bark: null });
  }, anchor);
  await waitPhase(page, "open", 15000);
  const start = Date.now();
  while (Date.now() - start < 20000) {
    const status = await page.evaluate(async () => (await import("/src/puzzles/world/store.ts")).worldStageStore.getState().status);
    if (status === "ready" || status === "failed") break;
    await page.waitForTimeout(150);
  }
  await page.waitForTimeout(900);
}

async function state(page) {
  return page.evaluate(async () => {
    const { worldStageStore } = await import("/src/puzzles/world/store.ts");
    const { presentationStore } = await import("/src/puzzles/presentation/store.ts");
    const world = worldStageStore.getState();
    const info = window.__sotgg.renderer.info.render;
    return {
      phase: presentationStore.getState().phase,
      worldStatus: world.status,
      subFrameIndex: world.subFrameIndex,
      focused: world.focusedControlId,
      controls: world.controls,
      caption: world.caption,
      strip: document.querySelector(".nd-world-strip") !== null,
      panel: document.querySelector(".nd-scrim .nd-puzzle") !== null,
      sceneTriangles: info.triangles,
      sceneCalls: info.calls,
    };
  });
}

/** Model-side cost as rendered: visible meshes under the stage's model root. */
async function modelCost(page) {
  return page.evaluate(() => {
    const { scene } = window.__sotgg;
    const root = scene.getObjectByName("puzzle_01_fuse_box")?.parent;
    if (!root) return null;
    let triangles = 0;
    let draws = 0;
    root.traverseVisible((object) => {
      if (!object.isMesh || object.name.startsWith("HIT_")) return;
      const index = object.geometry.index;
      const count = (index ? index.count : object.geometry.attributes.position.count) / 3;
      const instances = object.isInstancedMesh ? object.count : 1;
      triangles += count * instances;
      draws += 1;
    });
    return { triangles, draws };
  });
}

/** Client position of a point on a HIT box: `local` in -1..1 of the box (x, y, z). */
async function screenOf(page, name, local = [0, 0, 1]) {
  return page.evaluate(({ name, local }) => {
    const { scene, camera, renderer } = window.__sotgg;
    const hit = scene.getObjectByName(name);
    const mesh = hit.isMesh ? hit : hit.children.find((child) => child.isMesh);
    mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox;
    const centre = box.getCenter(mesh.position.clone().set(0, 0, 0));
    const size = box.getSize(centre.clone());
    const point = centre.clone().add(size.multiply(centre.clone().set(local[0] / 2, local[1] / 2, local[2] / 2)));
    camera.updateMatrixWorld();
    mesh.localToWorld(point).project(camera);
    const rect = renderer.domElement.getBoundingClientRect();
    return { x: rect.left + ((point.x + 1) / 2) * rect.width, y: rect.top + ((1 - point.y) / 2) * rect.height };
  }, { name, local });
}

/**
 * Keyboard path: Tab or Shift+Tab along the strip's control list to `controlId`, as a player
 * does; the list expands and the camera moves to that control's sub-frame. On touch the player
 * works the whole device (every control is 44 px or more there), so this does nothing.
 */
async function focusControl(page, controlId, touch = false) {
  if (touch) return;
  const order = await page.$$eval(".nd-world-strip [data-ctl]", (buttons) => buttons.map((button) => button.dataset.ctl));
  let at = await page.evaluate(() => document.activeElement?.dataset?.ctl ?? null);
  if (at === null) {
    await page.focus(`.nd-world-strip [data-ctl="${order[0]}"]`);
    at = order[0];
  }
  const delta = order.indexOf(controlId) - order.indexOf(at);
  for (let i = 0; i < Math.abs(delta); i += 1) await page.keyboard.press(delta > 0 ? "Tab" : "Shift+Tab");
  await page.waitForTimeout(800);
}

async function tap(page, touch, point) {
  if (touch) await page.touchscreen.tap(point.x, point.y);
  else await page.mouse.click(point.x, point.y);
  await page.waitForTimeout(450);
}

async function drag(page, from, to, steps = 10) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= steps; i += 1) await page.mouse.move(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps);
  await page.mouse.up();
  await page.waitForTimeout(450);
}

async function twist(page, centre, degrees, r = 26) {
  await page.mouse.move(centre.x + r, centre.y);
  await page.mouse.down();
  for (let d = 5; d <= degrees; d += 5) {
    const a = (d * Math.PI) / 180;
    await page.mouse.move(centre.x + r * Math.cos(a), centre.y + r * Math.sin(a));
  }
  await page.mouse.up();
  await page.waitForTimeout(450);
}

async function still(page, file, stills) {
  if (!stills) return;
  await page.screenshot({ path: resolve(outDir, file), type: "jpeg", quality: 76 });
}

/**
 * The canonical fix, entirely through the 3D controls:
 *   throw Parlor Sconces to A (tap upper half), Parlor Chandelier to A (drag up): 18 A on the
 *   10 A riser fuse blows it (spark, sooted window). Tap Spare 3 (20 A, unscrews), tap Riser A
 *   (swap: 20 A in, the sooted fuse out), twist Riser B one detent (30 A in from the rack).
 *   Motor to B (drag down), Brake to B (wheel), Hall to B (] on the focused strip control).
 */
async function solve(page, run, { touch, stills, tag }) {
  const log = (step, extra = {}) => run.steps.push({ step, ...extra });
  await focusControl(page, "blade_sconces", touch);
  await tap(page, touch, await screenOf(page, "HIT_blade_sconces", [0, 0.55, 1]));
  log("sconces upper half", { text: (await state(page)).controls.blade_sconces });
  const up = await screenOf(page, "HIT_blade_chandelier", [0, 0.3, 1]);
  await drag(page, up, { x: up.x, y: up.y - 40 });
  log("chandelier drag up", { text: (await state(page)).controls.blade_chandelier, riserA: (await state(page)).controls.socket_riser_a });
  await page.waitForTimeout(250);
  await still(page, `p01-blown-${tag}.jpg`, stills);
  await focusControl(page, "socket_rack_3", touch);
  await tap(page, touch, await screenOf(page, "HIT_socket_rack_3"));
  log("tap spare 3", { text: (await state(page)).controls.socket_rack_3 });
  await page.waitForTimeout(300);
  await still(page, `p01-mid-${tag}.jpg`, stills);
  await tap(page, touch, await screenOf(page, "HIT_socket_riser_a"));
  log("tap riser A", { text: (await state(page)).controls.socket_riser_a });
  // On the phone the fuse is about 45 px across at the whole-box framing: twist inside it.
  await twist(page, await screenOf(page, "HIT_socket_riser_b"), 75, touch ? 14 : 26);
  log("twist riser B", { text: (await state(page)).controls.socket_riser_b });
  await focusControl(page, "blade_motor", touch);
  const motor = await screenOf(page, "HIT_blade_motor", [0, -0.2, 1]);
  await drag(page, motor, { x: motor.x, y: motor.y + 30 });
  log("motor drag down", { text: (await state(page)).controls.blade_motor });
  const brake = await screenOf(page, "HIT_blade_brake");
  await page.mouse.move(brake.x, brake.y);
  await page.mouse.wheel(0, 40);
  await page.waitForTimeout(450);
  log("brake wheel", { text: (await state(page)).controls.blade_brake });
  if (touch) {
    // Touch: a downward drag on the Back Hall Lamps blade.
    const hall = await screenOf(page, "HIT_blade_hall", [0, -0.2, 1]);
    await drag(page, hall, { x: hall.x, y: hall.y + 30 });
  } else {
    await focusControl(page, "blade_hall");
    await page.keyboard.press("BracketRight");
  }
  await page.waitForTimeout(600);
  log("hall ]", { text: (await state(page)).controls.blade_hall });
  run.solvedFrame = await state(page);
  await still(page, `p01-solved-${tag}.jpg`, stills);
  run.idleAfterMs = await waitPhase(page, "idle", 15000).catch(() => null);
  run.activePuzzleAfter = await page.evaluate(() => window.__sotgg.gameStore.getState().activePuzzle);
  run.solvedFlag = await page.evaluate(() => window.__sotgg.gameStore.getState().progress.flags?.includes?.("solved_puzzle_01_fuse_box") ?? null);
}

async function session(name, { viewport, preset, puzzleView, mode, touch, stills }) {
  if (only && only !== name) return;
  const context = await browser.newContext({ viewport, hasTouch: touch, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  const run = { name, steps: [] };
  const tag = touch ? "mobile" : "laptop";
  run.placed = await boot(page, preset, puzzleView, mode);
  await still(page, `p01-before-${tag}.jpg`, stills);
  await open(page);
  run.open = await state(page);
  run.modelCost = await modelCost(page);
  await still(page, `p01-open-${tag}.jpg`, stills);
  if (stills && !touch && !reduceMotion) {
    // The whole box, as a mouse player sees it once the strip focus leaves the controls.
    await page.evaluate(async () => (await import("/src/puzzles/world/store.ts")).worldStageStore.setState({ subFrameIndex: -1 }));
    await page.waitForTimeout(900);
    await still(page, `p01-whole-${tag}.jpg`, stills);
  }
  await solve(page, run, { touch, stills, tag });
  run.errors = errors.filter((text) => !/favicon|DevTools/.test(text));
  await context.close();
  report.runs.push(run);
}

try {
  await session("laptop-amateur", { viewport: { width: 1280, height: 720 }, preset: "laptop", puzzleView: "auto", mode: "amateur", touch: false, stills: true });
  await session("mobile-amateur", { viewport: { width: 390, height: 844 }, preset: "mobile", puzzleView: "world", mode: "amateur", touch: true, stills: true });
  await session("laptop-master", { viewport: { width: 1280, height: 720 }, preset: "laptop", puzzleView: "auto", mode: "master", touch: false, stills: false });
  await session("mobile-master", { viewport: { width: 390, height: 844 }, preset: "mobile", puzzleView: "world", mode: "master", touch: true, stills: false });
} finally {
  await browser.close();
  await writeFile(resolve(outDir, only ? `qa-report-${only}.json` : "qa-report.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report.runs.map((run) => ({ name: run.name, open: run.open?.worldStatus, cost: run.modelCost, steps: run.steps, idle: run.idleAfterMs, flag: run.solvedFlag, errors: run.errors })), null, 1));
}
