import { createRoot } from "react-dom/client";
import rawCharacters from "../../../../config/characters.json";
import { CharactersConfigSchema } from "../../../../src/contracts/characters.js";
import { SfTransitMapOverlay, type TransitMapReveal } from "../../../../src/art/index.js";
import type { LandmarkId } from "../../../../src/contracts/zones.js";

/**
 * QA harness for the composed transit map. `?state=start|mid|all` picks a fixed reveal scenario;
 * `?throwback=1` also shows the 1907 Cliff House pin. Driven by shoot.mjs.
 */
const params = new URLSearchParams(location.search);
const state = params.get("state") ?? "start";
const ALL: LandmarkId[] = [
  "loc_1_victorian", "loc_2_presidio", "loc_3_wharf", "loc_4_fort_point",
  "loc_5a_cliff_ruins", "loc_6_palace_fine_arts", "loc_7_alcatraz",
];
const SCENARIOS: Record<string, { unlocked: LandmarkId[]; heard: LandmarkId[] }> = {
  start: { unlocked: ["loc_1_victorian"], heard: [] },
  mid: {
    unlocked: ["loc_1_victorian", "loc_2_presidio", "loc_6_palace_fine_arts"],
    heard: ["loc_4_fort_point", "loc_3_wharf"],
  },
  all: { unlocked: ALL, heard: [] },
};
const scenario = SCENARIOS[state] ?? SCENARIOS.start!;
const reveal: Partial<Record<LandmarkId, TransitMapReveal>> = {};
for (const id of ALL) {
  reveal[id] = scenario.unlocked.includes(id) ? "unlocked" : scenario.heard.includes(id) ? "heard" : "unknown";
}
const withThrowback = params.get("throwback") === "1";
if (withThrowback) reveal.loc_5b_1907_cliff_house = state === "all" ? "unlocked" : "unknown";
const unlocked = withThrowback && state === "all"
  ? [...scenario.unlocked, "loc_5b_1907_cliff_house" as LandmarkId]
  : scenario.unlocked;

createRoot(document.getElementById("root")!).render(
  <SfTransitMapOverlay
    unlockedLandmarkIds={unlocked}
    revealStates={reveal}
    include1907ThrowbackPin={withThrowback}
    charactersConfig={CharactersConfigSchema.parse(rawCharacters)}
    style={{ borderRadius: 0, border: "none", boxShadow: "none" }}
  />,
);
