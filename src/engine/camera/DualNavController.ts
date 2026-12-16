import { Quaternion, Vector3 } from "three";
import type { StandeeTarget } from "../../scenes/CharacterStandees.js";
import type {
  CameraNodeTransform,
  HotspotAnchor3D,
  WalkBoundsDefinition,
  ZoneLevelBinding,
} from "../../scenes/types.js";
import { advanceCapsule } from "../collision/capsule.js";
import { isEyeClear, planEyePath, solidsOverlappingEye } from "../collision/eye-path.js";
import { hasLineOfSight } from "../collision/line-of-sight.js";
import { deriveNavigationGeometry } from "../collision/navigation-sidecar.js";
import { nearestSafeFeet, walkComponentAt } from "../collision/placement.js";
import {
  DEFAULT_CAPSULE,
  fail,
  ok,
  type CapsuleSpec,
  type CapsuleState,
  type CollisionWorld,
  type NavigationGeometry,
  type Result,
  type SafePath,
} from "../collision/types.js";
import { compileCollisionWorld, findSupport, isFeetValid } from "../collision/world.js";
import { selectFacingNeighbor, type StepDirection } from "./facing.js";
import { isOnHotspotFront } from "./hotspot-facing.js";
import { LEGACY_CLASSIC_HOTSPOTS } from "./legacy-classic-hotspots.js";
import {
  BRISK_SPEED_MPS,
  HEAD_BOB_REST,
  WALK_SPEED_MPS,
  advanceHeadBob,
  headBobOffset,
  type HeadBobState,
} from "./head-bob.js";
import {
  MAX_PITCH,
  clampNodePan,
  forwardFromLook,
  lookFromQuaternion,
  nodePan,
  quaternionFromLook,
  rightFromYaw,
  type Look,
  type Port,
  type Pose,
} from "./orientation.js";
import {
  DEFAULT_VIEWPORT,
  GLIDE_SECONDS,
  cameraSweepRadius,
  planClassicToFree,
  planFreeToClassic,
  planInspection,
  planNodeGlide,
  sampleTransition,
  type InspectionMeta,
  type TransitionPlan,
  type Viewport,
} from "./transitions.js";

export type { StepDirection } from "./facing.js";

export type NavMode = "classic" | "free";
export type RigState = "classic" | "free" | "transition" | "inspect";

export interface NavZone {
  readonly zoneId: string;
  readonly cameraNodes: readonly CameraNodeTransform[];
  readonly walkBounds: WalkBoundsDefinition;
  readonly hotspots: readonly HotspotAnchor3D[];
  /** Level-hosted zone: explicit level navigation replaces the derived legacy sidecar. */
  readonly level?: ZoneLevelBinding;
}

export interface NavFrameInput {
  /** Walk axes in [-1, 1] (Free-Roam). */
  readonly walk: { readonly forward: number; readonly strafe: number };
  readonly brisk: boolean;
  /** Radians already integrated for this displayed frame (pointer displacement or stick rate × dt). */
  readonly lookDelta: { readonly yaw: number; readonly pitch: number };
}

/** Plain-JSON navigation snapshot for saves and Second Chance. */
export interface NavSnapshot {
  readonly zoneId: string;
  readonly mode: NavMode;
  readonly nodeId?: string;
  /** Relative pan on the Classic node, within the authored bounds of the current facing. */
  readonly pan: { readonly yaw: number; readonly pitch: number };
  /** Classic 90° turns away from the node's authored shot (positive = left). Absent = 0. */
  readonly quarterTurns?: number;
  /** Free-Roam feet position. */
  readonly feet?: readonly [number, number, number];
  readonly yaw: number;
  readonly pitch: number;
}

export interface DualNavControllerOptions {
  readonly zone: NavZone;
  readonly initialMode?: NavMode;
  readonly startNodeId?: string;
  readonly viewport?: Viewport;
  readonly capsule?: CapsuleSpec;
  /** A single story interaction may have several independently reachable speakers. */
  readonly hotspotSpeakers?: (hotspot: HotspotAnchor3D) => readonly StandeeTarget[] | undefined;
  readonly hotspotAim?: (hotspot: HotspotAnchor3D) => HotspotAnchor3D["position"];
  readonly isHotspotEligible?: (hotspot: HotspotAnchor3D) => boolean;
  readonly inspectionMeta?: Readonly<Record<string, InspectionMeta>>;
  /**
   * What to do with an authored camera node whose eye sphere overlaps a solid
   * AABB (14 of the 189 shipped nodes do).
   *  - `"disable"` (default, spec-strict): the node and every edge touching it
   *    are unavailable and reported in `diagnostics`.
   *  - `"trust-authored-shot"`: the art-directed shot is trusted. The node stays
   *    on the Classic rail and exactly the solids its own eye sphere overlaps
   *    are exempted for sweeps that start or end AT that node. Capsule poses and
   *    engine-computed eyes are still validated against every solid, and each
   *    trusted node is listed in `diagnostics`. This is an explicit opt-in, not
   *    a silent collision bypass.
   */
  readonly embeddedNodePolicy?: "disable" | "trust-authored-shot";
}

/** A Free-Roam footfall, on the same stride clock as the head bob. */
export interface FootstepEvent {
  /** Running footfall counter (even = left foot, odd = right foot). */
  readonly index: number;
  readonly side: "left" | "right";
  /** Horizontal ground speed in m/s when the foot landed. */
  readonly speed: number;
  /** Feet position (zone metres). */
  readonly feet: readonly [number, number, number];
}

export interface NearbyHotspot {
  readonly speaker?: StandeeTarget;
  readonly hotspot: HotspotAnchor3D;
  readonly distance: number;
  readonly inView: boolean;
}

const PHYSICS_TICK = 1 / 120;
const MAX_TICKS_PER_FRAME = 12;
const MAX_FRAME_DT = 0.1;
const WALK_SPEED = WALK_SPEED_MPS;
const BRISK_SPEED = BRISK_SPEED_MPS;
const PAN_EASE_RATE = 14;
const STEP_EYE_SMOOTH_SECONDS = 0.1;
const WORLD_UP = new Vector3(0, 1, 0);
const FACING_SCRATCH = new Quaternion();
/**
 * How far past a node's authored pitch bounds a hotspot may sit and still count as viewable
 * from that node (it only has to come on screen, not to the centre). Deliberately smaller
 * than half the vertical field of view, so the sight-line audit under-promises.
 */
const PAN_REACH_MARGIN = 0.3;
/**
 * Recovery reach when dropping to Free-Roam from an authored shot that sits inside a prop's
 * collision box. The ordinary 1 m limit cannot clear a large prop from its middle; the drop
 * is still a validated, eased glide (never a teleport), just a longer one.
 */
const EMBEDDED_NODE_RECOVERY_METERS = 3;

interface SavedNav {
  mode: NavMode;
  nodeId: string | undefined;
  pan: Look;
  panGoal: Look;
  quarterTurns: number;
  body: CapsuleState | undefined;
  look: Look;
  pose: Pose;
}

interface ActiveTransition {
  plan: TransitionPlan;
  elapsed: number;
  /** State entered on completion. */
  target: RigState;
  /** Stable navigation mode once the transition completes. */
  modeAfter: NavMode;
  commit: () => void;
  revision: number;
}

