import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Vector3, type Quaternion } from "three";
import type { PuzzleId } from "../src/contracts/puzzles.js";
import type { ZoneId } from "../src/contracts/zones.js";
import { DualNavController } from "../src/engine/camera/DualNavController.js";
import { MAX_PITCH, clampNodePan, quaternionFromLook, wrapAngle } from "../src/engine/camera/orientation.js";
import { cameraSweepRadius, planInspection } from "../src/engine/camera/transitions.js";
import {
  DEFAULT_CAPSULE,
  hasLineOfSight,
  isEyeClear,
  nearestSafeFeet,
  planEyePath,
  walkComponentAt,
  type CollisionWorld,
} from "../src/engine/collision/index.js";
import {
  deviceFaceCorners,
  judgeA5,
  projectDeviceRect,
  resolveAnchor,
  toInspectionMeta,
  type ResolvedDeviceAnchor,
} from "../src/puzzles/presentation/inspection-meta.js";
import { PUZZLE_PRESENTATION } from "../src/puzzles/presentation/presentation-data.js";
import { ZONE_SCENES } from "../src/scenes/index.js";
import type { HotspotAnchor3D } from "../src/scenes/types.js";

/**
 * Check A4 (docs/12 section 2.9): for every tier A device anchor, plan the close-up on the
 * level's compiled collision world from the hotspot's nearest reachable stand point and report
 * whether the camera dollies (eye moves more than 0.2 m) or falls back to aim-only.
 *
 *   npx tsx scripts/verify-puzzle-presentation.ts [--strict]
 *
 * Writes docs/qa/phase5-tier-a/plan-report.json. The stand point (Free Roam feet and look) and a
 * Classic node with a clear view are recorded per anchor; scripts/qa-puzzle-presentation.mjs
 * opens each puzzle from exactly those poses. With --strict the exit code is 1 below the target
 * (30 of the anchors); without it the report is written whatever the count (slice A1).
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = resolve(ROOT, "docs/qa/phase5-tier-a/plan-report.json");
const TARGET = 30;
const DOLLY_MIN_METERS = 0.2;
/** GameViewport's camera, at the two capture viewports. */
const FOV = 62;
const NEAR = 0.08;
const VIEWPORTS = { laptop: 1280 / 720, mobile: 390 / 844 } as const;
const VIEW_PIXELS = { laptop: [1280, 720], mobile: [390, 844] } as const;
const DEG = 180 / Math.PI;

type Tuple3 = [number, number, number];
const round = (value: number, digits = 3) => Math.round(value * 10 ** digits) / 10 ** digits;
const tuple = (v: Vector3): Tuple3 => [round(v.x), round(v.y), round(v.z)];

function sweepRadius(aspect: number): number {
  const radius = cameraSweepRadius({ aspect, fovYRadians: (FOV * Math.PI) / 180, near: NEAR }, DEFAULT_CAPSULE.skin);
  return Math.ceil(radius * 100 - 1e-9) / 100;
}

function lookToward(eye: Vector3, focus: Vector3): { yaw: number; pitch: number } {
  const d = focus.clone().sub(eye);
  const length = d.length();
  if (length < 1e-9) return { yaw: 0, pitch: 0 };
  const pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, Math.asin(d.y / length)));
  return { yaw: Math.atan2(-d.x, -d.z), pitch };
}

/** First solid along a to b (the planner's own sight-line test, for the blocker report). */
function firstSolidHit(world: CollisionWorld, a: Vector3, b: Vector3): string | undefined {
  const d = b.clone().sub(a);
  let bestT = Infinity;
  let bestId: string | undefined;
  for (const solid of world.solids) {
    let tMin = 0;
    let tMax = 1;
    let miss = false;
    const axes: [number, number, number, number][] = [
      [a.x, d.x, solid.minX, solid.maxX], [a.y, d.y, solid.minY, solid.maxY], [a.z, d.z, solid.minZ, solid.maxZ],
    ];
    for (const [origin, delta, lo, hi] of axes) {
      if (Math.abs(delta) < 1e-12) {
        if (origin < lo || origin > hi) { miss = true; break; }
        continue;
      }
      let t0 = (lo - origin) / delta;
      let t1 = (hi - origin) / delta;
      if (t0 > t1) [t0, t1] = [t1, t0];
      tMin = Math.max(tMin, t0);
      tMax = Math.min(tMax, t1);
      if (tMin > tMax) { miss = true; break; }
    }
    if (!miss && tMin < bestT) { bestT = tMin; bestId = solid.id; }
  }
  return bestT < 1 - 1e-6 ? bestId : undefined;
}

