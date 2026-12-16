/**
 * Tier A puzzle presentation in the real game (docs/12 section 2.9, checks A5, A6 and A7).
 *
 *   npx vite --port 5261 --strictPort                        # in another terminal
 *   npx tsx scripts/verify-puzzle-presentation.ts            # writes the stand points (A4)
 *   node scripts/qa-puzzle-presentation.mjs [--only puzzle_01] [--modes free,classic]
 *
 * For every device anchor in docs/qa/phase5-tier-a/plan-report.json it loads the anchor's zone,
 * stands the sleuth on the recorded Free Roam stand point (or the recorded Classic node), opens
 * the puzzle the way a hotspot does (inspection on the hotspot + `activePuzzle`), and measures:
 *   A5  the projected device rectangle in the settled still: height >= 35 % of the view and
 *       centre within 10 % of the view centre on both axes (Free Roam runs);
 *   A6  `renderer.info.render.frame` does not advance over 60 animation frames while open;
 *   A7  after Step back the eye is within 1 cm and 0.5 degrees of the pose before opening;
 *   and that the panel mounted within 1.5 s of `activePuzzle` being set.
 * Story gates are bypassed on purpose (hotspot condition satisfied in progress, `replay: true`):
 * this measures presentation, not story reachability.
 *
 * Writes docs/qa/phase5-tier-a/qa-report.json, and for the --stills puzzles (default 01, 09, 24;
 * first anchor) `<puzzleId>-{before,settled,open}-{laptop,mobile}[-classic].jpg` plus a contact
 * sheet `sheet-<mode>.jpg`. Options: --url (default http://127.0.0.1:5261), --out, --only
 * <substring of hotspot or puzzle id>, --modes <csv>, --viewports <csv>, --stills <csv|none>.
 *
 * Anchor tuning (one shot at a time on a busy machine):
 *   --anchor <hotspotId>   run exactly that anchor
 *   --anchor-stills        save the pushed-in held frame (panel hidden) of every Free Roam run as
 *                          anchors/<hotspotId>-<viewport>.jpg
 *   --quick                skip A6 and the A7 step-back measurement; writes qa-report-quick-*.json
 *   --anchor-sheet         tile anchors/*.jpg into anchors-contact-sheet.jpg (laptop) and
 *                          anchors-contact-sheet-mobile.jpg after the run
 *   --sheet-only           only tile the existing anchor stills
 * e.g. node scripts/qa-puzzle-presentation.mjs --url http://localhost:5267 --modes free \
 *        --viewports laptop --stills none --quick --anchor-stills --anchor hotspot_3e_puzzle_midnight_radar_navigation
 */
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");

function option(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const baseUrl = option("url", "http://127.0.0.1:5261");
const outDir = resolve(option("out", "docs/qa/phase5-tier-a"));
const only = option("only", "");
const modes = option("modes", "free,classic").split(",");
const viewportNames = option("viewports", "laptop,mobile").split(",");
const stillsOption = option("stills", "puzzle_01_victorian_fuse_box,puzzle_09_columbiad_cannon_sight,puzzle_24_midnight_bay_radar_navigation");
const stillPuzzles = stillsOption === "none" ? [] : stillsOption.split(",");
/** Exact hotspot id: run only that one anchor (for re-tuning one shot at a time). */
const anchorOnly = option("anchor", "");
/** Save the pushed-in held frame of every anchor run as `anchors/<hotspotId>-<viewport>.jpg`. */
const anchorStills = process.argv.includes("--anchor-stills");
/** Skip A6 and the Step back / A7 measurement (stills and A5 only; much faster on a busy machine). */
const quick = process.argv.includes("--quick");
/** After the run, tile every `anchors/*-<viewport>.jpg` into `anchors-contact-sheet[-mobile].jpg`. */
const anchorSheet = process.argv.includes("--anchor-sheet");
/** Only tile the existing anchor stills into the contact sheets; no browser runs. */
const sheetOnly = process.argv.includes("--sheet-only");
const anchorDir = resolve(outDir, "anchors");

const VIEWPORTS = {
  laptop: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, preset: "laptop" },
  mobile: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, preset: "mobile" },
};
const PUSH_LIMIT_MS = 1500;

