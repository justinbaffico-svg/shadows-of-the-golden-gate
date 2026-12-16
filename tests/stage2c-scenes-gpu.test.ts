/**
 * Stage 2C — 29-Zone 3D Scene Registry, GPU Budget & Dual-Navigation Verification Gate.
 *
 * Asserts across all 29 canonical `ZONE_IDS`:
 *  - non-null `ZONE_SCENES` registration with matching `zoneId`
 *  - `ZoneGpuDescriptor` schema + per-zone budget compliance on mobile / laptop / ultra
 *  - zero `PointLight` shadow casters (declared AND in the real rendered THREE graph)
 *  - descriptor truthfulness: the headlessly-mounted R3F scene graph never exceeds the
 *    declared triangles / draw calls / lights / shadow casters and is not overstated (>= 75%)
 *  - real `InstancedMesh` batches with initialised instance matrices
 *  - Classic-mode `cameraNodes` range, unit quaternions, neighbor-graph reachability
 *  - Free-roam `walkBounds` validity
 *  - 100% hotspot coverage of every story-DAG clue / item / puzzle, dialogue tree,
 *    inspection bark and canonical zone transition
 *  - zero hardcoded character names anywhere in `src/scenes/`
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { act, createRoot, extend } from "@react-three/fiber";
import { createElement, useLayoutEffect, useRef, type ComponentType } from "react";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  buildForbiddenLiteralRules,
  CharactersConfigSchema,
  validateTokenizedText,
} from "../src/contracts/characters.js";
import { CANONICAL_CLUES, CLUE_IDS } from "../src/contracts/clues.js";
import {
  computeTotalTrianglesPerSecond,
  GRAPHICS_TIER_IDS,
  ZoneGraphicsBudgetManifestSchema,
} from "../src/contracts/graphics.js";
import { CANONICAL_ITEMS, ITEM_IDS, type ItemId } from "../src/contracts/items.js";
import { CANONICAL_PUZZLES, PUZZLE_IDS, SLEUTH_MODES } from "../src/contracts/puzzles.js";
import { CANONICAL_ZONES, ZONE_IDS, type ZoneId } from "../src/contracts/zones.js";
import rawBudgets from "../src/data/zone-graphics-budgets.json";
import storyDag from "../src/data/story-dag.json";
import {
  ALL_DIALOGUE_TREES,
  ALL_INSPECTION_BARKS,
  ALL_STORY_DIALOGUE_TREES,
  SECOND_CHANCE_FAIL_TREES,
} from "../src/data/scripts/index.js";
import { ZoneGpuDescriptorSchema } from "../src/scenes/gpu-descriptor.js";
// Authored zone-local modules (Phase 3 level-hosted zones are covered by tests/phase3-hawthorne-house.test.ts).
import { evidenceFor, evidencePlate } from "../src/data/examine/evidence.js";
import { LEGACY_ZONE_SCENES as ZONE_SCENES } from "../src/scenes/legacy.js";
import type { ZoneSceneModule, ZoneSceneProps } from "../src/scenes/types.js";

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SCENES_DIR = resolve(ROOT_DIR, "src/scenes");
const charactersConfig = CharactersConfigSchema.parse(
  JSON.parse(readFileSync(resolve(ROOT_DIR, "config/characters.json"), "utf8")),
);
const nameRules = buildForbiddenLiteralRules(charactersConfig);
const budgets = ZoneGraphicsBudgetManifestSchema.parse(rawBudgets);
const budgetByZone = new Map(budgets.zones.map((b) => [b.zoneId, b]));

interface DagNode {
  readonly zoneId: ZoneId;
  readonly puzzleId?: string;
  readonly unlocksClues: readonly string[];
  readonly grantsItems: readonly string[];
}
const DAG_NODES = (storyDag as unknown as { nodes: readonly DagNode[] }).nodes;
/** Second-Chance fail gags are triggered by puzzle failure, not by a world hotspot. */
const FAIL_TREE_IDS = new Set(SECOND_CHANCE_FAIL_TREES.map((t) => t.treeId));
// Historical voiced scripts stay in the corpus for their recorded lines and C1.
const offFloorTrees = new Set([...FAIL_TREE_IDS, "act1_opening_case_desk_and_arrival",
  "act1_parlor_smashed_case_deduction", "act1_turret_library_investigation", "act1_guest_bedroom_basecamp",
  "act1_cellar_workshop_investigation", "act1_hidden_staircase_snoop_sequence",
  "act1_presidio_battery_and_bunker_survey", "act2_presidio_battery_overlook_survey",
  // Wharf room-wide narrations retired for the individual finds (docs/specs/wharf-finds-manifest.md).
  "act2_substation_sheave_vault_investigation", "tree_act4_wharf_night_snoop_and_deepfake",
  // Palace: played by the store after the rotunda chord (urn reveal) and from the ring claim (C9).
  "tree_act4_whispering_rotunda_and_drone_escape",
  // Fort Point: courtyard and gun-tier room narrations retired for individual finds.
  "act2_fort_point_courtyard_and_casemates", "act2_fort_point_barbette_gun_tier"]);
