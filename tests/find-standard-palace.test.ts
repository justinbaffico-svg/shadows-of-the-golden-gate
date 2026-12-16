import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Matrix4, Quaternion, Raycaster, Vector3, type Mesh } from "three";
import { beforeAll, describe, expect, it } from "vitest";
import type { ZoneId } from "../src/contracts/zones.js";
import type { TierId } from "../src/levels/types.js";
import atlas from "../src/data/finds/palace-atlas.json";
import rawBudgets from "../src/data/zone-graphics-budgets.json";
import {
  AMBUSH_AFTERMATH, CLAIM_RING_NODE, GOBOS_AVAILABLE, MIRA_OFFER, P05_SOLVED_NIGHT, P12_NODE, PALACE_FINDS, PALACE_PODIUM_MARK,
  PALACE_STORY_NODES, PASSAGE_OPEN, PLINTH_MARKS, RING_IN_CRADLE, VIP_DECRYPTED, VIP_GUARDED, VIP_SNOOP,
  type Find, type PalaceZone, type StoryNodeSpec, type Support,
} from "../src/data/finds/palace.js";
import { EVIDENCE_PLATES, evidenceFor, evidenceImage } from "../src/data/examine/evidence.js";
import { PALACE_EVIDENCE_PLATES } from "../src/data/examine/plates-palace.js";
import { COLUMN_TARGETS, PIGMENTS } from "../src/puzzles/catA_electrical/puzzle_05_keynote_rgb_searchlight/logic.js";
import markers from "../src/levels/data/level_6_palace.markers.json";
import { computeLevelVisibility, descriptorCost } from "../src/levels/chunks.js";
import { LEVEL_VISIBILITY, LEVELS } from "../src/levels/registry.js";
import { ZONE_SCENES } from "../src/scenes/index.js";
import { stageCharacters } from "../src/scenes/CharacterStandees.js";
import { PALACE_CARDS, CARD_LIFT, cardAxes, cardCentre, cardCorners, type PalaceCard } from "../src/scenes/loc6_palace/PalaceFindCards.js";
import {
  SOLVED_BEAM_COLORS, URN_PARKED_OFFSET, zone6aLagoonPavilionPropsGpu, zone6bWhisperingRotundaPropsGpu, zone6cSubPlinthChamberPropsGpu,
} from "../src/scenes/loc6_palace/PalaceStoryProps.js";
import { PALACE_PALETTE } from "../src/scenes/loc6_palace/kit.js";
import type { HotspotAnchor3D, StoryGate } from "../src/scenes/types.js";
import { getDocument, isDocumentUnlocked } from "../src/state/catalog.js";
import { createGameStore, type GameStore } from "../src/state/game-store.js";
import { isHotspotEligible, isRereadableClue, storyGateOpen } from "../src/state/hotspots.js";
import { advancePlaytestObjective, buildPlaytestProgress } from "../src/state/playtest-cases.js";
import { createInitialProgress, deriveObjectives, enterZone, isCaseClosed, reconcileProgress, type ProgressState } from "../src/state/progression.js";
import { createMemorySaveStorage, parseSave } from "../src/state/save.js";
import { STORY_INDEX } from "../src/state/story-data.js";
import { loadLevelMeshes } from "./support/level-geometry.js";

/**
 * The Palace of Fine Arts against the find standard (docs/specs/hawthorne-finds-manifest.md, the
 * Palace audit in docs/specs/palace-finds-manifest.md):
 *  1. Manifest: every find, painted card, story node and close-up is declared with its support,
 *     line and gate; supports exist; all 37 atlas tiles and all 18 plates are used and on disk.
 *  2. Story timing over the whole story: nothing visible or clickable before its beat; the VIP
 *     screen shows one state at a time; no dormant gobos, ring or rotor; the aftermath survives Act V.
 *  3. The store: the ring claim plays C9 once (play, skip, reload); a direct chord plays the urn
 *     reveal and no ambush; the searchlight solve hands the mic over; the founder's two posts.
 *  4. Geometry: every painted card's centre and corners sit 0.5-1 mm proud of a parallel real face
 *     of the level glb on Mobile, Laptop and Ultra; every find's marker is on its object.
 *  5. Budget: Mobile with the precinct gate and the hatch open stays inside the draw cap.
 */

