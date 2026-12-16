/**
 * Slice A3 capture and probe for the device frame skins (docs/12 brief A3).
 *
 *   npx vite --port 5266 --strictPort                       # in another terminal
 *   node docs/qa/phase5-tier-a/frames/capture.mjs stills    # one still per skin, both viewports, plus sheet
 *   node docs/qa/phase5-tier-a/frames/capture.mjs scroll    # stage overflow matrix: 24 puzzles x 6 skins x 2 viewports
 *   node docs/qa/phase5-tier-a/frames/capture.mjs contrast  # computed header and footer text contrast
 *   node docs/qa/phase5-tier-a/frames/capture.mjs margin    # tallest/widest panel that adds no scrollbar
 *
 * It never edits presentation-data.ts: the skin is chosen by setting `data-device-frame` on the
 * `.nd-puzzle` element from the page, so every skin can be shot before slice A2 assigns frames.
 * Options: --url (default http://localhost:5266), --out (default this folder).
 */
import { mkdir, writeFile, unlink } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const here = dirname(fileURLToPath(import.meta.url));

function option(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}
const baseUrl = option("url", "http://localhost:5266");
const outDir = resolve(option("out", here));
const mode = process.argv[2] ?? "stills";

const FRAMES = ["plain", "brass_panel", "marble_switchboard", "iron_plate", "paper_table", "crt_glass"];
/** One puzzle per skin, chosen for the device the data comment in docs/12 2.3 names. */
const STILL_PUZZLE = {
  brass_panel: "puzzle_01_victorian_fuse_box",
  marble_switchboard: "puzzle_04_1907_edison_dynamo_balancer",
  iron_plate: "puzzle_09_columbiad_cannon_sight",
  paper_table: "puzzle_07_presidio_wigwag_cipher",
  crt_glass: "puzzle_24_midnight_bay_radar_navigation",
  plain: "puzzle_14_pier43_chowder_matcha_rush",
};
const VIEWPORTS = {
  laptop: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, preset: "laptop" },
  mobile: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, preset: "mobile" },
};

await mkdir(outDir, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"],
});

async function startGame(page, preset) {
  await page.goto(baseUrl);
  await page.waitForFunction(() => document.querySelector(".nd-title, .nd-game-root") !== null, null, { timeout: 60000 });
  await page.evaluate(async ({ preset }) => {
    const { gameStore } = await import("/src/state/game-store.ts");
    const { settingsStore } = await import("/src/state/settings.ts");
    const { CINEMATICS } = await import("/src/data/cinematics/index.ts");
    settingsStore.getState().update({ preferredNavMode: "free", reduceMotion: false, subtitles: false });
    settingsStore.getState().setGraphicsPreset(preset);
    gameStore.getState().newCase("amateur");
    gameStore.getState().skipCinematic?.();
    gameStore.getState().skipDialogue?.();
    gameStore.setState({
      dialogue: null, cinematic: null, bark: null, panel: null, transition: null, toasts: [],
      seenCinematics: CINEMATICS.map((definition) => definition.id),
    });
  }, { preset });
  await page.waitForFunction(() => window.__sotgg?.runtime !== undefined, null, { timeout: 60000 });
  await page.waitForFunction(() => document.querySelector(".nd-level-loading") === null, null, { timeout: 90000 }).catch(() => undefined);
  await page.waitForTimeout(1500);
}