const retiredBarks = new Set(["bark_2a_shipping_manifest_easter_egg", "bark_2c_blast_door_locked_act1", "act2_bark_battery_azimuth_plaque", "bark_1a_smashed_display_case_initial", "bark_1b_ancestor_portrait_gallery", "bark_1b_bookshelf_bay_history", "bark_1c_detective_trunk",
  // Wharf: the plaque and the fog-bell post open their painted close-ups (exhibits); the LoRa radio's
  // bark is folded into its plate (the radio leaves with Puzzle 02's award).
  "act2_bark_turnaround_bell_charm_display", "act2_bark_wharf_fog_bell_post", "act2_bark_vault_lora_node",
  // Palace: these lines now play over the painted close-ups of their objects (plates-palace.ts);
  // the duplicate chart bark is the chart clue's plate line.
  "act4_bark_lagoon_holo_1906", "act4_bark_lagoon_matcha_bar", "act4_bark_lagoon_searchlight_rig_unsolved",
  "act4_bark_lagoon_maybeck_notes", "act4_bark_lagoon_sdr_antenna", "act4_bark_lagoon_wayfarer_dropoff",
  "act4_bark_lagoon_drone_charging_pad", "act4_bark_rotunda_dome_echo", "act4_bark_rotunda_central_urn_locked",
  "act4_bark_sub_plinth_1915_transformer", "act4_bark_sub_plinth_tuning_fork_latch", "act4_bark_sub_plinth_time_capsule_plaque",
  "act4_bark_sub_plinth_strobe_scorch",
  // Fort Point: gun and traverse rail lines now play over painted close-ups.
  "act2_bark_fort_columbiad_cannon", "act2_bark_fort_vernier_traverse_rail",
  // Alcatraz (docs/specs/alcatraz-finds-manifest.md): the RIBs, synchroscope, conduit plate, Times Square
  // stencil and treasury door open their painted close-ups (exhibits); the plate and casket barks were
  // stacked on the clue and the slugs, and are now those plates' captions.
  "act5_bark_dock_black_ribs", "act5_bark_powerhouse_synchroscope_dial", "act5_bark_powerhouse_1859_feeder_conduit",
  "act5_bark_broadway_times_square_sign", "act5_bark_citadel_columbiad_treasury_door",
  "act5_bark_citadel_specific_gravity_plate", "act5_bark_citadel_gold_slug_casket",
  // Cliff House 1907: the trestle plans, the Lot 4 tag, the chalk slate, Ada's ledger and the Weston dials open
  // their painted close-ups (exhibits); each plate plays the same recorded bark.
  "bark_act3_1907_parlor_renovation_blueprints", "bark_act3_1907_arcade_dray_manifest", "bark_act3_1907_dynamo_magda_chalk_slate",
  "bark_act3_1907_obscura_sketchbook_notes", "bark_act3_1907_dynamo_weston_voltmeters"]);
