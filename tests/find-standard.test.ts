import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Euler, Matrix4, Quaternion, Raycaster, Vector3, type Intersection, type Mesh } from "three";
import { beforeAll, describe, expect, it } from "vitest";
import type { ZoneId } from "../src/contracts/zones.js";
import { HAWTHORNE_STORY_NODES, type StoryNodeSpec } from "../src/data/finds/hawthorne-house.js";
import hawthorneMarkers from "../src/levels/data/level_1_hawthorne_house.markers.json";
import presidioMarkers from "../src/levels/data/level_2_presidio.markers.json";
import { LEVEL_VISIBILITY } from "../src/levels/registry.js";
import { closetLedge, cardCorners, cardNormal, HOUSE_FINDS, houseCards, type Card, type Find, type FindZone } from "../src/scenes/loc1_victorian/FindCards.js";
import { SORTING_BENCH_POSITION } from "../src/scenes/loc1_victorian/zone_1d_cellar_workshop.js";
import { box } from "../src/scenes/loc1_victorian/merged-props.js";
import { BAY_GLASS_TRIANGLES, parlorTransomGeometry } from "../src/scenes/loc1_victorian/ParlorBayGlass.js";
import { detailBatches, manifestTray, roomObjects, type ObjectFace, type Room } from "../src/scenes/loc2_presidio/PresidioFinds.js";
import { ZONE_SCENES } from "../src/scenes/index.js";
import type { HotspotAnchor3D, StoryGate } from "../src/scenes/types.js";
import { isHotspotEligible, storyGateOpen } from "../src/state/hotspots.js";
import { advancePlaytestObjective } from "../src/state/playtest-cases.js";
import { createInitialProgress, deriveObjectives, isCaseClosed, type ProgressState } from "../src/state/progression.js";
import { STORY_INDEX } from "../src/state/story-data.js";
import { loadLevelMeshes, partsToMeshes } from "./support/level-geometry.js";

/**
 * Find presentation standard (docs/specs/hawthorne-finds-manifest.md).
 *  1. Manifest: every Hawthorne find and painted card declares its zone, its support, the line
 *     that names it and its story gate; every glb story node exists and names its hotspots.
 *  2. Story timing: walking the whole story, no hotspot on a find or story node is live while
 *     the object is hidden, and no DAG-revealed find shows before its beat can start.
 *  3. Geometry: every painted card (Hawthorne and the Presidio) lies on real geometry, at its
 *     centre and all four corners: no float, no buried edge, no overhang, a parallel surface of
 *     the declared kind.
 */

const ROOT = resolve(__dirname, "..");
const ZONES: Record<FindZone, ZoneId> = {
  "1a": "zone_1a_parlor", "1b": "zone_1b_turret_library", "1c": "zone_1c_guest_bedroom",
  "1d": "zone_1d_cellar_workshop", "1e": "zone_1e_hidden_staircase",
};
const PRESIDIO_ROOMS: Record<Room, ZoneId> = {
  archive: "zone_2a_military_archive", battery: "zone_2b_battery_overlook", bunker: "zone_2c_plotting_bunker",
};
const LEVEL_SCRIPT = ["level_1_hawthorne_house.py", "hawthorne_clues.py"]
  .map(file => resolve(ROOT, "tools/blender/levels", file)).filter(existsSync).map(path => readFileSync(path, "utf8")).join("\n");
const STORY_NODES: Readonly<Record<string, StoryNodeSpec>> = HAWTHORNE_STORY_NODES;
const FINDS: Readonly<Record<string, Find>> = HOUSE_FINDS;
const CARDS = houseCards();
const hotspotsOf = (zone: FindZone): readonly HotspotAnchor3D[] => ZONE_SCENES[ZONES[zone]]!.hotspots;
const allHouseHotspots = (Object.keys(ZONES) as FindZone[]).flatMap(hotspotsOf);

// --------------------------------------------------------------------------- story walk
/** Progress before each authored objective of the whole story, in walkthrough order. */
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

