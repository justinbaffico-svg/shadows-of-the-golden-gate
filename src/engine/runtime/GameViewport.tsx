import { CharacterStandees } from "../../scenes/CharacterStandees.js";
import { CinematicCamera, sampleCinematicCamera } from '../../cinematics/camera.js';
import { LineClock, activeShot, cinematicBeats, fractionInRange, shotForFraction } from '../../cinematics/timeline.js';
import type { VoicePosition } from '../../audio/index.js';
import { gameStore, settingsStore, getDialogueTree, currentLine } from '../../state/index.js';
import { voiceStore } from '../../ui/audio.js';
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useRef, useState, type RefObject } from "react";
import { ACESFilmicToneMapping, Quaternion, SRGBColorSpace, Vector3, type PerspectiveCamera } from "three";
import WebGL from "three/addons/capabilities/WebGL.js";
import { PbrDetailScope, usesDetailedPbr } from "../../scenes/shared/materials.js";
import { useStoreSelector } from "../../state/use-store.js";
import { ZONE_SCENES } from "../../scenes/index.js";
import { levelForZone, levelGradeForZone } from "../../levels/registry.js";
import { levelSession, setZoneWarming } from "../../levels/runtime/session.js";
import { compileScene, drawWarmFrame, ZonePrewarm } from "../graphics/prewarm.js";
import { useGameStore } from "../../state/index.js";
import { getSoundEngine } from "../../ui/audio.js";
import { useEraTheme } from "../../ui/theme/index.js";
import {
  AO_PRESSURE_INITIAL,
  RENDERER_LOOK,
  archivalVignetteStrength,
  colorGradeForZone,
  enforceLightPool,
  filmGrainStrength,
  freezeBackgroundShadows,
  resolvePostFx,
  resolveViewportDpr,
  resolveZoneWetness,
  suggestInitialTier,
  updateAoPressure,
  type AoPressureState,
  type GovernorSettings,
  type PostFxSettings,
} from "../graphics/index.js";
import { PostPipeline } from "../graphics/post/PostPipeline.js";
import { DOF_PRESSURE_INITIAL, closeUpDepthOfField, updateDofPressure } from "../graphics/post/post-config.js";
import { setMaterialWetness } from "../../scenes/shared/materials.js";
import { presentationStore, setPresentationDriven } from "../../puzzles/presentation/store.js";
import "../../puzzles/presentation/device-frames.css";
import { defaultFrameInsets, subFrameInArea, wholeDeviceFrame, type CameraPose } from "../../puzzles/world/framing.js";
import { modelOrigin } from "../../puzzles/world/mount.js";
import { worldViewEntry } from "../../puzzles/world/registry.js";
import { worldStageLive, worldStageStore } from "../../puzzles/world/store.js";
import { WorldPuzzleStage } from "../../puzzles/world/WorldPuzzleStage.js";
import {
  getEngineRuntime,
  type EngineRuntime,
  type HotspotMarker,
  type ViewportCursor,
} from "./EngineRuntime.js";

const CAMERA_FOV_DEGREES = 62;
/** How often the scene hidden under a full-screen cutscene panel is still drawn (keeps it warm). */
const COVERED_DRAW_MS = 500;

let reducedMotionQuery: MediaQueryList | null | undefined;
/** One cached media query, read every cinematic frame without creating a new list each time. */
function prefersReducedMotion(): boolean {
  if (reducedMotionQuery === undefined) {
    reducedMotionQuery = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
  }
  return reducedMotionQuery?.matches ?? false;
}

/** The live position of `lineId`, or its last subtitle report once the player has let it go. */
function voicePosition(lineId: string): VoicePosition | undefined {
  const live = getSoundEngine().voicePosition();
  if (live?.lineId === lineId) return live;
  const subtitle = voiceStore.getState().subtitle;
  return subtitle?.lineId === lineId && subtitle.durationMs > 0 ? subtitle : undefined;
}
const CAMERA_NEAR = 0.08;
const CAMERA_FAR = 260;