async function closePuzzle(page) {
  await page.evaluate(async () => {
    const { gameStore } = await import("/src/state/game-store.ts");
    gameStore.setState({ activePuzzle: null });
  });
  await page.waitForFunction(() => document.querySelector(".nd-puzzle") === null, null, { timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(250);
}

/** Open a puzzle's panel the way the host does, with the room held behind it. */
async function openPuzzle(page, puzzleId) {
  await page.evaluate(async ({ puzzleId }) => {
    const { gameStore } = await import("/src/state/game-store.ts");
    gameStore.setState({ activePuzzle: { puzzleId, sessionId: Math.floor(performance.now()), replay: true }, panel: null, bark: null });
  }, { puzzleId });
  await page.waitForSelector(".nd-puzzle", { timeout: 15000 });
  await page.waitForFunction(() => {
    const panel = document.querySelector(".nd-puzzle");
    return panel && (!panel.dataset.presentationPhase || panel.dataset.presentationPhase === "open");
  }, null, { timeout: 15000 });
  await page.waitForTimeout(700);
}

const setFrame = (page, frame) =>
  page.evaluate((frame) => { document.querySelector(".nd-puzzle").dataset.deviceFrame = frame; }, frame);

async function puzzleIds(page) {
  return page.evaluate(async () => {
    const { PUZZLE_PRESENTATION } = await import("/src/puzzles/presentation/presentation-data.ts");
    return Object.keys(PUZZLE_PRESENTATION);
  });
}

const OVERFLOW = () => {
  const stage = document.querySelector(".nd-puzzle__stage");
  const panel = document.querySelector(".nd-puzzle");
  const around = [stage, panel, document.querySelector(".nd-panel__header"), document.querySelector(".nd-puzzle__footer")];
  const over = (el) => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1;
  return {
    stage: over(stage),
    stageV: stage.scrollHeight - stage.clientHeight,
    stageH: stage.scrollWidth - stage.clientWidth,
    chrome: around.slice(1).some(over),
    panel: (({ width, height }) => ({ width: Math.round(width), height: Math.round(height) }))(panel.getBoundingClientRect()),
    stageBox: (({ width, height }) => ({ width: Math.round(width), height: Math.round(height) }))(stage.getBoundingClientRect()),
  };
};

if (mode === "widths") {
  const context = await browser.newContext(VIEWPORTS.laptop);
  const page = await context.newPage();
  await startGame(page, "laptop");
  const rows = [];
  for (const puzzleId of await puzzleIds(page)) {
    await openPuzzle(page, puzzleId);
    const row = await page.evaluate(async () => {
      const panel = document.querySelector(".nd-puzzle");
      const stage = document.querySelector(".nd-puzzle__stage");
      const tick = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      const out = {};
      for (const w of [1152, 1100, 1056, 1008, 960, 912, 864]) {
        panel.style.width = `${w}px`;
        await tick();
        out[w] = [stage.scrollHeight - stage.clientHeight, stage.scrollWidth - stage.clientWidth];
      }
      panel.style.width = "";
      return out;
    });
    rows.push({ puzzleId, ...row });
    console.log(puzzleId, JSON.stringify(row));
    await closePuzzle(page);
  }
  await writeFile(resolve(outDir, "width-probe.json"), `${JSON.stringify(rows, null, 2)}\n`);
  await context.close();
} else if (mode === "scroll" || mode === "margin") {
  const results = [];
  for (const [viewportName, spec] of Object.entries(VIEWPORTS)) {
    const { preset, ...contextOptions } = spec;
    const context = await browser.newContext(contextOptions);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await startGame(page, preset);
    for (const puzzleId of await puzzleIds(page)) {
      try {
        await openPuzzle(page, puzzleId);
        if (mode === "scroll") {
          const row = { puzzleId, viewport: viewportName, frames: {} };
          for (const frame of FRAMES) {
            await setFrame(page, frame);
            await page.waitForTimeout(120);
            row.frames[frame] = await page.evaluate(OVERFLOW);
          }
          results.push(row);
          const base = row.frames.plain;
          const worse = FRAMES.filter((f) => (row.frames[f].stage || row.frames[f].chrome) && !(base.stage || base.chrome));
          console.log(`${viewportName} ${puzzleId}: plain ${base.stage ? `OVERFLOW v${base.stageV} h${base.stageH}` : "ok"}${worse.length ? `  NEW SCROLL in ${worse.join(",")}` : ""}`);
        } else {
          // Find the smallest panel (height and width independently) with no stage scrollbar.
          const probe = await page.evaluate(async () => {
            const panel = document.querySelector(".nd-puzzle");
            const stage = document.querySelector(".nd-puzzle__stage");
            const full = panel.getBoundingClientRect();
            const over = () => stage.scrollHeight > stage.clientHeight + 1 || stage.scrollWidth > stage.clientWidth + 1;
            const tick = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
            const baseOver = over();
            const out = { baseOver, fullW: Math.round(full.width), fullH: Math.round(full.height) };
            if (!baseOver) {
              for (const axis of ["height", "width"]) {
                let ok = Math.round(axis === "height" ? full.height : full.width);
                let low = 200;
                let high = ok;
                while (high - low > 4) {
                  const mid = Math.round((low + high) / 2);
                  panel.style[axis] = `${mid}px`;
                  await tick();
                  if (over()) low = mid; else { high = mid; ok = mid; }
                }
                panel.style[axis] = "";
                out[axis === "height" ? "minH" : "minW"] = ok;
              }
            }
            return out;
          });
          results.push({ puzzleId, viewport: viewportName, ...probe });
          console.log(`${viewportName} ${puzzleId}: ${JSON.stringify(probe)}`);
        }
        await closePuzzle(page);
      } catch (error) {
        console.log(`FAIL ${viewportName} ${puzzleId}: ${String(error?.message ?? error).split("\n")[0]}`);
        results.push({ puzzleId, viewport: viewportName, error: String(error?.message ?? error).split("\n")[0] });
        await startGame(page, preset);
      }
    }
    if (errors.length) console.log("page errors:", [...new Set(errors)].slice(0, 5));
    await context.close();
  }
  await writeFile(resolve(outDir, mode === "scroll" ? "scroll-matrix.json" : "margin-probe.json"), `${JSON.stringify(results, null, 2)}\n`);
  if (mode === "scroll") {
    const added = results.filter((row) => row.frames && FRAMES.some((f) => (row.frames[f].stage || row.frames[f].chrome) && !(row.frames.plain.stage || row.frames.plain.chrome)));
    console.log(`scrollbars added relative to plain: ${added.length} of ${results.length} puzzle/viewport pairs`);
  }
} else if (mode === "contrast") {
  const context = await browser.newContext(VIEWPORTS.laptop);
  const page = await context.newPage();
  await startGame(page, "laptop");
  await openPuzzle(page, STILL_PUZZLE.brass_panel);
  const eras = ["2026", "1907", "lidar_forensics"];
  const rows = [];
  for (const era of eras) {
    await page.evaluate((era) => document.querySelectorAll("[data-era-theme]").forEach((el) => { el.dataset.eraTheme = era; }), era);
    for (const frame of FRAMES) {
      await setFrame(page, frame);
      await page.waitForTimeout(80);
      rows.push(...await page.evaluate(({ frame, era }) => {
        const parse = (value) => {
          value = value.trim();
          if (value.startsWith("#")) {
            const h = value.length === 4 ? value.slice(1).replace(/./g, "$&$&") : value.slice(1);
            return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: 1 };
          }
          const m = value.match(/rgba?\(([^)]+)\)/);
          const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
          return { r, g, b, a };
        };
        const lum = ({ r, g, b }) => {
          const f = (c) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
          return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
        };
        const ratio = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
        // Sample the painted background by rendering the element's own box to a canvas-free estimate:
        // the skins publish their plate colours as --df-head-lo/hi and --df-foot-lo/hi (worst case is measured).
        const out = [];
        const targets = [
          ["header title", ".nd-panel__header .nd-panel__title", ".nd-panel__header", "head"],
          ["header summary", ".nd-panel__header .nd-muted", ".nd-panel__header", "head"],
          ["footer text", ".nd-puzzle__footer .nd-muted, .nd-puzzle__footer", ".nd-puzzle__footer", "foot"],
        ];
        const panel = document.querySelector(".nd-puzzle");
        const style = getComputedStyle(panel);
        for (const [label, textSel, plateSel, part] of targets) {
          const text = document.querySelector(textSel);
          const plate = document.querySelector(plateSel);
          const ink = parse(getComputedStyle(text).color);
          const plateStyle = getComputedStyle(plate);
          // "plain" publishes no plate colours: measure against the theme's own panel colours.
          const lo = parse(style.getPropertyValue(`--df-${part}-lo`) || style.getPropertyValue("--hud-bg-panel-primary") || "#000");
          const hi = parse(style.getPropertyValue(`--df-${part}-hi`) || style.getPropertyValue("--hud-bg-panel-secondary") || "#fff");
          const loR = ratio(ink, lo);
          const hiR = ratio(ink, hi);
          out.push({ era, frame, label, ink: `rgb(${ink.r},${ink.g},${ink.b})`, plateLo: `rgb(${lo.r},${lo.g},${lo.b})`, plateHi: `rgb(${hi.r},${hi.g},${hi.b})`, worst: Math.min(loR, hiR).toFixed(2) });
        }
        return out;
      }, { frame, era }));
    }
  }
  await writeFile(resolve(outDir, "contrast.json"), `${JSON.stringify(rows, null, 2)}\n`);
  for (const row of rows) console.log(`${row.era.padEnd(15)} ${row.frame.padEnd(19)} ${row.label.padEnd(15)} ${row.ink} on ${row.plateLo}..${row.plateHi} = ${row.worst}`);
  await context.close();
} else {
  const shots = [];
  for (const [viewportName, spec] of Object.entries(VIEWPORTS)) {
    const { preset, ...contextOptions } = spec;
    const context = await browser.newContext(contextOptions);
    const page = await context.newPage();
    await startGame(page, preset);
    for (const frame of FRAMES) {
      const puzzleId = STILL_PUZZLE[frame];
      await openPuzzle(page, puzzleId);
      await setFrame(page, frame);
      await page.evaluate(() => { document.querySelector(".nd-puzzle").dataset.panel = "wide"; });
      await page.waitForTimeout(300);
      const file = `${frame}-${viewportName}.jpg`;
      await page.screenshot({ path: resolve(outDir, file), type: "jpeg", quality: 82 });
      const overflow = await page.evaluate(OVERFLOW);
      shots.push({ frame, viewport: viewportName, puzzleId, file, overflow });
      console.log(`${file} (${puzzleId}) stage overflow: ${overflow.stage}`);
      await closePuzzle(page);
    }
    await context.close();
  }
  await writeFile(resolve(outDir, "stills.json"), `${JSON.stringify(shots, null, 2)}\n`);
  // Contact sheet: laptop on the top row, mobile below.
  const cell = (s) => `<figure class="${s.viewport}"><img src="${pathToFileURL(resolve(outDir, s.file))}"><figcaption>${s.frame} / ${s.puzzleId.slice(0, 9)} / ${s.viewport}</figcaption></figure>`;
  const html = `<!doctype html><style>body{margin:0;background:#101214;width:1800px;font:bold 11px monospace;color:#fff}
.row{display:grid;grid-template-columns:repeat(3,600px)}figure{margin:0;position:relative;padding:4px;box-sizing:border-box}
figure.laptop img{width:592px;height:333px;display:block}.mobile-row{display:grid;grid-template-columns:repeat(6,300px)}
figure.mobile img{width:292px;height:632px;display:block}figcaption{position:absolute;left:6px;top:6px;background:#000b;padding:2px 5px}</style>
<div class="row">${shots.filter((s) => s.viewport === "laptop").map(cell).join("")}</div>
<div class="mobile-row">${shots.filter((s) => s.viewport === "mobile").map(cell).join("")}</div>`;
  const htmlPath = resolve(outDir, ".sheet.html");
  await writeFile(htmlPath, html);
  const page = await browser.newPage({ viewport: { width: 1800, height: 1030 } });
  await page.goto(pathToFileURL(htmlPath).href);
  await page.waitForTimeout(600);
  await page.screenshot({ path: resolve(outDir, "contact-sheet.jpg"), type: "jpeg", quality: 80 });
  await unlink(htmlPath);
}
await browser.close();