/** Why each framing candidate failed (mirrors planInspection's candidate loop). */
function blockers(world: CollisionWorld, from: Vector3, focus: Vector3, boundsRadius: number, preferred: Vector3 | undefined, aspect: number, colliders: readonly string[]) {
  const betaV = (FOV * Math.PI) / 360;
  const betaH = Math.atan(aspect * Math.tan(betaV));
  const distance = Math.max(boundsRadius / (0.85 * Math.sin(Math.min(betaV, betaH))), boundsRadius + NEAR + 0.05);
  const radius = sweepRadius(aspect);
  const directions: Vector3[] = [];
  const fromLook = (yaw: number, pitch: number) => new Vector3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  if (preferred) {
    const look = lookToward(new Vector3(), preferred);
    for (const pitch of [0, -15, 15]) {
      for (const yaw of [0, 15, -15, 30, -30]) {
        directions.push(fromLook(look.yaw + yaw / DEG, Math.max(-MAX_PITCH, Math.min(MAX_PITCH, look.pitch + pitch / DEG))));
      }
    }
  }
  const sight = lookToward(from, focus);
  for (const degrees of [0, 15, -15, 30, -30, 60, -60]) directions.push(fromLook(sight.yaw + (degrees * Math.PI) / 180, sight.pitch));
  const counts = { eyeNotClear: 0, sightBlocked: 0, noSafeRoute: 0 };
  const solids = new Map<string, number>();
  for (const direction of directions) {
    const eye = focus.clone().addScaledVector(direction, -distance);
    if (!isEyeClear(world, eye, radius)) { counts.eyeNotClear += 1; continue; }
    const hit = firstSolidHit(world, eye, focus);
    if (hit !== undefined && !colliders.includes(hit)) {
      counts.sightBlocked += 1;
      solids.set(hit, (solids.get(hit) ?? 0) + 1);
      continue;
    }
    if (!planEyePath(world, from, eye, Math.min(radius, world.spec.radius)).ok) counts.noSafeRoute += 1;
  }
  const blockingSolids = [...solids.entries()].sort((a, b) => b[1] - a[1]).map(([id, n]) => ({ id, candidates: n }));
  return { frameDistance: round(distance), candidates: directions.length, ...counts, blockingSolids };
}

/**
 * Closest a player stands to a device they are using: arm's length. Standing on the hotspot
 * itself would look straight up or down at it, which no player does.
 */
const STAND_MIN_DISTANCE = 0.6;
const STAND_RINGS = [0.6, 0.7, 0.8, 0.9, 1.0, 1.2, 1.5, 1.8, 2.2];
const STAND_BEARINGS = 16;

/**
 * The hotspot's nearest reachable stand point: the valid Free Roam placement within the
 * hotspot's interaction radius and at least STAND_MIN_DISTANCE from it that is nearest to it,
 * with a clear sight line to the device and in the zone's walkable spawn component (each
 * preferred, not required).
 */
function standPoint(world: CollisionWorld, hotspot: HotspotAnchor3D, focus: Vector3, spawnComponent: number | undefined) {
  const [hx, hy, hz] = hotspot.position;
  const target = new Vector3(hx, hy, hz);
  let best: { feet: Vector3; horizontal: number; reachable: boolean; score: number } | undefined;
  for (const ring of STAND_RINGS) {
    if (ring > hotspot.interactionRadiusMeters) continue;
    for (let b = 0; b < STAND_BEARINGS; b += 1) {
      const angle = (b / STAND_BEARINGS) * Math.PI * 2;
      for (const dy of [0, -0.75, -1.5, 0.75]) {
        const probe = new Vector3(hx + ring * Math.sin(angle), hy + dy, hz + ring * Math.cos(angle));
        const placed = nearestSafeFeet(world, probe, DEFAULT_CAPSULE, { maxHorizontal: 0.3 });
        if (!placed.ok) continue;
        const feet = placed.value.feet;
        const horizontal = Math.hypot(feet.x - hx, feet.z - hz);
        if (horizontal > hotspot.interactionRadiusMeters) continue;
        const eye = feet.clone().setY(feet.y + DEFAULT_CAPSULE.eyeHeight);
        const reachable = spawnComponent === undefined || walkComponentAt(world, feet) === spawnComponent;
        const pitch = Math.abs(lookToward(eye, focus).pitch);
        if (horizontal < STAND_MIN_DISTANCE - 0.05) continue;
        const score = horizontal
          + (hasLineOfSight(world, eye, target) ? 0 : 3)
          + (reachable ? 0 : 5)
          + Math.max(0, pitch - Math.PI / 4) * 2;
        if (!best || score < best.score - 1e-9) best = { feet: feet.clone(), horizontal, reachable, score };
      }
    }
  }
  return best;
}

