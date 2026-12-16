import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Matrix4, Quaternion, Raycaster, Vector3, type Intersection, type Mesh } from "three";
import { beforeAll, describe, expect, it } from "vitest";
import type { ZoneId } from "../src/contracts/zones.js";
import { DualNavController } from "../src/engine/camera/DualNavController.js";
import { isOnHotspotFront } from "../src/engine/camera/hotspot-facing.js";
import { LEGACY_CLASSIC_HOTSPOTS } from "../src/engine/camera/legacy-classic-hotspots.js";
import { hasLineOfSight, walkComponentAt } from "../src/engine/collision/index.js";
import { DEFAULT_CAPSULE, type CollisionWorld } from "../src/engine/collision/types.js";
import { compileCollisionWorld, isFeetValid } from "../src/engine/collision/world.js";
import { EVIDENCE_PLATES, evidenceImage, type EvidenceId } from "../src/data/examine/evidence.js";
import { FORT_POINT_PLATES } from "../src/data/examine/plates-fort-point.js";
import atlas from "../src/data/finds/fort-point-atlas.json";
import {
  AMBUSH_NODE, FORT_DECALS, FORT_FINDS, FORT_STORY_DOORS, FORT_STORY_NODES, FORT_ZONES, MAGAZINE_GRATE_DOOR,
  MAGAZINE_TRAP_CAMERA_NODE, PROUD, RACK_QUOINS_GATE, RELIQUARY_OPENED, RELIQUARY_SEALED, RING_ITEM, RING_NODE, TRAVERSE_RADIUS,
  type FortDecal, type FortFind, type FortSupport, type FortZone,
} from "../src/data/finds/fort-point.js";
import markersJson from "../src/levels/data/level_4_fort_point.markers.json";
import { levelNavigation } from "../src/levels/navigation.js";
import { LEVEL_VISIBILITY } from "../src/levels/registry.js";
import { LevelDriver, storyShutDoorStore, type LevelNavHost } from "../src/levels/runtime/level-driver.js";
import type { LevelMarkers } from "../src/levels/types.js";
import { ADOPTED_LEVELS, ZONE_SCENES } from "../src/scenes/index.js";
import { FortFinds, decalQuads } from "../src/scenes/loc4_fort_point/FortFinds.js";
import {
  FORT_ZONE_ORIGINS, buildGrate, buildOpenedReliquary, buildQuoinRings, buildQuoinScales, buildQuoinWood,
  buildSealedReliquary, buildSealedWax,
} from "../src/scenes/loc4_fort_point/FortStoryProps.js";
import type { HotspotAnchor3D, StoryGate } from "../src/scenes/types.js";
import { getDocument, isDocumentUnlocked, secondChanceGagTree, selectPhoneTree } from "../src/state/catalog.js";
import { createGameStore, storyShutDoors } from "../src/state/game-store.js";
import { isHotspotEligible, isRereadableClue, storyGateOpen } from "../src/state/hotspots.js";
import { advancePlaytestObjective } from "../src/state/playtest-cases.js";
import { createInitialProgress, deriveObjectives, enterZone, isCaseClosed, type ProgressState } from "../src/state/progression.js";
import { createMemorySaveStorage, writeSave } from "../src/state/save.js";
import { STORY_INDEX } from "../src/state/story-data.js";
import { loadLevelMeshes, partsToMeshes } from "./support/level-geometry.js";

/**
 * Fort Point find standard (docs/specs/fort-point-finds-manifest.md), the Round 4 checks of
 * tests/find-standard.test.ts applied to level_4_fort_point:
 *  1. Manifest: every find, decal and glb story node names its zone, object, support, words and
 *     gate; every support exists (glb mesh, story node or React prop); all ten plates exist.
 *  2. Story timing: walking the whole story, nothing is live or visible before its beat, the
 *     ambush never plays early, the blueprint never gives away the ring's engraving, both clues
 *     reopen their plates, and the gun, reliquary and grate always show exactly one state.
 *  3. Geometry: every painted card is ray-probed at its centre and corners on Laptop and Ultra
 *     (both foundry-stamp poses on their gun node, the seal card on the React seal).
 *  4. Reach: every hotspot that can go live has a Free-Roam stance with line of sight and a
 *     Classic camera that sees it; the grate's solid holds the trap shut and nothing else.
 */

const ROOT = resolve(__dirname, "..");
const LEVEL_ID = "level_4_fort_point";
const markers = markersJson as unknown as LevelMarkers<ZoneId>;
const adopted = ADOPTED_LEVELS[LEVEL_ID]!;
const FORT_GLB = resolve(ROOT, "public", markersJson.glb.replace(/^\/+/, ""));
const STORY_NODES: Readonly<Record<string, StoryGate & { zone: FortZone; hotspotIds: readonly string[]; description: string }>> = FORT_STORY_NODES;
const FINDS: Readonly<Record<string, FortFind>> = FORT_FINDS;

const zoneHotspots = (zone: FortZone): readonly HotspotAnchor3D[] => ZONE_SCENES[FORT_ZONES[zone]]!.hotspots;
const allFortHotspots = (Object.keys(FORT_ZONES) as FortZone[]).flatMap(zoneHotspots);
const hotspotById = (id: string) => allFortHotspots.find((hotspot) => hotspot.hotspotId === id);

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
/** Each walked state, also seen from inside each Fort zone (hotspot eligibility can depend on presence). */
const gateOpen = (progress: ProgressState, gate: StoryGate) => storyGateOpen(progress, gate);
const objectiveIs = (progress: ProgressState, nodeId: string) => deriveObjectives(progress)[0]?.nodeId === nodeId;

