import { Vector3 } from "three";
import { createStore } from "zustand/vanilla";
import type { CapsuleState, CollisionWorld, NavigationGeometry, Result } from "../../engine/collision/types.js";
import type { WalkBoundsDefinition } from "../../scenes/types.js";
import { initialOpenDoors, levelNavigation } from "../navigation.js";
import { computeLevelVisibility } from "../chunks.js";
import type { GraphicsQualityId, ZoneGraphicsBudget } from "../../contracts/graphics.js";
import type { AdoptedLevel, LevelDoor, TierId, Vec3 } from "../types.js";
import { doorPromptStore, levelSession, type LevelSessionState } from "./session.js";
import { ZoneTracker, ZONE_CHANGE_DEBOUNCE_MS } from "./zone-tracker.js";

/**
 * Runtime glue for one continuous level (spec §5 rules 1, 2, 3, 7): zone tracking with the
 * 150 ms debounce and refusal push-back, door state / animation / collision recompile, the
 * "Open" prompt labels and hotspot highlight targets. Pure TS: the game runtime drives it with
 * the real store as the authority, the dev entry and tests with synthetic ones.
 */

export const DOOR_ANIMATION_SECONDS = 0.6;

/**
 * Doors the story holds shut right now (the Fort Point magazine grate while the trap holds):
 * a held door closes, its solid stays in the collision world (Free-Roam bodies and Classic
 * glides are both stopped by it), walking up to it does not open it, and it reopens on its
 * own once released if it starts open. Written by the game store from story state
 * (`FORT_STORY_DOORS` in src/data/finds/fort-point.ts), read by every level driver.
 */
export const storyShutDoorStore = createStore<{ readonly doorIds: readonly string[] }>(() => ({ doorIds: [] }));
export const DOOR_PROMPT_LABEL = "Open";
/** Walking this close to a decorative door swings it open. */
export const DECORATIVE_DOOR_REACH = 1.2;

/** Who decides whether a zone may be entered, and how a change is committed. */
export interface LevelZoneAuthority<Z extends string> {
  /**
   * May the player enter `zoneId` now? `viaHotspotId` is the legacy transition hotspot on the
   * player's side of the door: its authored condition gates the door like it gated the hotspot.
   */
  canEnter(zoneId: Z, viaHotspotId?: string): boolean;
  /** Commit a seamless zone change (no fade, no respawn). False when refused. */
  enterSeamless(zoneId: Z): boolean;
  /** Has the player been in this zone before (doors to it auto-open on load)? */
  hasVisited(zoneId: Z): boolean;
  /** The existing "blocked" feedback for a refused transition. */
  blocked(zoneId: Z): void;
  /** Door started opening (sound). */
  doorOpened?(door: LevelDoor<Z>, position: Vec3): void;
}

/** The subset of `DualNavController` the driver needs. */
export interface LevelNavHost {
  readonly state: "classic" | "free" | "transition" | "inspect";
  readonly capsuleState: CapsuleState | undefined;
  setNavigation(bounds: WalkBoundsDefinition, geometry: NavigationGeometry): Result<CollisionWorld>;
  placeFeet(feet: Vector3): Result<void>;
}

interface DoorRuntime<Z extends string> {
  readonly door: LevelDoor<Z>;
  /** Target state. */
  open: boolean;
  /** Animated amount, 0 shut .. 1 open. */
  amount: number;
  /** Collision currently treats the door as open (solid removed). */
  solidRemoved: boolean;
}

export interface LevelDriverOptions {
  readonly debounceMs?: number;
  /** Tier budget for the current zone (door peeks never exceed it). */
  readonly budgetFor?: (zoneId: string, tier: TierId) => ZoneGraphicsBudget["tiers"][TierId] | undefined;
}

/** What the camera sees from, for chunk visibility. */
export interface LevelView {
  readonly tier: TierId;
  readonly quality?: GraphicsQualityId;
  readonly eye: Vec3;
}

