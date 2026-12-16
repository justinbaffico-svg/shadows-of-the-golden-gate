import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Matrix4, Quaternion, Raycaster, Vector3, type Intersection, type Mesh } from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { CANONICAL_CLUES, type ClueId } from "../src/contracts/clues.js";
import type { ZoneId } from "../src/contracts/zones.js";
import { EVIDENCE_PLATES, evidenceFor, evidenceImage, type EvidenceId } from "../src/data/examine/evidence.js";
import { WHARF_EVIDENCE_PLATES } from "../src/data/examine/plates-wharf.js";
import wharfAtlas from "../src/data/finds/wharf-atlas.json";
import { FOG_BELL_SNOOP_NODE, WHARF_STORY_NODES, type WharfFindZone, type WharfStoryNodeSpec } from "../src/data/finds/wharf.js";
import { DualNavController } from "../src/engine/camera/DualNavController.js";
import { LEGACY_CLASSIC_HOTSPOTS } from "../src/engine/camera/legacy-classic-hotspots.js";
import { DEFAULT_CAPSULE } from "../src/engine/collision/types.js";
import { compileCollisionWorld, isFeetValid } from "../src/engine/collision/world.js";
import wharfMarkers from "../src/levels/data/level_3_wharf.markers.json";
import { levelNavigation } from "../src/levels/navigation.js";
import { LEVELS, LEVEL_VISIBILITY } from "../src/levels/registry.js";
import type { LevelMarkers } from "../src/levels/types.js";
import { ZONE_SCENES } from "../src/scenes/index.js";
import { cardCentre, cardCorners, cardNormal, RADAR_CHART, WHARF_CARDS, WHARF_FINDS, type WharfCard, type WharfFind } from "../src/scenes/loc3_wharf/WharfFindCards.js";
import { oracleBoardParts } from "../src/scenes/loc3_wharf/WharfOracle.js";
import { ZONE_3C_HOTSPOTS } from "../src/scenes/loc3_wharf/Zone3cPennyArcade.js";
import type { HotspotAnchor3D, StoryGate } from "../src/scenes/types.js";
import { isHotspotEligible, isRereadableClue, storyGateOpen } from "../src/state/hotspots.js";
import { advancePlaytestObjective } from "../src/state/playtest-cases.js";
import { canEnterZone, createInitialProgress, deriveObjectives, isCaseClosed, reconcileProgress, type ProgressState } from "../src/state/progression.js";
import { STORY_INDEX } from "../src/state/story-data.js";
import { loadLevelMeshes, partsToMeshes } from "./support/level-geometry.js";

/**
 * Round 4 find standard for Fisherman's Wharf (docs/specs/wharf-finds-manifest.md), the same
 * three checks as Hawthorne House (tests/find-standard.test.ts) plus the Wharf's own:
 *  1. Manifest: every find and painted card names its zone, support, words and story gate, and
 *     every support is real (level script, glb story node or a React prop of the Wharf).
 *  2. Story timing, walking the whole story: no hotspot on a find or story node is live while it
 *     is hidden, nothing a pickup or inspection beat reveals shows early, every glb story node is
 *     seen before the step that hands it over, and the chandlery stays bolted until the snoop.
 *  3. Geometry: every painted card's centre and four corners against level_3_wharf.glb.
 *  4. Reach: every Wharf hotspot from some Classic shot and some Free-Roam stance, none on the
 *     legacy Classic fallback.
 */

const ROOT = resolve(__dirname, "..");
const markers = LEVELS.find((level) => level.levelId === "level_3_wharf")!.markers as LevelMarkers<ZoneId>;
const ZONES: Record<WharfFindZone, ZoneId> = {
  "3a": "zone_3a_cable_turnaround", "3b": "zone_3b_pier43_boardwalk", "3c": "zone_3c_penny_arcade",
  "3d": "zone_3d_chandlery_office", "3e": "zone_3e_cable_sheave_vault",
};
const STORY_NODES: Readonly<Record<string, WharfStoryNodeSpec>> = WHARF_STORY_NODES;
const FINDS: Readonly<Record<string, WharfFind>> = WHARF_FINDS;
const CARDS: readonly WharfCard[] = [...WHARF_CARDS, RADAR_CHART];
const hotspotsOf = (zone: WharfFindZone): readonly HotspotAnchor3D[] => ZONE_SCENES[ZONES[zone]]!.hotspots;
const allWharfHotspots = (Object.keys(ZONES) as WharfFindZone[]).flatMap(hotspotsOf);
const LEVEL_SCRIPT = ["level_3_wharf.py", "level_3_wharf_parts.py"]
  .map((file) => resolve(ROOT, "tools/blender/levels", file)).filter(existsSync).map((path) => readFileSync(path, "utf8")).join("\n");