// --------------------------------------------------------------------------- 1. manifest
describe("Hawthorne finds manifest", () => {
  it("declares zone, support, words and story gate for every find and painted card", () => {
    const problems: string[] = [];
    for (const [id, find] of Object.entries(FINDS)) {
      if (!ZONES[find.zone]) problems.push(`${id}: zone`);
      if (!find.support?.object || !find.support.kind) problems.push(`${id}: support`);
      if (!find.says?.trim()) problems.push(`${id}: says`);
      if (!find.gate) problems.push(`${id}: gate`);
      if (find.size && (find.tile === undefined || !find.face)) problems.push(`${id}: a card needs tile and face`);
    }
    for (const card of CARDS) {
      if (!card.support?.object || !card.says?.trim() || !card.gate) problems.push(`tile ${card.tile} @${card.position}: incomplete`);
    }
    expect(problems).toEqual([]);
  });

  it("names a real support: a level script object, a glb story node, or a React prop in the house", () => {
    const sources = ["FindCards.tsx", "ParlorDisplayCase.tsx", "zone_1d_cellar_workshop.tsx", "CellarDumbwaiterProps.tsx"]
      .map(file => readFileSync(resolve(ROOT, "src/scenes/loc1_victorian", file), "utf8")).join("\n");
    const missing = [...Object.values(FINDS), ...CARDS].map(entry => entry.support).filter(support => support.on === "model"
      ? !(support.object in STORY_NODES)
      : support.on === "level"
        ? !LEVEL_SCRIPT.includes(`"${support.object}"`) && !(support.object in STORY_NODES)
        : !sources.includes(`"${support.object}"`) && !sources.includes(`function ${support.object}`));
    expect(missing).toEqual([]);
  });

  it("keeps painted cards to flat things: no card on a find that the level models in 3D", () => {
    const modelled = Object.entries(FINDS).filter(([, find]) => find.size && find.support.on === "model");
    expect(modelled.map(([id]) => id)).toEqual([]);
  });

  it("registers every story node with the level, with hotspots that exist", () => {
    expect(LEVEL_VISIBILITY.level_1_hawthorne_house!.storyNodes).toBe(HAWTHORNE_STORY_NODES);
    const ids = new Set(allHouseHotspots.map(hotspot => hotspot.hotspotId));
    for (const [name, spec] of Object.entries(STORY_NODES)) {
      expect(spec.description, name).toBeTruthy();
      for (const id of spec.hotspotIds) expect(ids.has(id), `${name} -> ${id}`).toBe(true);
    }
  });
});

