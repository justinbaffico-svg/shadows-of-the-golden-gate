import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Children, isValidElement, type ReactNode } from "react";
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { CinematicProps } from "../src/cinematics/props.js";
import { getCinematic } from "../src/data/cinematics/index.js";
import { evidenceFor, evidenceImage } from "../src/data/examine/evidence.js";
import { LANDS_END_EVIDENCE_PLATES } from "../src/data/examine/plates-lands-end.js";
import {
  BINOCULARS_USED, CHEST_OPENED, DIARY, DIARY_DECAL, LANDS_END_ATLAS, LANDS_END_DECALS,
  LANDS_END_FINDS, LANDS_END_GLB_DECALS, LANDS_END_ZONES, SLUICE_SOLVED, SLUICE_WHEEL, STEREOSCOPE,
  TIDE_TABLE,
} from "../src/data/finds/lands-end.js";
import { ERA_1907_CLIFF_HOUSE_DOCUMENTS } from "../src/data/scripts/documents/era-1907-cliff-house-documents.js";
import { DualNavController } from "../src/engine/camera/DualNavController.js";
import { LEGACY_CLASSIC_HOTSPOTS } from "../src/engine/camera/legacy-classic-hotspots.js";
import { hasLineOfSight } from "../src/engine/collision/line-of-sight.js";
import { compileCollisionWorld } from "../src/engine/collision/world.js";
import { loadZoneGraphicsBudgets } from "../src/engine/graphics/index.js";
import { levelNavigation } from "../src/levels/navigation.js";
import { localToLevel, rotateQuarter } from "../src/levels/space.js";
import { mobileHeadroomIssue } from "../src/levels/verify.js";
import { STANDEE_CAPS } from "../src/art/standees-manifest.js";
import { CAPACITY_FT, GATES, START_FT } from "../src/puzzles/catC_city1/puzzle_17_sutro_tide_sluice_wheel/logic.js";
import { STANDEE_TRIANGLES_PER_FIGURE } from "../src/scenes/standee-material.js";
import { ADOPTED_LEVELS, ZONE_SCENES } from "../src/scenes/index.js";
import { CopperDispatchChest, CulvertSluiceWheel, Gate4RefittedWheel } from "../src/scenes/loc5_cliff_house/lands_end_level_props.js";
import { decalCorners, decalGeometry } from "../src/scenes/loc5_cliff_house/LandsEndFinds.js";
import { createGameStore, type GameStore } from "../src/state/game-store.js";
import { isHotspotEligible, isRereadableClue, storyGateOpen } from "../src/state/hotspots.js";
import { advancePlaytestObjective } from "../src/state/playtest-cases.js";
import { createInitialProgress, deriveObjectives, isCaseClosed, reconcileProgress, type ProgressState } from "../src/state/progression.js";
import { createMemorySaveStorage } from "../src/state/save.js";
import { STORY_INDEX } from "../src/state/story-data.js";
import { loadLevelMeshes } from "./support/level-geometry.js";

vi.mock("../src/state/index.js", async importOriginal => ({
  ...await importOriginal<typeof import("../src/state/index.js")>(),
  useGameStore: (select: (state: ReturnType<GameStore["getState"]>) => unknown) => select(sceneState),
}));

let sceneState: ReturnType<GameStore["getState"]>;
const ROOT = resolve(__dirname, "..");
const level = ADOPTED_LEVELS.level_5a_lands_end!;
const { markers } = level;
const { terrace, baths, cave } = LANDS_END_ZONES;
const HOTSPOTS = Object.values(LANDS_END_ZONES).flatMap(zone => [...ZONE_SCENES[zone]!.hotspots]);
const hotspot = (id: string) => HOTSPOTS.find(spot => spot.hotspotId === id)!;

function storyWalk(mode: ProgressState["sleuthMode"]): ProgressState[] {
  let progress = createInitialProgress(mode);
  const states = [progress];
  while (!isCaseClosed(progress) && states.length <= STORY_INDEX.dag.nodes.length) {
    const objective = deriveObjectives(progress)[0];
    if (!objective) throw new Error("Unable to finish Lands End story walk");
    progress = advancePlaytestObjective(progress, STORY_INDEX.nodesById.get(objective.nodeId)!);
    states.push(progress);
  }
  expect(isCaseClosed(progress)).toBe(true);
  return states;
}