export type DoorInteraction<Z extends string> =
  | { readonly kind: "opening"; readonly doorId: string }
  | { readonly kind: "blocked"; readonly doorId: string }
  | { readonly kind: "busy"; readonly doorId: string }
  /** Door already open: Classic crosses into `zoneId`; Free-Roam simply walks through. */
  | { readonly kind: "open"; readonly doorId: string; readonly zoneId: Z };

export class LevelDriver<Z extends string> {
  readonly level: AdoptedLevel<Z>;
  private readonly doors = new Map<string, DoorRuntime<Z>>();
  private readonly tracker: ZoneTracker<Z>;
  private readonly hotspotTarget = new Map<string, Z>();
  private zoneId: Z;
  private expected: Z | undefined;
  private focusHotspotId: string | undefined;
  private pushBacks = 0;
  private readonly options: LevelDriverOptions;
  private tier: TierId = "laptop";
  private visibilityKey = "";
  /** Doors currently held shut by the story, and the store value last applied. */
  private readonly storyHeld = new Set<string>();
  private heldIds: readonly string[] | undefined;

  constructor(
    level: AdoptedLevel<Z>,
    private readonly nav: LevelNavHost,
    private readonly authority: LevelZoneAuthority<Z>,
    initialZoneId: Z,
    options: LevelDriverOptions | number = {},
  ) {
    const opts: LevelDriverOptions = typeof options === "number" ? { debounceMs: options } : options;
    this.options = opts;
    this.level = level;
    this.zoneId = initialZoneId;
    this.tracker = new ZoneTracker(level.markers, opts.debounceMs ?? ZONE_CHANGE_DEBOUNCE_MS);
    const startsOpen = initialOpenDoors(level.markers);
    for (const door of level.markers.doors) {
      const open = startsOpen.has(door.doorId);
      this.doors.set(door.doorId, { door, open, amount: open ? 1 : 0, solidRemoved: open });
    }
    for (const zoneId of level.zoneIds) {
      for (const hotspot of level.modules[zoneId].hotspots) {
        if (hotspot.target.kind === "transition" && level.doorByHotspot[hotspot.hotspotId]) {
          this.hotspotTarget.set(hotspot.hotspotId, hotspot.target.targetZoneId);
        }
      }
    }
    this.enter(initialZoneId);
  }

  get levelId(): string { return this.level.levelId; }
  get currentZoneId(): Z { return this.zoneId; }
  /** Refusal push-backs so far (diagnostics / tests). */
  get pushBackCount(): number { return this.pushBacks; }

  private get session() { return levelSession(this.level.levelId); }

  /**
   * The zone was (re)loaded the ordinary way (game start, save restore, teleport): adopt it,
   * re-derive door state from the authority, and push the current door state into collision.
   */
  enter(zoneId: Z): void {
    this.zoneId = zoneId;
    this.expected = undefined;
    this.tracker.reset();
    for (const runtime of this.doors.values()) {
      const { door } = runtime;
      if (runtime.open) continue;
      const story = door.fromZoneId !== door.toZoneId;
      const reopen = story
        && this.authority.canEnter(door.toZoneId, this.sideHotspot(door, door.fromZoneId))
        && this.authority.canEnter(door.fromZoneId, this.sideHotspot(door, door.toZoneId))
        && this.authority.hasVisited(door.fromZoneId) && this.authority.hasVisited(door.toZoneId);
      if (reopen) {
        runtime.open = true;
        runtime.amount = 1;
        runtime.solidRemoved = true;
      }
    }
    // A save or rewind may land inside a trap (or just out of one): settle held doors at once.
    this.heldIds = undefined;
    this.holdStoryDoors(true);
    this.syncCollision(true);
    this.publish();
  }

  /** Is this door held shut by the story right now? */
  isStoryHeld(doorId: string): boolean {
    return this.storyHeld.has(doorId);
  }