function deviceHints() {
  const nav = typeof navigator === "undefined" ? undefined : navigator;
  let coarsePointer = false;
  try {
    coarsePointer = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
  } catch {
    coarsePointer = false;
  }
  const deviceMemoryGb = (nav as { deviceMemory?: number } | undefined)?.deviceMemory;
  return {
    ...(typeof deviceMemoryGb === "number" ? { deviceMemoryGb } : {}),
    ...(nav?.hardwareConcurrency ? { hardwareConcurrency: nav.hardwareConcurrency } : {}),
    coarsePointer,
  };
}

/** The shared runtime, wired to positional audio and seeded with a conservative tier. */
export function useEngineRuntime(): EngineRuntime {
  const [runtime] = useState(() => {
    const width = typeof window === "undefined" ? 0 : window.innerWidth;
    const height = typeof window === "undefined" ? 0 : window.innerHeight;
    const viewportPixels = width > 0 && height > 0 ? width * height : undefined;
    return getEngineRuntime({
      initialTier: suggestInitialTier(deviceHints()),
      deviceDpr: typeof window === "undefined" ? 1 : window.devicePixelRatio,
      ...(viewportPixels !== undefined ? { viewportPixels } : {}),
      onPose: (eye, forward) => getSoundEngine().setListenerPose(eye, forward),
    });
  });
  return runtime;
}

/** Reposition the pooled DOM marker rings without a React render per frame. */
function paintMarkers(layer: HTMLDivElement | null, markers: readonly HotspotMarker[]): void {
  if (!layer) return;
  while (layer.childElementCount < markers.length) {
    const ring = document.createElement("div");
    ring.className = "nd-marker";
    layer.appendChild(ring);
  }
  for (let index = 0; index < layer.childElementCount; index += 1) {
    const ring = layer.children[index] as HTMLElement;
    const marker = markers[index];
    if (!marker) {
      ring.style.display = "none";
      continue;
    }
    ring.style.display = "";
    ring.style.transform = `translate(${marker.x.toFixed(1)}px, ${marker.y.toFixed(1)}px)`;
    if (ring.dataset.kind !== marker.kind) ring.dataset.kind = marker.kind;
    const scale = marker.scale.toFixed(2);
    if (ring.style.getPropertyValue("--nd-marker-distance-scale") !== scale) {
      ring.style.setProperty("--nd-marker-distance-scale", scale);
    }
  }
}

interface EngineLoopProps {
  readonly runtime: EngineRuntime;
  readonly zoneId: string;
  readonly containerRef: RefObject<HTMLDivElement | null>;
  readonly markersRef: RefObject<HTMLDivElement | null>;
  readonly onCursor: (cursor: ViewportCursor) => void;
}

/** Fields that require rebuilding the composer (AO and depth of field toggle in place). */
function postFxBuildKey(fx: PostFxSettings): string {
  return [fx.enabled, fx.bloom, fx.bloomIntensity, fx.bloomThreshold, fx.vignette, fx.colorGrade, fx.ambientOcclusion, fx.ssaoQuality, fx.filmGrain, fx.msaaSamples, fx.smaa, fx.depthOfField].join("|");
}

/** Tier B framing: ease into the whole-device frame as the strip slides in, out as it closes. */
const MAIN_FRAME_IN_SECONDS = 0.32;
const MAIN_FRAME_OUT_SECONDS = 0.18;
/** Tier B sub-frame camera: eases between the whole-device frame and a closer pose. */
const SUB_FRAME_SECONDS = 0.18;
const frameEye = new Vector3();
const frameQuat = new Quaternion();

interface FrameBlend {
  /** 0 = the pose underneath, 1 = `pose`. */
  readonly amount: number;
  readonly pose: { readonly eye: Vector3; readonly quaternion: Quaternion } | null;
}
const FRAME_BLEND_IDLE: FrameBlend = { amount: 0, pose: null };

