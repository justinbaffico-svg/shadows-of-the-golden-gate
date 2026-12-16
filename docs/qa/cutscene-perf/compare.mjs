/**
 * One line per segment for each results file written by measure-cutscene.mjs.
 *   node docs/qa/cutscene-perf/compare.mjs [before after ...] [--dir docs/qa/cutscene-perf]
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const args = process.argv.slice(2);
const dirIndex = args.indexOf("--dir");
const dir = resolve(dirIndex >= 0 ? args.splice(dirIndex, 2)[1] : "docs/qa/cutscene-perf");
const labels = args.length ? args : ["before", "after"];

for (const label of labels) {
  const report = JSON.parse(readFileSync(`${dir}/results-${label}.json`, "utf8"));
  console.log(`== ${label} (${report.preset}) ${report.errors.length ? report.errors.join("; ") : ""}`);
  for (const [name, s] of Object.entries(report.segments)) {
    if (name === "cutscene") continue;
    const cpu = report.cpu[name]?.msPerSecond ?? {};
    const busy = Object.entries(cpu).filter(([bucket]) => bucket !== "idle").reduce((sum, [, ms]) => sum + ms, 0);
    const camera = typeof s.camera === "object"
      ? `camera stalls ${s.camera.stallFrames}/${s.camera.movingFrames + s.camera.stallFrames} jumps ${s.camera.jumpFrames} speed cv ${s.camera.speedCv}`
      : "camera static";
    console.log([
      name.padEnd(36),
      `fps ${s.fps} max ${s.frameMs.max}ms`,
      camera,
      `commits ${s.reactCommitsPerSec}/s`,
      `long tasks ${s.longTasks.count} (${s.longTasks.totalMs} ms)`,
      `draw calls ${s.drawCalls.median}`,
      `heap +${s.heapGrowthMBPerSec} MB/s`,
      `main thread ${busy.toFixed(1)} ms/s (react ${cpu["react/deps"] ?? 0}, app ${cpu.app ?? 0}, three ${cpu.three ?? 0}, other ${cpu.other ?? 0})`,
    ].join(" | "));
  }
}
