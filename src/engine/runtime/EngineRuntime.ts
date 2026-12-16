import { STANDEE_CAPS } from "../../art/standees-manifest.js";
import { STANDEE_TRIANGLES_PER_FIGURE } from "../../scenes/standee-material.js";
import type { PerspectiveCamera } from "three";
import type { GraphicsQualityId, GraphicsTierId } from "../../contracts/graphics.js";
import type { PuzzleId } from "../../contracts/puzzles.js";
import type { ZoneId } from "../../contracts/zones.js";
import { adoptedLevelForZone, ZONE_SCENES } from "../../scenes/index.js";
import {
  STANDEE_BODY_WIDTH_FRACTION,
  standeeTargets,
  type StandeeTarget,
} from "../../scenes/CharacterStandees.js";
import type { HotspotAnchor3D } from "../../scenes/types.js";
import { LevelDriver, type LevelZoneAuthority } from "../../levels/runtime/level-driver.js";
import { migrateLevelPose, tagLevelPose } from "../../levels/pose-space.js";
import type { Vec3 } from "../../levels/types.js";
import {
  STORY_INDEX,
  canEnterZone,
  conditionMet,
  gameStore,
  hotspotVerb,
  hudVisibilityStore,
  isHotspotEligible,
  settingsStore,
  shimmerHotspots,
  type EngineStepDirection,
  type GameState,
  type GameStore,
} from "../../state/index.js";
import {
  activateHudFocus,
  clickHudAction,
  hudCursorTargets,
  moveHudFocus,
  sleuthCursorStore,
  type FocusDirection,
  type HudCursorTarget,
} from "../../ui/focus-nav.js";
import type { ClassicCursorId } from "../../ui/theme/cursors.js";
import {
  anchorForHotspot,
  deviceFaceCorners,
  firstAnchorInZone,
  metasForZone,
  projectDeviceRect,
  type ResolvedDeviceAnchor,
} from "../../puzzles/presentation/inspection-meta.js";
import {
  PRESENTATION_IDLE,
  holdsCloseUp,
  isHeldPhase,
  stepPresentation,
  withDeviceRect,
  type PresentationState,
} from "../../puzzles/presentation/machine.js";
import { presentationStore, publishPresentation } from "../../puzzles/presentation/store.js";
import { getSoundEngine } from "../../ui/audio.js";
import { blockedTalkRefusal, interactionHint } from "../../ui/interaction-hints.js";
import {
  DualNavController,
  type FootstepEvent,
  type NearbyHotspot,
  type NavFrameInput,
  type NavSnapshot,
  type NavZone,
} from "../camera/index.js";
import {
  PerformanceGovernor,
  loadZoneGraphicsBudgets,
  predictTierTrianglesPerSecond,
} from "../graphics/index.js";
import {
  GAME_ACTIONS,
  HAPTIC_PATTERNS,
  InputManager,
  TOUCH_STICK_RADIUS_PX,
  projectHotspot,
  projectPointUnclipped,
  publishReticle,
  updateMagneticCursor,
  type CanvasRect,
  type CursorState,
  type GameAction,
  type HapticPatternId,
  type InputContext,
  type InputFrame,
} from "../input/index.js";

/**
 * Engine runtime: the one place where the camera rig, the tri-platform input layer, the GPU
 * governor and the game store meet. It is deliberately not a React component — the R3F
 * viewport calls `frame()` once per displayed frame and copies `controller.pose` onto the real
 * camera — so the whole input → navigation → story loop also runs headless in tests.
 */

export type ViewportCursor = ClassicCursorId | "free_look";

export interface HotspotMarker {
  readonly hotspotId: string;
  /** Canvas-relative CSS pixels. */
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  readonly kind: "nearby" | "focus" | "shimmer" | "objective";
}

/** The DOM side of controller navigation, injectable so the runtime runs without a document. */
export interface HudInputAdapter {
  moveFocus(direction: FocusDirection): boolean;
  activate(): boolean;
  clickAction(action: string): boolean;
  cursorTargets(): readonly HudCursorTarget[];
}

const DOM_HUD_ADAPTER: HudInputAdapter = {
  moveFocus: (direction) => (typeof document === "undefined" ? false : moveHudFocus(direction)),
  activate: () => (typeof document === "undefined" ? false : activateHudFocus()),
  clickAction: (action) => (typeof document === "undefined" ? false : clickHudAction(action)),
  cursorTargets: () => (typeof document === "undefined" ? [] : hudCursorTargets()),
};

export interface EngineRuntimeOptions {
  readonly store?: GameStore;
  readonly input?: InputManager;
  readonly governor?: PerformanceGovernor;
  readonly hud?: HudInputAdapter;
  readonly initialTier?: GraphicsQualityId;
  readonly deviceDpr?: number;
  readonly viewportPixels?: number;
  /** Called a few times a second with the listener pose, for positional audio. */
  readonly onPose?: (
    eye: readonly [number, number, number],
    forward: readonly [number, number, number],
  ) => void;
  /**
   * Called on every Free-Roam footfall (stride clock shared with the head bob). Defaults to the
   * procedural player step on the app's sound engine; tests inject a spy.
   */
  readonly onFootstep?: (event: FootstepEvent) => void;
}

export interface FrameView {
  /** Omitted when nothing is being rendered (title screen, tests): no screen-space picking. */
  readonly camera?: PerspectiveCamera;
  readonly rect: CanvasRect;
}

const IDLE_INPUT: NavFrameInput = {
  walk: { forward: 0, strafe: 0 },
  brisk: false,
  lookDelta: { yaw: 0, pitch: 0 },
};

// Dead-zoned HUD axes: roughly 60% raw stick travel to engage, 35% to release.
const HUD_STICK_PRESS = 0.4;
const HUD_STICK_RELEASE = 0.12;

const DPAD_DIRECTIONS: Partial<Record<GameAction, FocusDirection>> = {
  dpad_up: "up",
  dpad_down: "down",
  dpad_left: "left",
  dpad_right: "right",
};

const STEP_ACTIONS: Partial<Record<GameAction, EngineStepDirection>> = {
  step_forward: "forward",
  step_back: "back",
  step_left: "left",
  step_right: "right",
};

/** Pointer-locked aim: how far (as a fraction of the shorter viewport side) from the centre a
 * hotspot may sit and still be targeted by the reticle. */
const RETICLE_PICK_FRACTION = 0.09;
const RETICLE_PICK_MIN_PX = 36;
/** A gated character further than this from the eye says nothing about why (just scenery). */
const BLOCKED_TALK_RANGE_METERS = 3.2;

function defaultFootstep(event: FootstepEvent): void {
  if (typeof window === "undefined") return;
  try {
    getSoundEngine().playPlayerStep(event.index);
  } catch {
    // Footsteps are flavour; a missing audio graph must never interrupt play.
  }
}

/** Browsers driven by automation (WebDriver / CDP test harnesses) keep click-and-drag look:
 * a captured mouse would swallow every scripted click on the HUD. */
function automatedBrowser(): boolean {
  const nav = (globalThis as { navigator?: { webdriver?: boolean } }).navigator;
  return nav?.webdriver === true;
}

const SHIMMER_MS = 3200;
const EDGE_TURN_FRACTION = 0.12;
const PLAY_TIME_TICK_SECONDS = 5;

/** Tier A push-in target (docs/12 section 2.4): the device the camera is heading for. */
interface PushTarget {
  readonly anchor: ResolvedDeviceAnchor | undefined;
  /** The rig still has to (re)start its inspection on `anchor` once it is back at rest. */
  reaim: boolean;
  /** No push-in will happen (no device in this zone, or the rig refused): settle at once. */
  skip: boolean;
}

function navZoneFor(zoneId: ZoneId): NavZone {
  const scene = ZONE_SCENES[zoneId];
  if (scene) return scene;
  // Every canonical zone is registered; an unauthored slot degrades to an empty room.
  return {
    zoneId,
    cameraNodes: [],
    walkBounds: { spawn: [0, 0, 0], floors: [], obstacles: [] },
    hotspots: [],
  };
}