// --------------------------------------------------------------------------- 1. manifest
describe("Fort Point finds manifest", () => {
  const propSource = readFileSync(resolve(ROOT, "src/scenes/loc4_fort_point/FortStoryProps.tsx"), "utf8");
  let nodeNames: readonly string[] = [];
  beforeAll(async () => { if (existsSync(FORT_GLB)) nodeNames = (await loadLevelMeshes(FORT_GLB)).nodeNames; });
  const supportExists = (support: FortSupport) => support.on === "node"
    ? support.object in STORY_NODES && nodeNames.includes(support.object)
    : support.on === "glb" ? nodeNames.includes(support.object) : propSource.includes(`name="${support.object}"`);

  it("declares zone, object, support, words, gate, plate and hotspots for every find", () => {
    const problems: string[] = [];
    for (const [id, find] of Object.entries(FINDS)) {
      if (!FORT_ZONES[find.zone]) problems.push(`${id}: zone`);
      if (!find.object?.object || !find.support?.object || !find.support.kind) problems.push(`${id}: object/support`);
      if (!find.says?.trim()) problems.push(`${id}: says`);
      if (!find.gate) problems.push(`${id}: gate`);
      if (!find.hotspotIds.length) problems.push(`${id}: hotspots`);
      for (const hotspotId of find.hotspotIds) if (!zoneHotspots(find.zone).some((h) => h.hotspotId === hotspotId)) problems.push(`${id}: ${hotspotId} missing`);
      if (!(find.plate in EVIDENCE_PLATES)) problems.push(`${id}: plate ${find.plate} not registered`);
    }
    for (const decal of FORT_DECALS) {
      if (!decal.support?.object || !decal.says?.trim() || !decal.gate) problems.push(`tile ${decal.tile}: incomplete`);
    }
    expect(problems).toEqual([]);
  });

  it.skipIf(!existsSync(FORT_GLB))("names real objects and supports: glb meshes, glb story nodes, or the fort's React props", () => {
    const missing = [...Object.values(FINDS).flatMap((find) => [find.object, find.support]), ...FORT_DECALS.map((decal) => decal.support)]
      .filter((support) => !supportExists(support)).map((support) => `${support.on}:${support.object}`);
    expect(missing).toEqual([]);
  });

  it.skipIf(!existsSync(FORT_GLB))("registers the four glb story nodes with the level, each in its chunk, with hotspots that exist", () => {
    expect(LEVEL_VISIBILITY[LEVEL_ID]!.storyNodes).toBe(FORT_STORY_NODES);
    expect(Object.keys(STORY_NODES).sort()).toEqual(["FortColumbiadSighted", "FortColumbiadStowed", "FortDropBarScuffs", "FortMagazineRigKit"]);
    const chunkOf = (name: string) => markersJson.chunks.find((chunk) => (chunk.nodes as string[]).includes(name))?.chunkId;
    for (const [name, spec] of Object.entries(STORY_NODES)) {
      expect(nodeNames, name).toContain(name);
      expect(spec.description, name).toBeTruthy();
      expect(chunkOf(name), name).toBe(spec.zone === "4c" ? "gun" : "hall");
      for (const id of spec.hotspotIds) expect(hotspotById(id), `${name} -> ${id}`).toBeDefined();
    }
    // The story Columbiad casts its shadow on Laptop and Ultra.
    expect(LEVEL_VISIBILITY[LEVEL_ID]!.shadowCastingChunks!.zone_4c_barbette_roof).toEqual(["fort", "gun"]);
  });

  it("wires all ten Fort Point plates with art, recorded or silent captions, and tokens for every name", () => {
    expect(Object.keys(FORT_POINT_PLATES).sort()).toEqual([
      "clue_bastion_ring_tidal_coordinates", "clue_foghorn_triangulation_bearing", "fort_ashlar_masons_marks",
      "fort_columbiad_stamp", "fort_keeper_plaque", "fort_reliquary_seal", "fort_traverse_graduations",
      "item_artifact_bastion_ring", "item_civil_war_ramrod_hook_kit", "item_wooden_elevation_quoins",
    ]);
    for (const [id, plate] of Object.entries(FORT_POINT_PLATES)) {
      expect(EVIDENCE_PLATES[id as EvidenceId], id).toBe(plate);
      expect(existsSync(resolve(ROOT, "public", evidenceImage(id as EvidenceId).replace(/^\/+/, ""))), `${id}.webp`).toBe(true);
      const words = `${plate.title} ${plate.caption}`.replace(/\{\{[^{}]+\}\}/g, "");
      expect(words, id).not.toMatch(/Hawthorne|Eleanor|Sterling|Tessa|Otis|Kowalski|Mira|Bellamy|Dante|Castellano|Nancy|Drew/);
    }
    // Only the keeper's plaque has no recorded line.
    expect(Object.entries(FORT_POINT_PLATES).filter(([, plate]) => !("line" in plate)).map(([id]) => id)).toEqual(["fort_keeper_plaque"]);
  });

  it("retires the floating, duplicate and bypass hotspots and adds the five finds", () => {
    const ids = new Set(allFortHotspots.map((hotspot) => hotspot.hotspotId));
    for (const retired of ["hotspot_4a_dialogue_courtyard_survey", "hotspot_4a_dialogue_phone_ordnance_trivia",
      "hotspot_4a_item_wooden_elevation_quoins", "hotspot_4a_puzzle_columbiad_boresight_target",
      "hotspot_4b_dialogue_second_chance_clatter", "hotspot_4c_dialogue_barbette_gun_tier", "hotspot_4d_dialogue_counterscarp_discovery"]) {
      expect(ids.has(retired), retired).toBe(false);
    }
    // Kept only for the generated marker; never offered.
    const latch = hotspotById("hotspot_4d_puzzle_counterscarp_trunnion_latch")!;
    expect(WALK.some((progress) => isHotspotEligible(progress, latch))).toBe(false);
    for (const added of ["hotspot_4a_ashlar_masons_marks", "hotspot_4a_keeper_plaque", "hotspot_4b_dropbar_scuffs",
      "hotspot_4d_reliquary_seal", "hotspot_4d_gallery_loophole"]) {
      expect(ids.has(added), added).toBe(true);
    }
    expect(LEGACY_CLASSIC_HOTSPOTS.has("hotspot_4a_cannonball_pyramid")).toBe(false);
    // The retired clatter point: Puzzle 10's failure plays the same gag, and the HUD phone still reaches Nate's Fort call.
    expect(secondChanceGagTree("puzzle_10_powder_magazine_escape")?.treeId).toBe("tree_act5_fail_powder_magazine_clatter");
    const atFort = WALK.find((progress) => objectiveIs(progress, "act2_puzzle_09_columbiad_cannon_sight"))!;
    expect(selectPhoneTree(atFort, "partner")?.treeId).toBe("phone_nate_act2_fort_point_ordnance");
  });

  it("keeps the painted wax seal inside the 0.06 m React seal and the cards at their tiles' proportions", () => {
    for (const decal of FORT_DECALS) {
      const tile = atlas.tiles.find((entry) => entry.index === decal.tile)!;
      expect(tile, `tile ${decal.tile}`).toBeDefined();
      if (decal.arc) continue;
      expect(decal.size[0] / decal.size[1], `tile ${decal.tile} aspect`).toBeCloseTo(tile.rect[2]! / tile.rect[3]!, 1);
    }
    const seal = FORT_DECALS.find((decal) => decal.tile === 8)!;
    expect(Math.hypot(seal.size[0], seal.size[1]) / 2).toBeLessThan(0.06 * Math.cos(Math.PI / 16));
  });

  it("draws no painted cards on Mobile", () => {
    for (const zone of Object.keys(FORT_ZONES) as FortZone[]) expect(FortFinds({ zone, graphicsTier: "mobile" })).toBeNull();
  });
});