  /**
   * Apply `storyShutDoorStore`: shut held doors (the solid returns at once, the animation runs on)
   * and reopen released doors that start open. `immediate` also snaps held doors visually shut.
   * Returns whether the collision world needs recompiling.
   */
  private holdStoryDoors(immediate: boolean): boolean {
    const ids = storyShutDoorStore.getState().doorIds;
    if (ids === this.heldIds) return false;
    this.heldIds = ids;
    let collision = false;
    for (const runtime of this.doors.values()) {
      const { doorId, startsOpen } = runtime.door;
      if (ids.includes(doorId)) {
        this.storyHeld.add(doorId);
        runtime.open = false;
        if (immediate) runtime.amount = 0;
        if (runtime.solidRemoved) {
          runtime.solidRemoved = false;
          collision = true;
        }
      } else if (this.storyHeld.delete(doorId) && startsOpen === true) {
        runtime.open = true;
      }
    }
    return collision;
  }

  /** Seamless change committed by the authority: true when the engine should NOT respawn. */
  consumeSeamless(zoneId: Z): boolean {
    if (this.expected !== zoneId) return false;
    this.expected = undefined;
    this.zoneId = zoneId;
    this.publish();
    return true;
  }

  /** Announce a seamless change the caller is about to commit (Classic door crossing). */
  expectSeamless(zoneId: Z): void {
    this.expected = zoneId;
  }

  /** The door's transition hotspot on `zoneId`'s side, if any. */
  private sideHotspot(door: LevelDoor<Z>, zoneId: Z): string | undefined {
    for (const [hotspotId, doorId] of Object.entries(this.level.doorByHotspot)) {
      if (doorId === door.doorId && this.level.hotspotZone[hotspotId] === zoneId) return hotspotId;
    }
    return undefined;
  }

  /** Graphics tier changed: Mobile drops the solids of Laptop-only decor. */
  setTier(tier: TierId): void {
    if (tier === this.tier) return;
    const before = this.omittedSolids();
    this.tier = tier;
    if (this.omittedSolids() !== before) this.syncCollision(false);
  }

  private omittedSolids(): readonly string[] | undefined {
    return this.tier === "mobile" ? this.level.visibility.mobileOmitSolids : undefined;
  }

  /** Per displayed frame. `freeRoam` = the world is live and the rig walks (not Classic). */
  frame(dtSeconds: number, nowMs: number, freeRoam: boolean, view?: LevelView): void {
    if (view) this.setTier(view.tier);
    if (this.holdStoryDoors(false)) this.syncCollision(false);
    this.animateDoors(dtSeconds);
    this.publishLabels();
    if (view) this.publishVisibility(view);
    if (!freeRoam || this.nav.state !== "free") return;
    const body = this.nav.capsuleState;
    if (!body) return;
    const feet: Vec3 = [body.feet.x, body.feet.y, body.feet.z];
    this.openNearbyDecorativeDoors(feet);
    const next = this.tracker.update(nowMs, feet, this.zoneId);
    if (next === undefined || next === this.zoneId) return;
    this.expected = next;
    if (this.authority.enterSeamless(next)) {
      // The authority may apply synchronously; the engine confirms through consumeSeamless.
      return;
    }
    this.expected = undefined;
    this.pushBack();
  }

  private pushBack(): void {
    this.pushBacks += 1;
    const target = this.tracker.lastValid(this.zoneId)
      ?? this.level.markers.zones.find((zone) => zone.zoneId === this.zoneId)?.spawn.position;
    this.tracker.reset();
    if (target) this.nav.placeFeet(new Vector3(target[0], target[1], target[2]));
  }

  // ------------------------------------------------------------------ doors

  /** Door driving this hotspot, if any. */
  doorForHotspot(hotspotId: string): LevelDoor<Z> | undefined {
    const doorId = this.level.doorByHotspot[hotspotId];
    return doorId ? this.doors.get(doorId)?.door : undefined;
  }

  isDoorOpen(doorId: string): boolean {
    return this.doors.get(doorId)?.open === true;
  }

  doorAmount(doorId: string): number {
    return this.doors.get(doorId)?.amount ?? 0;
  }