/** Step a blend toward `target` (or back to 0 without one) by `step` (1 cuts). */
function blendTowards(current: FrameBlend, target: CameraPose | null, step: number): FrameBlend {
  const goal = target ? 1 : 0;
  const amount = current.amount + Math.sign(goal - current.amount) * Math.min(Math.abs(goal - current.amount), Math.max(0, step));
  if (target) {
    const eye = current.pose?.eye ?? new Vector3();
    const quaternion = current.pose?.quaternion ?? new Quaternion();
    return { amount, pose: { eye: eye.set(...target.eye), quaternion: quaternion.set(...target.quaternion) } };
  }
  return amount > 0 ? { amount, pose: current.pose } : FRAME_BLEND_IDLE;
}

/** Ease the camera from its current pose toward the blend's pose (smoothstep). */
function applyFrameBlend(camera: { position: Vector3; quaternion: Quaternion }, blend: FrameBlend): void {
  if (!(blend.amount > 0) || !blend.pose) return;
  const t = blend.amount * blend.amount * (3 - 2 * blend.amount);
  camera.position.copy(frameEye.copy(camera.position).lerp(blend.pose.eye, t));
  camera.quaternion.copy(frameQuat.copy(camera.quaternion).slerp(blend.pose.quaternion, t));
}

/** World position of the mounted mechanism's origin, for the depth-of-field focus. */
const dofFocus = new Vector3();

/**
 * Owns the frame. A positive `useFrame` priority hands rendering to us, which is what lets the
 * governor bracket the complete frame (`info.reset()` once, sample once after the last pass)
 * and lets a throughput-limited phone skip a draw without skipping simulation.
 */