const ROOT = resolve(__dirname, "..");
const ZONES: Record<PalaceZone, ZoneId> = {
  "6a": "zone_6a_lagoon_pavilion", "6b": "zone_6b_whispering_rotunda", "6c": "zone_6c_sub_plinth_chamber",
};
const STORY_NODES: Readonly<Record<string, StoryNodeSpec>> = PALACE_STORY_NODES;
const FINDS: Readonly<Record<string, Find>> = PALACE_FINDS;
const hotspotsOf = (zone: PalaceZone): readonly HotspotAnchor3D[] => ZONE_SCENES[ZONES[zone]]!.hotspots;
const allHotspots = (Object.keys(ZONES) as PalaceZone[]).flatMap(hotspotsOf);
const hotspot = (id: string) => {
  const found = allHotspots.find(entry => entry.hotspotId === id);
  if (!found) throw new Error(`No Palace hotspot ${id}`);
  return found;
};
const gateOpen = (progress: ProgressState, gate: StoryGate) => storyGateOpen(progress, gate);

// --------------------------------------------------------------------------- story walk
function storyWalk(): ProgressState[] {
  const states: ProgressState[] = [];
  let progress = createInitialProgress("amateur");
  for (let step = 0; step <= STORY_INDEX.dag.nodes.length; step++) {
    states.push(progress);
    const objective = deriveObjectives(progress)[0];
    if (!objective || isCaseClosed(progress)) break;
    progress = advancePlaytestObjective(progress, STORY_INDEX.nodesById.get(objective.nodeId)!);
  }
  return states;
}
const WALK = storyWalk();
/** Every walk state also seen with the clock flipped and mid-rehearsal. */
const VARIANTS: ProgressState[] = WALK.flatMap(progress => {
  const night = progress.timeOfDay !== "night";
  const flipped: ProgressState = { ...progress, timeOfDay: night ? "night" : "day",
    flags: [...progress.flags.filter(flag => flag !== "time_is_day" && flag !== "time_is_night"), night ? "time_is_night" : "time_is_day"] };
  return [progress, flipped];
});
const firstOpen = (gate: StoryGate) => WALK.findIndex(progress => gateOpen(progress, gate));
const stepOf = (nodeId: string) => WALK.findIndex(progress => progress.completedNodeIds.includes(nodeId));

// --------------------------------------------------------------------------- 1. manifest
const LEVEL_SCRIPT = ["level_6_palace.py", "palace_parts.py", "palace_clues.py"]
  .map(file => resolve(ROOT, "tools/blender/levels", file)).filter(existsSync).map(path => readFileSync(path, "utf8")).join("\n");
/** Every name the level scripts can produce: plain literals and f-string templates. */
const SCRIPT_NAMES = [...LEVEL_SCRIPT.matchAll(/f?"([A-Za-z_][\w{}:]*)"/g)]
  .map(([, literal]) => new RegExp(`^${literal!.replace(/\{[^}]*\}/g, "\\w+")}$`));
const PROP_SOURCES = readdirSync(resolve(ROOT, "src/scenes/loc6_palace")).filter(file => file.endsWith(".tsx"))
  .map(file => readFileSync(resolve(ROOT, "src/scenes/loc6_palace", file), "utf8")).join("\n");
const GLB = resolve(ROOT, "public", markers.glb.replace(/^\/+/, ""));

