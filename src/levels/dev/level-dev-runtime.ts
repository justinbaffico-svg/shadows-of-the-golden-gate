import type { PerspectiveCamera } from "three";
import { createStore } from "zustand/vanilla";
import { DualNavController, type NavZone } from "../../engine/camera/DualNavController.js";
import {
  InputManager,
  projectHotspot,
  publishReticle,
  type CanvasRect,
} from "../../engine/input/index.js";
import type { HotspotAnchor3D } from "../../scenes/types.js";
import { LevelDriver, type LevelZoneAuthority } from "../runtime/level-driver.js";
import type { AdoptedLevel, LevelHotspot, LevelZoneModule, TierId } from "../types.js";

/**
 * Dev-only free-roam runtime for `?level=<levelId>` (spec §8): the real Dual-Nav rig, input
 * layer and level driver over a minimal synthetic game state. No game store, no saves: every
 * zone of the level may be entered, doors open on first try, examine hotspots only toast.
 */

export interface LevelDevStatus {
  readonly zoneId: string;
  readonly supportId: string;
  readonly fps: number;
  readonly triangles: number;
  readonly focusLabel: string | null;
  readonly toast: string | null;
  readonly collisionRevision: number;
}

const RETICLE_PICK_FRACTION = 0.09;
const RETICLE_PICK_MIN_PX = 36;

/** Synthetic hotspots satisfy the rig's structural needs; their transition ids are not ZoneIds. */
function navZone<Z extends string>(module: LevelZoneModule<Z>): NavZone {
  return {
    zoneId: module.zoneId,
    cameraNodes: module.cameraNodes,
    walkBounds: module.walkBounds,
    hotspots: module.hotspots as unknown as readonly HotspotAnchor3D[],
    ...(module.level ? { level: module.level } : {}),
  };
}

export class LevelDevRuntime<Z extends string> {
  readonly input = new InputManager();
  readonly controller: DualNavController;
  readonly driver: LevelDriver<Z>;
  readonly status = createStore<LevelDevStatus>(() => ({
    zoneId: "",
    supportId: "",
    fps: 0,
    triangles: 0,
    focusLabel: null,
    toast: null,
    collisionRevision: 0,
  }));
  focused: LevelHotspot<Z> | undefined;
  /** Graphics tier the dev view renders at (chunk visibility, Mobile collision). */
  tier: TierId = "laptop";
  /** QA captures: a fixed level-space eye. Input is ignored and visibility is computed from it. */
  fixedEye: readonly [number, number, number] | null = null;
  private zoneId: Z;
  private readonly visited = new Set<Z>();
  private fpsFrames = 0;
  private fpsSince = 0;
  private toastUntil = 0;

  constructor(
    readonly level: AdoptedLevel<Z>,
    startZone: Z = level.zoneIds[0]!,
    private readonly onDoorOpened?: (position: readonly [number, number, number]) => void,
  ) {
    this.zoneId = startZone;
    this.visited.add(startZone);
    this.controller = new DualNavController({
      zone: navZone(level.modules[startZone]),
      initialMode: "free",
      embeddedNodePolicy: "trust-authored-shot",
      isHotspotEligible: (hotspot) => !this.driver?.hidesHotspot(hotspot.hotspotId, this.controller.navMode),
    });
    const authority: LevelZoneAuthority<Z> = {
      canEnter: (zoneId) => level.zoneIds.includes(zoneId),
      enterSeamless: (zoneId) => {
        if (!level.zoneIds.includes(zoneId)) return false;
        this.controller.switchZoneSeamless(navZone(level.modules[zoneId]));
        this.zoneId = zoneId;
        this.visited.add(zoneId);
        this.driver.consumeSeamless(zoneId);
        return true;
      },
      hasVisited: (zoneId) => this.visited.has(zoneId),
      blocked: (zoneId) => this.toast(`Locked: ${zoneId}`),
      doorOpened: (_door, position) => this.onDoorOpened?.(position),
    };
    this.driver = new LevelDriver(level, this.controller, authority, startZone);
  }

  get currentZoneId(): Z {
    return this.zoneId;
  }

  attach(target: HTMLElement): () => void {
    return this.input.attach(target);
  }