// --------------------------------------------------------------------------- 2. story timing
describe("Hawthorne story timing (nothing visible or clickable before the story reveals it)", () => {
  /** Hotspots sitting on a find: same zone and the find's own spot. */
  const onFind = (id: string, find: Find) => hotspotsOf(find.zone).filter(hotspot =>
    hotspot.position.join() === find.position.join()
    || (hotspot.target.kind === "item" && hotspot.target.itemId === find.item)
    || (hotspot.target.kind === "clue" && hotspot.target.clueId === id));

  it("walks the whole story", () => {
    expect(WALK.length).toBeGreaterThan(60);
  });

  it("never offers a hotspot on a find while the find is hidden", () => {
    const early: string[] = [];
    for (const [id, find] of Object.entries(FINDS)) {
      for (const hotspot of onFind(id, find)) {
        const at = WALK.findIndex(progress => isHotspotEligible(progress, hotspot) && !gateOpen(progress, find.gate));
        if (at >= 0) early.push(`${hotspot.hotspotId} live before ${id} shows (step ${at})`);
      }
    }
    expect(early).toEqual([]);
  });

  it("never offers a hotspot on a glb story node while the node is hidden", () => {
    const early: string[] = [];
    for (const [name, spec] of Object.entries(STORY_NODES)) {
      for (const id of spec.hotspotIds) {
        const hotspot = allHouseHotspots.find(candidate => candidate.hotspotId === id)!;
        const at = WALK.findIndex(progress => isHotspotEligible(progress, hotspot) && !gateOpen(progress, spec));
        if (at >= 0) early.push(`${id} live while ${name} is hidden (step ${at})`);
      }
    }
    expect(early).toEqual([]);
  });

  it("shows a story-revealed find only once its beat can start, and by the time it is the objective", () => {
    const arrival = "act1_arrival_parlor";
    const problems: string[] = [];
    for (const [id, find] of Object.entries(FINDS)) {
      const beats = [...(STORY_INDEX.nodesUnlockingClue.get(id as never) ?? []),
        ...(find.item ? STORY_INDEX.nodesGrantingItem.get(find.item) ?? [] : [])]
        // The beats where the player finds the thing itself (not a summary beat like "study all three portraits").
        .filter(node => node.act === 1 && (node.kind === "physical_inspection" || node.kind === "item_pickup"));
      for (const beat of beats) {
        const prerequisites = beat.requiresNodeIds.filter(nodeId => nodeId !== arrival);
        const before = WALK.findIndex(progress => gateOpen(progress, find.gate)
          && !prerequisites.every(nodeId => progress.completedNodeIds.includes(nodeId)));
        if (before >= 0) problems.push(`${id} shows at step ${before}, before ${beat.nodeId} can start`);
        const due = WALK.findIndex(progress => deriveObjectives(progress)[0]?.nodeId === beat.nodeId);
        if (due >= 0 && !gateOpen(WALK[due]!, find.gate)) problems.push(`${id} hidden when ${beat.nodeId} is the objective`);
      }
    }
    expect(problems).toEqual([]);
  });

  it("hides every story node before its beat and shows it when the walk needs it", () => {
    for (const [name, spec] of Object.entries(STORY_NODES)) {
      expect(gateOpen(WALK[0]!, spec) && "requiredNodeIds" in spec, `${name} open at the start despite a beat gate`).toBe(false);
      expect(WALK.some(progress => gateOpen(progress, spec)), `${name} never shows`).toBe(true);
    }
  });
});

// --------------------------------------------------------------------------- 3. geometry
/** Gap tolerances (metres): a card may sit up to 12 mm proud of its support or 4 mm into it. */
const MAX_FLOAT = 0.012;
const MAX_SINK = 0.004;
const RAY_START = 0.02;
const RAY_REACH = 0.25;

interface Origin { position: readonly number[]; yawQuarterTurns?: number }
const originMatrix = (origin: Origin) => new Matrix4().compose(new Vector3(...(origin.position as [number, number, number])),
  new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), (origin.yawQuarterTurns ?? 0) * Math.PI / 2), new Vector3(1, 1, 1));
const zoneOrigin = (markers: { zones: { zoneId: string; origin: Origin }[] }, zoneId: string) =>
  originMatrix(markers.zones.find(zone => zone.zoneId === zoneId)!.origin);

interface SurfaceSpec { label: string; points: Vector3[]; normal: Vector3; kind?: Card["support"]["kind"]; prop?: string; node?: string; contactTolerance?: number }
interface SurfaceResult { label: string; problems: string[] }

function probeSurface(spec: SurfaceSpec, meshes: readonly Mesh[]): SurfaceResult {
  const problems: string[] = [];
  const ray = new Raycaster();
  spec.points.forEach((point, i) => {
    const where = i === spec.points.length - 1 ? "centre" : `corner ${i + 1}`;
    ray.set(point.clone().addScaledVector(spec.normal, RAY_START), spec.normal.clone().negate());
    ray.far = RAY_START + RAY_REACH;
    const hit: Intersection | undefined = ray.intersectObjects(meshes as Mesh[], false)[0];
    if (!hit) { problems.push(`${where}: nothing under it (overhang or floating > ${RAY_REACH} m)`); return; }
    const gap = hit.distance - RAY_START;
    if (gap > (spec.contactTolerance ?? MAX_FLOAT)) problems.push(`${where}: floats ${(gap * 1000).toFixed(0)} mm off ${hit.object.name}`);
    if (gap < -(spec.contactTolerance ?? MAX_SINK)) problems.push(`${where}: sunk ${(-gap * 1000).toFixed(0)} mm into ${hit.object.name}`);
    const faceNormal = hit.face?.normal;
    if (faceNormal && Math.abs(faceNormal.dot(spec.normal)) < 0.9) problems.push(`${where}: lies on a surface at an angle (${hit.object.name})`);
    if (spec.prop && hit.object.name !== spec.prop) problems.push(`${where}: on ${hit.object.name}, not ${spec.prop}`);
    if (spec.node && hit.object.name !== spec.node) problems.push(`${where}: on ${hit.object.name}, not the ${spec.node} node`);
    if (spec.kind === "canvas" && !/painting/i.test(hit.object.name)) problems.push(`${where}: canvas card on ${hit.object.name}`);
    if (spec.kind === "spine" && !/book/i.test(hit.object.name)) problems.push(`${where}: spine card on ${hit.object.name}`);
  });
  return { label: spec.label, problems };
}