/** Predicted shot: angle off the face normal, and check A5 on the device rectangle seen from the plan's end pose. */
function framing(resolved: ResolvedDeviceAnchor, to: { eye: Vector3; quaternion: Quaternion }, viewport: keyof typeof VIEWPORTS) {
  const [width, height] = VIEW_PIXELS[viewport];
  const view = { left: 0, top: 0, width, height };
  const rect = projectDeviceRect(deviceFaceCorners(resolved, to.quaternion), {
    eye: to.eye, quaternion: to.quaternion, fov: FOV, aspect: VIEWPORTS[viewport], near: NEAR,
  }, view);
  const focus = new Vector3(...resolved.focus);
  const toEye = to.eye.clone().sub(focus).normalize();
  const normal = resolved.faceNormal ? new Vector3(...resolved.faceNormal).normalize() : undefined;
  const offNormalDegrees = normal ? round(Math.acos(Math.max(-1, Math.min(1, toEye.dot(normal)))) * DEG, 1) : null;
  const a5 = rect ? judgeA5(rect, view) : null;
  return {
    offNormalDegrees,
    inFront: offNormalDegrees === null ? null : offNormalDegrees <= 35 + 1e-6,
    a5: a5
      ? { axis: a5.limitingAxis, fill: round(a5.fill), centreX: round(a5.centreOffsetX), centreY: round(a5.centreOffsetY), pass: a5.pass }
      : null,
  };
}

interface AnchorReport {
  readonly puzzleId: PuzzleId;
  readonly hotspotId: string;
  readonly zoneId: ZoneId;
  readonly focus: Tuple3;
  readonly boundsRadius: number;
  readonly stand: {
    readonly feet: Tuple3;
    readonly eye: Tuple3;
    readonly yaw: number;
    readonly pitch: number;
    readonly horizontalToHotspot: number;
    readonly withinInteractionRadius: boolean;
    readonly inSpawnComponent: boolean;
  } | null;
  readonly classic: { readonly nodeId: string; readonly quarterTurns: number; readonly clearView: boolean; readonly dolly: boolean } | null;
  readonly plan: { readonly dolly: boolean; readonly eyeMove: number; readonly duration: number; readonly pathLength: number; readonly to: Tuple3 } | null;
  readonly mobileDolly: boolean | null;
  readonly mobileTo?: Tuple3 | null;
  readonly framing?: { readonly laptop: ReturnType<typeof framing>; readonly mobile: ReturnType<typeof framing> | null };
  readonly reason?: string;
  readonly blockers?: ReturnType<typeof blockers>;
}

