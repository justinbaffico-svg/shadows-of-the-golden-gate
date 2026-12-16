import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type ComponentType, type RefObject } from "react";
import { ACESFilmicToneMapping, SRGBColorSpace, type PerspectiveCamera } from "three";
import type { GraphicsTierId } from "../../contracts/graphics.js";
import { TIME_OF_DAY_IDS, type TimeOfDay } from "../../contracts/zones.js";
import { ADOPTED_LEVELS } from "../../scenes/index.js";
import type { ZoneSceneProps } from "../../scenes/types.js";
import { level0FixtureAtmosphere } from "../atmospheres/level_0_fixture.js";
import { LEVEL_ATMOSPHERES } from "../registry.js";
import { levelLoadingStore } from "../runtime/session.js";
import type { AdoptedLevel } from "../types.js";
import { LEVEL_TIER_LIGHT_CAPS } from "../chunks.js";
import {
  RENDERER_LOOK,
  enforceLightPool,
  loadZoneGraphicsBudgets,
  resolvePostFx,
  type GovernorSettings,
} from "../../engine/graphics/index.js";
import { PostPipeline } from "../../engine/graphics/post/PostPipeline.js";
import type { ColorGradeName } from "../../engine/graphics/post/post-config.js";
import { gameStore, useStoreSelector } from "../../state/index.js";
import { getSoundEngine, unlockAudio } from "../../ui/audio.js";
import { CentreReticle, FocusPromptFrame } from "../../ui/Hud.js";
import { LevelLoadingVignette } from "../../ui/LevelLoadingVignette.js";
import { EraThemeProvider } from "../../ui/theme/index.js";
import { createFixtureLegacyModules, fixtureDefinition, FIXTURE_LEVEL_ID } from "../fixture.js";
import { hostLevel } from "../host.js";
import { LevelDevRuntime } from "./level-dev-runtime.js";
import "../../ui/hud.css";

/**
 * Dev-only entry: `?level=<levelId>[&tier=mobile|laptop|ultra]` boots straight into Free-Roam
 * inside a level (the fixture or any canonical level) with a synthetic state (no title, no game
 * store writes, no saves). Overlay: current zone id, support id, fps, visible triangles,
 * collision revision.
 *
 * Capture parameters (QA stills, `scripts/qa-level-captures.mjs`):
 *   `zone=<zoneId>`        start zone (chunk visibility, lights and props follow it)
 *   `time=day|night|storm_1907`
 *   `eye=x,y,z&look=x,y,z` fixed camera in level space (three.js metres); input is ignored
 *   `hud=0`                hide the overlay and reticle
 * `window.__sotggCapture.ready` turns true once the glb is in and the view has settled.
 */

type DevHosted = AdoptedLevel<string> & { readonly Scene: ComponentType<ZoneSceneProps> };

function devLevel(levelId: string): DevHosted | undefined {
  if (levelId === FIXTURE_LEVEL_ID) {
    const definition = fixtureDefinition();
    return hostLevel(definition, createFixtureLegacyModules(definition.markers)) as unknown as DevHosted;
  }
  const adopted = ADOPTED_LEVELS[levelId] as unknown as AdoptedLevel<string> | undefined;
  if (!adopted) return undefined;
  return { ...adopted, Scene: adopted.modules[adopted.zoneIds[0]!]!.Scene };
}

const DEV_LEVEL_IDS = [FIXTURE_LEVEL_ID, ...Object.keys(ADOPTED_LEVELS)];

interface DevView {
  readonly zoneId: string | null;
  readonly timeOfDay: TimeOfDay;
  readonly eye: readonly [number, number, number] | null;
  readonly look: readonly [number, number, number] | null;
  readonly hud: boolean;
}

function vec3FromUrl(value: string | null): readonly [number, number, number] | null {
  if (!value) return null;
  const parts = value.split(",").map(Number);
  return parts.length === 3 && parts.every(Number.isFinite) ? [parts[0]!, parts[1]!, parts[2]!] : null;
}

function viewFromUrl(): DevView {
  const params = new URLSearchParams(location.search);
  const time = params.get("time");
  return {
    zoneId: params.get("zone"),
    timeOfDay: (TIME_OF_DAY_IDS as readonly string[]).includes(time ?? "") ? (time as TimeOfDay) : "day",
    eye: vec3FromUrl(params.get("eye")),
    look: vec3FromUrl(params.get("look")),
    hud: params.get("hud") !== "0",
  };
}

