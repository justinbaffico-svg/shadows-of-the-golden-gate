import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { CircleGeometry, Matrix4, Quaternion, Raycaster, Vector3, type Intersection, type Mesh } from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { CANONICAL_CLUES, type ClueId } from "../src/contracts/clues.js";
import { CANONICAL_ITEMS, type ItemId } from "../src/contracts/items.js";
import { CANONICAL_PUZZLES } from "../src/contracts/puzzles.js";
import type { ZoneId } from "../src/contracts/zones.js";
import { EVIDENCE_PLATES, evidenceFor, evidenceImage, type EvidenceId } from "../src/data/examine/evidence.js";
import { CLIFF_1907_EVIDENCE_PLATES } from "../src/data/examine/plates-cliff-house-1907.js";
import cliff1907Atlas from "../src/data/finds/cliff-house-1907-atlas.json";
import {
  CLIFF_1907_STORY_NODES, COLLECT_BRUSHES_NODE, ENTER_1907_NODE, EXIT_1907_NODE, PUZZLE_04_NODE, PUZZLE_11_NODE, TAKE_LENS_NODE,
  TAKE_RING_NODE, type Cliff1907FindZone, type Cliff1907StoryNodeSpec,
} from "../src/data/finds/cliff-house-1907.js";
import { DualNavController } from "../src/engine/camera/DualNavController.js";
import { LEGACY_CLASSIC_HOTSPOTS } from "../src/engine/camera/legacy-classic-hotspots.js";
import { DEFAULT_CAPSULE } from "../src/engine/collision/types.js";
import { compileCollisionWorld, isFeetValid } from "../src/engine/collision/world.js";
import cliffMarkers from "../src/levels/data/level_5b_cliff_house_1907.markers.json";
import { levelNavigation } from "../src/levels/navigation.js";
import { LEVELS, LEVEL_VISIBILITY } from "../src/levels/registry.js";
import type { LevelMarkers } from "../src/levels/types.js";
import { PUZZLE_PRESENTATION } from "../src/puzzles/presentation/presentation-data.js";
import { ZONE_SCENES } from "../src/scenes/index.js";
import {
  CLIFF_1907_CARDS, CLIFF_1907_FINDS, CUTTER_FLASH_SPOT, cardCentre, cardNormal, cliff1907CardCorners, type Cliff1907Card, type Cliff1907Find,
} from "../src/scenes/loc5_cliff_house/Cliff1907Finds.js";
import {
  ORACLE_1907_APRON_GATE, ORACLE_1907_CAM_TEETH, ORACLE_1907_POSITION, buildOracle1907Batches,
} from "../src/scenes/loc5_cliff_house/kit_1907_gingerbread.js";
import { seaCliffRingParts } from "../src/scenes/loc5_cliff_house/zone_5b2_1907_camera_obscura.js";
import { westonGaugeParts } from "../src/scenes/loc5_cliff_house/zone_5b3_1907_edison_dynamo.js";
import type { HotspotAnchor3D, StoryGate } from "../src/scenes/types.js";
import { createGameStore } from "../src/state/game-store.js";
import { isHotspotEligible, isRereadableClue, storyGateOpen } from "../src/state/hotspots.js";
import { advancePlaytestObjective } from "../src/state/playtest-cases.js";
import {
  activeIsolationRegion, applyEffect, createInitialProgress, deriveObjectives, enterZone, isCaseClosed, reconcileProgress, type ProgressState,
} from "../src/state/progression.js";
import { createMemorySaveStorage, writeSave } from "../src/state/save.js";
import { STORY_INDEX } from "../src/state/story-data.js";
import { loadLevelMeshes, partsToMeshes } from "./support/level-geometry.js";

/**
 * Round 5 find standard for the 1907 Cliff House (docs/specs/cliff-house-1907-finds-manifest.md), the
 * Hawthorne / Wharf checks plus the 1907 lane's own (survey section 8, Lane 2):
 *  1. Manifest: every find and card names its zone, support, words and gate; every story node is in
 *     the glb, registered with the level and names real hotspots; all 22 atlas tiles are used.
 *  2. Story walk: nothing is live or visible before the story reveals it; the three pickups are in the
 *     room the step before they are taken and gone after; swap pairs never show together.
 *  3. Geometry: every card's centre and four corners (rim points for a disc) on Mobile, Laptop and
 *     Ultra within 12 mm above or 4 mm into a parallel support.
 *  4. Plates: every canonical 5b clue, the three pickups and eight exhibits have a painted plate on disk.
 *  5. Hotspots: every non-door hotspot within 5 cm of its object, visible from its front, reachable in
 *     Free-Roam and from some Classic shot.
 *  6. P0-1: the Oracle hand-off reply completes the exit beat in the real store, a stranded save is
 *     repaired on load and old saves are credited with the three pickup beats.
 *  7. The turret no longer offers Puzzle 04 and 1907 never offers the 2026 Puzzle 18.
 */

