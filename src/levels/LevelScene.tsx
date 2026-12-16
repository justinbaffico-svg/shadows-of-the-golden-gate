import { useFrame, useThree } from "@react-three/fiber";
import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, type ComponentType } from "react";
import * as THREE from "three";
import type { GraphicsTierId } from "../contracts/graphics.js";
import type { ZoneSceneProps } from "../scenes/types.js";
import {
  DistantBackdrop,
  PbrScope,
  ProceduralEnvironment,
  SkyDome,
  WaterSurface,
  waterPresetForTimeOfDay,
} from "../scenes/shared/index.js";
import { MarineLayer } from "../scenes/shared/marine-fog.js";
import { bayWeather, type BayWeather } from "../state/bay-weather.js";
import { useGameStore } from "../state/game-store.js";
import { useStoreSelector } from "../state/use-store.js";
import { skyPresetForTimeOfDay } from "../scenes/shared/sky.js";
import { coastalAtmosphere, resolveAtmosphere, type ResolvedAtmosphere } from "./atmosphere.js";
import { visibleChunkIds } from "./chunks.js";
import { setLevelLampGlow } from "./materials.js";
import { levelSession, setLevelLoading } from "./runtime/session.js";
import {
  KEY_LIGHT_ACTIVE_EPSILON,
  OUTDOOR_KEY_SHADOW_CONFIG,
  computeSnappedDirectionalShadowPose,
  isOutdoorKeyShadowEligible,
} from "./shadows.js";
import { originYawRad } from "./space.js";
import type { LevelAtmosphere, LevelMarkers, LevelVisibilityConfig, LevelZoneModule } from "./types.js";

const LevelGeometry = lazy(() => import("./LevelGeometry.js"));

/**
 * The shared scene of one continuous level (spec §3, §5): loads the glb, swaps placeholder
 * materials for the shared library, applies chunk / tier visibility, animates doors, pulses
 * highlight nodes, renders marker lights through the engine's light pool, and mounts each
 * hosted zone's reactive `Props` under its origin. One component per level, so the viewport
 * mounts it with the level id as key and a same-level zone change never remounts it.
 */

export interface LevelSceneSource<Z extends string = string> {
  readonly levelId: string;
  readonly markers: LevelMarkers<Z>;
  readonly atmosphere: LevelAtmosphere;
  /** Legacy (zone-local) modules; only `Props` is used. */
  readonly legacy: Readonly<Partial<Record<Z, Pick<LevelZoneModule<Z>, "Props">>>>;
  readonly visibility?: LevelVisibilityConfig;
}

/**
 * Chunks drawn now: the driver's live set (eye bands, door peeks, budget) when it runs, else
 * the plain `visibleFromZones` set for the session zone.
 */
export function useVisibleChunks<Z extends string>(source: LevelSceneSource<Z>, tier: GraphicsTierId): ReadonlySet<string> {
  const session = levelSession(source.levelId);
  const live = useStoreSelector(session, (state) => state.visibleChunks);
  const zoneId = useStoreSelector(session, (state) => state.zoneId) as Z | null;
  return useMemo(
    () => (live ? new Set(live) : visibleChunkIds(source.markers, zoneId, tier)),
    [live, source.markers, zoneId, tier],
  );
}

/** Marks the level as loading for the DOM vignette while the glb streams in. */
function LoadingMarker({ levelId }: { readonly levelId: string }) {
  useEffect(() => {
    setLevelLoading(levelId, true);
    return () => setLevelLoading(levelId, false);
  }, [levelId]);
  return null;
}

/** Seconds for the look to settle after a zone change (walking into a cave, down to a cellar). */
const ATMOSPHERE_BLEND_SECONDS = 0.45;
const KEY_LIGHT_DISTANCE = 40;

interface LiveLook {
  readonly fog: THREE.Color;
  fogDensity: number;
  readonly ambient: THREE.Color;
  ambientIntensity: number;
  readonly sky: THREE.Color;
  readonly ground: THREE.Color;
  hemisphereIntensity: number;
  readonly key: THREE.Color;
  keyIntensity: number;
  readonly keyDirection: THREE.Vector3;
  environmentIntensity: number;
  lampGlow: number;
}