  dispose(): void {
    this.driver.dispose();
    this.input.dispose();
  }

  toast(text: string, nowMs = performance.now()): void {
    this.toastUntil = nowMs + 2200;
    this.status.setState({ toast: text });
  }

  private pick(point: { x: number; y: number }, camera: PerspectiveCamera, rect: CanvasRect, radiusPx: number) {
    let best: LevelHotspot<Z> | undefined;
    let bestDistance = radiusPx;
    for (const { hotspot } of this.controller.nearbyHotspots()) {
      const screen = projectHotspot(hotspot.markerPosition ?? hotspot.position, camera, rect);
      if (!screen) continue;
      const distance = Math.hypot(screen.x - point.x, screen.y - point.y);
      if (distance <= bestDistance) {
        bestDistance = distance;
        best = hotspot as unknown as LevelHotspot<Z>;
      }
    }
    return best;
  }

  private interact(hotspot: LevelHotspot<Z>): void {
    const door = this.driver.interact(hotspot.hotspotId);
    if (door) {
      if (door.kind === "opening") this.toast("The door swings open.");
      return;
    }
    this.toast(`Examined ${hotspot.hotspotId}`);
  }

  frame(dtSeconds: number, nowMs: number, camera: PerspectiveCamera, rect: CanvasRect, triangles: number): void {
    const dt = Math.max(0, Math.min(Number.isFinite(dtSeconds) ? dtSeconds : 0, 0.25));
    this.input.setContext("free");
    this.input.setPointerLockAllowed(this.input.modality !== "mobile_touch");
    const frame = this.input.poll(dt, { width: rect.width, height: rect.height });
    this.controller.setViewport(rect.height > 0 ? rect.width / rect.height : 1, (camera.fov * Math.PI) / 180, camera.near);
    this.controller.setHeadBobEnabled(true);
    const frozen = this.fixedEye !== null;
    this.controller.update(dt, {
      walk: frozen ? { forward: 0, strafe: 0 } : frame.walk,
      brisk: frame.brisk,
      lookDelta: frozen ? { yaw: 0, pitch: 0 } : { yaw: frame.look.yaw, pitch: frame.look.pitch },
    });
    const eye = this.controller.pose.eye;
    this.driver.frame(dt, nowMs, this.controller.state === "free", {
      tier: this.tier,
      eye: this.fixedEye ?? [eye.x, eye.y, eye.z],
    });

    const centre = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    const locked = frame.pointerLocked === true;
    const centreRadius = Math.max(RETICLE_PICK_MIN_PX, Math.min(rect.width, rect.height) * RETICLE_PICK_FRACTION);
    const aimed = this.pick(centre, camera, rect, centreRadius);
    const nearby = this.controller.nearbyHotspots();
    const focus =
      aimed
      ?? (nearby.find((entry) => entry.inView)?.hotspot as unknown as LevelHotspot<Z> | undefined)
      ?? (nearby.find((entry) => entry.hotspot.target.kind === "transition")?.hotspot as unknown as LevelHotspot<Z> | undefined);
    this.focused = focus;
    this.driver.setFocus(focus?.hotspotId);
    publishReticle({ visible: true, locked, targeted: focus !== undefined && focus === aimed, ...centre });

    if (frame.pressed.has("interact") && focus) this.interact(focus);
    else if (frame.pointer?.tapped && focus && !locked) this.interact(focus);

    // Overlay status, a few times a second.
    this.fpsFrames += 1;
    if (nowMs - this.fpsSince >= 500) {
      const fps = (this.fpsFrames * 1000) / Math.max(1, nowMs - this.fpsSince);
      this.fpsFrames = 0;
      this.fpsSince = nowMs;
      const label = focus
        ? this.driver.promptLabel(focus.hotspotId)
          ?? (focus.target.kind === "transition" ? `Go to ${focus.target.targetZoneId}` : "Examine")
        : null;
      this.status.setState({
        zoneId: this.zoneId,
        supportId: this.controller.capsuleState?.supportId ?? "(classic)",
        fps: Math.round(fps),
        triangles,
        focusLabel: label,
        collisionRevision: this.controller.collisionWorld?.revision ?? 0,
        ...(nowMs > this.toastUntil ? { toast: null } : {}),
      });
    }
  }
}