/** Level meshes drawn on the Laptop tier (cards do not render on Mobile), minus hidden story nodes. */
function laptopMeshes(meshes: readonly Mesh[], markers: { tierNodes?: { ultraOnly?: string[] } }, hidden: ReadonlySet<string>): Mesh[] {
  const ultra = new Set(markers.tierNodes?.ultraOnly ?? []);
  return meshes.filter(mesh => !ultra.has(mesh.name) && !hidden.has(mesh.name));
}

const HAWTHORNE_GLB = resolve(ROOT, "public", hawthorneMarkers.glb.replace(/^\/+/, ""));
const PRESIDIO_GLB = resolve(ROOT, "public", presidioMarkers.glb.replace(/^\/+/, ""));

describe.skipIf(!existsSync(HAWTHORNE_GLB))("Hawthorne painted cards sit on real geometry", () => {
  let level: Mesh[] = [];
  beforeAll(async () => { level = [...(await loadLevelMeshes(HAWTHORNE_GLB)).meshes]; });

  it("fits all three parlor transoms inside the bay's upper panes, leaving the lower windows clear", () => {
    const glazing = level.find(mesh => mesh.name === "STATIC_house_laptop_glass")!.geometry.getAttribute("position");
    const transoms = parlorTransomGeometry().applyMatrix4(zoneOrigin(hawthorneMarkers, ZONES["1a"]));
    const pane = transoms.getAttribute("position");
    expect(transoms.index!.count / 3).toBe(BAY_GLASS_TRIANGLES);
    expect(pane.count).toBe(12);
    // Every corner must be sandwiched between the two faces of a real 6 mm pane.
    const corners = new Set<string>();
    for (let i = 0; i < pane.count; i++) {
      const point = new Vector3().fromBufferAttribute(pane, i);
      const normal = new Vector3().fromBufferAttribute(transoms.getAttribute("normal"), i);
      expect(point.y).toBeGreaterThan(1.8);
      corners.add(point.toArray().join());
      for (const side of [-1, 1]) {
        const face = point.clone().addScaledVector(normal, side * 0.003);
        let nearest = Infinity;
        const vertex = new Vector3();
        for (let v = 0; v < glazing.count; v++) nearest = Math.min(nearest, vertex.fromBufferAttribute(glazing, v).distanceTo(face));
        expect(nearest, `transom corner ${i}, face ${side}`).toBeLessThan(0.0005);
      }
    }
    expect(corners.size).toBe(12);
    transoms.dispose();
  });

  it("every card: centre and corners within tolerance of a parallel support of the declared kind", () => {
    const props = [
      ...partsToMeshes("blueprint-closet-ledge", closetLedge(), zoneOrigin(hawthorneMarkers, ZONES["1e"])),
      ...partsToMeshes("cellar-light-table", [box([1.35, .05, 1.55], [SORTING_BENCH_POSITION[0], SORTING_BENCH_POSITION[1] + .48, SORTING_BENCH_POSITION[2]])],
        zoneOrigin(hawthorneMarkers, ZONES["1d"])),
    ];
    const failures: string[] = [];
    for (const card of CARDS) {
      // Probe in the first story state that shows the card, with the story nodes of that state.
      const state = WALK.find(progress => gateOpen(progress, card.gate)) ?? WALK[0]!;
      const hidden = new Set(Object.entries(STORY_NODES).filter(([, spec]) => !gateOpen(state, spec)).map(([name]) => name));
      const toLevel = zoneOrigin(hawthorneMarkers, ZONES[card.zone]);
      const rotation = new Quaternion().setFromRotationMatrix(toLevel);
      const corners = cardCorners(card).map(point => point.applyMatrix4(toLevel));
      const centre = new Vector3(...card.position).applyMatrix4(toLevel);
      const result = probeSurface({
        label: `${card.zone} tile ${card.tile} (${card.says.slice(0, 48)})`,
        points: [...corners, centre], normal: cardNormal(card.face).applyQuaternion(rotation),
        kind: card.support.kind,
        ...(card.support.on === "prop" ? { prop: card.support.object } : {}),
        ...(card.support.object in STORY_NODES ? { node: card.support.object } : {}),
      }, [...laptopMeshes(level, hawthorneMarkers, hidden), ...props]);
      if (result.problems.length) failures.push(`${result.label}: ${result.problems.join("; ")}`);
    }
    expect(failures).toEqual([]);
  });

  it("every glb story node exists in the level", async () => {
    const { nodeNames } = await loadLevelMeshes(HAWTHORNE_GLB);
    const missing = Object.keys(STORY_NODES).filter(name => !nodeNames.includes(name));
    expect(missing).toEqual([]);
    expect(nodeNames.filter(name => name === "PZLSTAND_puzzle_01_victorian_fuse_box")).toHaveLength(1);
  });
});