const report = JSON.parse(await readFile(resolve(outDir, "plan-report.json"), "utf8"));
const anchors = report.anchors
  .filter((anchor) => !only || anchor.hotspotId.includes(only) || anchor.puzzleId.includes(only))
  .filter((anchor) => !anchorOnly || anchorOnly.split(",").includes(anchor.hotspotId))
  .sort((a, b) => (a.zoneId < b.zoneId ? -1 : a.zoneId > b.zoneId ? 1 : 0));
const firstAnchorOf = new Map();
for (const anchor of report.anchors) if (!firstAnchorOf.has(anchor.puzzleId)) firstAnchorOf.set(anchor.puzzleId, anchor.hotspotId);

await mkdir(outDir, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"],
});

/** Start a case in the page and silence everything that could take the camera away. */
async function startGame(page, preset, navMode) {
  await page.goto(baseUrl);
  await page.waitForFunction(() => document.querySelector(".nd-title, .nd-game-root") !== null, null, { timeout: 60000 });
  await page.evaluate(async ({ preset, navMode }) => {
    const { gameStore } = await import("/src/state/game-store.ts");
    const { settingsStore } = await import("/src/state/settings.ts");
    const { CINEMATICS } = await import("/src/data/cinematics/index.ts");
    settingsStore.getState().update({ preferredNavMode: navMode, reduceMotion: false, subtitles: false });
    settingsStore.getState().setGraphicsPreset(preset);
    gameStore.getState().newCase("amateur");
    gameStore.getState().skipCinematic?.();
    gameStore.getState().skipDialogue?.();
    gameStore.setState({
      dialogue: null, cinematic: null, bark: null, panel: null, transition: null, toasts: [],
      seenCinematics: CINEMATICS.map((definition) => definition.id),
    });
  }, { preset, navMode });
  await page.waitForFunction(() => window.__sotgg?.runtime !== undefined, null, { timeout: 60000 });
}

/** Satisfy the hotspot's condition and move to its zone. */
async function enterZone(page, anchor) {
  const changed = await page.evaluate(async ({ zoneId, hotspotId }) => {
    const { gameStore } = await import("/src/state/game-store.ts");
    const { ZONE_SCENES } = await import("/src/scenes/index.ts");
    const hotspot = ZONE_SCENES[zoneId].hotspots.find((entry) => entry.hotspotId === hotspotId);
    const condition = hotspot.condition ?? {};
    const state = gameStore.getState();
    const progress = state.progress;
    const add = (list, extra) => [...new Set([...list, ...(extra ?? [])])];
    const forbidden = new Set(condition.forbiddenFlags ?? []);
    gameStore.setState({
      progress: {
        ...progress,
        zoneId,
        flags: add(progress.flags, condition.requiredFlags).filter((flag) => !forbidden.has(flag)),
        inventory: add(progress.inventory, condition.requiredItems),
        clues: add(progress.clues, condition.requiredClues),
        ...(condition.era ? { era: condition.era } : {}),
        ...(condition.timeOfDay ? { timeOfDay: condition.timeOfDay } : {}),
      },
      dialogue: null, cinematic: null, bark: null, panel: null, transition: null, activePuzzle: null, secondChanceFailure: null,
    });
    return progress.zoneId !== zoneId;
  }, anchor);
  await page.waitForFunction((zoneId) => window.__sotgg?.runtime?.controller.zoneId === zoneId, anchor.zoneId, { timeout: 30000 });
  await page.waitForFunction(() => document.querySelector(".nd-level-loading") === null, null, { timeout: 90000 }).catch(() => undefined);
  await page.waitForTimeout(changed ? 2500 : 600);
}

/** Stand on the recorded pose. */
async function place(page, anchor, mode) {
  const result = await page.evaluate(({ anchor, mode }) => {
    const { runtime, gameStore } = window.__sotgg;
    gameStore.setState({ dialogue: null, bark: null, panel: null, activePuzzle: null });
    const snapshot = mode === "free"
      ? { zoneId: anchor.zoneId, mode: "free", nodeId: undefined, pan: { yaw: 0, pitch: 0 }, quarterTurns: 0, feet: anchor.stand.feet, yaw: anchor.stand.yaw, pitch: anchor.stand.pitch }
      : { zoneId: anchor.zoneId, mode: "classic", nodeId: anchor.classic.nodeId, pan: { yaw: 0, pitch: 0 }, quarterTurns: anchor.classic.quarterTurns, yaw: 0, pitch: 0 };
    const restored = runtime.controller.restore(snapshot);
    return restored.ok ? "ok" : restored.reason;
  }, { anchor, mode });
  await page.waitForTimeout(900);
  return result;
}