/** Barks read from a neighbouring zone: the chandlery's exterior door and porthole are read from Pier 43. */
const BARKS_READ_FROM: Readonly<Record<string, ZoneId>> = {
  act2_bark_chandlery_locked_door: "zone_3b_pier43_boardwalk",
  act2_bark_chandlery_porthole_peek: "zone_3b_pier43_boardwalk",
};
/** Puzzles whose device sits in another zone than their canonical primary zone (or their DAG beat's zone). */
const PUZZLE_DEVICE_ZONE: Readonly<Record<string, ZoneId>> = {
  // The charter launch is moored at the Pier 43 east berth; the vault's slip has only a mooring ring.
  // Its beat is filed under the Alcatraz dock it lands on, but the crossing is played at Pier 43.
  puzzle_24_midnight_bay_radar_navigation: "zone_3b_pier43_boardwalk",
};
/** Items a conversation hands over with no world object, and the line that does it. */
const HANDED_OVER_IN_DIALOGUE: Readonly<Record<string, string>> = {
  item_broadway_citadel_hatch_key: "act5_broadway_013: the curator drops it during the double-cross; confront_tessa_at_broadway_hatch grants it.",
};
/** Departures boarded elsewhere: the Alcatraz launch leaves from Pier 43 (3b), not the vault's slip. */
const DEPARTS_ELSEWHERE: Partial<Record<ZoneId, readonly ZoneId[]>> = {
  zone_3e_cable_sheave_vault: ["zone_7a_alcatraz_powerhouse"],
  // The way home from 1907 is the Oracle hand-off reply (it plays C5 and lands in the sea cave); the parlor
  // has no return portal (Round 5, P0-1).
  zone_5b1_1907_ocean_parlor: ["zone_5a3_basalt_sea_cave"],
};
const ALL_TREE_IDS = new Set(ALL_DIALOGUE_TREES.map((t) => t.treeId));
const TREE_BY_ID = new Map(ALL_DIALOGUE_TREES.map((t) => [t.treeId, t]));
const BARK_BY_ID = new Map(ALL_INSPECTION_BARKS.map((b) => [b.barkId, b]));

function requiredTargets(zoneId: ZoneId) {
  const nodes = DAG_NODES.filter((n) => n.zoneId === zoneId);
  const def = CANONICAL_ZONES[zoneId];
  return {
    clue: new Set<string>([
      ...Object.values(CANONICAL_CLUES).filter((c) => c.sourceZoneId === zoneId).map((c) => c.clueId),
      ...nodes.flatMap((n) => n.unlocksClues),
    ]),
    item: new Set<string>([
      ...Object.values(CANONICAL_ITEMS).filter((i) => i.foundInZoneId === zoneId).map((i) => i.itemId),
      // A beat's item is picked up where the item is found: Fort Point's arrival beat (courtyard)
      // hands over the quoins from the Tier II rack.
      ...nodes.flatMap((n) => n.grantsItems).filter((itemId) => CANONICAL_ITEMS[itemId as ItemId].foundInZoneId === zoneId),
    ].filter((itemId) => !(itemId in HANDED_OVER_IN_DIALOGUE))),
    puzzle: new Set<string>([
      ...Object.values(CANONICAL_PUZZLES).filter((p) => (PUZZLE_DEVICE_ZONE[p.puzzleId] ?? p.primaryZoneId) === zoneId).map((p) => p.puzzleId),
      ...nodes.flatMap((n) => (n.puzzleId && (PUZZLE_DEVICE_ZONE[n.puzzleId] ?? zoneId) === zoneId ? [n.puzzleId] : [])),
    ]),
    dialogue: new Set<string>(
      ALL_STORY_DIALOGUE_TREES.filter((t) => t.zoneId === zoneId && !offFloorTrees.has(t.treeId)).map((t) => t.treeId),
    ),
    bark: new Set<string>(ALL_INSPECTION_BARKS.filter((b) => (BARKS_READ_FROM[b.barkId] ?? b.zoneId) === zoneId && !retiredBarks.has(b.barkId)).map((b) => b.barkId)),
    transition: new Set<string>([
      ...def.adjacentWalkableZones,
      ...def.transitLinks.map((t) => t.targetZoneId).filter((target) => !DEPARTS_ELSEWHERE[zoneId]?.includes(target)),
    ]),
  };
}
type TargetKind = keyof ReturnType<typeof requiredTargets>;

