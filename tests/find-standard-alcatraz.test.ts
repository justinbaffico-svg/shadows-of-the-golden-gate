import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Box3, Matrix4, Quaternion, Raycaster, Vector3, type Intersection, type Mesh } from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { buildCheckpoints } from "../scripts/build-checkpoints.js";
import { CANONICAL_CLUES, type ClueId } from "../src/contracts/clues.js";
import type { ZoneId } from "../src/contracts/zones.js";
import { CINEMATICS } from "../src/data/cinematics/index.js";
import { EVIDENCE_PLATES, evidenceFor, evidenceImage, type EvidenceId } from "../src/data/examine/evidence.js";
import { ALCATRAZ_EVIDENCE_PLATES } from "../src/data/examine/plates-alcatraz.js";
import alcatrazAtlas from "../src/data/finds/alcatraz-atlas.json";
import {
  ALCATRAZ_STORY_NODES, DOCK_FUSE_NODE, HATCH_FLAG, VAULT_FLAG, type AlcatrazFindZone, type AlcatrazStoryNodeSpec,
} from "../src/data/finds/alcatraz.js";
import { DualNavController, type NavFrameInput } from "../src/engine/camera/DualNavController.js";
import { LEGACY_CLASSIC_HOTSPOTS } from "../src/engine/camera/legacy-classic-hotspots.js";
import { DEFAULT_CAPSULE } from "../src/engine/collision/types.js";
import { compileCollisionWorld, isFeetValid } from "../src/engine/collision/world.js";
import { sightLineBlockers } from "../src/engine/collision/line-of-sight.js";
import alcatrazMarkers from "../src/levels/data/level_7_alcatraz.markers.json";
import { levelNavigation } from "../src/levels/navigation.js";
import { LEVELS, LEVEL_VISIBILITY, levelForZone } from "../src/levels/registry.js";
import { zoneAt } from "../src/levels/space.js";
import type { LevelMarkers } from "../src/levels/types.js";
import { ZONE_SCENES } from "../src/scenes/index.js";
import { stageCharacters } from "../src/scenes/CharacterStandees.js";
import {
  ALCATRAZ_FINDS, ALCATRAZ_PROPS, alcatrazCardCentre, alcatrazCardCorners, alcatrazCardNormal, alcatrazCards, alcatrazCardsGpu,
  cardDrawnOn, DOOR_GROUP_Z, type AlcatrazCard, type AlcatrazFind,
} from "../src/scenes/loc7_alcatraz/AlcatrazFinds.js";
import {
  BEAM_TRIANGLES, BOLT_THROW, buildCasket, buildCasketBands, buildDoorBolts, buildDoorDisc, buildLighthouseBeamGeometry, CASKET, CITADEL_WATER,
  FUSE_POSES, SEATED_SLUGS,
  buildCitadelWaterGeometry, cellhousePropsGpu, citadelVaultPropsGpu, powerhousePropsGpu,
} from "../src/scenes/loc7_alcatraz/alcatraz_level_props.js";
import type { HotspotAnchor3D, StoryGate } from "../src/scenes/types.js";
import { CHARACTER_POSTS, charactersPresent } from "../src/state/character-presence.js";
import { isHotspotEligible, isRereadableClue, storyGateOpen } from "../src/state/hotspots.js";
import { isItemSnatched, visibleInventory } from "../src/state/items.js";
import { advancePlaytestObjective } from "../src/state/playtest-cases.js";
import {
  createInitialProgress, deriveObjectives, isCaseClosed, isNodeAvailable, reconcileProgress, type ProgressState,
} from "../src/state/progression.js";
import { STORY_INDEX } from "../src/state/story-data.js";
import { loadLevelMeshes, partsToMeshes } from "./support/level-geometry.js";

/**
 * Round 5 find standard for Alcatraz (docs/specs/alcatraz-finds-manifest.md), the same checks as
 * Hawthorne House and the Wharf plus the Alcatraz staging guards:
 *  1. Manifest: every find, story-state prop and painted card names its zone, support, words and
 *     story gate, and every support is real (level script, glb story node or an Alcatraz React prop).
 *  2. Story timing, walking the whole story: nothing is visible or clickable before the story
 *     reveals it; the 400 A fuse lies on the dock until taken and sits in its clips once powered.
 *  3. Geometry: every card's centre and corners against level_7_alcatraz.glb on Mobile, Laptop and
 *     Ultra (the door relief against the React door disc); markers clear of every collider.
 *  4. Reach: every Alcatraz hotspot from some Classic shot and some Free-Roam stance (the two
 *     behind the treasury wall's collider are the documented exceptions).
 *  5. Staging (T-STAGE-1..4): the founder in Cell 14-D, the curator at the grate, nobody drawn in
 *     another zone's room, no cinematic standee at its own camera.
 */

const ROOT = resolve(__dirname, "..");
const markers = LEVELS.find((level) => level.levelId === "level_7_alcatraz")!.markers as LevelMarkers<ZoneId>;
const ZONES: Record<AlcatrazFindZone, ZoneId> = {
  "7a": "zone_7a_alcatraz_powerhouse", "7b": "zone_7b_cellhouse_broadway", "7c": "zone_7c_brick_citadel_vault",
};
const STORY_NODES: Readonly<Record<string, AlcatrazStoryNodeSpec>> = ALCATRAZ_STORY_NODES;
const FINDS: Readonly<Record<string, AlcatrazFind>> = ALCATRAZ_FINDS;
const CARDS: readonly AlcatrazCard[] = alcatrazCards();
const hotspotsOf = (zone: AlcatrazFindZone): readonly HotspotAnchor3D[] => ZONE_SCENES[ZONES[zone]]!.hotspots;
const allHotspots = (Object.keys(ZONES) as AlcatrazFindZone[]).flatMap(hotspotsOf);
const LEVEL_SCRIPT = ["level_7_alcatraz.py", "alcatraz_parts.py"]
  .map((file) => resolve(ROOT, "tools/blender/levels", file)).filter(existsSync).map((path) => readFileSync(path, "utf8")).join("\n");
const PROP_SOURCES = ["alcatraz_level_props.tsx", "AlcatrazFinds.tsx"]
  .map((file) => readFileSync(resolve(ROOT, "src/scenes/loc7_alcatraz", file), "utf8")).join("\n");