async function pose(page) {
  return page.evaluate(() => {
    const { eye, quaternion } = window.__sotgg.runtime.controller.pose;
    return { eye: [eye.x, eye.y, eye.z], quaternion: [quaternion.x, quaternion.y, quaternion.z, quaternion.w], rig: window.__sotgg.runtime.controller.state };
  });
}

function poseDelta(a, b) {
  const eye = Math.hypot(a.eye[0] - b.eye[0], a.eye[1] - b.eye[1], a.eye[2] - b.eye[2]);
  const dot = Math.min(1, Math.abs(a.quaternion.reduce((sum, value, i) => sum + value * b.quaternion[i], 0)));
  return { eyeMeters: eye, angleDegrees: (2 * Math.acos(dot) * 180) / Math.PI };
}

/**
 * Check A5 on the limiting dimension (mirrors judgeA5 in src/puzzles/presentation/inspection-meta.ts).
 * The planner fits the device to the view's narrow axis (height on landscape, width on portrait),
 * so the device must fill at least 35 % of that axis, centred within 10 % on both axes.
 */
function judgeA5(rect, view) {
  const limitingAxis = view.width < view.height ? "width" : "height";
  const heightFraction = rect.height / view.height;
  const widthFraction = rect.width / view.width;
  const fill = limitingAxis === "width" ? widthFraction : heightFraction;
  const centreOffsetX = Math.abs(rect.left + rect.width / 2 - (view.left + view.width / 2)) / view.width;
  const centreOffsetY = Math.abs(rect.top + rect.height / 2 - (view.top + view.height / 2)) / view.height;
  return { limitingAxis, fill, heightFraction, widthFraction, centreOffsetX, centreOffsetY, pass: fill >= 0.35 && centreOffsetX <= 0.1 && centreOffsetY <= 0.1 };
}

/** Tile every anchor still of one viewport, labelled "<puzzle number> <hotspot id>", in plan-report order. */
async function writeAnchorSheet(viewportName) {
  const { existsSync } = await import("node:fs");
  const tiles = report.anchors
    .map((anchor) => ({ anchor, file: resolve(anchorDir, `${anchor.hotspotId}-${viewportName}.jpg`) }))
    .filter(({ file }) => existsSync(file))
    .map(({ anchor, file }) => ({ file, label: `${anchor.puzzleId.slice(7, 9)} ${anchor.hotspotId.replace(/^hotspot_/, "")}` }));
  if (!tiles.length) return;
  const portrait = viewportName === "mobile";
  const [w, h, cols] = portrait ? [195, 422, 9] : [400, 225, 4];
  const html = `<!doctype html><style>body{margin:0;background:#111;width:${w * cols}px;display:grid;grid-template-columns:repeat(${cols},${w}px)}
figure{margin:0;position:relative;width:${w}px;height:${h}px}img{width:${w}px;height:${h}px;display:block;object-fit:cover}
figcaption{position:absolute;left:0;top:0;right:0;font:bold ${portrait ? 9 : 11}px monospace;color:#fff;background:#000b;padding:2px 4px;word-break:break-all}</style>${tiles
    .map(({ file, label }) => `<figure><img src="${pathToFileURL(file)}"><figcaption>${label}</figcaption></figure>`)
    .join("")}`;
  const htmlPath = resolve(outDir, `.anchor-sheet-${viewportName}.html`);
  await writeFile(htmlPath, html);
  const page = await browser.newPage({ viewport: { width: w * cols, height: h * Math.ceil(tiles.length / cols) } });
  await page.goto(pathToFileURL(htmlPath).href);
  await page.waitForTimeout(500);
  const name = portrait ? "anchors-contact-sheet-mobile.jpg" : "anchors-contact-sheet.jpg";
  await page.screenshot({ path: resolve(outDir, name), type: "jpeg", quality: 74, fullPage: true });
  await page.close();
  await unlink(htmlPath);
  console.log(`Wrote ${name} (${tiles.length} tiles)`);
}

