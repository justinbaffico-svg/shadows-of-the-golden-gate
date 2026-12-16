import { Vector3 } from "three";
import { STANDEE_CAPS } from "../art/standees-manifest.js";
import {
  computeTotalTrianglesPerSecond,
  type TierPerformanceBudget,
  type ZoneGraphicsBudget,
} from "../contracts/graphics.js";
import { nearestSafeFeet, walkComponentAt } from "../engine/collision/placement.js";
import { DEFAULT_CAPSULE, type CollisionWorld } from "../engine/collision/types.js";
import { compileCollisionWorld, isFeetValid } from "../engine/collision/world.js";
import { TIER_ORDER } from "./chunks.js";
import { levelMaterialIssue } from "./materials.js";
import { levelNavigation } from "./navigation.js";
import { CATCH_ALL_CHUNK_ID, LevelMarkersSchema } from "./schema.js";
import { boxContains, boxesOverlap } from "./space.js";
import type { AdoptedLevel, LevelMarkers, LevelZoneParts } from "./types.js";

/**
 * `verify:levels` checks (spec §7, items 1-7; item 8 is run by the script). Pure apart from
 * the inputs it is handed, so the unit tests run it on the fixture too.
 */

export interface GlbSummary {
  /** Every node name in the glb. */
  readonly nodeNames: readonly string[];
  /** Names of nodes that are direct children of the scene root and carry a mesh. */
  readonly rootMeshNodes: readonly string[];
  readonly materialNames: readonly string[];
}

export interface VerifyLevelInput<Z extends string> {
  readonly raw: unknown;
  readonly markers: LevelMarkers<Z>;
  readonly legacy: Readonly<Record<Z, LevelZoneParts<Z>>>;
  readonly adopted: AdoptedLevel<Z>;
  /** Budget per hosted zone (canonical), or one stand-in budget for synthetic zones. */
  readonly budgetFor: (zoneId: Z) => ZoneGraphicsBudget;
  readonly glb: GlbSummary | undefined;
}

export interface VerifyReport {
  readonly errors: string[];
  readonly warnings: string[];
  readonly notes: string[];
}

/**
 * S4 (docs/11 section D). One switch per check: set a value to "error" and its findings land in `errors`.
 * Every other S4 check lives in tools/blender/check_level.py (CHECK_SEVERITY there).
 */
export const GEOMETRY_CHECK_SEVERITY: { d9Headroom: "warn" | "error" } = { d9Headroom: "warn" };

/** D9: Mobile draw calls must stay this far under the zone budget. */
export const MOBILE_DRAW_CALL_HEADROOM = 8;

/** D9 finding for a Mobile zone, or undefined. A count over the budget itself is the existing error. */
export function mobileHeadroomIssue(drawCalls: number, maxDrawCalls: number): string | undefined {
  if (drawCalls <= maxDrawCalls && drawCalls > maxDrawCalls - MOBILE_DRAW_CALL_HEADROOM) {
    return `mobile draw calls ${drawCalls} leave less than ${MOBILE_DRAW_CALL_HEADROOM} of the budget ${maxDrawCalls} free (D9).`;
  }
  return undefined;
}

const ALL_DOORS = (markers: LevelMarkers) => new Set(markers.doors.map((door) => door.doorId));
const SAMPLE_STEP = 0.15;

function compile(markers: LevelMarkers, openDoors: ReadonlySet<string>): CollisionWorld {
  const nav = levelNavigation(markers, markers.zones[0]!.spawn.position, openDoors);
  const compiled = compileCollisionWorld(nav.bounds, nav.geometry);
  if (!compiled.ok) throw new Error(compiled.reason);
  return compiled.value;
}

function placedComponent(world: CollisionWorld, eye: Vector3, options: Parameters<typeof nearestSafeFeet>[3] = {}): number {
  const placed = nearestSafeFeet(world, eye, DEFAULT_CAPSULE, options);
  return placed.ok ? walkComponentAt(world, placed.value.feet) : -1;
}

function spawnEye(position: readonly [number, number, number]): Vector3 {
  return new Vector3(position[0], position[1] + DEFAULT_CAPSULE.skin + DEFAULT_CAPSULE.eyeHeight, position[2]);
}