/** Retired for the individual finds (docs/specs/alcatraz-finds-manifest.md, survey section 2). */
const RETIRED_HOTSPOTS = [
  "hotspot_7a_puzzle_24_radar_crossing", "hotspot_7a_dialogue_fail_radar_shoal", "hotspot_7a_dialogue_phone_cousins_finale",
  "hotspot_7b_item_citadel_hatch_key", "hotspot_7b_utility_powerhouse_relay",
  "hotspot_7c_1864_assay_plate", "hotspot_7c_octagonal_slug_casket", "hotspot_7c_dialogue_fail_citadel_flood_trap",
  "hotspot_7c_dialogue_phone_dad_citadel",
];
/** Both alcove hotspots sit behind the 3 m arch opening above the 0.8 m sill and have clear sight lines once open. */
const ALCOVE_HOTSPOTS = ["hotspot_7c_union_reserve_alcove", "hotspot_7c_clue_triad_treasury_manifest"];
const ROAD_NODES = ["node_7a_road_foot", "node_7a_road_l1", "node_7a_road_l2", "node_7a_road_l3", "node_7a_cellhouse_forecourt"];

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
const gateOpen = (progress: ProgressState, gate: StoryGate) => storyGateOpen(progress, gate);
const gateKey = ({ condition, retireWhen, requiredNodeIds, untilAcquired }: StoryGate) =>
  JSON.stringify({ condition, retireWhen, requiredNodeIds, untilAcquired });
const objectiveIs = (progress: ProgressState, nodeId: string) => deriveObjectives(progress)[0]?.nodeId === nodeId;
/** Hotspots sitting on a find: its item, its clue, or its painted close-up. */
const onFind = (id: string, find: AlcatrazFind) => hotspotsOf(find.zone).filter((hotspot) =>
  (hotspot.target.kind === "item" && hotspot.target.itemId === find.item)
  || (hotspot.target.kind === "clue" && hotspot.target.clueId === id)
  || (hotspot.target.kind === "exhibit" && hotspot.target.id === id));

// --------------------------------------------------------------------------- 1. manifest
describe("Alcatraz finds manifest", () => {
  it("declares zone, support, words and story gate for every find, story prop and painted card", () => {
    const problems: string[] = [];
    for (const [id, find] of Object.entries(FINDS)) {
      if (!ZONES[find.zone]) problems.push(`${id}: zone`);
      if (!find.support?.object || !find.support.kind) problems.push(`${id}: support`);
      if (!find.says?.trim()) problems.push(`${id}: says`);
      if (!find.gate) problems.push(`${id}: gate`);
      if (!(id in EVIDENCE_PLATES)) problems.push(`${id}: no painted close-up`);
    }
    for (const [id, entry] of Object.entries(ALCATRAZ_PROPS)) {
      if (!ZONES[entry.zone] || !entry.mesh || !entry.support?.object || !entry.says?.trim() || !entry.gate) problems.push(`${id}: incomplete`);
      if (!PROP_SOURCES.includes(`"${entry.mesh}"`)) problems.push(`${id}: no React mesh named ${entry.mesh}`);
    }
    for (const card of CARDS) {
      if (!card.support?.object || !card.says?.trim() || !card.gate || !card.size || !card.normal) problems.push(`${card.tile}: incomplete`);
      if (!(card.tile in alcatrazAtlas.tiles)) problems.push(`${card.tile}: not in the atlas`);
      if (card.find && !(card.find in FINDS)) problems.push(`${card.tile}: unknown find ${card.find}`);
      if (card.find && gateKey(card.gate) !== gateKey(FINDS[card.find]!.gate)) problems.push(`${card.tile}: gate differs from its find ${card.find}`);
    }
    expect(problems).toEqual([]);
  });

  it("names a real support: a level script object, a glb story node or an Alcatraz React prop", () => {
    const missing = [...Object.values(FINDS), ...Object.values(ALCATRAZ_PROPS), ...CARDS].map((entry) => entry.support).filter((support) =>
      support.on === "model" ? !(support.object in STORY_NODES)
        : support.on === "level" ? !LEVEL_SCRIPT.includes(`"${support.object}"`)
          : !PROP_SOURCES.includes(`"${support.object}"`));
    expect(missing).toEqual([]);
  });

  it("uses all 13 atlas tiles exactly once, the 400 A strip on Laptop and Ultra only", () => {
    expect(CARDS.map((card) => card.tile).sort()).toEqual(Object.keys(alcatrazAtlas.tiles).sort());
    expect(CARDS.filter((card) => !cardDrawnOn(card, "mobile")).map((card) => card.tile)).toEqual(["aux_diesel_strip"]);
    // A tile drawn at its card size keeps its pixel aspect (no stretched lettering).
    for (const card of CARDS) {
      const [w, h] = [alcatrazCardCorners(card)[0]!.distanceTo(alcatrazCardCorners(card)[1]!), alcatrazCardCorners(card)[0]!.distanceTo(alcatrazCardCorners(card)[2]!)];
      const [, , pw, ph] = alcatrazAtlas.tiles[card.tile].rect;
      expect(w / h, card.tile).toBeCloseTo(pw! / ph!, 3);
    }
  });

  it("registers both glb story nodes with the level, with hotspots that exist", () => {
    expect(LEVEL_VISIBILITY.level_7_alcatraz!.storyNodes).toBe(ALCATRAZ_STORY_NODES);
    expect(Object.keys(STORY_NODES).sort()).toEqual(["CitadelMoatPortcullis", "TreasuryAlcoveHoard"]);
    const ids = new Set(allHotspots.map((hotspot) => hotspot.hotspotId));
    for (const [name, spec] of Object.entries(STORY_NODES)) {
      expect(spec.description, name).toBeTruthy();
      for (const id of spec.hotspotIds) expect(ids.has(id), `${name} -> ${id}`).toBe(true);
    }
  });

  it("retires the nine redundant hotspots and the hatch key's world object", () => {
    const ids = new Set(Object.values(ZONE_SCENES).flatMap((scene) => scene?.hotspots.map((hotspot) => hotspot.hotspotId) ?? []));
    expect(RETIRED_HOTSPOTS.filter((id) => ids.has(id))).toEqual([]);
    expect(PROP_SOURCES).not.toMatch(/buildKeyRing|KEY_TRIANGLES|citadel-hatch-key/);
    expect(allHotspots.some((hotspot) => hotspot.target.kind === "item" && hotspot.target.itemId === "item_broadway_citadel_hatch_key")).toBe(false);
    // The curator drops it in the double-cross: the conversation hands it over.
    const grant = STORY_INDEX.nodesGrantingItem.get("item_broadway_citadel_hatch_key")!;
    expect(grant.map((node) => node.nodeId)).toEqual(["act5_broadway_confrontation_and_hatch"]);
  });

  it("converts the five room barks to exhibits on their objects", () => {
    const exhibits = Object.fromEntries(allHotspots.filter((hotspot) => hotspot.target.kind === "exhibit")
      .map((hotspot) => [hotspot.hotspotId, (hotspot.target as { id: string }).id]));
    expect(exhibits).toEqual({
      hotspot_7a_culprit_speedboats: "alcatraz_culprit_ribs",
      hotspot_7a_westinghouse_synchroscope: "alcatraz_synchroscope",
      hotspot_7a_citadel_conduit_plaque: "alcatraz_feeder_conduit_plaque",
      hotspot_7b_broadway_painted_stencil: "alcatraz_times_square_sign",
      hotspot_7c_triad_vault_door: "alcatraz_triad_door",
    });
  });

  it("titles the assay plate 1864, like its engraving and the clue (the docId stays for saves)", () => {
    const doc = STORY_INDEX.dag.nodes.length > 0 && readFileSync(resolve(ROOT, "src/data/scripts/documents/era-1854-1864-documents.ts"), "utf8");
    expect(doc).toContain('docId: "doc_1859_citadel_assay_displacement_plate",\n    title: "1864 Alcatraz Citadel Vault Plate: Archimedes Assay & 2:1 Triad Gear Ratio"');
  });
});