const HIDE_PANEL =`.nd-scrim{visibility:hidden!important}.nd-viewport canvas{filter:none!important;transition:none!important;animation:none!important}`;

async function runAnchor(page, anchor, mode, viewportName) {
  const id = `${anchor.hotspotId} ${mode} ${viewportName}`;
  const result = { puzzleId: anchor.puzzleId, hotspotId: anchor.hotspotId, zoneId: anchor.zoneId, mode, viewport: viewportName, dollyPlanned: anchor.plan?.dolly ?? false };
  if (mode === "free" && !anchor.stand) return { ...result, skipped: "no stand point in plan-report" };
  if (mode === "classic" && !anchor.classic) return { ...result, skipped: "no Classic node in plan-report" };
  await enterZone(page, anchor);
  const placed = await place(page, anchor, mode);
  if (placed !== "ok") return { ...result, skipped: `restore refused: ${placed}` };
  const stills = stillPuzzles.includes(anchor.puzzleId) && firstAnchorOf.get(anchor.puzzleId) === anchor.hotspotId;
  const suffix = `${viewportName}${mode === "classic" ? "-classic" : ""}`;
  const still = (state) => resolve(outDir, `${anchor.puzzleId}-${state}-${suffix}.jpg`);
  if (stills) await page.screenshot({ path: still("before"), type: "jpeg", quality: 72 });
  const before = await pose(page);

  // Open it the way EngineRuntime.interact does, and record every phase change.
  const opened = await page.evaluate(async ({ hotspotId, puzzleId }) => {
    const { presentationStore } = await import("/src/puzzles/presentation/store.ts");
    const { runtime, gameStore } = window.__sotgg;
    window.__a1 = { log: [], start: performance.now() };
    window.__a1.unsubscribe?.();
    window.__a1.unsubscribe = presentationStore.subscribe((state, previous) => {
      if (state.phase !== previous.phase) window.__a1.log.push({ phase: state.phase, at: performance.now() - window.__a1.start });
    });
    const inspection = runtime.controller.beginInspection(hotspotId);
    gameStore.setState({ activePuzzle: { puzzleId, sessionId: Math.floor(performance.now()), replay: true }, panel: null, bark: null });
    return inspection.ok ? "ok" : inspection.reason;
  }, anchor);
  try {
    await page.waitForFunction(() => window.__a1.log.some((entry) => entry.phase === "open"), null, { timeout: 8000 });
  } catch {
    const log = await page.evaluate(() => window.__a1.log);
    return { ...result, error: `never opened (${JSON.stringify(log)})` };
  }
  const opening = await page.evaluate(async () => {
    const { presentationStore } = await import("/src/puzzles/presentation/store.ts");
    const state = presentationStore.getState();
    const box = document.querySelector(".nd-viewport").getBoundingClientRect();
    const settling = window.__a1.log.find((entry) => entry.phase === "settling");
    return {
      settleMs: settling ? settling.at : null,
      deviceRect: state.deviceRect,
      view: { left: box.left, top: box.top, width: box.width, height: box.height },
      rig: window.__sotgg.runtime.controller.state,
      inspecting: window.__sotgg.runtime.controller.inspectingHotspotId ?? null,
      startScale: document.querySelector(".nd-puzzle")?.dataset.startScale ?? null,
    };
  });
  await page.waitForTimeout(400);

  if (stills || anchorStills) {
    const style = await page.addStyleTag({ content: HIDE_PANEL });
    await page.waitForTimeout(80);
    if (stills) await page.screenshot({ path: still("settled"), type: "jpeg", quality: 72 });
    if (anchorStills && mode === "free") {
      await mkdir(anchorDir, { recursive: true });
      await page.screenshot({ path: resolve(anchorDir, `${anchor.hotspotId}-${viewportName}.jpg`), type: "jpeg", quality: 72 });
    }
    await style.evaluate((node) => node.remove());
    if (stills) {
      await page.waitForTimeout(320);
      await page.screenshot({ path: still("open"), type: "jpeg", quality: 72 });
    }
  }

  const view = opening.view;
  const rect = opening.deviceRect;
  const a5 = rect ? judgeA5(rect, view) : null;
  if (quick) {
    await page.getByRole("button", { name: "Step back" }).click().catch(() => undefined);
    await page.waitForFunction(() => window.__a1.log.at(-1)?.phase === "idle", null, { timeout: 8000 }).catch(() => undefined);
    await page.evaluate(() => window.__a1?.unsubscribe?.());
    const out = { ...result, quick: true, settleMs: opening.settleMs, openedWithinLimit: opening.settleMs !== null && opening.settleMs <= PUSH_LIMIT_MS, deviceRect: rect, a5 };
    console.log(`quick ${id}: settle ${Math.round(out.settleMs ?? -1)} ms, A5 ${a5 ? `${a5.limitingAxis} ${a5.fill.toFixed(2)} ${a5.pass ? "pass" : "fail"}` : "no rect"}`);
    return out;
  }

  // A6: no scene render while open.
  const a6 = await page.evaluate(async () => {
    const renderer = window.__sotgg.renderer;
    const { presentationStore } = await import("/src/puzzles/presentation/store.ts");
    const start = renderer.info.render.frame;
    for (let i = 0; i < 60; i += 1) await new Promise((done) => requestAnimationFrame(done));
    return { frames: renderer.info.render.frame - start, phase: presentationStore.getState().phase };
  });

  // Step back through the panel's own button, then wait for the camera to come home.
  await page.getByRole("button", { name: "Step back" }).click();
  try {
    await page.waitForFunction(() => window.__a1.log.at(-1)?.phase === "idle", null, { timeout: 8000 });
  } catch {
    return { ...result, opening, a6, error: "never returned to idle" };
  }
  await page.waitForTimeout(150);
  const after = await pose(page);
  const delta = poseDelta(before, after);
  const log = await page.evaluate(() => { window.__a1.unsubscribe?.(); return window.__a1.log; });

  const out = {
    ...result,
    inspectionStart: opened,
    settleMs: opening.settleMs,
    openedWithinLimit: opening.settleMs !== null && opening.settleMs <= PUSH_LIMIT_MS,
    rigWhenOpen: opening.rig,
    inspecting: opening.inspecting,
    startScale: opening.startScale,
    deviceRect: rect,
    a5,
    a6: { ...a6, pass: a6.frames === 0 && a6.phase === "open" },
    a7: { ...delta, pass: delta.eyeMeters <= 0.01 && delta.angleDegrees <= 0.5, rigAfter: after.rig },
    phases: log,
    stills,
  };
  console.log(`${out.a7.pass && out.a6.pass && out.openedWithinLimit ? "ok  " : "FAIL"} ${id}: settle ${Math.round(out.settleMs ?? -1)} ms, A5 ${a5 ? (out.a5.pass ? "pass" : "fail") : "no rect"}, A6 ${a6.frames} frames, A7 ${delta.eyeMeters.toFixed(4)} m ${delta.angleDegrees.toFixed(3)} deg`);
  return out;
}