export class EngineRuntime {
  readonly store: GameStore;
  readonly input: InputManager;
  readonly governor: PerformanceGovernor;
  readonly controller: DualNavController;

  /** What the mouse cursor should look like over the viewport this frame. */
  cursor: ViewportCursor = "magnifier";
  /** Screen-space hotspot markers for the viewport's DOM overlay (rebuilt every frame). */
  markers: readonly HotspotMarker[] = [];
  /** The hotspot a press of Interact would act on right now. */
  get focusedHotspot(): HotspotAnchor3D | undefined { return this.focused?.hotspot; }
  private focused: NearbyHotspot | undefined;
  /** True while the close-up inspection rig owns the camera (background shadows frozen). */
  inspecting = false;

  private readonly hud: HudInputAdapter;
  private readonly onPose: EngineRuntimeOptions["onPose"];
  private readonly unsubscribers: (() => void)[] = [];
  private detachInput: (() => void) | undefined;
  private zoneId: ZoneId;
  private pendingRestore: NavSnapshot | undefined;
  private freeRoamAvailable = true;
  private shimmerPulse: number;
  private shimmerUntilMs = 0;
  private frameCount = 0;
  private cachedSteps: readonly EngineStepDirection[] = [];
  private reportedSteps = "";
  private reportedStick = "";
  private cursorState: CursorState = { position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 } };
  private cursorShown = false;
  /** A stick held through D-Pad navigation must return to neutral before taking focus back. */
  private cursorNeedsNeutral = false;
  private stickDirection: FocusDirection | undefined;
  private stickRepeatIn = 0;
  private playSeconds = 0;
  private lastStatusMs = Number.NEGATIVE_INFINITY;
  private viewportKey = "";
  private disposed = false;
  /** Footfalls only sound while the player is actually walking the world. */
  private footstepsLive = false;
  /** Continuous level hosting the current zone (Phase 2), or undefined for a legacy zone. */
  private levelDriver: LevelDriver<ZoneId> | undefined;
  /** Classic door crossing: glide to the nearest node of this zone once it is current. */
  private pendingDoorGlide: { zoneId: ZoneId; toward: Vec3 } | undefined;
  /** A dialogue or bark was on screen at the end of the last frame (HUD click re-capture). */
  private talkWasActive = false;
  /** A HUD panel (pause menu, notebook, phone...) was open at the end of the last frame. */
  private panelWasOpen = false;
  /** Mouse-look was active on the previous frame (release wakes minimal HUD chrome). */
  private wasMouseLook = false;
  /** Staged figures as interaction targets, rebuilt when progress, zone or tier change. */
  private standeeCache: {
    key: readonly unknown[];
    list: readonly StandeeTarget[];
    byHotspot: Map<string, StandeeTarget[]>;
  } | undefined;
  /** A gated character under the aim this frame (their talk hotspot is not live yet). */
  private blockedTalk: { readonly characterId: string; readonly hotspotId: string; readonly speaker: StandeeTarget } | undefined;
  /** Tier A puzzle presentation phase (docs/12 section 2.4), stepped once per rendered frame. */
  private presentation: PresentationState = PRESENTATION_IDLE;
  private pushTarget: PushTarget | undefined;
  /** Zone load, seamless switch or save restore this frame: the presentation must go idle. */
  private presentationForce = false;
  /** Hotspot whose interaction opened the current puzzle (the device to push in on). */
  private lastPuzzleHotspotId: string | undefined;
  /** Zone whose device metadata the rig currently holds. */
  private metaZoneId: string | undefined;

  constructor(options: EngineRuntimeOptions = {}) {
    this.store = options.store ?? gameStore;
    this.hud = options.hud ?? DOM_HUD_ADAPTER;
    this.onPose = options.onPose;
    this.input = options.input ?? new InputManager();

    const state = this.store.getState();
    const settings = settingsStore.getState();
    this.zoneId = state.progress.zoneId;
    this.shimmerPulse = state.engine.shimmerPulse;

    this.controller = new DualNavController({
      zone: navZoneFor(this.zoneId),
      initialMode: settings.preferredNavMode,
      hotspotSpeakers: (hotspot) => hotspot.target.kind === "dialogue"
        ? this.standeeIndex().byHotspot.get(hotspot.hotspotId) : undefined,
      isHotspotEligible: (hotspot) =>
        !this.levelDriver?.hidesHotspot(hotspot.hotspotId, this.controller.navMode)
        && isHotspotEligible(this.store.getState().progress, hotspot),
      // 14 authored camera nodes sit inside a prop's collision box (the shot looks over a
      // settee, a desk, the cable-car turntable). The art-directed shot is kept on the Classic
      // rail; capsule poses are still validated against every solid. See `diagnostics`.
      embeddedNodePolicy: "trust-authored-shot",
    });

    const budgets = loadZoneGraphicsBudgets();
    this.governor =
      options.governor ??
      new PerformanceGovernor({
        zoneId: this.zoneId,
        preset: settings.graphicsPreset,
        ...(options.initialTier ? { initialTier: options.initialTier } : {}),
        ...(options.deviceDpr ? { deviceDpr: options.deviceDpr } : {}),
        ...(options.viewportPixels ? { viewportPixels: options.viewportPixels } : {}),
        budgets,
        predictTrianglesPerSecond: (tier, zoneId) => {
          const scene = ZONE_SCENES[zoneId];
          const budget = budgets.zones.find((zone) => zone.zoneId === zoneId);
          if (!scene || !budget) return undefined;
          return predictTierTrianglesPerSecond({...scene.gpu[tier], nonInstancedTriangles:scene.gpu[tier].nonInstancedTriangles+STANDEE_CAPS[tier]*(STANDEE_TRIANGLES_PER_FIGURE+2)}, budget.tiers[tier].targetFps);
        },
      });

    const { services } = this.store;
    services.nav = {
      snapshot: () => {
        // A restore waits for the next frame. A save made before then (loading a checkpoint
        // autosaves at once) must keep the pose being restored, not the screen being left.
        const pending = this.pendingRestore;
        if (pending && pending.zoneId === this.store.getState().progress.zoneId) return pending;
        const snapshot = this.controller.snapshot();
        // Phase 2: poses of level-hosted zones are saved in level space.
        return this.levelDriver ? tagLevelPose(snapshot) : snapshot;
      },
      restore: (snapshot) => { this.pendingRestore = snapshot as NavSnapshot; },
      handoff: (zoneId, cameraNode, mode) => {
        this.zoneId = zoneId;
        this.pendingRestore = undefined;
        this.controller.loadZone(navZoneFor(zoneId), {mode, startNodeId: cameraNode});
        this.syncLevel(zoneId);
        this.presentationForce = true;
        this.applyInspectionMeta();
        this.controller.clearInput(); this.input.clear();
        this.governor.setZone(zoneId); this.publishZoneStatus();
        this.store.getState().reportEngine({navMode:this.controller.navMode, rigState:this.controller.state});
      },
    };
    const playFootstep = options.onFootstep ?? defaultFootstep;
    this.unsubscribers.push(
      this.controller.onFootstep((event) => {
        if (this.footstepsLive) playFootstep(event);
      }),
    );

    services.rumble = (pattern) => {
      if (pattern in HAPTIC_PATTERNS) this.input.rumble(pattern as HapticPatternId);
    };
    services.sendAction = (action) => {
      if ((GAME_ACTIONS as readonly string[]).includes(action)) {
        this.input.injectAction(action as GameAction);
      }
    };

    this.unsubscribers.push(
      settingsStore.subscribe((next, previous) => {
        this.governor.setPreset(next.graphicsPreset);
        if (next.controllerCursor && !previous.controllerCursor) sleuthCursorStore.setState({ enabled: true });
      }),
      this.governor.onChange((next) =>
        this.store.getState().reportEngine({
          graphicsTier: next.tier,
          graphicsQuality: next.quality,
        }),
      ),
    );
    this.syncLevel(this.zoneId);
    this.applyInspectionMeta();
    this.publishZoneStatus();

    // A HUD click that continues a linear line, or ends the conversation back in Free-Roam,
    // takes mouse-look back with that click's user activation.
    this.input.setLockResumeCheck(() => {
      const now = this.store.getState();
      if (!this.lockEligible(now)) return false;
      const context = this.contextFor(now);
      if (context === "closeup") return this.linearTalk(now);
      // Closing the pause menu or any panel with a click (Resume, X) takes mouse-look back.
      return context === "free" && (this.talkWasActive || this.panelWasOpen);
    });
  }

  /** Tier A puzzle presentation phase (dev overlay, QA, tests). */
  get presentationState(): PresentationState {
    return this.presentation;
  }

  /** The live level driver (dev overlay, tests). */
  get level(): LevelDriver<ZoneId> | undefined {
    return this.levelDriver;
  }

  /** A hotspot of the current level by id (any hosted zone). */
  private levelHotspot(hotspotId: string): HotspotAnchor3D | undefined {
    const level = this.levelDriver?.level;
    if (!level) return undefined;
    for (const zoneId of level.zoneIds) {
      const found = ZONE_SCENES[zoneId]?.hotspots.find((hotspot) => hotspot.hotspotId === hotspotId);
      if (found) return found;
    }
    return undefined;
  }

  /** Story-store authority for level zone changes and doors. */
  private levelAuthority(): LevelZoneAuthority<ZoneId> {
    const store = this.store;
    return {
      canEnter: (zoneId, viaHotspotId) => {
        const { progress } = store.getState();
        if (!canEnterZone(progress, zoneId).ok) return false;
        if (viaHotspotId === undefined) return true;
        const hotspot = this.levelHotspot(viaHotspotId);
        return hotspot ? conditionMet(progress, hotspot.condition) : true;
      },
      enterSeamless: (zoneId) => this.commitSeamlessZone(zoneId),
      hasVisited: (zoneId) => {
        const { progress } = store.getState();
        if (progress.zoneId === zoneId) return true;
        const touched = [...progress.completedNodeIds, ...progress.triggeredNodeIds];
        return touched.some((nodeId) => STORY_INDEX.nodesById.get(nodeId)?.zoneId === zoneId);
      },
      blocked: (zoneId) => store.getState().reportBlockedTransition(zoneId),
      doorOpened: (door, position) => {
        if (typeof window === "undefined") return;
        try {
          getSoundEngine().playCue(
            door.motion.kind === "slide" ? "sfx_pocket_door_rumble" : "sfx_floorboard_creak_02",
            { position: [position[0], position[1], position[2]] },
          );
        } catch {
          // Door sounds are flavour; never interrupt play.
        }
      },
    };
  }

  /**
   * After an ordinary zone load: create, keep or drop the level driver for `zoneId`, and let it
   * re-derive door state and push it into the freshly compiled collision world.
   */
  private syncLevel(zoneId: ZoneId): void {
    const level = adoptedLevelForZone(zoneId);
    if (!level) {
      this.levelDriver?.dispose();
      this.levelDriver = undefined;
      return;
    }
    if (this.levelDriver?.levelId !== level.levelId) {
      this.levelDriver?.dispose();
      this.levelDriver = new LevelDriver(level, this.controller, this.levelAuthority(), zoneId, {
        budgetFor: (hostedZoneId, tier) =>
          loadZoneGraphicsBudgets().zones.find((budget) => budget.zoneId === hostedZoneId)?.tiers[tier],
      });
      return;
    }
    this.levelDriver.enter(zoneId);
  }

  /** Bind device listeners to the element that receives pointer input. Returns a detach fn. */
  attach(target: HTMLElement): () => void {
    this.detachInput?.();
    const detach = this.input.attach(target);
    this.detachInput = detach;
    return () => {
      detach();
      if (this.detachInput === detach) this.detachInput = undefined;
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.levelDriver?.dispose();
    this.levelDriver = undefined;
    for (const unsubscribe of this.unsubscribers.splice(0)) unsubscribe();
    this.detachInput?.();
    this.input.dispose();
    const { services } = this.store;
    delete services.nav;
    delete services.rumble;
    delete services.sendAction;
  }

  /** Tab hidden / window blurred: drop held movement so nothing "sticks" on return. */
  suspend(): void {
    this.controller.clearInput();
    this.input.clear();
    this.governor.resetWindow("suspend");
  }

  /** Advance input, navigation and HUD focus by one displayed frame. */
  frame(dtSeconds: number, nowMs: number, view: FrameView): void {
    if (this.disposed) return;
    const dt = Number.isFinite(dtSeconds) ? Math.max(0, Math.min(dtSeconds, 0.25)) : 0;
    this.frameCount += 1;

    this.syncZone();
    this.applyInspectionMeta();
    let state = this.store.getState();
    const settings = settingsStore.getState();
    this.stepPresentation(state, nowMs, view);
    const context = this.contextFor(state);
    // Mouse-look capture: Free-Roam gameplay, plus linear conversation steps (dialogue lines and
    // barks) that keep a lock already held so talking never costs a re-capture. Classic, touch,
    // panels, puzzles, choice lists and cinematics never hold it. Both halves are set before the
    // context so a conversation starting or ending never releases the lock in between.
    const lockEligible = this.lockEligible(state);
    this.input.setLockPolicy({
      allowed: lockEligible && context === "free",
      retained: lockEligible && context === "closeup" && this.linearTalk(state),
    });
    this.input.setContext(context);
    this.input.setLookScales({ mouse: settings.mouseSensitivity, other: settings.lookSensitivity });
    const frame = this.input.poll(dt, { width: view.rect.width, height: view.rect.height });

    if (view.camera) this.syncViewport(view.camera, view.rect);

    const playing = state.phase === "playing";
    const mouseLook = frame.mouseLook === true;
    if (this.wasMouseLook && !mouseLook && playing) {
      hudVisibilityStore.getState().wakeChrome();
    }
    this.wasMouseLook = mouseLook;
    const world = playing && !state.cinematic && (context === "free" || context === "classic") && !state.transition;
    const walking = world && this.controller.state === "free";
    this.controller.setHeadBobEnabled(walking && !settings.reduceMotion);
    this.footstepsLive = walking;

    if (world || state.cinematic) this.stickDirection = undefined;
    if (world) {
      this.hideSleuthCursor();
      this.runWorld(frame, dt, view);
      this.levelDriver?.frame(dt, nowMs, this.controller.state === "free", this.levelView());
    } else {
      this.levelDriver?.frame(dt, nowMs, false, this.levelView());
      this.controller.update(dt, IDLE_INPUT);
      if (!state.cinematic) this.runHud(frame, dt, view, state);
      else this.hideSleuthCursor();
    }

    state = this.store.getState();
    this.talkWasActive = state.dialogue !== null || state.bark !== null;
    this.panelWasOpen = state.panel !== null;
    if (playing && !state.cinematic) this.syncInspection(state);
    this.publishPresentationState();
    this.updateFocus(frame, view, nowMs, world, state);
    this.levelDriver?.setFocus(this.focusedHotspot?.hotspotId);
    this.report(frame, nowMs);

    if (playing) {
      this.playSeconds += dt;
      if (this.playSeconds >= PLAY_TIME_TICK_SECONDS) {
        this.store.getState().tickPlayTime(this.playSeconds);
        this.playSeconds = 0;
      }
    }
    if (this.onPose && this.frameCount % 6 === 0) {
      const { eye, quaternion } = this.controller.pose;
      const { x, y, z, w } = quaternion;
      // Camera forward is -Z rotated by the pose quaternion.
      this.onPose(
        [eye.x, eye.y, eye.z],
        [-2 * (x * z + w * y), -2 * (y * z - w * x), -(1 - 2 * (x * x + y * y))],
      );
    }
  }

  // ------------------------------------------------------------------ zones

  private syncZone(): void {
    const state = this.store.getState();
    const zoneId = state.cinematic?.visualZoneId ?? state.progress.zoneId;
    if (zoneId !== this.zoneId) {
      this.zoneId = zoneId;
      const seamless = this.levelDriver !== undefined
        && adoptedLevelForZone(zoneId)?.levelId === this.levelDriver.levelId
        && this.levelDriver.consumeSeamless(zoneId);
      if (seamless) {
        // Same continuous level: no respawn, no remount, the body keeps walking.
        if (this.controller.zoneId !== zoneId) this.controller.switchZoneSeamless(navZoneFor(zoneId));
        const glide = this.pendingDoorGlide;
        this.pendingDoorGlide = undefined;
        this.settleClassicNode(glide?.zoneId === zoneId ? glide.toward : undefined);
      } else {
        this.pendingDoorGlide = undefined;
        this.controller.loadZone(navZoneFor(zoneId), { mode: this.controller.navMode });
        this.syncLevel(zoneId);
      }
      this.governor.setZone(zoneId);
      this.presentationForce = true;
      this.freeRoamAvailable = true;
      this.cachedSteps = [];
      this.focused = undefined;
      this.publishZoneStatus();
    }
    const pending = this.pendingRestore;
    if (pending && pending.zoneId === this.zoneId) {
      this.pendingRestore = undefined;
      const level = this.levelDriver?.level;
      const migrated = level
        ? migrateLevelPose(level.markers, pending, this.controller.collisionWorld).snapshot
        : pending;
      const restored = this.controller.restore(migrated);
      if (!restored.ok) {
        this.controller.loadZone(navZoneFor(this.zoneId), { mode: this.controller.navMode });
      }
      this.presentationForce = true;
      this.governor.resetWindow("restore");
    }
  }

  private publishZoneStatus(): void {
    this.store.getState().reportEngine({
      navDiagnostics: [...this.controller.diagnostics],
      freeRoamAvailable: this.freeRoamAvailable,
      focusedHotspotId: null,
    });
  }

  private syncViewport(camera: PerspectiveCamera, rect: CanvasRect): void {
    const aspect = rect.height > 0 ? rect.width / rect.height : 1;
    const key = `${aspect.toFixed(4)}|${camera.fov}|${camera.near}`;
    if (key === this.viewportKey) return;
    this.viewportKey = key;
    this.controller.setViewport(aspect, (camera.fov * Math.PI) / 180, camera.near);
  }

  /** May the mouse be captured for mouse-look at all (setting, device, Free-Roam, no automation)? */
  private lockEligible(state: GameState): boolean {
    return (
      state.phase === "playing" &&
      settingsStore.getState().pointerLockLook &&
      this.input.modality !== "mobile_touch" &&
      this.controller.navMode === "free" &&
      !automatedBrowser()
    );
  }

  /**
   * A linear conversation step: a dialogue line (the speaker's or the sleuth's own) with a single
   * Continue, or an inspection bark. A plain click anywhere advances it. Choice lists, puzzles,
   * panels and cinematics are not linear.
   */
  private linearTalk(state: GameState): boolean {
    if (state.cinematic || state.panel || state.activePuzzle || state.alarmClockOpen || state.secondChanceFailure) {
      return false;
    }
    if (state.dialogue) return state.dialogue.phase === "lines" || state.dialogue.phase === "player_line";
    return state.bark !== null;
  }

  private contextFor(state: GameState): InputContext {
    if (state.cinematic) return "closeup";
    if (state.phase !== "playing" || state.panel || state.examineSubject || state.secondChanceFailure) return "menu";
    if (state.activePuzzle || state.dialogue || state.alarmClockOpen || state.bark) return "closeup";
    // Every tier A presentation phase other than idle is a close-up (docs/12 section 2.6 rule 1).
    if (this.presentation.phase !== "idle") return "closeup";
    return this.controller.navMode === "free" ? "free" : "classic";
  }

  // ------------------------------------------------------------------ world

  private runWorld(frame: InputFrame, dt: number, view: FrameView): void {
    const settings = settingsStore.getState();
    // Mouse / touch / stick sensitivities are applied per device by the input layer.
    this.controller.update(dt, {
      walk: frame.walk,
      brisk: frame.brisk,
      lookDelta: {
        yaw: frame.look.yaw,
        pitch: frame.look.pitch * (settings.invertLookY ? -1 : 1),
      },
    });
    const moved =
      Math.hypot(frame.walk.forward, frame.walk.strafe) > 0.1 ||
      frame.pressed.has("step_forward") ||
      frame.pressed.has("step_back") ||
      frame.pressed.has("step_left") ||
      frame.pressed.has("step_right");
    const looked =
      Math.abs(frame.look.yaw) > 0.01 ||
      Math.abs(frame.look.pitch) > 0.01 ||
      frame.pressed.has("turn_left") ||
      frame.pressed.has("turn_right");
    if (moved || looked) {
      hudVisibilityStore.getState().recordExploration({
        moved,
        looked,
        playSeconds: this.store.getState().progress.playSeconds,
      });
    }
    for (const action of frame.pressed) this.worldAction(action, frame);
    if (frame.pointer?.tapped) this.worldTap(frame, view);
  }

  private worldAction(action: GameAction, frame: InputFrame): void {
    const store = this.store.getState();
    const step = STEP_ACTIONS[action];
    if (step) {
      if (this.controller.state === "classic") this.controller.step(step);
      return;
    }
    switch (action) {
      case "toggle_nav":
        this.toggleNav();
        break;
      case "turn_left":
        this.controller.turnQuarter(-1);
        break;
      case "turn_right":
        this.controller.turnQuarter(1);
        break;
      case "cancel":
        // Classic: ○ steps back toward the previous node. Free-Roam: ○ puts the item away.
        if (this.controller.state === "classic") this.controller.step("back");
        else store.selectItem(null);
        break;
      case "interact":
        if (this.focused) this.interact(this.focused.hotspot, this.focused.speaker);
        else if (this.blockedTalk && this.blockedTalkInSight(this.blockedTalk.hotspotId, this.blockedTalk.speaker)) {
          this.refuseTalk(this.blockedTalk);
        } else if (this.controller.state === "classic" && frame.modality === "ps5_dualsense") {
          // "✕: Click Hotspot / Advance" — with nothing under the reticle, advance.
          this.controller.step("forward");
        }
        break;
      case "notebook":
      case "map":
      case "inventory":
        store.togglePanel(action);
        break;
      case "phone":
        if (store.progress.era === "2026") store.togglePanel("phone");
        break;
      case "menu":
        store.togglePanel("settings");
        break;
      case "cycle_item_prev":
      case "dpad_left":
        store.cycleSelectedItem(-1);
        break;
      case "cycle_item_next":
      case "dpad_right":
        store.cycleSelectedItem(1);
        break;
      case "dpad_up":
        store.togglePanel("inventory");
        break;
      case "dpad_down":
        store.selectItem(null);
        break;
      case "shimmer":
        store.requestShimmer();
        break;
      case "toggle_hud": {
        const clean = hudVisibilityStore.getState().toggleCleanScreen();
        if (clean) store.pushToast("info", "HUD hidden — press U to bring it back.");
        break;
      }
      default:
        break;
    }
  }

  private worldTap(frame: InputFrame, view: FrameView): void {
    const pointer = frame.pointer;
    if (!pointer) return;
    const touch = frame.modality === "mobile_touch";
    const picked = this.pickAt(pointer, view, touch ? 56 : 40);
    if (picked) {
      this.interact(picked.hotspot, picked.speaker);
      return;
    }
    const blocked = this.blockedCharacterAt(pointer, view);
    if (blocked) {
      this.refuseTalk(blocked);
      return;
    }
    if (this.controller.state === "classic") {
      const region = this.classicRegion(pointer, view.rect);
      if (region === "turn_left") this.controller.turnQuarter(-1);
      else if (region === "turn_right") this.controller.turnQuarter(1);
      // Touch steps with the HUD chevrons, so a stray tap never walks the sleuth away.
      else if (region === "forward" && !touch) this.controller.step("forward");
    } else if (this.controller.state === "free" && !touch && this.focused) {
      this.interact(this.focused.hotspot, this.focused.speaker);
    }
  }

  private classicRegion(
    pointer: { readonly x: number; readonly y: number },
    rect: CanvasRect,
  ): "turn_left" | "turn_right" | "forward" | "none" {
    if (rect.width <= 0 || rect.height <= 0) return "none";
    const nx = (pointer.x - rect.left) / rect.width;
    const ny = (pointer.y - rect.top) / rect.height;
    if (nx < 0 || nx > 1 || ny < 0 || ny > 1) return "none";
    if (nx < EDGE_TURN_FRACTION) return "turn_left";
    if (nx > 1 - EDGE_TURN_FRACTION) return "turn_right";
    if (ny > 0.18 && ny < 0.82 && this.cachedSteps.includes("forward")) return "forward";
    return "none";
  }

  private toggleNav(): void {
    const before = this.controller.navMode;
    const result = this.controller.toggleMode();
    if (result.ok) return;
    if (before === "classic") this.freeRoamAvailable = false;
    this.store
      .getState()
      .pushToast(
        "locked",
        before === "classic"
          ? "This room can only be explored in Classic point-and-click."
          : "No camera node is reachable from here. Step back into the open first.",
      );
    this.store.getState().reportEngine({ navDiagnostics: [...this.controller.diagnostics] });
  }

  private interact(hotspot: HotspotAnchor3D, speaker?: StandeeTarget): void {
    if (!this.controller.canReachHotspot(hotspot, speaker)) return;
    const state = this.store.getState();
    const refusal = state.phase === "playing" && !state.dialogue && !state.activePuzzle
      ? interactionHint(state.progress, hotspot)?.refusal
      : undefined;
    if (refusal) {
      // Say exactly what is missing instead of a generic "it's locked".
      this.refuse(refusal);
      return;
    }
    const door = this.levelDriver?.interact(hotspot.hotspotId);
    if (door) {
      if (door.kind === "open" && this.controller.state === "classic") {
        // Classic: crossing an open door changes zone seamlessly, then glides to the nearest
        // node on the far side (spec §5 rule 3).
        this.levelDriver!.expectSeamless(door.zoneId);
        this.pendingDoorGlide = { zoneId: door.zoneId, toward: hotspot.position };
        if (!this.commitSeamlessZone(door.zoneId)) {
          this.pendingDoorGlide = undefined;
          this.store.getState().reportBlockedTransition(door.zoneId);
        }
      }
      return;
    }
    const outcome = this.store.getState().interactHotspot(hotspot);
    // Suspects, puzzles and examined objects pull the shared close-up rig in; pickups and
    // doorways do not.
    if (outcome === "puzzle") this.lastPuzzleHotspotId = hotspot.hotspotId;
    if (outcome === "puzzle" || outcome === "dialogue" || outcome === "bark") {
      if (this.store.getState().progress.zoneId === this.zoneId) {
        this.controller.beginInspection(hotspot.hotspotId);
      }
    }
  }

  private refuseTalk(blocked: { readonly characterId: string; readonly hotspotId: string }): void {
    this.refuse(blockedTalkRefusal(this.store.getState().progress, blocked.characterId, blocked.hotspotId));
  }

  private refuse(text: string): void {
    const { services } = this.store;
    services.playCue?.("sfx_locked_latch_rattle");
    services.rumble?.("brass_lock_click");
    this.store.getState().pushToast("locked", text);
  }

  /**
   * Seamless same-level zone commit. The rig adopts the new zone's nodes and hotspots BEFORE
   * the store commits, so the autosave the commit triggers already snapshots the new zone.
   */
  private commitSeamlessZone(zoneId: ZoneId): boolean {
    const previous = this.controller.zoneId as ZoneId;
    this.controller.switchZoneSeamless(navZoneFor(zoneId));
    const ok = this.store.getState().travelTo(zoneId, undefined, { seamless: true });
    if (!ok) this.controller.switchZoneSeamless(navZoneFor(previous));
    this.applyInspectionMeta();
    return ok;
  }

  private levelView(): { tier: GraphicsTierId; quality: GraphicsQualityId; eye: Vec3 } {
    const { eye } = this.controller.pose;
    return { tier: this.governor.settings.tier, quality: this.governor.settings.quality, eye: [eye.x, eye.y, eye.z] };
  }

  /**
   * After a seamless zone change in Classic, the rig must stand on a node of the NEW zone.
   * The seamless swap keeps the node of the zone just left (so the crossing can glide off it);
   * glide to the usable node nearest the door (or the eye when no door is known), and when no
   * collision-safe glide exists from the stale node (an upstairs door seen from a ground-floor
   * node, say) cut straight to the entry node instead of leaving the rig stranded on a node
   * with no steps (QA-01). Free-Roam keeps walking and needs nothing.
   */
  private settleClassicNode(toward: Vec3 | undefined): void {
    const controller = this.controller;
    if (controller.navMode !== "classic") return;
    const zone = navZoneFor(this.zoneId);
    const current = controller.currentNodeId;
    if (toward === undefined && current !== undefined && zone.cameraNodes.some((node) => node.nodeId === current)) return;
    const { eye } = controller.pose;
    const anchor: Vec3 = toward ?? [eye.x, eye.y, eye.z];
    const ranked = [...zone.cameraNodes].sort(
      (a, b) =>
        Math.hypot(a.position[0] - anchor[0], a.position[1] - anchor[1], a.position[2] - anchor[2])
        - Math.hypot(b.position[0] - anchor[0], b.position[1] - anchor[1], b.position[2] - anchor[2]),
    );
    for (const node of ranked) {
      if (controller.glideToNode(node.nodeId).ok) return;
    }
    // Cut to the zone's entry node: the first usable authored node, the same one a fresh load
    // of the zone starts on.
    for (const node of zone.cameraNodes) {
      if (controller.snapToNode(node.nodeId).ok) {
        this.presentationForce = true;
        return;
      }
    }
  }

  private syncInspection(state: GameState): void {
    const closeUp =
      state.dialogue !== null ||
      state.activePuzzle !== null ||
      state.bark !== null ||
      state.alarmClockOpen ||
      // Tier A: the close-up is held until the panel has gone (solved hold and closing).
      holdsCloseUp(this.presentation.phase);
    if (!closeUp && this.controller.inspectingHotspotId !== undefined) {
      // Refused while the tween in is still running; retried next frame.
      this.controller.endInspection();
      if (this.presentation.phase === "returning" && settingsStore.getState().reduceMotion) this.cutTransition();
    }
    const inspecting = this.controller.state === "inspect";
    if (inspecting !== this.inspecting) {
      this.inspecting = inspecting;
      this.governor.resetWindow("inspection");
    }
  }

  // ------------------------------------------------- tier A puzzle presentation

  /** Hand the rig the device metadata of its current zone (no-op when unchanged). */
  private applyInspectionMeta(): void {
    const zoneId = this.controller.zoneId;
    if (zoneId === this.metaZoneId) return;
    this.metaZoneId = zoneId;
    this.controller.setInspectionMeta(metasForZone(zoneId));
  }

  /** Reduce motion: finish the running glide now (and a reversal queued behind it). */
  private cutTransition(): void {
    for (let guard = 0; guard < 3 && this.controller.state === "transition"; guard += 1) {
      this.controller.finishTransition();
    }
  }

  /**
   * One step of the presentation machine (docs/12 section 2.4). Runs only while the 3D viewport
   * drives it; otherwise the presentation is idle and puzzles open exactly as before.
   */
  private stepPresentation(state: GameState, nowMs: number, view: FrameView): void {
    const shared = presentationStore.getState();
    const before = this.presentation;
    if (!shared.driven || !view.camera) {
      this.presentationForce = false;
      this.pushTarget = undefined;
      if (before.phase !== "idle") this.presentation = PRESENTATION_IDLE;
      return;
    }
    const forceIdle = this.presentationForce
      || state.phase !== "playing"
      || state.cinematic !== null
      || state.secondChanceFailure !== null;
    this.presentationForce = false;
    const active = state.activePuzzle
      ? { puzzleId: state.activePuzzle.puzzleId, sessionId: state.activePuzzle.sessionId }
      : null;

    if (!forceIdle && before.phase === "idle" && active) this.beginPush(active.puzzleId);
    const pushing = !forceIdle && (before.phase === "pushing" || (before.phase === "idle" && active !== null));
    const otherCloseUp = state.dialogue !== null || state.bark !== null || state.alarmClockOpen || active !== null;
    const cameraArrived = pushing ? this.pushArrived() : false;
    const rig = this.controller.state;
    let next = stepPresentation(before, {
      nowMs,
      active,
      cameraArrived,
      cameraHome: rig === "classic" || rig === "free" || (otherCloseUp && rig === "inspect"),
      solvedSessionId: shared.solvedSessionId,
      forceIdle,
    });

    if (next.phase === "settling" && before.phase !== "settling") {
      next = withDeviceRect(next, this.deviceRect(view));
    }
    if (next.phase === "idle" && before.phase !== "idle") {
      this.pushTarget = undefined;
      this.lastPuzzleHotspotId = undefined;
      if (before.phase === "returning") {
        // Nothing gathered while the puzzle was up may move the player (rule 5).
        this.controller.clearInput();
        this.input.clear();
      }
    }
    if (isHeldPhase(next.phase) !== isHeldPhase(before.phase)) this.governor.resetWindow("presentation");
    this.presentation = next;
  }

  private publishPresentationState(): void {
    if (!presentationStore.getState().driven) return;
    publishPresentation(this.presentation, {
      tier: this.governor.settings.tier,
      reduceMotion: settingsStore.getState().reduceMotion,
    });
  }

  /** Choose the device for a puzzle that has just opened and start the camera toward it. */
  private beginPush(puzzleId: PuzzleId): void {
    const zoneId = this.controller.zoneId;
    const inspecting = this.controller.inspectingHotspotId;
    const reduceMotion = settingsStore.getState().reduceMotion;
    // Opened from its own hotspot: `interact` has already started the glide toward it.
    const own = inspecting !== undefined ? anchorForHotspot(puzzleId, zoneId, inspecting) : undefined;
    if (own) {
      this.pushTarget = { anchor: own, reaim: false, skip: false };
      if (reduceMotion) this.cutTransition();
      return;
    }
    const anchor = (this.lastPuzzleHotspotId !== undefined
      ? anchorForHotspot(puzzleId, zoneId, this.lastPuzzleHotspotId)
      : undefined) ?? firstAnchorInZone(puzzleId, zoneId);
    if (!anchor) {
      // A dialogue opened a puzzle whose device is not in this zone: panel from screen centre.
      this.pushTarget = { anchor: undefined, reaim: false, skip: true };
      return;
    }
    // A conversation's own close-up holds the camera: hand it from there to the device.
    if (inspecting !== undefined) {
      this.controller.endInspection();
      if (reduceMotion) this.cutTransition();
    }
    this.pushTarget = { anchor, reaim: true, skip: false };
  }

  /** `pushing`: is the rig parked on the device (or will it never move)? */
  private pushArrived(): boolean {
    const target = this.pushTarget;
    if (!target || target.skip || !target.anchor) return true;
    if (target.reaim) {
      const rig = this.controller.state;
      if (rig !== "classic" && rig !== "free") return false;
      target.reaim = false;
      if (!this.controller.beginInspection(target.anchor.hotspotId).ok) {
        // Refused (ineligible hotspot, no route): the camera stays put; the puzzle still opens.
        target.skip = true;
        return true;
      }
      if (settingsStore.getState().reduceMotion) this.cutTransition();
    }
    const now = this.controller.state;
    if (now === "inspect") return true;
    // At rest without an inspection (it was refused before we got here): nothing will move.
    return now === "classic" || now === "free";
  }

  /** The device face's on-screen rectangle from the rig's current (arrived) pose. */
  private deviceRect(view: FrameView): PresentationState["deviceRect"] {
    const anchor = this.pushTarget?.anchor;
    if (!anchor || !view.camera || !(view.rect.width > 0) || !(view.rect.height > 0)) return null;
    const { eye, quaternion } = this.controller.pose;
    return projectDeviceRect(deviceFaceCorners(anchor, quaternion), {
      eye,
      quaternion,
      fov: view.camera.fov,
      aspect: view.rect.width / view.rect.height,
      near: view.camera.near,
    }, view.rect);
  }

  // -------------------------------------------------------------------- HUD

  private runHud(frame: InputFrame, dt: number, view: FrameView, state: GameState): void {
    let targets: readonly HudCursorTarget[] | undefined;
    const phase = this.presentation.phase;
    // Tier A: the magnetic cursor works only once the puzzle panel is interactive (rule 7).
    const interactive = phase === "idle" || phase === "open";
    const cursorEnabled = settingsStore.getState().controllerCursor && sleuthCursorStore.getState().enabled;
    const stick = frame.cursorStick;
    const magnitude = Math.hypot(stick.x, stick.y);
    // The input adapter supplies the same dead-zoned axes for every standard-mapped pad.
    // A D-pad press owns this frame, including a simultaneous confirm at a list boundary.
    let dpadPressed = false;
    for (const action of frame.pressed) {
      const direction = DPAD_DIRECTIONS[action];
      if (direction) {
        dpadPressed = true;
        this.hud.moveFocus(direction);
      }
    }
    if (magnitude <= HUD_STICK_RELEASE) this.cursorNeedsNeutral = false;
    if (dpadPressed) this.cursorNeedsNeutral = magnitude > HUD_STICK_RELEASE;
    const useStick = interactive && !dpadPressed && !this.cursorNeedsNeutral;
    if (!cursorEnabled && useStick && !state.activePuzzle) this.stepStickFocus(stick, dt);
    else this.stickDirection = undefined;

    if (cursorEnabled && useStick && frame.modality === "ps5_dualsense") {
      if (!this.cursorShown && magnitude >= HUD_STICK_PRESS) {
        this.cursorShown = true;
        this.cursorState = {
          position: {
            x: view.rect.left + view.rect.width / 2,
            y: view.rect.top + view.rect.height / 2,
          },
          velocity: { x: 0, y: 0 },
        };
      }
      if (this.cursorShown) {
        targets = this.hud.cursorTargets();
        this.cursorState = updateMagneticCursor(
          this.cursorState,
          stick,
          targets.map((target) => ({
            id: target.id,
            cssPosition: { x: target.x, y: target.y },
            eligible: true,
          })),
          dt,
          view.rect,
        );
        sleuthCursorStore.setState({
          visible: true,
          x: this.cursorState.position.x,
          y: this.cursorState.position.y,
          captured: this.cursorState.targetId !== undefined,
        });
      }
    } else {
      this.hideSleuthCursor();
    }

    // Click / tap anywhere on the view advances a linear line or dismisses a bark (the click
    // never reaches the world: the world does not run while a conversation is on screen).
    if (frame.pointer?.tapped && this.linearTalk(state)) {
      if (!this.hud.clickAction("advance")) this.dismissBarkOnly(state);
    }

    for (const action of frame.pressed) {
      switch (action) {
        case "interact": {
          const captured =
            this.cursorShown && this.cursorState.targetId !== undefined
              ? (targets ?? this.hud.cursorTargets()).find(
                  (target) => target.id === this.cursorState.targetId,
                )
              : undefined;
          if (captured) captured.element.click();
          else if (!this.hud.activate()) this.dismissBarkOnly(state);
          break;
        }
        case "cancel":
          this.cancelHud();
          break;
        case "hint":
        case "reset":
          this.hud.clickAction(action);
          break;
        case "toggle_cursor_snap":
          if (settingsStore.getState().controllerCursor) sleuthCursorStore.setState({ enabled: !cursorEnabled });
          break;
        case "menu": {
          const now = this.store.getState();
          if (now.panel) now.closePanel();
          else if (now.phase === "playing" && !now.dialogue && !now.activePuzzle) {
            now.togglePanel("settings");
          }
          break;
        }
        case "notebook":
        case "map":
        case "inventory":
        case "phone": {
          // Inside a panel the panel keys switch straight to another panel.
          const now = this.store.getState();
          if (now.phase !== "playing" || !now.panel) break;
          if (action === "phone" && now.progress.era !== "2026") break;
          now.togglePanel(action);
          break;
        }
        default:
          break;
      }
    }
  }

  /** One step on deflection, a pause, then repeat while held. A diagonal picks one axis. */
  private stepStickFocus(stick: InputFrame["cursorStick"], dt: number): void {
    const { x, y } = stick;
    const magnitude = Math.hypot(x, y);
    if (magnitude <= HUD_STICK_RELEASE) this.stickDirection = undefined;
    if (magnitude < HUD_STICK_PRESS) return;
    const direction = Math.abs(x) > Math.abs(y) ? (x > 0 ? "right" : "left") : (y > 0 ? "down" : "up");
    if (direction !== this.stickDirection) {
      this.stickDirection = direction;
      this.stickRepeatIn = 0.42;
    } else {
      this.stickRepeatIn -= dt;
      if (this.stickRepeatIn > 0) return;
      this.stickRepeatIn = 0.15;
    }
    this.hud.moveFocus(direction);
  }

  private dismissBarkOnly(state: GameState): void {
    if (state.bark && !state.dialogue && !state.activePuzzle && !state.panel) {
      this.store.getState().dismissBark();
    }
  }

  /** ○ / Esc: back out of exactly one layer, top-most first. */
  private cancelHud(): void {
    const state = this.store.getState();
    if (state.secondChanceFailure) return; // The rewind screen needs an explicit choice.
    if (state.phase !== "playing") {
      this.hud.clickAction("back");
      return;
    }
    if (state.examineSubject) {
      state.closeExamine();
    } else if (state.panel) {
      if (state.activeDocumentId) state.closeDocument();
      else state.closePanel();
    } else if (state.alarmClockOpen) state.closeAlarmClock();
    else if (state.activePuzzle) state.closeActivePuzzle();
    else if (state.dialogue) state.leaveDialogue();
    else if (state.bark) state.dismissBark();
  }

  private hideSleuthCursor(): void {
    if (!this.cursorShown && !sleuthCursorStore.getState().visible) return;
    this.cursorShown = false;
    this.cursorState = { position: this.cursorState.position, velocity: { x: 0, y: 0 } };
    sleuthCursorStore.setState({ visible: false, captured: false });
  }

  // ------------------------------------------------------- focus and markers

  /** Staged figures of the current zone as targets (cached on progress / zone / tier). */
  private standeeIndex() {
    const { progress } = this.store.getState();
    const key = [progress, this.zoneId, this.governor.settings.tier] as const;
    const cached = this.standeeCache;
    if (cached && cached.key.every((value, index) => value === key[index])) return cached;
    let list: readonly StandeeTarget[] = [];
    try {
      list = standeeTargets(this.zoneId, progress, this.governor.settings.tier);
    } catch {
      list = [];
    }
    const byHotspot = new Map<string, StandeeTarget[]>();
    for (const speaker of list) {
      for (const id of speaker.hotspotIds) {
        const speakers = byHotspot.get(id) ?? [];
        speakers.push(speaker);
        byHotspot.set(id, speakers);
      }
    }
    this.standeeCache = { key, list, byHotspot };
    return this.standeeCache;
  }

  private standees(): readonly StandeeTarget[] {
    return this.standeeIndex().list;
  }

  private anchorOf(hotspot: HotspotAnchor3D, speaker?: StandeeTarget): Vec3 {
    return speaker?.head ?? hotspot.markerPosition ?? hotspot.position;
  }

  /** Is `point` (client px) on the visible body of `standee`? Billboarded quad, feet to head. */
  private onStandeeBody(point: { readonly x: number; readonly y: number }, standee: StandeeTarget, camera: PerspectiveCamera, rect: CanvasRect): boolean {
    const [x, y, z] = standee.base;
    const feet = projectPointUnclipped([x, y, z], camera, rect);
    const top = projectPointUnclipped([x, y + standee.heightMeters, z], camera, rect);
    if (!feet || !top) return false;
    const minY = Math.min(feet.y, top.y);
    const maxY = Math.max(feet.y, top.y);
    if (point.y < minY || point.y > maxY) return false;
    const t = maxY - minY > 1e-3 ? (point.y - top.y) / (feet.y - top.y) : 0;
    const centreX = top.x + (feet.x - top.x) * t;
    // Half width in px at the figure's depth: project a point one half-body to the camera's right.
    camera.updateMatrixWorld();
    const e = camera.matrixWorld.elements;
    const half = (standee.widthMeters * STANDEE_BODY_WIDTH_FRACTION) / 2;
    const midY = y + standee.heightMeters / 2;
    const mid = projectPointUnclipped([x, midY, z], camera, rect);
    const side = projectPointUnclipped([x + e[0]! * half, midY + e[1]! * half, z + e[2]! * half], camera, rect);
    if (!mid || !side) return false;
    return Math.abs(point.x - centreX) <= Math.hypot(side.x - mid.x, side.y - mid.y);
  }

  /** Nearest eligible, on-screen hotspot within `radiusPx` of a client-space point. */
  private pickAt(
    point: { readonly x: number; readonly y: number },
    view: FrameView,
    radiusPx: number,
    candidates = this.controller.state === "free"
      ? this.controller.nearbyHotspots()
      : this.controller.visibleHotspots(),
  ): NearbyHotspot | undefined {
    if (!view.camera) return undefined;
    let best: NearbyHotspot | undefined;
    let bestDistance = radiusPx;
    for (const candidate of candidates) {
      if (!candidate.inView) continue;
      const screen = projectHotspot(this.anchorOf(candidate.hotspot, candidate.speaker), view.camera, view.rect);
      if (!screen) continue;
      const distance = Math.hypot(screen.x - point.x, screen.y - point.y);
      if (distance <= bestDistance) {
        bestDistance = distance;
        best = candidate;
      }
    }
    // Only test the body that passed this candidate's own distance and sight checks.
    // A clue on the table directly under the pointer still wins.
    if (!best || bestDistance > radiusPx * 0.5) {
      for (const candidate of candidates) {
        if (candidate.speaker && this.onStandeeBody(point, candidate.speaker, view.camera, view.rect)) return candidate;
      }
    }
    return best;
  }

  /**
   * A staged character under `point` whose conversation is still gated by the story: the HUD
   * says why instead of nothing happening.
   */
  private blockedCharacterAt(
    point: { readonly x: number; readonly y: number },
    view: FrameView,
  ): typeof this.blockedTalk {
    if (!view.camera) return undefined;
    const { progress } = this.store.getState();
    const eye = this.controller.pose.eye;
    const scene = ZONE_SCENES[this.zoneId];
    for (const standee of this.standees()) {
      const hotspotId = standee.hotspotIds[0];
      if (!hotspotId) continue;
      const live = standee.hotspotIds.some((id) => {
        const hotspot = scene?.hotspots.find((candidate) => candidate.hotspotId === id);
        return hotspot !== undefined && isHotspotEligible(progress, hotspot);
      });
      if (live) continue;
      const [x, y, z] = standee.base;
      if (Math.hypot(x - eye.x, y + standee.heightMeters / 2 - eye.y, z - eye.z) > BLOCKED_TALK_RANGE_METERS) continue;
      if (this.onStandeeBody(point, standee, view.camera, view.rect) && this.blockedTalkInSight(hotspotId, standee)) {
        return { characterId: standee.characterId, hotspotId, speaker: standee };
      }
    }
    return undefined;
  }

  private blockedTalkInSight(hotspotId: string, speaker: StandeeTarget): boolean {
    const hotspot = ZONE_SCENES[this.zoneId]?.hotspots.find((entry) => entry.hotspotId === hotspotId);
    return hotspot !== undefined && this.controller.hasHotspotSightLine(hotspot, speaker.head, speaker);
  }

  private updateFocus(
    frame: InputFrame,
    view: FrameView,
    nowMs: number,
    world: boolean,
    state: GameState,
  ): void {
    if (state.engine.shimmerPulse !== this.shimmerPulse) {
      this.shimmerPulse = state.engine.shimmerPulse;
      this.shimmerUntilMs = nowMs + SHIMMER_MS;
    }
    const { rect } = view;
    const center = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    if (!world) {
      this.focused = undefined;
      this.blockedTalk = undefined;
      this.markers = [];
      this.cursor = "magnifier";
      publishReticle({ visible: false, locked: frame.pointerLocked === true, targeted: false, ...center });
      return;
    }

    const rigState = this.controller.state;
    const locked = frame.pointerLocked === true;
    let focus: NearbyHotspot | undefined;
    let aimed: NearbyHotspot | undefined;
    let shown: readonly NearbyHotspot[] = [];
    const shimmering = nowMs < this.shimmerUntilMs;
    if (rigState === "free") {
      const nearby = this.controller.nearbyHotspots();
      shown = nearby;
      const centreRadius = Math.max(RETICLE_PICK_MIN_PX, Math.min(rect.width, rect.height) * RETICLE_PICK_FRACTION);
      if (locked) {
        // Mouse-look: the cursor is hidden and frozen, so only what the reticle covers counts.
        aimed = this.pickAt(center, view, centreRadius, nearby);
        focus = aimed;
      } else {
        const mouse = frame.modality === "mouse_keyboard";
        aimed = mouse ? this.pickAt(center, view, centreRadius, nearby) : undefined;
        focus =
          (frame.pointer && mouse ? this.pickAt(frame.pointer, view, 40, nearby) : undefined) ??
          aimed ??
          nearby.find((entry) => entry.inView) ??
          // A doorway or stair you have already walked past is still the way out: an exit in
          // reach stays usable even when its anchor is behind the sleuth.
          nearby.find((entry) => entry.hotspot.target.kind === "transition");
      }
    } else if (rigState === "classic") {
      const visible = shimmering || frame.modality === "ps5_dualsense" || frame.pointer
        ? this.controller.visibleHotspots() : [];
      if (shimmering) shown = visible;
      if (frame.modality === "ps5_dualsense") {
        const center = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
        focus = this.pickAt(center, view, Math.min(rect.width, rect.height) * 0.22, visible);
      } else if (frame.pointer) {
        focus = this.pickAt(frame.pointer, view, frame.modality === "mobile_touch" ? 56 : 40, visible);
      }
      if (this.frameCount % 8 === 0 || this.cachedSteps.length === 0) {
        this.cachedSteps = this.controller.availableSteps().map((entry) => entry.direction);
      }
    }
    this.focused = focus;
    // Nothing to act on, but a gated character is under the aim: say why on the prompt.
    const aimPoint =
      rigState === "free"
        ? locked || frame.modality !== "mouse_keyboard" || !frame.pointer
          ? center
          : frame.pointer
        : frame.modality === "ps5_dualsense"
          ? center
          : frame.pointer;
    this.blockedTalk = !focus && aimPoint ? this.blockedCharacterAt(aimPoint, view) : undefined;
    this.cursor = this.cursorFor(focus?.hotspot, frame, rect, state);
    publishReticle({
      visible: rigState === "free" && (frame.modality === "mouse_keyboard" || locked),
      locked,
      targeted: focus !== undefined && focus === aimed,
      blockedCharacterId: this.blockedTalk?.characterId ?? null,
      blockedHotspotId: this.blockedTalk?.hotspotId ?? null,
      ...center,
    });

    // Markers are DOM rings, so highlighting costs no triangles, draw calls or lights.
    const markers: HotspotMarker[] = [];
    if (view.camera) {
      const objective = shimmering
        ? new Set(
            shimmerHotspots(state.progress, navZoneFor(this.zoneId).hotspots)
              .filter((entry) => entry.advancesObjective)
              .map((entry) => entry.hotspotId),
          )
        : undefined;
      const seen = new Set<NearbyHotspot>();
      const add = (candidate: NearbyHotspot, kind: HotspotMarker["kind"]) => {
        if (seen.has(candidate) || !view.camera) return;
        const anchor = this.anchorOf(candidate.hotspot, candidate.speaker);
        const screen = projectHotspot(anchor, view.camera, rect);
        if (!screen) return;
        const eye = this.controller.pose.eye;
        const distance = Math.hypot(anchor[0] - eye.x, anchor[1] - eye.y, anchor[2] - eye.z);
        seen.add(candidate);
        markers.push({
          hotspotId: candidate.hotspot.hotspotId,
          x: screen.x - rect.left,
          y: screen.y - rect.top,
          kind,
          scale: 1 + Math.min(0.3, distance * 0.04),
        });
      };
      if (focus) add(focus, "focus");
      for (const candidate of shown) {
        if (!candidate.inView) continue;
        add(
          candidate,
          objective?.has(candidate.hotspot.hotspotId) ? "objective" : shimmering ? "shimmer" : "nearby",
        );
      }
    }
    this.markers = markers;
  }

  private cursorFor(
    focus: HotspotAnchor3D | undefined,
    frame: InputFrame,
    rect: CanvasRect,
    state: GameState,
  ): ViewportCursor {
    if (focus) {
      const verb = hotspotVerb(state.progress, focus);
      if (verb === "locked") return "locked_rattle";
      if (verb === "talk") return "talk_bubble";
      if (verb === "go") return "step_forward";
      if (verb === "operate" && state.selectedItemId) return "use_key";
      return "magnifier";
    }
    if (this.controller.state !== "classic") return "free_look";
    if (!frame.pointer) return "magnifier";
    const region = this.classicRegion(frame.pointer, rect);
    if (region === "turn_left") return "turn_left";
    if (region === "turn_right") return "turn_right";
    if (region === "forward") return "step_forward";
    return "magnifier";
  }

  // ----------------------------------------------------------------- status

  private report(frame: InputFrame, nowMs: number): void {
    const store = this.store.getState();
    const rigState = this.controller.state;
    store.reportEngine({
      navMode: this.controller.navMode,
      rigState,
      inputModality: frame.modality,
      focusedHotspotId: this.focusedHotspot?.hotspotId ?? null,
      freeRoamAvailable: this.freeRoamAvailable,
    });

    const steps = rigState === "classic" ? this.cachedSteps : [];
    const stepsKey = steps.join(",");
    if (stepsKey !== this.reportedSteps) {
      this.reportedSteps = stepsKey;
      this.store.getState().reportEngine({ availableSteps: [...steps] });
    }

    const stick = frame.touchStick?.active ? frame.touchStick : null;
    const stickKey = stick
      ? `${stick.originX.toFixed(0)}|${stick.originY.toFixed(0)}|${stick.x.toFixed(2)}|${stick.y.toFixed(2)}`
      : "";
    if (stickKey !== this.reportedStick) {
      this.reportedStick = stickKey;
      this.store.getState().reportEngine({
        touchStick: stick
          ? {
              originX: stick.originX,
              originY: stick.originY,
              x: stick.originX + stick.x * TOUCH_STICK_RADIUS_PX,
              y: stick.originY + stick.y * TOUCH_STICK_RADIUS_PX,
            }
          : null,
      });
    }

    if (nowMs - this.lastStatusMs >= 500) {
      this.lastStatusMs = nowMs;
      const { metrics, settings } = this.governor;
      this.store.getState().reportEngine({
        graphicsTier: settings.tier,
        graphicsQuality: settings.quality,
        fps: Math.round(metrics.fps),
        trianglesPerSecond: Math.round(metrics.trianglesPerSecond),
      });
    }
  }
}

let sharedRuntime: EngineRuntime | undefined;

/** The app-wide runtime, created on first use (never at import, so tests stay isolated). */
export function getEngineRuntime(options?: EngineRuntimeOptions): EngineRuntime {
  sharedRuntime ??= new EngineRuntime(options);
  return sharedRuntime;
}