function wiredTargets(scene: ZoneSceneModule): Record<TargetKind, Set<string>> {
  const out: Record<TargetKind, Set<string>> = {
    clue: new Set(), item: new Set(), puzzle: new Set(), dialogue: new Set(), bark: new Set(), transition: new Set(),
  };
  for (const { target } of scene.hotspots) {
    switch (target.kind) {
      case "clue": out.clue.add(target.clueId); break;
      case "exhibit": {
        if (target.id.startsWith("clue_")) out.clue.add(target.id);
        const id = evidenceFor(target.id);
        const line = id ? evidencePlate(id).line : undefined;
        for (const bark of ALL_INSPECTION_BARKS) {
          if (bark.zoneId === scene.zoneId && bark.line.lineId === line?.lineId) out.bark.add(bark.barkId);
        }
        break;
      }
      case "item":
        out.item.add(target.itemId);
        for (const node of DAG_NODES.filter(node => node.zoneId === scene.zoneId && node.grantsItems.includes(target.itemId))) {
          for (const clue of node.unlocksClues) out.clue.add(clue);
        }
        break;
      case "puzzle": out.puzzle.add(target.puzzleId); break;
      case "dialogue":
        out.dialogue.add(target.treeId);
        // A clue the conversation itself hands over is found there (the 1907 cam code: the Oracle hand-off).
        for (const node of Object.values(TREE_BY_ID.get(target.treeId)?.nodes ?? {})) {
          for (const choice of node.choices ?? []) for (const clue of choice.effects?.unlockClues ?? []) out.clue.add(clue);
        }
        break;
      case "bark": out.bark.add(target.barkId); break;
      case "transition": out.transition.add(target.targetZoneId); break;
    }
  }
  return out;
}

function registered(zoneId: ZoneId): ZoneSceneModule {
  const scene = ZONE_SCENES[zoneId];
  if (!scene) throw new Error(`${zoneId} is not registered in ZONE_SCENES`);
  return scene as ZoneSceneModule;
}

function declaredTotals(scene: ZoneSceneModule, tier: (typeof GRAPHICS_TIER_IDS)[number]) {
  const usage = scene.gpu[tier];
  let triangles = usage.nonInstancedTriangles;
  let drawCalls = usage.nonInstancedDrawCalls;
  for (const mesh of usage.instancedMeshes) {
    triangles += mesh.instanceCount * mesh.trianglesPerInstance;
    drawCalls += mesh.drawCalls;
  }
  return { usage, triangles, drawCalls };
}

// ---------------------------------------------------------------------------
// Headless React Three Fiber mount (stub WebGL renderer; real THREE scene graph).
// ---------------------------------------------------------------------------
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
// R3F's internal clock emits a THREE.Clock deprecation notice on every root; keep test output readable.
const originalWarn = console.warn.bind(console);
console.warn = (...args: unknown[]) => {
  if (typeof args[0] === "string" && args[0].startsWith("THREE.Clock")) return;
  originalWarn(...args);
};
extend(THREE as unknown as Parameters<typeof extend>[0]);

function createStubRenderer(): unknown {
  const noop = () => undefined;
  const base: Record<PropertyKey, unknown> = {
    domElement: { style: {}, addEventListener: noop, removeEventListener: noop },
    shadowMap: { enabled: true, type: THREE.PCFShadowMap },
    xr: { enabled: false, isPresenting: false, addEventListener: noop, removeEventListener: noop, setAnimationLoop: noop, getSession: () => null },
    info: { render: {}, memory: {} },
    capabilities: { isWebGL2: true, maxTextureSize: 4096, getMaxAnisotropy: () => 8 },
    getPixelRatio: () => 1,
    getSize: (v: THREE.Vector2) => v.set(800, 600),
    getContext: () => ({}),
    outputColorSpace: THREE.SRGBColorSpace,
    toneMapping: THREE.NoToneMapping,
  };
  return new Proxy(base, {
    get: (t, p) => (p === "then" ? undefined : p in t ? t[p] : noop),
    set: (t, p, v) => { t[p] = v; return true; },
  });
}

interface RenderStats {
  pointLights: number;
  pointLightShadowCasters: number;
  pointLightViolations: string[];
  shadowCasters: number;
  triangles: number;
  drawCalls: number;
  instancedMeshes: number;
  uninitialisedInstancedMeshes: number;
}