const ROOT = resolve(__dirname, "..");
const LEVEL_ID = "level_5b_cliff_house_1907";
const markers = LEVELS.find((level) => level.levelId === LEVEL_ID)!.markers as LevelMarkers<ZoneId>;
const ZONES: Record<Cliff1907FindZone, ZoneId> = {
  "5b1": "zone_5b1_1907_ocean_parlor", "5b2": "zone_5b2_1907_camera_obscura", "5b3": "zone_5b3_1907_edison_dynamo",
};
const ZONE_OF: Readonly<Record<string, Cliff1907FindZone>> = Object.fromEntries(Object.entries(ZONES).map(([key, id]) => [id, key as Cliff1907FindZone]));
const STORY_NODES: Readonly<Record<string, Cliff1907StoryNodeSpec>> = CLIFF_1907_STORY_NODES;
const FINDS: Readonly<Record<string, Cliff1907Find>> = CLIFF_1907_FINDS;
const CARDS: readonly Cliff1907Card[] = CLIFF_1907_CARDS;
const hotspotsOf = (zone: Cliff1907FindZone): readonly HotspotAnchor3D[] => ZONE_SCENES[ZONES[zone]]!.hotspots;
const ALL_HOTSPOTS = (Object.keys(ZONES) as Cliff1907FindZone[]).flatMap((zone) => hotspotsOf(zone).map((hotspot) => ({ zone, hotspot })));
const hotspot = (id: string) => ALL_HOTSPOTS.find((entry) => entry.hotspot.hotspotId === id)!.hotspot;
const RETIRED = ["hotspot_5b1_oracle_cam_ratios_clue", "hotspot_5b1_oracle_1907_escapement", "hotspot_5b1_return_to_2026_seacave",
  "hotspot_5b2_pneumatic_hoist_receiver"];
const ADDED = ["hotspot_5b1_exhibit_barbary_note", "hotspot_5b3_exhibit_dynamo_chart", "hotspot_5b1_exhibit_oracle_schematic"];
/** Story doors: the level's door markers drive them, they keep their legacy Classic interaction (survey: keep). */
const STAIR_DOORS = new Set(["hotspot_5b1_to_camera_obscura_stair", "hotspot_5b1_to_edison_dynamo_stair",
  "hotspot_5b2_to_ocean_parlor_stair", "hotspot_5b3_to_ocean_parlor_stair"]);
const RING_CHOICE = "choice_1907_lock_ring_in_oracle_and_return";
const PICKUPS = [COLLECT_BRUSHES_NODE, TAKE_LENS_NODE, TAKE_RING_NODE] as const;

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
const IN_1907 = WALK.filter((progress) => progress.era === "1907");
const stepOf = (nodeId: string) => WALK.findIndex((progress) => deriveObjectives(progress)[0]?.nodeId === nodeId);
/** The state just before a beat (it is the objective), moved into a room. */
function before(nodeId: string, zoneId?: ZoneId): ProgressState {
  const at = stepOf(nodeId);
  if (at < 0) throw new Error(`${nodeId} is never the objective`);
  const progress = WALK[at]!;
  return zoneId && progress.zoneId !== zoneId ? enterZone(progress, zoneId).progress : progress;
}