async function writeSheet(mode) {
  const files = [];
  for (const puzzleId of stillPuzzles) {
    for (const viewportName of viewportNames) {
      for (const state of ["before", "settled", "open"]) {
        files.push({ file: `${puzzleId}-${state}-${viewportName}${mode === "classic" ? "-classic" : ""}.jpg`, label: `${puzzleId.slice(0, 9)} ${state} ${viewportName}` });
      }
    }
  }
  const html = `<!doctype html><style>body{margin:0;background:#111;width:1440px;display:grid;grid-template-columns:repeat(6,240px)}
figure{margin:0;position:relative;width:240px;height:240px;display:grid;place-items:center}img{max-width:240px;max-height:240px;display:block}
figcaption{position:absolute;left:0;top:0;font:bold 10px monospace;color:#fff;background:#000a;padding:2px 4px}</style>${files
    .map(({ file, label }) => `<figure><img src="${pathToFileURL(resolve(outDir, file))}"><figcaption>${label}</figcaption></figure>`)
    .join("")}`;
  const htmlPath = resolve(outDir, `.sheet-${mode}.html`);
  await writeFile(htmlPath, html);
  const page = await browser.newPage({ viewport: { width: 1440, height: 240 * Math.ceil(files.length / 6) } });
  await page.goto(pathToFileURL(htmlPath).href);
  await page.waitForTimeout(500);
  await page.screenshot({ path: resolve(outDir, `sheet-${mode}.jpg`), type: "jpeg", quality: 75 });
  await page.close();
  await unlink(htmlPath);
}