  /** Interact on a hotspot. Undefined when the hotspot is not door-driven (ordinary flow). */
  interact(hotspotId: string): DoorInteraction<Z> | undefined {
    const doorId = this.level.doorByHotspot[hotspotId];
    const runtime = doorId ? this.doors.get(doorId) : undefined;
    const target = this.hotspotTarget.get(hotspotId);
    if (!runtime || !doorId || target === undefined) return undefined;
    if (this.storyHeld.has(doorId)) {
      this.authority.blocked(target);
      return { kind: "blocked", doorId };
    }
    if (runtime.open) {
      return runtime.amount >= 1 ? { kind: "open", doorId, zoneId: target } : { kind: "busy", doorId };
    }
    if (!this.authority.canEnter(target, hotspotId)) {
      this.authority.blocked(target);
      return { kind: "blocked", doorId };
    }
    this.openDoor(runtime);
    return { kind: "opening", doorId };
  }

  /** Open a door directly (tests, dev tools). */
  open(doorId: string): boolean {
    const runtime = this.doors.get(doorId);
    if (!runtime || runtime.open || this.storyHeld.has(doorId)) return false;
    this.openDoor(runtime);
    return true;
  }

  private openDoor(runtime: DoorRuntime<Z>): void {
    runtime.open = true;
    const solid = this.level.markers.nav.solids.find((entry) => entry.id === runtime.door.solidId);
    const centre: Vec3 = solid
      ? [(solid.min[0] + solid.max[0]) / 2, (solid.min[1] + solid.max[1]) / 2, (solid.min[2] + solid.max[2]) / 2]
      : [0, 0, 0];
    this.authority.doorOpened?.(runtime.door, centre);
    this.publish();
  }

  /**
   * Decorative doors (same zone on both sides, no transition hotspot, e.g. the front door) have
   * nothing to click: they swing open when the player walks up to them and stay open.
   */
  private openNearbyDecorativeDoors(feet: Vec3): void {
    for (const runtime of this.doors.values()) {
      const { door } = runtime;
      if (runtime.open || door.fromZoneId !== door.toZoneId || door.transitionHotspotId !== undefined) continue;
      if (this.storyHeld.has(door.doorId)) continue;
      const solid = this.level.markers.nav.solids.find((entry) => entry.id === door.solidId);
      if (!solid) continue;
      const cx = Math.min(solid.max[0], Math.max(solid.min[0], feet[0]));
      const cz = Math.min(solid.max[2], Math.max(solid.min[2], feet[2]));
      if (Math.hypot(cx - feet[0], cz - feet[2]) <= DECORATIVE_DOOR_REACH && Math.abs(solid.min[1] - feet[1]) < 1) {
        this.openDoor(runtime);
      }
    }
  }

  /** Finish every running door animation immediately (tests, reduced motion). */
  settleDoors(): void {
    this.animateDoors(DOOR_ANIMATION_SECONDS * 2);
  }

  private animateDoors(dt: number): void {
    let changed = false;
    let collision = false;
    const rate = dt / DOOR_ANIMATION_SECONDS;
    for (const runtime of this.doors.values()) {
      const goal = runtime.open ? 1 : 0;
      if (runtime.amount !== goal) {
        runtime.amount = goal > runtime.amount ? Math.min(goal, runtime.amount + rate) : Math.max(goal, runtime.amount - rate);
        changed = true;
      }
      const removed = runtime.open && runtime.amount >= 1;
      if (removed !== runtime.solidRemoved) {
        runtime.solidRemoved = removed;
        collision = true;
      }
    }
    if (collision) this.syncCollision(false);
    if (changed || collision) this.publish();
  }

  private openSet(): ReadonlySet<string> {
    return new Set([...this.doors.values()].filter((runtime) => runtime.solidRemoved).map((runtime) => runtime.door.doorId));
  }

