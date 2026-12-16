/**
 * QA stills of the continuous levels through the dev level entry (`?level=...`, dev builds only).
 *
 *   npm run dev -- --port 5187 --strictPort          # in another terminal
 *   node scripts/qa-level-captures.mjs --label before [--only wharf] [--tiers laptop,mobile]
 *
 * Writes `<out>/<level>/<shot>-<time>-<tier>-<label>.jpg` plus `<out>/captures-<label>.json`
 * (triangles, draw calls and console errors per still). Shots are fixed level-space cameras
 * (three.js metres) so a "before" and an "after" run frame the same view.
 *
 * Options: --label <name> (required), --out <dir> (default docs/qa/phase4c-captures),
 * --url <base> (default http://127.0.0.1:5187), --only <substring of level key>,
 * --tiers <csv>, --times <csv>, --shots <path to a JSON shot list>.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");

function option(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const label = option("label", null);
if (!label) {
  console.error("qa-level-captures: --label <name> is required (e.g. before, after)");
  process.exit(2);
}
const outRoot = resolve(option("out", "docs/qa/phase4c-captures"));
const baseUrl = option("url", "http://127.0.0.1:5187");
const only = option("only", "");
const tiers = option("tiers", "laptop,mobile").split(",");
const timesFilter = option("times", "");
const shotsPath = resolve(option("shots", "scripts/qa-level-capture-shots.json"));

/** Viewport per tier: both 16:9 so stills compare side by side. */
const VIEWPORTS = { laptop: { width: 1280, height: 720 }, mobile: { width: 960, height: 540 }, ultra: { width: 1280, height: 720 } };

const levels = JSON.parse(await readFile(shotsPath, "utf8")).levels.filter((level) => level.key.includes(only));
const browser = await chromium.launch({
  headless: true,
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"],
});
const results = [];
let failures = 0;

for (const level of levels) {
  const dir = resolve(outRoot, level.key);
  await mkdir(dir, { recursive: true });
  for (const tier of tiers) {
    const context = await browser.newContext({ viewport: VIEWPORTS[tier] ?? VIEWPORTS.laptop, deviceScaleFactor: 1 });
    for (const shot of level.shots) {
      for (const time of level.times) {
        if (timesFilter && !timesFilter.split(",").includes(time.name)) continue;
        const page = await context.newPage();
        const errors = [];
        page.on("pageerror", (error) => errors.push(String(error)));
        page.on("console", (message) => {
          if (message.type() === "error") errors.push(message.text());
        });
        const params = new URLSearchParams({
          level: level.levelId,
          tier,
          zone: shot.zone,
          time: time.timeOfDay,
          eye: shot.eye.join(","),
          look: shot.look.join(","),
          hud: "0",
        });
        const file = `${shot.name}-${time.name}-${tier}-${label}.jpg`;
        let info = null;
        try {
          await page.goto(`${baseUrl}/?${params}`, { waitUntil: "domcontentloaded" });
          await page.waitForFunction(() => window.__sotggCapture?.ready === true, null, { timeout: 120_000 });
          info = await page.evaluate(() => window.__sotggCapture);
          await page.locator("canvas").first().screenshot({ path: resolve(dir, file), type: "jpeg", quality: 82 });
          console.log(`ok   ${level.key}/${file}  ${info.triangles} tris / ${info.calls} draws`);
        } catch (error) {
          failures += 1;
          errors.push(String(error));
          console.error(`FAIL ${level.key}/${file}: ${error}`);
        }
        results.push({
          level: level.key, levelId: level.levelId, shot: shot.name, zone: shot.zone, time: time.name,
          timeOfDay: time.timeOfDay, storyReachable: time.storyReachable !== false, tier, file: `${level.key}/${file}`,
          triangles: info?.triangles ?? null, drawCalls: info?.calls ?? null, errors,
        });
        await page.close();
      }
    }
    await context.close();
  }
}

await browser.close();
const summaryPath = resolve(outRoot, `captures-${label}.json`);
let previous = [];
if (only || timesFilter || option("tiers", "")) {
  previous = await readFile(summaryPath, "utf8").then((text) => JSON.parse(text).captures).catch(() => []);
}
const merged = [...previous.filter((old) => !results.some((fresh) => fresh.file === old.file)), ...results]
  .sort((a, b) => a.file.localeCompare(b.file));
await writeFile(summaryPath, `${JSON.stringify({ label, captures: merged }, null, 2)}\n`);
console.log(`${results.length} stills, ${failures} failed -> ${outRoot}`);
process.exit(failures > 0 ? 1 : 0);
