/**
 * Slice B2 browser check (check B6): puzzle 21's strongbox in the chandlery office wall.
 *
 *   npx vite --port 5283 --strictPort
 *   node docs/qa/phase5-tier-b/puzzle_21/capture.mjs [--base http://127.0.0.1:5283] [--only laptop|mobile]
 *        [--out <dir>] [--reduce-motion]
 *
 * For Laptop (auto) and Mobile (puzzleView "world"): a still before opening, once open, mid
 * interaction (stage 1 dialled by a real mouse drag round the dial, the lever just pulled) and
 * solved (stage 2 by mouse wheel, stage 3 by drag, the door swinging). Writes
 * `p21-<step>-<laptop|mobile>.jpg`, `contact-sheet.jpg` (via tile.py) and `qa-report.json`.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const here = dirname(fileURLToPath(import.meta.url));
const arg = (name, fallback) => {
  const index = process.argv.indexOf(name);
  return index > 0 ? process.argv[index + 1] : fallback;
};
const base = arg("--base", "http://127.0.0.1:5283");
const outDir = arg("--out", null) ? resolve(arg("--out", null)) : here;
const reduceMotion = process.argv.includes("--reduce-motion");
const only = arg("--only", null);
const PUZZLE = "puzzle_21_clipper_ship_safe";
const plan = JSON.parse(await readFile(resolve(here, "../../phase5-tier-a/plan-report.json"), "utf8"));
const anchor = plan.anchors.find((entry) => entry.puzzleId === PUZZLE);
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"],
});
const report = { base, runs: [] };

async function boot(page, preset, puzzleView) {
  await page.goto(base);
  await page.waitForFunction(() => document.querySelector(".nd-title, .nd-game-root") !== null, null, { timeout: 120000 });
  await page.evaluate(async ({ preset, puzzleView, anchor, reduceMotion }) => {
    const { gameStore } = await import("/src/state/game-store.ts");
    const { settingsStore } = await import("/src/state/settings.ts");
    const { CINEMATICS } = await import("/src/data/cinematics/index.ts");
    settingsStore.getState().update({ preferredNavMode: "classic", reduceMotion, subtitles: false, puzzleView });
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
  }, { preset, puzzleView, anchor, reduceMotion });
  await page.waitForFunction((zoneId) => window.__sotgg?.runtime?.controller.zoneId === zoneId, anchor.zoneId, { timeout: 120000 });
  await page.waitForFunction(() => document.querySelector(".nd-level-loading") === null, null, { timeout: 180000 }).catch(() => undefined);
  await page.waitForTimeout(3000);
  const placed = await page.evaluate((anchor) => {
    const { runtime } = window.__sotgg;
    return runtime.controller.restore({ zoneId: anchor.zoneId, mode: "classic", nodeId: anchor.classic.nodeId, pan: { yaw: 0, pitch: 0 }, quarterTurns: anchor.classic.quarterTurns, yaw: 0, pitch: 0 }).ok;
  }, anchor);
  await page.waitForTimeout(1200);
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
  await page.waitForFunction(async () => (await import("/src/puzzles/world/store.ts")).worldStageStore.getState().status === "ready", null, { timeout: 60000, polling: 200 }).catch(() => undefined);
  await page.waitForTimeout(1500);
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
      controls: world.controls,
      caption: world.caption,
      strip: document.querySelector(".nd-world-strip") !== null,
      panel: document.querySelector(".nd-scrim .nd-puzzle") !== null,
      triangles: info.triangles,
      calls: info.calls,
    };
  });
}

/** Client position of a point on a HIT box (local in -1..1 of the box). */
async function screenOf(page, name, local = [0, 0, 0]) {
  return page.evaluate(({ name, local }) => {
    const { scene, camera, renderer } = window.__sotgg;
    const hit = scene.getObjectByName(name);
    const mesh = hit.isMesh ? hit : hit.children.find((child) => child.isMesh);
    mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox;
    const centre = box.getCenter(mesh.position.clone().set(0, 0, 0));
    const size = box.getSize(centre.clone());
    const point = centre.clone().add(size.multiply(centre.clone().set(local[0] / 2, local[1] / 2, local[2] / 2)));
    mesh.updateWorldMatrix(true, false);
    mesh.localToWorld(point).project(camera);
    const rect = renderer.domElement.getBoundingClientRect();
    return { x: rect.left + ((point.x + 1) / 2) * rect.width, y: rect.top + ((1 - point.y) / 2) * rect.height };
  }, { name, local });
}