function beforeBeat(nodeId: string): ProgressState {
  const state = storyWalk("amateur").find(progress => deriveObjectives(progress)[0]?.nodeId === nodeId);
  if (!state) throw new Error(`No story state before ${nodeId}`);
  return state;
}

function drainLines(store: GameStore) {
  for (let i = 0; i < 25; i++) {
    const state = store.getState();
    if (state.cinematic || (state.dialogue?.phase !== "lines" && state.dialogue?.phase !== "player_line")) return;
    state.advanceDialogueLine();
  }
  throw new Error("Dialogue did not reach a choice or end");
}

function names(tree: ReactNode): string[] {
  return Children.toArray(tree).flatMap(child => {
    if (!isValidElement<{ name?: string; children?: ReactNode }>(child)) return [];
    return [...(child.props.name ? [child.props.name] : []), ...names(child.props.children)];
  });
}

describe("Lands End find standard", () => {
  it("declares the backing, zone, reference and gate of every decal and find", () => {
    const source = ["level_5a_lands_end.py", "level_5a_lands_end_parts.py"].map(file =>
      readFileSync(resolve(ROOT, "tools/blender/levels", file), "utf8")).join("\n");
    const props = readFileSync(resolve(ROOT, "src/scenes/loc5_cliff_house/lands_end_level_props.tsx"), "utf8");
    expect(LANDS_END_GLB_DECALS).toHaveLength(14);
    expect(new Set(LANDS_END_DECALS.map(decal => decal.tile))).toEqual(new Set(Object.keys(LANDS_END_ATLAS.tiles)));
    expect(existsSync(resolve(ROOT, "public", LANDS_END_ATLAS.atlas.slice(1)))).toBe(true);
    for (const entry of [...LANDS_END_DECALS, ...LANDS_END_FINDS]) {
      expect(entry.reference).toBeTruthy();
      expect(level.zoneIds).toContain(entry.zone);
      expect(entry.gate).toBeDefined();
      expect(source.includes(entry.support) || props.includes(entry.support), entry.support).toBe(true);
      if ("hotspotId" in entry) {
        expect(ZONE_SCENES[entry.zone]!.hotspots.map(spot => spot.hotspotId)).toContain(entry.hotspotId);
      }
    }
    for (const spot of HOTSPOTS) {
      expect(spot.markerPosition, spot.hotspotId).toBeDefined();
      expect(spot.facing, spot.hotspotId).toBeDefined();
      expect(LEGACY_CLASSIC_HOTSPOTS.has(spot.hotspotId), spot.hotspotId).toBe(false);
    }
    for (const retired of ["hotspot_5a1_phone_nate_consultation", "hotspot_5a2_sutro_sluice_dialogue",
      "hotspot_5a2_seawall_surge_fail_dialogue", "hotspot_5a3_sutro_sluice_drain_channel"]) {
      expect(hotspot(retired)).toBeUndefined();
    }
  });

  it.each(["amateur", "master"] as const)("matches visible props and hotspots throughout a %s story walk", mode => {
    const initial = createGameStore().getState();
    for (const progress of storyWalk(mode)) {
      sceneState = { ...initial, progress };
      const opened = progress.flags.includes(CHEST_OPENED);
      const solved = progress.flags.includes(SLUICE_SOLVED);
      const chestNames = names(CopperDispatchChest());
      expect(chestNames.includes("open-morocco-leather-diary")).toBe(opened);
      expect(chestNames.includes("stereoscope-brass")).toBe(opened && !progress.acquiredItemIds.includes(STEREOSCOPE));
      expect(chestNames).toContain("prop-brass_stereoscope");
      expect(CulvertSluiceWheel() !== null).toBe(progress.flags.includes(BINOCULARS_USED) && !solved && !progress.acquiredItemIds.includes(SLUICE_WHEEL));
      expect(Gate4RefittedWheel({}) !== null).toBe(solved);
      expect(storyGateOpen(progress, DIARY_DECAL.gate)).toBe(opened);
      for (const find of LANDS_END_FINDS) {
        if ("hotspotId" in find && isHotspotEligible(progress, hotspot(find.hotspotId))) {
          expect(storyGateOpen(progress, find.gate), find.hotspotId).toBe(true);
        }
      }
    }
  });

  it("opens, reads and takes through the real hotspots before starting C4", () => {
    const store = createGameStore({ services: { storage: createMemorySaveStorage() } });
    const click = (id: string) => store.getState().interactHotspot(hotspot(id));
    const terraceProgress = { ...beforeBeat("act3_lands_end_terrace_survey"), zoneId: terrace };
    store.setState({ phase: "playing", progress: terraceProgress });
    expect(click("hotspot_5a1_rusted_valve_wheel")).toBe("ignored");
    expect(click("hotspot_5a1_tide_table_plaque")).toBe("clue");
    expect(store.getState().progress.flags).not.toContain(BINOCULARS_USED);
    store.getState().closeExamine();
    expect(click("hotspot_5a1_terrace_discovery_dialogue")).toBe("dialogue");
    drainLines(store);
    expect(store.getState().progress.dialogueHistory.flatMap(step => step.lineIds))
      .toEqual(expect.arrayContaining(["act3_terrace_001", "act3_terrace_002"]));
    store.getState().chooseDialogue("choice_terrace_use_coin_binoculars");
    drainLines(store);
    store.getState().leaveDialogue();
    expect(click("hotspot_5a1_rusted_valve_wheel")).toBe("item");
    expect(store.getState().examineSubject).toEqual({ kind: "evidence", id: SLUICE_WHEEL });
    store.getState().closeExamine();

    store.setState({ progress: { ...beforeBeat("act3_open_sea_cave_copper_chest"), zoneId: cave } });
    expect(click("hotspot_5a3_ada_1907_diary")).toBe("ignored");
    expect(click("hotspot_5a3_copper_stereoscope")).toBe("ignored");
    expect(click("hotspot_5a3_stereoscope_dialogue")).toBe("ignored");
    expect(click("hotspot_5a3_open_copper_chest")).toBe("dialogue");
    drainLines(store);
    store.getState().chooseDialogue("choice_seacave_pry_copper_chest");
    drainLines(store);
    expect(store.getState().cinematic?.definition.id).toBe("C3");
    expect(store.getState().progress.flags).toContain(CHEST_OPENED);
    expect(store.getState().progress.clues).not.toContain(DIARY);
    expect(store.getState().progress.inventory).not.toContain(STEREOSCOPE);

    sceneState = store.getState();
    const chest = CopperDispatchChest() as ReturnType<typeof CopperDispatchChest>;
    const children = Children.toArray(chest.props.children).filter(isValidElement<{ name?: string; children?: ReactNode; rotation?: number[] }>);
    const body = children.find(child => child.props.name === "copper-dispatch-chest-body")!;
    const lid = children.find(child => child.props.name === "prop-copper_dispatch_chest")!;
    expect(names(body)).toContain("cedar-wool-bed");
    expect(names(lid).sort()).toEqual(["copper-chest-lid", "copper-chest-lid-trim", "prop-copper_dispatch_chest"]);
    const scene = new Group();
    const [bodyGroup, lidGroup] = ([body, lid] as const).map(child => {
      const group = new Group();
      group.name = child.props.name!;
      group.rotation.x = child.props.rotation?.[0] ?? 0;
      scene.add(group);
      return group;
    });
    const director = new CinematicProps();
    director.apply(scene, getCinematic("C3")!.shots[0]!.propCues![0]!, 1);
    expect(bodyGroup!.rotation.x).toBe(0);
    expect(lidGroup!.rotation.x).toBeCloseTo(-1.15);

    store.getState().skipCinematic();
    store.getState().leaveDialogue();
    expect(click("hotspot_5a3_ada_1907_diary")).toBe("clue");
    expect(store.getState().progress.inventory).not.toContain(STEREOSCOPE);
    store.getState().closeExamine();
    expect(click("hotspot_5a3_ada_1907_diary")).toBe("exhibit");
    store.getState().closeExamine();
    expect(click("hotspot_5a3_copper_stereoscope")).toBe("item");
    store.getState().closeExamine();
    sceneState = store.getState();
    expect(names(CopperDispatchChest())).not.toContain("stereoscope-brass");
    expect(click("hotspot_5a3_flashback_to_1907_parlor")).toBe("ignored");
    expect(click("hotspot_5a3_stereoscope_dialogue")).toBe("dialogue");
    drainLines(store);
    store.getState().chooseDialogue("choice_seacave_peer_into_stereoscope");
    drainLines(store);
    expect(store.getState().cinematic?.definition.id).toBe("C4");
    sceneState = store.getState();
    expect(names(CopperDispatchChest())).toContain("stereoscope-brass");
    store.getState().skipCinematic();
    expect(store.getState().progress.zoneId).toBe("zone_5b1_1907_ocean_parlor");
  });

  it("backfills older opened chests and spent wheels using their saved evidence", () => {
    const progress = beforeBeat("act3_enter_1907_throwback");
    const old = { ...progress,
      flags: progress.flags.filter(flag => flag !== CHEST_OPENED && flag !== BINOCULARS_USED),
      completedNodeIds: progress.completedNodeIds.filter(id => ![
        "act3_use_lands_end_coin_binoculars", "act3_take_sutro_sluice_wheel",
        "act3_read_ada_1907_diary", "act3_take_copper_stereoscope",
      ].includes(id)),
    };
    const restored = reconcileProgress(old).progress;
    expect(restored.flags).toContain(CHEST_OPENED);
    expect(restored.flags).toContain(BINOCULARS_USED);
    expect(new Set(restored.completedNodeIds)).toEqual(new Set(progress.completedNodeIds));
    expect(restored.inventory).not.toContain(SLUICE_WHEEL);
    expect(deriveObjectives(restored)[0]?.nodeId).toBe("act3_enter_1907_throwback");
    expect(isRereadableClue(restored, TIDE_TABLE)).toBe(true);
    expect(isRereadableClue(restored, DIARY)).toBe(true);
  });

  it("ships all seven evidence plates and agrees with the live gate routing", () => {
    expect(Object.keys(LANDS_END_EVIDENCE_PLATES)).toHaveLength(7);
    for (const id of Object.keys(LANDS_END_EVIDENCE_PLATES)) {
      const plate = evidenceFor(id);
      expect(plate).toBe(id);
      expect(existsSync(resolve(ROOT, "public", evidenceImage(plate!).slice(1))), id).toBe(true);
    }
    const { bodyMarkdown } = ERA_1907_CLIFF_HOUSE_DOCUMENTS.find(doc => doc.docId === "doc_1896_sutro_baths_sluice_diagram")!;
    const basins = {
      upper: "UPPER CATCH BASIN", middle: "MIDDLE THERMAL POOL",
      west: "WEST SEAWALL POOL", cave: "CAVE THRESHOLD POOL",
    };
    for (const basin of Object.keys(basins) as (keyof typeof basins)[]) {
      const depth = bodyMarkdown.match(new RegExp(`${basins[basin]}\\s*\\(([^)]+)\\)`))?.[1];
      expect(depth).toBe(`${START_FT[basin].toFixed(1)} ft / cap ${CAPACITY_FT[basin].toFixed(1)} ft`);
    }
    const outlets = { ...basins, ocean: "PACIFIC EBB-TIDE OUTLET" };
    for (const [gate, { from, to }] of Object.entries(GATES)) {
      expect(bodyMarkdown).toMatch(new RegExp(`${basins[from]}[^\\n]+Gate ${gate.slice(1)} --> ${outlets[to]}`));
    }
  });
});