describe("Palace finds manifest", () => {
  it("declares zone, support, words and story gate for every find and painted card", () => {
    const problems: string[] = [];
    for (const [id, find] of Object.entries(FINDS)) {
      if (!ZONES[find.zone]) problems.push(`${id}: zone`);
      if (!find.support?.object || !find.support.kind) problems.push(`${id}: support`);
      if (!find.says?.trim()) problems.push(`${id}: says`);
      if (!find.gate) problems.push(`${id}: gate`);
      if (Math.abs(Math.hypot(...find.normal) - 1) > 1e-6) problems.push(`${id}: normal`);
    }
    for (const entry of PALACE_CARDS) {
      if (!entry.support?.object || !entry.says?.trim() || !entry.gate) problems.push(`${entry.tile} @${entry.centre}: incomplete`);
      if (!(entry.tile in atlas.tiles)) problems.push(`${entry.tile}: no atlas tile`);
    }
    expect(problems).toEqual([]);
    expect(PALACE_CARDS).toHaveLength(40);
  });

  it("names real supports: a level script object, a glb node, a story node or a Palace React prop", async () => {
    const glbNames = existsSync(GLB) ? new Set((await loadLevelMeshes(GLB)).nodeNames) : new Set<string>();
    const exists = (support: Support) => support.on === "model"
      ? support.object in STORY_NODES
      : support.on === "prop"
        ? PROP_SOURCES.includes(`"${support.object}"`)
        : SCRIPT_NAMES.some(pattern => pattern.test(support.object)) || glbNames.has(support.object) || support.object in STORY_NODES;
    const missing = [...Object.values(FINDS), ...PALACE_CARDS].map(entry => entry.support).filter(support => !exists(support));
    expect(missing).toEqual([]);
  });

  it("paints every atlas tile at its own aspect, seated 0.5-1 mm proud", () => {
    expect(Object.keys(atlas.tiles)).toHaveLength(37);
    const used = new Set(PALACE_CARDS.map(entry => entry.tile));
    expect(Object.keys(atlas.tiles).filter(tile => !used.has(tile as never))).toEqual([]);
    expect(CARD_LIFT).toBeGreaterThanOrEqual(.0005);
    expect(CARD_LIFT).toBeLessThanOrEqual(.001);
    for (const entry of PALACE_CARDS) {
      const aspect = entry.size[0] / entry.size[1];
      expect(Math.abs(aspect / atlas.tiles[entry.tile].aspectRatio - 1), `${entry.tile} aspect`).toBeLessThan(.02);
    }
  });

  it("registers the seven glb story nodes with the level, with hotspots that exist", () => {
    expect(LEVEL_VISIBILITY.level_6_palace!.storyNodes).toBe(PALACE_STORY_NODES);
    expect(Object.keys(STORY_NODES).sort()).toEqual([
      "PZLSTAND_puzzle_05_keynote_rgb_searchlight", "PZLSTAND_puzzle_12_whispering_rotunda_resonance",
      "PZLSTAND_puzzle_23_pythia_tensor_firewall", "PalaceAcousticCollars", "PalaceChimesMounted", "PalaceGoboCrate", "PalaceVipShutter",
    ]);
    const ids = new Set(allHotspots.map(entry => entry.hotspotId));
    for (const [name, spec] of Object.entries(STORY_NODES)) {
      expect(spec.description, name).toBeTruthy();
      for (const id of spec.hotspotIds) expect(ids.has(id), `${name} -> ${id}`).toBe(true);
    }
  });

  it("wires all 18 close-ups, each with its painting on disk and token-only names", () => {
    const ids = Object.keys(PALACE_EVIDENCE_PLATES);
    expect(ids).toHaveLength(18);
    for (const id of ids) {
      expect(id in EVIDENCE_PLATES, id).toBe(true);
      expect(existsSync(resolve(ROOT, "public", evidenceImage(id as never).replace(/^\/+/, ""))), id).toBe(true);
    }
    // Every exhibit hotspot opens a Palace plate, and every plate is reachable from some hotspot.
    const opened = new Set(allHotspots.flatMap(entry => entry.target.kind === "exhibit" ? [entry.target.id]
      : entry.target.kind === "clue" ? [evidenceFor(entry.target.clueId)] : entry.target.kind === "item" ? [evidenceFor(entry.target.itemId)] : []));
    expect(ids.filter(id => !opened.has(id as never))).toEqual([]);
    const names = /\b(Ada|Vance|Mira|Bellamy|Tessa|Sterling|Nancy|Eleanor|Hawthorne|Julian|Dante)\b/;
    for (const [id, plate] of Object.entries(PALACE_EVIDENCE_PLATES)) {
      expect(`${plate.title} ${plate.caption}`, id).not.toMatch(names);
    }
  });

  it("retires the floating narrator, the duplicate chart, the floating phone and the world fail trigger", () => {
    const ids = allHotspots.map(entry => entry.hotspotId);
    for (const id of ["hotspot_6b_dialogue_rotunda_acoustic_study", "hotspot_6a_maybeck_lighting_chart",
      "hotspot_6a_dialogue_phone_partner_act4", "hotspot_6a_dialogue_fail_drone_catch"]) expect(ids).not.toContain(id);
  });

  it("puts every retained point of interest on a front face (facing normal and a proud marker)", () => {
    const free = new Set(["hotspot_6a_dialogue_keynote_founder", "hotspot_6a_to_6b_whispering_rotunda",
      "hotspot_6b_to_6a_lagoon_pavilion", "hotspot_6b_to_6c_sub_plinth_chamber", "hotspot_6c_to_6b_whispering_rotunda"]);
    const missing = allHotspots.filter(entry => !free.has(entry.hotspotId) && (!entry.facing || !entry.markerPosition)).map(entry => entry.hotspotId);
    expect(missing).toEqual([]);
  });
});

