/**
 * Turns overflow-before.json and overflow-after.json into README.md tables.
 *   node docs/qa/phase5-panel-fit/tables.mjs
 *
 * Laptop sizes (1280x720, 1440x900): a puzzle "scrolls" when the stage overflows by more than 1 px
 * in either direction. Phone (390x844): vertical scrolling of the stage is allowed, so a puzzle
 * "fails" on a horizontal overflow, a control under 44 px, or a header or footer out of view.
 */
import { readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const read = async (name) => JSON.parse(await readFile(resolve(here, name), "utf8"));
const before = await read("overflow-before.json");
const after = await read("overflow-after.json");
let master = null;
try { master = await read("overflow-master.json"); } catch { /* optional */ }

const phone = (r) => r.h > 1 || r.docH > 1 || r.nSmall > 0 || !r.headerVisible || !r.footerVisible;
const laptop = (r) => r.v > 1 || r.h > 1 || r.panelV > 1 || r.panelH > 1;
const failing = (size, r) => (size === "390x844" ? phone(r) : laptop(r));
const cell = (size, r) => {
  if (!r || r.error) return "error";
  if (size === "390x844") {
    const bits = [];
    if (r.h > 1 || r.docH > 1) bits.push(`h+${Math.max(r.h, r.docH)}`);
    if (r.nSmall) bits.push(`${r.nSmall} small`);
    if (!r.headerVisible || !r.footerVisible) bits.push("chrome hidden");
    return (bits.join(", ") || "fits width") + (r.v > 1 ? ` (v+${r.v} scrolls)` : "");
  }
  return r.v > 1 || r.h > 1 ? `v+${Math.max(0, r.v)} h+${Math.max(0, r.h)}` : "fits";
};

const sizes = ["1280x720", "1440x900", "390x844"];
const out = [];
out.push("# Phase 5 panel fit: overflow before and after", "");
out.push("Measured with `capture.mjs` (Playwright, each puzzle opened in its real frame, amateur case).");
out.push("Laptop sizes: a puzzle counts when the stage scrolls in either direction by more than 1 px.");
out.push("Phone: vertical scrolling of the stage is allowed; a puzzle counts for horizontal overflow, a control under 44 px, or a header/footer out of view.", "");
out.push("| Size | Before | After |", "| --- | --- | --- |");
for (const size of sizes) {
  const b = before[size].filter((r) => failing(size, r)).length;
  const a = after[size].filter((r) => failing(size, r)).length;
  out.push(`| ${size} | ${b} of ${before[size].length} | ${a} of ${after[size].length} |`);
}
out.push("");
if (master) {
  const m = master["1280x720"] ?? [];
  out.push(`Master case at 1280x720 (different copy and instruments): ${m.filter((r) => failing("1280x720", r)).length} of ${m.length} scroll.`, "");
}
out.push("## Per puzzle", "");
out.push("| Puzzle | 1280x720 before | 1280x720 after | 1440x900 before | 1440x900 after | 390x844 before | 390x844 after |", "| --- | --- | --- | --- | --- | --- | --- |");
const ids = before["1280x720"].map((r) => r.puzzleId);
for (const id of ids) {
  const row = [id.replace(/^puzzle_/, "")];
  for (const size of sizes) {
    row.push(cell(size, before[size].find((r) => r.puzzleId === id)));
    row.push(cell(size, after[size].find((r) => r.puzzleId === id)));
  }
  out.push(`| ${row.join(" | ")} |`);
}
out.push("");
out.push("## Text size (laptop)", "");
const art = after["1280x720"].reduce((n, r) => n + (r.nArt ?? 0), 0);
const tiny = after["1280x720"].reduce((n, r) => n + r.nTiny, 0);
out.push(`Text under 14 px outside the diorama boards: ${tiny} elements at 1280x720 after. Engraved labels inside the electrical and city boards (\`.tk-board\`) scale with the board width and stay as drawn: ${art} such elements at 1280x720.`, "");
await writeFile(resolve(here, "README.md"), `${out.join("\n")}\n`);
console.log(out.slice(0, 12).join("\n"));
