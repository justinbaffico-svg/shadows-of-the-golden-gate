/**
 * Geometry audit stills: every zone of every continuous level, through the dev level entry
 * (`?level=...&eye=...&look=...`, dev builds only). Cameras are derived from each level's
 * markers (walkable supports, solids, doors, spawns), so the same command re-shoots the same
 * views after a fix.
 *
 *   npm run dev -- --port 5198 --strictPort          # in another terminal
 *   node scripts/qa-geometry-captures.mjs [--only wharf] [--zone 3c] [--sheets-only]
 *
 * Per zone (main time of day): 01-wide (from the entry), 02-sight-a and 03-sight-b (both ways
 * along the longest walkable line), 04-cross (from the point farthest off that line),
 * 05-junction (close on a wall-to-floor junction), 06-door or 06-stair, then 07-wide and
 * 08-sight-a in the other time of day.
 *
 * Writes `<out>/<levelId>/<zone>-<shot>-<time>.jpg`, one contact sheet per zone
 * `<out>/<levelId>/<zone>-sheet.jpg`, and `<out>/shots.json` (eye, look, triangles, draw
 * calls and console errors per still).
 *
 * Options: --out <dir> (default docs/qa/geometry-audit), --url <base> (default
 * http://127.0.0.1:5198), --only <substring of levelId>, --zone <substring of zoneId>,
 * --tier <mobile|laptop|ultra> (default laptop), --sheets-only (re-tile existing stills),
 * --jobs <n> zones captured at once (default 3), --skip-existing (resume an interrupted run).
 */
