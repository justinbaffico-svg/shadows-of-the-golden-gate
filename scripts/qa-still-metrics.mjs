/**
 * Still metrics for the geometry audit captures (docs/11-geometry-and-look-spec.md, check D1).
 *
 *   node scripts/qa-still-metrics.mjs [<stills dir>] [--baseline <metrics.json>] [--write-baseline <file>]
 *                                     [--json <file>] [--strict]
 *
 * <stills dir> defaults to docs/qa/geometry-audit and holds `<levelId>/<zone>-<shot>-<time>.jpg`.
 * Decoding runs in the headless chromium that playwright already provides for the capture script.
 *
 * Checks (all WARNINGS today; set STRICT_D1 = true, or pass --strict, to make them exit 1):
 *   d1-dark-fraction      share of pixels with luma < 0.10 above target: <= 0.25 enclosed or interior
 *                         zones, <= 0.40 outdoors, for every still.
 *   d1-hot-fraction       enclosed or interior zones: share of pixels with luma > 0.90 and saturation
 *                         < 0.05 above 1 percent.
 *   d1-day-night-parity   zones with no sky (enclosedZone in the atmosphere file): mean dark fraction of
 *                         the day stills and of the other-time stills within 0.05 of each other.
 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** The single switch the integrator flips (or pass --strict) to turn the D1 warnings into errors. */
export const STRICT_D1 = false;

export const TARGETS = {
  darkEnclosed: 0.25,
  darkOutdoor: 0.4,
  hotEnclosed: 0.01,
  dayNightParity: 0.05,
  darkLuma: 0.1,
  hotLuma: 0.9,
  hotSaturation: 0.05,
};

/** Interior zones that are not marked with `enclosedZone` in the atmosphere files but are indoors. */
export const INTERIOR_ZONES = [
  "1a_parlor", "1b_turret_library", "1c_guest_bedroom", "1d_cellar_workshop", "1e_hidden_staircase",
  "3c_penny_arcade", "3d_chandlery_office", "4b_powder_magazine", "5b1_1907_ocean_parlor",
  "5b2_1907_camera_obscura", "7a_alcatraz_powerhouse", "7b_cellhouse_broadway",
];

/** Self-contained (it is serialised into the browser): RGBA bytes -> dark and hot fractions. */
export function pixelMetrics(data, darkLuma, hotLuma, hotSaturation) {
  let dark = 0;
  let hot = 0;
  const n = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (luma < darkLuma) dark += 1;
    if (luma > hotLuma) {
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      if (mx === 0 ? true : (mx - mn) / mx < hotSaturation) hot += 1;
    }
  }
  return { dark: dark / n, hot: hot / n };
}

/** Zone ids with no sky, read from a level atmosphere file (`zone_x: enclosedZone(` or a spread of it). */
export function enclosedZonesFromSource(text) {
  const found = new Set();
  let lastKey = null;
  for (const line of text.split("\n")) {
    const key = line.match(/^\s*(zone_\w+)\s*:/);
    if (key) lastKey = key[1];
    if (/enclosedZone\(/.test(line) && lastKey) found.add(lastKey);
  }
  return found;
}

/** `6a_lagoon_pavilion-07-wide-night.jpg` -> { zone: "6a_lagoon_pavilion", shot: "07-wide", time: "night" } */
export function parseStillName(file) {
  const m = basename(file).match(/^(\w+?)-(\d\d-[a-z]+(?:-[a-z]+)?)-([a-z_0-9]+)\.jpg$/);
  if (!m || m[2].endsWith("sheet")) return null;
  return { zone: m[1], shot: m[2], time: m[3] };
}

/**
 * Evaluate rows [{level, zone, shot, time, dark, hot}] against the targets. `enclosed` is a Set of
 * zone short names without sky; `interior` a Set of indoor ones. Returns warning records.
 */
export function evaluate(rows, enclosed, interior, targets = TARGETS) {
  const warnings = [];
  const indoors = (zone) => enclosed.has(zone) || interior.has(zone);
  for (const r of rows) {
    const limit = indoors(r.zone) ? targets.darkEnclosed : targets.darkOutdoor;
    if (r.dark > limit) {
      warnings.push({ check: "d1-dark-fraction", level: r.level, zone: r.zone, object: `${r.shot}-${r.time}`, message: `dark fraction ${r.dark.toFixed(2)} > ${limit}` });
    }
    if (indoors(r.zone) && r.hot > targets.hotEnclosed) {
      warnings.push({ check: "d1-hot-fraction", level: r.level, zone: r.zone, object: `${r.shot}-${r.time}`, message: `hot fraction ${r.hot.toFixed(3)} > ${targets.hotEnclosed}` });
    }
  }
  const groups = new Map();
  for (const r of rows) {
    if (!enclosed.has(r.zone)) continue;
    const g = groups.get(`${r.level}/${r.zone}`) ?? { level: r.level, zone: r.zone, main: [], other: [] };
    (r.time === "day" ? g.main : g.other).push(r.dark);
    groups.set(`${r.level}/${r.zone}`, g);
  }
  const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
  for (const g of groups.values()) {
    if (g.main.length === 0 || g.other.length === 0) continue;
    const delta = Math.abs(mean(g.main) - mean(g.other));
    if (delta > targets.dayNightParity) {
      warnings.push({ check: "d1-day-night-parity", level: g.level, zone: g.zone, object: "all stills", message: `day ${mean(g.main).toFixed(2)} vs other time ${mean(g.other).toFixed(2)} differ by ${delta.toFixed(2)} > ${targets.dayNightParity}` });
    }
  }
  return warnings;
}

export function summarise(rows) {
  const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2) + (s.length % 2 ? 0 : 0)] : NaN; };
  const day = rows.filter((r) => r.time === "day").map((r) => r.dark);
  const other = rows.filter((r) => r.time !== "day").map((r) => r.dark);
  return { stills: rows.length, dayMedianDark: med(day), nightMedianDark: med(other), worstDark: Math.max(...rows.map((r) => r.dark)) };
}