/** Bottom face (the side that rests on the support) of a Presidio painted solid, zone-local. */
function presidioBottom(object: ObjectFace): { points: Vector3[]; normal: Vector3 } {
  const rotation = new Quaternion().setFromEuler(new Euler(...object.rotation));
  const normal = new Vector3(0, 0, 1).applyQuaternion(rotation);
  const [w, h, t] = object.size;
  const local = [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5], [0, 0]] as const;
  return {
    normal,
    points: local.map(([x, y]) => new Vector3(x * w, y * h, -t / 2).applyQuaternion(rotation).add(new Vector3(...object.position))),
  };
}

describe.skipIf(!existsSync(PRESIDIO_GLB))("Presidio painted solids sit on real geometry", () => {
  let level: readonly Mesh[];
  beforeAll(async () => { level = (await loadLevelMeshes(PRESIDIO_GLB)).meshes; });

  it.each(["mobile", "laptop", "ultra"] as const)("seats every centre and corner on %s", tier => {
    const hidden = new Set([
      ...(tier === "mobile" ? presidioMarkers.tierNodes.laptopOnly : []),
      ...(tier !== "ultra" ? presidioMarkers.tierNodes.ultraOnly : []),
    ]);
    expect(detailBatches("archive", tier, false, false, false).some(([build]) => build === manifestTray)).toBe(true);
    const meshes = [
      ...level.filter(mesh => !hidden.has(mesh.name)),
      ...partsToMeshes("manifest-tray", manifestTray(), zoneOrigin(presidioMarkers, PRESIDIO_ROOMS.archive)),
    ];
    const failures: string[] = [];
    for (const room of Object.keys(PRESIDIO_ROOMS) as Room[]) {
      const toLevel = zoneOrigin(presidioMarkers, PRESIDIO_ROOMS[room]);
      const rotation = new Quaternion().setFromRotationMatrix(toLevel);
      for (const object of roomObjects(room, tier)) {
        const { points, normal } = presidioBottom(object);
        const result = probeSurface({ label: `${room}/${object.name}`, points: points.map(point => point.applyMatrix4(toLevel)),
          normal: normal.applyQuaternion(rotation),
          ...(object.name === "1854-manifest" ? { prop: "manifest-tray", contactTolerance: .001 } : {}),
          ...(object.name === "audit-notice" ? { node: `STATIC_bunker_${tier === "mobile" ? "mobile" : "laptop"}_pbr_linen_e2d8bc`, contactTolerance: .001 } : {}),
        }, meshes);
        if (result.problems.length) failures.push(`${result.label}: ${result.problems.join("; ")}`);
      }
    }
    expect(failures).toEqual([]);
  });
});