/** Frames rendered with the glb loaded before a capture is considered settled. */
const CAPTURE_SETTLE_FRAMES = 90;

function tierFromUrl(): GraphicsTierId {
  const tier = new URLSearchParams(location.search).get("tier");
  return tier === "mobile" || tier === "ultra" ? tier : "laptop";
}

function devSettings(tier: GraphicsTierId, zoneId: string | null): GovernorSettings {
  // The fixture has no canonical budget; the parlor's tier budget stands in for fog/post modes.
  const zones = loadZoneGraphicsBudgets().zones;
  const budget = (zones.find((zone) => zone.zoneId === zoneId) ?? zones[0]!).tiers[tier];
  const caps = LEVEL_TIER_LIGHT_CAPS[tier];
  return {
    tier,
    quality: tier,
    dpr: Math.min(window.devicePixelRatio || 1, tier === "mobile" ? 1.25 : 1.5),
    maxPointLights: caps.point,
    maxShadowLights: caps.shadow,
    shadowMapSizePx: tier === "ultra" ? 2048 : 1024,
    fogMode: budget.fogMode,
    postProcessingMode: budget.postProcessingMode,
    targetFps: budget.targetFps,
  };
}

function DevLoop({
  runtime,
  settings,
  containerRef,
  grade,
  view,
}: {
  readonly runtime: LevelDevRuntime<string>;
  readonly settings: GovernorSettings;
  readonly containerRef: RefObject<HTMLDivElement | null>;
  readonly grade: ColorGradeName;
  readonly view: DevView;
}) {
  const post = useRef<PostPipeline | null>(null);
  const triangles = useRef(0);
  const settled = useRef(0);
  const { scene, camera, gl } = useThree();

  useEffect(() => {
    const target = window as unknown as { __sotgg?: unknown };
    target.__sotgg = { scene, camera, renderer: gl, gameStore, levelDev: runtime };
    return () => {
      delete target.__sotgg;
    };
  }, [scene, camera, gl, runtime]);

  useEffect(
    () => () => {
      post.current?.dispose();
      post.current = null;
    },
    [],
  );

  useFrame((_, delta) => {
    const now = performance.now();
    const bounds = containerRef.current?.getBoundingClientRect();
    const rect = bounds
      ? { left: bounds.left, top: bounds.top, width: bounds.width, height: bounds.height }
      : { left: 0, top: 0, width: gl.domElement.clientWidth, height: gl.domElement.clientHeight };
    runtime.frame(delta, now, camera as PerspectiveCamera, rect, triangles.current);
    camera.position.copy(runtime.controller.pose.eye);
    camera.quaternion.copy(runtime.controller.pose.quaternion);
    if (view.eye) {
      camera.position.set(view.eye[0], view.eye[1], view.eye[2]);
      if (view.look) camera.lookAt(view.look[0], view.look[1], view.look[2]);
    }
    camera.updateMatrixWorld();
    enforceLightPool(scene, camera.position, settings);

    const fx = resolvePostFx(settings.tier, { mode: settings.postProcessingMode, maxSamples: gl.capabilities.maxSamples ?? 0 });
    if (fx.enabled && !post.current) post.current = new PostPipeline({ renderer: gl, scene, camera, settings: fx, grade });
    gl.info.autoReset = false;
    gl.info.reset();
    if (post.current) post.current.render(camera, delta);
    else gl.render(scene, camera);
    triangles.current = gl.info.render.triangles;

    const loaded = levelLoadingStore.getState().loadingLevelId === null && triangles.current > 0;
    settled.current = loaded ? settled.current + 1 : 0;
    (window as unknown as { __sotggCapture?: unknown }).__sotggCapture = {
      ready: settled.current >= CAPTURE_SETTLE_FRAMES,
      triangles: triangles.current,
      calls: gl.info.render.calls,
      zoneId: runtime.currentZoneId,
    };
  }, 1);
  return null;
}