// --------------------------------------------------------------------------- 2. story timing
describe("Alcatraz story timing (nothing visible or clickable before the story reveals it)", () => {
  it("walks the whole story", () => {
    expect(WALK.length).toBeGreaterThan(70);
    expect(isCaseClosed(WALK.at(-1)!)).toBe(true);
  });

  it("never offers a hotspot on a find while the find is hidden", () => {
    const early: string[] = [];
    for (const [id, find] of Object.entries(FINDS)) {
      const hotspots = onFind(id, find);
      expect(hotspots.length, `${id} has no hotspot`).toBeGreaterThan(0);
      for (const hotspot of hotspots) {
        const at = WALK.findIndex((progress) => isHotspotEligible(progress, hotspot) && !gateOpen(progress, find.gate));
        if (at >= 0) early.push(`${hotspot.hotspotId} live before ${id} shows (step ${at})`);
      }
    }
    expect(early).toEqual([]);
  });

  it("never offers a hotspot on a glb story node while the node is hidden", () => {
    const early: string[] = [];
    for (const [name, spec] of Object.entries(STORY_NODES)) {
      for (const id of spec.hotspotIds) {
        const hotspot = allHotspots.find((candidate) => candidate.hotspotId === id)!;
        const at = WALK.findIndex((progress) => isHotspotEligible(progress, hotspot) && !gateOpen(progress, spec));
        if (at >= 0) early.push(`${id} live while ${name} is hidden (step ${at})`);
      }
    }
    expect(early).toEqual([]);
  });

  it("shows a pickup or inspection find only once its beat can start, and by the time it is the objective", () => {
    const problems: string[] = [];
    let beatsChecked = 0;
    for (const [id, find] of Object.entries(FINDS)) {
      const beats = [...(STORY_INDEX.nodesUnlockingClue.get(id as ClueId) ?? []),
        ...(find.item ? STORY_INDEX.nodesGrantingItem.get(find.item) ?? [] : [])]
        .filter((node) => node.kind === "physical_inspection" || node.kind === "item_pickup");
      for (const beat of beats) {
        beatsChecked += 1;
        const before = WALK.findIndex((progress) => gateOpen(progress, find.gate)
          && !beat.requiresNodeIds.every((nodeId) => progress.completedNodeIds.includes(nodeId)));
        if (before >= 0) problems.push(`${id} shows at step ${before}, before ${beat.nodeId} can start`);
        const due = WALK.findIndex((progress) => objectiveIs(progress, beat.nodeId));
        if (due < 0 || !gateOpen(WALK[due]!, find.gate)) problems.push(`${id} hidden when ${beat.nodeId} is the objective`);
      }
    }
    expect(problems).toEqual([]);
    // The dock fuse, the slugs and the assay plate are all checked against their beats.
    expect(beatsChecked).toBeGreaterThanOrEqual(3);
  });

  it("shows every find, story prop and card at some point of the story", () => {
    const never = [...Object.entries(FINDS).map(([id, find]) => [id, find.gate] as const),
      ...Object.entries(ALCATRAZ_PROPS).map(([id, entry]) => [id, entry.gate] as const),
      ...CARDS.map((card) => [`${card.zone} ${card.tile}`, card.gate] as const)]
      .filter(([, gate]) => !WALK.some((progress) => gateOpen(progress, gate))).map(([id]) => id);
    expect(never).toEqual([]);
  });

  it("hides both story nodes at the start, shows each when the citadel needs it, and lifts the portcullis with the vault", () => {
    for (const [name, spec] of Object.entries(STORY_NODES)) {
      expect(gateOpen(WALK[0]!, spec), `${name} open at the start`).toBe(false);
      expect(WALK.some((progress) => gateOpen(progress, spec)), `${name} never shows`).toBe(true);
    }
    const hatch = WALK.findIndex((progress) => progress.flags.includes(HATCH_FLAG as never));
    const vault = WALK.findIndex((progress) => progress.flags.includes(VAULT_FLAG as never));
    expect(hatch).toBeGreaterThan(0);
    expect(vault).toBeGreaterThan(hatch);
    expect(WALK.slice(hatch, vault).every((progress) => gateOpen(progress, STORY_NODES.CitadelMoatPortcullis!))).toBe(true);
    expect(WALK.slice(vault).some((progress) => gateOpen(progress, STORY_NODES.CitadelMoatPortcullis!))).toBe(false);
    expect(WALK.slice(0, vault).some((progress) => gateOpen(progress, STORY_NODES.TreasuryAlcoveHoard!))).toBe(false);
    expect(WALK.slice(vault).every((progress) => gateOpen(progress, STORY_NODES.TreasuryAlcoveHoard!))).toBe(true);
  });

  it("leaves the 400 A fuse on the dock timbers after the crossing until it is picked up, then seats it once powered", () => {
    const crossed = WALK.findIndex((progress) => progress.completedNodeIds.includes("act5_puzzle_24_midnight_radar_crossing"));
    expect(crossed).toBeGreaterThan(0);
    const arrived = WALK[crossed]!;
    expect(arrived.inventory).not.toContain("item_powerhouse_synchroscope_fuse");
    expect(objectiveIs(arrived, DOCK_FUSE_NODE)).toBe(true);
    expect(gateOpen(arrived, ALCATRAZ_PROPS.dropped_fuse!.gate)).toBe(true);
    const fuse = hotspotsOf("7a").find((hotspot) => hotspot.hotspotId === "hotspot_7a_item_synchroscope_fuse")!;
    expect(isHotspotEligible(arrived, fuse)).toBe(true);
    const powered = WALK.findIndex((progress) => progress.flags.includes("solved_puzzle_06_alcatraz_powerhouse" as never));
    for (const progress of WALK.slice(powered)) {
      expect(gateOpen(progress, ALCATRAZ_PROPS.seated_fuse!.gate)).toBe(true);
      expect(gateOpen(progress, ALCATRAZ_PROPS.dropped_fuse!.gate)).toBe(false);
    }
    // Puzzle 06 needs the fuse beat: no switchboard before the fuse is in hand.
    expect(STORY_INDEX.nodesById.get("act5_puzzle_06_alcatraz_powerhouse")!.requiresNodeIds).toContain(DOCK_FUSE_NODE);
  });

  it("credits saves made before the fuse split (fuse already held, or already seated) with the dock beat", () => {
    const end = WALK.at(-1)!;
    const old = { ...end, completedNodeIds: end.completedNodeIds.filter((id) => id !== DOCK_FUSE_NODE), timeOfDay: "day" as const };
    expect(reconcileProgress(old).progress.completedNodeIds).toContain(DOCK_FUSE_NODE);
    // A save made on the dock right after the old crossing, which handed the fuse over.
    const crossed = WALK.find((progress) => progress.completedNodeIds.includes("act5_puzzle_24_midnight_radar_crossing"))!;
    const docked = { ...crossed, inventory: [...crossed.inventory, "item_powerhouse_synchroscope_fuse" as const],
      acquiredItemIds: [...crossed.acquiredItemIds, "item_powerhouse_synchroscope_fuse" as const] };
    const reconciled = reconcileProgress(docked).progress;
    expect(reconciled.completedNodeIds).toContain(DOCK_FUSE_NODE);
    expect(isNodeAvailable(reconciled, STORY_INDEX.nodesById.get("act5_puzzle_06_alcatraz_powerhouse")!)).toBe(true);
  });

  it("keeps the snatched Sentinel Ring out of the satchel until it is recovered, without touching the story's item checks", () => {
    const ring = "item_artifact_sentinel_ring";
    const snatched = WALK.filter((progress) => isItemSnatched(progress, ring));
    expect(snatched.length).toBeGreaterThan(0);
    for (const progress of snatched) {
      expect(progress.inventory).toContain(ring);
      expect(progress.acquiredItemIds).toContain(ring);
      expect(visibleInventory(progress)).not.toContain(ring);
      expect(visibleInventory(progress)).toEqual(progress.inventory.filter((id) => id !== ring));
    }
    const recovered = WALK.findIndex((progress) => progress.flags.includes("recovered_snatched_sentinel_ring" as never));
    expect(recovered).toBeGreaterThan(0);
    for (const progress of WALK.slice(recovered).filter((state) => state.inventory.includes(ring))) {
      expect(visibleInventory(progress)).toContain(ring);
    }
    // The crossing and the vault still require the ring as held (DAG unchanged).
    for (const nodeId of ["act5_puzzle_24_midnight_radar_crossing", "act5_puzzle_13_assay_triad_vault_finale"]) {
      expect(STORY_INDEX.nodesById.get(nodeId)!.requiresItems).toContain(ring);
      expect(WALK.some((progress) => progress.completedNodeIds.includes(nodeId)), nodeId).toBe(true);
    }
    // Before the snatch, nothing is hidden.
    const first = WALK.find((progress) => progress.inventory.includes(ring) && !isItemSnatched(progress, ring));
    if (first) expect(visibleInventory(first)).toBe(first.inventory);
  });
});