const PROP_SOURCES = ["WharfFindCards.tsx", "WharfOracle.tsx", "WharfStoryProps.tsx"]
  .map((file) => readFileSync(resolve(ROOT, "src/scenes/loc3_wharf", file), "utf8")).join("\n");

/** Wharf finds the normal story never shows, and why (the object is still correct if a save lands there). */
const NEVER_SEEN_IN_PLAY: Readonly<Record<string, string>> = {
  item_cloned_voicemail_microcassette:
    "Puzzle 21 hands the tape over as the safe opens, and the voicemail storyboard then carries the sleuth home (QA-14).",
};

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
/** The story fields of a gate (a story node spec also carries its zone, words and hotspots). */
const gateKey = ({ condition, retireWhen, requiredNodeIds, untilAcquired }: StoryGate) =>
  JSON.stringify({ condition, retireWhen, requiredNodeIds, untilAcquired });
/** Hotspots sitting on a find: its item, its clue, or its painted close-up. */
const onFind = (id: string, find: WharfFind) => hotspotsOf(find.zone).filter((hotspot) =>
  (hotspot.target.kind === "item" && hotspot.target.itemId === find.item)
  || (hotspot.target.kind === "clue" && hotspot.target.clueId === id)
  || (hotspot.target.kind === "exhibit" && hotspot.target.id === id));

// --------------------------------------------------------------------------- 1. manifest
describe("Wharf finds manifest", () => {
  it("declares zone, support, words and story gate for every find and painted card", () => {
    const problems: string[] = [];
    for (const [id, find] of Object.entries(FINDS)) {
      if (!ZONES[find.zone]) problems.push(`${id}: zone`);
      if (!find.support?.object || !find.support.kind) problems.push(`${id}: support`);
      if (!find.says?.trim()) problems.push(`${id}: says`);
      if (!find.gate) problems.push(`${id}: gate`);
      if (!(id in EVIDENCE_PLATES)) problems.push(`${id}: no painted close-up`);
    }
    for (const card of CARDS) {
      if (!card.support?.object || !card.says?.trim() || !card.gate) problems.push(`${card.tile} @${card.centre}: incomplete`);
      if (!(card.tile in wharfAtlas.tiles)) problems.push(`${card.tile}: not in the atlas`);
      if (card.find && !(card.find in FINDS)) problems.push(`${card.tile}: unknown find ${card.find}`);
      // A find's own painted face shares the find's gate (an item's face may also leave when it is taken).
      if (card.find && gateKey(card.gate) !== gateKey({ ...FINDS[card.find]!.gate, untilAcquired: card.gate.untilAcquired })) {
        problems.push(`${card.tile}: gate differs from its find ${card.find}`);
      }
    }
    expect(problems).toEqual([]);
  });

  it("names a real support: a level script object, a glb story node or a Wharf React prop", () => {
    const missing = [...Object.values(FINDS), ...CARDS].map((entry) => entry.support).filter((support) =>
      support.on === "model" ? !(support.object in STORY_NODES)
        : support.on === "level" ? !LEVEL_SCRIPT.includes(`"${support.object}"`)
          : !PROP_SOURCES.includes(`"${support.object}"`) && !PROP_SOURCES.includes(`function ${support.object}`));
    expect(missing).toEqual([]);
  });

  it("uses all 21 atlas tiles", () => {
    const used = new Set([...WHARF_CARDS.map((card) => card.tile), "flying_cloud_painting", "safe_dial_face"]);
    expect(Object.keys(wharfAtlas.tiles).filter((tile) => !used.has(tile))).toEqual([]);
  });

  it("registers all eleven story nodes with the level, with hotspots that exist", () => {
    expect(LEVEL_VISIBILITY.level_3_wharf!.storyNodes).toBe(WHARF_STORY_NODES);
    expect(Object.keys(STORY_NODES)).toHaveLength(11);
    const ids = new Set(allWharfHotspots.map((hotspot) => hotspot.hotspotId));
    for (const [name, spec] of Object.entries(STORY_NODES)) {
      expect(spec.description, name).toBeTruthy();
      for (const id of spec.hotspotIds) expect(ids.has(id), `${name} -> ${id}`).toBe(true);
    }
  });
});