// --------------------------------------------------------------------------- 2. story timing
describe("Fort Point story timing (nothing visible or clickable before the story reveals it)", () => {
  it("walks the whole story", () => {
    expect(WALK.length).toBeGreaterThan(60);
    expect(WALK.some((progress) => progress.completedNodeIds.includes("act2_puzzle_10_magazine_escape"))).toBe(true);
  });

  it("never offers a hotspot on a find or a story node while it is hidden", () => {
    const early: string[] = [];
    const owners: [string, StoryGate, readonly string[]][] = [
      ...Object.entries(FINDS).map(([id, find]) => [id, find.gate, find.hotspotIds] as [string, StoryGate, readonly string[]]),
      ...Object.entries(STORY_NODES).map(([id, spec]) => [id, spec, spec.hotspotIds] as [string, StoryGate, readonly string[]]),
    ];
    for (const [owner, gate, hotspotIds] of owners) {
      for (const id of hotspotIds) {
        const hotspot = hotspotById(id)!;
        const at = WALK.findIndex((progress) => isHotspotEligible(progress, hotspot) && !gateOpen(progress, gate));
        if (at >= 0) early.push(`${id} live while ${owner} is hidden (step ${at})`);
      }
    }
    expect(early).toEqual([]);
  });

  it("shows a story-revealed find only once its beat can start, and by the time it is the objective", () => {
    const problems: string[] = [];
    for (const [id, find] of Object.entries(FINDS)) {
      if (find.rereadOnly) {
        // Shown only once its clue is held: the reread spot never teaches the clue.
        const at = WALK.findIndex((progress) => gateOpen(progress, find.gate) && !progress.clues.includes(find.clue!));
        if (at >= 0) problems.push(`${id} reread spot shows at step ${at} before the clue is held`);
        continue;
      }
      const beats = [...(find.clue ? STORY_INDEX.nodesUnlockingClue.get(find.clue) ?? [] : []),
        ...(find.item ? STORY_INDEX.nodesGrantingItem.get(find.item) ?? [] : [])]
        .filter((node) => node.kind === "physical_inspection" || node.kind === "item_pickup");
      for (const beat of beats) {
        const before = WALK.findIndex((progress) => gateOpen(progress, find.gate)
          && !beat.requiresNodeIds.every((nodeId) => progress.completedNodeIds.includes(nodeId)));
        if (before >= 0) problems.push(`${id} shows at step ${before}, before ${beat.nodeId} can start`);
        const due = WALK.findIndex((progress) => objectiveIs(progress, beat.nodeId));
        if (due >= 0 && !gateOpen(WALK[due]!, find.gate)) problems.push(`${id} hidden when ${beat.nodeId} is the objective`);
      }
    }
    expect(problems).toEqual([]);
  });

  it("hides every beat-gated story node at the start and shows every node at some point", () => {
    for (const [name, spec] of Object.entries(STORY_NODES)) {
      if (spec.requiredNodeIds || spec.condition) expect(gateOpen(WALK[0]!, spec), `${name} open at the start`).toBe(false);
      expect(WALK.some((progress) => gateOpen(progress, spec)), `${name} never shows`).toBe(true);
    }
    for (const decal of FORT_DECALS) expect(WALK.some((progress) => gateOpen(progress, decal.gate)), `tile ${decal.tile}`).toBe(true);
  });

  it("always draws exactly one gun pose and one reliquary state, and stamps the pose that is drawn", () => {
    const { FortColumbiadStowed: stowed, FortColumbiadSighted: sighted } = FORT_STORY_NODES;
    const [stowedStamp, sightedStamp] = FORT_DECALS.filter((decal) => decal.tile === 5);
    for (const progress of WALK) {
      expect(gateOpen(progress, stowed) !== gateOpen(progress, sighted)).toBe(true);
      expect(gateOpen(progress, RELIQUARY_SEALED) !== gateOpen(progress, RELIQUARY_OPENED)).toBe(true);
      expect(gateOpen(progress, stowedStamp!.gate)).toBe(gateOpen(progress, stowed));
      expect(gateOpen(progress, sightedStamp!.gate)).toBe(gateOpen(progress, sighted));
    }
    expect(stowedStamp!.support.object).toBe("FortColumbiadStowed");
    expect(sightedStamp!.support.object).toBe("FortColumbiadSighted");
  });

  it("never plays the ambush before the ring is claimed, nor once the trap has sprung", () => {
    const ambush = hotspotById("hotspot_4b_dialogue_magazine_ambush")!;
    const live = WALK.filter((progress) => isHotspotEligible(progress, ambush));
    expect(live.length).toBeGreaterThan(0);
    for (const progress of live) {
      expect(progress.completedNodeIds).toContain(RING_NODE);
      expect(progress.flags).not.toContain("trapped_in_fort_point_magazine");
      expect(progress.flags).not.toContain("escaped_fort_point_magazine");
    }
    // It is live exactly while the ambush is the objective.
    expect(isHotspotEligible(WALK.find((progress) => objectiveIs(progress, AMBUSH_NODE))!, ambush)).toBe(true);
  });

  it("never lets the blueprint or any spot give away the ring's engraving before the ring is claimed", () => {
    const blueprint = getDocument("doc_1858_fort_point_counterscarp_blueprint")!;
    for (const [i, progress] of WALK.entries()) {
      const claimed = progress.acquiredItemIds.includes(RING_ITEM);
      if (!claimed) {
        expect(isDocumentUnlocked(progress, blueprint), `blueprint at step ${i}`).toBe(false);
        expect(progress.clues, `step ${i}`).not.toContain("clue_bastion_ring_tidal_coordinates");
        expect(isHotspotEligible(progress, hotspotById("hotspot_4d_clue_bastion_ring_tidal_coordinates")!), `step ${i}`).toBe(false);
      }
    }
    // Once the ring is in hand the plan surfaces as before.
    expect(WALK.some((progress) => isDocumentUnlocked(progress, blueprint))).toBe(true);
  });

  it("keeps both Fort clues clickable after they are found, reopening their plates", () => {
    for (const [clueId, hotspotId] of [["clue_foghorn_triangulation_bearing", "hotspot_4c_clue_foghorn_triangulation_bearing"],
      ["clue_bastion_ring_tidal_coordinates", "hotspot_4d_clue_bastion_ring_tidal_coordinates"]] as const) {
      const found = WALK.filter((progress) => progress.clues.includes(clueId));
      expect(found.length, clueId).toBeGreaterThan(0);
      for (const progress of found) {
        expect(isRereadableClue(progress, clueId), clueId).toBe(true);
        expect(isHotspotEligible(progress, hotspotById(hotspotId)!), hotspotId).toBe(true);
      }
    }
  });

  it("holds the magazine grate shut exactly while the trap holds", () => {
    expect(Object.keys(FORT_STORY_DOORS)).toEqual([MAGAZINE_GRATE_DOOR]);
    const trapped = WALK.filter((progress) => storyShutDoors(progress).length > 0);
    expect(trapped.length).toBeGreaterThan(0);
    for (const progress of WALK) {
      const held = progress.flags.includes("trapped_in_fort_point_magazine") && !progress.flags.includes("escaped_fort_point_magazine");
      expect(storyShutDoors(progress)).toEqual(held ? [MAGAZINE_GRATE_DOOR] : []);
    }
  });
});

