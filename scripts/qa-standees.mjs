/**
 * Standee look stills and checks (docs/12-phase5-interaction-design.md section 4.5, checks C5 and C6).
 *
 *   npx vite --port 5263 --strictPort                       # in another terminal
 *   node scripts/qa-standees.mjs --label before|after [--url http://localhost:5263] [--tier laptop]
 *                                [--only night-palace] [--out docs/qa/phase5-characters]
 *   node scripts/qa-standees.mjs --sheet                     # before | after contact sheet only
 *
 * Every still is taken on the game path: a playtest checkpoint is loaded through the game store,
 * its autosave is edited to the shot's zone, time of day, staging flags and a fixed Free-Roam
 * pose, and the game resumes from it. The same poses are used for "before" and "after".
 *
 * Per shot it writes `<shot>-<label>.png` and records in `results.json`:
 *  - C5: mean luma (Rec. 709 on sRGB values) of the figure's opaque pixels against the scene in a
 *    2 m ring around it (the billboard rectangle grown 2 m to each side and above, 0.5 m below the
 *    feet, minus the figure). Passes when the ratio is within 0.75 .. 1.25.
 *  - C6 rim: figure edge pixels on the key-light side (the pixel 3 px toward the light is not the
 *    figure) against the figure's interior mean (pixels 4 px from any edge). Passes at >= 1.10.
 *  - C6 breathing (when the standee exposes its breathing uniforms): two frames 2.1 s apart, the
 *    first at a breathing peak; mean absolute pixel change in the chest band (45 to 80 percent of
 *    the figure's height) and in the feet band (0 to 20 percent). Passes when the chest band
 *    changes (> 0.5 levels) and the feet band does not (< 0.25 levels, and under a fifth of the chest).
 * The figure mask is the set of pixels that change when the figure alone is hidden.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");

function option(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}
const flag = (name) => process.argv.includes(`--${name}`);

const out = resolve(option("out", "docs/qa/phase5-characters"));
const baseUrl = option("url", "http://localhost:5263");
const label = option("label", "after");
const tier = option("tier", "laptop");
const only = option("only", "");
const VIEWPORT = { width: 1280, height: 800 };
const EYE = 1.62;

/** Shots: playtest checkpoint, zone, time of day, flags that stage the figure, and the camera feet. */
const SHOTS = [
  {
    id: "day-parlor", title: "Day zone: parlor, Julian kneeling at the pocket door",
    caseId: "parlor", zoneId: "zone_1a_parlor", timeOfDay: "day",
    addFlags: ["time_is_day"], removeFlags: ["time_is_night", "snoop_julian_cellar_active", "act5_epilogue_reached"],
    characterId: "suspect_victorian", pose: "julian_kneel_spirit_level", base: [3.2, 0, 0.5], height: 1.3,
    feet: [0.5, 0, 0.9],
  },
  {
    id: "night-palace", title: "Night outdoor zone: Palace lagoon pavilion, the founder at the keynote podium",
    caseId: "palace", zoneId: "zone_6a_lagoon_pavilion", timeOfDay: "night",
    addFlags: ["time_is_night", "act4_started"], removeFlags: ["time_is_day", "act4_completed", "snoop_mira_stage_rehearsal_active"],
    characterId: "suspect_palace", pose: "mira_keynote_blazer", base: [0, 0.75, -4.6], height: 1.7,
    feet: [0.5, 0.75, -1.5],
  },
  {
    id: "enclosed-cellar", title: "Enclosed zone: Hawthorne cellar workshop, Julian at the dumbwaiter",
    caseId: "parlor", zoneId: "zone_1d_cellar_workshop", timeOfDay: "day",
    addFlags: ["time_is_day", "snoop_julian_cellar_active"], removeFlags: ["time_is_night"],
    characterId: "suspect_victorian", pose: "julian_cellar_dumbwaiter", base: [-7.14, -2.7, -2.6], height: 1.8,
    feet: [-4.3, -2.7, -1.6],
  },
];

const delay = (ms) => new Promise((done) => setTimeout(done, ms));

/** Yaw (0 = -Z, about +Y) and pitch (up positive) from the eye toward the figure's chest. */
function aim(shot) {
  const eye = [shot.feet[0], shot.feet[1] + EYE, shot.feet[2]];
  const chest = [shot.base[0], shot.base[1] + shot.height * 0.55, shot.base[2]];
  const d = chest.map((v, i) => v - eye[i]);
  const horizontal = Math.hypot(d[0], d[2]);
  return { yaw: Math.atan2(-d[0], -d[2]), pitch: Math.atan2(d[1], horizontal) };
}