function liveLookFrom(look: ResolvedAtmosphere, fallbackEnvironment: number): LiveLook {
  return {
    fog: new THREE.Color(look.fog.color),
    fogDensity: look.fog.density,
    ambient: new THREE.Color(look.ambient.color),
    ambientIntensity: look.ambient.intensity,
    sky: new THREE.Color(look.hemisphere.sky),
    ground: new THREE.Color(look.hemisphere.ground),
    hemisphereIntensity: look.hemisphere.intensity,
    key: new THREE.Color(look.key.color),
    keyIntensity: look.key.intensity,
    keyDirection: new THREE.Vector3(...look.key.direction).normalize(),
    environmentIntensity: look.environmentIntensity ?? fallbackEnvironment,
    lampGlow: look.lampGlow,
  };
}

/**
 * Fog, ambient, hemisphere and key light of the level, blended toward the look resolved for the
 * player's zone (`resolveAtmosphere`). Imperative on purpose: a zone change must not pop, and a
 * per-frame React render of light props would be wasteful.
 */
function BlendedLook({
  target,
  snapKey,
  castShadow,
}: {
  readonly target: ResolvedAtmosphere;
  readonly snapKey: string;
  readonly castShadow: boolean;
}) {
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);
  const fog = useMemo(() => new THREE.FogExp2(0x000000, 0), []);
  const ambientRef = useRef<THREE.AmbientLight>(null);
  const hemisphereRef = useRef<THREE.HemisphereLight>(null);
  const keyRef = useRef<THREE.DirectionalLight>(null);
  const live = useRef<LiveLook | null>(null);
  const snapped = useRef<string | null>(null);
  const goal = useMemo(() => liveLookFrom(target, scene.environmentIntensity), [target, scene]);

  useLayoutEffect(() => {
    const previous = scene.fog;
    scene.fog = fog;
    return () => {
      if (scene.fog === fog) scene.fog = previous;
    };
  }, [scene, fog]);

  const apply = (look: LiveLook) => {
    fog.color.copy(look.fog);
    fog.density = look.fogDensity;
    const ambient = ambientRef.current;
    if (ambient) {
      ambient.color.copy(look.ambient);
      ambient.intensity = look.ambientIntensity;
    }
    const hemisphere = hemisphereRef.current;
    if (hemisphere) {
      hemisphere.color.copy(look.sky);
      hemisphere.groundColor.copy(look.ground);
      hemisphere.intensity = look.hemisphereIntensity;
    }
    const key = keyRef.current;
    if (key) {
      key.color.copy(look.key);
      key.intensity = look.keyIntensity;
      key.visible = look.keyIntensity > KEY_LIGHT_ACTIVE_EPSILON;
      if (castShadow && key.visible) {
        computeSnappedDirectionalShadowPose(
          camera.position,
          look.keyDirection,
          {
            halfExtentMeters: OUTDOOR_KEY_SHADOW_CONFIG.halfExtentMeters,
            mapSizePx: key.shadow.mapSize.x || OUTDOOR_KEY_SHADOW_CONFIG.mapSizePx,
            lightDistanceMeters: OUTDOOR_KEY_SHADOW_CONFIG.lightDistanceMeters,
          },
          key.target.position,
          key.position,
        );
        key.target.updateMatrixWorld();
        key.updateMatrixWorld();
      } else {
        key.position.copy(look.keyDirection).multiplyScalar(-KEY_LIGHT_DISTANCE);
        key.target.position.set(0, 0, 0);
        key.target.updateMatrixWorld();
      }
    }
    scene.environmentIntensity = look.environmentIntensity;
    setLevelLampGlow(look.lampGlow);
  };

  // High/Ultra outdoor directional shadow frustum (±18 m around the player) and VRAM cleanup.
  useLayoutEffect(() => {
    const key = keyRef.current;
    if (!key) return;
    // Declare intent for the light pool so a pool write in the same frame cannot leave a stale
    // "authored" shadow behind (High -> Mobile -> Laptop must end with no key shadow).
    key.userData.shadowAuthored = castShadow;
    key.castShadow = castShadow;
    if (castShadow) {
      const half = OUTDOOR_KEY_SHADOW_CONFIG.halfExtentMeters;
      key.shadow.camera.left = -half;
      key.shadow.camera.right = half;
      key.shadow.camera.top = half;
      key.shadow.camera.bottom = -half;
      key.shadow.camera.near = OUTDOOR_KEY_SHADOW_CONFIG.nearMeters;
      key.shadow.camera.far = OUTDOOR_KEY_SHADOW_CONFIG.farMeters;
      key.shadow.camera.updateProjectionMatrix();
      key.shadow.radius = OUTDOOR_KEY_SHADOW_CONFIG.radius;
      key.shadow.bias = OUTDOOR_KEY_SHADOW_CONFIG.bias;
      key.shadow.normalBias = OUTDOOR_KEY_SHADOW_CONFIG.normalBias;
      const targetSize = OUTDOOR_KEY_SHADOW_CONFIG.mapSizePx;
      if (key.shadow.mapSize.x !== targetSize || key.shadow.mapSize.y !== targetSize) {
        key.shadow.mapSize.set(targetSize, targetSize);
        key.shadow.map?.dispose();
        key.shadow.map = null;
      }
    } else if (key.shadow.map) {
      key.shadow.map.dispose();
      key.shadow.map = null;
    }
    if (live.current) apply(live.current);
  }, [castShadow]);

  // Time-of-day or level changes snap; only zone changes blend.
  useLayoutEffect(() => {
    if (snapped.current !== snapKey || !live.current) {
      live.current = liveLookFrom(target, goal.environmentIntensity);
      snapped.current = snapKey;
      apply(live.current);
    }
  });

  useFrame((_, delta) => {
    const now = live.current;
    if (!now) return;
    const k = 1 - Math.exp(-Math.min(delta, 0.1) / (ATMOSPHERE_BLEND_SECONDS / 3));
    now.fog.lerp(goal.fog, k);
    now.fogDensity += (goal.fogDensity - now.fogDensity) * k;
    now.ambient.lerp(goal.ambient, k);
    now.ambientIntensity += (goal.ambientIntensity - now.ambientIntensity) * k;
    now.sky.lerp(goal.sky, k);
    now.ground.lerp(goal.ground, k);
    now.hemisphereIntensity += (goal.hemisphereIntensity - now.hemisphereIntensity) * k;
    now.key.lerp(goal.key, k);
    now.keyIntensity += (goal.keyIntensity - now.keyIntensity) * k;
    now.keyDirection.lerp(goal.keyDirection, k).normalize();
    now.environmentIntensity += (goal.environmentIntensity - now.environmentIntensity) * k;
    now.lampGlow += (goal.lampGlow - now.lampGlow) * k;
    apply(now);
  });

  return (
    <>
      <ambientLight ref={ambientRef} />
      <hemisphereLight ref={hemisphereRef} />
      {/* Non-shadow form light on Mobile/Laptop; tight ±18 m texel-snapped shadow on High/Ultra outdoor zones without a shadow spot. */}
      <directionalLight ref={keyRef} name="level_key_light" castShadow={castShadow} userData={{ shadowAuthored: castShadow }} />
    </>
  );
}

