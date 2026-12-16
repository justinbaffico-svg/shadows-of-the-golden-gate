/**
 * L5a Lands End look slice: before / after stills through the dev level entry on port 5202.
 *
 *   npm run dev -- --port 5202 --strictPort
 *   node docs/qa/geometry-fix/l5a-lands-end/capture.mjs --out before|after [--only <substring>] [--tier mobile]
 *
 * Shoots the 24 audit views of the three Lands End zones from the eye and look recorded in
 * docs/qa/geometry-audit/shots.json (so before and after match the audit frame for frame, even
 * though the markers changed), plus the EXTRA views of the ground added by this slice.
 * Writes <out>/<file>.jpg and <out>/shots.json (triangles and draw calls per still).
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const here = dirname(fileURLToPath(import.meta.url));
const opt = (n, f) => (process.argv.indexOf(`--${n}`) >= 0 ? process.argv[process.argv.indexOf(`--${n}`) + 1] : f);
const out = resolve(here, opt("out", "after"));
const only = opt("only", "");
const tier = opt("tier", "laptop");
const base = opt("url", "http://127.0.0.1:5202");
const LEVEL = "level_5a_lands_end";
const Z1 = "zone_5a1_lands_end_terrace";
const Z2 = "zone_5a2_sutro_baths_ruins";
const EYE = 1.62;
/** Blender (x, y, z up) -> three.js */
const three = ([x, y, z]) => [x, z, -y].map((v) => +v.toFixed(3));

/** New ground and the reworked Cliff House: name, zone, feet (Blender x, y, z), look (Blender x, y, z), times */
const DN = ["day", "night"];
export const EXTRA = [
  ["x01-coast-trail-west", Z1, [-30.0, 10.6, 9.3], [-52.0, 13.5, 8.0], DN],
  ["x02-coast-trail-east", Z1, [-52.0, 12.6, 7.86], [-30.0, 11.0, 10.5], DN],
  ["x03-west-overlook", Z1, [-56.0, 15.6, 7.86], [-20.0, 40.0, -2.0], DN],
  ["x04-trail-from-meadow", Z1, [-40.0, 5.0, 12.0], [-46.0, 16.0, 7.0], ["day"]],
  ["x05-tide-bench-north", Z2, [20.0, 44.0, -1.62], [40.0, 50.0, -1.5], DN],
  ["x06-tide-bench-outer", Z2, [30.0, 51.5, -1.62], [14.0, 40.0, 1.0], DN],
  ["x07-lower-ruin-terrace", Z2, [11.0, 28.6, -0.9], [-2.0, 31.0, -0.4], DN],
  ["x08-ruin-terrace-back", Z2, [-4.0, 31.0, -0.9], [14.0, 26.0, 3.0], DN],
  ["x09-cliff-house-sea-front", Z2, [30.0, 30.0, 0.0], [13.0, 7.0, 16.0], DN],
  ["x10-cliff-house-terrace", Z1, [-2.0, 0.0, 12.0], [8.0, 2.0, 15.5], DN],
  ["x11-cliff-house-entrance", Z1, [13.4, -9.0, 12.0], [13.4, -2.8, 14.6], DN],
  ["x12-lawn-tufts", Z1, [-26.0, 2.0, 12.0], [-44.0, -2.0, 12.3], ["day"]],
  ["x13-basin-water", Z2, [27.4, 30.6, 0.0], [21.0, 24.0, -1.2], ["day"]],
  ["x14-flood-door", Z2, [41.6, 24.2, 0.0], [44.0, 24.2, 0.8], DN],
];

const audit = JSON.parse(await readFile(resolve(here, "../../geometry-audit/shots.json"), "utf8"));
const shots = audit.shots
  .filter((s) => s.levelId === LEVEL)
  .map((s) => ({ file: s.file.split("/")[1], zone: s.zoneId, time: s.time, eye: s.eye, look: s.look }));
for (const [name, zone, feet, look, times] of EXTRA) {
  for (const time of times) {
    shots.push({ file: `${name}-${time}.jpg`, zone, time, eye: three([feet[0], feet[1], feet[2] + EYE]), look: three(look) });
  }
}

await mkdir(out, { recursive: true });
const browser = await chromium.launch({ args: (process.env.CHROME_ARGS || "").split(" ").filter(Boolean) });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on("pageerror", (e) => console.log("pageerror", e.message));
const results = [];
for (const shot of shots) {
  if (only && !shot.file.includes(only)) continue;
  const file = tier === "laptop" ? shot.file : shot.file.replace(".jpg", `-${tier}.jpg`);
  const params = new URLSearchParams({ level: LEVEL, zone: shot.zone, tier, time: shot.time, hud: "0", eye: shot.eye.join(","), look: shot.look.join(",") });
  await page.goto(`${base}/?${params}`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__sotggCapture?.ready === true, null, { timeout: 180_000 });
  const info = await page.evaluate(() => window.__sotggCapture);
  await page.locator("canvas").first().screenshot({ path: resolve(out, file), type: "jpeg", quality: 82 });
  results.push({ file, zone: shot.zone, time: shot.time, tier, eye: shot.eye, look: shot.look, triangles: info.triangles, drawCalls: info.calls ?? info.drawCalls });
  console.log(file, info.triangles, info.calls ?? info.drawCalls);
}
await browser.close();
if (!only) await writeFile(resolve(out, tier === "laptop" ? "shots.json" : `shots-${tier}.json`), JSON.stringify(results, null, 2));