// --------------------------------------------------------------------------- 2. story timing
describe("Wharf story timing (nothing visible or clickable before the story reveals it)", () => {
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
        const hotspot = allWharfHotspots.find((candidate) => candidate.hotspotId === id)!;
        const at = WALK.findIndex((progress) => isHotspotEligible(progress, hotspot) && !gateOpen(progress, spec));
        if (at >= 0) early.push(`${id} live while ${name} is hidden (step ${at})`);
      }
    }
    expect(early).toEqual([]);
  });

  it("shows a pickup or inspection find only once its beat can start, and by the time it is the objective", () => {
    const problems: string[] = [];
    for (const [id, find] of Object.entries(FINDS)) {
      const beats = [...(STORY_INDEX.nodesUnlockingClue.get(id as ClueId) ?? []),
        ...(find.item ? STORY_INDEX.nodesGrantingItem.get(find.item) ?? [] : [])]
        .filter((node) => node.kind === "physical_inspection" || node.kind === "item_pickup");
      for (const beat of beats) {
        const before = WALK.findIndex((progress) => gateOpen(progress, find.gate)
          && !beat.requiresNodeIds.every((nodeId) => progress.completedNodeIds.includes(nodeId)));
        if (before >= 0) problems.push(`${id} shows at step ${before}, before ${beat.nodeId} can start`);
        const due = WALK.findIndex((progress) => deriveObjectives(progress)[0]?.nodeId === beat.nodeId);
        if (due < 0 || !gateOpen(WALK[due]!, find.gate)) problems.push(`${id} hidden when ${beat.nodeId} is the objective`);
      }
    }
    expect(problems).toEqual([]);
  });

  it("shows every find and card at some point of the story (one documented exception)", () => {
    const never = [...Object.entries(FINDS).map(([id, find]) => [id, find.gate] as const),
      ...CARDS.map((card) => [`${card.zone} ${card.tile}`, card.gate] as const)]
      .filter(([, gate]) => !WALK.some((progress) => gateOpen(progress, gate))).map(([id]) => id);
    expect(never).toEqual(Object.keys(NEVER_SEEN_IN_PLAY));
  });

  it("hides every story node with a beat gate at the start and shows every node when the walk needs it", () => {
    for (const [name, spec] of Object.entries(STORY_NODES)) {
      expect(gateOpen(WALK[0]!, spec) && "requiredNodeIds" in spec, `${name} open at the start despite a beat gate`).toBe(false);
      expect(WALK.some((progress) => gateOpen(progress, spec)), `${name} never shows`).toBe(true);
    }
  });

  it("stages every pickup node before the step that hands it over (an atomic award is never invisible)", () => {
    const problems: string[] = [];
    for (const [name, spec] of Object.entries(STORY_NODES)) {
      if (!spec.untilAcquired) continue;
      const taken = WALK.findIndex((progress) => progress.acquiredItemIds.includes(spec.untilAcquired!));
      if (taken <= 0) { problems.push(`${name}: never handed over`); continue; }
      if (!gateOpen(WALK[taken - 1]!, spec)) problems.push(`${name}: hidden in the step before ${spec.untilAcquired} is handed over`);
      if (WALK.slice(taken).some((progress) => gateOpen(progress, spec))) problems.push(`${name}: still shows after it is taken`);
    }
    expect(problems).toEqual([]);
  });

  it("keeps the binder and the watch-bell frame (and their clues) after the night search ends", () => {
    const from = WALK.findIndex((progress) => progress.completedNodeIds.includes(FOG_BELL_SNOOP_NODE));
    expect(from).toBeGreaterThan(0);
    for (const name of ["WharfHarborBinder", "WharfWatchBellFrame"] as const) {
      expect(WALK.slice(0, from).some((progress) => gateOpen(progress, STORY_NODES[name]!)), `${name} early`).toBe(false);
      expect(WALK.slice(from).every((progress) => gateOpen(progress, STORY_NODES[name]!)), `${name} disappears`).toBe(true);
    }
    const end = WALK.at(-1)!;
    for (const id of ["hotspot_3d_clue_ais_marina_sdr_spoofer_log", "hotspot_3d_clue_ship_watch_bells_cipher"]) {
      expect(isHotspotEligible(end, allWharfHotspots.find((hotspot) => hotspot.hotspotId === id)!), id).toBe(true);
    }
  });

  it("finds the watch-bell log inside the chandlery, not at the fog bell", () => {
    const rung = WALK.findIndex((progress) => progress.completedNodeIds.includes(FOG_BELL_SNOOP_NODE));
    expect(WALK[rung]!.clues).not.toContain("clue_ship_watch_bells_cipher");
    const beats = STORY_INDEX.nodesUnlockingClue.get("clue_ship_watch_bells_cipher")!;
    expect(beats.map((node) => [node.zoneId, node.kind])).toEqual([["zone_3d_chandlery_office", "physical_inspection"]]);
    expect(STORY_INDEX.nodesById.get(FOG_BELL_SNOOP_NODE)!.unlocksClues).toEqual([]);
  });

  it("keeps the chandlery bolted until the fog-bell snoop, from the pier and from the vault stair", () => {
    const doors = ["hotspot_3b_to_3d_chandlery_office", "hotspot_3e_to_3d_chandlery_office_trapdoor"]
      .map((id) => allWharfHotspots.find((hotspot) => hotspot.hotspotId === id)!);
    for (const progress of WALK) {
      const open = progress.completedNodeIds.includes(FOG_BELL_SNOOP_NODE);
      const check = canEnterZone({ ...progress, zoneId: "zone_3b_pier43_boardwalk" }, "zone_3d_chandlery_office");
      if (!open) expect(check.ok).toBe(false);
      else expect(!check.ok && check.reason === "locked").toBe(false);
      for (const door of doors) expect(isHotspotEligible(progress, door) && !open, door.hotspotId).toBe(false);
    }
    const before = WALK.find((progress) => progress.flags.includes("met_dante_castellano") && !progress.completedNodeIds.includes(FOG_BELL_SNOOP_NODE))!;
    expect(canEnterZone({ ...before, zoneId: "zone_3b_pier43_boardwalk" }, "zone_3d_chandlery_office")).toEqual({ ok: false, reason: "locked" });
  });

  it("credits saves made before the fog-bell and Sea-Cliff Ring splits with the new beats", () => {
    const end = WALK.at(-1)!;
    const old = { ...end, completedNodeIds: end.completedNodeIds.filter((id) =>
      id !== "act4_read_flying_cloud_watch_bell_log" && id !== "act3_take_sea_cliff_ring_from_oracle_drawer"), timeOfDay: "day" as const };
    const reconciled = reconcileProgress(old).progress;
    expect(reconciled.completedNodeIds).toEqual(expect.arrayContaining(["act4_read_flying_cloud_watch_bell_log", "act3_take_sea_cliff_ring_from_oracle_drawer"]));
  });
});

