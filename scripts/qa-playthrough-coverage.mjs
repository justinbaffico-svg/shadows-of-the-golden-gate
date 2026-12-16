/** Regenerate coverage from browser journals. Requires the Vite server on port 5191. */
import { chromium } from "playwright";
import { readFile, readdir, writeFile } from "node:fs/promises";

const dir = "docs/qa/playthrough";
const args = process.argv.slice(2);
const names = args.length ? args : (await readdir(dir)).filter(file => file.endsWith(".json")).map(file => file.slice(0, -5));
const journals = await Promise.all(names.map(async name =>
  JSON.parse(await readFile(dir + "/" + name + ".json", "utf8"))));
const browser = await chromium.launch();
let catalog;
try {
  const page = await browser.newPage();
  await page.goto("http://localhost:5191/");
  catalog = await page.evaluate(async progressByRun => {
    const { ZONE_SCENES } = await import("/src/scenes/index.ts");
    const { CINEMATICS } = await import("/src/data/cinematics/index.ts");
    const { PUZZLE_IDS } = await import("/src/contracts/puzzles.ts");
    const { ITEM_IDS } = await import("/src/contracts/items.ts");
    const { IN_WORLD_DOCUMENTS, ALL_DIALOGUE_TREES } = await import("/src/data/scripts/index.ts");
    const { isDocumentUnlocked } = await import("/src/state/catalog.ts");
    const zones = Object.entries(ZONE_SCENES).map(([id, scene]) => ({ id, hotspots: scene.hotspots }));
    return {
      zones,
      cutscenes: CINEMATICS.map(c => ({ id: c.id, shots: c.shots.map(shot => shot.id) })),
      puzzles: PUZZLE_IDS,
      items: ITEM_IDS,
      documents: IN_WORLD_DOCUMENTS.map(doc => ({
        id: doc.docId,
        available: Object.entries(progressByRun).filter(([, progress]) => progress &&
          isDocumentUnlocked(progress, doc)).map(([run]) => run),
      })),
      dialogues: ALL_DIALOGUE_TREES.map(t => t.treeId),
    };
  }, Object.fromEntries(journals.map((journal, i) =>
    [names[i], journal.end?.progress ?? journal.finishedSave ?? null])));
} finally {
  await browser.close();
}

const groups = ["classic", "free", "mobile", "mobile-puzzles"].map(run => journals.filter(j => j.run === run));
const table = (title, rows, format) => [
  "## " + title, "",
  "| Entry | Classic | Free Roam | Mobile case | Mobile puzzle lab |",
  "|---|---|---|---|---|",
  ...rows.map(row => "| " + format(row) + " |"),
  "",
];
const code = id => String.fromCharCode(96) + id + String.fromCharCode(96);
const link = event => "[yes" + (event.tile ? ", tile " + event.tile : "") + "](" + event.file + ")";
const backLink = event => "[back" + (event.tile ? ", tile " + event.tile : "") + "](" + event.file + ")";
const finalProgress = run => run.end?.progress ?? run.finishedSave;
const eventIn = (run, kind, test) => run.events.find(e => e.kind === kind && test(e.id));
const events = (runs, kind, test) => runs.map(run => eventIn(run, kind, test)).filter(Boolean);
const marks = (kind, id, partial = false) => groups.map((runs, i) => {
  const event = events(runs, kind, candidate => partial ? candidate.startsWith(id) : candidate === id)[0];
  return event ? link(event) : i === 3 ? "no, outside lab scope" : "no, beyond verified interactions";
}).join(" | ");
const zoneVisited = (runs, zone) => events(runs, "zone", id => id === zone).length > 0;
const clicked = (actions, hotspot) => actions.some(s => s.hotspot === hotspot.hotspotId &&
  (s.targeted || s.action === "walk through" && s.afterZone === hotspot.target.targetZoneId));