// --------------------------------------------------------------------------- 2. story timing
describe("Palace story timing (nothing visible or clickable before the story reveals it)", () => {
  /** Hotspots on a find: same zone and the find's spot, or its own clue or item target. */
  const onFind = (id: string, find: Find) => hotspotsOf(find.zone).filter(entry =>
    entry.position.join() === find.position.join()
    || (entry.target.kind === "item" && entry.target.itemId === find.item)
    || (entry.target.kind === "clue" && entry.target.clueId === id)
    || (entry.target.kind === "exhibit" && entry.target.id === id));

  it("walks the whole story through the Palace", () => {
    expect(WALK.length).toBeGreaterThan(70);
    expect(stepOf(CLAIM_RING_NODE)).toBeGreaterThan(0);
  });

  it("never offers a hotspot on a find while the find is hidden", () => {
    const early: string[] = [];
    for (const [id, find] of Object.entries(FINDS)) {
      for (const entry of onFind(id, find)) {
        const at = VARIANTS.findIndex(progress => isHotspotEligible(progress, entry) && !gateOpen(progress, find.gate));
        if (at >= 0) early.push(`${entry.hotspotId} live before ${id} shows (state ${at})`);
      }
    }
    expect(early).toEqual([]);
  });

  it("never offers a hotspot on a glb story node while the node is hidden", () => {
    const early: string[] = [];
    for (const [name, spec] of Object.entries(STORY_NODES)) {
      for (const id of spec.hotspotIds) {
        const at = VARIANTS.findIndex(progress => isHotspotEligible(progress, hotspot(id)) && !gateOpen(progress, spec));
        if (at >= 0) early.push(`${id} live while ${name} is hidden (state ${at})`);
      }
    }
    expect(early).toEqual([]);
  });

  it("hides every beat-gated story node at the start and shows every node at some point", () => {
    for (const [name, spec] of Object.entries(STORY_NODES)) {
      expect(gateOpen(WALK[0]!, spec) && "requiredNodeIds" in spec, `${name} open at the start despite a beat gate`).toBe(false);
      expect(WALK.some(progress => gateOpen(progress, spec)), `${name} never shows`).toBe(true);
    }
  });

  it("shows a find only once its beat can start, and by the time the beat is the objective", () => {
    const problems: string[] = [];
    for (const [id, find] of Object.entries(FINDS)) {
      const beats = [...(STORY_INDEX.nodesUnlockingClue.get(id as never) ?? []),
        ...(find.item ? STORY_INDEX.nodesGrantingItem.get(find.item) ?? [] : [])]
        .filter(node => node.zoneId === ZONES[find.zone] && (node.kind === "physical_inspection" || node.kind === "item_pickup"));
      for (const beat of beats) {
        const before = WALK.findIndex(progress => gateOpen(progress, find.gate)
          && !beat.requiresNodeIds.every(nodeId => progress.completedNodeIds.includes(nodeId)));
        if (before >= 0) problems.push(`${id} shows at step ${before}, before ${beat.nodeId} can start`);
        const due = WALK.findIndex(progress => deriveObjectives(progress)[0]?.nodeId === beat.nodeId);
        if (due < 0 || !gateOpen(WALK[due]!, find.gate)) problems.push(`${id} hidden when ${beat.nodeId} is the objective`);
      }
    }
    expect(problems).toEqual([]);
    // The chart, the crate, the marks and the ring all have their own beat now.
    for (const nodeId of ["act4_palace_collect_scintillator_gobos", "act4_palace_inspect_maybeck_chart", "act4_inspect_whispering_rotunda_plinths"]) {
      expect(STORY_INDEX.nodesById.get(nodeId)?.kind, nodeId).toMatch(/item_pickup|physical_inspection/);
    }
  });

  it("gates every painted card with its beat: none shows before the gate's first open state", () => {
    for (const entry of PALACE_CARDS) expect(firstOpen(entry.gate), entry.tile).toBeGreaterThanOrEqual(0);
    const offer = stepOf("act4_palace_meet_mira_and_get_gobos");
    expect(firstOpen(MIRA_OFFER)).toBe(offer);
    expect(firstOpen(PLINTH_MARKS)).toBe(stepOf("act4_puzzle_23_pythia_tensor_terminal"));
    expect(firstOpen(PASSAGE_OPEN)).toBe(stepOf(P12_NODE));
    expect(firstOpen(AMBUSH_AFTERMATH)).toBe(stepOf(CLAIM_RING_NODE));
  });

  it("shows exactly one state of the VIP rack screen at a time", () => {
    for (const [i, progress] of VARIANTS.entries()) {
      const shown = [VIP_GUARDED, VIP_SNOOP, VIP_DECRYPTED].filter(gate => gateOpen(progress, gate)).length;
      expect(shown, `state ${i}`).toBeLessThanOrEqual(1);
    }
    expect(gateOpen(WALK[0]!, VIP_GUARDED)).toBe(true);
    expect(gateOpen(WALK.at(-1)!, VIP_DECRYPTED)).toBe(true);
  });

  it("keeps the searchlights white until the puzzle is solved at night, then throws Maybeck's colours", () => {
    const solved = stepOf("act4_puzzle_05_keynote_searchlight_snoop_mira");
    expect(WALK.slice(0, solved).some(progress => gateOpen(progress, P05_SOLVED_NIGHT))).toBe(false);
    const palette = { terra_cotta_dawn: PALACE_PALETTE.scintillatorTerraCotta, lagoon_violet: PALACE_PALETTE.scintillatorViolet,
      gilded_ivory: PALACE_PALETTE.scintillatorIvory };
    expect([...SOLVED_BEAM_COLORS]).toEqual(COLUMN_TARGETS.map(target => palette[target]));
  });

  it("leaves no dormant gobos, ring or rotor, and keeps the aftermath after Act V clears the snatch", () => {
    const problems: string[] = [];
    for (const [i, progress] of VARIANTS.entries()) {
      if (gateOpen(progress, GOBOS_AVAILABLE) && progress.acquiredItemIds.includes("item_1915_scintillator_color_gobos")) problems.push(`gobos ${i}`);
      if (gateOpen(progress, RING_IN_CRADLE) && progress.acquiredItemIds.includes("item_artifact_sentinel_ring")) problems.push(`ring ${i}`);
      if (gateOpen(progress, RING_IN_CRADLE) && gateOpen(progress, AMBUSH_AFTERMATH)) problems.push(`ring and wreck ${i}`);
      if (gateOpen(progress, AMBUSH_AFTERMATH) && !progress.completedNodeIds.includes(CLAIM_RING_NODE)) problems.push(`early wreck ${i}`);
    }
    expect(problems).toEqual([]);
    const cleared = WALK.find(progress => progress.completedNodeIds.includes(CLAIM_RING_NODE)
      && !progress.flags.includes("culprit_snatched_sentinel_ring_at_palace"));
    expect(cleared, "a walk state after Act V clears the snatch flag").toBeDefined();
    expect(gateOpen(cleared!, AMBUSH_AFTERMATH)).toBe(true);
    expect(gateOpen(cleared!, RING_IN_CRADLE)).toBe(false);
  });

  it("keeps all three Palace clues rereadable where they were found", () => {
    const last = WALK.at(-1)!;
    for (const [clueId, hotspotId] of [["clue_maybeck_1915_color_notes", "hotspot_6a_clue_maybeck_1915_color_notes"],
      ["clue_pythia_tessa_conspiracy_emails", "hotspot_6a_clue_conspiracy_emails"],
      ["clue_weeping_maiden_plinth_inscriptions", "hotspot_6b_clue_weeping_maiden_inscriptions"]] as const) {
      expect(isRereadableClue(last, clueId), clueId).toBe(true);
      expect(isHotspotEligible(last, hotspot(hotspotId)), hotspotId).toBe(true);
    }
  });

  it("keeps the acoustic memorandum closed until the marks are revealed, and the chart free of the rotunda", () => {
    const memo = getDocument("doc_1915_rotunda_private_acoustic_memorandum")!;
    const chart = getDocument("doc_1915_maybeck_scintillator_and_rotunda_notes")!;
    expect(memo).toBeDefined();
    for (const [i, progress] of VARIANTS.entries()) {
      if (isDocumentUnlocked({ ...progress, readDocumentIds: [] }, memo)) expect(gateOpen(progress, PLINTH_MARKS), `state ${i}`).toBe(true);
    }
    expect(chart.bodyMarkdown).not.toMatch(/Sentinel|chime|C4|Rotunda/i);
    expect(chart.unlocksClueIds).toEqual(["clue_maybeck_1915_color_notes"]);
    // The chart's columns are the puzzle's (I & VI, III & V, II & IV).
    const numerals = ["I", "II", "III", "IV", "V", "VI"];
    for (const [pigment, spec] of Object.entries(PIGMENTS)) {
      const columns = COLUMN_TARGETS.flatMap((target, i) => target === pigment ? [numerals[i]] : []);
      expect(chart.bodyMarkdown).toContain(`**${spec.name}** | Columns **${columns.join(" & ")}**`);
    }
    expect(memo.bodyMarkdown).toMatch(/North I: C4, East II: E4, South III: G4, West IV: C5/);
  });
});

