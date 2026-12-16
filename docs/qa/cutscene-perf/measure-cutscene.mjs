/**
 * Opening cutscene (C1) performance probe: the in-engine parlor shots against free-roam in the
 * same zone at the same tier.
 *
 *   npx vite --port 5302 --strictPort                                   # in another terminal
 *   node docs/qa/cutscene-perf/measure-cutscene.mjs --label before [--url http://localhost:5302]
 *        [--preset auto|mobile|laptop|ultra] [--walk] [--out docs/qa/cutscene-perf]
 *
 * A new case is started through the title screen (a real click, so audio unlocks), then the store
 * is stepped beat by beat to the "house-gate" panel, the shot before the cut into the engine (with
 * --natural the whole opening plays in real time instead, about two minutes). From there the
 * cutscene plays in real time to its end. --trace also writes a Chrome trace around the cut. Free-roam is then measured in the parlor for
 * the same length of time.
 *
 * Per segment (house-gate panel, each ENGINE shot, free-roam) it records:
 *  - requestAnimationFrame intervals (mean, p95, max, frames over 25 ms);
 *  - camera motion smoothness on the moving shots: per-frame camera speed, how many frames the
 *    camera stalls (speed under 25 % of the shot median) or jumps (over 2x), and any backwards step;
 *  - long tasks and long animation frames (with the script that owned them);
 *  - React commits per second (all roots, including the react-three-fiber one), and with --walk the
 *    components that rendered;
 *  - draw calls, triangles, shader programs and geometries per frame (renderer.info), and tier/DPR changes;
 *  - JS heap growth (allocation pressure) and a CPU profile summarised by self time.
 *
 * Headless GPU timing is not the owner's GPU, so read main-thread time, commits, allocation and
 * draw calls rather than absolute fps.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");

function option(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}
const flag = (name) => process.argv.includes(`--${name}`);
const baseUrl = option("url", "http://localhost:5302");
const label = option("label", "run");
const preset = option("preset", "laptop");
const out = resolve(option("out", "docs/qa/cutscene-perf"));
const walk = flag("walk");
const trace = flag("trace");
const natural = flag("natural");
const delay = (ms) => new Promise((done) => setTimeout(done, ms));

/* Runs in the page before any app script: frame clock, React commit hook, observers. */
function instrument({ preset, walk }) {
  localStorage.clear();
  localStorage.setItem("sotgg.settings.v1", JSON.stringify({ graphicsPreset: preset, preferredNavMode: "free", reduceMotion: false, subtitles: true,
    busVolumes: { master: 0.0001, voice: 0.0001, ambient3d: 0.0001, sfx: 0.0001, music: 0.0001 } }));
  const probe = (window.__probe = { frames: [], commits: [], rendered: {}, longTasks: [], loafs: [], tiers: [], recording: false, segment: "" });
  const names = (fiber) => {
    // React 19: PerformedWork = 1. Walk the committed tree and name every component that rendered.
    const stack = [fiber];
    while (stack.length) {
      const node = stack.pop();
      if (!node) continue;
      if ((node.flags & 1) && typeof node.type === "function") {
        const name = node.type.displayName || node.type.name || "anon";
        const key = `${probe.segment}|${name}`;
        probe.rendered[key] = (probe.rendered[key] || 0) + 1;
      }
      if (node.sibling) stack.push(node.sibling);
      if (node.child) stack.push(node.child);
    }
  };
  let rendererId = 0;
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    supportsFiber: true, renderers: new Map(), isDisabled: false,
    inject(renderer) { rendererId += 1; this.renderers.set(rendererId, renderer); return rendererId; },
    checkDCE() {}, onScheduleFiberRoot() {}, onCommitFiberUnmount() {}, onPostCommitFiberRoot() {}, setStrictMode() {},
    onCommitFiberRoot(id, root) {
      if (!probe.recording) return;
      probe.commits.push({ t: performance.now(), segment: probe.segment, renderer: id });
      if (walk) names(root.current);
    },
  };
  const tick = (now) => {
    if (probe.recording) {
      const handle = window.__sotgg;
      const cam = handle?.camera;
      const info = handle?.renderer?.info;
      const shot = document.querySelector("[data-shot-id]")?.getAttribute("data-shot-id") ?? "";
      probe.frames.push({
        t: now, segment: probe.segment, shot,
        x: cam?.position.x, y: cam?.position.y, z: cam?.position.z,
        calls: info?.render.calls, tris: info?.render.triangles, programs: info?.programs?.length, geometries: info?.memory.geometries, textures: info?.memory.textures,
        tier: document.querySelector("[data-graphics-tier]")?.getAttribute("data-graphics-tier"),
        w: handle?.renderer?.domElement.width,
        voice: window.__voiceStore?.getState().subtitle?.elapsedMs,
      });
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  try {
    new PerformanceObserver((list) => { if (probe.recording) for (const e of list.getEntries()) probe.longTasks.push({ t: e.startTime, d: e.duration, segment: probe.segment }); }).observe({ type: "longtask" });
  } catch { /* unsupported */ }
  try {
    new PerformanceObserver((list) => {
      if (!probe.recording) return;
      for (const e of list.getEntries()) probe.loafs.push({ t: e.startTime, d: e.duration, block: e.blockingDuration, segment: probe.segment,
        scripts: (e.scripts || []).map((s) => ({ d: s.duration, inv: s.invoker, src: (s.sourceURL || "").replace(/^.*\/src\//, "src/").replace(/\?.*$/, ""), fn: s.sourceFunctionName })) });
    }).observe({ type: "long-animation-frame" });
  } catch { /* unsupported */ }
}

const pct = (values, p) => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p))];
};
const round = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;

function summarise(probe, heap) {
  const segments = [...new Set(probe.frames.map((f) => f.segment))];
  const result = {};
  for (const segment of segments) {
    const frames = probe.frames.filter((f) => f.segment === segment);
    if (frames.length < 3) continue;
    const span = (frames.at(-1).t - frames[0].t) / 1000;
    const intervals = frames.slice(1).map((f, i) => f.t - frames[i].t);
    // Camera motion: speed per frame, stalls and jumps against the shot's median moving speed.
    const steps = frames.slice(1).map((f, i) => {
      const p = frames[i];
      const d = Math.hypot(f.x - p.x, f.y - p.y, f.z - p.z);
      return { v: d / Math.max(1e-3, (f.t - p.t) / 1000), d, dt: f.t - p.t, shot: f.shot === p.shot };
    }).filter((s) => s.shot);
    const moving = steps.filter((s) => s.v > 1e-4);
    const median = pct(moving.map((s) => s.v), 0.5);
    const commits = probe.commits.filter((c) => c.segment === segment);
    const longTasks = probe.longTasks.filter((l) => l.segment === segment);
    const loafs = probe.loafs.filter((l) => l.segment === segment);
    const heapSeg = heap.filter((h) => h.segment === segment);
    let grown = 0;
    for (let i = 1; i < heapSeg.length; i++) grown += Math.max(0, heapSeg[i].used - heapSeg[i - 1].used);
    const loafScripts = {};
    for (const l of loafs) for (const s of l.scripts) {
      const key = `${s.inv} ${s.src}`.slice(0, 140);
      loafScripts[key] = round((loafScripts[key] || 0) + s.d, 1);
    }
    result[segment] = {
      seconds: round(span),
      frames: frames.length,
      fps: round(frames.length / span, 1),
      frameMs: { mean: round(intervals.reduce((a, b) => a + b, 0) / intervals.length), p95: round(pct(intervals, 0.95)), max: round(Math.max(...intervals)), over25: intervals.filter((i) => i > 25).length },
      camera: median > 0 ? {
        medianSpeed: round(median, 4),
        stallFrames: steps.filter((s) => s.v < median * 0.25).length,
        jumpFrames: steps.filter((s) => s.v > median * 2).length,
        speedCv: round(Math.sqrt(moving.reduce((a, s) => a + (s.v - median) ** 2, 0) / moving.length) / median, 3),
        movingFrames: moving.length,
      } : "static",
      reactCommitsPerSec: round(commits.length / span, 1),
      commitsByRenderer: Object.fromEntries([...new Set(commits.map((c) => c.renderer))].map((r) => [r, round(commits.filter((c) => c.renderer === r).length / span, 1)])),
      longTasks: { count: longTasks.length, totalMs: round(longTasks.reduce((a, l) => a + l.d, 0), 0), max: round(Math.max(0, ...longTasks.map((l) => l.d)), 0) },
      longAnimationFrames: { count: loafs.length, totalBlockingMs: round(loafs.reduce((a, l) => a + l.block, 0), 0), topScripts: Object.entries(loafScripts).sort((a, b) => b[1] - a[1]).slice(0, 6) },
      drawCalls: { median: pct(frames.map((f) => f.calls ?? 0), 0.5), max: Math.max(...frames.map((f) => f.calls ?? 0)) },
      triangles: pct(frames.map((f) => f.tris ?? 0), 0.5),
      programs: { first: frames[0].programs, last: frames.at(-1).programs },
      geometries: { first: frames[0].geometries, last: frames.at(-1).geometries },
      textures: { first: frames[0].textures, last: frames.at(-1).textures },
      tierChanges: frames.slice(1).filter((f, i) => f.tier !== frames[i].tier || f.w !== frames[i].w).map((f) => `${round(f.t - frames[0].t, 0)}ms ${f.tier} ${f.w}px`),
      heapGrowthMBPerSec: round(grown / 1048576 / span, 2),
    };
  }
  return result;
}

function summariseProfile(profile, startPerf, window) {
  // Self time per function, inside `window` ([start, end] in page performance.now() ms). Sample
  // times are mapped with the page clock read right after Profiler.start (a few ms of slack).
  const nodes = new Map(profile.nodes.map((n) => [n.id, n]));
  const totals = {};
  const buckets = {};
  let t = profile.startTime;
  const samples = profile.samples;
  const deltas = profile.timeDeltas;
  let total = 0;
  for (let i = 0; i < samples.length; i++) {
    t += deltas[i];
    const at = startPerf + (t - profile.startTime) / 1000;
    if (window && (at < window[0] || at > window[1])) continue;
    total += deltas[i + 1] ?? deltas[i];
    const node = nodes.get(samples[i]);
    const cf = node.callFrame;
    const url = cf.url.replace(/^.*?\/(src|node_modules\/\.vite\/deps)\//, "$1/").replace(/\?.*$/, "");
    const key = `${cf.functionName || "(anon)"} ${url}:${cf.lineNumber + 1}`;
    const ms = (deltas[i + 1] ?? deltas[i]) / 1000;
    totals[key] = (totals[key] || 0) + ms;
    const bucket = cf.functionName === "(idle)" ? "idle" : cf.functionName === "(garbage collector)" ? "gc" : cf.functionName === "(program)" ? "program"
      : url.includes("three") ? "three" : url.includes("react-dom") || url.includes("react-reconciler") || url.includes("chunk-") ? "react/deps"
        : url.startsWith("src/") ? "app" : "other";
    buckets[bucket] = (buckets[bucket] || 0) + ms;
  }
  const seconds = total / 1e6;
  return {
    seconds: round(seconds),
    msPerSecond: Object.fromEntries(Object.entries(buckets).map(([k, v]) => [k, round(v / seconds, 1)])),
    topSelf: Object.entries(totals).filter(([k]) => !k.startsWith("(idle)")).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => [k, round(v / seconds, 2)]),
  };
}

const browser = await chromium.launch({ headless: true, args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.addInitScript(instrument, { preset, walk });
const cdp = await context.newCDPSession(page);
await page.goto(baseUrl);
await page.getByRole("button", { name: /New Case/ }).click();
await page.locator(".nd-mode-pick button").first().click();
await page.waitForSelector("[data-shot-id]");

// Step the store to the panel before the cut; from there everything plays in real time.
const jumped = await page.evaluate(async (natural) => {
  const moduleURL = (path) => performance.getEntriesByType("resource").map((e) => e.name).filter((url) => new URL(url).pathname === path).at(-1) || path;
  const { gameStore } = await import(moduleURL("/src/state/game-store.ts"));
  window.__gameStore = gameStore;
  window.__voiceStore = (await import(moduleURL("/src/ui/audio.ts"))).voiceStore;
  // Let the opening zone finish building (procedural textures, shaders) as it would during the
  // two minutes of panels before the cut, so the jump does not leave that work for house-gate.
  let stable = 0, last = -1;
  for (let i = 0; i < 300 && stable < 20; i++) {
    await new Promise((done) => setTimeout(done, 100));
    const info = window.__sotgg?.renderer?.info;
    const now = info ? info.programs.length * 1000 + info.memory.geometries : -1;
    stable = now > 0 && now === last ? stable + 1 : 0;
    last = now;
  }
  for (let guard = 0; guard < 40 || natural; guard++) {
    const c = gameStore.getState().cinematic;
    if (!c) return "cinematic ended";
    if (c.definition.shots[c.shotIndex].id === "house-gate") return "ok";
    if (natural) await new Promise((done) => setTimeout(done, 16));
    else gameStore.getState().advanceCinematicBeat(c.token, c.beatIndex);
  }
  return "house-gate not reached";
}, natural);
if (jumped !== "ok") throw new Error(jumped);

const heap = [];
let segment = "";
const setSegment = async (name) => { segment = name; await page.evaluate((n) => { window.__probe.segment = n; window.__probe.recording = !!n; }, name); };
const heapTimer = setInterval(async () => {
  if (!segment) return;
  try { const h = await cdp.send("Runtime.getHeapUsage"); heap.push({ segment, used: h.usedSize }); } catch { /* closing */ }
}, 100);

await cdp.send("Profiler.enable");
await cdp.send("Profiler.setSamplingInterval", { interval: 200 });
// Starting the profiler stalls the page for 100 to 200 ms, so it starts before anything is recorded.
await cdp.send("Profiler.start");
const cutsceneStartPerf = await page.evaluate(() => performance.now());
await setSegment("cutscene");
// --trace: a Chrome trace from the house-gate panel to two seconds after the cut, for the hitch.
const traceEvents = [];
if (trace) {
  cdp.on("Tracing.dataCollected", (e) => traceEvents.push(...e.value));
  await cdp.send("Tracing.start", { categories: "devtools.timeline,disabled-by-default-devtools.timeline,disabled-by-default-devtools.timeline.frame,gpu,viz,cc,blink,v8.execute,toplevel", transferMode: "ReportEvents" });
}
let traceStopAt = Infinity, traced = false;
// Follow the shots; the segment name tracks the shot id so each shot is summarised on its own.
let lastShot = "";
const started = Date.now();
while (Date.now() - started < 60000) {
  const shot = await page.evaluate(() => document.querySelector("[data-shot-id]")?.getAttribute("data-shot-id") ?? "");
  if (!shot) break;
  if (shot !== lastShot) {
    lastShot = shot; await setSegment(`shot:${shot}`);
    if (shot !== "house-gate" && traceStopAt === Infinity && !traced) { traced = true; traceStopAt = Date.now() + 2000; }
  }
  if (trace && Date.now() > traceStopAt) {
    traceStopAt = Infinity;
    const done = new Promise((r) => cdp.once("Tracing.tracingComplete", r));
    await cdp.send("Tracing.end");
    await done;
  }
  await delay(16);
}
const cutsceneProfile = (await cdp.send("Profiler.stop")).profile;
const cutsceneEnd = Date.now();

// Free-roam baseline: close the hand-off conversation, then idle and turn slowly for the same time.
await page.evaluate(() => window.__gameStore.setState({ dialogue: null }));
await cdp.send("Profiler.start");
const freeroamStartPerf = await page.evaluate(() => performance.now());
await delay(1500);
await setSegment("freeroam");
const freeroamMs = Math.min(15000, Math.max(8000, cutsceneEnd - started));
await page.mouse.move(720, 450);
await page.keyboard.down("ArrowLeft");
await delay(freeroamMs / 2);
await page.keyboard.up("ArrowLeft");
await delay(freeroamMs / 2);
const freeroamProfile = (await cdp.send("Profiler.stop")).profile;
await setSegment("");
clearInterval(heapTimer);

const probe = await page.evaluate(() => window.__probe);
const report = {
  label, preset, walk, date: new Date().toISOString(), userAgent: await page.evaluate(() => navigator.userAgent),
  gpu: await page.evaluate(() => { const gl = document.createElement("canvas").getContext("webgl2"); const ext = gl?.getExtension("WEBGL_debug_renderer_info"); return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "unknown"; }),
  segments: summarise(probe, heap),
  cpu: Object.fromEntries([...new Set(probe.frames.map((f) => f.segment))].filter((name) => name !== "cutscene").map((name) => {
    const frames = probe.frames.filter((f) => f.segment === name);
    const window = [frames[0].t, frames.at(-1).t];
    return [name, name === "freeroam" ? summariseProfile(freeroamProfile, freeroamStartPerf, window) : summariseProfile(cutsceneProfile, cutsceneStartPerf, window)];
  })),
  rendered: walk ? Object.entries(probe.rendered).sort((a, b) => b[1] - a[1]).slice(0, 60) : undefined,
  errors: errors.slice(0, 10),
};
await mkdir(out, { recursive: true });
const file = `${out}/results-${label}${walk ? "-walk" : ""}.json`;
await writeFile(file, JSON.stringify(report, null, 2));
if (trace) {
  await writeFile(`${out}/trace-${label}.json`, JSON.stringify({ traceEvents }));
  const threads = Object.fromEntries(traceEvents.filter((e) => e.name === "thread_name").map((e) => [`${e.pid}:${e.tid}`, e.args.name]));
  const long = traceEvents.filter((e) => e.ph === "X" && e.dur > 30000).map((e) => `${threads[`${e.pid}:${e.tid}`] ?? e.tid} ${e.name} ${(e.dur / 1000).toFixed(1)}ms @${(e.ts / 1000).toFixed(0)}`);
  console.log("trace events over 30 ms:\n" + [...new Set(long)].slice(0, 60).join("\n"));
}
// Per-frame trace of the moving shots, for plotting camera travel against the voice clock.
await writeFile(`${out}/frames-${label}.json`, JSON.stringify(probe.frames.filter((f) => /parlor-threshold|smashed-case/.test(f.segment))
  .map((f) => ({ t: round(f.t, 1), shot: f.shot, z: f.z, x: f.x, voice: f.voice }))));
console.log(JSON.stringify(report.segments, null, 1));
console.log(JSON.stringify(report.cpu, null, 1));
if (walk) console.log(JSON.stringify(report.rendered, null, 1));
console.log(`wrote ${file}`);
await browser.close();