// --------------------------------------------------------------------------- 1. manifest
describe("Cliff House 1907 finds manifest", () => {
  it("declares zone, support, words, story gate and a hotspot for every find and painted card", () => {
    const problems: string[] = [];
    for (const [id, find] of Object.entries(FINDS)) {
      if (!ZONES[find.zone]) problems.push(`${id}: zone`);
      if (!find.support?.object || !find.support.kind) problems.push(`${id}: support`);
      if (!find.says?.trim()) problems.push(`${id}: says`);
      if (!find.gate) problems.push(`${id}: gate`);
      if (!(id in EVIDENCE_PLATES)) problems.push(`${id}: no painted close-up`);
      if (!find.hotspotIds.length) problems.push(`${id}: no hotspot`);
      for (const hotspotId of find.hotspotIds) if (!hotspotsOf(find.zone).some((entry) => entry.hotspotId === hotspotId)) problems.push(`${id}: ${hotspotId} missing`);
    }
    for (const card of CARDS) {
      if (!card.support?.object || !card.says?.trim() || !card.gate) problems.push(`${card.tile} @${card.centre}: incomplete`);
      if (!(card.tile in cliff1907Atlas.tiles)) problems.push(`${card.tile}: not in the atlas`);
      if (card.find && !(card.find in FINDS)) problems.push(`${card.tile}: unknown find ${card.find}`);
      // A find's own painted face shares the find's gate (a dial face may also swap with the story).
      if (card.find && card.tile.startsWith("weston-dial") === false && gateKey(card.gate) !== gateKey({ ...FINDS[card.find]!.gate, untilAcquired: card.gate.untilAcquired })
        && gateKey(card.gate) !== gateKey(FINDS[card.find]!.gate)) problems.push(`${card.tile}: gate differs from its find ${card.find}`);
    }
    expect(problems).toEqual([]);
  });

  it("uses all 22 atlas tiles", () => {
    const used = new Set(CARDS.map((card) => card.tile));
    expect(Object.keys(cliff1907Atlas.tiles)).toHaveLength(22);
    expect(Object.keys(cliff1907Atlas.tiles).filter((tile) => !used.has(tile as Cliff1907Card["tile"]))).toEqual([]);
  });

  it("registers all eleven story nodes with the level, each with hotspots that exist", () => {
    expect(LEVEL_VISIBILITY[LEVEL_ID]!.storyNodes).toBe(CLIFF_1907_STORY_NODES);
    expect(Object.keys(STORY_NODES).sort()).toEqual([
      "Cliff1907BrushBox", "Cliff1907LensCarrierArrived", "Cliff1907LensCarrierEmpty", "Cliff1907LensCarrierStalled", "Cliff1907NicheDoorClosed",
      "Cliff1907NicheDoorOpen", "Cliff1907ObscuraBlurred", "Cliff1907ObscuraSharp", "Cliff1907OracleAlcoveTag", "Cliff1907SwitchClosed", "Cliff1907SwitchOpen",
    ]);
    for (const [name, spec] of Object.entries(STORY_NODES)) {
      expect(spec.description, name).toBeTruthy();
      expect(ZONES[spec.zone], name).toBeDefined();
      for (const id of spec.hotspotIds) expect(hotspotsOf(spec.zone).some((entry) => entry.hotspotId === id), `${name} -> ${id}`).toBe(true);
    }
  });

  it("retires the four obsolete hotspots and adds the three exhibits (35 in all)", () => {
    const ids = ALL_HOTSPOTS.map((entry) => entry.hotspot.hotspotId);
    expect(ids).toHaveLength(35);
    for (const id of RETIRED) expect(ids, id).not.toContain(id);
    for (const id of ADDED) expect(ids, id).toContain(id);
    expect(hotspot("hotspot_5b3_exhibit_dynamo_chart").position).toEqual(
      // level space of zone-local (7.51, 0.926, 4.34) under the cellar's yaw
      [25.94 - 4.34, 12.32 + 0.926, -1.1 + 7.51].map((v) => expect.closeTo(v, 6)),
    );
  });

  it("models the 1907 Oracle as the lady of the lines: five prime cams with their own tooth counts", () => {
    expect([...ORACLE_1907_CAM_TEETH]).toEqual([17, 11, 23, 13, 19]);
    expect(new Set(ORACLE_1907_CAM_TEETH).size).toBe(5);
  });
});