// --------------------------------------------------------------------------- 3. the store
function progressBefore(stopBefore: string, zoneId: ZoneId): ProgressState {
  return buildPlaytestProgress({ id: "qa", title: "qa", description: "", stopBefore, zoneId, cameraNode: "", seenCinematics: [] }, "amateur");
}
function storeAt(progress: ProgressState) {
  const storage = createMemorySaveStorage();
  const store = createGameStore({ services: { storage, playtestStorage: createMemorySaveStorage() } });
  store.setState({ phase: "playing", progress });
  return { store, storage };
}
function settle(store: GameStore) {
  for (let guard = 0; guard < 200; guard++) {
    const state = store.getState();
    if (state.cinematic) state.skipCinematic();
    else if (state.examineSubject) state.closeExamine();
    else if (state.dialogue && ["lines", "player_line"].includes(state.dialogue.phase)) state.advanceDialogueLine();
    else return;
  }
}

describe("Palace story in the game store", () => {
  it("plays C9 once from the ring claim; skipping lands at Pier 43 with the aftermath for good", () => {
    const { store, storage } = storeAt(progressBefore(CLAIM_RING_NODE, "zone_6c_sub_plinth_chamber"));
    const before = storage.read("autosave");
    expect(gateOpen(store.getState().progress, RING_IN_CRADLE)).toBe(true);
    expect(gateOpen(store.getState().progress, AMBUSH_AFTERMATH)).toBe(false);
    expect(store.getState().interactHotspot(hotspot("hotspot_6c_item_artifact_sentinel_ring"))).toBe("item");
    const playing = store.getState();
    expect(playing.cinematic?.definition.id).toBe("C9");
    expect(playing.dialogue?.nodeId).toBe("sub_plinth_sentinel_ring_and_drone_ambush");
    expect(playing.examineSubject).toBeNull();
    // Reload mid-scene: the autosave is still the moment before the take.
    expect(storage.read("autosave")).toBe(before);
    settle(store);
    const after = store.getState();
    expect(after.cinematic).toBeNull();
    expect(after.seenCinematics).toContain("C9");
    expect(after.progress.zoneId).toBe("zone_3b_pier43_boardwalk");
    expect(after.progress.completedNodeIds).toContain(CLAIM_RING_NODE);
    expect(after.progress.acquiredItemIds).toContain("item_artifact_sentinel_ring");
    expect(gateOpen(after.progress, AMBUSH_AFTERMATH)).toBe(true);
    expect(gateOpen(after.progress, RING_IN_CRADLE)).toBe(false);
    const saved = parseSave(storage.read("autosave"));
    expect(saved?.progress.completedNodeIds).toContain(CLAIM_RING_NODE);
    expect(saved?.seenCinematics).toContain("C9");
    // A reload past the claim never replays the ambush or brings the ring back.
    const reloaded = reconcileProgress(enterZone(saved!.progress, "zone_6c_sub_plinth_chamber").progress).progress;
    expect(gateOpen(reloaded, RING_IN_CRADLE)).toBe(false);
  });

  it("a direct chord opens the hatch and plays the urn reveal, never the ambush", () => {
    const { store } = storeAt(progressBefore(P12_NODE, "zone_6b_whispering_rotunda"));
    expect(store.getState().interactHotspot(hotspot("hotspot_6b_puzzle_12_rotunda_resonance"))).toBe("puzzle");
    store.getState().completeActivePuzzle();
    const state = store.getState();
    expect(state.dialogue?.nodeId).toBe("sub_plinth_urn_reveal");
    expect(state.cinematic).toBeNull();
    settle(store);
    const progress = store.getState().progress;
    expect(progress.zoneId).toBe("zone_6b_whispering_rotunda");
    expect(gateOpen(progress, PASSAGE_OPEN)).toBe(true);
    expect(progress.acquiredItemIds).not.toContain("item_artifact_sentinel_ring");
    expect(store.getState().seenCinematics).not.toContain("C9");
    expect(URN_PARKED_OFFSET).toBeCloseTo(.75, 6);
  });

  it("the searchlight solve hands the mic to the founder once, with the firewall offer", () => {
    const { store } = storeAt(progressBefore("act4_puzzle_05_keynote_searchlight_snoop_mira", "zone_6a_lagoon_pavilion"));
    expect(store.getState().interactHotspot(hotspot("hotspot_6a_puzzle_05_rgb_searchlight"))).toBe("puzzle");
    store.getState().completeActivePuzzle();
    expect(store.getState().dialogue?.treeId).toBe("tree_act4_vip_pavilion_terminal_snoop");
    expect(store.getState().dialogue?.nodeId).toBe("searchlight_rehearsal_trigger");
    settle(store);
    expect(store.getState().dialogue?.phase).toBe("choices");
    expect(gateOpen(store.getState().progress, VIP_SNOOP)).toBe(true);
  });

  it("stages the founder at her rack by night and at the podium mic, silent, while rehearsing", () => {
    const night = progressBefore("act4_puzzle_05_keynote_searchlight_snoop_mira", "zone_6a_lagoon_pavilion");
    const guard = stageCharacters("zone_6a_lagoon_pavilion", night, "ultra").find(entry => entry.characterId === "suspect_palace");
    expect(guard?.hotspotId).toBe("hotspot_6a_dialogue_keynote_founder");
    expect(isHotspotEligible(night, hotspot("hotspot_6a_dialogue_keynote_founder"))).toBe(true);
    const rehearsal = progressBefore("act4_puzzle_23_pythia_tensor_terminal", "zone_6a_lagoon_pavilion");
    const podium = stageCharacters("zone_6a_lagoon_pavilion", rehearsal, "ultra").find(entry => entry.characterId === "suspect_palace");
    expect(podium?.pose).toBe("mira_podium_spotlit");
    expect(podium?.hotspotId).toBeUndefined();
    expect(podium?.position[0]).toBeCloseTo(PALACE_PODIUM_MARK[0], 6);
    expect(podium?.position[2]).toBeCloseTo(PALACE_PODIUM_MARK[2], 6);
    expect(isHotspotEligible(rehearsal, hotspot("hotspot_6a_dialogue_keynote_founder"))).toBe(false);
    expect(isHotspotEligible(rehearsal, hotspot("hotspot_6a_puzzle_23_tensor_firewall"))).toBe(true);
  });
});

