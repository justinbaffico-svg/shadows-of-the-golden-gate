/**
 * Slice B0 browser check: the fixture mechanism standing in for puzzle 01 in the real game.
 *
 *   npx vite --port 5281 --strictPort
 *   node docs/qa/phase5-tier-b/qa-world-fixture.mjs [--base http://127.0.0.1:5281]
 *
 * Laptop (auto): strip instead of panel, scene live (no hold, no CSS blur), mouse drag on the
 * wheel and a tap on the blade's lower half solve it, then the machine returns to idle.
 * Laptop (panel): the DOM panel as in tier A. Mobile (auto): the panel. Mobile (world): strip
 * plus edge vignette. Writes `fixture/*.jpg` and `fixture/qa-report.json` next to this file.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const here = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(here, "fixture");
const baseArg = process.argv.indexOf("--base");
const base = baseArg > 0 ? process.argv[baseArg + 1] : "http://127.0.0.1:5281";
const PUZZLE = "puzzle_01_victorian_fuse_box";
const url = `${base}/?worldFixture=${PUZZLE}`;
const plan = JSON.parse(await readFile(resolve(here, "../phase5-tier-a/plan-report.json"), "utf8"));
const anchor = plan.anchors.find((entry) => entry.puzzleId === PUZZLE);
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"],
});
const report = { url, runs: [] };

async function boot(page, preset, puzzleView) {
  await page.goto(url);
  await page.waitForFunction(() => document.querySelector(".nd-title, .nd-game-root") !== null, null, { timeout: 90000 });
  await page.evaluate(async ({ preset, puzzleView, anchor }) => {
    const { gameStore } = await import("/src/state/game-store.ts");
    const { settingsStore } = await import("/src/state/settings.ts");
    const { CINEMATICS } = await import("/src/data/cinematics/index.ts");
    settingsStore.getState().update({ preferredNavMode: "classic", reduceMotion: false, subtitles: false, puzzleView });
    settingsStore.getState().setGraphicsPreset(preset);
    gameStore.getState().newCase("amateur");
    gameStore.getState().skipCinematic?.();
    gameStore.getState().skipDialogue?.();
    const progress = gameStore.getState().progress;
    gameStore.setState({
      dialogue: null, cinematic: null, bark: null, panel: null, transition: null, toasts: [],
      seenCinematics: CINEMATICS.map((definition) => definition.id),
      progress: { ...progress, zoneId: anchor.zoneId },
    });
  }, { preset, puzzleView, anchor });
  await page.waitForFunction((zoneId) => window.__sotgg?.runtime?.controller.zoneId === zoneId, anchor.zoneId, { timeout: 90000 });
  await page.waitForFunction(() => document.querySelector(".nd-level-loading") === null, null, { timeout: 120000 }).catch(() => undefined);
  await page.waitForTimeout(2500);
  const placed = await page.evaluate((anchor) => {
    const { runtime } = window.__sotgg;
    return runtime.controller.restore({ zoneId: anchor.zoneId, mode: "classic", nodeId: anchor.classic.nodeId, pan: { yaw: 0, pitch: 0 }, quarterTurns: anchor.classic.quarterTurns, yaw: 0, pitch: 0 }).ok;
  }, anchor);
  await page.waitForTimeout(900);
  return placed;
}

/** Poll the presentation phase (an async predicate is not awaited by waitForFunction). */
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
  await waitPhase(page, "open", 10000);
  await page.waitForTimeout(700);
}

async function state(page) {
  return page.evaluate(async () => {
    const { worldStageStore } = await import("/src/puzzles/world/store.ts");
    const { presentationStore } = await import("/src/puzzles/presentation/store.ts");
    const world = worldStageStore.getState();
    const viewport = document.querySelector(".nd-viewport");
    const frameBefore = window.__sotgg.renderer.info.render.frame;
    await new Promise((done) => { let n = 0; const tick = () => (++n >= 30 ? done() : requestAnimationFrame(tick)); requestAnimationFrame(tick); });
    return {
      phase: presentationStore.getState().phase,
      held: presentationStore.getState().held,
      worldStatus: world.status,
      controls: world.controls,
      strip: document.querySelector(".nd-world-strip") !== null,
      panel: document.querySelector(".nd-scrim .nd-puzzle") !== null,
      blur: viewport?.dataset.presentationBlur ?? null,
      worldStageAttr: viewport?.dataset.worldStage ?? null,
      framesOver30: window.__sotgg.renderer.info.render.frame - frameBefore,
    };
  });
}