async function stage(page, shot) {
  const { yaw, pitch } = aim(shot);
  return page.evaluate(async ({ shot, yaw, pitch }) => {
    const moduleURL = (path) => performance.getEntriesByType("resource").map((e) => e.name).filter((url) => new URL(url).pathname === path).at(-1) || path;
    const { gameStore } = await import(moduleURL("/src/state/game-store.ts"));
    if (!gameStore.getState().loadPlaytest(shot.caseId, "amateur", "free")) return "loadPlaytest failed";
    const key = "sotgg.playtest.v1.autosave";
    const record = JSON.parse(localStorage.getItem(key));
    const flags = new Set(record.progress.flags);
    for (const f of shot.removeFlags) flags.delete(f);
    for (const f of shot.addFlags) flags.add(f);
    record.progress = { ...record.progress, zoneId: shot.zoneId, timeOfDay: shot.timeOfDay, flags: [...flags] };
    record.nav = { zoneId: shot.zoneId, mode: "free", pan: { yaw: 0, pitch: 0 }, quarterTurns: 0, feet: shot.feet, yaw, pitch, poseSpace: "level" };
    record.dialogue = null;
    localStorage.setItem(key, JSON.stringify(record));
    gameStore.getState().continuePlaytest();
    // Some saves are re-reconciled on load; force the staging flags so the figure is on stage.
    const now = gameStore.getState().progress;
    const live = new Set(now.flags);
    for (const f of shot.removeFlags) live.delete(f);
    for (const f of shot.addFlags) live.add(f);
    gameStore.setState({ progress: { ...now, zoneId: shot.zoneId, timeOfDay: shot.timeOfDay, flags: [...live] }, dialogue: null, bark: null, toasts: [] });
    return "ok";
  }, { shot, yaw, pitch });
}