// --------------------------------------------------------------------------- 4. geometry
const originMatrix = (zone: PalaceZone) => {
  const origin = markers.zones.find(entry => entry.zoneId === ZONES[zone])!.origin;
  return new Matrix4().compose(new Vector3(...(origin.position as [number, number, number])),
    new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), origin.yawQuarterTurns * Math.PI / 2), new Vector3(1, 1, 1));
};
const tierHidden = (tier: TierId) => new Set([
  ...(tier === "mobile" ? markers.tierNodes.laptopOnly : []),
  ...(tier !== "ultra" ? markers.tierNodes.ultraOnly : []),
]);
/** The story nodes hidden in the first story state that shows `gate`. */
const hiddenNodesFor = (gate: StoryGate) => {
  const state = WALK[Math.max(0, firstOpen(gate))]!;
  return new Set(Object.entries(STORY_NODES).filter(([, spec]) => !gateOpen(state, spec)).map(([name]) => name));
};

describe.skipIf(!existsSync(GLB))("Palace painted cards and finds sit on real geometry", () => {
  let level: readonly Mesh[] = [];
  beforeAll(async () => { level = (await loadLevelMeshes(GLB)).meshes; });

  it.each(["mobile", "laptop", "ultra"] as const)("seats every card's centre and corners 0.5-1 mm proud on %s", tier => {
    const failures: string[] = [];
    const ray = new Raycaster();
    for (const entry of PALACE_CARDS) {
      const hidden = new Set([...tierHidden(tier), ...hiddenNodesFor(entry.gate)]);
      const meshes = level.filter(mesh => !hidden.has(mesh.name)) as Mesh[];
      const toLevel = originMatrix(entry.zone);
      const normal = cardAxes(entry).normal.applyQuaternion(new Quaternion().setFromRotationMatrix(toLevel));
      const points = [...cardCorners(entry), cardCentre(entry)].map(point => point.applyMatrix4(toLevel));
      points.forEach((point, i) => {
        const where = `${entry.zone} ${entry.tile} ${i === 4 ? "centre" : `corner ${i + 1}`}`;
        ray.set(point.clone().addScaledVector(normal, .02), normal.clone().negate());
        ray.far = .25;
        const hit = ray.intersectObjects(meshes, false)[0];
        if (!hit) { failures.push(`${where}: nothing behind it`); return; }
        const gap = hit.distance - .02;
        if (gap < .0005 - 1e-5 || gap > .001 + 1e-5) failures.push(`${where}: ${(gap * 1000).toFixed(2)} mm off ${hit.object.name}`);
        if (hit.face && Math.abs(hit.face.normal.dot(normal)) < .99) failures.push(`${where}: on a surface at an angle (${hit.object.name})`);
        if (entry.support.on === "model" && hit.object.name !== entry.support.object) failures.push(`${where}: on ${hit.object.name}, not ${entry.support.object}`);
      });
    }
    expect(failures).toEqual([]);
  });

  it("puts every find's marker within 6 cm in front of its object's real face", () => {
    const failures: string[] = [];
    const ray = new Raycaster();
    for (const [id, find] of Object.entries(FINDS)) {
      if (find.support.on === "prop") continue; // checked against the prop geometry below
      const hidden = new Set([...tierHidden("laptop"), ...hiddenNodesFor(find.gate)]);
      const meshes = level.filter(mesh => !hidden.has(mesh.name)) as Mesh[];
      const toLevel = originMatrix(find.zone);
      const normal = new Vector3(...find.normal).applyQuaternion(new Quaternion().setFromRotationMatrix(toLevel));
      const marker = new Vector3(...find.position).applyMatrix4(toLevel);
      ray.set(marker.clone().addScaledVector(normal, .01), normal.clone().negate());
      ray.far = .08;
      const hit = ray.intersectObjects(meshes, false)[0];
      if (!hit) failures.push(`${id}: no face within 7 cm behind the marker`);
      else if (find.support.on === "model" && hit.object.name !== find.support.object) failures.push(`${id}: on ${hit.object.name}`);
    }
    expect(failures).toEqual([]);
    // The prop finds: the ring lip, the rotor hub and the urn's seam.
    const ring = PALACE_FINDS.item_artifact_sentinel_ring.position;
    expect(Math.hypot(ring[2] - (-3.4 + .29 + .04), ring[1] - 1.445)).toBeLessThan(.06);
    expect(PALACE_FINDS.palace_drone_aftermath.position[1]).toBeLessThan(.06);
  });

  it("every glb story node exists in the level, each once", async () => {
    const { nodeNames } = await loadLevelMeshes(GLB);
    for (const name of Object.keys(STORY_NODES)) expect(nodeNames.filter(entry => entry === name), name).toHaveLength(1);
  });
});