// --------------------------------------------------------------------------- plates
describe("Wharf painted close-ups", () => {
  const WHARF_CLUES = (Object.keys(CANONICAL_CLUES) as ClueId[]).filter((id) => CANONICAL_CLUES[id].sourceZoneId?.startsWith("zone_3"));

  it("wires eighteen plates: the six Wharf clues, nine pickups and three exhibits, each with art on disk", () => {
    const ids = Object.keys(WHARF_EVIDENCE_PLATES) as EvidenceId[];
    expect(ids).toHaveLength(18);
    expect(WHARF_CLUES.sort()).toEqual(ids.filter((id) => id.startsWith("clue_")).sort());
    for (const id of ids) {
      expect(evidenceFor(id), id).toBe(id);
      expect(existsSync(resolve(ROOT, "public", evidenceImage(id).replace(/^\//, ""))), id).toBe(true);
      expect(EVIDENCE_PLATES[id].caption, id).not.toMatch(/Otis|Dante|Castellano|Kowalski|Eleanor|Hawthorne|Nancy/);
    }
  });

  it("makes all six Wharf clues rereadable once found", () => {
    const end = WALK.at(-1)!;
    for (const id of WHARF_CLUES) expect(isRereadableClue(end, id), id).toBe(true);
  });
});

// --------------------------------------------------------------------------- 3. geometry
const MAX_FLOAT = 0.012;
const MAX_SINK = 0.004;
const RAY_START = 0.02;
const RAY_REACH = 0.25;
const GLB = resolve(ROOT, "public", wharfMarkers.glb.replace(/^\/+/, ""));
const zoneMatrix = (zone: WharfFindZone) => {
  const origin = markers.zones.find((entry) => entry.zoneId === ZONES[zone])!.origin;
  return new Matrix4().compose(new Vector3(...origin.position), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0),
    (origin.yawQuarterTurns ?? 0) * Math.PI / 2), new Vector3(1, 1, 1));
};

describe.skipIf(!existsSync(GLB))("Wharf painted cards sit on real geometry", () => {
  let level: Mesh[] = [];
  let nodeNames: readonly string[] = [];
  beforeAll(async () => {
    const loaded = await loadLevelMeshes(GLB);
    level = [...loaded.meshes];
    nodeNames = loaded.nodeNames;
  });

  it("every glb story node exists in the level", () => {
    expect(Object.keys(STORY_NODES).filter((name) => !nodeNames.includes(name))).toEqual([]);
  });

  it("every card: centre and corners within 12 mm above or 4 mm into a parallel support, no overhang", () => {
    const ultra = new Set(wharfMarkers.tierNodes.ultraOnly);
    // The Oracle's neural board (React prop), in level space.
    const board = partsToMeshes("oracleBoardParts", oracleBoardParts(),
      zoneMatrix("3c").multiply(new Matrix4().makeTranslation(0, 0, -3.2)));
    const failures: string[] = [];
    for (const card of CARDS) {
      // Probe in the first story state that shows the card, with that state's story nodes.
      const state = WALK.find((progress) => gateOpen(progress, card.gate)) ?? WALK[0]!;
      const hidden = new Set(Object.entries(STORY_NODES).filter(([, spec]) => !gateOpen(state, spec)).map(([name]) => name));
      const meshes = [...level.filter((mesh) => !ultra.has(mesh.name) && !hidden.has(mesh.name)), ...board];
      const toLevel = zoneMatrix(card.zone);
      const normal = cardNormal(card).applyQuaternion(new Quaternion().setFromRotationMatrix(toLevel));
      const points = [...cardCorners(card), cardCentre(card)].map((point) => point.applyMatrix4(toLevel));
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
      });
      if (problems.length) failures.push(`${card.zone} ${card.tile}: ${problems.join("; ")}`);
    }
    expect(failures).toEqual([]);
  });
});