/** Waits for the figure's texture and a settled view; returns the mesh's screen data. */
async function figureInfo(page, shot) {
  return page.evaluate(({ shot }) => {
    const handle = window.__sotgg;
    if (!handle) return null;
    const group = handle.scene.getObjectByName(`standee-${shot.characterId}-${shot.pose}`);
    const mesh = group?.children.find((c) => c.isMesh);
    if (!mesh) return null;
    const material = mesh.material;
    const map = material.uniforms?.map?.value ?? material.map;
    const loaded = !!map?.image && map.image.width >= 512;
    mesh.updateMatrixWorld(true);
    const params = mesh.geometry.parameters;
    const w = params.width;
    const h = params.height;
    const camera = handle.camera;
    const V = mesh.position.constructor;
    const project = (x, y) => {
      const v = new V(x, y, 0).applyMatrix4(mesh.matrixWorld).project(camera);
      return [(v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight];
    };
    const rect = (x0, x1, y0, y1) => {
      const pts = [project(x0, y0), project(x1, y0), project(x0, y1), project(x1, y1)];
      return { x0: Math.min(...pts.map((p) => p[0])), x1: Math.max(...pts.map((p) => p[0])), y0: Math.min(...pts.map((p) => p[1])), y1: Math.max(...pts.map((p) => p[1])) };
    };
    const u = material.uniforms;
    return {
      loaded,
      figure: rect(-w / 2, w / 2, -h / 2, h / 2),
      ring: rect(-w / 2 - 2, w / 2 + 2, -h / 2 - 0.5, h / 2 + 2),
      keyDir2D: u?.uKeyDir2D ? [u.uKeyDir2D.value.x, u.uKeyDir2D.value.y] : null,
      breathing: u?.uBreath ? { amount: u.uBreath.value, phase: u.uPhase.value, time: u.uTime.value, period: u.uPeriod?.value ?? 4.2 } : null,
      camera: camera.position.toArray(),
      zone: handle.gameStore.getState().progress.zoneId,
    };
  }, { shot });
}

async function setFigureVisible(page, shot, visible) {
  await page.evaluate(({ shot, visible }) => {
    const group = window.__sotgg.scene.getObjectByName(`standee-${shot.characterId}-${shot.pose}`);
    if (group) group.visible = visible;
  }, { shot, visible });
}

/** Decodes PNG screenshots in the page and runs the pixel checks there. */
async function analyse(page, frames, info, lightDir) {
  return page.evaluate(async ({ frames, info, lightDir }) => {
    const decode = async (b64) => {
      const image = new Image();
      image.src = `data:image/png;base64,${b64}`;
      await image.decode();
      const canvas = new OffscreenCanvas(image.width, image.height);
      const context = canvas.getContext("2d");
      context.drawImage(image, 0, 0);
      return context.getImageData(0, 0, image.width, image.height);
    };
    const shown = await decode(frames.shown);
    const hidden = await decode(frames.hidden);
    const W = shown.width, H = shown.height;
    const luma = (d, i) => (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
    const clampRect = (r) => ({ x0: Math.max(0, Math.floor(r.x0)), x1: Math.min(W - 1, Math.ceil(r.x1)), y0: Math.max(0, Math.floor(r.y0)), y1: Math.min(H - 1, Math.ceil(r.y1)) });
    const fig = clampRect(info.figure);
    const ring = clampRect(info.ring);
    const mask = new Uint8Array(W * H);
    for (let y = fig.y0; y <= fig.y1; y++) for (let x = fig.x0; x <= fig.x1; x++) {
      const i = (y * W + x) * 4;
      const diff = Math.abs(shown.data[i] - hidden.data[i]) + Math.abs(shown.data[i + 1] - hidden.data[i + 1]) + Math.abs(shown.data[i + 2] - hidden.data[i + 2]);
      if (diff > 9) mask[y * W + x] = 1;
    }
    // Opening (erode then dilate by 1 px) removes stray fog or water flicker from the mask.
    const at = (m, x, y) => (x >= 0 && y >= 0 && x < W && y < H ? m[y * W + x] : 0);
    const eroded = new Uint8Array(W * H);
    for (let y = fig.y0; y <= fig.y1; y++) for (let x = fig.x0; x <= fig.x1; x++) {
      if (at(mask, x, y) && at(mask, x - 1, y) && at(mask, x + 1, y) && at(mask, x, y - 1) && at(mask, x, y + 1)) eroded[y * W + x] = 1;
    }
    const figureMask = new Uint8Array(W * H);
    for (let y = fig.y0; y <= fig.y1; y++) for (let x = fig.x0; x <= fig.x1; x++) {
      if (at(eroded, x, y) || at(eroded, x - 1, y) || at(eroded, x + 1, y) || at(eroded, x, y - 1) || at(eroded, x, y + 1)) figureMask[y * W + x] = 1;
    }
    let figureSum = 0, figureCount = 0, ringSum = 0, ringCount = 0;
    for (let y = ring.y0; y <= ring.y1; y++) for (let x = ring.x0; x <= ring.x1; x++) {
      const i = (y * W + x) * 4;
      if (figureMask[y * W + x]) { figureSum += luma(shown.data, i); figureCount++; }
      else { ringSum += luma(hidden.data, i); ringCount++; }
    }
    const figureLuma = figureSum / Math.max(1, figureCount);
    const ringLuma = ringSum / Math.max(1, ringCount);
    // Rim: screen direction toward the light (quad x right, y up -> image x right, y down).
    const len = Math.hypot(lightDir[0], lightDir[1]) || 1;
    const dx = lightDir[0] / len, dy = -lightDir[1] / len;
    let edgeSum = 0, edgeCount = 0, interiorSum = 0, interiorCount = 0;
    for (let y = fig.y0; y <= fig.y1; y++) for (let x = fig.x0; x <= fig.x1; x++) {
      if (!figureMask[y * W + x]) continue;
      const i = (y * W + x) * 4;
      const l = luma(shown.data, i);
      const ahead = at(figureMask, Math.round(x + dx * 3), Math.round(y + dy * 3));
      const behind = at(figureMask, Math.round(x - dx * 2), Math.round(y - dy * 2));
      if (!ahead && behind) { edgeSum += l; edgeCount++; }
      if (at(figureMask, x - 4, y) && at(figureMask, x + 4, y) && at(figureMask, x, y - 4) && at(figureMask, x, y + 4)) { interiorSum += l; interiorCount++; }
    }
    let breathing = null;
    if (frames.peakA && frames.peakB) {
      const a = await decode(frames.peakA);
      const b = await decode(frames.peakB);
      const band = (lo, hi) => {
        // Band rows run from the feet (fraction 0) to the top of the quad (fraction 1).
        const yHi = fig.y1 - (fig.y1 - fig.y0) * lo, yLo = fig.y1 - (fig.y1 - fig.y0) * hi;
        let sum = 0, count = 0;
        for (let y = Math.max(fig.y0, Math.floor(yLo)); y <= Math.min(fig.y1, Math.ceil(yHi)); y++) for (let x = fig.x0; x <= fig.x1; x++) {
          if (!figureMask[y * W + x]) continue;
          const i = (y * W + x) * 4;
          sum += (Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2])) / 3;
          count++;
        }
        return { meanAbsLevels: sum / Math.max(1, count), pixels: count };
      };
      breathing = { chest: band(0.45, 0.8), feet: band(0, 0.2) };
    }
    return {
      figurePixels: figureCount, ringPixels: ringCount,
      figureLuma, ringLuma, lumaRatio: figureLuma / ringLuma,
      rim: { edgePixels: edgeCount, interiorPixels: interiorCount, edgeLuma: edgeSum / Math.max(1, edgeCount), interiorLuma: interiorSum / Math.max(1, interiorCount), ratio: (edgeSum / Math.max(1, edgeCount)) / (interiorSum / Math.max(1, interiorCount)), lightDir },
      breathing,
    };
  }, { frames, info, lightDir });
}