// --------------------------------------------------------------------------- 2. story timing
describe("Cliff House 1907 story timing (nothing visible or clickable before the story reveals it)", () => {
  it("walks the whole story through the seven 1907 beats in order", () => {
    expect(isCaseClosed(WALK.at(-1)!)).toBe(true);
    const order = [ENTER_1907_NODE, COLLECT_BRUSHES_NODE, PUZZLE_04_NODE, TAKE_LENS_NODE, PUZZLE_11_NODE, TAKE_RING_NODE, EXIT_1907_NODE].map(stepOf);
    expect(order.every((step) => step >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(IN_1907.length).toBeGreaterThanOrEqual(6);
    for (const progress of IN_1907) expect(activeIsolationRegion(progress)).toBe("throwback_1907");
  });

  it("never offers a hotspot on a find while the find is hidden", () => {
    const early: string[] = [];
    for (const [id, find] of Object.entries(FINDS)) {
      for (const hotspotId of find.hotspotIds) {
        const at = WALK.findIndex((progress) => isHotspotEligible(progress, hotspot(hotspotId)) && !gateOpen(progress, find.gate));
        if (at >= 0) early.push(`${hotspotId} live before ${id} shows (step ${at})`);
      }
    }
    expect(early).toEqual([]);
  });

  it("never offers a hotspot on a glb story node while the node is hidden", () => {
    const early: string[] = [];
    for (const [name, spec] of Object.entries(STORY_NODES)) {
      for (const id of spec.hotspotIds) {
        const at = WALK.findIndex((progress) => isHotspotEligible(progress, hotspot(id)) && !gateOpen(progress, spec));
        if (at >= 0) early.push(`${id} live while ${name} is hidden (step ${at})`);
      }
    }
    expect(early).toEqual([]);
  });

  it("shows a pickup or inspection find only once its beat can start, and by the time it is the objective", () => {
    const problems: string[] = [];
    for (const [id, find] of Object.entries(FINDS)) {
      const beats = [...(STORY_INDEX.nodesUnlockingClue.get(id as ClueId) ?? []), ...(find.item ? STORY_INDEX.nodesGrantingItem.get(find.item) ?? [] : [])]
        .filter((node) => node.kind === "physical_inspection" || node.kind === "item_pickup");
      for (const beat of beats) {
        const early = WALK.findIndex((progress) => progress.era === "1907" && gateOpen(progress, find.gate)
          && !beat.requiresNodeIds.every((nodeId) => progress.completedNodeIds.includes(nodeId)));
        if (early >= 0) problems.push(`${id} shows at step ${early}, before ${beat.nodeId} can start`);
        const due = stepOf(beat.nodeId);
        if (due < 0 || !gateOpen(WALK[due]!, find.gate)) problems.push(`${id} hidden when ${beat.nodeId} is the objective`);
      }
    }
    expect(problems).toEqual([]);
  });

  it("stages each pickup in the room the step before it is handed over, and takes it away after", () => {
    const problems: string[] = [];
    for (const [id, item, gate] of [
      ["Cliff1907BrushBox", "item_1907_commutator_brush_set", STORY_NODES.Cliff1907BrushBox!],
      ["Cliff1907LensCarrierArrived", "item_1907_meniscus_lens", STORY_NODES.Cliff1907LensCarrierArrived!],
      ["item_1907_sea_cliff_ring", "item_1907_sea_cliff_ring", FINDS.item_1907_sea_cliff_ring!.gate],
    ] as const) {
      const taken = WALK.findIndex((progress) => progress.acquiredItemIds.includes(item as ItemId));
      if (taken <= 0) { problems.push(`${id}: never handed over`); continue; }
      if (!gateOpen(WALK[taken - 1]!, gate)) problems.push(`${id}: hidden in the step before ${item} is handed over`);
      if (WALK.slice(taken).some((progress) => gateOpen(progress, gate))) problems.push(`${id}: still shows after it is taken`);
      // The pickup is its own beat, not a by-product of arriving or of a puzzle (decision A).
      const granting = STORY_INDEX.nodesGrantingItem.get(item as ItemId)!.map((node) => node.nodeId);
      expect(granting, item).toEqual([PICKUPS.find((beat) => STORY_INDEX.nodesById.get(beat)!.grantsItems.includes(item as ItemId))]);
    }
    expect(problems).toEqual([]);
  });

  it("shows every find and card at some point of the 1907 chapter, and never before it", () => {
    const entries = [...Object.entries(FINDS).map(([id, find]) => [id, find.gate] as const), ...CARDS.map((card) => [`${card.zone} ${card.tile}`, card.gate] as const)];
    expect(entries.filter(([, gate]) => !IN_1907.some((progress) => gateOpen(progress, gate))).map(([id]) => id)).toEqual([]);
    const arrival = stepOf(ENTER_1907_NODE);
    expect(entries.filter(([, gate]) => WALK.slice(0, arrival + 1).some((progress) => gateOpen(progress, gate))
      && gate !== STORY_NODES.Cliff1907BrushBox).map(([id]) => id)).toEqual([]);
  });

  it("hides every story node with a beat gate at the start and shows every node during the chapter", () => {
    for (const [name, spec] of Object.entries(STORY_NODES)) {
      expect(gateOpen(WALK[0]!, spec) && "requiredNodeIds" in spec, `${name} open at the start despite a beat gate`).toBe(false);
      expect(IN_1907.some((progress) => gateOpen(progress, spec)), `${name} never shows`).toBe(true);
    }
  });

  it("never shows both states of a swap at once, and always one of them in 1907", () => {
    const swaps = [
      ["Cliff1907ObscuraBlurred", "Cliff1907ObscuraSharp"], ["Cliff1907NicheDoorClosed", "Cliff1907NicheDoorOpen"],
      ["Cliff1907SwitchOpen", "Cliff1907SwitchClosed"], ["Cliff1907LensCarrierStalled", "Cliff1907LensCarrierArrived", "Cliff1907LensCarrierEmpty"],
    ] as const;
    for (const progress of IN_1907) {
      for (const swap of swaps) {
        const shown = swap.filter((name) => gateOpen(progress, STORY_NODES[name]!));
        expect(shown.length, `${swap.join("/")} at ${deriveObjectives(progress)[0]?.nodeId}`).toBe(1);
      }
      // The dials: dead before Puzzle 04, live after, never both.
      const dials = CARDS.filter((card) => card.tile.startsWith("weston-dial") && card.centre[0] < 0 && gateOpen(progress, card.gate));
      expect(dials.length).toBe(1);
    }
  });

  it("opens the Oracle's apron with Puzzle 11, plays the hand-off only once the ring is in hand", () => {
    const p11 = stepOf(PUZZLE_11_NODE);
    expect(gateOpen(WALK[p11]!, ORACLE_1907_APRON_GATE)).toBe(false);
    expect(gateOpen(WALK[p11 + 1]!, ORACLE_1907_APRON_GATE)).toBe(true);
    const handOff = hotspot("hotspot_5b1_oracle_ring_hide_dialogue");
    expect(WALK.slice(0, stepOf(TAKE_RING_NODE) + 1).some((progress) => isHotspotEligible(progress, handOff))).toBe(false);
    expect(isHotspotEligible(before(EXIT_1907_NODE), handOff)).toBe(true);
  });
});

// --------------------------------------------------------------------------- 4. plates
describe("Cliff House 1907 painted close-ups", () => {
  const CLUES = (Object.keys(CANONICAL_CLUES) as ClueId[]).filter((id) => CANONICAL_CLUES[id].sourceZoneId?.startsWith("zone_5b"));
  const ITEMS = (Object.keys(CANONICAL_ITEMS) as ItemId[]).filter((id) => CANONICAL_ITEMS[id].foundInZoneId?.startsWith("zone_5b"));

  it("wires thirteen plates: the 5b clues, the three pickups and eight exhibits, each with art on disk", () => {
    const ids = Object.keys(CLIFF_1907_EVIDENCE_PLATES) as EvidenceId[];
    expect(ids).toHaveLength(13);
    expect(CLUES.sort()).toEqual(ids.filter((id) => id.startsWith("clue_")).sort());
    expect(ITEMS.sort()).toEqual(ids.filter((id) => id.startsWith("item_")).sort());
    for (const id of ids) {
      expect(evidenceFor(id), id).toBe(id);
      expect(existsSync(resolve(ROOT, "public", evidenceImage(id).replace(/^\//, ""))), id).toBe(true);
      expect(EVIDENCE_PLATES[id].caption, id).not.toMatch(/Ada|Vance|Nancy|Hawthorne|Otis|Kowalski/);
    }
  });

  it("makes both 1907 clues rereadable once found (the cam code from the notebook in 2026)", () => {
    const end = WALK.at(-1)!;
    for (const id of CLUES) expect(isRereadableClue(end, id), id).toBe(true);
  });
});

// --------------------------------------------------------------------------- geometry helpers
const MAX_FLOAT = 0.012;
const MAX_SINK = 0.004;
const RAY_START = 0.02;
const RAY_REACH = 0.25;
const GLB = resolve(ROOT, "public", cliffMarkers.glb.replace(/^\/+/, ""));
const zoneMatrix = (zone: Cliff1907FindZone) => {
  const origin = markers.zones.find((entry) => entry.zoneId === ZONES[zone])!.origin;
  return new Matrix4().compose(new Vector3(...origin.position), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0),
    (origin.yawQuarterTurns ?? 0) * Math.PI / 2), new Vector3(1, 1, 1));
};
const boothMatrix = () => zoneMatrix("5b1").multiply(new Matrix4().makeTranslation(...ORACLE_1907_POSITION));
type Tier = "mobile" | "laptop" | "ultra";
const TIER_HIDES: Record<Tier, ReadonlySet<string>> = {
  mobile: new Set([...cliffMarkers.tierNodes.laptopOnly, ...cliffMarkers.tierNodes.ultraOnly]),
  laptop: new Set(cliffMarkers.tierNodes.ultraOnly),
  ultra: new Set(),
};

/** React props of a story state (level space): the booth batches, the marquee board, the ring, the gauges. */
function propMeshes(progress: ProgressState): Mesh[] {
  const open = gateOpen(progress, ORACLE_1907_APRON_GATE);
  const booth = Object.entries(buildOracle1907Batches("laptop", { open })).flatMap(([name, geometry]) => geometry
    ? partsToMeshes("prop-golden_gate_oracle_1907", [{ geometry, ...(name === "tray" ? { position: [0, 0.675, 0.3] } : {}) }], boothMatrix()) : []);
  return [
    ...booth,
    ...(gateOpen(progress, FINDS.clue_1907_cutter_semaphore_coords!.gate)
      ? partsToMeshes("cutter-flash-spot", [{ geometry: new CircleGeometry(CUTTER_FLASH_SPOT.radius, 20), position: CUTTER_FLASH_SPOT.centre,
        rotation: [-Math.PI / 2, 0, 0] }], zoneMatrix("5b2")) : []),
    ...(gateOpen(progress, FINDS.item_1907_sea_cliff_ring!.gate) ? partsToMeshes("seaCliffRingParts", seaCliffRingParts(), zoneMatrix("5b2")) : []),
    ...partsToMeshes("westonGaugeParts", westonGaugeParts(), zoneMatrix("5b3")),
  ];
}

describe.skipIf(!existsSync(GLB))("Cliff House 1907 painted cards and hotspots sit on real geometry", () => {
  let level: Mesh[] = [];
  let nodeNames: readonly string[] = [];
  beforeAll(async () => {
    const loaded = await loadLevelMeshes(GLB);
    level = [...loaded.meshes];
    nodeNames = loaded.nodeNames;
  });
  const visible = (progress: ProgressState, tier: Tier) => {
    const hidden = new Set(Object.entries(STORY_NODES).filter(([, spec]) => !gateOpen(progress, spec)).map(([name]) => name));
    return [...level.filter((mesh) => !TIER_HIDES[tier].has(mesh.name) && !hidden.has(mesh.name)), ...propMeshes(progress)];
  };
  /** The first state of the 1907 chapter in which a gate is open. */
  const firstShown = (gate: StoryGate) => IN_1907.find((progress) => gateOpen(progress, gate)) ?? IN_1907[0]!;

  it("every story node and every named glb support exists in the level", () => {
    expect(Object.keys(STORY_NODES).filter((name) => !nodeNames.includes(name))).toEqual([]);
    const supports = [...Object.values(FINDS), ...CARDS].map((entry) => entry.support).filter((support) => support.on === "level");
    expect(supports.filter((support) => !nodeNames.includes(support.object)).map((support) => support.object)).toEqual([]);
  });

  // ------------------------------------------------------------------------- 3. cards
  it.each(["mobile", "laptop", "ultra"] as const)("%s: every card's centre and corners within 12 mm above or 4 mm into a parallel support", (tier) => {
    const failures: string[] = [];
    for (const card of CARDS) {
      const meshes = visible(firstShown(card.gate), tier);
      const toLevel = zoneMatrix(card.zone);
      const normal = cardNormal(card).applyQuaternion(new Quaternion().setFromRotationMatrix(toLevel));
      const points = [...cliff1907CardCorners(card), cardCentre(card)].map((point) => point.applyMatrix4(toLevel));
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
        if (card.support.on !== "level" && hit.object.name !== card.support.object) problems.push(`${where}: on ${hit.object.name}, not ${card.support.object}`);
      });
      if (problems.length) failures.push(`${card.zone} ${card.tile}: ${problems.join("; ")}`);
    }
    expect(failures).toEqual([]);
  });

  // ------------------------------------------------------------------------- 5. hotspots on their objects
  it("every non-door hotspot is within 5 cm of its object and seen from its front", () => {
    const directions: Vector3[] = [];
    for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) directions.push(new Vector3(x, y, z).normalize());
    const problems: string[] = [];
    for (const { zone, hotspot: anchor } of ALL_HOTSPOTS) {
      if (STAIR_DOORS.has(anchor.hotspotId)) continue;
      const shown = IN_1907.find((progress) => isHotspotEligible(progress, anchor));
      if (!shown) { problems.push(`${anchor.hotspotId}: never live in 1907`); continue; }
      const meshes = visible(shown, "laptop");
      const aim = new Vector3(...(anchor.markerPosition ?? anchor.position));
      const ray = new Raycaster();
      const near = directions.some((direction) => {
        ray.set(aim, direction);
        ray.far = 0.05;
        return ray.intersectObjects(meshes, false).length > 0;
      });
      if (!near) problems.push(`${anchor.hotspotId}: nothing within 5 cm`);
      // Front: from half a metre out along the facing, nothing in the way. A spot without a facing (a top
      // surface, a hanging fixture) needs one clear approach along any axis.
      const outs = anchor.facing ? [new Vector3(...anchor.facing.normal).normalize()]
        : [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0]].map((v) => new Vector3(...v));
      const blockers = outs.map((out) => {
        ray.set(aim.clone().addScaledVector(out, 0.5), out.clone().negate());
        ray.far = 0.5 - 0.006;
        return ray.intersectObjects(meshes, false)[0];
      });
      if (blockers.every(Boolean)) problems.push(`${anchor.hotspotId}: hidden from its front by ${blockers[0]!.object.name} (${zone})`);
    }
    expect(problems).toEqual([]);
  });
});