function run(): void {
  const reports: AnchorReport[] = [];
  const worlds = new Map<string, { world: CollisionWorld | undefined; spawnComponent: number | undefined }>();
  for (const [puzzleId, spec] of Object.entries(PUZZLE_PRESENTATION) as [PuzzleId, (typeof PUZZLE_PRESENTATION)[PuzzleId]][]) {
    for (const anchor of spec.anchors) {
      const zoneId = (Object.keys(ZONE_SCENES) as ZoneId[]).find((id) =>
        ZONE_SCENES[id]?.hotspots.some((hotspot) => hotspot.hotspotId === anchor.hotspotId));
      const zone = zoneId ? ZONE_SCENES[zoneId] : undefined;
      const hotspot = zone?.hotspots.find((entry) => entry.hotspotId === anchor.hotspotId);
      if (!zoneId || !zone || !hotspot) throw new Error(`${puzzleId}: anchor ${anchor.hotspotId} has no hotspot in ZONE_SCENES`);

      let cached = worlds.get(zoneId);
      if (!cached) {
        const controller = new DualNavController({ zone, embeddedNodePolicy: "trust-authored-shot" });
        const world = controller.collisionWorld;
        let spawnComponent: number | undefined;
        if (world) {
          const [sx, sy, sz] = zone.walkBounds.spawn;
          const spawn = nearestSafeFeet(world, new Vector3(sx, sy + DEFAULT_CAPSULE.skin + DEFAULT_CAPSULE.eyeHeight, sz));
          if (spawn.ok) {
            const component = walkComponentAt(world, spawn.value.feet);
            spawnComponent = component >= 0 ? component : undefined;
          }
        }
        cached = { world, spawnComponent };
        worlds.set(zoneId, cached);
      }
      const { world, spawnComponent } = cached;
      const resolved = resolveAnchor(puzzleId, anchor, hotspot);
      const meta = toInspectionMeta(anchor, hotspot);
      const base = { puzzleId, hotspotId: anchor.hotspotId, zoneId, focus: [...resolved.focus] as Tuple3, boundsRadius: round(resolved.boundsRadius) };
      if (!world) {
        reports.push({ ...base, stand: null, classic: null, plan: null, mobileDolly: null, reason: "zone has no compiled collision world" });
        continue;
      }
      const focus = meta.focus.clone();

      // Classic: the nearest usable node with a clear sight line to the hotspot.
      const nodes = [...zone.cameraNodes]
        .filter((node) => clampNodePan(node, { yaw: 0, pitch: 0 }).ok)
        .map((node) => ({ node, eye: new Vector3(...node.position) }))
        .sort((a, b) => a.eye.distanceTo(focus) - b.eye.distanceTo(focus));
      const clear = nodes.find(({ eye }) => hasLineOfSight(world, eye, new Vector3(...hotspot.position)));
      const pick = clear ?? nodes[0];
      let classic: AnchorReport["classic"] = null;
      if (pick) {
        const base = clampNodePan(pick.node, { yaw: 0, pitch: 0 });
        const bearing = lookToward(pick.eye, focus).yaw;
        const turns = base.ok ? Math.round(wrapAngle(bearing - base.value.base.yaw) / (Math.PI / 2)) : 0;
        const look = lookToward(pick.eye, focus);
        const classicPlan = planInspection(world, { eye: pick.eye.clone(), quaternion: quaternionFromLook(look) }, hotspot, meta,
          { fov: FOV, aspect: VIEWPORTS.laptop, near: NEAR }, { radius: sweepRadius(VIEWPORTS.laptop) });
        classic = {
          nodeId: pick.node.nodeId,
          quarterTurns: turns === -2 ? 2 : turns,
          clearView: clear !== undefined,
          dolly: classicPlan.ok && classicPlan.value.to.eye.distanceTo(pick.eye) > DOLLY_MIN_METERS,
        };
      }

      const stand = standPoint(world, hotspot, focus, spawnComponent);
      if (!stand) {
        reports.push({ ...base, stand: null, classic, plan: null, mobileDolly: null, reason: "no valid stand point within the hotspot's interaction radius" });
        continue;
      }
      const eye = stand.feet.clone().setY(stand.feet.y + DEFAULT_CAPSULE.eyeHeight);
      const look = lookToward(eye, focus);
      const pose = { eye: eye.clone(), quaternion: quaternionFromLook(look) };
      const planFor = (aspect: number) =>
        planInspection(world, pose, hotspot, meta, { fov: FOV, aspect, near: NEAR }, { radius: sweepRadius(aspect) });
      const planned = planFor(VIEWPORTS.laptop);
      const mobile = planFor(VIEWPORTS.mobile);
      const standReport = {
        feet: tuple(stand.feet),
        eye: tuple(eye),
        yaw: round(look.yaw, 4),
        pitch: round(look.pitch, 4),
        horizontalToHotspot: round(stand.horizontal),
        withinInteractionRadius: stand.horizontal <= hotspot.interactionRadiusMeters,
        inSpawnComponent: stand.reachable,
      };
      if (!planned.ok) {
        reports.push({ ...base, stand: standReport, classic, plan: null, mobileDolly: null, reason: `planner refused: ${planned.reason}` });
        continue;
      }
      const move = planned.value.to.eye.distanceTo(eye);
      const dolly = move > DOLLY_MIN_METERS;
      reports.push({
        ...base,
        stand: standReport,
        classic,
        plan: {
          dolly,
          eyeMove: round(move),
          duration: round(planned.value.duration),
          pathLength: round(planned.value.path.length),
          to: tuple(planned.value.to.eye),
        },
        mobileDolly: mobile.ok && mobile.value.to.eye.distanceTo(eye) > DOLLY_MIN_METERS,
        mobileTo: mobile.ok ? tuple(mobile.value.to.eye) : null,
        framing: {
          laptop: framing(resolved, planned.value.to, "laptop"),
          mobile: mobile.ok ? framing(resolved, mobile.value.to, "mobile") : null,
        },
        ...(dolly
          ? {}
          : {
              reason: move <= 1e-6 ? "aim-only: no framing candidate passed" : `eye moves only ${round(move)} m`,
              blockers: blockers(world, eye, focus, meta.boundsRadius, meta.preferredViewDirection, VIEWPORTS.laptop, meta.targetColliderIds),
            }),
      });
    }
  }

  const dollies = reports.filter((report) => report.plan?.dolly).length;
  const summary = {
    check: "A4",
    anchors: reports.length,
    dolly: dollies,
    aimOnlyOrRefused: reports.length - dollies,
    target: TARGET,
    meetsTarget: dollies >= TARGET,
    mobileDolly: reports.filter((report) => report.mobileDolly).length,
    classicDolly: reports.filter((report) => report.classic?.dolly).length,
    predictedA5: {
      rule: "device extent along the view's narrow axis (height on laptop, width on mobile portrait) >= 35 %, centre within 10 % on both axes",
      laptop: reports.filter((report) => report.framing?.laptop.a5?.pass).length,
      mobile: reports.filter((report) => report.framing?.mobile?.a5?.pass).length,
    },
    inFront: {
      rule: "plan end eye within 35 degrees of the face normal",
      withNormal: reports.filter((report) => report.framing && report.framing.laptop.offNormalDegrees !== null).length,
      laptop: reports.filter((report) => report.framing?.laptop.inFront).length,
      mobile: reports.filter((report) => report.framing?.mobile?.inFront).length,
    },
    camera: { fovDegrees: FOV, near: NEAR, aspects: VIEWPORTS },
    notDollying: reports.filter((report) => !report.plan?.dolly).map((report) => ({
      hotspotId: report.hotspotId,
      reason: report.reason,
      firstBlockingSolid: report.blockers?.blockingSolids[0]?.id ?? null,
    })),
  };
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, `${JSON.stringify({ summary, anchors: reports }, null, 2)}\n`);
  console.log(`A4: ${dollies} of ${reports.length} anchors dolly (target ${TARGET}); mobile ${summary.mobileDolly}; classic ${summary.classicDolly}.`);
  console.log(`Predicted A5: laptop ${summary.predictedA5.laptop}, mobile ${summary.predictedA5.mobile}. In front: laptop ${summary.inFront.laptop}, mobile ${summary.inFront.mobile} of ${summary.inFront.withNormal} with a normal.`);
  const cell = (entry: ReturnType<typeof framing> | null | undefined) =>
    entry ? `${entry.offNormalDegrees ?? "-"}deg A5 ${entry.a5 ? `${entry.a5.fill}${entry.a5.pass ? "" : " FAIL"}` : "no rect"}` : "refused";
  for (const report of reports) {
    console.log(`  ${report.hotspotId.padEnd(52)} laptop ${cell(report.framing?.laptop).padEnd(20)} mobile ${cell(report.framing?.mobile)}`);
  }
  for (const entry of summary.notDollying) {
    console.log(`  aim-only ${entry.hotspotId}: ${entry.reason}${entry.firstBlockingSolid ? ` (blocked by ${entry.firstBlockingSolid})` : ""}`);
  }
  console.log(`Wrote ${OUT}`);
  if (process.argv.includes("--strict") && dollies < TARGET) process.exitCode = 1;
}

run();
