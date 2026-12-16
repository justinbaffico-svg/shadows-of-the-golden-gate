/**
 * Slice A3 capture and probe for the device frame skins (docs/12 brief A3).
 *
 *   npx vite --port 5272 --strictPort                       # in another terminal
 *   node docs/qa/phase5-tier-a/frames/capture.mjs stills    # one still per skin, both viewports, plus sheet
 *   node docs/qa/phase5-tier-a/frames/capture.mjs scroll    # stage overflow matrix: 24 puzzles x 6 skins x 2 viewports
 *   node docs/qa/phase5-tier-a/frames/capture.mjs contrast  # computed header and footer text contrast
 *   node docs/qa/phase5-tier-a/frames/capture.mjs margin    # tallest/widest panel that adds no scrollbar
 *
 * It never edits presentation-data.ts: the skin is chosen by setting `data-device-frame` on the
 * `.nd-puzzle` element from the page, so every skin can be shot before slice A2 assigns frames.
 * Options: --url (default http://localhost:5272), --out (default this folder).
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
const baseUrl = option("url", "http://localhost:5272");
const outDir = resolve(option("out", here));
const mode = process.argv[2] ?? "stills";


const VIEWPORTS = {
  "1280x720": { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, preset: "laptop" },
  "1440x900": { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, preset: "laptop" },
  "390x844": { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, preset: "mobile" },
};
const only = option("only", "");
const sizes = option("sizes", Object.keys(VIEWPORTS).join(",")).split(",");
const tag = option("tag", "after");
const caseMode = option("mode", "amateur");
await mkdir(outDir, { recursive: true });
await mkdir(resolve(outDir, "shots-" + tag), { recursive: true });
const browser = await chromium.launch({
  headless: true,
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"],
});

async function startGame(page, preset) {
  await page.addInitScript((mode) => { window.__capMode = mode; }, caseMode);
  await page.goto(baseUrl);
  await page.waitForFunction(() => document.querySelector(".nd-title, .nd-game-root") !== null, null, { timeout: 60000 });
  await page.evaluate(async ({ preset }) => {
    const { gameStore } = await import("/src/state/game-store.ts");
    const { settingsStore } = await import("/src/state/settings.ts");
    const { CINEMATICS } = await import("/src/data/cinematics/index.ts");
    settingsStore.getState().update({ preferredNavMode: "free", reduceMotion: false, subtitles: false });
    settingsStore.getState().setGraphicsPreset(preset);
    gameStore.getState().newCase(window.__capMode || "amateur");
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


const MEASURE = () => {
  const stage = document.querySelector(".nd-puzzle__stage");
  const panel = document.querySelector(".nd-puzzle");
  const header = panel.querySelector(".nd-panel__header");
  const footer = panel.querySelector(".nd-puzzle__footer");
  const vh = window.innerHeight;
  const hb = header.getBoundingClientRect();
  const fb = footer.getBoundingClientRect();
  const small = [];
  const tiny = [];
  const art = [];
  const sel = "button, input, select, textarea, [role=button], [role=slider], [role=switch], [role=radio], [role=checkbox], [tabindex]:not([tabindex='-1']), a[href]";
  for (const el of stage.querySelectorAll(sel)) {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    if (r.width === 0 || r.height === 0 || cs.visibility === "hidden" || cs.display === "none") continue;
    if (el.closest("[hidden],[aria-hidden=true]")) continue;
    if (el.tagName === "INPUT" && (el.type === "hidden")) continue;
    if (r.width < 43.5 || r.height < 43.5) small.push(`${el.tagName.toLowerCase()}.${String(el.className && el.className.baseVal === undefined ? el.className : "").split(" ")[0]}[${Math.round(r.width)}x${Math.round(r.height)}]${(el.textContent||el.getAttribute("aria-label")||"").trim().slice(0,12)}`);
  }
  for (const el of stage.querySelectorAll("*")) {
    if (!el.childNodes.length) continue;
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!own) continue;
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") continue;
    const fs = parseFloat(cs.fontSize);
    if (fs < 13.9 && !(el instanceof SVGElement) && el.closest(".tk-board")) { art.push(1); continue; }
    if (fs < 13.9 && !(el instanceof SVGElement)) tiny.push(`${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]}:${fs.toFixed(1)}`);
  }
  const sb = stage.getBoundingClientRect();
  const out = [];
  for (const el of stage.querySelectorAll("*")) {
    if (el instanceof SVGElement && el.tagName !== "svg") continue;
    const r = el.getBoundingClientRect();
    if (r.width && r.height && (r.bottom > sb.bottom + 1 || r.right > sb.right + 1)) out.push(`${el.tagName.toLowerCase()}.${String(el.className.baseVal ?? el.className).split(" ")[0]}+${Math.round(r.bottom - sb.bottom)}/${Math.round(r.right - sb.right)}`);
  }
  const clip = [];
  for (const el of [panel, ...stage.querySelectorAll("*")]) {
    if (el instanceof SVGElement || !el.clientHeight || el.closest(".tk-board")) continue;
    if (el.scrollHeight > el.clientHeight + 2 && getComputedStyle(el).overflowY !== "auto" && getComputedStyle(el).overflowY !== "scroll") clip.push(`${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]}+${el.scrollHeight - el.clientHeight}`);
  }
  return {
    cut: out.slice(0, 6),
    clip: clip.slice(0, 6), nClip: clip.length,
    v: stage.scrollHeight - stage.clientHeight,
    h: stage.scrollWidth - stage.clientWidth,
    panelV: panel.scrollHeight - panel.clientHeight,
    panelH: panel.scrollWidth - panel.clientWidth,
    docH: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    headerVisible: hb.top >= -1 && hb.bottom <= vh + 1,
    footerVisible: fb.top >= -1 && fb.bottom <= vh + 1,
    panel: [Math.round(panel.getBoundingClientRect().width), Math.round(panel.getBoundingClientRect().height)],
    stageBox: [Math.round(stage.clientWidth), Math.round(stage.clientHeight)],
    small: [...new Set(small)].slice(0, 12), nSmall: small.length,
    tiny: [...new Set(tiny)].slice(0, 8), nTiny: tiny.length, nArt: art.length,
  };
};

const results = {};
for (const size of sizes) {
  const { preset, ...contextOptions } = VIEWPORTS[size];
  const context = await browser.newContext(contextOptions);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await startGame(page, preset);
  results[size] = [];
  let ids = await page.evaluate(async () => Object.keys((await import("/src/puzzles/presentation/presentation-data.ts")).PUZZLE_PRESENTATION));
  if (only) ids = ids.filter((id) => only.split(",").some((o) => id.startsWith("puzzle_" + o)));
  for (const puzzleId of ids) {
    try {
      await openPuzzle(page, puzzleId);
      await page.waitForTimeout(300);
      const m = await page.evaluate(MEASURE);
      const file = `shots-${tag}/${size}-${puzzleId.slice(7, 9)}.jpg`;
      await page.screenshot({ path: resolve(outDir, file), type: "jpeg", quality: 75 });
      if (size === "390x844" && m.v > 1) {
        await page.evaluate(() => { document.querySelector(".nd-puzzle__stage").scrollTop = 1e5; });
        await page.waitForTimeout(150);
        await page.screenshot({ path: resolve(outDir, file.replace(".jpg", "-b.jpg")), type: "jpeg", quality: 75 });
      }
      const fails = size === "390x844" ? (m.h > 1 || m.docH > 1 || m.nSmall > 0 || !m.headerVisible || !m.footerVisible || m.panelV > 1) : (m.v > 1 || m.h > 1 || m.panelV > 1 || m.panelH > 1 || m.nTiny > 0 || m.nClip > 0);
      results[size].push({ puzzleId, fails, ...m, file });
      console.log(`${size} ${puzzleId.slice(7, 20)} ${fails ? "FAIL" : "ok  "} v${m.v} h${m.h} small${m.nSmall} tiny${m.nTiny} ${m.small.slice(0,3).join(" ")} ${m.tiny.slice(0,2).join(" ")} CUT ${m.cut.join(" ")} CLIP ${m.clip.join(" ")}`);
      await closePuzzle(page);
    } catch (error) {
      console.log(`ERR ${size} ${puzzleId}: ${String(error?.message ?? error).split("\n")[0]}`);
      results[size].push({ puzzleId, error: String(error?.message ?? error).split("\n")[0] });
      await startGame(page, preset);
    }
  }
  if (errors.length) console.log("page errors:", [...new Set(errors)].slice(0, 5));
  await context.close();
}
const outFile = resolve(outDir, `overflow-${tag}${only ? "-partial" : ""}.json`);
await writeFile(outFile, JSON.stringify(results, null, 2) + "\n");
for (const [size, rows] of Object.entries(results)) console.log(size, "failing:", rows.filter((r) => r.fails || r.error).length, "of", rows.length);
await browser.close();