  /** Recompile the level collision world for the current door state (new revision). */
  private syncCollision(onlyIfDifferent: boolean): void {
    const open = this.openSet();
    if (onlyIfDifferent) {
      const initial = initialOpenDoors(this.level.markers);
      if (open.size === initial.size && [...open].every((id) => initial.has(id))) return;
    }
    const spawn = this.level.markers.zones.find((zone) => zone.zoneId === this.zoneId)?.spawn.position ?? [0, 0, 0];
    const nav = levelNavigation(this.level.markers, spawn, open, this.omittedSolids());
    this.nav.setNavigation(nav.bounds, nav.geometry);
  }

  // ------------------------------------------------------------ hotspots & UI

  /** Open-door transitions are walked through in Free-Roam, never clicked. */
  hidesHotspot(hotspotId: string, navMode: "classic" | "free"): boolean {
    const door = this.doorForHotspot(hotspotId);
    if (!door) return false;
    const runtime = this.doors.get(door.doorId)!;
    if (runtime.open && runtime.amount < 1) return true;
    return runtime.open && navMode === "free";
  }

  /** The hotspot the reticle / cursor targets now (drives highlight pulses). */
  setFocus(hotspotId: string | undefined): void {
    if (hotspotId === this.focusHotspotId) return;
    this.focusHotspotId = hotspotId;
    const nodes = hotspotId ? this.level.highlightNodes[hotspotId] ?? [] : [];
    const session = this.session;
    if (session.getState().highlightNodes !== nodes) session.setState({ highlightNodes: nodes });
  }

  /** Prompt verb override for a hotspot ("Open" for a shut, enterable door). */
  promptLabel(hotspotId: string): string | undefined {
    return doorPromptStore.getState().labels[hotspotId];
  }

  private publish(): void {
    const doorOpen: Record<string, number> = {};
    for (const [doorId, runtime] of this.doors) doorOpen[doorId] = runtime.amount;
    const patch: Partial<LevelSessionState> = { zoneId: this.zoneId, doorOpen };
    this.session.setState(patch);
    this.publishLabels();
  }

  /** Story state can change under a shut door at any time, so labels are re-derived cheaply. */
  private publishLabels(): void {
    const labels: Record<string, string> = {};
    let key = "";
    for (const [hotspotId, target] of this.hotspotTarget) {
      const door = this.doorForHotspot(hotspotId);
      if (door && !this.doors.get(door.doorId)!.open && this.authority.canEnter(target, hotspotId)) {
        labels[hotspotId] = DOOR_PROMPT_LABEL;
        key += `${hotspotId};`;
      }
    }
    if (key === this.labelKey) return;
    this.labelKey = key;
    doorPromptStore.setState({ labels });
  }

  private labelKey: string | undefined;

  /** Live chunk / props visibility for LevelScene (published only when it changes). */
  private publishVisibility(view: LevelView): void {
    const doorOpen: Record<string, number> = {};
    for (const [doorId, runtime] of this.doors) doorOpen[doorId] = runtime.amount;
    const level = this.level;
    const visibility = computeLevelVisibility({
      markers: level.markers,
      config: level.visibility,
      zoneId: this.zoneId,
      tier: view.tier,
      ...(view.quality !== undefined ? { quality: view.quality } : {}),
      eye: view.eye,
      doorOpen,
      ...(this.options.budgetFor?.(this.zoneId, view.tier) ? { budget: this.options.budgetFor(this.zoneId, view.tier)! } : {}),
      propsGpuFor: (zoneId) => level.legacy[zoneId]?.propsGpu,
    });
    const chunks = [...visibility.chunks].sort();
    const props = [...visibility.propsZones].sort();
    const key = `${view.quality ?? view.tier}|${chunks.join(",")}|${props.join(",")}`;
    if (key === this.visibilityKey) return;
    this.visibilityKey = key;
    this.session.setState({ visibleChunks: chunks, propsZones: props });
  }

  /** Detach UI state (level unloaded). */
  dispose(): void {
    this.labelKey = undefined;
    this.visibilityKey = "";
    this.session.setState({ visibleChunks: null, propsZones: null });
    doorPromptStore.setState({ labels: {} });
    this.session.setState({ highlightNodes: [] });
  }
}