if (sheetOnly) {
  for (const viewportName of viewportNames) await writeAnchorSheet(viewportName);
  await browser.close();
  process.exit(0);
}

const results = [];
try {
  for (const mode of modes) {
    for (const viewportName of viewportNames) {
      const spec = VIEWPORTS[viewportName];
      const { preset, ...contextOptions } = spec;
      const context = await browser.newContext(contextOptions);
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await startGame(page, preset, mode);
      for (const anchor of anchors) {
        try {
          results.push(await runAnchor(page, anchor, mode, viewportName));
        } catch (error) {
          results.push({ puzzleId: anchor.puzzleId, hotspotId: anchor.hotspotId, mode, viewport: viewportName, error: String(error?.message ?? error).split("\n")[0] });
          console.log(`FAIL ${anchor.hotspotId} ${mode} ${viewportName}: ${String(error?.message ?? error).split("\n")[0]}`);
          await startGame(page, preset, mode);
        }
      }
      if (errors.length) results.push({ mode, viewport: viewportName, pageErrors: [...new Set(errors)].slice(0, 20) });
      await context.close();
    }
    if (stillPuzzles.length) await writeSheet(mode).catch((error) => console.log(`sheet ${mode}: ${error.message}`));
  }
  if (anchorSheet) {
    for (const viewportName of viewportNames) {
      await writeAnchorSheet(viewportName).catch((error) => console.log(`anchor sheet ${viewportName}: ${error.message}`));
    }
  }
} finally {
  await browser.close();
}

const runs = results.filter((entry) => entry.a7);
const a5Runs = results.filter((entry) => (entry.a7 || entry.quick) && entry.mode === "free");
const summary = {
  runs: runs.length,
  quickRuns: results.filter((entry) => entry.quick).length,
  errors: results.filter((entry) => entry.error || entry.skipped).map((entry) => `${entry.hotspotId} ${entry.mode} ${entry.viewport}: ${entry.error ?? entry.skipped}`),
  openedWithinLimit: `${runs.filter((entry) => entry.openedWithinLimit).length}/${runs.length}`,
  a5: {
    rule: "deviceRect extent along the view's narrow axis (height on landscape, width on portrait) >= 35 %, centre within 10 % of the view centre on both axes (Free Roam runs)",
    pass: `${a5Runs.filter((entry) => entry.a5?.pass).length}/${a5Runs.length}`,
    passAmongPlannedDollies: `${a5Runs.filter((entry) => entry.dollyPlanned && entry.a5?.pass).length}/${a5Runs.filter((entry) => entry.dollyPlanned).length}`,
    failing: a5Runs.filter((entry) => !entry.a5?.pass).map((entry) => `${entry.hotspotId} ${entry.viewport}`),
  },
  a6: { pass: `${runs.filter((entry) => entry.a6.pass).length}/${runs.length}` },
  a7: {
    pass: `${runs.filter((entry) => entry.a7.pass).length}/${runs.length}`,
    failing: runs.filter((entry) => !entry.a7.pass).map((entry) => `${entry.hotspotId} ${entry.mode} ${entry.viewport}: ${entry.a7.eyeMeters.toFixed(4)} m ${entry.a7.angleDegrees.toFixed(3)} deg`),
  },
};
summary.openedWithinLimitQuick = `${results.filter((entry) => entry.quick && entry.openedWithinLimit).length}/${summary.quickRuns}`;
const scope = only || anchorOnly;
const reportName = `qa-report${quick ? "-quick" : ""}${scope ? `-${scope}` : ""}${quick ? `-${viewportNames.join("-")}` : ""}.json`;
await writeFile(resolve(outDir, reportName), `${JSON.stringify({ summary, results }, null, 2)}\n`);
console.log(JSON.stringify(summary, null, 2));