// --------------------------------------------------------------------------- 3. geometry
const MAX_FLOAT = 0.012;
const MAX_SINK = 0.004;
const RAY_START = 0.02;
const RAY_REACH = 0.25;

const zoneMatrix = (zone: FortZone) => {
  const origin = FORT_ZONE_ORIGINS[FORT_ZONES[zone] as keyof typeof FORT_ZONE_ORIGINS];
  return new Matrix4().compose(new Vector3(...origin.position),
    new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), origin.yawQuarterTurns * Math.PI / 2), new Vector3(1, 1, 1));
};

/** Probe one card's quads: every corner and quad centre, along the card normal. */
function probeDecal(decal: FortDecal, meshes: readonly Mesh[]): string[] {
  const problems: string[] = [];
  const toLevel = zoneMatrix(decal.zone);
  const rotation = new Quaternion().setFromRotationMatrix(toLevel);
  const normal = new Vector3(...decal.normal).normalize().applyQuaternion(rotation);
  const expected = decal.support.object;
  const ray = new Raycaster();
  for (const [q, quad] of decalQuads(decal).entries()) {
    const centre = quad.corners.reduce((sum, corner) => sum.add(corner), new Vector3()).multiplyScalar(0.25);
    for (const [i, local] of [...quad.corners, centre].entries()) {
      const where = `${q > 0 ? `segment ${q} ` : ""}${i === 4 ? "centre" : `corner ${i + 1}`}`;
      const point = local.clone().applyMatrix4(toLevel);
      ray.set(point.clone().addScaledVector(normal, RAY_START), normal.clone().negate());
      ray.far = RAY_START + RAY_REACH;
      const hit: Intersection | undefined = ray.intersectObjects(meshes as Mesh[], false)[0];
      if (!hit) { problems.push(`${where}: nothing under it`); continue; }
      const gap = hit.distance - RAY_START;
      if (gap > MAX_FLOAT) problems.push(`${where}: floats ${(gap * 1000).toFixed(0)} mm off ${hit.object.name}`);
      if (gap < -MAX_SINK) problems.push(`${where}: sunk ${(-gap * 1000).toFixed(0)} mm into ${hit.object.name}`);
      if (hit.face && Math.abs(hit.face.normal.dot(normal)) < 0.9) problems.push(`${where}: on a surface at an angle (${hit.object.name})`);
      if (hit.object.name !== expected) problems.push(`${where}: on ${hit.object.name}, not ${expected}`);
    }
  }
  return problems;
}