// --------------------------------------------------------------------------- 5. reach
describe("Cliff House 1907 hotspots: reachable in Classic and Free-Roam", () => {
  const nav = levelNavigation(markers, markers.zones[0]!.spawn.position, new Set(markers.doors.map((door) => door.doorId)));
  const compiled = compileCollisionWorld(nav.bounds, nav.geometry);
  if (!compiled.ok) throw new Error(compiled.reason);
  const world = compiled.value;

  it.each(Object.values(ZONES))("%s: every hotspot from some Classic shot; only the two cellar/tower stair heads on the legacy fallback", (zoneId) => {
    const zone = ZONE_SCENES[zoneId]!;
    const controller = new DualNavController({ zone, embeddedNodePolicy: "trust-authored-shot" });
    expect(controller.classicSightLineFallbackHotspotIds.filter((id) => !STAIR_DOORS.has(id))).toEqual([]);
    const seen = new Set<string>();
    for (const node of zone.cameraNodes) {
      for (let quarterTurns = 0; quarterTurns < 4; quarterTurns++) {
        for (const pitch of [0, ...node.panBounds.pitch]) {
          if (!controller.restore({ zoneId, mode: "classic", nodeId: node.nodeId, pan: { yaw: 0, pitch }, quarterTurns, yaw: 0, pitch: 0 }).ok) continue;
          for (const entry of controller.visibleHotspots()) seen.add(entry.hotspot.hotspotId);
        }
      }
    }
    expect(zone.hotspots.map((entry) => entry.hotspotId).filter((id) => !seen.has(id) && !STAIR_DOORS.has(id))).toEqual([]);
    expect(zone.hotspots.filter((entry) => LEGACY_CLASSIC_HOTSPOTS.has(entry.hotspotId) && !STAIR_DOORS.has(entry.hotspotId))).toEqual([]);
  });

  it.each(Object.values(ZONES))("%s: every hotspot from some Free-Roam stance within its radius", (zoneId) => {
    const zone = ZONE_SCENES[zoneId]!;
    const controller = new DualNavController({ zone, initialMode: "free" });
    const unreachable: string[] = [];
    for (const anchor of zone.hotspots) {
      const [hx, hy, hz] = anchor.position;
      const radius = anchor.interactionRadiusMeters;
      let reached = false;
      for (let dx = -radius; dx <= radius && !reached; dx += 0.25) {
        for (let dz = -radius; dz <= radius && !reached; dz += 0.25) {
          if (Math.hypot(dx, dz) > radius) continue;
          const support = markers.nav.supports.filter((entry) => hx + dx >= entry.minXZ[0] && hx + dx <= entry.maxXZ[0]
            && hz + dz >= entry.minXZ[1] && hz + dz <= entry.maxXZ[1] && entry.y <= hy + 0.6 && entry.y >= hy - 3.4)
            .sort((a, b) => b.y - a.y)[0];
          if (!support) continue;
          const feet = new Vector3(hx + dx, support.y + DEFAULT_CAPSULE.skin, hz + dz);
          if (!isFeetValid(world, feet)) continue;
          const yaw = Math.atan2(-(hx - feet.x), -(hz - feet.z));
          if (!controller.restore({ ...controller.snapshot(), zoneId, mode: "free", feet: feet.toArray(), yaw, pitch: 0 }).ok) continue;
          reached = controller.nearbyHotspots().some((entry) => entry.hotspot.hotspotId === anchor.hotspotId);
        }
      }
      if (!reached) unreachable.push(anchor.hotspotId);
    }
    expect(unreachable).toEqual([]);
  });
});