// --------------------------------------------------------------------------- 5. budget
describe("Palace Mobile budget with the precinct gate and the hatch open", () => {
  const level = LEVELS.find(entry => entry.levelId === "level_6_palace")!;
  const propsGpu = { zone_6a_lagoon_pavilion: zone6aLagoonPavilionPropsGpu, zone_6b_whispering_rotunda: zone6bWhisperingRotundaPropsGpu,
    zone_6c_sub_plinth_chamber: zone6cSubPlinthChamberPropsGpu } as const;
  const caps = new Map((rawBudgets as { zones: { zoneId: string; tiers: { mobile: { maxDrawCalls: number; maxVisibleTriangles: number } } }[] }).zones
    .map(zone => [zone.zoneId, zone.tiers.mobile] as const));
  const allOpen = Object.fromEntries(markers.doors.map(door => [door.doorId, 1]));
  // The survey's approach eyes (level space), plus each zone's spawn.
  const eyes: Record<string, [number, number, number][]> = {
    zone_6a_lagoon_pavilion: [[-25, 1.62, -2.5], [0, 1.62, 9.5], [9.13, 1.62, -1.54]],
    zone_6b_whispering_rotunda: [[-31, 1.92, -28], [-25, 1.92, -5.5], [-25, 1.92, -36.2]],
    zone_6c_sub_plinth_chamber: [[-24.55, -1.83, -28], [-17.92, -1.83, -28]],
  };

  it.each(Object.keys(eyes))("keeps %s inside the Mobile draw and triangle caps with at least 8 draws spare", zoneId => {
    const cap = caps.get(zoneId)!;
    for (const eye of eyes[zoneId]!) {
      const visibility = computeLevelVisibility({ markers: level.markers, config: level.visibility ?? {}, zoneId: zoneId as ZoneId, tier: "mobile",
        eye, doorOpen: allOpen, budget: cap as never, propsGpuFor: zone => propsGpu[zone as keyof typeof propsGpu] });
      let triangles = 0, draws = 0;
      for (const chunk of level.markers.chunks) if (visibility.chunks.has(chunk.chunkId)) {
        triangles += chunk.stats.mobile.triangles; draws += chunk.stats.mobile.meshes;
      }
      for (const zone of visibility.propsZones) {
        const props = descriptorCost(propsGpu[zone as keyof typeof propsGpu]?.mobile);
        triangles += props.triangles; draws += props.draws;
      }
      // Standee strip (two figures and the shared pass) and the lamp pool.
      triangles += 2 * 18 + 28; draws += 3 + 1;
      expect(draws, `${zoneId} at ${eye}`).toBeLessThanOrEqual(cap.maxDrawCalls - 8);
      expect(triangles, `${zoneId} at ${eye}`).toBeLessThanOrEqual(cap.maxVisibleTriangles);
    }
  });

  it("draws every zone's painted signs and story props in a handful of merged draws", () => {
    expect(zone6aLagoonPavilionPropsGpu.mobile.nonInstancedDrawCalls).toBeLessThanOrEqual(3);
    expect(zone6bWhisperingRotundaPropsGpu.mobile.nonInstancedDrawCalls).toBeLessThanOrEqual(3);
    expect(zone6cSubPlinthChamberPropsGpu.mobile.nonInstancedDrawCalls).toBeLessThanOrEqual(4);
    for (const descriptor of [zone6aLagoonPavilionPropsGpu, zone6bWhisperingRotundaPropsGpu, zone6cSubPlinthChamberPropsGpu]) {
      expect(descriptor.mobile.pointLights).toEqual([]);
      expect(descriptor.mobile.shadowCasterCount).toBe(0);
    }
  });
});

// The cards are flat paint only: `PalaceCard` has no depth, and nothing solid is painted.
export type { PalaceCard };