const text = [
  "# Playthrough coverage", "",
  "Build under test a39d3d1. Browser actions started normal cases at the title. The driver read the live case and camera for targeting. The mobile puzzle lab used its own temporary case.", "",
  "A yes links to a still, names a numbered tile on a contact sheet, or marks a click in a journal. A zone visit records the location reported by the game in play. A cinematic can show the same space before the player enters it. The household bedroom is recorded separately from the camera issue on arrival.",
  "",
  "Captions were checked by comparing active voice line IDs with the dialogue or cinematic line ID. The journals distinguish recorded voice from subtitle fallback where a voice start was observed. Frame timing flags a sequence of at least five animation frames over 50 ms. Subjective audio mix, controller feel and physical phone behavior were outside these browser measurements.",
  "",
  ...groups.slice(0, 2).map((runs, i) => {
    const credit = events(runs, "credits", () => true)[0];
    const title = i === 0 ? "Amateur Classic" : "Master Free Roam";
    const counts = [
      catalog.zones.filter(z => zoneVisited(runs, z.id)).length + "/" + catalog.zones.length + " zones entered",
      catalog.puzzles.filter(p => events(runs, "puzzle", id => id === p).length).length + "/" + catalog.puzzles.length + " puzzle panels opened",
    ];
    const hotspots = catalog.zones.flatMap(z => z.hotspots);
    const actions = runs.flatMap(r => r.steps);
    counts.push(hotspots.filter(h => clicked(actions, h)).length + "/" + hotspots.length + " hotspot clicks confirmed");
    const result = credit ? " reached the [end credits](" + credit.file + ")" : " credits remain unreached";
    return "- " + title + result + ". " + counts.join(", ") + ".";
  }), "",
  "The Classic route skipped the Counterscarp Gallery after reading the blueprint granted its ring, and skipped the Sub-Plinth Chamber after the plinth dialogue advanced the theft. The findings table records both sequences. The hotspot table lists targets confirmed during these routes and identifies the remaining interactions.", "",
  ...names.map((name, i) => {
    const j = journals[i];
    const end = j.end?.progress ?? j.finishedSave;
    const result = eventIn(j, "credits", () => true) ?
      "Reached credits" + (j.failure ? " and returned to the title, where an older recorder failed to read the unmounted viewport" : "") :
      j.failure ? "Stopped at " + j.failure.replace(/\.$/, "") :
      j.steps.some(s => s.action === "Mobile Act I spot-check complete") ? "Completed the Act I spot-check" :
      j.run === "mobile-puzzles" ? "Opened three puzzle panels" : "Recorded an opening or reproduction";
    const tally = end ? " Last case zone " + code(end.zoneId) + ". " + end.completedNodeIds.length +
      "/61 story beats, " + end.solvedPuzzleIds.length + "/24 puzzles." : "";
    return "- [" + name + " journal](" + name + ".json). " + result + "." + tally;
  }),
  "",
  "## Recorded checks", "",
  "Manual Slot 1 saves were made through the menu. The journals record pre-reload and post-load zone, inventory, clues, flags, story beats, solved puzzle IDs, difficulty and navigation mode. The F-key checks used Chromium full screen. Each journal's diagnostics preserve warnings and media request outcomes, including aborted requests during dialogue advance.",
  "",
  ...groups.slice(0, 3).map((runs, i) => {
    const actions = runs.flatMap(run => run.steps);
    const saves = actions.filter(a => a.action === "save round trip");
    const matchingSaves = saves.filter(a => JSON.stringify(a.before) === JSON.stringify(a.after)).length;
    const fullscreen = actions.filter(a => a.action === "fullscreen F toggle");
    return "- " + ["Amateur Classic", "Master Free Roam", "Mobile case"][i] + " matched " + matchingSaves + "/" +
      saves.length + " Slot 1 reloads." + (fullscreen.length ? " F entered and exited full screen in " +
        fullscreen.filter(a => a.entered && a.exited).length + "/" + fullscreen.length + " attempts." : "");
  }), "",
  "| Run | Stills | Voice starts with expected ID | ID mismatches | Subtitle fallback starts | Slow-frame events | Missing image elements | Request failures |",
  "|---|---:|---:|---:|---:|---:|---:|---:|",
  ...journals.map((j, i) => [
    names[i], j.events.length, j.voice.filter(v => v.expected).length,
    j.voice.filter(v => v.expected && v.expected !== v.actual).length,
    j.voice.filter(v => v.mode === "subtitles").length,
    j.events.filter(e => e.slow?.length).length,
    j.events.flatMap(e => e.missingImages).length,
    j.diagnostics.filter(d => d.kind === "http" || d.kind === "requestfailed").length,
  ].join(" | ")).map(row => "| " + row + " |"),
  "",
  ...table("Zones", catalog.zones, z => code(z.id) + " | " + marks("zone", z.id)),
  ...table("Cutscenes", catalog.cutscenes, c => {
    const status = groups.map((runs, i) => {
      const visited = runs.flatMap(r => r.events).filter(e => e.kind === "cutscene" &&
        (e.id.startsWith(c.id + "-") || e.id.startsWith(c.id + "_")) && !e.id.includes("replay-before-skip"));
      const count = c.shots.filter(shot => visited.some(e => e.id.endsWith("-" + shot))).length;
      return count ? link(visited[0]) + ", " + count + "/" + c.shots.length + " shots" :
        i === 3 ? "no, outside lab scope" : "no, trigger unreached";
    });
    return code(c.id) + " | " + status.join(" | ");
  }),
  ...table("Puzzles", catalog.puzzles, p => {
    const status = groups.map((runs, i) => {
      const number = p.slice(7, 9);
      const event = events(runs, i === 3 ? "isolated-puzzle" : "puzzle", id => id === (i === 3 ? number : p))[0];
      const solved = i === 3 ? events(runs, "isolated-solved", id => id === number).length > 0 :
        runs.some(r => (r.end?.progress ?? r.finishedSave)?.solvedPuzzleIds.includes(p));
      return event ? link(event) + ", " + (solved ? "solved" : "open only") :
        i === 3 ? "no, outside sample" : solved ? "no, case marked solved without a recorded open" : "no, puzzle unreached";
    });
    return code(p) + " | " + status.join(" | ");
  }),
  "## Hotspots", "",
  "A yes requires matching click focus or a confirmed walk through the matching door. Scripted dialogue and clues awarded by another action do not count as hotspot clicks.", "",
  ...catalog.zones.flatMap(z => [
    "### " + z.id, "",
    "| Hotspot | Classic | Free Roam | Mobile case |",
    "|---|---|---|---|",
    ...z.hotspots.map(h => {
      const status = groups.slice(0, 3).map(runs => {
        const actions = runs.flatMap(r => r.steps).filter(s => s.hotspot === h.hotspotId);
        if (clicked(actions, h)) return "yes, journal";
        if (!zoneVisited(runs, z.id)) return "no, zone unreached";
        if (actions.some(s => s.geometry?.eligible === false)) return "no, gated or retired on attempt";
        if (actions.some(s => s.action === "hotspot unreachable by driver")) return "no, no selectable path found";
        if (actions.length) return "no, click unconfirmed";
        if (h.condition?.requiredFlags?.includes("solved_puzzle_13_assay_triad_vault")) return "no, epilogue unreached";
        const p = runs.map(finalProgress).reduce((best, next) => (next?.completedNodeIds.length ?? 0) >
          (best?.completedNodeIds.length ?? 0) ? next : best, null);
        if (p && h.condition?.requiredFlags?.some(flag => !p.flags.includes(flag))) return "no, required story flags unreached";
        if (p && h.condition?.requiredItems?.some(item => !p.acquiredItemIds.includes(item))) return "no, required item unreached";
        if (p && h.condition?.requiredClues?.some(clue => !p.clues.includes(clue))) return "no, required clue unreached";
        const target = h.target.kind.replaceAll("_", " ");
        return "no, " + target + " omitted from the playthrough route";
      });
      return "| " + code(h.hotspotId) + " | " + status.join(" | ") + " |";
    }), "",
  ]),
  ...table("Dialogue trees", catalog.dialogues, id => code(id) + " | " + marks("dialogue", id + "-", true)),
  ...table("Examine items", catalog.items, id => {
    const faces = groups.map((runs, i) => {
      const front = events(runs, "item", value => value === id + "-front")[0];
      const back = events(runs, "item", value => value === id + "-back")[0];
      return front ? link(front) + " front" + (back ? ", " + backLink(back) : ", back unverified") :
        i === 3 ? "no, outside lab scope" :
        runs.some(r => (r.end?.progress ?? r.finishedSave)?.acquiredItemIds.includes(id)) ?
          "no, acquired but Examine unverified" : "no, item unreached";
    });
    return code(id) + " | " + faces.join(" | ");
  }),
  ...table("Examine documents", catalog.documents, d => {
    const mark = groups.map((runs, i) => {
      const readDoc = runs.some(r => r.end?.progress.readDocumentIds.includes(d.id));
      const knownStill = events(runs, "document", id => id === d.id + "-front" ||
        d.id === "doc_2026_eleanor_flight_summons_letter" && id.endsWith("Summons Letter & Columbiad Sight Appraisal-front"))[0];
      const back = knownStill && events(runs, "document", id => id === knownStill.id.replace(/-front$/, "-back"))[0];
      return knownStill ? link(knownStill) + " front" + (back ? ", " + backLink(back) : ", back unverified") :
        readDoc ? "no, examined face unconfirmed" :
        i === 3 ? "no, outside lab scope" :
        runs.some(r => d.available.includes(names[journals.indexOf(r)])) ?
          "no, available but Examine unverified" : "no, document unreached";
    });
    return code(d.id) + " | " + mark.join(" | ");
  }),
  "",
].join("\n");
await writeFile(dir + "/coverage.md", text.trimEnd() + "\n");
console.log("Coverage written for " + catalog.zones.length + " zones, " + catalog.cutscenes.length +
  " cutscenes, " + catalog.puzzles.length + " puzzles and " + catalog.zones.flatMap(z => z.hotspots).length + " hotspots.");
