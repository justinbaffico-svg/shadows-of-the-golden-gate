/**
 * In-game stills of each Wayfarer placement (docs/13 acceptance V4), through the dev level entry
 * (`?level=...&eye=...&look=...`, dev builds only), the same way scripts/qa-geometry-captures.mjs does.
 *
 *   npx vite --port 5291 --strictPort                      # in another terminal
 *   node docs/qa/wayfarer/capture-wayfarer.mjs --set after [--url http://127.0.0.1:5291]
 *
 * --set before: the boxy Palace kerb van before the change (run against the old glb).
 * --set after:  every placement, day and night, Laptop (plus one Mobile still per placement).
 * --only <substring of name-time-tier> re-shoots a subset (the json then lists only that subset).
 * Writes docs/qa/wayfarer/ingame-<set>-<name>-<time>-<tier>.jpg and ingame-<set>.json (tris, draws, errors).
 * Coordinates are three.js (x, y up, z = -blender y); the Palace car stands at blender (4.2, -14.25).
 */
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");

function option(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}
const set = option("set", "after");
const tag = option("tag", set);
const baseUrl = option("url", "http://127.0.0.1:5291");
const outDir = resolve("docs/qa/wayfarer");
const VIEWPORT = { width: 1280, height: 800 };

// Palace kerb: car centre (three) x 4.2, z 14.25; van centre was z 15.0.
const PALACE = { level: "level_6_palace", zone: "zone_6a_lagoon_pavilion" };
const SHOTS = {
  before: [
    { ...PALACE, name: "palace-15m-front", eye: [14.5, 1.62, 3.5], look: [4.2, 0.8, 14.6], time: "day", tier: "laptop" },
    { ...PALACE, name: "palace-15m-front", eye: [14.5, 1.62, 3.5], look: [4.2, 0.8, 14.6], time: "night", tier: "laptop" },
    { ...PALACE, name: "palace-7m", eye: [9.0, 1.62, 9.5], look: [4.2, 0.8, 14.6], time: "day", tier: "laptop" },
  ],
  after: [
    { ...PALACE, name: "palace-15m-front", eye: [14.5, 1.62, 3.5], look: [4.2, 0.8, 14.25], time: "day", tier: "laptop" },
    { ...PALACE, name: "palace-15m-front", eye: [14.5, 1.62, 3.5], look: [4.2, 0.8, 14.25], time: "night", tier: "laptop" },
    { ...PALACE, name: "palace-15m-rear", eye: [-6.5, 1.62, 3.5], look: [4.2, 0.8, 14.25], time: "day", tier: "laptop" },
    { ...PALACE, name: "palace-15m-rear", eye: [-6.5, 1.62, 3.5], look: [4.2, 0.8, 14.25], time: "night", tier: "laptop" },
    { ...PALACE, name: "palace-7m", eye: [9.0, 1.62, 9.5], look: [4.2, 0.8, 14.25], time: "day", tier: "laptop" },
    { ...PALACE, name: "palace-7m", eye: [9.0, 1.62, 9.5], look: [4.2, 0.8, 14.25], time: "night", tier: "laptop" },
    { ...PALACE, name: "palace-15m-front", eye: [14.5, 1.62, 3.5], look: [4.2, 0.8, 14.25], time: "day", tier: "mobile" },
    { ...PALACE, name: "palace-6m-rear", eye: [-1.5, 1.7, 16.9], look: [4.2, 0.85, 14.25], time: "night", tier: "laptop" },
  ],
}[set].filter((shot) => `${shot.name}-${shot.time}-${shot.tier}`.includes(option("only", "")));

const browser = await chromium.launch({
  headless: true,
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"],
});
const results = [];
let failures = 0;
for (const shot of SHOTS) {
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  const file = `ingame-${tag}-${shot.name}-${shot.time}-${shot.tier}.jpg`;
  const params = new URLSearchParams({ level: shot.level, tier: shot.tier, zone: shot.zone, time: shot.time, eye: shot.eye.join(","), look: shot.look.join(","), hud: "0" });
  let info = null;
  try {
    await page.goto(`${baseUrl}/?${params}`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => window.__sotggCapture?.ready === true, null, { timeout: 240_000 });
    await page.waitForTimeout(1500);
    info = await page.evaluate(() => window.__sotggCapture);
    await page.locator("canvas").first().screenshot({ path: resolve(outDir, file), type: "jpeg", quality: 80 });
    console.log(`ok   ${file}  ${info.triangles} tris / ${info.calls} draws`);
  } catch (error) {
    failures += 1;
    errors.push(String(error));
    console.error(`FAIL ${file}: ${error}`);
  }
  results.push({ file, ...shot, triangles: info?.triangles ?? null, drawCalls: info?.calls ?? null, errors });
  await context.close();
}
await browser.close();
await writeFile(resolve(outDir, `ingame-${tag}.json`), `${JSON.stringify({ viewport: VIEWPORT, shots: results }, null, 2)}\n`);
console.log(`${results.length} stills, ${failures} failed`);
process.exit(failures > 0 ? 1 : 0);
