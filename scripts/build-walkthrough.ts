/**
 * Writes docs/qa/walkthrough.md, the owner's playtest cheat sheet. Run: npm run docs:walkthrough
 *
 * Everything comes from the game itself: scripts/walkthrough/play.ts performs the story in the
 * real game store (story DAG, scene hotspots, dialogue trees), and scripts/walkthrough/solutions.ts
 * reads the puzzle constants. Character names come from config/characters.json tokens.
 * tests/walkthrough-doc.test.ts fails when the committed file is stale.
 */
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve as resolvePath } from "node:path";
import { SF_TRANSIT_LANDMARK_PINS } from "../src/art/plates/sf-transit-coordinates.js";
import { CANONICAL_CLUES } from "../src/contracts/clues.js";
import { CANONICAL_ITEMS } from "../src/contracts/items.js";
import { CANONICAL_PUZZLES, type PuzzleId } from "../src/contracts/puzzles.js";
import type { StateFlagId } from "../src/contracts/flags.js";
import type { StoryDagNode } from "../src/contracts/story-dag.js";
import { CANONICAL_ZONES, type LandmarkId, type ZoneId } from "../src/contracts/zones.js";
import { LOC1_INTERACTION_HINTS } from "../src/scenes/loc1_victorian/interaction-hints.js";
import { ZONE_SCENES } from "../src/scenes/index.js";
import type { HotspotAnchor3D } from "../src/scenes/types.js";
import { getDialogueTree } from "../src/state/catalog.js";
import { resolveTokens } from "../src/state/characters.js";
import { DIALOGUE_BEAT_TRIGGERS, STORY_INDEX } from "../src/state/story-data.js";
import { PHONE_CONTACT_LABEL_TOKENS, SPEAKER_NAME_TOKENS } from "../src/ui/common.js";
import { playStory, type Choice, type Hop, type Step } from "./walkthrough/play.js";
import { puzzleSolution } from "./walkthrough/solutions.js";

export const WALKTHROUGH_PATH = "docs/qa/walkthrough.md";
export const REGENERATE_COMMAND = "npm run docs:walkthrough";

export const ACT_NAMES = ["", "Act I", "Act II", "Act III", "Act IV", "Act V"] as const;