async function shoot(browser, shot) {
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1, reducedMotion: "no-preference" });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await page.addInitScript((tierId) => {
    localStorage.setItem("sotgg.settings.v1", JSON.stringify({ graphicsPreset: tierId, preferredNavMode: "free", reduceMotion: false, subtitles: false, busMuted: { voice: true, ambient3d: true, sfx: true, music: true } }));
  }, tier);
  await page.goto(baseUrl);
  await page.getByRole("button", { name: /Load Case File/ }).waitFor({ timeout: 60000 });
  const staged = await stage(page, shot);
  if (staged !== "ok") throw new Error(`${shot.id}: ${staged}`);
  // Canvas only: hide the HUD, markers and overlays.
  await page.addStyleTag({ content: "body * { visibility: hidden !important; } canvas { visibility: visible !important; }" });
  let info = null;
  for (let i = 0; i < 120; i++) {
    info = await figureInfo(page, shot);
    if (info?.loaded) break;
    await delay(500);
  }
  if (!info?.loaded) throw new Error(`${shot.id}: figure never appeared (${JSON.stringify(info)})`);
  // Put the Free-Roam body at the shot's feet, looking at the figure's chest (level space).
  const { yaw, pitch } = aim(shot);
  const placed = await page.evaluate(({ shot, yaw, pitch }) => {
    const controller = window.__sotgg.runtime.controller;
    const result = controller.restore({ zoneId: controller.zoneId, mode: "free", pan: { yaw: 0, pitch: 0 }, quarterTurns: 0, feet: shot.feet, yaw, pitch });
    return result.ok ? controller.snapshot() : result;
  }, { shot, yaw, pitch });
  if (!placed?.feet) throw new Error(`${shot.id}: could not place the camera (${JSON.stringify(placed)})`);
  await delay(6000); // level chunks, look blend and shaders settle
  info = await figureInfo(page, shot);
  const canvas = page.locator("canvas").first();
  const shownBuf = await canvas.screenshot({ type: "png" });
  await writeFile(`${out}/${shot.id}-${label}.png`, shownBuf);
  await setFigureVisible(page, shot, false);
  await delay(400);
  const hiddenBuf = await canvas.screenshot({ type: "png" });
  await setFigureVisible(page, shot, true);
  await delay(400);
  const frames = { shown: shownBuf.toString("base64"), hidden: hiddenBuf.toString("base64") };
  if (info.breathing && info.breathing.amount > 0) {
    // First frame at a breathing peak (|sin| > 0.97), the second 2.1 s (half a period) later.
    for (let i = 0; i < 200; i++) {
      const b = (await figureInfo(page, shot)).breathing;
      const s = Math.sin((2 * Math.PI * b.time) / b.period + b.phase);
      if (Math.abs(s) > 0.97) break;
      await delay(30);
    }
    frames.peakA = (await canvas.screenshot({ type: "png" })).toString("base64");
    await delay(2100);
    frames.peakB = (await canvas.screenshot({ type: "png" })).toString("base64");
  }
  const lightDir = info.keyDir2D && Math.hypot(...info.keyDir2D) > 1e-3 ? info.keyDir2D : (shot.lightDir ?? [0, 1]);
  const metrics = await analyse(page, frames, info, lightDir);
  await context.close();
  return { info, metrics, errors: errors.filter((e) => !e.includes("404")) };
}