describe("Lands End geometry and budget", () => {
  let meshes: readonly Mesh[];
  beforeAll(async () => {
    meshes = (await loadLevelMeshes(resolve(ROOT, "public", markers.glb.replace(/^\/+/, "")))).meshes;
  });

  it.each(["mobile", "laptop", "ultra"] as const)("seats all 14 GLB decals at five points on %s", tier => {
    const hidden = new Set([
      ...(tier === "mobile" ? markers.tierNodes.laptopOnly : []),
      ...(tier === "ultra" ? [] : markers.tierNodes.ultraOnly),
    ]);
    const visible = meshes.filter(mesh => !hidden.has(mesh.name) && mesh.name.startsWith("STATIC_"));
    const problems: string[] = [];
    for (const decal of LANDS_END_GLB_DECALS) {
      const { origin } = markers.zones.find(zone => zone.zoneId === decal.zone)!;
      const normal = new Vector3(...rotateQuarter(decal.normal, origin.yawQuarterTurns)).normalize();
      const corners = decalCorners(decal);
      const center = corners[0]!.clone().lerp(corners[2]!, 0.5);
      for (const [index, point] of [center, ...corners].entries()) {
        const worldPoint = new Vector3(...localToLevel(origin, [point.x, point.y, point.z]));
        const ray = new Raycaster(worldPoint.addScaledVector(normal, 0.016), normal.clone().negate(), 0, 0.025);
        const [hit] = ray.intersectObjects(visible);
        if (
          hit?.object.name !== decal.backingMesh || Math.abs(hit.distance - 0.02) > 0.0001
          || Math.abs(hit.face?.normal.dot(normal) ?? 0) < 0.999
        ) problems.push(`${decal.id} point ${index} hit ${hit?.object.name ?? "nothing"}, distance ${hit?.distance}`);
      }
    }
    expect(problems).toEqual([]);
  });

  it("seats the diary art 1 mm over real paper inside the chest", () => {
    sceneState = { ...createGameStore().getState(), progress: beforeBeat("act3_read_ada_1907_diary") };
    const chest = CopperDispatchChest();
    const diary = Children.toArray(chest.props.children)
      .filter(isValidElement<{ name?: string; position: [number, number, number]; children?: ReactNode }>)
      .find(child => child.props.name === "open-morocco-leather-diary")!;
    const paper = Children.toArray(diary.props.children)
      .filter(isValidElement<{ name?: string; position: [number, number, number]; children?: ReactNode }>)
      .find(child => child.props.name === "open-diary-paper")!;
    const shape = Children.toArray(paper.props.children).filter(isValidElement<{ args?: [number, number, number] }>)[0]!;
    const mesh = new Mesh(new BoxGeometry(...shape.props.args!), new MeshBasicMaterial());
    const [x, y, z] = paper.props.position;
    mesh.position.set(x, y, z).add(new Vector3(...diary.props.position)).add(new Vector3(...chest.props.position));
    mesh.updateMatrixWorld(true);
    const corners = decalCorners(DIARY_DECAL);
    for (const point of [corners[0]!.clone().lerp(corners[2]!, 0.5), ...corners]) {
      const ray = new Raycaster(point, new Vector3(0, -1, 0), 0, 0.012);
      expect(ray.intersectObject(mesh)[0]?.distance).toBeCloseTo(0.001, 6);
    }
    const batch = decalGeometry(LANDS_END_DECALS.filter(decal => decal.zone === cave));
    expect(batch.index?.count).toBe(12);
    expect(batch.groups).toHaveLength(0);
    batch.dispose();
    mesh.geometry.dispose();
    mesh.material.dispose();
  });

  it("sees the stair return from the neutral Classic landing and the chest from both shelf eyes", () => {
    const controller = new DualNavController({ zone: ZONE_SCENES[baths]!, embeddedNodePolicy: "trust-authored-shot" });
    controller.loadZone(ZONE_SCENES[baths]!, { mode: "classic" });
    expect(controller.restore({ ...controller.snapshot(), mode: "classic", nodeId: "node_5a2_stair_landing" }).ok).toBe(true);
    expect(controller.visibleHotspots().map(spot => spot.hotspot.hotspotId)).toContain("hotspot_5a2_to_lands_end_terrace");

    const zone = markers.zones.find(entry => entry.zoneId === cave)!;
    const nav = levelNavigation(markers, zone.spawn.position, new Set(["cave_flood_door"]));
    const world = compileCollisionWorld(nav.bounds, nav.geometry);
    if (!world.ok) throw new Error(world.reason);
    for (const y of [1.62, 1.65]) {
      const eye = new Vector3(...localToLevel(zone.origin, [0, y, -4.8]));
      for (const id of ["hotspot_seacave_copper_chest_latch", "hotspot_5a3_open_copper_chest",
        "hotspot_5a3_ada_1907_diary", "hotspot_5a3_copper_stereoscope", "hotspot_5a3_flashback_to_1907_parlor"]) {
        expect(hasLineOfSight(world.value, eye, new Vector3(...hotspot(id).markerPosition!), { allowEmbeddedTarget: false }), id).toBe(true);
      }
    }
  });

  it("keeps the 5a2 Mobile budget at or below 72,000 triangles and 62 draws", () => {
    const usage = ZONE_SCENES[baths]!.gpu.mobile;
    const cap = loadZoneGraphicsBudgets().zones.find(zone => zone.zoneId === baths)!.tiers.mobile;
    const draws = usage.nonInstancedDrawCalls + usage.instancedMeshes.reduce((total, mesh) => total + mesh.drawCalls, 0) + STANDEE_CAPS.mobile + 1;
    const tris = usage.nonInstancedTriangles + usage.instancedMeshes.reduce((total, mesh) => total + mesh.instanceCount * mesh.trianglesPerInstance, 0) + STANDEE_CAPS.mobile * (STANDEE_TRIANGLES_PER_FIGURE + 2);
    expect(tris).toBeLessThanOrEqual(Math.min(cap.maxVisibleTriangles, 72000));
    expect(draws).toBeLessThanOrEqual(62);
    expect(mobileHeadroomIssue(draws, cap.maxDrawCalls)).toBeUndefined();
  });
});