const FLAG_WORDS: Partial<Record<StateFlagId, string>> = {
  found_trident_cufflink: "You found the cufflink",
  unlocked_alarm_clock_day_night: "The brass alarm clock now switches day and night",
  met_julian_croft: "You have met {{suspects.suspect_victorian.firstName}}",
  confronted_julian_cufflink: "{{suspects.suspect_victorian.firstName}} has answered for the cufflink",
  cellar_access_granted_by_julian: "The cellar is open to you",
  passage_1e_victorian_staircase_open: "Opens: the hidden staircase in the parlor",
  snoop_julian_cellar_active: "The coast is clear: search now",
  snooped_julian_blueprint_closet: "Search finished",
  confronted_julian_salvage_debt: "{{suspects.suspect_victorian.firstName}}'s money trouble is out",
  met_tessa_sterling: "You have met {{suspects.suspect_presidio.firstName}}",
  met_dante_castellano: "You have met {{suspects.suspect_wharf.firstName}}",
  confronted_dante_cufflink: "{{suspects.suspect_wharf.firstName}} has answered for the cufflink",
  met_otis_kowalski: "You have met {{suspects.suspect_cable.firstName}}",
  witnessed_oracle_cloned_voice: "You heard the Oracle's copied voice",
  shared_crisp_bar_with_otis: "You shared the snack with {{suspects.suspect_cable.firstName}}",
  passage_3e_wharf_sheave_vault_open: "Opens: the cable vault under the turnaround",
  saw_wiretap: "You spotted the wiretap",
  passage_4d_fort_counterscarp_open: "Opens: the sea-wall gallery at Fort Point",
  trapped_in_fort_point_magazine: "You are locked in the powder magazine",
  escaped_fort_point_magazine: "You are out of the magazine",
  used_lands_end_coin_binoculars: "You used the coin binoculars",
  passage_5a3_point_lobos_cave_open: "Opens: the sea cave",
  act3_1907_started: "The 1907 chapter begins",
  hid_1907_ring_in_oracle: "The ring is hidden inside the Oracle",
  finished_1907_throwback: "The 1907 chapter is finished. You are back in the present",
  subpoena_wayfarer_requested: "The {{seriesEasterEggs.autonomousTaxiBrand}} data has been requested",
  subpoena_wayfarer_received: "The {{seriesEasterEggs.autonomousTaxiBrand}} data has arrived",
  cleared_dante_via_lidar: "{{suspects.suspect_wharf.firstName}} is cleared",
  snoop_tessa_crissy_field_active: "The coast is clear: search now",
  passage_2c_presidio_bunker_open: "Opens: the plotting bunker behind the battery",
  snooped_tessa_desk_and_bunker: "Search finished",
  snoop_dante_fog_bell_active: "The coast is clear: search the chandlery office now",
  snooped_dante_chandlery_office: "Search finished",
  met_mira_bellamy: "You have met {{suspects.suspect_palace.firstName}}",
  snoop_mira_stage_rehearsal_active: "The coast is clear: search now",
  snooped_mira_compute_terminal: "Search finished",
  passage_6c_palace_sub_plinth_open: "Opens: the chamber under the rotunda",
  culprit_snatched_sentinel_ring_at_palace: "The ring is snatched from you",
  dante_allied_for_alcatraz: "{{suspects.suspect_wharf.firstName}} will help you reach Alcatraz",
  arrived_alcatraz_midnight: "You are on Alcatraz",
  rescued_mira_from_casemate: "{{suspects.suspect_palace.firstName}} is rescued",
  confronted_tessa_at_citadel: "{{suspects.suspect_presidio.firstName}} has been confronted",
  recovered_snatched_sentinel_ring: "You have the third ring back",
  passage_7b_alcatraz_citadel_hatch_open: "Opens: the hatch down to the citadel",
  case_closed_golden_gate: "Case closed",
  act2_started: "Act II begins",
  act3_started: "Act III begins",
  act4_started: "Act IV begins",
  act5_started: "Act V begins",
};

/** Plainer names for points of interest whose ids read badly. Unknown ids fall back to the id words. */
const SPOT_NAMES: Readonly<Record<string, string>> = {
  hotspot_1b_clue_hawthorne_family_portraits: "Examine the colonel’s portrait",
  hotspot_1c_day_night_alarm_clock: "Click the brass alarm clock",
  hotspot_1e_dumbwaiter_call_bell: "Pull the dumbwaiter call bell",
  hotspot_5a3_stereoscope_dialogue: "Investigate the stereoscope",
};

/** Hand-written from the level notes in docs/qa. Check these first if a room gets rebuilt. */
const PLACE_TIPS: Partial<Record<LandmarkId, readonly string[]>> = {
  loc_1_victorian: [
    "Main floor: parlor, entry hall with the big stair, dining room, kitchen.",
    "Upstairs: turret library at the front, your guest bedroom at the back.",
    "Cellar: the cellar door off the parlor, once you are allowed down.",
    "Hidden stair: behind the parlor pocket door, once it opens.",
  ],
  loc_2_presidio: [
    "Archive: the brick building with the white porch. The curator sits at the U-shaped desk.",
    "Battery: out the glass back door, follow the gravel path through the trees, up the concrete stair.",
    "Plotting bunker: behind the sliding map rack at the battery, once it opens.",
    "Rides leave from the shuttle stop out front (or just press M).",
  ],
};

/** In-game phone hints that contradict the puzzle. The note goes away once the hint text changes. */
const WRONG_HINTS: Partial<Record<PuzzleId, { readonly says: string; readonly note: string }>> = {
  puzzle_19_ais_transponder_spoof_trace: { says: "over 50 knots", note: "The numbers in hint 2 do not match the wake book." },
  puzzle_23_pythia_tensor_firewall: { says: "NOT inverter", note: "Hint 3 names parts this terminal does not have." },
};