// --------------------------------------------------------------------------- 6. P0-1 exit
function newStore(progress: ProgressState, storage = createMemorySaveStorage()) {
  const store = createGameStore({ services: { storage, playtestStorage: createMemorySaveStorage() } });
  store.setState({ phase: "playing", progress, seenCinematics: ["C1", "A2", "A3", "A4", "B2", "C3", "C4"] });
  return store;
}
function drain(store: ReturnType<typeof newStore>) {
  for (let guard = 0; guard < 60; guard++) {
    const state = store.getState();
    if (state.cinematic) state.skipCinematic();
    else if (state.dialogue && ["lines", "player_line"].includes(state.dialogue.phase)) state.advanceDialogueLine();
    else return;
  }
}
const expectHome = (progress: ProgressState) => {
  expect(progress.completedNodeIds).toContain(EXIT_1907_NODE);
  expect(activeIsolationRegion(progress)).toBeNull();
  expect(progress.era).toBe("2026");
  expect(progress.zoneId).toBe("zone_5a3_basalt_sea_cave");
  expect(progress.flags).not.toContain("era_is_1907");
  expect(deriveObjectives(progress)[0]?.nodeId).toBe("act3_confront_otis_family_secret");
};

describe("Cliff House 1907 exit (P0-1)", () => {
  it("the Oracle hand-off reply completes the exit beat in the real store and carries the sleuth home", () => {
    const store = newStore(before(EXIT_1907_NODE, "zone_5b1_1907_ocean_parlor"));
    expect(store.getState().startDialogueTree("act3_1907_oracle_ring_hide_and_exit", "world")).toBe(true);
    drain(store);
    store.getState().chooseDialogue(RING_CHOICE);
    drain(store);
    expectHome(store.getState().progress);
    expect(store.getState().progress.clues).toContain("clue_1907_oracle_cam_tooth_ratios");
  });

  it("repairs a save stranded by the old reply (day set and 1907 cleared before the exit beat could run)", () => {
    const ready = before(EXIT_1907_NODE, "zone_5b1_1907_ocean_parlor");
    // The pre-fix reply's effects, and a save from before the pickup split (no take-ring beat yet).
    const stuck0 = applyEffect(ready, {
      setFlags: ["hid_1907_ring_in_oracle", "act3_1907_completed", "finished_1907_throwback", "time_is_day"],
      clearFlags: ["era_is_1907"], consumeItems: ["item_1907_sea_cliff_ring"], unlockClues: ["clue_1907_oracle_cam_tooth_ratios"],
    }).progress;
    const stuck = { ...stuck0, completedNodeIds: stuck0.completedNodeIds.filter((id) => !PICKUPS.includes(id as typeof PICKUPS[number])) };
    // The bug: in 2026 daylight, still isolated in 1907, no objective.
    expect(stuck.completedNodeIds).not.toContain(EXIT_1907_NODE);
    expect(activeIsolationRegion(stuck)).toBe("throwback_1907");
    expect(deriveObjectives(stuck)).toEqual([]);
    expect(newStore(stuck).getState().travelTo("zone_5a3_basalt_sea_cave")).toBe(false);
    // Load it the way the game does.
    const storage = createMemorySaveStorage();
    writeSave(storage, "slot_1", { progress: stuck, secondChance: null, seenCinematics: ["C1", "C3", "C4"], dialogue: null, nav: null });
    const store = newStore(createInitialProgress("amateur"), storage);
    expect(store.getState().loadSlot("slot_1")).toBe(true);
    expectHome(store.getState().progress);
    expect(store.getState().progress.completedNodeIds).toEqual(expect.arrayContaining([...PICKUPS]));
  });

  it("leaves a healthy save untouched and credits saves made before the pickup split", () => {
    const ready = before(EXIT_1907_NODE);
    expect(reconcileProgress(ready).progress.completedNodeIds).not.toContain(EXIT_1907_NODE);
    const end = WALK.at(-1)!;
    const old = { ...end, completedNodeIds: end.completedNodeIds.filter((id) => !PICKUPS.includes(id as typeof PICKUPS[number])) };
    expect(reconcileProgress(old).progress.completedNodeIds).toEqual(expect.arrayContaining([...PICKUPS]));
    // Mid-chapter: a save past Puzzle 04 under the old rules already holds the lens.
    const mid = before(PUZZLE_11_NODE);
    const pre = { ...mid, completedNodeIds: mid.completedNodeIds.filter((id) => id !== TAKE_LENS_NODE && id !== COLLECT_BRUSHES_NODE) };
    const credited = reconcileProgress(pre).progress;
    expect(credited.completedNodeIds).toEqual(expect.arrayContaining([COLLECT_BRUSHES_NODE, TAKE_LENS_NODE]));
    expect(deriveObjectives(credited)[0]?.nodeId).toBe(PUZZLE_11_NODE);
  });
});