export function verifyLevel<Z extends string>(input: VerifyLevelInput<Z>): VerifyReport {
  const { markers, legacy, adopted, glb } = input;
  const errors: string[] = [];
  const warnings: string[] = [];
  const notes: string[] = [];
  const tag = markers.levelId;

  // 1. Schema (strict v1.1).
  const parsed = LevelMarkersSchema.safeParse(input.raw);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) errors.push(`${tag} schema ${issue.path.join(".")}: ${issue.message}`);
  }

  // 2. ID sets, targets and conditions.
  for (const zoneId of adopted.zoneIds) {
    const before = legacy[zoneId];
    const after = adopted.modules[zoneId];
    const ids = (list: readonly { hotspotId: string }[]) => list.map((h) => h.hotspotId).sort().join("|");
    const nodes = (list: readonly { nodeId: string }[]) => list.map((n) => n.nodeId).sort().join("|");
    if (ids(before.hotspots) !== ids(after.hotspots)) errors.push(`${tag} ${zoneId}: hotspot id set differs from the legacy module.`);
    if (nodes(before.cameraNodes) !== nodes(after.cameraNodes)) errors.push(`${tag} ${zoneId}: camera node id set differs from the legacy module.`);
    for (const hotspot of after.hotspots) {
      const source = before.hotspots.find((h) => h.hotspotId === hotspot.hotspotId);
      if (!source) continue;
      if (JSON.stringify(source.target) !== JSON.stringify(hotspot.target)
        || JSON.stringify(source.condition) !== JSON.stringify(hotspot.condition)) {
        errors.push(`${tag} ${zoneId}: hotspot "${hotspot.hotspotId}" target/condition changed by adoption.`);
      }
    }
    for (const override of markers.hotspots.filter((entry) => entry.zoneId === zoneId)) {
      if (!before.hotspots.some((h) => h.hotspotId === override.hotspotId)) {
        errors.push(`${tag} ${zoneId}: marker overrides unknown hotspot "${override.hotspotId}".`);
      }
    }
    for (const override of markers.cameraNodes.filter((entry) => entry.zoneId === zoneId)) {
      if (!before.cameraNodes.some((n) => n.nodeId === override.nodeId)) {
        errors.push(`${tag} ${zoneId}: marker overrides unknown camera node "${override.nodeId}".`);
      }
    }
  }
  for (const entry of [...markers.hotspots, ...markers.cameraNodes]) {
    if (!adopted.zoneIds.includes(entry.zoneId)) errors.push(`${tag}: override for zone "${entry.zoneId}", which the level does not host.`);
  }

  // 3. Reachability with every door open, from the first spawn.
  const open = compile(markers, ALL_DOORS(markers));
  const home = placedComponent(open, spawnEye(markers.zones[0]!.spawn.position));
  if (home < 0) errors.push(`${tag}: the first spawn has no valid capsule placement.`);
  for (const zone of markers.zones) {
    if (placedComponent(open, spawnEye(zone.spawn.position), { component: home, maxHorizontal: 0.3 }) !== home) {
      errors.push(`${tag} ${zone.zoneId}: spawn is not reachable from the first spawn (all doors open).`);
    }
  }
  for (const zoneId of adopted.zoneIds) {
    for (const hotspot of adopted.modules[zoneId].hotspots) {
      const reach = placedComponent(open, new Vector3(...hotspot.position), {
        component: home,
        maxHorizontal: hotspot.interactionRadiusMeters,
        maxEyeCorrection: 2.5,
      });
      if (reach !== home) errors.push(`${tag} ${zoneId}: hotspot "${hotspot.hotspotId}" has no reachable stance within ${hotspot.interactionRadiusMeters} m.`);
    }
    for (const node of adopted.modules[zoneId].cameraNodes) {
      const reach = placedComponent(open, new Vector3(...node.position), { component: home, maxHorizontal: 1, maxEyeCorrection: 1.2 });
      if (reach !== home) errors.push(`${tag} ${zoneId}: camera node "${node.nodeId}" foot point is not reachable.`);
    }
  }

  // 4. Doors closed: no zone reaches another zone's volume except through a door.
  const storyDoors = markers.doors.filter((door) => door.fromZoneId !== door.toZoneId);
  const shut = compile(markers, new Set(markers.doors.filter((door) => door.startsOpen).map((door) => door.doorId)));
  if (storyDoors.length > 0 || markers.zones.length > 1) {
    for (const zone of markers.zones) {
      const component = placedComponent(shut, spawnEye(zone.spawn.position));
      if (component < 0) {
        errors.push(`${tag} ${zone.zoneId}: spawn has no valid placement with doors shut.`);
        continue;
      }
      for (const other of markers.zones) {
        if (other.zoneId === zone.zoneId) continue;
        const linkedOpen = markers.doors.some(
          (door) => door.startsOpen
            && ((door.fromZoneId === zone.zoneId && door.toZoneId === other.zoneId)
              || (door.toZoneId === zone.zoneId && door.fromZoneId === other.zoneId)),
        );
        if (linkedOpen) continue;
        let leak: string | undefined;
        for (const support of markers.nav.supports) {
          for (let x = support.minXZ[0] + SAMPLE_STEP / 2; x < support.maxXZ[0] && !leak; x += SAMPLE_STEP) {
            for (let z = support.minXZ[1] + SAMPLE_STEP / 2; z < support.maxXZ[1] && !leak; z += SAMPLE_STEP) {
              const feet = new Vector3(x, support.y + DEFAULT_CAPSULE.skin, z);
              if (!other.volumes.some((volume) => boxContains(volume, [x, support.y, z]))) continue;
              if (isFeetValid(shut, feet) && walkComponentAt(shut, feet) === component) leak = `${support.id} (${x.toFixed(2)}, ${z.toFixed(2)})`;
            }
          }
        }
        if (leak) errors.push(`${tag}: with doors shut, ${zone.zoneId} reaches ${other.zoneId} at ${leak} without a door.`);
      }
    }
  }

  // 5. Volumes do not overlap; supports lie inside the union of volumes.
  for (let i = 0; i < markers.zones.length; i += 1) {
    for (let j = i + 1; j < markers.zones.length; j += 1) {
      for (const a of markers.zones[i]!.volumes) {
        for (const b of markers.zones[j]!.volumes) {
          if (boxesOverlap(a, b)) errors.push(`${tag}: volumes of ${markers.zones[i]!.zoneId} and ${markers.zones[j]!.zoneId} overlap.`);
        }
      }
    }
  }
  const volumes = markers.zones.flatMap((zone) => zone.volumes);
  for (const support of markers.nav.supports) {
    const corners: [number, number][] = [
      [support.minXZ[0] + 1e-3, support.minXZ[1] + 1e-3], [support.maxXZ[0] - 1e-3, support.minXZ[1] + 1e-3],
      [support.minXZ[0] + 1e-3, support.maxXZ[1] - 1e-3], [support.maxXZ[0] - 1e-3, support.maxXZ[1] - 1e-3],
      [(support.minXZ[0] + support.maxXZ[0]) / 2, (support.minXZ[1] + support.maxXZ[1]) / 2],
    ];
    const outside = corners.filter(([x, z]) => !volumes.some((volume) => boxContains(volume, [x, support.y, z])));
    if (outside.length > 0) errors.push(`${tag}: support "${support.id}" is not inside the union of zone volumes (no neutral circulation is declared).`);
  }

  // 6. Lights and budgets for the worst hosted zone.
  for (const light of markers.lights) {
    if (light.kind === "point" && light.castShadow) errors.push(`${tag}: point light "${light.id}" casts shadows.`);
  }
  for (const zoneId of adopted.zoneIds) {
    const budget = input.budgetFor(zoneId);
    const gpu = adopted.modules[zoneId].gpu;
    for (const tier of TIER_ORDER) {
      const usage = gpu[tier];
      const limit: TierPerformanceBudget = budget.tiers[tier];
      let triangles = usage.nonInstancedTriangles + STANDEE_CAPS[tier] * 4;
      let drawCalls = usage.nonInstancedDrawCalls + STANDEE_CAPS[tier] + 1;
      for (const mesh of usage.instancedMeshes) {
        triangles += mesh.instanceCount * mesh.trianglesPerInstance;
        drawCalls += mesh.drawCalls;
      }
      const tps = computeTotalTrianglesPerSecond({
        ...limit,
        maxVisibleTriangles: triangles,
        activeShadowSpotOrDirLights: usage.shadowCasterCount,
        maxShadowPassTrianglesPerLight: usage.shadowPassTrianglesPerLight,
      });
      const checks: [string, number, number][] = [
        ["visible triangles", triangles, limit.maxVisibleTriangles],
        ["draw calls", drawCalls, limit.maxDrawCalls],
        ["active point lights", usage.pointLights.length, limit.maxActivePointLights],
        ["shadow casters", usage.shadowCasterCount, limit.activeShadowSpotOrDirLights],
        ["shadow-pass triangles per light", usage.shadowPassTrianglesPerLight, limit.maxShadowPassTrianglesPerLight],
        ["triangles per second", tps, limit.maxTrianglesPerSecond],
      ];
      for (const [metric, actual, maximum] of checks) {
        if (actual > maximum) errors.push(`${tag} ${zoneId} ${tier}: ${metric} ${actual} exceeds ${maximum}.`);
      }
      if (tier === "mobile") {
        const issue = mobileHeadroomIssue(drawCalls, limit.maxDrawCalls);
        if (issue) (GEOMETRY_CHECK_SEVERITY.d9Headroom === "error" ? errors : warnings).push(`${tag} ${zoneId}: [d9-headroom] ${issue}`);
      }
      if (tier === "mobile") notes.push(`${tag} ${zoneId}: mobile ${triangles} tris / ${drawCalls} draws; laptop ${gpu.laptop.nonInstancedTriangles}; ultra ${gpu.ultra.nonInstancedTriangles}.`);
    }
  }

  // 7. glb nodes named by the markers exist; chunk membership.
  if (!glb) {
    errors.push(`${tag}: ${markers.glb} is missing.`);
  } else {
    const names = new Set(glb.nodeNames);
    const need = (name: string, what: string) => {
      if (!names.has(name)) errors.push(`${tag}: ${what} "${name}" is not a node in ${markers.glb}.`);
    };
    for (const door of markers.doors) need(door.nodeName, `door ${door.doorId} nodeName`);
    for (const hotspot of markers.hotspots) for (const node of hotspot.highlightNodes ?? []) need(node, `highlight node of ${hotspot.hotspotId}`);
    for (const node of [...markers.tierNodes.laptopOnly, ...markers.tierNodes.ultraOnly]) need(node, "tier node");
    const owner = new Map<string, string>();
    for (const chunk of markers.chunks) {
      for (const node of chunk.nodes) {
        need(node, `chunk ${chunk.chunkId} node`);
        if (owner.has(node)) errors.push(`${tag}: node "${node}" belongs to chunks ${owner.get(node)} and ${chunk.chunkId}.`);
        owner.set(node, chunk.chunkId);
      }
      for (const zoneId of chunk.visibleFromZones) {
        if (!adopted.zoneIds.includes(zoneId)) errors.push(`${tag}: chunk ${chunk.chunkId} names unknown zone "${zoneId}".`);
      }
    }
    if (!markers.chunks.some((chunk) => chunk.chunkId === CATCH_ALL_CHUNK_ID)) {
      for (const node of glb.rootMeshNodes) {
        if (!owner.has(node)) errors.push(`${tag}: render node "${node}" belongs to no chunk.`);
      }
    }
    for (const name of glb.materialNames) {
      const issue = levelMaterialIssue(name);
      if (issue) (issue.severity === "error" ? errors : warnings).push(`${tag}: ${issue.message}`);
    }
  }
  return { errors, warnings, notes };
}

/** Strictest budget across the manifest: the stand-in for synthetic (fixture) zones. */
export function strictestBudget(budgets: readonly ZoneGraphicsBudget[]): ZoneGraphicsBudget {
  const first = budgets[0]!;
  const tiers = {} as ZoneGraphicsBudget["tiers"];
  for (const tier of TIER_ORDER) {
    const all = budgets.map((budget) => budget.tiers[tier]);
    const min = (key: keyof TierPerformanceBudget) => Math.min(...all.map((entry) => entry[key] as number));
    tiers[tier] = {
      ...first.tiers[tier],
      maxVisibleTriangles: min("maxVisibleTriangles"),
      maxDrawCalls: min("maxDrawCalls"),
      maxActivePointLights: min("maxActivePointLights"),
      activeShadowSpotOrDirLights: min("activeShadowSpotOrDirLights"),
      maxShadowPassTrianglesPerLight: min("maxShadowPassTrianglesPerLight"),
      maxTrianglesPerSecond: min("maxTrianglesPerSecond"),
    };
  }
  return { ...first, tiers };
}
