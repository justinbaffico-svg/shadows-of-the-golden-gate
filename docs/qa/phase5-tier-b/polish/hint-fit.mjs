/**
 * Polish pass item 10: does opening hints in the flat puzzle panel bring scrolling back at
 * 1280 x 720 (docs/qa/phase5-panel-fit/README.md: 0 of 24 scroll without hints)?
 *
 *   npx vite --port 5284 --strictPort
 *   node docs/qa/phase5-tier-b/polish/hint-fit.mjs [--url http://localhost:5284] [--tag after]
 *
 * For three puzzles of different categories, Amateur case, `puzzleView: "panel"`: opens the
 * panel, measures the stage, presses Hint three times (all three hint tiers), measures again,
 * and shoots the panel with the hints showing. Writes hint-fit-<tag>.json and
 * hint-<puzzle>-<tag>.jpg next to this file.
 */
import { writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const here = dirname(fileURLToPath(import.meta.url));
const option = (name, fallback) => {
  const index = process.argv.indexOf(`--${name}`);
  return index > 0 ? process.argv[index + 1] : fallback;
};
const url = option("url", "http://localhost:5284");
const tag = option("tag", "after");
const PUZZLES = ["puzzle_01_victorian_fuse_box", "puzzle_09_columbiad_cannon_sight", "puzzle_21_clipper_ship_safe"];
const SIZES = [
  { name: "1280x720", viewport: { width: 1280, height: 720 }, preset: "laptop" },
  { name: "390x844", viewport: { width: 390, height: 844 }, preset: "mobile", touch: true },
];

const browser = await chromium.launch({ headless: true, args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"] });
const report = [];

const measure = () => {
  const stage = document.querySelector(".nd-puzzle__stage");
  const panel = document.querySelector(".nd-puzzle");
  const footer = panel.querySelector(".nd-puzzle__footer").getBoundingClientRect();
  const hint = panel.querySelector('[aria-label="Hints"]');
  return {
    stageV: stage.scrollHeight - stage.clientHeight,
    stageH: stage.scrollWidth - stage.clientWidth,
    panelV: panel.scrollHeight - panel.clientHeight,
    footerInView: footer.bottom <= window.innerHeight + 0.5,
    hintCard: hint ? Math.round(hint.getBoundingClientRect().height) : 0,
    hints: hint ? hint.querySelectorAll("p").length : 0,
  };
};

try {
  for (const size of SIZES) {
    for (const puzzleId of PUZZLES) {
      const context = await browser.newContext({ viewport: size.viewport, hasTouch: !!size.touch, deviceScaleFactor: 1 });
      const page = await context.newPage();
      await page.goto(url);
      await page.waitForFunction(() => document.querySelector(".nd-title, .nd-game-root") !== null, null, { timeout: 120000 });
      await page.evaluate(async ({ preset }) => {
        const { gameStore } = await import("/src/state/game-store.ts");
        const { settingsStore } = await import("/src/state/settings.ts");
        const { CINEMATICS } = await import("/src/data/cinematics/index.ts");
        settingsStore.getState().update({ preferredNavMode: "free", reduceMotion: false, subtitles: false, puzzleView: "panel" });
        settingsStore.getState().setGraphicsPreset(preset);
        gameStore.getState().newCase("amateur");
        gameStore.setState({ dialogue: null, cinematic: null, bark: null, panel: null, transition: null, toasts: [], seenCinematics: CINEMATICS.map((d) => d.id) });
      }, { preset: size.preset });
      await page.waitForFunction(() => window.__sotgg?.runtime !== undefined, null, { timeout: 120000 });
      await page.waitForFunction(() => document.querySelector(".nd-level-loading") === null, null, { timeout: 180000 }).catch(() => undefined);
      await page.waitForTimeout(1500);
      await page.evaluate(async (puzzleId) => {
        const { gameStore } = await import("/src/state/game-store.ts");
        gameStore.setState({ activePuzzle: { puzzleId, sessionId: Math.floor(performance.now()), replay: true }, panel: null, bark: null });
      }, puzzleId);
      await page.waitForSelector(".nd-puzzle", { timeout: 30000 });
      await page.waitForTimeout(2500);
      const before = await page.evaluate(measure);
      for (let i = 0; i < 3; i += 1) {
        await page.click('.nd-puzzle [data-hud-action="hint"]');
        await page.waitForTimeout(400);
      }
      const after = await page.evaluate(measure);
      await page.screenshot({ path: resolve(here, `hint-${puzzleId.slice(0, 9)}-${size.name}-${tag}.jpg`), type: "jpeg", quality: 72 });
      report.push({ size: size.name, puzzleId, before, after });
      console.log(size.name, puzzleId, JSON.stringify({ before, after }));
      await context.close();
    }
  }
} finally {
  await browser.close();
  await writeFile(resolve(here, `hint-fit-${tag}.json`), JSON.stringify(report, null, 2));
}