// --------------------------------------------------------------------------- 7. retired puzzles
describe("Cliff House 1907 puzzles: Puzzle 04 only in the cellar, never the 2026 Puzzle 18", () => {
  it("offers Puzzle 04 only at the cellar switchboard and no 1907 hotspot opens Puzzle 18", () => {
    const puzzles = ALL_HOTSPOTS.filter(({ hotspot: anchor }) => anchor.target.kind === "puzzle")
      .map(({ zone, hotspot: anchor }) => [zone, anchor.target.kind === "puzzle" ? anchor.target.puzzleId : ""]);
    expect(puzzles.sort()).toEqual([["5b2", "puzzle_11_1907_camera_obscura_alignment"], ["5b3", "puzzle_04_1907_edison_dynamo_balancer"]]);
    expect(CANONICAL_PUZZLES.puzzle_04_1907_edison_dynamo_balancer.secondaryZoneIds).toEqual([]);
    expect(CANONICAL_PUZZLES.puzzle_18_hacked_golden_gate_oracle.secondaryZoneIds.some((zone) => zone.startsWith("zone_5b"))).toBe(false);
    const anchored = Object.values(PUZZLE_PRESENTATION).flatMap((spec) => spec.anchors.map((anchor) => anchor.hotspotId));
    for (const id of RETIRED) expect(anchored, id).not.toContain(id);
    expect(ZONE_OF[ZONES["5b3"]]).toBe("5b3");
  });
});