/** Drag round the dial: positive degrees clockwise on screen. */
async function dragDial(page, degrees) {
  const c = await screenOf(page, "HIT_dial");
  const edge = await screenOf(page, "HIT_dial", [0.6, 0, 1]);
  const r = Math.max(14, Math.abs(edge.x - c.x));
  const startDeg = -90;
  const at = (d) => {
    const a = ((startDeg + d) * Math.PI) / 180;
    return [c.x + r * Math.cos(a), c.y + r * Math.sin(a)];
  };
  await page.mouse.move(...at(0));
  await page.mouse.down();
  const sign = Math.sign(degrees);
  for (let d = 4; d <= Math.abs(degrees); d += 4) {
    await page.mouse.move(...at(sign * d));
    await page.waitForTimeout(12);
  }
  await page.mouse.move(...at(degrees));
  await page.mouse.up();
}

async function shot(page, name) {
  await page.screenshot({ path: resolve(outDir, name), type: "jpeg", quality: 78 });
}

async function run(label, viewport, preset, puzzleView) {
  const page = await browser.newPage({ viewport });
  const result = { name: `${label}-${puzzleView}` };
  page.on("pageerror", (error) => (result.errors ??= []).push(String(error)));
  result.placed = await boot(page, preset, puzzleView);
  await shot(page, `p21-before-${label}.jpg`);
  await open(page);
  result.open = await state(page);
  await shot(page, `p21-open-${label}.jpg`);
  // Stage 1 at the opening (whole-safe) framing on every size: the dial must be on screen and
  // draggable without "Closer view".
  // Stage 1: Middle watch, 6 bells, port pennant: drag anticlockwise to 3 (21 detents, 318 degrees).
  await dragDial(page, -318);
  await page.waitForTimeout(350);
  result.afterDrag = await state(page);
  const lever = await screenOf(page, "HIT_lever", [0.6, 0, 1]);
  await page.mouse.click(lever.x, lever.y);
  await page.waitForTimeout(120);
  result.afterSeat1 = await state(page);
  await shot(page, `p21-mid-${label}.jpg`);
  await page.waitForTimeout(500);
  if (label === "mobile") {
    // Portrait: the strip's "Closer view" (the manifest's dial-and-lever sub-frame) for stages 2 and 3.
    await page.click("[data-world-frame]");
    await page.waitForTimeout(1400);
    result.closer = await state(page);
    await shot(page, `p21-closer-${label}.jpg`);
  }
  // Stage 2: Forenoon watch, 4 bells, starboard: the wheel over the dial, 7 notches down (clockwise) to 10.
  const dial = await screenOf(page, "HIT_dial");
  await page.mouse.move(dial.x, dial.y);
  for (let i = 0; i < 7; i += 1) {
    await page.mouse.wheel(0, 40);
    await page.waitForTimeout(90);
  }
  await page.waitForTimeout(250);
  result.afterWheel = await state(page);
  // Pull the lever by dragging it down.
  const leverStart = await screenOf(page, "HIT_lever", [0.5, 0.3, 1]);
  await page.mouse.move(leverStart.x, leverStart.y);
  await page.mouse.down();
  for (let dy = 6; dy <= 48; dy += 6) await page.mouse.move(leverStart.x, leverStart.y + dy);
  await page.mouse.up();
  await page.waitForTimeout(600);
  result.afterSeat2 = await state(page);
  // Stage 3: First watch, 4 bells, port: anticlockwise 12 detents to 22 (184 degrees), then pull.
  await dragDial(page, -184);
  await page.waitForTimeout(350);
  result.afterDrag3 = await state(page);
  await page.mouse.click(lever.x, lever.y);
  await page.waitForTimeout(1050);
  result.solved = await state(page);
  await shot(page, `p21-solved-${label}.jpg`);
  result.idleAfterMs = await waitPhase(page, "idle", 15000).catch(() => null);
  result.solvedFlag = await page.evaluate(() => window.__sotgg.gameStore.getState().activePuzzle);
  await page.close();
  report.runs.push(result);
}

try {
  if (!only || only === "laptop") await run("laptop", { width: 1280, height: 720 }, "laptop", "auto");
  if (!only || only === "mobile") await run("mobile", { width: 390, height: 844 }, "mobile", "world");
} finally {
  await browser.close();
  await writeFile(resolve(outDir, "qa-report.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}