function DevOverlay({ runtime }: { readonly runtime: LevelDevRuntime<string> }) {
  const status = useStoreSelector(runtime.status, (state) => state);
  return (
    <>
      <div
        className="nd-hud-frame nd-hud-beveled-glass"
        data-testid="level-dev-overlay"
        style={{
          position: "absolute",
          top: 12,
          left: 12,
          zIndex: 50,
          padding: "8px 12px",
          font: "12px/1.5 ui-monospace, Menlo, monospace",
          pointerEvents: "none",
          whiteSpace: "pre",
        }}
      >
        {`level  ${runtime.level.levelId}\nzone   ${status.zoneId}\nsupport ${status.supportId}\nfps    ${status.fps}\ntris   ${status.triangles.toLocaleString()}\ncollision rev ${status.collisionRevision}`}
      </div>
      {status.toast && (
        <p className="nd-hud-frame nd-hud-beveled-glass" style={{ position: "absolute", top: 12, right: 12, zIndex: 50, padding: "8px 12px" }}>
          {status.toast}
        </p>
      )}
      <CentreReticle
        showPrompt={status.focusLabel !== null}
        prompt={status.focusLabel ? <FocusPromptFrame anchored label={status.focusLabel} /> : undefined}
      />
    </>
  );
}

export function LevelDevApp({ levelId }: { readonly levelId: string }) {
  const hosted = useMemo(() => devLevel(levelId), [levelId]);
  const [tier] = useState(tierFromUrl);
  const [view] = useState(viewFromUrl);
  const startZone = hosted && view.zoneId && hosted.zoneIds.includes(view.zoneId) ? view.zoneId : undefined;
  const settings = useMemo(() => devSettings(tier, startZone ?? hosted?.zoneIds[0] ?? null), [tier, startZone, hosted]);
  const containerRef = useRef<HTMLDivElement>(null);
  const runtime = useMemo(
    () =>
      hosted
        ? new LevelDevRuntime<string>(hosted as never, startZone, (position) => {
            try {
              getSoundEngine().playCue("sfx_floorboard_creak_02", { position: [position[0], position[1], position[2]] });
            } catch {
              // Flavour only.
            }
          })
        : undefined,
    [hosted, startZone],
  );

  if (runtime) {
    runtime.tier = tier;
    runtime.fixedEye = view.eye;
  }
  useEffect(() => {
    const element = containerRef.current;
    if (!element || !runtime) return undefined;
    const detach = runtime.attach(element);
    return () => {
      detach();
    };
  }, [runtime]);
  // No dispose on unmount: StrictMode's mount/unmount/mount would kill the live runtime, and the
  // dev page owns it for its whole lifetime.

  if (!hosted || !runtime) {
    return <p style={{ padding: 24, fontFamily: "sans-serif" }}>Unknown dev level "{levelId}". Known: {DEV_LEVEL_IDS.join(", ")}</p>;
  }
  const { Scene } = hosted;
  const atmosphere = hosted.levelId === FIXTURE_LEVEL_ID ? level0FixtureAtmosphere : LEVEL_ATMOSPHERES[hosted.levelId];
  const grade: ColorGradeName = atmosphere?.colorGrade ?? "neutral";

  return (
    <EraThemeProvider className="nd-game-root" theme="2026" syncDocumentRoot>
      <div
        ref={containerRef}
        className="nd-viewport"
        data-level-id={hosted.levelId}
        data-graphics-tier={tier}
        style={{ cursor: "grab" }}
        onPointerDownCapture={unlockAudio}
        onKeyDownCapture={unlockAudio}
      >
        <Canvas
          aria-label="Level dev view"
          dpr={settings.dpr}
          shadows={settings.maxShadowLights > 0 ? "percentage" : false}
          camera={{ fov: 62, near: 0.08, far: 260 }}
          gl={{ antialias: false, powerPreference: "high-performance", stencil: false }}
          onCreated={({ gl }) => {
            gl.toneMapping = ACESFilmicToneMapping;
            gl.toneMappingExposure = RENDERER_LOOK.exposure;
            gl.outputColorSpace = SRGBColorSpace;
          }}
        >
          <Scene graphicsTier={tier} timeOfDay={view.timeOfDay} sleuthMode="amateur" />
          <DevLoop runtime={runtime} settings={settings} containerRef={containerRef} grade={grade} view={view} />
        </Canvas>
        <LevelLoadingVignette />
      </div>
      {view.hud && (
        <div className="nd-hud-layer">
          <DevOverlay runtime={runtime} />
        </div>
      )}
    </EraThemeProvider>
  );
}