function EngineLoop({ runtime, zoneId, containerRef, markersRef, onCursor }: EngineLoopProps) {
  const restoreShadows = useRef<(() => void) | null>(null);
  const lastCursor = useRef<ViewportCursor | null>(null);
  const cinematicCamera = useRef(new CinematicCamera());
  const lineClock = useRef(new LineClock());
  /** When the hidden scene under a full-screen cutscene panel was last drawn (-Infinity: not covered). */
  const coveredDrawAt = useRef(Number.NEGATIVE_INFINITY);
  const post = useRef<{ pipeline: PostPipeline; key: string } | null>(null);
  const aoPressure = useRef<AoPressureState>(AO_PRESSURE_INITIAL);
  const dofPressure = useRef<AoPressureState>(DOF_PRESSURE_INITIAL);
  /** Tier B: blend from the rig pose to the whole-device frame, then on to a sub-frame. */
  const mainFrame = useRef<FrameBlend>(FRAME_BLEND_IDLE);
  const subFrame = useRef<FrameBlend>(FRAME_BLEND_IDLE);
  /** Tier A hold: the drawing-buffer size of the one frame drawn since the hold began. */
  const heldFrame = useRef<string | null>(null);
  const liveWetness = useRef<number | null>(null);
  const wetnessSnapKey = useRef<string | null>(null);
  const grade = levelGradeForZone(zoneId) ?? colorGradeForZone(zoneId);
  const prewarm = useRef(new ZonePrewarm());
  useEffect(() => () => setZoneWarming(false), []);

  // This loop steps the tier A presentation machine (docs/12 section 2.4) while it is mounted.
  useEffect(() => {
    setPresentationDriven(true);
    return () => setPresentationDriven(false);
  }, []);

  useEffect(
    () => () => {
      restoreShadows.current?.();
      restoreShadows.current = null;
      post.current?.pipeline.dispose();
      post.current = null;
      setMaterialWetness(0);
    },
    [],
  );

  useEffect(() => {
    post.current?.pipeline.setGrade(grade);
  }, [grade]);

  useFrame(({ gl, scene, camera }, delta) => {
    const now = performance.now();
    const bounds = containerRef.current?.getBoundingClientRect();
    const rect = bounds
      ? { left: bounds.left, top: bounds.top, width: bounds.width, height: bounds.height }
      : { left: 0, top: 0, width: gl.domElement.clientWidth, height: gl.domElement.clientHeight };

    runtime.frame(delta, now, { camera: camera as PerspectiveCamera, rect });

    const { pose } = runtime.controller;
    camera.position.copy(pose.eye);
    camera.quaternion.copy(pose.quaternion);
    const state = gameStore.getState();
    let cinematic = state.cinematic;
    cinematicCamera.current.props.settle(scene, cinematic?.visualZoneId ?? state.progress.zoneId, state.seenCinematics);
    // A painted panel, card or document fills the screen during its shot, so the 3D view under it
    // is invisible. It is drawn only now and then (to keep the zone resident and warm), from the
    // pose of the in-engine shot that follows, so the cut into the engine is a frame already drawn.
    let covered = false;
    if (cinematic) {
      const reduced = settingsStore.getState().reduceMotion || prefersReducedMotion();
      const beat = cinematicBeats(cinematic.definition)[cinematic.beatIndex];
      let lineFraction: number | undefined;
      if (beat?.lineId) {
        // Follow the voice's own clock every frame (subtitle reports arrive only per word or viseme,
        // often 300 to 600 ms apart), never backwards within a line, holding the first frame while
        // the line loads, and switch a split shot on the frame its line crosses the shot's range
        // rather than on the next report.
        const position = voicePosition(beat.lineId);
        lineFraction = lineClock.current.advance(cinematic.token, beat.lineId, position);
        const index = position ? shotForFraction(cinematic, lineFraction) : cinematic.shotIndex;
        if (index !== cinematic.shotIndex) {
          state.setCinematicShot(cinematic.token, index);
          cinematic = gameStore.getState().cinematic ?? cinematic;
        }
      }
      const shot = activeShot(cinematic);
      covered = !!shot && shot.kind !== "ENGINE";
      if (covered) {
        const next = cinematic.definition.shots[cinematic.shotIndex + 1];
        const pose = next?.kind === "ENGINE" ? sampleCinematicCamera(next, 0, reduced) : undefined;
        if (pose) {
          camera.position.copy(pose.eye);
          camera.quaternion.copy(pose.quaternion);
        }
      } else {
        const fraction = shot && lineFraction !== undefined && beat?.lineId && shot.syncLineIds.includes(beat.lineId)
          ? fractionInRange(lineFraction, shot.lineRange)
          : Math.min(1, (Date.now() - cinematic.shotStartedAt) / (typeof shot?.durationMs === "number" ? shot.durationMs : 6000));
        cinematicCamera.current.render(camera as PerspectiveCamera, scene, cinematic, fraction, reduced, runtime.controller.collisionWorld);
      }
    } else cinematicCamera.current.reset();

    // Tier B framing: the host frames the mechanism itself inside the screen area the strip
    // leaves free (the whole device first, a sub-frame on request), eased over the rig's own
    // close-up pose (which stays the pose the return glide starts from). Reduce motion cuts.
    const world = worldStageStore.getState();
    const worldLive = worldStageLive(world);
    const presentation = presentationStore.getState().phase;
    const framing = worldLive && world.mount && world.shown && !cinematic && (presentation === "settling" || presentation === "open");
    let mainPose: CameraPose | null = null;
    let subPose: CameraPose | null = null;
    if (framing && world.mount && world.shown) {
      const manifest = worldViewEntry(world.shown.puzzleId)?.manifest;
      const viewport = { width: rect.width, height: rect.height };
      const insets = defaultFrameInsets(viewport, world.stripPx);
      const lens = { fov: (camera as PerspectiveCamera).fov, near: CAMERA_NEAR };
      if (world.bounds) {
        mainPose = wholeDeviceFrame({ mount: world.mount, mountOffset: manifest?.mountOffset, bounds: world.bounds, viewport, insets, camera: lens });
      }
      const frame = manifest?.subFrames && world.subFrameIndex >= 0 ? manifest.subFrames[world.subFrameIndex] : undefined;
      if (frame) subPose = subFrameInArea({ mount: world.mount, frame, viewport, insets, camera: lens });
    }
    const reduced = settingsStore.getState().reduceMotion;
    mainFrame.current = blendTowards(mainFrame.current, mainPose, reduced ? 1 : delta / (mainPose ? MAIN_FRAME_IN_SECONDS : MAIN_FRAME_OUT_SECONDS));
    subFrame.current = blendTowards(subFrame.current, subPose, reduced ? 1 : delta / SUB_FRAME_SECONDS);
    applyFrameBlend(camera, mainFrame.current);
    applyFrameBlend(camera, subFrame.current);
    camera.updateMatrixWorld();

    // docs/06 close-up trick: while the inspection rig owns the camera, stop re-rendering the
    // background's shadow maps; restore the previous shadow state on the way out.
    if (runtime.inspecting && !restoreShadows.current) {
      restoreShadows.current = freezeBackgroundShadows(gl);
    } else if (!runtime.inspecting && restoreShadows.current) {
      restoreShadows.current();
      restoreShadows.current = null;
    }

    const settings = runtime.governor.settings;
    enforceLightPool(scene, camera.position, settings);

    // Tier-gated post stack. Built with AO available; the pressure monitor sheds AO first
    // (before the governor drops DPR or tier) and restores it after sustained headroom.
    const fx = resolvePostFx(settings.tier, {
      mode: settings.postProcessingMode,
      quality: settings.quality,
      preset: runtime.governor.preset,
      maxSamples: gl.capabilities.maxSamples ?? 0,
    });
    const key = postFxBuildKey(fx);
    if (post.current && post.current.key !== key) {
      post.current.pipeline.dispose();
      post.current = null;
    }
    if (fx.enabled && !post.current) {
      post.current = { pipeline: new PostPipeline({ renderer: gl, scene, camera, settings: fx, grade }), key };
    }
    const pipeline = post.current?.pipeline;
    if (pipeline && fx.ambientOcclusion) {
      const metrics = runtime.governor.metrics;
      aoPressure.current = updateAoPressure(aoPressure.current, {
        now: now / 1000,
        fps: metrics.fps,
        targetFps: settings.targetFps,
        underPressure: metrics.load > 1,
      });
      pipeline.setAmbientOcclusion(!aoPressure.current.suppressed);
    }

    const activeZoneId = cinematic?.visualZoneId ?? state.progress.zoneId;
    const activeGrade = levelGradeForZone(activeZoneId) ?? colorGradeForZone(activeZoneId);
    const motionReduced = settingsStore.getState().reduceMotion || prefersReducedMotion();
    if (pipeline) {
      pipeline.setGrade(activeGrade);
      pipeline.setFilmGrain({
        strength: filmGrainStrength({
          quality: settings.quality,
          preset: runtime.governor.preset,
          grade: activeGrade,
          timeOfDay: state.progress.timeOfDay,
        }),
        archivalVignette: archivalVignetteStrength({
          quality: settings.quality,
          preset: runtime.governor.preset,
          grade: activeGrade,
        }),
        reduceMotion: motionReduced,
      });
    }

    const targetWetness = resolveZoneWetness({
      quality: settings.quality,
      preset: runtime.governor.preset,
      zoneId: activeZoneId,
      timeOfDay: state.progress.timeOfDay,
    });
    const nextSnapKey = `${runtime.governor.preset}|${settings.quality}|${state.progress.timeOfDay}`;
    if (liveWetness.current === null || wetnessSnapKey.current !== nextSnapKey) {
      wetnessSnapKey.current = nextSnapKey;
      liveWetness.current = targetWetness;
    } else {
      const blend = 1 - Math.exp(-Math.min(Math.max(delta, 0), 0.1) / 0.15);
      liveWetness.current += (targetWetness - liveWetness.current) * blend;
      if (Math.abs(targetWetness - liveWetness.current) < 1e-4) liveWetness.current = targetWetness;
    }
    setMaterialWetness(liveWetness.current);

    // Tier B close-up depth of field (Laptop and Ultra, `open` only). Its own pressure monitor
    // sheds it within 0.5 s, before the governor may touch tier or resolution.
    const presentationPhase = presentationStore.getState().phase;
    const wantDof = closeUpDepthOfField({ tier: settings.tier, phase: presentationPhase, worldStageLive: worldLive, suppressed: false });
    if (pipeline && wantDof) {
      const metrics = runtime.governor.metrics;
      dofPressure.current = updateDofPressure(dofPressure.current, {
        now: now / 1000,
        fps: metrics.fps,
        targetFps: settings.targetFps,
        underPressure: metrics.load > 1,
      });
    } else if (!wantDof && dofPressure.current !== DOF_PRESSURE_INITIAL && presentationPhase === "idle") {
      dofPressure.current = DOF_PRESSURE_INITIAL;
    }
    if (pipeline) {
      const dofOn = wantDof && !dofPressure.current.suppressed && world.mount !== null;
      if (dofOn && world.mount && world.shown) {
        const offset = worldViewEntry(world.shown.puzzleId)?.manifest.mountOffset;
        const origin = modelOrigin(world.mount, offset);
        dofFocus.set(origin[0], origin[1], origin[2]);
        pipeline.setCloseUpFocus(dofFocus);
      } else {
        pipeline.setCloseUpFocus(null);
      }
    }

    // Tier A hold (docs/12 section 2.4, owner decision D1): while a puzzle panel is up the
    // scene is drawn once and then left on the canvas as a still behind the CSS blur. A resize
    // clears the drawing buffer, so the hold redraws exactly one frame at the new size.
    // Tier B: a mechanism in the scene keeps it live (docs/12 section 3.1: not held, no blur).
    const holding = presentationStore.getState().held && !worldLive;
    const bufferSize = `${gl.domElement.width}x${gl.domElement.height}`;
    if (!holding) heldFrame.current = null;
    const held = holding && heldFrame.current === bufferSize;

    if (covered) {
      if (now - coveredDrawAt.current >= COVERED_DRAW_MS) {
        // Outside the governor: these frames are not shown and must not count as the frame rate.
        coveredDrawAt.current = now;
        gl.info.reset();
        if (pipeline) pipeline.render(camera, delta);
        else gl.render(scene, camera);
      }
    } else if (coveredDrawAt.current !== Number.NEGATIVE_INFINITY) {
      coveredDrawAt.current = Number.NEGATIVE_INFINITY;
      runtime.governor.resetWindow("cinematic panel");
    }

    // Behind a level load or world transition, compile and upload before the zone is first drawn.
    const levelId = levelForZone(zoneId)?.levelId ?? null;
    const warm = prewarm.current.step(
      {
        zoneId,
        levelId,
        geometryReady: levelId !== null && levelSession(levelId).getState().geometryReady,
        behindTransition: gameStore.getState().transition !== null,
      },
      {
        now: () => performance.now(),
        compile: () => compileScene(gl, scene, camera, !!pipeline),
        warmRender: () => drawWarmFrame(gl, scene, () => {
          if (!pipeline) return gl.render(scene, camera);
          // Depth of field is built disabled: draw it once so a first close-up does not stall.
          if (fx.depthOfField) {
            pipeline.setCloseUpFocus(camera.getWorldDirection(dofFocus).add(camera.position));
            pipeline.render(camera, delta);
            pipeline.setCloseUpFocus(null);
          }
          pipeline.render(camera, delta);
        }),
      },
    );
    setZoneWarming(prewarm.current.pending);
    if (warm === "release") {
      // The held frames are not a frame rate, and a held puzzle backdrop must be redrawn.
      runtime.governor.resetWindow("prewarm");
      heldFrame.current = null;
    }

    if (warm === "hold") {
      // Nothing drawn: the canvas keeps its last picture under the cover.
    } else if (!covered && !held && runtime.governor.shouldRender(now)) {
      if (holding) heldFrame.current = bufferSize;
      runtime.governor.renderFrame(
        gl,
        scene,
        camera,
        now,
        pipeline ? () => pipeline.render(camera, delta) : undefined,
      );
    }

    paintMarkers(markersRef.current, runtime.markers);
    if (runtime.cursor !== lastCursor.current) {
      lastCursor.current = runtime.cursor;
      onCursor(runtime.cursor);
    }
  }, 1);

  return null;
}