describe.skipIf(!existsSync(FORT_GLB))("Fort Point painted cards sit on real geometry", () => {
  let level: readonly Mesh[] = [];
  beforeAll(async () => { level = (await loadLevelMeshes(FORT_GLB)).meshes; });

  it.each(["laptop", "ultra"] as const)("seats every card centre and corner on its named face on %s", (tier) => {
    const ultraOnly = new Set<string>(tier === "ultra" ? [] : markersJson.tierNodes.ultraOnly);
    const failures: string[] = [];
    for (const decal of FORT_DECALS) {
      // Probe in the first story state that shows the card, with the story nodes and props of that state.
      const state = WALK.find((progress) => gateOpen(progress, decal.gate)) ?? WALK[0]!;
      const hidden = new Set(Object.entries(STORY_NODES).filter(([, spec]) => !gateOpen(state, spec)).map(([name]) => name));
      const sealed = gateOpen(state, RELIQUARY_SEALED);
      const gallery = zoneMatrix("4d");
      const props = [
        ...partsToMeshes("fort-4d-reliquary-brass", sealed ? buildSealedReliquary() : buildOpenedReliquary(), gallery),
        ...(sealed ? partsToMeshes("fort-4d-reliquary-wax", buildSealedWax(), gallery) : []),
      ];
      const meshes = [...level.filter((mesh) => !ultraOnly.has(mesh.name) && !hidden.has(mesh.name)), ...props];
      const problems = probeDecal(decal, meshes);
      if (problems.length) failures.push(`${decal.zone} tile ${decal.tile} (${decal.says.slice(0, 40)}): ${problems.join("; ")}`);
    }
    expect(failures).toEqual([]);
  });

  it("bends the traverse numerals along the chiselled circle: 300 to 320 on their degrees, clear of the notches", () => {
    const strip = FORT_DECALS.find((decal) => decal.tile === 6)!;
    const { pivot, fromDeg, toDeg } = strip.arc!;
    // 52.5 px and 974 px of 1024 are the 300 and 320 ticks: bearing 40 + (azimuth - 310) about the pintle.
    const bearingAt = (pixel: number) => fromDeg + (pixel / 1024) * (toDeg - fromDeg);
    expect(bearingAt(52.5)).toBeCloseTo(30, 2);
    expect(bearingAt(974)).toBeCloseTo(50, 2);
    expect(Math.hypot(strip.centre[0] - pivot[0], strip.centre[2] - pivot[2])).toBeCloseTo(TRAVERSE_RADIUS, 3);
    // Inner edge outboard of the notch ring (r <= 2.93 m), outer edge inboard of the curb's edge (3.15 m).
    expect(TRAVERSE_RADIUS - strip.size[1] / 2).toBeGreaterThan(2.95);
    expect(TRAVERSE_RADIUS + strip.size[1] / 2).toBeLessThan(3.14);
    expect(PROUD).toBeLessThan(MAX_FLOAT);
  });

  it("puts every directional hotspot marker within 15 cm in front of its object (no floating points)", () => {
    // The two openings: the munition arch the ambush is shouted through, and the seaward loophole.
    const openings = new Set(["hotspot_4b_dialogue_magazine_ambush", "hotspot_4d_gallery_loophole"]);
    const ray = new Raycaster();
    const failures: string[] = [];
    for (const zone of Object.keys(FORT_ZONES) as FortZone[]) {
      for (const hotspot of ZONE_SCENES[FORT_ZONES[zone]]!.hotspots) {
        if (!hotspot.facing || !hotspot.markerPosition || openings.has(hotspot.hotspotId)) continue;
        const state = WALK.find((progress) => isHotspotEligible(progress, hotspot));
        if (!state) continue;
        const hidden = new Set(Object.entries(STORY_NODES).filter(([, spec]) => !gateOpen(state, spec)).map(([name]) => name));
        const sealed = gateOpen(state, RELIQUARY_SEALED);
        const trapped = storyShutDoors(state).length > 0;
        const quoins = gateOpen(state, RACK_QUOINS_GATE) ? [...buildQuoinWood(), ...buildQuoinScales(), ...buildQuoinRings()] : [];
        const props = [
          ...partsToMeshes("reliquary", sealed ? [...buildSealedReliquary(), ...buildSealedWax()] : buildOpenedReliquary(), zoneMatrix("4d")),
          ...partsToMeshes("grate", [...buildGrate(trapped), ...quoins], zoneMatrix("4b")),
        ];
        const meshes = [...level.filter((mesh) => !hidden.has(mesh.name)), ...props];
        const [nx, , nz] = hotspot.facing.normal;
        // Behind the marker (into the face it answers from), or below it for something lying on a top.
        const hit = [new Vector3(-nx, 0, -nz).normalize(), new Vector3(0, -1, 0)].some((direction) => {
          ray.set(new Vector3(...hotspot.markerPosition!), direction);
          ray.far = 0.15;
          return ray.intersectObjects(meshes as Mesh[], false).length > 0;
        });
        if (!hit) failures.push(`${hotspot.hotspotId}: nothing within 15 cm behind or below its marker`);
      }
    }
    expect(failures).toEqual([]);
  });
});