function listStills(dir) {
  const rows = [];
  for (const level of readdirSync(dir)) {
    const levelDir = join(dir, level);
    if (!statSync(levelDir).isDirectory()) continue;
    for (const file of readdirSync(levelDir)) {
      const parsed = parseStillName(file);
      if (parsed) rows.push({ level, file: join(levelDir, file), ...parsed });
    }
  }
  return rows;
}

function enclosedFor(repoRoot, levels) {
  const out = new Set();
  for (const level of levels) {
    const path = join(repoRoot, "src/levels/atmospheres", `${level}.ts`);
    if (!existsSync(path)) continue;
    for (const zone of enclosedZonesFromSource(readFileSync(path, "utf8"))) out.add(zone.replace(/^zone_/, ""));
  }
  return out;
}

async function measure(rows) {
  const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent("<html></html>");
  for (const row of rows) {
    const b64 = readFileSync(row.file).toString("base64");
    const m = await page.evaluate(async ({ b64: data, fn, t }) => {
      const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
      const bmp = await createImageBitmap(new Blob([bytes], { type: "image/jpeg" }));
      const canvas = new OffscreenCanvas(bmp.width, bmp.height);
      const ctx = canvas.getContext("2d");
      ctx.drawImage(bmp, 0, 0);
      const px = ctx.getImageData(0, 0, bmp.width, bmp.height).data;
      // eslint-disable-next-line no-new-func
      return new Function(`return (${fn})`)()(px, t.darkLuma, t.hotLuma, t.hotSaturation);
    }, { b64, fn: pixelMetrics.toString(), t: TARGETS });
    row.dark = m.dark;
    row.hot = m.hot;
  }
  await browser.close();
}

async function main() {
  const args = process.argv.slice(2);
  const opt = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
  const here = dirname(fileURLToPath(import.meta.url));
  const repoRoot = resolve(here, "..");
  const flagValues = new Set(["--baseline", "--write-baseline", "--json"].filter((f) => args.includes(f)).map((f) => args[args.indexOf(f) + 1]));
  const dir = resolve(args.find((a) => !a.startsWith("--") && !flagValues.has(a)) ?? join(repoRoot, "docs/qa/geometry-audit"));
  const rows = listStills(dir);
  if (rows.length === 0) { console.error(`no stills under ${dir}`); process.exit(2); }
  await measure(rows);
  const enclosed = enclosedFor(repoRoot, [...new Set(rows.map((r) => r.level))]);
  const interior = new Set(INTERIOR_ZONES);
  const warnings = evaluate(rows, enclosed, interior);
  const summary = summarise(rows);
  for (const w of warnings) console.log(`warning: [${w.check}] ${w.level} zone_${w.zone} ${w.object}: ${w.message}`);
  console.log(`stills ${summary.stills}; day median dark ${summary.dayMedianDark.toFixed(3)}; other-time median dark ${summary.nightMedianDark.toFixed(3)}; worst ${summary.worstDark.toFixed(3)}; warnings ${warnings.length}`);
  const baselineOut = opt("write-baseline");
  if (baselineOut) {
    const stills = {};
    for (const r of rows) stills[`${r.level}/${basename(r.file)}`] = { dark: +r.dark.toFixed(4), hot: +r.hot.toFixed(4) };
    writeFileSync(baselineOut, JSON.stringify({ targets: TARGETS, enclosedZones: [...enclosed].sort(), interiorZones: INTERIOR_ZONES, summary, stills }, null, 1) + "\n");
  }
  const baselinePath = opt("baseline");
  if (baselinePath) {
    const base = JSON.parse(readFileSync(baselinePath, "utf8")).stills;
    let better = 0, worse = 0;
    for (const r of rows) {
      const b = base[`${r.level}/${basename(r.file)}`];
      if (!b) continue;
      if (r.dark < b.dark - 0.01) better += 1; else if (r.dark > b.dark + 0.01) worse += 1;
    }
    console.log(`vs baseline: ${better} stills darker-less, ${worse} darker-more (1 percent tolerance)`);
  }
  const jsonOut = opt("json");
  if (jsonOut) writeFileSync(jsonOut, JSON.stringify({ summary, warnings, rows: rows.map(({ file, ...r }) => ({ ...r, file: basename(file) })) }, null, 1) + "\n");
  if ((STRICT_D1 || args.includes("--strict")) && warnings.length > 0) process.exit(1);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) await main();