// --------------------------------------------------------------------------- plates
describe("Alcatraz painted close-ups", () => {
  const ALCATRAZ_CLUES = (Object.keys(CANONICAL_CLUES) as ClueId[]).filter((id) => CANONICAL_CLUES[id].sourceZoneId?.startsWith("zone_7"));

  it("wires ten plates: the two Alcatraz clues, three pickups and five exhibits, each with art on disk", () => {
    const ids = Object.keys(ALCATRAZ_EVIDENCE_PLATES) as EvidenceId[];
    expect(ids).toHaveLength(10);
    expect(ALCATRAZ_CLUES.sort()).toEqual(ids.filter((id) => id.startsWith("clue_")).sort());
    for (const id of ids) {
      expect(evidenceFor(id), id).toBe(id);
      expect(existsSync(resolve(ROOT, "public", evidenceImage(id).replace(/^\//, ""))), id).toBe(true);
      // Character names only through tokens (the 1864 colonel's given name is part of the recorded take, not a cast name).
      expect(EVIDENCE_PLATES[id].caption, id).not.toMatch(/Hawthorne|Eleanor|Tessa|Sterling|Mira|Dante|Castellano|Otis|Nancy/);
    }
  });

  it("makes both Alcatraz clues rereadable once found", () => {
    const end = WALK.at(-1)!;
    for (const id of ALCATRAZ_CLUES) expect(isRereadableClue(end, id), id).toBe(true);
  });
});

// --------------------------------------------------------------------------- 3. geometry
const MAX_FLOAT = 0.012;
const MAX_SINK = 0.004;
const RAY_START = 0.02;
const RAY_REACH = 0.25;
const GLB = resolve(ROOT, "public", alcatrazMarkers.glb.replace(/^\/+/, ""));
const zoneMatrix = (zone: AlcatrazFindZone) => {
  const origin = markers.zones.find((entry) => entry.zoneId === ZONES[zone])!.origin;
  return new Matrix4().compose(new Vector3(...origin.position), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0),
    (origin.yawQuarterTurns ?? 0) * Math.PI / 2), new Vector3(1, 1, 1));
};
const TIERS = ["mobile", "laptop", "ultra"] as const;

describe.skipIf(!existsSync(GLB))("Alcatraz painted cards and props sit on real geometry", () => {
  let level: Mesh[] = [];
  let nodeNames: readonly string[] = [];
  beforeAll(async () => {
    const loaded = await loadLevelMeshes(GLB);
    level = [...loaded.meshes];
    nodeNames = loaded.nodeNames;
  });

  it("exports both story nodes in the glb and no longer the Broadway relay stand-in", () => {
    expect(Object.keys(STORY_NODES).filter((name) => !nodeNames.includes(name))).toEqual([]);
    expect(nodeNames).not.toContain("PZLSTAND_hotspot_7b_utility_powerhouse_relay");
  });

  it.each(TIERS)("%s: every card's centre and corners within 12 mm above or 4 mm into a parallel support, no overhang", (tier) => {
    const laptopOnly = new Set<string>(alcatrazMarkers.tierNodes.laptopOnly);
    const ultraOnly = new Set<string>(alcatrazMarkers.tierNodes.ultraOnly);
    // The React door disc, closed, in level space (the relief rides on it).
    const disc = partsToMeshes("triad-door-disc", buildDoorDisc(), zoneMatrix("7c").multiply(new Matrix4().makeTranslation(0, 0, DOOR_GROUP_Z)));
    const failures: string[] = [];
    for (const card of CARDS.filter((entry) => cardDrawnOn(entry, tier))) {
      // Probe in the first story state that shows the card, with that state's story nodes.
      const state = WALK.find((progress) => gateOpen(progress, card.gate)) ?? WALK[0]!;
      const hidden = new Set(Object.entries(STORY_NODES).filter(([, spec]) => !gateOpen(state, spec)).map(([name]) => name));
      const meshes = [...level.filter((mesh) => !hidden.has(mesh.name)
        && !(tier === "mobile" && laptopOnly.has(mesh.name)) && !(tier !== "ultra" && ultraOnly.has(mesh.name))), ...disc];
      const toLevel = zoneMatrix(card.zone);
      const normal = alcatrazCardNormal(card).applyQuaternion(new Quaternion().setFromRotationMatrix(toLevel));
      const points = [...alcatrazCardCorners(card), alcatrazCardCentre(card)].map((point) => point.applyMatrix4(toLevel));
      const problems: string[] = [];
      const ray = new Raycaster();
      points.forEach((point, i) => {
        const where = i === points.length - 1 ? "centre" : `corner ${i + 1}`;
        ray.set(point.clone().addScaledVector(normal, RAY_START), normal.clone().negate());
        ray.far = RAY_START + RAY_REACH;
        const hit: Intersection | undefined = ray.intersectObjects(meshes, false)[0];
        if (!hit) { problems.push(`${where}: nothing under it`); return; }
        const gap = hit.distance - RAY_START;
        if (gap > MAX_FLOAT) problems.push(`${where}: floats ${(gap * 1000).toFixed(1)} mm off ${hit.object.name}`);
        if (gap < -MAX_SINK) problems.push(`${where}: sunk ${(-gap * 1000).toFixed(1)} mm into ${hit.object.name}`);
        if (hit.face && Math.abs(hit.face.normal.clone().transformDirection(hit.object.matrixWorld).dot(normal)) < 0.9) problems.push(`${where}: surface at an angle (${hit.object.name})`);
        if (card.support.on === "model" && hit.object.name !== card.support.object) problems.push(`${where}: on ${hit.object.name}, not ${card.support.object}`);
        if (card.support.on === "prop" && hit.object.name !== card.support.object) problems.push(`${where}: on ${hit.object.name}, not the ${card.support.object} prop`);
        if (card.tile === "assay_plate" && !/^STATIC_vault_.*brass/.test(hit.object.name)) problems.push(`${where}: on ${hit.object.name}, not the assay brass plate`);
      });
      if (problems.length) failures.push(`${card.zone} ${card.tile}: ${problems.join("; ")}`);
    }
    expect(failures).toEqual([]);
  });

  it("rests the dropped fuse's ferrules on the dock timber cap and the seated fuse in front of its porcelain base", () => {
    const ray = new Raycaster();
    const toLevel = zoneMatrix("7a");
    const { position, rotation } = FUSE_POSES.dropped;
    for (const dx of [-0.2, 0.2]) {
      // Ferrule (radius 0.082) lowest point, in level space.
      const local = new Vector3(dx, -0.082, 0).applyAxisAngle(new Vector3(0, 1, 0), rotation[1]).add(new Vector3(...position));
      ray.set(local.clone().applyMatrix4(toLevel).add(new Vector3(0, 0.05, 0)), new Vector3(0, -1, 0));
      ray.far = 0.2;
      const hit = ray.intersectObjects(level, false)[0];
      expect(hit, `ferrule ${dx}`).toBeDefined();
      expect(Math.abs(hit!.distance - 0.05), `ferrule ${dx} gap`).toBeLessThan(0.003);
    }
    // Barrel radius 0.075 at z 5.12: its back stays clear of the porcelain base (front at z 5.20).
    expect(FUSE_POSES.seated.position[2] + 0.075).toBeLessThanOrEqual(5.20);
    expect(FUSE_POSES.seated.position).toEqual([-2.2, 1.35, 5.12]);
  });

  it("seats seven slugs in the cradle pockets without overlap and lays the counterfeit flat on the table", () => {
    expect(SEATED_SLUGS.pockets.map((p) => p[0])).toEqual([-2.1125, -2.025, -1.9375, -1.85, -1.7625, -1.675, -1.5875].map((x) => expect.closeTo(x, 9)));
    expect(SEATED_SLUGS.pockets.every(([, y, z]) => y === 1.15 && z === 2.72)).toBe(true);
    // An octagon of circumradius 0.045 turned pi/8 is 0.0831 m across its flats along x: under the 0.0875 pitch.
    expect(2 * 0.045 * Math.cos(Math.PI / 8)).toBeLessThan(0.0875);
    const ray = new Raycaster();
    ray.set(new Vector3(...SEATED_SLUGS.counterfeit).add(new Vector3(0, 0.05, 0)).applyMatrix4(zoneMatrix("7c")), new Vector3(0, -1, 0));
    ray.far = 0.2;
    const hit = ray.intersectObjects(level, false)[0]!;
    // Slug centre 1 cm above its underside: the table top is 0.06 m below the ray start.
    expect(hit.distance).toBeCloseTo(0.06, 2);
    // The casket in front of the cradle stays low enough that every seated slug can be seen over it,
    // from the Classic table shot and from a stance at the table's front edge.
    const casket = partsToMeshes("casket", [...buildCasket(), ...buildCasketBands()], new Matrix4().compose(
      new Vector3(...CASKET.position), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), CASKET.yaw), new Vector3(1, 1, 1)));
    const shot = ZONE_SCENES[ZONES["7c"]]!.cameraNodes.find((node) => node.nodeId === "node_7c_assay_balance_table")!.position;
    const tableShot = new Vector3(...shot).applyMatrix4(zoneMatrix("7c").invert());
    const hidden: string[] = [];
    for (const eye of [tableShot, new Vector3(-1.85, 1.62, 1.0)]) {
      for (const pocket of SEATED_SLUGS.pockets) {
        const top = new Vector3(pocket[0], pocket[1] + 0.01, pocket[2]);
        const look = new Raycaster(eye, top.clone().sub(eye).normalize(), 0, eye.distanceTo(top));
        if (look.intersectObjects(casket, false).length) hidden.push(`${pocket[0].toFixed(3)} from ${eye.toArray().map((v) => v.toFixed(2))}`);
      }
    }
    expect(hidden).toEqual([]);
  });

  it("throws the seven bolts across the door rim and draws them 0.12 m in once the vault opens", () => {
    const radius = (parts: ReturnType<typeof buildDoorBolts>) => parts.map((part) => Math.hypot(part.position![0], part.position![1] - 2.8));
    const thrown = buildDoorBolts(false), drawn = buildDoorBolts(true);
    expect(thrown).toHaveLength(7);
    for (const r of radius(thrown)) expect(r + 0.25).toBeGreaterThan(2.5);  // outer end past the 2.5 m disc into the frame
    for (const r of radius(drawn)) expect(r + 0.25).toBeLessThanOrEqual(2.5);
    expect(radius(thrown)[0]! - radius(drawn)[0]!).toBeCloseTo(BOLT_THROW, 9);
    for (const part of [...thrown, ...drawn]) part.geometry.dispose();
  });

  it("brims the cistern under the gallery floor and sheets the floor round the table until the sluices open", () => {
    expect(CITADEL_WATER.raisedY).toBeGreaterThan(CITADEL_WATER.y);
    expect(CITADEL_WATER.raisedY).toBeLessThan(0);
    const flooded = buildCitadelWaterGeometry(true), drained = buildCitadelWaterGeometry(false);
    const bounds = (geometry: typeof flooded) => new Box3().setFromBufferAttribute(geometry.getAttribute("position") as never);
    expect(bounds(flooded).max.y).toBeCloseTo(0.02, 6);
    expect(bounds(drained).max.y).toBeCloseTo(CITADEL_WATER.y, 6);
    // The sheet covers legacy x -3.8..-0.9, z 0.6..3.2.
    const { position, size } = CITADEL_WATER.sheet;
    expect([position[0] - size[0] / 2, position[0] + size[0] / 2, position[2] - size[1] / 2, position[2] + size[1] / 2])
      .toEqual([-3.8, -0.9, 0.6, 3.2].map((v) => expect.closeTo(v, 9)));
    flooded.dispose();
    drained.dispose();
  });

  it("keeps every hotspot marker at least 15 mm outside every collider", () => {
    const close: string[] = [];
    for (const zoneId of Object.values(ZONES)) {
      for (const hotspot of ZONE_SCENES[zoneId]!.hotspots) {
        if (!hotspot.markerPosition) continue;
        const [x, y, z] = hotspot.markerPosition;
        for (const solid of markers.nav.solids) {
          const dx = Math.max(solid.min[0] - x, 0, x - solid.max[0]);
          const dy = Math.max(solid.min[1] - y, 0, y - solid.max[1]);
          const dz = Math.max(solid.min[2] - z, 0, z - solid.max[2]);
          if (Math.hypot(dx, dy, dz) < 0.015) close.push(`${hotspot.hotspotId} within 15 mm of ${solid.id}`);
        }
      }
    }
    expect(close).toEqual([]);
  });
});