// --------------------------------------------------------------------------- 4. reach
describe("Wharf hotspots: reachable in Classic and Free-Roam", () => {
  const nav = levelNavigation(markers, markers.zones[0]!.spawn.position, new Set(markers.doors.map((door) => door.doorId)));
  const compiled = compileCollisionWorld(nav.bounds, nav.geometry);
  if (!compiled.ok) throw new Error(compiled.reason);
  const world = compiled.value;

  it.each(Object.values(ZONES))("%s: every hotspot from some Classic shot, none on the legacy fallback", (zoneId) => {
    const zone = ZONE_SCENES[zoneId]!;
    const controller = new DualNavController({ zone, embeddedNodePolicy: "trust-authored-shot" });
    expect(controller.classicSightLineFallbackHotspotIds).toEqual([]);
    const seen = new Set<string>();
    for (const node of zone.cameraNodes) {
      for (let quarterTurns = 0; quarterTurns < 4; quarterTurns++) {
        for (const pitch of [0, ...node.panBounds.pitch]) {
          if (!controller.restore({ zoneId, mode: "classic", nodeId: node.nodeId, pan: { yaw: 0, pitch }, quarterTurns, yaw: 0, pitch: 0 }).ok) continue;
          for (const entry of controller.visibleHotspots()) seen.add(entry.hotspot.hotspotId);
        }
      }
    }
    expect(zone.hotspots.map((hotspot) => hotspot.hotspotId).filter((id) => !seen.has(id))).toEqual([]);
    expect(zone.hotspots.filter((hotspot) => LEGACY_CLASSIC_HOTSPOTS.has(hotspot.hotspotId)).map((hotspot) => hotspot.hotspotId)).toEqual([]);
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

  it("aims the Oracle eyes just proud of the case glass (exterior face z -2.546), facing the aisle", () => {
    for (const id of ["hotspot_3c_oracle_glass_eye", "hotspot_oracle_left_eye_pinhole"]) {
      const hotspot = ZONE_3C_HOTSPOTS.find((entry) => entry.hotspotId === id)!;
      expect(hotspot.markerPosition![2], id).toBeGreaterThan(-2.546);
      expect(hotspot.markerPosition![2], id).toBeLessThan(-2.53);
      expect(hotspot.facing?.normal, id).toEqual([0, 0, 1]);
    }
  });
});