async function sheet(browser) {
  const page = await browser.newPage({ viewport: { width: 400, height: 300 } });
  const results = JSON.parse(await readFile(`${out}/results.json`, "utf8"));
  const tiles = [];
  for (const shot of SHOTS) {
    for (const which of ["before", "after"]) {
      const path = `${out}/${shot.id}-${which}.png`;
      const entry = results[which]?.[shot.id];
      if (!existsSync(path) || !entry) continue;
      tiles.push({ shot: shot.id, which, b64: (await readFile(path)).toString("base64"), rect: entry.info.ring, ratio: entry.metrics.lumaRatio });
    }
  }
  const jpeg = await page.evaluate(async (tiles) => {
    const cell = { w: 560, h: 420 };
    const shots = [...new Set(tiles.map((t) => t.shot))];
    const canvas = new OffscreenCanvas(cell.w * 2, cell.h * shots.length);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#111"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (const tile of tiles) {
      const image = new Image(); image.src = `data:image/png;base64,${tile.b64}`; await image.decode();
      // Crop round the figure's ring at the cell's aspect ratio.
      const r = tile.rect;
      const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
      let w = Math.max(r.x1 - r.x0, (r.y1 - r.y0) * cell.w / cell.h) * 1.05;
      w = Math.min(w, image.width, image.height * cell.w / cell.h);
      const h = w * cell.h / cell.w;
      const sx = Math.min(Math.max(0, cx - w / 2), image.width - w), sy = Math.min(Math.max(0, cy - h / 2), image.height - h);
      const col = tile.which === "before" ? 0 : 1, row = shots.indexOf(tile.shot);
      ctx.drawImage(image, sx, sy, w, h, col * cell.w, row * cell.h, cell.w, cell.h);
      ctx.fillStyle = "rgba(0,0,0,.6)"; ctx.fillRect(col * cell.w, row * cell.h, cell.w, 22);
      ctx.fillStyle = "#fff"; ctx.font = "14px sans-serif";
      ctx.fillText(`${tile.shot} ${tile.which}  luma ratio ${tile.ratio.toFixed(2)}`, col * cell.w + 8, row * cell.h + 16);
    }
    const blob = await canvas.convertToBlob({ type: "image/jpeg", quality: 0.85 });
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let binary = ""; for (const b of bytes) binary += String.fromCharCode(b);
    return btoa(binary);
  }, tiles);
  await writeFile(`${out}/sheet-before-after.jpg`, Buffer.from(jpeg, "base64"));
  await page.close();
}

await mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  if (!flag("sheet")) {
    const results = await readFile(`${out}/results.json`, "utf8").then(JSON.parse).catch(() => ({}));
    results[label] ??= {};
    for (const shot of SHOTS) {
      if (only && !shot.id.includes(only)) continue;
      const result = await shoot(browser, shot);
      const m = result.metrics;
      const c5 = m.lumaRatio >= 0.75 && m.lumaRatio <= 1.25;
      const rim = m.rim.ratio >= 1.1;
      const breath = m.breathing ? m.breathing.chest.meanAbsLevels > 0.5 && m.breathing.feet.meanAbsLevels < 0.25 && m.breathing.feet.meanAbsLevels < m.breathing.chest.meanAbsLevels / 5 : null;
      results[label][shot.id] = { title: shot.title, tier, ...result, checks: { C5: c5, C6rim: rim, C6breathing: breath } };
      console.log(`${shot.id} ${label}: luma figure ${m.figureLuma.toFixed(3)} ring ${m.ringLuma.toFixed(3)} ratio ${m.lumaRatio.toFixed(2)} (C5 ${c5 ? "pass" : "FAIL"}); rim ${m.rim.ratio.toFixed(2)} (${rim ? "pass" : "FAIL"}); breathing ${m.breathing ? `chest ${m.breathing.chest.meanAbsLevels.toFixed(2)} feet ${m.breathing.feet.meanAbsLevels.toFixed(2)} (${breath ? "pass" : "FAIL"})` : "n/a"}; errors ${result.errors.length}`);
      await writeFile(`${out}/results.json`, JSON.stringify(results, null, 2) + "\n");
    }
  }
  if (existsSync(`${out}/results.json`)) await sheet(browser);
} finally {
  await browser.close();
}