// --------------------------------------------------------------------------- GPU
describe("Alcatraz props within the zone budgets", () => {
  it("draws both lighthouse beams in one geometry and keeps 7a Mobile props at the same 11 draws", () => {
    const beam = buildLighthouseBeamGeometry(18);
    expect(beam.getAttribute("color")).toBeDefined();
    expect((beam.index?.count ?? beam.getAttribute("position").count) / 3).toBe(BEAM_TRIANGLES);
    beam.dispose();
    // Fuse 2, pilot lamps, pointer, panorama, beam, cards: the beam merge pays for the cards.
    expect(powerhousePropsGpu.mobile.nonInstancedDrawCalls).toBe(7);
    expect(alcatrazCardsGpu("7a").mobile.nonInstancedDrawCalls).toBe(1);
    expect(cellhousePropsGpu.mobile.nonInstancedDrawCalls).toBe(3);
    // Door (disc + bezels, studs + seated rings, bolts, relief), water, casket box, bands, slugs, cards.
    expect(citadelVaultPropsGpu.mobile.nonInstancedDrawCalls).toBe(9);
    expect(citadelVaultPropsGpu.mobile.pointLights).toEqual([]);
  });
});

// --------------------------------------------------------------------------- 4. reach
const IDLE: NavFrameInput = { walk: { forward: 0, strafe: 0 }, brisk: false, lookDelta: { yaw: 0, pitch: 0 } };