async function renderScene(Scene: ComponentType<ZoneSceneProps>, props: ZoneSceneProps): Promise<RenderStats> {
  const canvas = { style: {}, addEventListener: () => undefined, removeEventListener: () => undefined, width: 800, height: 600, getContext: () => null, parentElement: null };
  const root = createRoot(canvas as unknown as HTMLCanvasElement);
  await root.configure({
    gl: createStubRenderer() as THREE.WebGLRenderer,
    frameloop: "never",
    size: { width: 800, height: 600, top: 0, left: 0 },
    dpr: 1,
    shadows: true,
  });
  let sceneRoot: THREE.Object3D | null = null;
  function Grab() {
    const ref = useRef<THREE.Group>(null);
    useLayoutEffect(() => {
      let o: THREE.Object3D = ref.current!;
      while (o.parent) o = o.parent;
      sceneRoot = o;
    }, []);
    return createElement("group", { ref });
  }
  await act(async () => {
    root.render(createElement("group", null, createElement(Scene, props), createElement(Grab)));
  });

  const stats: RenderStats = {
    pointLights: 0, pointLightShadowCasters: 0, pointLightViolations: [], shadowCasters: 0,
    triangles: 0, drawCalls: 0, instancedMeshes: 0, uninitialisedInstancedMeshes: 0,
  };
  const isVisible = (o: THREE.Object3D) => {
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false;
    return true;
  };
  (sceneRoot as THREE.Object3D | null)?.traverse((o) => {
    if (!isVisible(o)) return;
    if (o instanceof THREE.PointLight || (o as THREE.PointLight).isPointLight) {
      const light = o as THREE.PointLight;
      if (light.castShadow) stats.pointLightShadowCasters++;
      if (light.intensity <= 0) return;
      stats.pointLights++;
      if (!(light.distance > 0 && light.distance <= 6)) stats.pointLightViolations.push(`distance=${light.distance}`);
      if (light.decay !== 2) stats.pointLightViolations.push(`decay=${light.decay}`);
      return;
    }
    const anyLight = o as THREE.SpotLight & THREE.DirectionalLight;
    if ((anyLight.isSpotLight || anyLight.isDirectionalLight) && anyLight.castShadow && anyLight.intensity > 0) {
      stats.shadowCasters++;
    }
    const mesh = o as THREE.Mesh & THREE.InstancedMesh & THREE.Sprite & THREE.Line & THREE.Points;
    if (mesh.isMesh || mesh.isSprite || mesh.isLine || mesh.isPoints) {
      const geometry = mesh.geometry as THREE.BufferGeometry | undefined;
      let tris = 0;
      if (mesh.isSprite) tris = 2;
      else if (mesh.isMesh && geometry) tris = geometry.index ? geometry.index.count / 3 : (geometry.attributes.position?.count ?? 0) / 3;
      const count = mesh.isInstancedMesh ? mesh.count : 1;
      stats.drawCalls += Array.isArray(mesh.material) ? Math.max(1, geometry?.groups.length ?? 1) : 1;
      stats.triangles += tris * count;
      if (mesh.isInstancedMesh) {
        stats.instancedMeshes++;
        if (count > 1 && mesh.instanceMatrix.version === 0) stats.uninitialisedInstancedMeshes++;
      }
    }
  });
  await act(async () => root.unmount());
  return stats;
}

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(f) ? [p] : [];
  });
}

// ---------------------------------------------------------------------------

describe("Stage 2C — 29-zone scene registry", () => {
  it("registers a non-null ZoneSceneModule for all 29 canonical zones with matching zoneId", () => {
    expect(ZONE_IDS).toHaveLength(29);
    expect(Object.keys(ZONE_SCENES).sort()).toEqual([...ZONE_IDS].sort());
    const pending = ZONE_IDS.filter((z) => ZONE_SCENES[z] === null);
    expect(pending, `pending scene slots: ${pending.join(", ")}`).toEqual([]);
    for (const zoneId of ZONE_IDS) {
      const scene = registered(zoneId);
      expect(scene.zoneId).toBe(zoneId);
      expect(typeof scene.Scene).toBe("function");
    }
  });
});