function finite(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

/**
 * Single owner of the rendered camera (spec §4). States: `classic`, `free`,
 * `transition`, `inspect`. Pure TypeScript + three math; the React/R3F glue
 * copies `pose` onto the real camera each frame.
 *
 * Guarantees:
 *  - A transition snapshots immutable end points; frame 0 equals the pose that
 *    was rendered when it started (zero snap).
 *  - A mode toggle during a transition only records one pending desired mode.
 *  - Zone load / restore invalidate pending transitions and inspection.
 *  - No pose is committed unless it was validated; failures leave the current
 *    state intact and are returned as `Result` failures plus `diagnostics`.
 */
export class DualNavController {
  private zone: NavZone;
  private readonly capsule: CapsuleSpec;
  private readonly hotspotSpeakers: DualNavControllerOptions["hotspotSpeakers"];
  private readonly hotspotAim: NonNullable<DualNavControllerOptions["hotspotAim"]>;
  private readonly isHotspotEligible: (hotspot: HotspotAnchor3D) => boolean;
  private inspectionMeta: Readonly<Record<string, InspectionMeta>>;
  private readonly embeddedNodePolicy: "disable" | "trust-authored-shot";
  private nodeExemptions = new Map<string, ReadonlySet<string>>();
  private sightCache = new Map<HotspotAnchor3D, { aim: HotspotAnchor3D["position"]; clear: boolean }>();
  private readonly sightEye = new Vector3(NaN, NaN, NaN);
  private readonly sightTarget = new Vector3();
  private readonly hotspotView = new Vector3();
  private readonly hotspotViewRotation = new Quaternion();
  private readonly classicSightLineFallbacks = new Set<string>();
  private viewport: Viewport;
  private sweepRadius: number;

  private world: CollisionWorld | undefined;
  private nodes = new Map<string, CameraNodeTransform>();
  private usableNodes = new Set<string>();
  private edgeCache = new Map<string, Result<SafePath>>();
  private spawnComponent: number | undefined;
  private pendingSpawnFeet: Vector3 | undefined;

  private rigState: RigState = "classic";
  private mode: NavMode = "classic";
  private nodeId: string | undefined;
  private pan: Look = { yaw: 0, pitch: 0 };
  private panGoal: Look = { yaw: 0, pitch: 0 };
  /**
   * Classic four-way facing: whole 90° turns away from the node's authored shot (positive
   * = left). The authored pan range applies around whichever facing is current, so every
   * node can look all the way round while free panning stays art-directed.
   */
  private quarterTurns = 0;
  /** Rendered facing offset in radians, eased toward `quarterTurns * π/2`. */
  private facingYaw = 0;
  private fallbackPose: Pose | undefined;
  private body: CapsuleState | undefined;
  private look: Look = { yaw: 0, pitch: 0 };
  private accumulator = 0;
  private eyeOffsetY = 0;
  private eyeOffsetRate = 0;
  private headBob: HeadBobState = HEAD_BOB_REST;
  private headBobEnabled = true;
  private readonly footstepListeners = new Set<(event: FootstepEvent) => void>();

  private transition: ActiveTransition | undefined;
  private pendingMode: NavMode | undefined;
  private pendingEndInspection = false;
  private inspection: { hotspotId: string; saved: SavedNav; path: SafePath } | undefined;
  private inspectTargetId: string | undefined;

  private readonly currentPose: Pose = { eye: new Vector3(), quaternion: new Quaternion() };
  private revisionCounter = 0;
  private diagnosticList: string[] = [];
  private readonly listeners = new Set<(controller: DualNavController) => void>();

  constructor(options: DualNavControllerOptions) {
    this.zone = options.zone;
    this.capsule = options.capsule ?? DEFAULT_CAPSULE;
    this.hotspotSpeakers = options.hotspotSpeakers;
    this.hotspotAim = options.hotspotAim ?? ((hotspot) => hotspot.markerPosition ?? hotspot.position);
    this.isHotspotEligible = options.isHotspotEligible ?? (() => true);
    this.inspectionMeta = options.inspectionMeta ?? {};
    this.embeddedNodePolicy = options.embeddedNodePolicy ?? "disable";
    this.viewport = options.viewport ?? DEFAULT_VIEWPORT;
    this.sweepRadius = this.quantizedRadius(this.viewport);
    this.initializeZone(options.zone, { startNodeId: options.startNodeId, mode: options.initialMode });
  }

  // ------------------------------------------------------------------ getters

  get state(): RigState { return this.rigState; }

  /** Stable mode, or the destination mode while a mode transition is running. */
  get navMode(): NavMode { return this.transition?.modeAfter ?? this.mode; }

  /** Rendered eye + quaternion. Live objects: copy, never mutate. */
  get pose(): Pose { return this.currentPose; }

  get currentNodeId(): string | undefined { return this.nodeId; }

  get inspectingHotspotId(): string | undefined { return this.inspectTargetId; }

  get revision(): number { return this.revisionCounter; }

  get diagnostics(): readonly string[] { return this.diagnosticList; }

  /** Compiled collision world for the active zone (undefined when compilation failed). */
  get collisionWorld(): CollisionWorld | undefined { return this.world; }

  /** Parked or active Free-Roam body (undefined in Classic). */
  get capsuleState(): CapsuleState | undefined { return this.body; }

  get zoneId(): string { return this.zone.zoneId; }

  // ------------------------------------------------------------- zone loading

  loadZone(zone: NavZone, options: { startNodeId?: string; mode?: NavMode } = {}): void {
    this.initializeZone(zone, options);
    this.emit();
  }

  private initializeZone(zone: NavZone, options: { startNodeId?: string; mode?: NavMode }): void {
    this.zone = zone;
    this.revisionCounter++;
    this.diagnosticList = [];
    this.transition = undefined;
    this.pendingMode = undefined;
    this.pendingEndInspection = false;
    this.inspection = undefined;
    this.inspectTargetId = undefined;
    this.accumulator = 0;
    this.eyeOffsetY = 0;
    this.headBob = HEAD_BOB_REST;
    this.body = undefined;
    this.nodeId = undefined;
    this.fallbackPose = undefined;
    this.pan = { yaw: 0, pitch: 0 };
    this.panGoal = { yaw: 0, pitch: 0 };
    this.quarterTurns = 0;
    this.facingYaw = 0;
    this.look = { yaw: 0, pitch: 0 };
    this.edgeCache = new Map();
    this.spawnComponent = undefined;
    this.pendingSpawnFeet = undefined;
    this.rigState = "classic";
    this.mode = "classic";

    // Collision world (fails safe: Classic stays available, Free-Roam and glides are disabled).
    this.world = undefined;
    const geometry = zone.level
      ? ok(zone.level.navigation)
      : deriveNavigationGeometry(zone.walkBounds, zone.zoneId);
    if (!geometry.ok) {
      this.diagnose(geometry.reason);
    } else {
      const compiled = compileCollisionWorld(zone.walkBounds, geometry.value, this.capsule);
      if (compiled.ok) {
        this.world = compiled.value;
        for (const message of compiled.value.diagnostics) this.diagnose(message);
      } else {
        this.diagnose(`${zone.zoneId}: ${compiled.reason}`);
      }
    }

    this.nodes = new Map();
    for (const node of zone.cameraNodes) {
      if (this.nodes.has(node.nodeId)) {
        this.diagnose(`${zone.zoneId}: duplicate camera node id "${node.nodeId}" ignored.`);
        continue;
      }
      this.nodes.set(node.nodeId, node);
    }
    this.refreshUsableNodes();
    this.refreshSightLines();

    const spawn = zone.walkBounds.spawn;
    const spawnEye = new Vector3(spawn[0], spawn[1] + this.capsule.skin + this.capsule.eyeHeight, spawn[2]);
    let spawnBody: CapsuleState | undefined;
    if (this.world) {
      const placed = nearestSafeFeet(this.world, spawnEye, this.capsule);
      if (placed.ok) {
        spawnBody = placed.value;
        const component = walkComponentAt(this.world, placed.value.feet, this.capsule);
        this.spawnComponent = component >= 0 ? component : undefined;
      } else {
        this.diagnose(`${zone.zoneId}: spawn has no valid capsule placement (${placed.reason}); Free-Roam is unavailable.`);
      }
    }

    // Classic start node.
    if (options.startNodeId !== undefined && !this.usableNodes.has(options.startNodeId)) {
      this.diagnose(`${zone.zoneId}: start node "${options.startNodeId}" is missing or unusable; falling back.`);
    }
    const startId = options.startNodeId !== undefined && this.usableNodes.has(options.startNodeId)
      ? options.startNodeId
      : zone.cameraNodes.find((node) => this.usableNodes.has(node.nodeId))?.nodeId;
    if (startId !== undefined) {
      this.nodeId = startId;
    } else {
      this.fallbackPose = { eye: spawnEye.clone(), quaternion: quaternionFromLook({ yaw: 0, pitch: 0 }) };
      this.diagnose(`${zone.zoneId}: no usable camera node; using the spawn-derived pose.`);
    }

    if (options.mode === "free") {
      let body = spawnBody;
      let look: Look = { yaw: zone.level?.spawnYawRad ?? 0, pitch: 0 };
      const startNode = options.startNodeId !== undefined && this.nodeId === options.startNodeId
        ? this.nodes.get(options.startNodeId) : undefined;
      if (startNode && this.world) {
        const base = clampNodePan(startNode, { yaw: 0, pitch: 0 });
        if (base.ok) look = { ...base.value.base };
        const placed = nearestSafeFeet(this.world, new Vector3(...startNode.position), this.capsule, {
          component: this.spawnComponent,
        });
        if (placed.ok) body = placed.value;
      }
      if (body) {
        this.body = body;
        this.look = look;
        this.mode = "free";
        this.rigState = "free";
      } else {
        this.diagnose(`${zone.zoneId}: requested Free-Roam start is unavailable; staying in Classic.`);
      }
    }
    this.refreshPose();
  }

  /**
   * Level door opened / closed: recompile the collision world in place (new revision) without
   * reloading the zone. The Free-Roam body is kept when still valid, otherwise re-placed by the
   * global placement query. Classic node availability and sight lines are re-audited.
   */
  setNavigation(bounds: WalkBoundsDefinition, geometry: NavigationGeometry): Result<CollisionWorld> {
    const compiled = compileCollisionWorld(bounds, geometry, this.capsule);
    if (!compiled.ok) {
      this.diagnose(`${this.zone.zoneId}: navigation update rejected (${compiled.reason})`);
      return compiled;
    }
    this.world = compiled.value;
    for (const message of compiled.value.diagnostics) this.diagnose(message);
    this.edgeCache = new Map();
    const occupied = this.nodeId;
    this.refreshUsableNodes();
    if (occupied !== undefined && this.nodes.has(occupied)) this.usableNodes.add(occupied);
    this.refreshSightLines();
    const spawnEye = new Vector3(
      bounds.spawn[0], bounds.spawn[1] + this.capsule.skin + this.capsule.eyeHeight, bounds.spawn[2],
    );
    const spawn = nearestSafeFeet(compiled.value, spawnEye, this.capsule);
    // The walk lattice of a whole level is costly; label the spawn component lazily (on the
    // next Classic -> Free-Roam drop) instead of on every door swing.
    this.spawnComponent = undefined;
    this.pendingSpawnFeet = spawn.ok ? spawn.value.feet.clone() : undefined;
    const body = this.body;
    if (body && !isFeetValid(compiled.value, body.feet, this.capsule)) {
      const placed = nearestSafeFeet(compiled.value, body.feet.clone().setY(body.feet.y + this.capsule.eyeHeight), this.capsule);
      if (placed.ok) this.body = { ...placed.value, velocity: new Vector3() };
    }
    this.emit();
    return compiled;
  }

  /**
   * Seamless same-level zone change (Phase 2 spec §5 rule 1/3): swap the zone's nodes and
   * hotspots but keep the collision world, the body, the look, the mode and any running
   * transition. No respawn, no pose change. The occupied Classic node stays available until
   * the rig leaves it.
   */
  switchZoneSeamless(zone: NavZone): void {
    const occupied = this.nodeId !== undefined ? this.nodes.get(this.nodeId) : undefined;
    this.zone = zone;
    this.nodes = new Map();
    for (const node of zone.cameraNodes) {
      if (!this.nodes.has(node.nodeId)) this.nodes.set(node.nodeId, node);
    }
    if (occupied && !this.nodes.has(occupied.nodeId)) this.nodes.set(occupied.nodeId, occupied);
    this.edgeCache = new Map();
    this.refreshUsableNodes();
    if (occupied) this.usableNodes.add(occupied.nodeId);
    this.refreshSightLines();
    this.emit();
  }

  /** Free-Roam: move the body to `feet` if that pose is valid (zone refusal push-back). */
  placeFeet(feet: Vector3): Result<void> {
    const world = this.world;
    if (!world || this.rigState !== "free" || !this.body) return fail("placeFeet needs an active Free-Roam body.");
    let target = feet;
    if (!isFeetValid(world, target, this.capsule)) {
      const placed = nearestSafeFeet(world, feet.clone().setY(feet.y + this.capsule.eyeHeight), this.capsule);
      if (!placed.ok) return fail(placed.reason);
      target = placed.value.feet;
    }
    const support = findSupport(world, target.x, target.y, target.z, this.capsule);
    if (!support) return fail("placeFeet: no support under the target.");
    this.body = { feet: target.clone(), velocity: new Vector3(), supportId: support.id };
    this.accumulator = 0;
    this.eyeOffsetY = 0;
    this.refreshPose();
    return ok(undefined);
  }

  /**
   * Classic: glide to any usable node of the current zone along a planned eye path, not only
   * an authored neighbour (crossing an open level door into the next zone's nearest node).
   */
  glideToNode(nodeId: string): Result<{ targetId: string }> {
    const node = this.classicNode();
    if (!node.ok) return node;
    const world = this.world;
    if (!world) return fail("Node glides are disabled: the zone has no compiled collision world.");
    const target = this.nodes.get(nodeId);
    if (!target || !this.usableNodes.has(nodeId)) return fail(`Camera node "${nodeId}" is unavailable.`);
    const path = this.edgePath(node.value, target);
    if (!path.ok) return fail(`No safe glide ${node.value.nodeId}->${nodeId}: ${path.reason}`);
    const stale = node.value.nodeId;
    const result = this.glideTo(world, nodeId, path.value);
    if (result.ok && !this.zone.cameraNodes.some((entry) => entry.nodeId === stale)) {
      // The node of the zone we just left is dropped once the rig has glided away from it.
      const transition = this.transition;
      if (transition) {
        const commit = transition.commit;
        transition.commit = () => {
          commit();
          this.nodes.delete(stale);
          this.usableNodes.delete(stale);
        };
      }
    }
    return result;
  }

  /**
   * Classic: cut straight to a usable node of the current zone (no glide). The fallback for a
   * door crossing when no collision-safe glide exists from the node the rig is still standing
   * on (for example a ground-floor node in front of an upstairs door). A running Classic
   * transition is dropped; inspection and Free-Roam are refused. A node of a zone the rig has
   * already left is dropped once the rig is off it.
   */
  snapToNode(nodeId: string): Result<{ targetId: string }> {
    if (this.rigState !== "classic" && !(this.rigState === "transition" && this.mode === "classic"
      && this.transition?.modeAfter !== "free")) {
      return fail(`Snapping to a node is only available in Classic mode (state: ${this.rigState}).`);
    }
    const target = this.nodes.get(nodeId);
    if (!target || !this.usableNodes.has(nodeId)) return fail(`Camera node "${nodeId}" is unavailable.`);
    const stale = this.nodeId;
    this.cancelActivity();
    this.rigState = "classic";
    this.mode = "classic";
    this.nodeId = nodeId;
    this.pan = { yaw: 0, pitch: 0 };
    this.panGoal = { yaw: 0, pitch: 0 };
    this.quarterTurns = 0;
    this.facingYaw = 0;
    if (stale !== undefined && stale !== nodeId && !this.zone.cameraNodes.some((entry) => entry.nodeId === stale)) {
      this.nodes.delete(stale);
      this.usableNodes.delete(stale);
    }
    this.refreshPose();
    this.emit();
    return ok({ targetId: nodeId });
  }

  private refreshUsableNodes(): void {
    this.usableNodes = new Set();
    this.nodeExemptions = new Map();
    for (const node of this.nodes.values()) {
      const base = clampNodePan(node, { yaw: 0, pitch: 0 });
      if (!base.ok) { this.diagnose(`${this.zone.zoneId}: ${base.reason}`); continue; }
      const eye = new Vector3(...node.position);
      if (this.world && !isEyeClear(this.world, eye, this.sweepRadius)) {
        const overlapped = new Set(solidsOverlappingEye(this.world, eye, this.sweepRadius));
        if (this.embeddedNodePolicy === "trust-authored-shot" && overlapped.size > 0
          && isEyeClear(this.world, eye, this.sweepRadius, { exemptSolidIds: overlapped })) {
          this.nodeExemptions.set(node.nodeId, overlapped);
          this.diagnose(
            `${this.zone.zoneId}: camera node "${node.nodeId}" eye overlaps ${[...overlapped].join(", ")}; `
            + `kept by the trust-authored-shot policy with those solids exempted at this node only.`,
          );
        } else {
          this.diagnose(
            `${this.zone.zoneId}: camera node "${node.nodeId}" eye is embedded in a solid or outside the room shell; node disabled.`,
          );
          continue;
        }
      }
      this.usableNodes.add(node.nodeId);
    }
  }

  /**
   * Report authored aim points that no usable Classic node can see. Staged characters can
   * have a different aim point during play.
   */
  private refreshSightLines(): void {
    this.sightCache.clear();
    this.classicSightLineFallbacks.clear();
    const world = this.world;
    if (!world) return;
    const views: { node: CameraNodeTransform; eye: Vector3; base: Look }[] = [];
    for (const node of this.zone.cameraNodes) {
      if (!this.usableNodes.has(node.nodeId)) continue;
      const base = clampNodePan(node, { yaw: 0, pitch: 0 });
      if (base.ok) views.push({ node, eye: new Vector3(...node.position), base: base.value.base });
    }
    for (const hotspot of this.zone.hotspots) {
      const target = new Vector3(...(hotspot.markerPosition ?? hotspot.position));
      const viewable = views.some(({ node, eye, base }) => {
        if (!isOnHotspotFront(hotspot, eye)) return false;
        const dx = target.x - eye.x;
        const dy = target.y - eye.y;
        const dz = target.z - eye.z;
        const length = Math.hypot(dx, dy, dz);
        if (length < 1e-6) return true;
        // Yaw is unconstrained: four-way turns bring any bearing on screen. Pitch is not.
        const relPitch = Math.asin(Math.min(1, Math.max(-1, dy / length))) - base.pitch;
        const [pitchMin, pitchMax] = node.panBounds.pitch;
        if (relPitch < pitchMin - PAN_REACH_MARGIN || relPitch > pitchMax + PAN_REACH_MARGIN) return false;
        return hasLineOfSight(world, eye, target, { allowEmbeddedTarget: !hotspot.markerPosition && !hotspot.facing });
      });
      if (!viewable) {
        const legacy = !hotspot.facing && this.zone.level && LEGACY_CLASSIC_HOTSPOTS.has(hotspot.hotspotId);
        if (legacy) this.classicSightLineFallbacks.add(hotspot.hotspotId);
        this.diagnose(
          `${this.zone.zoneId}: hotspot "${hotspot.hotspotId}" has no unobstructed sight line from any `
          + `Classic camera node.${legacy ? " Using the legacy Classic interaction." : ""}`,
        );
      }
    }
  }

  // ----------------------------------------------------------------- viewport

  /** Round the sweep radius up to 1 cm so small resizes do not invalidate cached edge paths. */
  private quantizedRadius(viewport: Viewport): number {
    return Math.ceil(cameraSweepRadius(viewport, this.capsule.skin) * 100 - 1e-9) / 100;
  }

  setViewport(aspect: number, fovYRadians: number, near: number): void {
    if (!(aspect > 0) || !(fovYRadians > 0) || !(near > 0)
      || !Number.isFinite(aspect) || !Number.isFinite(fovYRadians) || !Number.isFinite(near)) return;
    this.viewport = { aspect, fovYRadians, near };
    const radius = this.quantizedRadius(this.viewport);
    if (Math.abs(radius - this.sweepRadius) > 1e-9) {
      this.sweepRadius = radius;
      this.edgeCache = new Map();
      const previous = this.usableNodes;
      this.refreshUsableNodes();
      // Never strand the player: the occupied node stays usable for the current visit.
      if (this.nodeId !== undefined && previous.has(this.nodeId)) this.usableNodes.add(this.nodeId);
    }
  }

  // ------------------------------------------------------------------- update

  update(realDtSeconds: number, input: NavFrameInput): void {
    const dt = Number.isFinite(realDtSeconds) ? Math.min(Math.max(realDtSeconds, 0), MAX_FRAME_DT) : 0;
    switch (this.rigState) {
      case "transition": this.updateTransition(dt); break;
      case "classic": this.updateClassic(dt, input); break;
      case "free": this.updateFree(dt, input); break;
      case "inspect": break; // Eye rig is parked on the close-up pose.
    }
  }

  private updateTransition(dt: number): void {
    const active = this.transition;
    if (!active) { this.rigState = this.mode; this.refreshPose(); return; }
    active.elapsed += dt;
    if (active.elapsed < active.plan.duration) {
      const sample = sampleTransition(active.plan, active.elapsed);
      this.currentPose.eye.copy(sample.eye);
      this.currentPose.quaternion.copy(sample.quaternion);
      return;
    }
    this.transition = undefined;
    active.commit();
    this.rigState = active.target;
    this.currentPose.eye.copy(active.plan.to.eye);
    this.currentPose.quaternion.copy(active.plan.to.quaternion);
    this.emit();

    // Evaluate at most one pending request after the safe transition completes.
    if (this.pendingEndInspection && this.rigState === "inspect") {
      this.pendingEndInspection = false;
      this.endInspection();
      return;
    }
    this.pendingEndInspection = false;
    const pending = this.pendingMode;
    this.pendingMode = undefined;
    if (pending !== undefined && pending !== this.mode && (this.rigState === "classic" || this.rigState === "free")) {
      this.setMode(pending);
    }
  }

  private updateClassic(dt: number, input: NavFrameInput): void {
    const node = this.nodeId !== undefined ? this.nodes.get(this.nodeId) : undefined;
    if (!node) { this.refreshPose(); return; }
    const dYaw = finite(input.lookDelta.yaw);
    const dPitch = finite(input.lookDelta.pitch);
    if (dYaw !== 0 || dPitch !== 0) {
      this.pan = this.clampPan(node, { yaw: this.pan.yaw + dYaw, pitch: this.pan.pitch + dPitch });
      this.panGoal = this.clampPan(node, { yaw: this.panGoal.yaw + dYaw, pitch: this.panGoal.pitch + dPitch });
    }
    const blend = 1 - Math.exp(-PAN_EASE_RATE * dt);
    const ease = (current: number, goal: number): number =>
      Math.abs(goal - current) < 1e-5 ? goal : current + (goal - current) * blend;
    this.pan = { yaw: ease(this.pan.yaw, this.panGoal.yaw), pitch: ease(this.pan.pitch, this.panGoal.pitch) };
    this.facingYaw = ease(this.facingYaw, this.quarterTurns * (Math.PI / 2));
    this.refreshPose();
  }

  private updateFree(dt: number, input: NavFrameInput): void {
    const world = this.world;
    const body = this.body;
    if (!world || !body) { this.refreshPose(); return; }
    this.look.yaw += finite(input.lookDelta.yaw);
    this.look.pitch = Math.min(MAX_PITCH, Math.max(-MAX_PITCH, this.look.pitch + finite(input.lookDelta.pitch)));

    // Radial normalisation: diagonals are not faster. Pitch never affects ground speed.
    let forward = Math.min(1, Math.max(-1, finite(input.walk.forward)));
    let strafe = Math.min(1, Math.max(-1, finite(input.walk.strafe)));
    const magnitude = Math.hypot(forward, strafe);
    if (magnitude > 1) { forward /= magnitude; strafe /= magnitude; }
    const speed = input.brisk ? BRISK_SPEED : WALK_SPEED;
    const goal = forwardFromLook({ yaw: this.look.yaw, pitch: 0 }).multiplyScalar(forward * speed)
      .addScaledVector(rightFromYaw(this.look.yaw), strafe * speed);

    this.accumulator += dt;
    let ticks = Math.floor(this.accumulator / PHYSICS_TICK + 1e-9);
    if (ticks > MAX_TICKS_PER_FRAME) {
      ticks = MAX_TICKS_PER_FRAME;
      this.accumulator = 0; // Discard stalled wall time instead of catching up in one giant move.
    } else {
      this.accumulator -= ticks * PHYSICS_TICK;
    }
    const startY = body.feet.y;
    let current = body;
    for (let i = 0; i < ticks; i++) {
      const next = advanceCapsule(world, current, goal, PHYSICS_TICK, this.capsule);
      if (!next.ok) {
        this.diagnose(`${this.zone.zoneId}: ${next.reason}`);
        current = { feet: current.feet, velocity: new Vector3(), supportId: current.supportId };
        break;
      }
      current = next.value;
    }
    this.body = current;

    // Smooth only the RENDERED eye over a step; the eye stays inside the validated capsule volume.
    const stepped = current.feet.y - startY;
    if (Math.abs(stepped) > 1e-6) {
      this.eyeOffsetY -= stepped;
      this.eyeOffsetRate = Math.abs(this.eyeOffsetY) / STEP_EYE_SMOOTH_SECONDS;
    }
    if (this.eyeOffsetY !== 0) {
      const decay = this.eyeOffsetRate * dt;
      this.eyeOffsetY = Math.abs(this.eyeOffsetY) <= decay ? 0 : this.eyeOffsetY - Math.sign(this.eyeOffsetY) * decay;
    }
    this.advanceStride(dt, current);
    this.refreshPose();
  }

  /** Stride clock → head-bob envelope and footfall events, from the ACTUAL ground speed. */
  private advanceStride(dt: number, body: CapsuleState): void {
    const groundSpeed = Math.hypot(body.velocity.x, body.velocity.z);
    const advanced = advanceHeadBob(this.headBob, groundSpeed, dt, this.headBobEnabled);
    this.headBob = advanced.state;
    if (advanced.footfalls > 0 && this.footstepListeners.size > 0) {
      const index = advanced.lastFootfall;
      const event: FootstepEvent = {
        index,
        side: index % 2 === 0 ? "left" : "right",
        speed: groundSpeed,
        feet: [body.feet.x, body.feet.y, body.feet.z],
      };
      for (const listener of [...this.footstepListeners]) listener(event);
    }
  }

  private clampPan(node: CameraNodeTransform, relative: Look): Look {
    const clamped = clampNodePan(node, relative);
    return clamped.ok ? { ...clamped.value.relative } : { yaw: 0, pitch: 0 };
  }

  /** Recomputes the rendered pose for the stable Classic/Free states. */
  private refreshPose(): void {
    if (this.rigState === "transition" || this.rigState === "inspect") return;
    if (this.rigState === "free" && this.body) {
      // Head bob is a few centimetres, well inside the validated capsule volume.
      const bob = headBobOffset(this.headBob);
      this.currentPose.eye.set(
        this.body.feet.x + Math.cos(this.look.yaw) * bob.lateral,
        this.body.feet.y + this.capsule.eyeHeight + this.eyeOffsetY + bob.vertical,
        this.body.feet.z - Math.sin(this.look.yaw) * bob.lateral,
      );
      quaternionFromLook(this.look, this.currentPose.quaternion);
      return;
    }
    const node = this.nodeId !== undefined ? this.nodes.get(this.nodeId) : undefined;
    const pose = node ? nodePan(node, this.pan) : undefined;
    if (pose?.ok) {
      this.currentPose.eye.copy(pose.value.eye);
      this.currentPose.quaternion.copy(pose.value.quaternion);
      if (this.facingYaw !== 0) {
        // World-Y yaw on the LEFT keeps the horizon level (spec §2): Qy(facing) · Qpan.
        this.currentPose.quaternion.premultiply(
          FACING_SCRATCH.setFromAxisAngle(WORLD_UP, this.facingYaw),
        );
      }
    } else if (this.fallbackPose) {
      this.currentPose.eye.copy(this.fallbackPose.eye);
      this.currentPose.quaternion.copy(this.fallbackPose.quaternion);
    }
  }

  // ------------------------------------------------------------- mode changes

  toggleMode(): Result<NavMode> {
    if (this.rigState === "inspect" || this.inspectTargetId !== undefined) {
      return fail("Navigation mode cannot change during a close-up inspection.");
    }
    if (this.rigState === "transition" && this.transition) {
      // Only one pending desired mode; the running transition always completes first.
      const desired = this.pendingMode ?? this.transition.modeAfter;
      this.pendingMode = desired === "classic" ? "free" : "classic";
      return ok(this.pendingMode);
    }
    return this.setMode(this.mode === "classic" ? "free" : "classic");
  }

  setMode(mode: NavMode): Result<NavMode> {
    if (this.rigState === "inspect" || this.inspectTargetId !== undefined) {
      return fail("Navigation mode cannot change during a close-up inspection.");
    }
    if (this.rigState === "transition" && this.transition) {
      this.pendingMode = mode;
      return ok(mode);
    }
    if (mode === this.mode) return ok(mode);
    return mode === "free" ? this.beginClassicToFree() : this.beginFreeToClassic();
  }

  private beginClassicToFree(): Result<NavMode> {
    const world = this.world;
    if (!world) return this.refuse("Free-Roam is unavailable: the zone has no compiled collision world.");
    const snapshot: Pose = { eye: this.currentPose.eye.clone(), quaternion: this.currentPose.quaternion.clone() };
    const exemptions = this.currentExemptions();
    if (this.pendingSpawnFeet) {
      const component = walkComponentAt(world, this.pendingSpawnFeet, this.capsule);
      this.spawnComponent = component >= 0 ? component : undefined;
      this.pendingSpawnFeet = undefined;
    }
    const planned = planClassicToFree(world, snapshot, this.capsule, {
      radius: this.sweepRadius,
      component: this.spawnComponent,
      exemptSolidIds: exemptions,
      ...(exemptions && exemptions.size > 0 ? { maxRecoveryMeters: EMBEDDED_NODE_RECOVERY_METERS } : {}),
    });
    if (!planned.ok) return this.refuse(planned.reason);
    const { transition, body } = planned.value;
    const look = lookFromQuaternion(snapshot.quaternion, this.look.yaw);
    this.startTransition(transition, "free", "free", () => {
      this.body = { feet: body.feet.clone(), velocity: new Vector3(), supportId: body.supportId };
      this.look = look;
      this.mode = "free";
      this.accumulator = 0;
      this.eyeOffsetY = 0;
      this.headBob = HEAD_BOB_REST;
    });
    return ok("free");
  }

  private beginFreeToClassic(): Result<NavMode> {
    const world = this.world;
    const body = this.body;
    if (!world || !body) return this.refuse("Classic transfer needs a valid Free-Roam body.");
    const snapshot: Pose = { eye: this.currentPose.eye.clone(), quaternion: this.currentPose.quaternion.clone() };
    const nodes = [...this.nodes.values()].filter((node) => this.usableNodes.has(node.nodeId));
    const planned = planFreeToClassic(world, body, snapshot, nodes, this.capsule, {
      radius: this.sweepRadius,
      exemptionsForNode: (node) => this.nodeExemptions.get(node.nodeId),
    });
    if (!planned.ok) return this.refuse(planned.reason);
    const { transition, node } = planned.value;
    // Freeze locomotion for the transfer.
    this.body = { feet: body.feet, velocity: new Vector3(), supportId: body.supportId };
    this.startTransition(transition, "classic", "classic", () => {
      this.nodeId = node.node.nodeId;
      this.pan = { ...node.relativeLook };
      this.panGoal = { ...node.relativeLook };
      this.quarterTurns = 0;
      this.facingYaw = 0;
      this.mode = "classic";
      this.body = undefined;
    });
    return ok("classic");
  }

  private startTransition(plan: TransitionPlan, target: RigState, modeAfter: NavMode, commit: () => void): void {
    this.transition = { plan, elapsed: 0, target, modeAfter, commit, revision: this.revisionCounter };
    this.rigState = "transition";
    // Frame 0 is exactly the snapshot pose.
    this.currentPose.eye.copy(plan.from.eye);
    this.currentPose.quaternion.copy(plan.from.quaternion);
    this.emit();
  }

  /** Trusted-shot exemptions of the occupied Classic node (undefined in strict mode / Free-Roam). */
  private currentExemptions(): ReadonlySet<string> | undefined {
    return this.mode === "classic" && this.nodeId !== undefined ? this.nodeExemptions.get(this.nodeId) : undefined;
  }

  private refuse<T>(reason: string): Result<T> {
    this.diagnose(`${this.zone.zoneId}: ${reason}`);
    return fail(reason);
  }

  // ---------------------------------------------------------- classic stepping

  private edgePath(from: CameraNodeTransform, to: CameraNodeTransform): Result<SafePath> {
    const world = this.world;
    if (!world) return fail("No collision world.");
    const key = `${from.nodeId}->${to.nodeId}`;
    let cached = this.edgeCache.get(key);
    if (!cached) {
      const a = this.nodeExemptions.get(from.nodeId);
      const b = this.nodeExemptions.get(to.nodeId);
      const exemptSolidIds = a || b ? new Set([...(a ?? []), ...(b ?? [])]) : undefined;
      cached = planEyePath(world, new Vector3(...from.position), new Vector3(...to.position), this.sweepRadius, {
        exemptSolidIds,
      });
      if (!cached.ok) {
        this.diagnose(`${this.zone.zoneId}: edge ${key} disabled (${cached.reason})`);
      }
      this.edgeCache.set(key, cached);
    }
    return cached;
  }

  private classicNode(): Result<CameraNodeTransform> {
    if (this.rigState !== "classic") return fail(`Stepping is only available in Classic mode (state: ${this.rigState}).`);
    const node = this.nodeId !== undefined ? this.nodes.get(this.nodeId) : undefined;
    return node ? ok(node) : fail("No active camera node.");
  }

  /** Facing-aware steps currently available from the active node. */
  availableSteps(): readonly { direction: StepDirection; port: Port; targetId: string }[] {
    const node = this.classicNode();
    const world = this.world;
    if (!node.ok || !world) return [];
    const out: { direction: StepDirection; port: Port; targetId: string }[] = [];
    for (const direction of ["forward", "back", "left", "right"] as const) {
      const selected = selectFacingNeighbor(node.value, this.currentPose, this.nodes, world, {
        direction,
        pathFor: (from, to) => this.edgePath(from, to),
        isNodeAvailable: (candidate) => this.usableNodes.has(candidate.nodeId),
      });
      if (selected.ok) out.push({ direction, port: selected.value.port, targetId: selected.value.targetId });
    }
    return out;
  }

  /** Call on a button rising edge, never once per render frame. */
  step(direction: StepDirection): Result<{ targetId: string }> {
    const node = this.classicNode();
    if (!node.ok) return node;
    const world = this.world;
    if (!world) return fail("Node glides are disabled: the zone has no compiled collision world.");
    const selected = selectFacingNeighbor(node.value, this.currentPose, this.nodes, world, {
      direction,
      pathFor: (from, to) => this.edgePath(from, to),
      isNodeAvailable: (candidate) => this.usableNodes.has(candidate.nodeId),
    });
    if (!selected.ok) return selected;
    return this.glideTo(world, selected.value.targetId, selected.value.path);
  }

  /** Glide along an existing authored neighbor edge of the active node. */
  goToNode(nodeId: string): Result<{ targetId: string }> {
    const node = this.classicNode();
    if (!node.ok) return node;
    const world = this.world;
    if (!world) return fail("Node glides are disabled: the zone has no compiled collision world.");
    if (!Object.values(node.value.neighbors).includes(nodeId)) {
      return fail(`"${nodeId}" is not an authored neighbor of "${node.value.nodeId}".`);
    }
    const target = this.nodes.get(nodeId);
    if (!target || !this.usableNodes.has(nodeId)) return fail(`Camera node "${nodeId}" is unavailable.`);
    const path = this.edgePath(node.value, target);
    if (!path.ok) return fail(`Edge ${node.value.nodeId}->${nodeId} is disabled: ${path.reason}`);
    return this.glideTo(world, nodeId, path.value);
  }

  private glideTo(world: CollisionWorld, targetId: string, path: SafePath): Result<{ targetId: string }> {
    const target = this.nodes.get(targetId);
    if (!target) return fail(`Unknown camera node "${targetId}".`);
    const snapshot: Pose = { eye: this.currentPose.eye.clone(), quaternion: this.currentPose.quaternion.clone() };
    const plan = planNodeGlide(world, snapshot, target, { radius: this.sweepRadius, path });
    if (!plan.ok) return this.refuse(plan.reason);
    this.startTransition(plan.value, "classic", "classic", () => {
      this.nodeId = targetId;
      this.pan = { yaw: 0, pitch: 0 };
      this.panGoal = { yaw: 0, pitch: 0 };
      // Arriving shows the node's authored shot; the sleuth turns from there.
      this.quarterTurns = 0;
      this.facingYaw = 0;
    });
    return ok({ targetId });
  }

  /**
   * Classic 90° turn (L1 / left edge = -1 turns left, R1 / right edge = +1 turns right).
   *
   * Each call rotates the node's facing a full quarter turn, all the way round the circle,
   * and recentres the free pan. The authored `panBounds` still limit free panning, now around
   * the current facing rather than only around the authored shot.
   *
   * This deliberately departs from spec §2 ("four-way turns obey the same bounds"). Under
   * that rule 37 hotspots — most room exits, one puzzle, one item and one clue — could not
   * be brought on screen from any camera node, which made Classic mode a dead end. No-op
   * outside Classic (L1/R1 cycle inventory in Free-Roam per docs/05).
   */
  turnQuarter(direction: -1 | 1): void {
    if (this.rigState !== "classic") return;
    const node = this.nodeId !== undefined ? this.nodes.get(this.nodeId) : undefined;
    if (!node) return;
    this.quarterTurns -= direction;
    this.panGoal = { yaw: 0, pitch: this.panGoal.pitch };
  }

  // --------------------------------------------------------------- inspection

  /**
   * Replace the close-up framing metadata (docs/12 section 2.5). The runtime calls this on
   * every zone load and seamless zone switch with the metas for that zone's hotspots; a
   * hotspot without an entry keeps the aim-only fallback.
   */
  setInspectionMeta(meta: Readonly<Record<string, InspectionMeta>>): void {
    this.inspectionMeta = meta;
  }

  /**
   * Reduce motion: finish the running transition now (a camera cut), committing exactly what
   * the glide would have committed on its last frame. No-op when no transition is running.
   */
  finishTransition(): void {
    const active = this.transition;
    if (!active || this.rigState !== "transition") return;
    active.elapsed = active.plan.duration;
    this.updateTransition(0);
  }

  beginInspection(hotspotId: string): Result<void> {
    if (this.rigState === "transition") return fail("A camera transition is in progress.");
    if (this.rigState === "inspect") return fail("Already inspecting.");
    const hotspot = this.zone.hotspots.find((h) => h.hotspotId === hotspotId);
    if (!hotspot) return fail(`Unknown hotspot "${hotspotId}" in ${this.zone.zoneId}.`);
    if (!this.isHotspotEligible(hotspot)) return fail(`Hotspot "${hotspotId}" is not currently eligible.`);

    const pose: Pose = { eye: this.currentPose.eye.clone(), quaternion: this.currentPose.quaternion.clone() };
    const saved: SavedNav = {
      mode: this.mode,
      nodeId: this.nodeId,
      pan: { ...this.pan },
      panGoal: { ...this.panGoal },
      quarterTurns: this.quarterTurns,
      body: this.body
        ? { feet: this.body.feet.clone(), velocity: new Vector3(), supportId: this.body.supportId }
        : undefined,
      look: { ...this.look },
      pose,
    };
    const camera = {
      fov: (this.viewport.fovYRadians * 180) / Math.PI,
      aspect: this.viewport.aspect,
      near: this.viewport.near,
    };
    let plan: TransitionPlan;
    if (this.world) {
      const planned = planInspection(this.world, pose, hotspot, this.inspectionMeta[hotspotId], camera, {
        radius: this.sweepRadius,
        exemptSolidIds: this.currentExemptions(),
      });
      if (!planned.ok) return this.refuse(planned.reason);
      plan = planned.value;
    } else {
      // No collision world: never dolly; hold the eye and keep the current view.
      plan = {
        from: pose,
        to: { eye: pose.eye.clone(), quaternion: pose.quaternion.clone() },
        path: { points: [pose.eye.clone(), pose.eye.clone()], length: 0, revision: -1 },
        duration: GLIDE_SECONDS,
        orientation: "horizon-slerp",
        destination: "inspect",
      };
    }
    // The physical capsule stays parked; only the eye rig moves.
    if (this.body) this.body = { feet: this.body.feet, velocity: new Vector3(), supportId: this.body.supportId };
    this.inspectTargetId = hotspotId;
    this.startTransition(plan, "inspect", this.mode, () => {
      this.inspection = { hotspotId, saved, path: plan.path };
    });
    return ok(undefined);
  }

  endInspection(): Result<void> {
    if (this.rigState === "transition" && this.transition?.target === "inspect") {
      this.pendingEndInspection = true;
      return ok(undefined);
    }
    const inspection = this.inspection;
    if (this.rigState !== "inspect" || !inspection) return fail("Not inspecting.");
    const { saved } = inspection;
    const from: Pose = { eye: this.currentPose.eye.clone(), quaternion: this.currentPose.quaternion.clone() };
    // The forward path was validated in this scene revision; its reverse covers the same swept volume.
    const reversed: SafePath = {
      points: [...inspection.path.points].reverse().map((p) => p.clone()),
      length: inspection.path.length,
      revision: inspection.path.revision,
    };
    const plan: TransitionPlan = {
      from,
      to: { eye: saved.pose.eye.clone(), quaternion: saved.pose.quaternion.clone() },
      path: reversed,
      duration: Math.max(GLIDE_SECONDS, reversed.length / 6),
      orientation: "horizon-slerp",
      destination: saved.mode,
    };
    this.inspection = undefined;
    this.startTransition(plan, saved.mode, saved.mode, () => {
      this.mode = saved.mode;
      this.nodeId = saved.nodeId;
      this.pan = { ...saved.pan };
      this.panGoal = { ...saved.panGoal };
      this.quarterTurns = saved.quarterTurns;
      this.facingYaw = saved.quarterTurns * (Math.PI / 2);
      this.body = saved.body;
      this.look = { ...saved.look };
      this.inspectTargetId = undefined;
      this.accumulator = 0;
      this.eyeOffsetY = 0;
      this.headBob = HEAD_BOB_REST;
    });
    return ok(undefined);
  }

  // ----------------------------------------------------------------- hotspots

  private hotspotDistance(hotspot: HotspotAnchor3D, speaker?: StandeeTarget): number {
    const [x, y, z] = speaker?.head ?? hotspot.position;
    const eye = this.currentPose.eye;
    const distance = Math.hypot(x - eye.x, y - eye.y, z - eye.z);
    const feet = this.rigState === "free" ? this.body?.feet : undefined;
    return feet ? Math.min(distance, Math.hypot(x - feet.x, z - feet.z)) : distance;
  }

  /** Shared by picking, focus, markers and the input handler. */
  canReachHotspot(hotspot: HotspotAnchor3D, speaker?: StandeeTarget): boolean {
    if ((this.rigState !== "classic" && this.rigState !== "free")
      || !this.zone.hotspots.includes(hotspot) || !this.isHotspotEligible(hotspot)) return false;
    const speakers = this.hotspotSpeakers?.(hotspot);
    const reachable = (target?: StandeeTarget) =>
      (this.rigState !== "free" || this.hotspotDistance(hotspot, target) <= hotspot.interactionRadiusMeters)
      && this.isHotspotVisible(hotspot, target);
    // A play-time tick can replace the staging cache between focus and Interact. Recheck
    // that character at their current post, never a different speaker of the same talk.
    if (speaker) {
      const current = speakers?.find(candidate => candidate.characterId === speaker.characterId);
      return current !== undefined && reachable(current);
    }
    return speakers?.length ? speakers.some(reachable) : reachable();
  }

  private isHotspotVisible(hotspot: HotspotAnchor3D, speaker?: StandeeTarget): boolean {
    return this.hasHotspotSightLine(hotspot, speaker?.head, speaker)
      || (this.rigState === "classic" && !hotspot.facing
        && this.classicSightLineFallbacks.has(hotspot.hotspotId));
  }

  /** Also used by the story-gated character prompt, which must respect the same sight line. */
  hasHotspotSightLine(hotspot: HotspotAnchor3D, aim = this.hotspotAim(hotspot), speaker?: StandeeTarget): boolean {
    const eye = this.currentPose.eye;
    if (!this.sightEye.equals(eye)) {
      this.sightCache.clear();
      this.sightEye.copy(eye);
    }
    const target = speaker?.sightPoint ? speaker.sightPoint(eye) : aim;
    if (!target) return false;
    const cached = this.sightCache.get(hotspot);
    if (cached && cached.aim[0] === target[0] && cached.aim[1] === target[1] && cached.aim[2] === target[2]) {
      return cached.clear;
    }
    const clear = isOnHotspotFront(hotspot, eye)
      && (!this.world || hasLineOfSight(this.world, eye, this.sightTarget.set(...target), {
        allowEmbeddedTarget: target === hotspot.position && !hotspot.facing,
        // An aperture is the exact front plane, not a prop surface with overlap tolerance.
        targetMargin: speaker?.sightPoint ? 0 : undefined,
      }));
    this.sightCache.set(hotspot, { aim: target, clear });
    return clear;
  }

  /** Free-Roam reach, including exits just outside the view. */
  nearbyHotspots(): readonly NearbyHotspot[] {
    return this.collectHotspots(false);
  }

  /** Classic uses screen reach. In Free-Roam even the shimmer preview uses arm's reach. */
  visibleHotspots(): readonly NearbyHotspot[] {
    return this.collectHotspots(true);
  }

  private collectHotspots(visibleOnly: boolean): readonly NearbyHotspot[] {
    const eye = this.currentPose.eye;
    const inverse = this.hotspotViewRotation.copy(this.currentPose.quaternion).invert();
    const tanV = Math.tan(this.viewport.fovYRadians / 2);
    const tanH = tanV * this.viewport.aspect;
    const entries: NearbyHotspot[] = [];
    const collect = (hotspot: HotspotAnchor3D, speaker?: StandeeTarget) => {
      const distance = this.hotspotDistance(hotspot, speaker);
      if ((!visibleOnly || this.rigState === "free") && distance > hotspot.interactionRadiusMeters) return;
      if (!this.isHotspotEligible(hotspot)) return;
      const aim = speaker?.head ?? this.hotspotAim(hotspot);
      const local = this.hotspotView.set(...aim).sub(eye).applyQuaternion(inverse);
      const depth = -local.z;
      const inView = depth > this.viewport.near
        && Math.abs(local.x) <= depth * tanH && Math.abs(local.y) <= depth * tanV;
      if (visibleOnly && !inView) return;
      if (!this.isHotspotVisible(hotspot, speaker)) return;
      entries.push({ hotspot, distance, inView, speaker });
    };
    for (const hotspot of this.zone.hotspots) {
      const speakers = this.hotspotSpeakers?.(hotspot);
      if (speakers?.length) {
        for (const speaker of speakers) collect(hotspot, speaker);
      } else collect(hotspot);
    }
    return entries.sort((a, b) => a.distance - b.distance || a.hotspot.hotspotId.localeCompare(b.hotspot.hotspotId));
  }

  get classicSightLineFallbackHotspotIds(): readonly string[] {
    return [...this.classicSightLineFallbacks];
  }

  // ------------------------------------------------------ snapshots and input

  /** Stable navigation state. Mid-transition or mid-inspection it reports the state to return to. */
  snapshot(): NavSnapshot {
    const saved = this.inspection?.saved;
    const mode = saved?.mode ?? this.mode;
    const body = saved ? saved.body : this.body;
    const stableLook = mode === "free"
      ? (saved?.look ?? this.look)
      : lookFromQuaternion(saved?.pose.quaternion ?? this.currentPose.quaternion, 0);
    const pan = saved?.panGoal ?? this.panGoal;
    return {
      zoneId: this.zone.zoneId,
      mode,
      nodeId: saved ? saved.nodeId : this.nodeId,
      pan: { yaw: pan.yaw, pitch: pan.pitch },
      quarterTurns: mode === "classic" ? (saved?.quarterTurns ?? this.quarterTurns) : 0,
      feet: mode === "free" && body ? [body.feet.x, body.feet.y, body.feet.z] : undefined,
      yaw: stableLook.yaw,
      pitch: stableLook.pitch,
    };
  }

  /** Restores a snapshot of the CURRENT zone (load the zone first). Validates before mutating anything. */
  restore(snapshot: NavSnapshot): Result<void> {
    if (snapshot.zoneId !== this.zone.zoneId) {
      return fail(`Snapshot belongs to "${snapshot.zoneId}", not "${this.zone.zoneId}"; load that zone first.`);
    }
    if (![snapshot.yaw, snapshot.pitch, snapshot.pan.yaw, snapshot.pan.pitch].every((v) => Number.isFinite(v))) {
      return fail("Snapshot contains non-finite angles.");
    }
    if (snapshot.mode === "free") {
      const world = this.world;
      if (!world || !snapshot.feet || !snapshot.feet.every((v) => Number.isFinite(v))) {
        return fail("Free-Roam snapshot cannot be restored: no collision world or no feet position.");
      }
      const original = new Vector3(...snapshot.feet);
      const support = isFeetValid(world, original, this.capsule)
        ? findSupport(world, original.x, original.y, original.z, this.capsule)
        : undefined;
      let feet = original;
      let supportId = support?.id;
      if (supportId === undefined) {
        // The saved pose is no longer valid: use the global placement query, never an unchecked pose.
        const placed = nearestSafeFeet(
          world,
          original.clone().add(new Vector3(0, this.capsule.eyeHeight, 0)),
          this.capsule,
        );
        if (!placed.ok) return fail(`Free-Roam snapshot has no valid capsule placement: ${placed.reason}`);
        feet = placed.value.feet;
        supportId = placed.value.supportId;
      }
      this.cancelActivity();
      this.body = { feet, velocity: new Vector3(), supportId };
      this.look = { yaw: snapshot.yaw, pitch: Math.min(MAX_PITCH, Math.max(-MAX_PITCH, snapshot.pitch)) };
      this.mode = "free";
      this.rigState = "free";
    } else {
      if (snapshot.nodeId === undefined || !this.usableNodes.has(snapshot.nodeId)) {
        return fail(`Classic snapshot node "${String(snapshot.nodeId)}" is missing or unusable.`);
      }
      const node = this.nodes.get(snapshot.nodeId)!;
      this.cancelActivity();
      this.nodeId = snapshot.nodeId;
      this.pan = this.clampPan(node, snapshot.pan);
      this.panGoal = { ...this.pan };
      this.quarterTurns = Number.isFinite(snapshot.quarterTurns) ? Math.round(snapshot.quarterTurns ?? 0) : 0;
      this.facingYaw = this.quarterTurns * (Math.PI / 2);
      this.body = undefined;
      this.mode = "classic";
      this.rigState = "classic";
    }
    this.refreshPose();
    this.emit();
    return ok(undefined);
  }

  private cancelActivity(): void {
    this.transition = undefined;
    this.pendingMode = undefined;
    this.pendingEndInspection = false;
    this.inspection = undefined;
    this.inspectTargetId = undefined;
    this.accumulator = 0;
    this.eyeOffsetY = 0;
    this.headBob = HEAD_BOB_REST;
  }

  /** Focus loss / hidden tab: drop velocity and the tick accumulator so no hidden time is integrated. */
  clearInput(): void {
    this.accumulator = 0;
    if (this.body) {
      this.body = { feet: this.body.feet, velocity: new Vector3(), supportId: this.body.supportId };
    }
  }

  /**
   * Visual head bob on/off (reduce motion, cinematics). Turning it off fades the bob out over a
   * fraction of a second instead of snapping; the stride clock and footfalls keep running.
   */
  setHeadBobEnabled(enabled: boolean): void {
    this.headBobEnabled = enabled;
  }

  /** Current stride phase / bob envelope (read-only; for HUD, audio and tests). */
  get headBobState(): HeadBobState { return this.headBob; }

  /** Footfalls in Free-Roam, one per step on the head-bob stride clock. */
  onFootstep(listener: (event: FootstepEvent) => void): () => void {
    this.footstepListeners.add(listener);
    return () => { this.footstepListeners.delete(listener); };
  }

  /** Fires on state, node, mode and zone changes — not every frame. */
  onChange(listener: (controller: DualNavController) => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  private emit(): void {
    for (const listener of [...this.listeners]) listener(this);
  }

  private diagnose(message: string): void {
    if (!this.diagnosticList.includes(message)) this.diagnosticList.push(message);
  }
}