// --------------------------------------------------------------------------- 4. reach
function compile(open: ReadonlySet<string>): CollisionWorld {
  const nav = levelNavigation(markers, markers.zones[0]!.spawn.position, open);
  const compiled = compileCollisionWorld(nav.bounds, nav.geometry);
  if (!compiled.ok) throw new Error(compiled.reason);
  return compiled.value;
}
const ALL_DOORS = new Set(markers.doors.map((door) => door.doorId));
const TRAP_DOORS = new Set([...ALL_DOORS].filter((doorId) => doorId !== MAGAZINE_GRATE_DOOR));
const eyeOf = (feet: Vector3) => feet.clone().setY(feet.y + DEFAULT_CAPSULE.skin + DEFAULT_CAPSULE.eyeHeight);
const nodeFeet = (world: CollisionWorld, zoneId: ZoneId, nodeId: string) => {
  const node = adopted.modules[zoneId].cameraNodes.find((entry) => entry.nodeId === nodeId)!;
  const support = markers.nav.supports.filter((entry) => entry.y <= node.position[1] - 1
    && node.position[0] >= entry.minXZ[0] && node.position[0] <= entry.maxXZ[0]
    && node.position[2] >= entry.minXZ[1] && node.position[2] <= entry.maxXZ[1]).sort((a, b) => b.y - a.y)[0]!;
  const feet = new Vector3(node.position[0], support.y + DEFAULT_CAPSULE.skin, node.position[2]);
  expect(isFeetValid(world, feet), nodeId).toBe(true);
  return feet;
};

/** Grid stances (0.2 m) on the given walk component that can reach, face and see the hotspot. */
function stances(world: CollisionWorld, hotspot: HotspotAnchor3D, component: number): number {
  const [hx, hy, hz] = hotspot.position;
  const aim = new Vector3(...(hotspot.markerPosition ?? hotspot.position));
  const radius = hotspot.interactionRadiusMeters;
  let count = 0;
  for (const support of markers.nav.supports) {
    if (support.y > hy + 0.6 || support.y < hy - 3.2) continue;
    for (let x = Math.max(support.minXZ[0], hx - radius); x <= Math.min(support.maxXZ[0], hx + radius); x += 0.2) {
      for (let z = Math.max(support.minXZ[1], hz - radius); z <= Math.min(support.maxXZ[1], hz + radius); z += 0.2) {
        const feet = new Vector3(x, support.y + DEFAULT_CAPSULE.skin, z);
        const eye = eyeOf(feet);
        const reach = Math.min(eye.distanceTo(new Vector3(hx, hy, hz)), Math.hypot(hx - x, hz - z));
        if (reach > radius || !isOnHotspotFront(hotspot, eye)) continue;
        if (!isFeetValid(world, feet) || walkComponentAt(world, feet) !== component) continue;
        if (hasLineOfSight(world, eye, aim, { allowEmbeddedTarget: !hotspot.markerPosition && !hotspot.facing })) count += 1;
      }
    }
  }
  return count;
}