describe("Alcatraz hotspots: reachable in Classic and Free-Roam", () => {
  const nav = levelNavigation(markers, markers.zones[0]!.spawn.position, new Set(markers.doors.map((door) => door.doorId)));
  const compiled = compileCollisionWorld(nav.bounds, nav.geometry);
  if (!compiled.ok) throw new Error(compiled.reason);
  const world = compiled.value;

  it.each(Object.values(ZONES))("%s: every hotspot from some Classic shot; only the hatch transition on the legacy fallback", (zoneId) => {
    const zone = ZONE_SCENES[zoneId]!;
    const controller = new DualNavController({ zone, embeddedNodePolicy: "trust-authored-shot" });
    // The hatch transition sits on the floor grate inside the hatch door's solid; it keeps its legacy Classic interaction.
    const fallback = zoneId === ZONES["7b"] ? ["hotspot_7b_transition_brick_citadel_vault"] : [];
    expect([...controller.classicSightLineFallbackHotspotIds].sort()).toEqual([...fallback].sort());
    const seen = new Set<string>(fallback);
    for (const node of zone.cameraNodes) {
      for (let quarterTurns = 0; quarterTurns < 4; quarterTurns++) {
        for (const pitch of [0, ...node.panBounds.pitch]) {
          if (!controller.restore({ zoneId, mode: "classic", nodeId: node.nodeId, pan: { yaw: 0, pitch }, quarterTurns, yaw: 0, pitch: 0 }).ok) continue;
          for (const entry of controller.visibleHotspots()) seen.add(entry.hotspot.hotspotId);
        }
      }
    }
    expect(zone.hotspots.map((hotspot) => hotspot.hotspotId).filter((id) => !seen.has(id))).toEqual([]);
    expect(zone.hotspots.filter((hotspot) => LEGACY_CLASSIC_HOTSPOTS.has(hotspot.hotspotId) && !fallback.includes(hotspot.hotspotId))
      .map((hotspot) => hotspot.hotspotId)).toEqual([]);
  });

  it.each(Object.values(ZONES))("%s: every hotspot from some Free-Roam stance within its radius", (zoneId) => {
    const zone = ZONE_SCENES[zoneId]!;
    const controller = new DualNavController({ zone, initialMode: "free" });
    const unreachable: string[] = [];
    for (const hotspot of zone.hotspots) {
      const [hx, hy, hz] = hotspot.position;
      const radius = hotspot.interactionRadiusMeters;
      let reached = false;
      for (let dx = -radius; dx <= radius && !reached; dx += 0.25) {
        for (let dz = -radius; dz <= radius && !reached; dz += 0.25) {
          if (Math.hypot(dx, dz) > radius) continue;
          const support = markers.nav.supports.filter((entry) => hx + dx >= entry.minXZ[0] && hx + dx <= entry.maxXZ[0]
            && hz + dz >= entry.minXZ[1] && hz + dz <= entry.maxXZ[1] && entry.y <= hy + 0.6 && entry.y >= hy - 3.2)
            .sort((a, b) => b.y - a.y)[0];
          if (!support) continue;
          const feet = new Vector3(hx + dx, support.y + DEFAULT_CAPSULE.skin, hz + dz);
          if (!isFeetValid(world, feet)) continue;
          const yaw = Math.atan2(-(hx - feet.x), -(hz - feet.z));
          if (!controller.restore({ ...controller.snapshot(), zoneId, mode: "free", feet: feet.toArray(), yaw, pitch: 0 }).ok) continue;
          reached = controller.nearbyHotspots().some((entry) => entry.hotspot.hotspotId === hotspot.hotspotId);
        }
      }
      if (!reached) unreachable.push(hotspot.hotspotId);
    }
    expect(unreachable).toEqual([]);
  });

  it("keeps a clear sight line through the treasury arch opening to both alcove hotspots", () => {
    const alcove = ZONE_SCENES[ZONES["7c"]]!;
    const eye = new Vector3(...alcove.cameraNodes.find((node) => node.nodeId === "node_7c_treasury_sanctum_alcove")!.position);
    for (const id of ALCOVE_HOTSPOTS) {
      const hotspot = alcove.hotspots.find((entry) => entry.hotspotId === id)!;
      expect(hotspot.facing, id).toBeDefined();
      expect(sightLineBlockers(world, eye, new Vector3(...hotspot.markerPosition!)), id).toEqual([]);
    }
  });

  it("walks the island road in Classic from the guard walk to the cellhouse forecourt and back, and drops to Free-Roam on each landing", () => {
    const zone = ZONE_SCENES[ZONES["7a"]]!;
    const chain = ["node_7a_cliff_guard_walk", ...ROAD_NODES];
    const controller = new DualNavController({ zone, embeddedNodePolicy: "disable", startNodeId: chain[0]! });
    const step = (from: string, to: string) => {
      expect(controller.restore({ zoneId: zone.zoneId, mode: "classic", nodeId: from, pan: { yaw: 0, pitch: 0 }, yaw: 0, pitch: 0 }).ok, from).toBe(true);
      expect(controller.goToNode(to).ok, `${from} -> ${to}`).toBe(true);
      for (let i = 0; i < 4000 && controller.state === "transition"; i++) controller.update(1 / 60, IDLE);
      expect(controller.currentNodeId, `${from} -> ${to}`).toBe(to);
    };
    for (let i = 0; i + 1 < chain.length; i++) step(chain[i]!, chain[i + 1]!);
    for (let i = chain.length - 1; i > 0; i--) step(chain[i]!, chain[i - 1]!);
    for (const nodeId of ROAD_NODES) {
      const node = zone.cameraNodes.find((entry) => entry.nodeId === nodeId)!;
      const drop = new DualNavController({ zone, startNodeId: nodeId });
      expect(drop.toggleMode().ok, nodeId).toBe(true);
      for (let i = 0; i < 600; i++) drop.update(1 / 60, IDLE);
      const feet = drop.capsuleState!.feet;
      expect(isFeetValid(drop.collisionWorld!, feet), nodeId).toBe(true);
      expect(Math.hypot(feet.x - node.position[0], feet.z - node.position[2]), nodeId).toBeLessThanOrEqual(1);
    }
    // The cellhouse door is framed from the forecourt (no legacy Classic interaction).
    expect(LEGACY_CLASSIC_HOTSPOTS.has("hotspot_7a_transition_cellhouse_broadway")).toBe(false);
  });
});