function LevelAtmosphereLayer<Z extends string>({
  source,
  tier,
  timeOfDay,
  weather,
}: {
  readonly weather: BayWeather | null;
  readonly source: LevelSceneSource<Z>;
  readonly tier: GraphicsTierId;
  readonly timeOfDay: ZoneSceneProps["timeOfDay"];
}) {
  const { atmosphere } = source;
  const isNight = timeOfDay !== "day";
  const zoneId = useStoreSelector(levelSession(source.levelId), (state) => state.zoneId);
  // The level's own (outdoor) look drives the sky, the backdrop haze and the IBL preset; the
  // zone's resolved look drives the lights and fog the player stands in.
  const levelLook = useMemo(() => resolveAtmosphere(atmosphere, null, isNight), [atmosphere, isNight]);
  const zoneLook = useMemo(
    () => coastalAtmosphere(resolveAtmosphere(atmosphere, zoneId, isNight), zoneId, weather, isNight),
    [atmosphere, zoneId, isNight, weather],
  );
  const fog = levelLook.fog;
  const environmentIntensity = levelLook.environmentIntensity;
  const exterior = atmosphere.exterior;
  const visible = useVisibleChunks(source, tier);
  const showExterior = !!exterior && exterior.chunkIds.some((chunkId) => visible.has(chunkId));
  const skyPreset = exterior?.skyPreset === "timeOfDay" ? skyPresetForTimeOfDay(timeOfDay) : exterior?.skyPreset;
  const outdoorKeyShadow = useMemo(
    () => isOutdoorKeyShadowEligible(source.markers, zoneId as Z | null, tier, atmosphere, isNight),
    [source.markers, zoneId, tier, atmosphere, isNight],
  );
  return (
    <>
      <ProceduralEnvironment
        preset={atmosphere.environmentPreset}
        timeOfDay={timeOfDay}
        tier={tier}
        {...(environmentIntensity !== undefined ? { intensity: environmentIntensity } : {})}
      />
      <BlendedLook target={zoneLook} snapKey={`${source.levelId}|${timeOfDay}`} castShadow={outdoorKeyShadow} />
      {showExterior && skyPreset && (
        <SkyDome preset={skyPreset} horizonColor={fog.color} tier={tier} baySky={timeOfDay !== "storm_1907"} />
      )}
      {showExterior && exterior?.backdropPreset && (
        <DistantBackdrop
          preset={exterior.backdropPreset}
          tier={tier}
          timeOfDay={timeOfDay}
          hazeColor={fog.color}
          {...(exterior.backdropRotationY !== undefined ? { rotationY: exterior.backdropRotationY } : {})}
        />
      )}
      {showExterior && exterior?.water && (
        <WaterSurface
          tier={tier}
          preset={waterPresetForTimeOfDay(timeOfDay)}
          exterior
          bayView={exterior.water.bayView}
          position={[exterior.water.center?.[0] ?? 0, exterior.water.y, exterior.water.center?.[1] ?? 0]}
          size={exterior.water.size ?? [600, 600]}
        />
      )}
    </>
  );
}