/**
 * Dev-only console handle for reviewers: `window.__sotgg = { scene, camera, renderer, gameStore, runtime }`.
 * Stripped from production builds (`import.meta.env.DEV` is statically false there).
 */
function DevDebugHandle({ runtime }: { readonly runtime: EngineRuntime }) {
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);
  const renderer = useThree((state) => state.gl);
  useEffect(() => {
    if (!import.meta.env.DEV) return undefined;
    const target = window as unknown as { __sotgg?: unknown };
    // `runtime` (dev only): the live engine runtime, for reviewers driving the rig from the console.
    target.__sotgg = { scene, camera, renderer, gameStore, runtime };
    return () => {
      delete target.__sotgg;
    };
  }, [scene, camera, renderer, runtime]);
  return null;
}

/**
 * The 3D viewport: mounts the active zone's scene once and drives it with the Dual-Navigation
 * rig. Classic and Free-Roam share this one canvas, camera, scene graph and hotspot set.
 */
export function GameViewport() {
  const runtime = useEngineRuntime();
  const containerRef = useRef<HTMLDivElement>(null);
  const markersRef = useRef<HTMLDivElement>(null);
  const zoneId = useGameStore((state) => state.cinematic?.visualZoneId ?? state.progress.zoneId);
  const progress = useGameStore(state => state.progress);
  const cinematic = useGameStore(state => state.cinematic);
  const shot = activeShot(cinematic);
  const activeSpeakerId = useGameStore(state => {
    const session = state.dialogue;
    const tree = session && getDialogueTree(session.treeId);
    return session && tree ? currentLine(tree,session)?.speakerId : undefined;
  });
  const timeOfDay = useGameStore((state) => state.progress.timeOfDay);
  const sleuthMode = useGameStore((state) => state.progress.sleuthMode);
  const graphicsPreset = useStoreSelector(settingsStore, (state) => state.graphicsPreset);
  const reduceMotion = useStoreSelector(settingsStore, (state) => state.reduceMotion);
  const [settings, setSettings] = useState<GovernorSettings>(() => runtime.governor.settings);
  const [viewportSize, setViewportSize] = useState(() => ({
    width: typeof window === "undefined" ? 1920 : window.innerWidth || 1920,
    height: typeof window === "undefined" ? 1080 : window.innerHeight || 1080,
  }));
  const [webGLAvailable] = useState(() => WebGL.isWebGL2Available());
  const [freeLook, setFreeLook] = useState(false);
  const { setClassicCursor } = useEraTheme();

  useEffect(() => runtime.governor.onChange(setSettings), [runtime]);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const syncSize = () => {
      const rect = element.getBoundingClientRect();
      const width = rect.width > 0 ? rect.width : window.innerWidth || 1920;
      const height = rect.height > 0 ? rect.height : window.innerHeight || 1080;
      setViewportSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
      runtime.governor.setViewport(width, height, window.devicePixelRatio || 1);
    };
    syncSize();
    if (typeof ResizeObserver === "function") {
      const observer = new ResizeObserver(syncSize);
      observer.observe(element);
      return () => observer.disconnect();
    }
    window.addEventListener("resize", syncSize);
    return () => window.removeEventListener("resize", syncSize);
  }, [runtime]);

  // Tier A: blur strength per tier and the phase, as attributes on the canvas wrapper (set
  // imperatively so a phase change never re-renders the scene graph).
  useEffect(() => {
    const apply = () => {
      const element = containerRef.current;
      if (!element) return;
      const state = presentationStore.getState();
      const phase = state.driven ? state.phase : "idle";
      const worldLive = worldStageLive();
      element.dataset.closeupBlur = state.tier;
      element.dataset.presentationPhase = phase;
      if (state.blurred && state.driven && !worldLive) element.dataset.presentationBlur = "on";
      else delete element.dataset.presentationBlur;
      // Tier B: the Mobile edge vignette (world.css) keys on this.
      if (worldLive) element.dataset.worldStage = "live";
      else delete element.dataset.worldStage;
      // Reduce motion: the camera cuts, so the view cross-fades instead of gliding.
      if (state.reduceMotion && (phase === "pushing" || phase === "returning")) {
        element.dataset.presentationCut = String(state.enteredAtMs);
      } else if (phase === "idle" || phase === "open") {
        delete element.dataset.presentationCut;
      }
    };
    apply();
    const unsubscribePresentation = presentationStore.subscribe(apply);
    const unsubscribeWorld = worldStageStore.subscribe(apply);
    return () => {
      unsubscribePresentation();
      unsubscribeWorld();
    };
  }, []);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const detach = runtime.attach(element);
    const onVisibility = () => {
      if (document.hidden) runtime.suspend();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onVisibility);
    return () => {
      detach();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onVisibility);
    };
  }, [runtime]);

  const onCursor = (cursor: ViewportCursor) => {
    setFreeLook(cursor === "free_look");
    if (cursor !== "free_look") setClassicCursor(cursor);
  };

  const scene = ZONE_SCENES[zoneId];
  const Scene = scene?.Scene;
  const sceneKey = scene?.level?.levelId ?? zoneId;
  const dpr = resolveViewportDpr(settings, {
    width: viewportSize.width,
    height: viewportSize.height,
    devicePixelRatio: typeof window === "undefined" ? 1 : window.devicePixelRatio || 1,
  });

  return (
    <div
      ref={containerRef}
      className="nd-viewport"
      data-zone-id={zoneId}
      data-graphics-tier={settings.tier}
      data-graphics-quality={settings.quality}
      style={freeLook ? { cursor: "grab" } : undefined}
    >
      {webGLAvailable && Scene ? (
        <Canvas
          aria-label="Game view"
          role="img"
          dpr={dpr}
          // three r180+ PCF is the soft (Vogel-disk) filter; kits set per-light `shadow-radius`.
          shadows={settings.maxShadowLights > 0 ? "percentage" : false}
          camera={{ fov: CAMERA_FOV_DEGREES, near: CAMERA_NEAR, far: CAMERA_FAR }}
          // Laptop/Ultra render through the composer's own MSAA buffer, so canvas MSAA would
          // only cost memory there; Mobile has neither.
          gl={{ antialias: false, powerPreference: "high-performance", stencil: false }}
          onCreated={({ gl }) => {
            gl.toneMapping = ACESFilmicToneMapping;
            gl.toneMappingExposure = RENDERER_LOOK.exposure;
            gl.outputColorSpace = SRGBColorSpace;
            // Focus returns here when a puzzle panel closes (docs/12 section 2.6 rule 4).
            gl.domElement.tabIndex = -1;
          }}
        >
          <Suspense fallback={null}>
            <PbrDetailScope enabled={usesDetailedPbr(graphicsPreset, settings.tier)} sceneKey={sceneKey}>
              <Scene
                // A continuous level keeps one scene across its zones (no remount on a seamless change).
                key={sceneKey}
                graphicsTier={settings.tier}
                timeOfDay={timeOfDay}
                sleuthMode={sleuthMode}
              />
            </PbrDetailScope>
          </Suspense>
          {!shot?.emptyStage && (
            <CharacterStandees zoneId={zoneId} graphicsTier={settings.tier} progress={progress} cinematicStandees={shot?.standees} activeSpeakerId={activeSpeakerId} />
          )}
          <WorldPuzzleStage runtime={runtime} />
          <DevDebugHandle runtime={runtime} />
          <EngineLoop
            runtime={runtime}
            zoneId={zoneId}
            containerRef={containerRef}
            markersRef={markersRef}
            onCursor={onCursor}
          />
        </Canvas>
      ) : (
        <p className="nd-viewport__notice" role="status">
          {webGLAvailable
            ? "This location has no 3D scene registered yet."
            : "WebGL 2 is unavailable in this browser, so the 3D view cannot start."}
        </p>
      )}
      <div ref={markersRef} className="nd-markers" data-reduce-motion={reduceMotion} aria-hidden="true" />
    </div>
  );
}

/**
 * Keeps the input layer alive while no canvas is mounted (the Title Screen), so a DualSense
 * can drive the menu with D-Pad snap and the Magnetic Sleuth Cursor.
 */
export function HudInputLoop() {
  const runtime = useEngineRuntime();
  useEffect(() => {
    // Keyboard and gamepad listeners bind to the window; pointer listeners (and pointer
    // capture) bind to the attach target. A detached element keeps capture away from the
    // menu's real buttons, which must keep receiving their own clicks.
    const detach = runtime.attach(document.createElement("div"));
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      runtime.frame(dt, now, {
        rect: { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight },
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      detach();
    };
  }, [runtime]);
  return null;
}
