// Summarize measured regressions from the latest replay. Run the corresponding
// browser scripts first. Exit 1 signals a reproduced defect, 2 incomplete data.
import { readFile } from "node:fs/promises";
const root = new URL("../docs/qa/anticheese/", import.meta.url);
async function load(name, count) {
  const data = JSON.parse(await readFile(new URL(name + ".json", root), "utf8"));
  if (count && (data.length !== count || data.some(row => row.error))) throw Error(name + " is incomplete");
  return data;
}
try {
  const [campaign, world, mechanisms, sluice, layout, inventory] = await Promise.all([
    load("campaign-puzzles", 6), load("world", 8), load("mechanisms"), load("sluice", 2),
    load("baseline-layout", 96), load("inventory", 5),
  ]);
  if (mechanisms.network.length !== 24 || mechanisms.hazards.length !== 4 || mechanisms.touch.length !== 4) throw Error("mechanisms is incomplete");
  const tests = [
    ["AC-12", "held item loses eligibility", inventory.some(row => row.stillHeld && !row.eligibleAfter && row.stalledNotice)],
    ["AC-01", "transom arch unreachable by touch", campaign.some(row => row.n === 15 && row.canTap === false)],
    ["AC-02", "stale tab overwrites earned solve", campaign.some(row => row.savedBeforePeerExit && row.savedAfterPeerExit === false)],
    ["AC-03", "blind sweep earns optical solve", campaign.some(row => row.n === 11 && row.campaignAward && row.guesses <= 25)],
    ["AC-04", "failed tensioner can be left before Second Chance", mechanisms.hazards.some(row => row.action === "stepBack" && row.outcome.startsWith("Stepped"))],
    ["AC-05", "world safe omits its reference", world.some(row => row.n === 21 && row.view === "world" && (!row.watchLog || (row.mode === "amateur" && !row.conversionTable)))],
    ["AC-06", "explicit solution helper in delivered logic", mechanisms.network.some(row => row.explicitTestSolver || row.productionHelper)],
    ["AC-07", "fixed wheel sweep solves the sluice", sluice.some(row => row.credited)],
    ["AC-08", "same bracket routes sconces to opposite risers", ["amateur","master"].some(mode => {
      const readout = view => world.find(row => row.n === 1 && row.mode === mode && row.view === view)?.afterBracket;
      return ["A","B"].some(riser => readout("world")?.includes("Riser " + riser) && readout("panel")?.includes("Riser " + (riser === "A" ? "B" : "A")));
    })],
    ["AC-09", "held glass survives Reset", campaign.some(row => row.holdingAfterReset)],
    ["AC-10", "landscape opening lacks a fully visible control", layout.some(row => row.device === "landscape" && row.controls > 0 && row.visibleControls === 0)],
    ["AC-11", "fuse socket center misses touch", mechanisms.touch.some(row => row.n === 1 && row.variant === "baseline" && !row.tapped)],
  ];
  for (const [id, label, reproduced] of tests) console.log(id, reproduced ? "REPRODUCED" : "clear in recorded run", label);
  process.exitCode = tests.some(([, , reproduced]) => reproduced) ? 1 : 0;
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