function HostedProps<Z extends string>({
  source,
  props,
}: {
  readonly source: LevelSceneSource<Z>;
  readonly props: ZoneSceneProps;
}) {
  const session = levelSession(source.levelId);
  const zoneId = useStoreSelector(session, (state) => state.zoneId) as Z | null;
  const doorOpen = useStoreSelector(session, (state) => state.doorOpen);
  const live = useStoreSelector(session, (state) => state.propsZones);
  const mounted = useMemo(() => {
    if (live) return new Set(live as readonly Z[]);
    const zones = new Set<Z>();
    for (const zone of source.markers.zones) {
      if (!source.legacy[zone.zoneId]?.Props) continue;
      if (props.graphicsTier !== "mobile" || zone.zoneId === zoneId) {
        zones.add(zone.zoneId);
        continue;
      }
      // Mobile: the current zone plus zones sharing an open door with it.
      const linked = source.markers.doors.some(
        (door) =>
          (doorOpen[door.doorId] ?? 0) > 0
          && ((door.fromZoneId === zoneId && door.toZoneId === zone.zoneId)
            || (door.toZoneId === zoneId && door.fromZoneId === zone.zoneId)),
      );
      if (linked) zones.add(zone.zoneId);
    }
    return zones;
  }, [source, props.graphicsTier, zoneId, doorOpen, live]);

  return (
    <PbrScope tier={props.graphicsTier}>
      {source.markers.zones
        .filter((zone) => mounted.has(zone.zoneId) && source.legacy[zone.zoneId]?.Props)
        .map((zone) => {
          const Props = source.legacy[zone.zoneId]!.Props!;
          return (
            <group
              key={zone.zoneId}
              name={`level_props_${zone.zoneId}`}
              position={zone.origin.position as [number, number, number]}
              rotation={[0, originYawRad(zone.origin), 0]}
            >
              <Props {...props} />
            </group>
          );
        })}
    </PbrScope>
  );
}

/** Builds the one shared Scene component for a level. */
export function createLevelScene<Z extends string>(source: LevelSceneSource<Z>): ComponentType<ZoneSceneProps> {
  function LevelScene(props: ZoneSceneProps) {
    const weather = useGameStore((state) => bayWeather(source.levelId, props.timeOfDay, state.progress));
    const scene = (
      <group name={`level_${source.levelId}`}>
        <LevelAtmosphereLayer source={source} tier={props.graphicsTier} timeOfDay={props.timeOfDay} weather={weather} />
        <Suspense fallback={<LoadingMarker levelId={source.levelId} />}>
          <LevelGeometry source={source} tier={props.graphicsTier} lampsLit={props.timeOfDay !== "day"} />
        </Suspense>
        <HostedProps source={source} props={props} />
      </group>
    );
    return weather ? <MarineLayer weather={weather} time={props.timeOfDay}>{scene}</MarineLayer> : scene;
  }
  LevelScene.displayName = `LevelScene(${source.levelId})`;
  return LevelScene;
}