import { mkdir, readFile, writeFile, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");

function option(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}
const flag = (name) => process.argv.includes(`--${name}`);

const outRoot = resolve(option("out", "docs/qa/geometry-audit"));
const baseUrl = option("url", "http://127.0.0.1:5198");
const only = option("only", "");
const zoneFilter = option("zone", "");
const tier = option("tier", "laptop");
const sheetsOnly = flag("sheets-only");
const skipExisting = flag("skip-existing");
const jobs = Number(option("jobs", "3"));
const EYE = 1.62;
const VIEWPORT = { width: 1280, height: 800 };

/** [main, other] time of day. Main is what the story shows most; other is the contrast still. */
const LEVEL_TIMES = {
  level_1_hawthorne_house: ["day", "night"],
  level_2_presidio: ["day", "night"],
  level_3_wharf: ["day", "night"],
  level_4_fort_point: ["day", "night"],
  level_5a_lands_end: ["day", "night"],
  level_5b_cliff_house_1907: ["storm_1907", "day"],
  level_6_palace: ["day", "night"],
  level_7_alcatraz: ["night", "day"],
};

const dist = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const round = (v) => v.map((n) => Math.round(n * 100) / 100);

function inVolume(p, v) {
  return p[0] >= v.min[0] && p[0] <= v.max[0] && p[1] >= v.min[1] && p[1] <= v.max[1] && p[2] >= v.min[2] && p[2] <= v.max[2];
}

/** Walkable sample points (feet positions) per zone, clear of solids. */
function sampleZones(markers) {
  const solids = markers.nav.solids;
  const blocked = (x, y, z, pad) =>
    solids.some((s) => x > s.min[0] - pad && x < s.max[0] + pad && z > s.min[2] - pad && z < s.max[2] + pad && s.max[1] > y + 0.3 && s.min[1] < y + 1.75);
  const byZone = new Map(markers.zones.map((zone) => [zone.zoneId, []]));
  for (const support of markers.nav.supports) {
    const [x0, z0] = support.minXZ;
    const [x1, z1] = support.maxXZ;
    const step = Math.max(0.5, Math.min(1.5, Math.sqrt((x1 - x0) * (z1 - z0)) / 12));
    for (let x = x0 + 0.3; x <= x1 - 0.3 + 1e-6; x += step) {
      for (let z = z0 + 0.3; z <= z1 - 0.3 + 1e-6; z += step) {
        if (blocked(x, support.y, z, 0.4)) continue;
        // A higher support directly above within head height means this point is under a floor slab or step.
        const probe = [x, support.y + 1.0, z];
        const zone = markers.zones.find((candidate) => candidate.volumes.some((v) => inVolume(probe, v)));
        if (zone) byZone.get(zone.zoneId).push({ p: [x, support.y, z], support: support.id });
      }
    }
  }
  return byZone;
}

function nearest(samples, target, want = 0) {
  let best = null;
  let bestScore = Infinity;
  for (const s of samples) {
    const score = Math.abs(dist(s.p, target) - want) + Math.abs(s.p[1] - target[1]) * 2;
    if (score < bestScore) [best, bestScore] = [s, score];
  }
  return best;
}

function farthest(samples, from) {
  let best = samples[0];
  for (const s of samples) if (dist(s.p, from) > dist(best.p, from)) best = s;
  return best;
}

const eyeAt = (p) => [p[0], p[1] + EYE, p[2]];

function planZone(markers, zone, samples) {
  const shots = [];
  if (samples.length === 0) return shots;
  const mean = [0, 0, 0];
  for (const s of samples) for (let i = 0; i < 3; i += 1) mean[i] += s.p[i] / samples.length;
  const centre = nearest(samples, mean).p;
  const entry = zone.spawn ? nearest(samples, zone.spawn.position).p : centre;
  const endA = farthest(samples, entry).p;
  const endB = farthest(samples, endA).p;
  const lookAt = (p, h = 1.3) => [p[0], p[1] + h, p[2]];

  // 01 wide from the entry, toward the far end of the zone.
  shots.push({ name: "01-wide", eye: eyeAt(entry), look: lookAt(dist(entry, centre) > 2 ? centre : endA) });
  // 02 / 03 both ways along the longest walkable line.
  shots.push({ name: "02-sight-a", eye: eyeAt(endA), look: lookAt(endB) });
  shots.push({ name: "03-sight-b", eye: eyeAt(endB), look: lookAt(endA) });
  // 04 from the point farthest off that line, looking back at the centre.
  const ax = endB[0] - endA[0];
  const az = endB[2] - endA[2];
  const len = Math.hypot(ax, az) || 1;
  let off = samples[0];
  let offBest = -1;
  for (const s of samples) {
    const d = Math.abs((s.p[0] - endA[0]) * az - (s.p[2] - endA[2]) * ax) / len;
    if (d > offBest) [off, offBest] = [s, d];
  }
  shots.push({ name: "04-cross", eye: eyeAt(off.p), look: lookAt(dist(off.p, centre) > 1.5 ? centre : endA) });

  // 05 wall-to-floor junction: stand about 1.8 m from the nearest tall solid and look at its foot.
  const walls = markers.nav.solids.filter((s) => s.max[1] - s.min[1] >= 2 && Math.max(s.max[0] - s.min[0], s.max[2] - s.min[2]) >= 4);
  let junction = null;
  let junctionScore = Infinity;
  for (const s of samples) {
    for (const wall of walls) {
      if (wall.min[1] > s.p[1] + 0.3 || wall.max[1] < s.p[1] + 1.5) continue;
      const foot = [Math.min(Math.max(s.p[0], wall.min[0]), wall.max[0]), s.p[1], Math.min(Math.max(s.p[2], wall.min[2]), wall.max[2])];
      const score = Math.abs(dist(s.p, foot) - 1.8) + dist(s.p, centre) * 0.02;
      if (score < junctionScore) [junction, junctionScore] = [{ eye: eyeAt(s.p), look: [foot[0], foot[1] + 0.15, foot[2]] }, score];
    }
  }
  if (junction && junctionScore < 1.5) shots.push({ name: "05-junction", ...junction });

  // 06 a doorway of this zone, else a stair (two linked supports at different heights).
  const solidsById = new Map(markers.nav.solids.map((s) => [s.id, s]));
  const door = markers.doors.find((d) => (d.fromZoneId === zone.zoneId || d.toZoneId === zone.zoneId) && solidsById.has(d.solidId));
  if (door) {
    const solid = solidsById.get(door.solidId);
    const mid = [(solid.min[0] + solid.max[0]) / 2, solid.min[1], (solid.min[2] + solid.max[2]) / 2];
    const stand = nearest(samples, mid, 3);
    if (stand && dist(stand.p, mid) < 6) shots.push({ name: "06-door", eye: eyeAt(stand.p), look: [mid[0], mid[1] + 1.1, mid[2]], subject: door.doorId });
  }
  if (!shots.some((s) => s.name === "06-door")) {
    const supports = new Map(markers.nav.supports.map((s) => [s.id, s]));
    const mine = new Set(samples.map((s) => s.support));
    const link = markers.nav.stepLinks.find(([a, b]) => mine.has(a) && mine.has(b) && Math.abs(supports.get(a).y - supports.get(b).y) > 0.1);
    if (link) {
      const [lo, hi] = link.map((id) => supports.get(id)).sort((a, b) => a.y - b.y);
      const top = [(hi.minXZ[0] + hi.maxXZ[0]) / 2, hi.y, (hi.minXZ[1] + hi.maxXZ[1]) / 2];
      const stand = nearest(samples.filter((s) => s.p[1] <= lo.y + 0.05), top, 3) ?? nearest(samples, top, 3);
      shots.push({ name: "06-stair", eye: eyeAt(stand.p), look: [top[0], top[1] + 0.4, top[2]], subject: link.join(">") });
    }
  }
  return shots.map((shot) => ({ ...shot, eye: round(shot.eye), look: round(shot.look) }));
}

async function loadLevels() {
  const dir = resolve("src/levels/data");
  const files = (await readdir(dir)).filter((f) => /^level_[1-9].*\.markers\.json$/.test(f)).sort();
  const levels = [];
  for (const file of files) {
    const markers = JSON.parse(await readFile(resolve(dir, file), "utf8"));
    if (!markers.levelId.includes(only)) continue;
    const [main, other] = LEVEL_TIMES[markers.levelId] ?? ["day", "night"];
    const samples = sampleZones(markers);
    const zones = [];
    for (const zone of markers.zones) {
      if (!zone.zoneId.includes(zoneFilter)) continue;
      const planned = planZone(markers, zone, samples.get(zone.zoneId));
      const shots = planned.map((shot) => ({ ...shot, time: main }));
      for (const [index, name] of [[0, "07-wide"], [1, "08-sight-a"]]) {
        if (planned[index]) shots.push({ ...planned[index], name, time: other });
      }
      zones.push({ zoneId: zone.zoneId, shots });
    }
    levels.push({ levelId: markers.levelId, zones });
  }
  return levels;
}

const short = (zoneId) => zoneId.replace(/^zone_/, "");
const fileFor = (zoneId, shot) => `${short(zoneId)}-${shot.name}-${shot.time}.jpg`;

async function writeSheet(browser, dir, zoneId, shots) {
  const cell = (shot) =>
    `<figure><img src="${pathToFileURL(resolve(dir, fileFor(zoneId, shot)))}"><figcaption>${shot.name} ${shot.time}</figcaption></figure>`;
  const html = `<!doctype html><style>body{margin:0;background:#111;width:1536px;display:grid;grid-template-columns:repeat(3,512px)}
figure{margin:0;position:relative;width:512px;height:320px}img{width:512px;height:320px;display:block}
figcaption{position:absolute;left:0;top:0;font:bold 13px monospace;color:#fff;background:#000a;padding:2px 5px}</style>${shots.map(cell).join("")}`;
  const htmlPath = resolve(dir, `.${short(zoneId)}-sheet.html`);
  await writeFile(htmlPath, html);
  const page = await browser.newPage({ viewport: { width: 1536, height: 320 * Math.ceil(shots.length / 3) } });
  await page.goto(pathToFileURL(htmlPath).href);
  await page.waitForFunction(() => [...document.images].every((img) => img.complete));
  await page.screenshot({ path: resolve(dir, `${short(zoneId)}-sheet.jpg`), type: "jpeg", quality: 80 });
  await page.close();
  const { unlink } = await import("node:fs/promises");
  await unlink(htmlPath);
}

const levels = await loadLevels();
const browser = await chromium.launch({
  headless: true,
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"],
});
const results = [];
let failures = 0;

async function captureZone(level, zone) {
  const dir = resolve(outRoot, level.levelId);
  await mkdir(dir, { recursive: true });
  if (zone.shots.length === 0) {
    failures += 1;
    console.error(`FAIL ${zone.zoneId}: no walkable samples, no shots planned`);
    return;
  }
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
  for (const shot of zone.shots) {
    const file = fileFor(zone.zoneId, shot);
    const record = { levelId: level.levelId, zoneId: zone.zoneId, shot: shot.name, time: shot.time, eye: shot.eye, look: shot.look, subject: shot.subject ?? null, file: `${level.levelId}/${file}` };
    if (sheetsOnly || (skipExisting && existsSync(resolve(dir, file)))) continue;
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(String(error)));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    const params = new URLSearchParams({ level: level.levelId, tier, zone: zone.zoneId, time: shot.time, eye: shot.eye.join(","), look: shot.look.join(","), hud: "0" });
    let info = null;
    try {
      await page.goto(`${baseUrl}/?${params}`, { waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => window.__sotggCapture?.ready === true, null, { timeout: 180_000 });
      info = await page.evaluate(() => window.__sotggCapture);
      await page.locator("canvas").first().screenshot({ path: resolve(dir, file), type: "jpeg", quality: 72 });
      console.log(`ok   ${record.file}  ${info.triangles} tris / ${info.calls} draws`);
    } catch (error) {
      failures += 1;
      errors.push(String(error));
      console.error(`FAIL ${record.file}: ${error}`);
    }
    results.push({ ...record, triangles: info?.triangles ?? null, drawCalls: info?.calls ?? null, errors });
    await page.close();
  }
  await context.close();
  try {
    await writeSheet(browser, dir, zone.zoneId, zone.shots);
    console.log(`sheet ${level.levelId}/${short(zone.zoneId)}-sheet.jpg`);
  } catch (error) {
    failures += 1;
    console.error(`FAIL sheet ${zone.zoneId}: ${error}`);
  }
}

// Audit priority order (the keys of LEVEL_TIMES are alphabetical; this is the order the spec asks for).
const ORDER = ["3_wharf", "5a_lands", "4_fort", "7_alc", "6_pal", "5b_cliff", "2_pres", "1_haw"];
const rank = (id) => ORDER.findIndex((key) => id.includes(key));
levels.sort((a, b) => rank(a.levelId) - rank(b.levelId));
const queue = levels.flatMap((level) => level.zones.map((zone) => [level, zone]));
await Promise.all(
  Array.from({ length: jobs }, async () => {
    for (let task = queue.shift(); task; task = queue.shift()) await captureZone(...task);
  }),
);
await browser.close();

if (!sheetsOnly) {
  const summaryPath = resolve(outRoot, "shots.json");
  const previous = await readFile(summaryPath, "utf8").then((text) => JSON.parse(text).shots).catch(() => []);
  const merged = [...previous.filter((old) => !results.some((fresh) => fresh.file === old.file)), ...results].sort((a, b) => a.file.localeCompare(b.file));
  await writeFile(summaryPath, `${JSON.stringify({ tier, viewport: VIEWPORT, shots: merged }, null, 2)}\n`);
}
console.log(`${results.length} stills, ${failures} failed -> ${outRoot}`);
process.exit(failures > 0 ? 1 : 0);
