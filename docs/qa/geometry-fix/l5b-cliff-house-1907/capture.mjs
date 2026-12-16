/**
 * L5b Cliff House 1907 look slice: before / after stills through the dev level entry on port 5206.
 *
 *   npx vite --port 5206 --strictPort
 *   node docs/qa/geometry-fix/l5b-cliff-house-1907/capture.mjs --out before|after [--only <substring>] [--tier mobile]
 *
 * Shoots the 24 audit views of the three zones from the eye and look recorded in
 * docs/qa/geometry-audit/shots.json (so before and after match the audit frame for frame), plus the
 * EXTRA views added by this slice (projection table, outside windows, hedge, cypress, facade).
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
const base = opt("url", "http://127.0.0.1:5206");
const LEVEL = "level_5b_cliff_house_1907";
const Z1 = "zone_5b1_1907_ocean_parlor";
const Z2 = "zone_5b2_1907_camera_obscura";
const Z3 = "zone_5b3_1907_edison_dynamo";
const EYE = 1.62;
/** Blender (x, y, z up) -> three.js */
const three = ([x, y, z]) => [x, z, -y].map((v) => +v.toFixed(3));

/** Extra views: name, zone, feet (Blender x, y, z), look (Blender x, y, z), times */
const ST = ["storm_1907"];
export const EXTRA = [
  ["x01-table-top", Z2, [-10.05, -1.2, 26.36], [-10.05, 0.94, 27.2], ST],
  ["x02-turret-door", Z2, [-6.2, -2.6, 26.36], [-11.5, 1.8, 27.0], ST],
  ["x03-parlor-floor-wainscot", Z1, [3.0, 3.5, 17.0], [8.6, 1.0, 17.3], ST],
  ["x04-land-bay-from-forecourt", Z1, [-14.0, -17.5, 16.46], [-17.9, -6.9, 19.2], ST],
  ["x05-vestibule-gable", Z1, [6.5, -17.5, 16.46], [0.0, -12.9, 21.0], ST],
  ["x06-forecourt-hedge", Z1, [0.0, -12.0, 16.46], [-8.7, -19.0, 17.2], ST],
  ["x07-veranda-sea-facade", Z1, [-6.0, 9.6, 17.0], [-12.0, 7.0, 22.5], ST],
  ["x08-cypress-bluff", Z1, [10.0, -17.0, 16.46], [14.0, -40.0, 19.0], ST],
  ["x09-turret-seaward", Z2, [-10.0, 9.2, 22.04], [-10.05, 0.94, 28.5], ST],
  ["x10-cellar-ceiling", Z3, [22.0, 3.0, 12.32], [28.0, -2.0, 15.0], ST],
  ["x11-parlor-window-storm", Z1, [0.0, 3.5, 17.0], [0.0, 7.0, 19.0], ST],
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
const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on("pageerror", (e) => console.log("pageerror", e.message));
page.on("console", (m) => m.type() === "error" && console.log("console.error", m.text().slice(0, 300)));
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