// --------------------------------------------------------------------------- 5. staging
let checkpointStates: readonly { readonly label: string; readonly progress: ProgressState }[] = [];
beforeAll(() => {
  checkpointStates = buildCheckpoints(new Date("2026-01-01T00:00:00Z")).map(({ fileName, record }) => ({ label: fileName, progress: record.progress }));
}, 120_000);

describe("Alcatraz staging: who is drawn where (the Broadway founder fix)", () => {
  const BROADWAY = ZONES["7b"];
  const HATCH_LOCK = [-31.4, -64.32] as const;

  it("T-STAGE-1: during the double-cross the founder stands in Cell 14-D carrying the talk, the curator at the grate", () => {
    const due = WALK.filter((progress) => objectiveIs(progress, "act5_broadway_confrontation_and_hatch"));
    expect(due.length).toBeGreaterThan(0);
    for (const progress of due) {
      const staged = stageCharacters(BROADWAY, progress, "mobile");
      const founder = staged.find((entry) => entry.characterId === "suspect_palace");
      expect(founder, "founder staged on Broadway").toBeDefined();
      const [x, y, z] = founder!.position;
      expect(x).toBeGreaterThanOrEqual(-37.85);
      expect(x).toBeLessThanOrEqual(-35.21);
      expect(z).toBeGreaterThanOrEqual(-64.30);
      expect(z).toBeLessThanOrEqual(-62.70);
      expect(y).toBeCloseTo(9.0, 6);
      expect(founder!.hotspotId).toBe("hotspot_7b_dialogue_broadway_double_cross");
      const curator = staged.find((entry) => entry.characterId === "suspect_presidio");
      expect(curator, "curator staged on Broadway").toBeDefined();
      expect(Math.hypot(curator!.position[0] - HATCH_LOCK[0], curator!.position[2] - HATCH_LOCK[1])).toBeLessThanOrEqual(1.0);
    }
    // After the hatch opens she waits in the same cell ("Hold tight", act5_broadway_013), silent.
    const after = WALK.find((progress) => progress.flags.includes("rescued_mira_from_casemate" as never) && !progress.flags.includes(VAULT_FLAG as never))!;
    const waiting = stageCharacters(BROADWAY, after, "mobile").find((entry) => entry.characterId === "suspect_palace");
    expect(waiting?.position[0]).toBeCloseTo(-35.70, 6);
    expect(waiting?.hotspotId).toBeUndefined();
  });

  it("T-STAGE-2: the founder is never present in the citadel (no casemate post)", () => {
    for (const progress of [...WALK, ...checkpointStates.map((state) => state.progress)]) {
      expect(charactersPresent(ZONES["7c"], progress).map((post) => post.characterId)).not.toContain("suspect_palace");
    }
    expect(CHARACTER_POSTS.some((post) => post.zoneId === ZONES["7c"] && post.characterId === "suspect_palace")).toBe(false);
  });

  it("T-STAGE-3: every staged figure in every checkpoint stands inside its own zone's volumes", () => {
    const wrong: string[] = [];
    const zones = [...new Set(CHARACTER_POSTS.map((post) => post.zoneId))];
    for (const { label, progress } of checkpointStates) {
      for (const zoneId of zones) {
        const host = levelForZone(zoneId);
        if (!host) continue;
        for (const figure of stageCharacters(zoneId, progress, "ultra")) {
          const lifted: [number, number, number] = [figure.position[0], figure.position[1] + 0.9, figure.position[2]];
          const inside = zoneAt(host.markers as LevelMarkers<ZoneId>, lifted);
          if (inside !== zoneId) wrong.push(`${label}: ${figure.characterId} staged for ${zoneId} stands in ${inside ?? "no zone"}`);
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  /** Older shots elsewhere with the same fault (outside this lane; pinned so no new one slips in). */
  const KNOWN_ELSEWHERE = [
    "B2 grate-slam: hooded_slicker 0.00 m from node_4b_magazine_iron_grate",
    "S7 hazard: suspect_wharf 0.00 m from node_3d_office_threshold",
  ];

  it("T-STAGE-4: no cinematic shot stands a figure on its own camera", () => {
    const atCamera: string[] = [];
    const progress = createInitialProgress("amateur");
    for (const cinematic of CINEMATICS) {
      for (const shot of cinematic.shots) {
        if (shot.kind !== "ENGINE" || !shot.standees?.length) continue;
        const camera = ZONE_SCENES[shot.zoneId]?.cameraNodes.find((node) => node.nodeId === shot.cameraNode);
        if (!camera) continue;
        const cast = new Set(shot.standees.map((cue) => cue.characterId));
        for (const figure of stageCharacters(shot.zoneId, progress, "ultra", shot.standees).filter((entry) => cast.has(entry.characterId))) {
          const d = Math.hypot(figure.position[0] - camera.position[0], figure.position[2] - camera.position[2]);
          if (d < 0.5) atCamera.push(`${cinematic.id} ${shot.id}: ${figure.characterId} ${d.toFixed(2)} m from ${shot.cameraNode}`);
        }
      }
    }
    expect(atCamera).toEqual(KNOWN_ELSEWHERE);
    expect(atCamera.filter((entry) => /^(C10|S4|A4)\b/.test(entry) || entry.includes("node_7"))).toEqual([]);
    // C10's rescue shot looks back from the moat bridge at the stair landing.
    const rescue = CINEMATICS.find((entry) => entry.id === "C10")!.shots.find((shot) => shot.id === "ranger-rescue")!;
    expect(rescue).toMatchObject({ cameraNode: "node_7c_dry_moat_bridge", yawDeg: 180 });
    const bridge = ZONE_SCENES[ZONES["7c"]]!.cameraNodes.find((node) => node.nodeId === "node_7c_dry_moat_bridge")!;
    expect(bridge.panBounds.yaw[1]).toBeGreaterThanOrEqual(Math.PI);
    const bolts = CINEMATICS.find((entry) => entry.id === "C10")!.shots.flatMap((shot) => ("propCues" in shot ? shot.propCues ?? [] : []))
      .find((cue) => cue.action === "bolts_retract");
    expect(bolts?.prop).toBe("prop-triad_vault_bolts");
  });

  it("puts the curator by the assay table in the citadel showdown", () => {
    const showdown = WALK.find((progress) => progress.flags.includes("confronted_tessa_at_citadel" as never) && !progress.flags.includes(VAULT_FLAG as never))!;
    const curator = stageCharacters(ZONES["7c"], showdown, "mobile").find((entry) => entry.characterId === "suspect_presidio")!;
    expect(curator.position[0]).toBeCloseTo(-28.55, 6);
    expect(curator.position[2]).toBeCloseTo(-82.95, 6);
    expect(curator.hotspotId).toBe("hotspot_7c_dialogue_citadel_vault_showdown");
  });
});