describe("Fort Point reach: Free-Roam, Classic and the magazine trap", () => {
  const open = compile(ALL_DOORS);
  const trap = compile(TRAP_DOORS);
  const home = walkComponentAt(open, nodeFeet(open, "zone_4a_fort_courtyard", "node_4a_sally_port_entry"));
  const chamber = walkComponentAt(trap, nodeFeet(trap, "zone_4b_powder_magazine", MAGAZINE_TRAP_CAMERA_NODE));
  const hall = walkComponentAt(trap, nodeFeet(trap, "zone_4b_powder_magazine", "node_4b_casemate_tier2_gallery"));

  it("shuts the trapped sleuth into the chamber: the grate's solid splits the magazine, and nothing else does", () => {
    expect(chamber).toBeGreaterThanOrEqual(0);
    expect(hall).not.toBe(chamber);
    expect(walkComponentAt(trap, nodeFeet(trap, "zone_4b_powder_magazine", "node_4b_copper_ordnance_bench"))).toBe(chamber);
    for (const nodeId of ["node_4b_magazine_iron_grate", "node_4b_saltpetre_barrel_vault", "node_4b_spiral_stair_landing"]) {
      expect(walkComponentAt(trap, nodeFeet(trap, "zone_4b_powder_magazine", nodeId)), nodeId).toBe(hall);
    }
    // Grate open: one walk component from the courtyard to the bench.
    expect(walkComponentAt(open, nodeFeet(open, "zone_4b_powder_magazine", MAGAZINE_TRAP_CAMERA_NODE))).toBe(home);
  });

  it("gives every Fort hotspot that can go live a Free-Roam stance with line of sight (trap spots from inside the chamber)", () => {
    const blind: string[] = [];
    for (const zone of Object.keys(FORT_ZONES) as FortZone[]) {
      for (const hotspot of ZONE_SCENES[FORT_ZONES[zone]]!.hotspots) {
        const live = WALK.filter((progress) => isHotspotEligible(progress, hotspot));
        if (live.length === 0 && hotspot.target.kind !== "transition") continue;
        const trappedOnly = live.length > 0 && live.every((progress) => storyShutDoors(progress).length > 0);
        const count = trappedOnly ? stances(trap, hotspot, chamber) : stances(open, hotspot, home);
        if (count === 0) blind.push(`${hotspot.hotspotId}${trappedOnly ? " (trapped)" : ""}`);
      }
    }
    expect(blind).toEqual([]);
  });

  it("gives every live Fort hotspot a Classic camera with a clear view (legacy through-wall doors aside)", () => {
    const controller = new DualNavController({ zone: ZONE_SCENES.zone_4a_fort_courtyard!, embeddedNodePolicy: "trust-authored-shot" });
    const blind: string[] = [];
    for (const zoneId of Object.values(FORT_ZONES)) {
      controller.loadZone(ZONE_SCENES[zoneId]!, { mode: "classic" });
      for (const message of controller.diagnostics) {
        const id = /hotspot "([^"]+)" has no unobstructed sight line/.exec(message)?.[1];
        if (id && !LEGACY_CLASSIC_HOTSPOTS.has(id)) blind.push(id);
      }
    }
    expect(blind).toEqual([]);
  });

  it("stops Classic glides at the shut grate: from the chamber no step reaches the hall until the bar is lifted", () => {
    const zone = ZONE_SCENES.zone_4b_powder_magazine!;
    const controller = new DualNavController({ zone, initialMode: "classic", startNodeId: MAGAZINE_TRAP_CAMERA_NODE, embeddedNodePolicy: "trust-authored-shot" });
    const hallNodes = ["node_4b_magazine_iron_grate", "node_4b_saltpetre_barrel_vault", "node_4b_casemate_tier2_gallery", "node_4b_spiral_stair_landing"];
    const shut = levelNavigation(markers, markers.zones[0]!.spawn.position, new Set([...TRAP_DOORS]));
    expect(controller.setNavigation(shut.bounds, shut.geometry).ok).toBe(true);
    for (const nodeId of hallNodes) {
      if (!Object.values(zone.cameraNodes.find((node) => node.nodeId === MAGAZINE_TRAP_CAMERA_NODE)!.neighbors).includes(nodeId)) continue;
      expect(controller.goToNode(nodeId).ok, `trapped: ${nodeId}`).toBe(false);
    }
    expect(controller.availableSteps().map((step) => step.targetId).filter((id) => hallNodes.includes(id))).toEqual([]);
    const reopened = levelNavigation(markers, markers.zones[0]!.spawn.position, ALL_DOORS);
    expect(controller.setNavigation(reopened.bounds, reopened.geometry).ok).toBe(true);
    expect(controller.goToNode("node_4b_magazine_iron_grate").ok).toBe(true);
  });

  it("closes the grate's solid in the level driver while held, never reopens it on approach, and frees it after the escape", () => {
    const compiled: CollisionWorld[] = [];
    const nav: LevelNavHost = {
      state: "free",
      capsuleState: undefined,
      setNavigation: (bounds, geometry) => {
        const world = compileCollisionWorld(bounds, geometry);
        if (world.ok) compiled.push(world.value);
        return world;
      },
      placeFeet: () => ({ ok: true, value: undefined }),
    };
    storyShutDoorStore.setState({ doorIds: [] });
    const driver = new LevelDriver(adopted, nav, {
      canEnter: () => true, enterSeamless: () => true, hasVisited: () => true, blocked: () => undefined,
    }, "zone_4b_powder_magazine");
    expect(driver.isDoorOpen(MAGAZINE_GRATE_DOOR)).toBe(true);
    storyShutDoorStore.setState({ doorIds: [MAGAZINE_GRATE_DOOR] });
    driver.frame(1 / 60, 0, false);
    expect(driver.isDoorOpen(MAGAZINE_GRATE_DOOR)).toBe(false);
    expect(driver.isStoryHeld(MAGAZINE_GRATE_DOOR)).toBe(true);
    expect(driver.open(MAGAZINE_GRATE_DOOR)).toBe(false);
    driver.settleDoors();
    expect(driver.doorAmount(MAGAZINE_GRATE_DOOR)).toBe(0);
    // A reload inside the trap starts with it shut.
    // The recompiled world is the trap world: chamber and hall apart.
    const shutWorld = compiled.at(-1)!;
    expect(walkComponentAt(shutWorld, nodeFeet(shutWorld, "zone_4b_powder_magazine", MAGAZINE_TRAP_CAMERA_NODE)))
      .not.toBe(walkComponentAt(shutWorld, nodeFeet(shutWorld, "zone_4b_powder_magazine", "node_4b_casemate_tier2_gallery")));
    driver.enter("zone_4b_powder_magazine");
    expect(driver.isDoorOpen(MAGAZINE_GRATE_DOOR)).toBe(false);
    storyShutDoorStore.setState({ doorIds: [] });
    driver.frame(1 / 60, 16, false);
    driver.settleDoors();
    expect(driver.isDoorOpen(MAGAZINE_GRATE_DOOR)).toBe(true);
    expect(driver.doorAmount(MAGAZINE_GRATE_DOOR)).toBe(1);
    const freedWorld = compiled.at(-1)!;
    expect(walkComponentAt(freedWorld, nodeFeet(freedWorld, "zone_4b_powder_magazine", MAGAZINE_TRAP_CAMERA_NODE)))
      .toBe(walkComponentAt(freedWorld, nodeFeet(freedWorld, "zone_4b_powder_magazine", "node_4b_casemate_tier2_gallery")));
    driver.dispose();
  });
});