/** Resolve names, and swap long dashes for plain punctuation (phone friendly). */
export function text(raw: string): string {
  return resolveTokens(raw)
    .replace(/\s*—\s*/g, ", ")
    .replace(/–/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

function placeName(landmarkId: LandmarkId): string {
  return text(SF_TRANSIT_LANDMARK_PINS[landmarkId].label);
}

function roomName(zoneId: ZoneId): string {
  const title = CANONICAL_ZONES[zoneId].displayTitle;
  const parts = title.split(" — ");
  return text(parts.length > 1 ? parts.slice(1).join(", ") : title);
}

const placeOf = (zoneId: ZoneId) => placeName(CANONICAL_ZONES[zoneId].landmarkId);

/** "hotspot_1e_dumbwaiter_call_bell" -> "dumbwaiter call bell". */
function slugWords(hotspotId: string): string {
  return hotspotId
    .replace(/^hotspot_/, "")
    .replace(/^\d[a-z]\d?(\d_1907)?_/, "")
    .replace(/^(1907|lands_end|sutro|seacave)_/, "")
    .replace(/^(dialogue|clue|item|bark|puzzle)_/, "")
    .replace(/_/g, " ");
}

function describeHotspot(hotspot: HotspotAnchor3D, step: Step): string {
  const here = { ...step.before, zoneId: step.zoneId };
  const named = SPOT_NAMES[hotspot.hotspotId] ?? LOC1_INTERACTION_HINTS[hotspot.hotspotId]?.(here, hotspot)?.prompt;
  if (named) return text(named);
  const { target } = hotspot;
  switch (target.kind) {
    case "exhibit":
      return `Examine the ${slugWords(hotspot.hotspotId)}`;
    case "puzzle":
      return `Operate: ${text(CANONICAL_PUZZLES[target.puzzleId].displayTitle)}`;
    case "clue":
      return `Examine: ${text(CANONICAL_CLUES[target.clueId].title)}`;
    case "item":
      return `Take: ${text(CANONICAL_ITEMS[target.itemId].displayName)}`;
    case "dialogue": {
      const speaker = getDialogueTree(target.treeId)?.primarySpeakerId;
      return speaker && speaker !== "sleuth" && speaker !== "sleuth_1907"
        ? `Talk to ${text(SPEAKER_NAME_TOKENS[speaker])}`
        : `Use the "Investigate" prompt (${slugWords(hotspot.hotspotId).replace(/ (investigation|discovery|sequence|dialogue)$/, "")})`;
    }
    case "bark":
      return `Examine the ${slugWords(hotspot.hotspotId)}`;
    case "transition":
      return `Go to ${roomName(target.targetZoneId)}`;
  }
}

const RIDE_WORDS: Record<string, string> = {
  powell_hyde_cable_car: "cable car",
  wayfarer_autonomous_ev: "{{seriesEasterEggs.autonomousTaxiBrand}} car",
  coastal_trail: "coastal trail",
  midnight_harbor_launch: "boat",
};

function routeLines(route: readonly Hop[]): string[] {
  const lines: string[] = [];
  let walk: string[] = [];
  const flush = () => {
    if (walk.length > 0) lines.push(`Walk to: ${walk.join(" → ")}.`);
    walk = [];
  };
  for (const hop of route) {
    if (hop.kind === "walk") {
      walk.push(roomName(hop.to));
      continue;
    }
    flush();
    const ride = hop.mode ? text(RIDE_WORDS[hop.mode] ?? "") : "";
    if (hop.kind === "map") {
      lines.push(`Open the Map (M) and pick ${placeName(hop.landmarkId)}${ride ? ` (${ride})` : ""}. You arrive at ${roomName(hop.to)}.`);
    } else {
      lines.push(`Take the ${ride || "exit"} to ${placeOf(hop.to)}, ${roomName(hop.to)}.`);
    }
  }
  flush();
  return lines;
}

function choiceLines(step: Step): string[] {
  const { node, action } = step;
  const choices: readonly Choice[] = action.path;
  const talking = action.kind === "phone" || (action.kind === "hotspot" && action.hotspot.target.kind === "dialogue");
  if (DIALOGUE_BEAT_TRIGGERS[node.nodeId]) {
    const goodbye = choices.at(-1);
    return [
      "Ask anything you like, but finish the talk with a goodbye reply.",
      "Hanging up or backing out early does not count.",
      ...(goodbye ? [`For example: "${text(goodbye.text)}"`] : []),
    ];
  }
  if (choices.length === 0) return talking ? ["Listen to the whole conversation. No special reply needed."] : [];
  return ["Pick these replies, in order:", ...choices.map((choice, i) => `  ${i + 1}. "${text(choice.text)}"`)];
}

function gains(step: Step): string[] {
  const { before, after } = step;
  const lines: string[] = [];
  for (const id of after.acquiredItemIds) {
    if (!before.acquiredItemIds.includes(id)) lines.push(`Item: ${text(CANONICAL_ITEMS[id].displayName)}`);
  }
  for (const id of after.clues) {
    if (!before.clues.includes(id)) lines.push(`Clue: ${text(CANONICAL_CLUES[id].title)}`);
  }
  const flagWords = new Set<string>();
  for (const flag of after.everSetFlags) {
    const words = FLAG_WORDS[flag];
    if (words && !before.everSetFlags.includes(flag)) flagWords.add(text(words));
  }
  lines.push(...flagWords);
  const used = before.inventory.filter((id) => !after.inventory.includes(id));
  if (used.length > 0) lines.push(`Used up: ${used.map((id) => text(CANONICAL_ITEMS[id].displayName)).join(", ")}`);
  return lines;
}

function timeLine(node: StoryDagNode, step: Step): string {
  if (step.before.era === "1907") return "1907 storm night (no clock).";
  const wanted = node.requiredTimeOfDay;
  if (wanted === "day" || wanted === "night") {
    return `${wanted === "day" ? "Daytime" : "Night"} only. Switch with the Phone (P), "Switch to ${wanted}", or the brass alarm clock in your guest bedroom.`;
  }
  return "Any time.";
}

function puzzleBlock(puzzleId: PuzzleId, node: StoryDagNode): string[] {
  const out = [`**Puzzle:** ${text(CANONICAL_PUZZLES[puzzleId].displayTitle)}`, ""];
  const chain = STORY_INDEX.hintChainsByPuzzle.get(puzzleId) ?? STORY_INDEX.hintChainsByNode.get(node.nodeId);
  if (chain) {
    const contact = text(PHONE_CONTACT_LABEL_TOKENS[chain.amateur.phoneContactId]);
    out.push(`In-game hints (Phone, ${contact}, "Text for a hint"):`, "");
    out.push(...chain.amateur.progressiveHints.map((hint, i) => `${i + 1}. ${text(hint)}`), "");
    const wrong = WRONG_HINTS[puzzleId];
    if (wrong && chain.amateur.progressiveHints.some((hint) => hint.includes(wrong.says))) {
      out.push(`**Heads up:** ${wrong.note} Use the solution below.`, "");
    }
  }
  out.push("**SPOILER, full solution:**", "");
  out.push(...puzzleSolution(puzzleId).map((line) => `- ${text(line)}`), "");
  return out;
}

/** The short "what is this step" line used in headings and the checklist. */
export const goalOf = (node: StoryDagNode) => text(node.title);

function stepBlock(step: Step, number: number, tips: readonly string[]): string[] {
  const { node, action } = step;
  const out: string[] = [`### Step ${number}. ${goalOf(node)}`, ""];
  const where = action.kind === "phone" ? "Anywhere (phone call)" : `${placeOf(step.zoneId)}, ${roomName(step.zoneId)}`;
  out.push(`**Where:** ${where}`, "");

  const travelLines: string[] = [];
  if (step.clock) {
    if (step.clock.via === "phone") {
      travelLines.push(`First, switch to ${step.clock.to}: open the Phone (P) and choose "Switch to ${step.clock.to}" (no need to go home).`);
    } else {
      travelLines.push(`First, switch to ${step.clock.to === "day" ? "day" : "night"}:`);
      travelLines.push(...routeLines(step.clock.route));
      travelLines.push(`Click the brass alarm clock, choose "Sleep until ${step.clock.to}".`);
    }
  }
  travelLines.push(...routeLines(step.route));
  if (travelLines.length > 0) out.push("**Get there:**", "", ...travelLines.map((line) => `- ${line}`), "");
  out.push(`**Time:** ${timeLine(node, step)}`, "");
  if (tips.length > 0) out.push("**Finding your way:**", "", ...tips.map((tip) => `- ${tip}`), "");

  const ids = [node, ...step.alsoCompleted].map(beat => `node ${beat.nodeId}`);
  const choices = choiceLines(step);
  const replies = choices.length > 0 ? [...choices, ""] : [];
  if (action.kind === "phone") {
    out.push(`**Do:** Open the Phone (P) and call ${text(PHONE_CONTACT_LABEL_TOKENS[action.contactId])}.`, "");
    out.push(...replies);
    ids.push(`phone ${action.contactId}`);
  } else if (action.kind === "clock") {
    out.push(`**Do:** Click the brass alarm clock, choose "Sleep until ${action.to}".`, "");
  } else {
    out.push(`**Do:** ${describeHotspot(action.hotspot, step)}.`, "", ...replies);
    const others = [...new Set(step.alternatives.map(({ hotspot, path }) => {
      const replies = path.map((choice) => `"${text(choice.text)}"`).join(", then ");
      return `${describeHotspot(hotspot, step)}${replies ? `, reply ${replies}` : ""}`;
    }))].filter((label) => label !== describeHotspot(action.hotspot, step));
    if (others.length > 0) out.push("Any one of these also finishes this step:", "", ...others.map((o) => `- ${o}`), "");
    ids.push(`hotspot ${action.hotspot.hotspotId}`);
    ids.push(...step.alternatives.map(({ hotspot }) => hotspot.hotspotId));
    ids.push(`room ${step.zoneId}`);
  }
  for (const jump of step.jumps) {
    out.push(`Shortcut: the reply "${text(jump.text)}" starts the ${text(CANONICAL_PUZZLES[jump.puzzleId].displayTitle)} puzzle right away. That is fine.`, "");
  }
  if (step.nextReply) out.push(`Stay in the talk: the reply "${text(step.nextReply)}" also does Step ${number + 1}.`, "");
  if (step.puzzleId) out.push(...puzzleBlock(step.puzzleId, node));

  const got = gains(step);
  if (got.length > 0) out.push("**You get:**", "", ...got.map((line) => `- ${line}`), "");
  if (step.alsoCompleted.length > 0) {
    out.push(`This also ticks off: ${step.alsoCompleted.map(goalOf).join("; ")}.`, "");
  }
  if (step.after.zoneId !== step.zoneId) {
    out.push(`**The game then moves you to:** ${placeOf(step.after.zoneId)}, ${roomName(step.after.zoneId)}.`, "");
  }
  if (!step.puzzleId) {
    const chain = STORY_INDEX.hintChainsByNode.get(node.nodeId);
    if (chain) {
      const contact = text(PHONE_CONTACT_LABEL_TOKENS[chain.amateur.phoneContactId]);
      out.push(`Stuck? Phone ${contact} for a hint.`, "");
    }
  }
  out.push(`<sub>For bug reports: ${ids.join(" · ")}</sub>`, "");
  return out;
}

/** True while the Presidio curb offers the Palace to anyone holding the transit pass. */
interface Row {
  readonly act: number;
  readonly place: string;
  readonly first: number;
  last: number;
  goal: string;
}

export function buildWalkthrough(): string {
  const { steps, openingNodes } = playStory();
  const numbered = steps.map((step, i) => ({ step, number: i + 2 }));

  // A phone call or clock change belongs to wherever the sleuth is standing.
  const rows: Row[] = [];
  const firstVisit = new Map<string, number>([[placeOf("zone_1a_parlor"), 1]]);
  // Step 1 (the opening) happens at home, so home's first row starts there.
  for (const { step, number } of numbered) {
    const place = placeOf(step.zoneId);
    if (!firstVisit.has(place)) firstVisit.set(place, number);
    const row = rows.at(-1);
    if (row && row.act === step.node.act && row.place === place) {
      row.last = number;
      row.goal = goalOf(step.node);
    } else rows.push({ act: step.node.act, place, first: rows.length === 0 ? 1 : number, last: number, goal: goalOf(step.node) });
  }

  const out: string[] = [
    `# ${text("{{meta.gameTitle}}")}: review walkthrough`,
    "",
    `<!-- Generated by scripts/build-walkthrough.ts. Do not edit by hand. Run: ${REGENERATE_COMMAND} -->`,
    "",
    "Follow the steps in order. Spoilers ahead.",
    "Written for **Amateur Sleuth**. Master solutions are noted where they differ.",
    "",
    "## Controls",
    "",
    "| Do | Key |",
    "| --- | --- |",
    "| Walk / run | W A S D / hold Shift |",
    "| Look | Mouse (click for mouse-look) |",
    "| Examine, take, talk, use | E or click |",
    "| Free-Roam or point-and-click | Tab |",
    "| Notebook (your objectives) | J |",
    "| Phone (calls and hints) | P |",
    "| Map (travel) | M |",
    "| Inventory | I |",
    "| Shimmer clues | H |",
    "| In a puzzle: hint / reset / step back | H / R / Esc |",
    "| Pause, save, load | Esc |",
    "",
    "## If you get stuck",
    "",
    "1. Press J. The Tasks tab lists what is open now, and where.",
    "2. Press P. Contacts with an open lead have \"Text for a hint\" (up to 3).",
    "3. Press H to make nearby clues shimmer.",
    "4. Empty task list? Switch day and night: Phone (P), \"Switch to night\" / \"Switch to day\" (after you wind the guest bedroom alarm clock once).",
    "5. Not on this page? Compare your Notebook tasks with the checklist below.",
    "6. Save often. Prepared chapter case files are a developer tool: they show only in the dev server or with `?debug` in the address, not in the normal desktop app.",
    "",
    "## Where the story goes next",
    "",
    "The Map, the curbside Wayfarer and every street exit only offer home and the places with a lead right now.",
    "Other places stay on the map, greyed, with a short reason (for example \"No lead here yet\").",
    "",
    "| Place | First needed at step |",
    "| --- | --- |",
    ...[...firstVisit].map(([place, number]) => `| ${place} | ${number} |`),
    "",
    "## Act checklist",
    "",
  ];

  for (let act = 1; act <= 5; act += 1) {
    out.push(`### ${ACT_NAMES[act]}`, "", "| Steps | Place | Goal by the last step |", "| --- | --- | --- |");
    for (const row of rows.filter((r) => r.act === act)) {
      const range = row.first === row.last ? `${row.first}` : `${row.first}-${row.last}`;
      out.push(`| ${range} | ${row.place} | ${row.goal} |`);
    }
    out.push("");
  }

  out.push("## Detailed steps", "");
  let act = 0;
  const toured = new Set<LandmarkId>();
  for (const { step, number } of numbered) {
    if (step.node.act !== act) {
      act = step.node.act;
      out.push(`## ${ACT_NAMES[act]}`, "");
    }
    if (number === 2) {
      const opening = openingNodes[0]!;
      out.push(
        `### Step 1. ${goalOf(opening)}`,
        "",
        "**Do:** Start a new case and watch the opening. Pick any reply. You begin in the parlor.",
        "",
        "**You get:**",
        "",
        ...opening.unlocksClues.map((id) => `- Clue: ${text(CANONICAL_CLUES[id].title)}`),
        "",
        `<sub>For bug reports: node ${opening.nodeId}</sub>`,
        "",
      );
    }
    const landmark = CANONICAL_ZONES[step.zoneId].landmarkId;
    out.push(...stepBlock(step, number, toured.has(landmark) ? [] : (PLACE_TIPS[landmark] ?? [])));
    toured.add(landmark);
  }
  out.push("That is the end of the case.", "");
  return out.join("\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolvePath(process.argv[1])).href) {
  writeFileSync(WALKTHROUGH_PATH, buildWalkthrough());
  console.log(`Wrote ${WALKTHROUGH_PATH}`);
  process.exit(0);
}