/** Client position of a model point (HIT box centre, offset in its local units). */
async function screenOf(page, name, local = [0, 0, 0]) {
  return page.evaluate(({ name, local }) => {
    const { scene, camera, renderer } = window.__sotgg;
    const hit = scene.getObjectByName(name);
    const mesh = hit.isMesh ? hit : hit.children.find((child) => child.isMesh);
    mesh.geometry.computeBoundingBox();
    const centre = mesh.geometry.boundingBox.getCenter(mesh.position.clone().set(0, 0, 0));
    const size = mesh.geometry.boundingBox.getSize(centre.clone());
    const point = centre.clone().add(size.multiply(centre.clone().set(local[0] / 2, local[1] / 2, local[2] / 2)));
    mesh.localToWorld(point).project(camera);
    const rect = renderer.domElement.getBoundingClientRect();
    return { x: rect.left + ((point.x + 1) / 2) * rect.width, y: rect.top + ((1 - point.y) / 2) * rect.height };
  }, { name, local });
}

async function laptopWorld() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const run = { name: "laptop-auto" };
  run.placed = await boot(page, "laptop", "auto");
  await page.screenshot({ path: resolve(outDir, "fixture-before-laptop.jpg"), type: "jpeg", quality: 74 });
  await open(page);
  run.open = await state(page);
  await page.screenshot({ path: resolve(outDir, "fixture-open-laptop.jpg"), type: "jpeg", quality: 74 });
  // Mouse: drag a third of a turn clockwise around the wheel (30 degree detents: 4 steps).
  const c = await screenOf(page, "HIT_wheel");
  const r = 40;
  await page.mouse.move(c.x + r, c.y);
  await page.mouse.down();
  for (let degrees = 10; degrees <= 125; degrees += 5) {
    const a = (degrees * Math.PI) / 180;
    await page.mouse.move(c.x + r * Math.cos(a), c.y + r * Math.sin(a));
  }
  await page.mouse.up();
  await page.waitForTimeout(400);
  run.afterWheel = await state(page);
  await page.screenshot({ path: resolve(outDir, "fixture-mid-laptop.jpg"), type: "jpeg", quality: 74 });
  // Keyboard: focus moves along the strip's control list; "]" steps the focused control.
  await page.keyboard.press("BracketLeft");
  await page.keyboard.press("BracketRight");
  // Tap the blade's lower half: line B, solved on Amateur (wheel at 4).
  const blade = await screenOf(page, "HIT_blade", [0, -0.6, 1]);
  await page.mouse.click(blade.x, blade.y);
  await page.waitForTimeout(500);
  run.solvedFrame = await state(page);
  await page.screenshot({ path: resolve(outDir, "fixture-solved-laptop.jpg"), type: "jpeg", quality: 74 });
  run.idleAfterMs = await waitPhase(page, "idle", 12000).catch(() => null);
  run.activePuzzleAfter = await page.evaluate(() => window.__sotgg.gameStore.getState().activePuzzle);
  run.after = await state(page);
  run.errors = [];
  await page.close();
  report.runs.push(run);
}

async function simple(name, viewport, preset, puzzleView, still) {
  const page = await browser.newPage({ viewport });
  const run = { name };
  run.placed = await boot(page, preset, puzzleView);
  await open(page);
  run.open = await state(page);
  if (still) await page.screenshot({ path: resolve(outDir, still), type: "jpeg", quality: 74 });
  await page.close();
  report.runs.push(run);
}

try {
  await laptopWorld();
  await simple("laptop-panel", { width: 1280, height: 720 }, "laptop", "panel", "fixture-panel-laptop.jpg");
  await simple("mobile-auto", { width: 390, height: 844 }, "mobile", "auto", "fixture-panel-mobile.jpg");
  await simple("mobile-world", { width: 390, height: 844 }, "mobile", "world", "fixture-open-mobile.jpg");
} finally {
  await browser.close();
  await writeFile(resolve(outDir, "qa-report.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}