describe.each(ZONE_IDS)("Stage 2C — %s", (zoneId) => {
  const def = CANONICAL_ZONES[zoneId];
  const budget = budgetByZone.get(zoneId)!;

  it("declares a schema-valid ZoneGpuDescriptor within every tier budget with zero PointLight shadows", () => {
    const scene = registered(zoneId);
    const parsed = ZoneGpuDescriptorSchema.safeParse(scene.gpu);
    expect(parsed.success, parsed.success ? "" : JSON.stringify(parsed.error.issues)).toBe(true);
    const poolIds = new Set(budget.pointLightPool.map((p) => p.lightId));
    for (const tier of GRAPHICS_TIER_IDS) {
      const limit = budget.tiers[tier];
      const { usage, triangles, drawCalls } = declaredTotals(scene, tier);
      const tps = computeTotalTrianglesPerSecond({
        ...limit,
        maxVisibleTriangles: triangles,
        activeShadowSpotOrDirLights: usage.shadowCasterCount,
        maxShadowPassTrianglesPerLight: usage.shadowPassTrianglesPerLight,
      });
      expect(triangles, `${tier} triangles`).toBeLessThanOrEqual(limit.maxVisibleTriangles);
      expect(drawCalls, `${tier} draw calls`).toBeLessThanOrEqual(limit.maxDrawCalls);
      expect(usage.pointLights.length, `${tier} point lights`).toBeLessThanOrEqual(
        Math.min(limit.maxActivePointLights, budget.pointLightPool.length),
      );
      expect(usage.shadowCasterCount, `${tier} shadow casters`).toBeLessThanOrEqual(limit.activeShadowSpotOrDirLights);
      expect(usage.shadowPassTrianglesPerLight).toBeLessThanOrEqual(limit.maxShadowPassTrianglesPerLight);
      expect(tps, `${tier} triangles/sec`).toBeLessThanOrEqual(limit.maxTrianglesPerSecond);
      expect(usage.instancedMeshes.length, `${tier} instanced batches`).toBeGreaterThan(0);
      for (const light of usage.pointLights) {
        expect(light.castShadow).toBe(false);
        expect(light.decay).toBe(2);
        expect(light.maxDistanceMeters).toBeLessThanOrEqual(6);
        expect(poolIds.has(light.lightId), `${light.lightId} in budget pool`).toBe(true);
      }
    }
    expect(scene.gpu.mobile.shadowCasterCount).toBe(0);
  });

  it("renders a real THREE scene graph that obeys and truthfully matches its descriptor on every tier, time of day and sleuth mode", async () => {
    const scene = registered(zoneId);
    for (const tier of GRAPHICS_TIER_IDS) {
      const limit = budget.tiers[tier];
      const { usage, triangles, drawCalls } = declaredTotals(scene, tier);
      for (const timeOfDay of def.supportedTimesOfDay) {
        for (const sleuthMode of SLEUTH_MODES) {
          const tag = `${zoneId} ${tier}/${timeOfDay}/${sleuthMode}`;
          const r = await renderScene(scene.Scene, { graphicsTier: tier, timeOfDay, sleuthMode });
          expect(r.pointLightShadowCasters, `${tag} PointLight castShadow`).toBe(0);
          expect(r.pointLightViolations, `${tag} PointLight distance/decay`).toEqual([]);
          expect(r.pointLights, `${tag} point lights`).toBeLessThanOrEqual(Math.min(usage.pointLights.length, limit.maxActivePointLights));
          expect(r.shadowCasters, `${tag} shadow casters`).toBeLessThanOrEqual(Math.min(usage.shadowCasterCount, limit.activeShadowSpotOrDirLights));
          expect(r.triangles, `${tag} rendered triangles`).toBeLessThanOrEqual(triangles);
          expect(r.triangles, `${tag} descriptor overstated triangles`).toBeGreaterThanOrEqual(triangles * 0.75);
          expect(r.drawCalls, `${tag} rendered draw calls`).toBeLessThanOrEqual(drawCalls);
          expect(r.drawCalls, `${tag} descriptor overstated draw calls`).toBeGreaterThanOrEqual(drawCalls * 0.75);
          expect(r.instancedMeshes, `${tag} InstancedMesh batches`).toBeGreaterThan(0);
          expect(r.uninitialisedInstancedMeshes, `${tag} instanceMatrix never written`).toBe(0);
        }
      }
    }
    if (scene.gpu.mobile.shadowCasterCount === 0) {
      for (const timeOfDay of def.supportedTimesOfDay) {
        const r = await renderScene(scene.Scene, { graphicsTier: "mobile", timeOfDay, sleuthMode: "amateur" });
        expect(r.shadowCasters).toBe(0);
      }
    }
  });

  it("authors a connected Classic-mode camera node graph within the curated range", () => {
    const { cameraNodes } = registered(zoneId);
    const [min, max] = def.curatedCameraNodeRange;
    expect(cameraNodes.length).toBeGreaterThanOrEqual(min);
    expect(cameraNodes.length).toBeLessThanOrEqual(max);
    const ids = new Set(cameraNodes.map((n) => n.nodeId));
    expect(ids.size).toBe(cameraNodes.length);
    const adjacency = new Map<string, Set<string>>([...ids].map((id) => [id, new Set<string>()]));
    for (const node of cameraNodes) {
      expect(Math.hypot(...node.quaternion), `${node.nodeId} |q|`).toBeCloseTo(1, 3);
      expect(node.position.every(Number.isFinite)).toBe(true);
      expect(node.panBounds.yaw[0]).toBeLessThanOrEqual(node.panBounds.yaw[1]);
      expect(node.panBounds.pitch[0]).toBeLessThanOrEqual(node.panBounds.pitch[1]);
      for (const target of Object.values(node.neighbors)) {
        expect(ids.has(target!), `${node.nodeId} → ${target}`).toBe(true);
        expect(target).not.toBe(node.nodeId);
        adjacency.get(node.nodeId)!.add(target!);
        adjacency.get(target!)?.add(node.nodeId);
      }
    }
    const start = cameraNodes[0]!.nodeId;
    const seen = new Set([start]);
    const stack = [start];
    while (stack.length) for (const next of adjacency.get(stack.pop()!) ?? []) if (!seen.has(next)) { seen.add(next); stack.push(next); }
    expect([...ids].filter((id) => !seen.has(id)), "unreachable camera nodes").toEqual([]);
  });

  it("defines valid Free-Roam walk bounds with the spawn inside a floor and outside obstacles", () => {
    const { walkBounds } = registered(zoneId);
    expect(walkBounds.floors.length).toBeGreaterThan(0);
    for (const box of [...walkBounds.floors, ...walkBounds.obstacles]) {
      for (let i = 0; i < 3; i++) expect(box.min[i]!).toBeLessThan(box.max[i]!);
    }
    const inside = (p: readonly number[], b: { min: readonly number[]; max: readonly number[] }, eps: number) =>
      [0, 1, 2].every((i) => p[i]! >= b.min[i]! - eps && p[i]! <= b.max[i]! + eps);
    expect(walkBounds.floors.some((b) => inside(walkBounds.spawn, b, 1e-6))).toBe(true);
    expect(walkBounds.obstacles.some((b) => inside(walkBounds.spawn, b, -1e-6))).toBe(false);
  });

  it("wires 100% of the zone's clues, items, puzzles, dialogue trees, barks and transitions to valid hotspots", () => {
    const scene = registered(zoneId);
    const hotspotIds = new Set<string>();
    const required = requiredTargets(zoneId);
    for (const h of scene.hotspots) {
      expect(hotspotIds.has(h.hotspotId), `duplicate ${h.hotspotId}`).toBe(false);
      hotspotIds.add(h.hotspotId);
      expect(h.interactionRadiusMeters).toBeGreaterThan(0);
      expect(h.position.every(Number.isFinite)).toBe(true);
      const t = h.target;
      if (t.kind === "clue") expect(CLUE_IDS).toContain(t.clueId);
      if (t.kind === "item") expect(ITEM_IDS).toContain(t.itemId);
      if (t.kind === "puzzle") expect(PUZZLE_IDS).toContain(t.puzzleId);
      if (t.kind === "dialogue") expect(ALL_TREE_IDS.has(t.treeId), t.treeId).toBe(true);
      if (t.kind === "bark") expect(BARKS_READ_FROM[t.barkId] ?? BARK_BY_ID.get(t.barkId)?.zoneId, t.barkId).toBe(zoneId);
      if (t.kind === "transition") expect(required.transition.has(t.targetZoneId), `${h.hotspotId} → ${t.targetZoneId}`).toBe(true);
    }
    const wired = wiredTargets(scene);
    for (const kind of Object.keys(required) as TargetKind[]) {
      const missing = [...required[kind]].filter((id) => !wired[kind].has(id));
      expect(missing, `${zoneId} missing ${kind} hotspots`).toEqual([]);
    }
  });
});