describe("Fort Point magazine trap in the game store", () => {
  const ambushState = () => {
    const before = WALK.find((progress) => objectiveIs(progress, AMBUSH_NODE))!;
    return enterZone(before, "zone_4b_powder_magazine").progress;
  };
  const makeStore = () => {
    const handoffs: [string, string, string][] = [];
    const restores: unknown[] = [];
    const store = createGameStore({
      services: {
        storage: createMemorySaveStorage(),
        playtestStorage: createMemorySaveStorage(),
        nav: {
          snapshot: () => ({ zoneId: "zone_4b_powder_magazine", mode: "free", marker: "pre-trap" }),
          restore: (snapshot) => void restores.push(snapshot),
          handoff: (zoneId, node, mode) => void handoffs.push([zoneId, node, mode]),
        },
      },
    });
    store.setState({ phase: "playing", dialogue: null, cinematic: null, progress: ambushState(), secondChance: null, transition: null });
    return { store, handoffs, restores };
  };

  it("stands the sleuth in the chamber and bars the grate when the ambush slams it", () => {
    const { store, handoffs } = makeStore();
    storyShutDoorStore.setState({ doorIds: [] });
    expect(store.getState().interactHotspot(hotspotById("hotspot_4b_dialogue_magazine_ambush")!)).toBe("dialogue");
    for (let guard = 0; guard < 20 && store.getState().dialogue?.phase !== "choices"; guard += 1) store.getState().advanceDialogueLine();
    store.getState().chooseDialogue("magazine_rattle_bars_and_gather_kit");
    for (let guard = 0; guard < 20 && !store.getState().progress.flags.includes("trapped_in_fort_point_magazine"); guard += 1) {
      store.getState().advanceDialogueLine();
    }
    expect(store.getState().progress.flags).toContain("trapped_in_fort_point_magazine");
    expect(handoffs).toContainEqual(["zone_4b_powder_magazine", MAGAZINE_TRAP_CAMERA_NODE, expect.any(String)]);
    expect(storyShutDoorStore.getState().doorIds).toEqual([MAGAZINE_GRATE_DOOR]);
  });

  it("does the same when the rig is taken first, and Second Chance reopens the grate", () => {
    const { store, handoffs, restores } = makeStore();
    expect(store.getState().interactHotspot(hotspotById("hotspot_4b_item_civil_war_ramrod_hook_kit")!)).toBe("item");
    expect(handoffs.at(-1)).toEqual(["zone_4b_powder_magazine", MAGAZINE_TRAP_CAMERA_NODE, expect.any(String)]);
    expect(storyShutDoorStore.getState().doorIds).toEqual([MAGAZINE_GRATE_DOOR]);
    store.getState().closeExamine();
    expect(store.getState().triggerSecondChance()).toBe(true);
    expect(store.getState().rewindSecondChance()).toBe(true);
    expect(store.getState().progress.flags).not.toContain("trapped_in_fort_point_magazine");
    expect(storyShutDoorStore.getState().doorIds).toEqual([]);
    expect(restores.at(-1)).toEqual({ zoneId: "zone_4b_powder_magazine", mode: "free", marker: "pre-trap" });
  });

  it("loads a save made inside the trap with the sleuth in the chamber, whatever pose it recorded", () => {
    const { store } = makeStore();
    store.getState().interactHotspot(hotspotById("hotspot_4b_item_civil_war_ramrod_hook_kit")!);
    const trapped = store.getState().progress;
    const storage = createMemorySaveStorage();
    writeSave(storage, "slot_1", { progress: trapped, nav: { zoneId: "zone_4b_powder_magazine", mode: "classic", nodeId: "node_4b_casemate_tier2_gallery" },
      secondChance: null, seenCinematics: [], dialogue: null, secondChanceFailure: null });
    const handoffs: [string, string, string][] = [];
    const restores: unknown[] = [];
    const reloaded = createGameStore({ services: { storage, playtestStorage: createMemorySaveStorage(),
      nav: { snapshot: () => null, restore: (snapshot) => void restores.push(snapshot), handoff: (zoneId, node, mode) => void handoffs.push([zoneId, node, mode]) } } });
    storyShutDoorStore.setState({ doorIds: [] });
    expect(reloaded.getState().loadSlot("slot_1")).toBe(true);
    expect(handoffs).toEqual([["zone_4b_powder_magazine", MAGAZINE_TRAP_CAMERA_NODE, "classic"]]);
    expect(restores).toEqual([]);
    expect(storyShutDoorStore.getState().doorIds).toEqual([MAGAZINE_GRATE_DOOR]);
  });
});