describe("Stage 2C — global story coverage & naming", () => {
  const all = () => ZONE_IDS.map((z) => wiredTargets(registered(z)));
  const union = (kind: TargetKind) => new Set(all().flatMap((w) => [...w[kind]]));

  it("covers every canonical clue and item plus every story-DAG clue, item and puzzle with a hotspot", () => {
    const clues = union("clue");
    const items = union("item");
    const puzzles = union("puzzle");
    expect(CLUE_IDS.filter((c) => !clues.has(c))).toEqual([]);
    expect(ITEM_IDS.filter((i) => !items.has(i) && !(i in HANDED_OVER_IN_DIALOGUE))).toEqual([]);
    expect(DAG_NODES.flatMap((n) => n.unlocksClues).filter((c) => !clues.has(c))).toEqual([]);
    expect(DAG_NODES.flatMap((n) => n.grantsItems).filter((i) => !items.has(i) && !(i in HANDED_OVER_IN_DIALOGUE))).toEqual([]);
    expect(DAG_NODES.flatMap((n) => (n.puzzleId ? [n.puzzleId] : [])).filter((p) => !puzzles.has(p))).toEqual([]);
    expect(PUZZLE_IDS.filter((p) => !puzzles.has(p))).toEqual([]);
  });

  it("covers every on-site story dialogue tree (Second-Chance fail gags excepted) and all inspection barks", () => {
    const trees = union("dialogue");
    const barks = union("bark");
    expect(ALL_STORY_DIALOGUE_TREES.filter((t) => !offFloorTrees.has(t.treeId) && !trees.has(t.treeId)).map((t) => t.treeId)).toEqual([]);
    expect(ALL_INSPECTION_BARKS.filter((b) => !retiredBarks.has(b.barkId) && !barks.has(b.barkId)).map((b) => b.barkId)).toEqual([]);
  });

  it("contains zero hardcoded character or brand names in any src/scenes string literal or JSX text", () => {
    const violations: string[] = [];
    for (const file of walk(SCENES_DIR)) {
      const src = readFileSync(file, "utf8");
      const rel = relative(ROOT_DIR, file);
      const texts = [
        ...[...src.matchAll(/(["'`])((?:\\.|(?!\1)[^\\\n])*?)\1/g)].map((m) => ({ s: m[2]!, at: m.index! })),
        ...[...src.matchAll(/>([^<>{}\n]*[A-Za-z][^<>{}\n]*)</g)].map((m) => ({ s: m[1]!, at: m.index! })),
      ];
      for (const { s, at } of texts) {
        for (const issue of validateTokenizedText(s, charactersConfig, nameRules)) {
          if (issue.kind !== "hardcoded_name") continue;
          violations.push(`${rel}:${src.slice(0, at).split("\n").length} "${issue.match}"`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it("never enables castShadow on a PointLight anywhere in src/scenes source", () => {
    const violations: string[] = [];
    for (const file of walk(SCENES_DIR)) {
      const src = readFileSync(file, "utf8");
      for (const m of src.matchAll(/<pointLight\b([\s\S]*?)\/?>/g)) {
        if (!/castShadow=\{false\}/.test(m[1] ?? "")) {
          violations.push(`${relative(ROOT_DIR, file)}:${src.slice(0, m.index).split("\n").length}`);
        }
      }
    }
    expect(violations, "<pointLight> without explicit castShadow={false}").toEqual([]);
  });
});
