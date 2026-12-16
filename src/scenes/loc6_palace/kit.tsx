import "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { GraphicsTierId, PointLightPoolEntry } from "../../contracts/graphics.js";
import type { TimeOfDay } from "../../contracts/zones.js";
import { DistantBackdrop } from "../shared/backdrop.js";
import { ProceduralEnvironment } from "../shared/environment.js";
import { Pbr, usePbrMaterial } from "../shared/materials.js";
import { SkyDome, skyPresetForTimeOfDay } from "../shared/sky.js";
import { SceneFog } from "../shared/fog.js";
import { getSoftEdgeAlphaTexture } from "../shared/materials.js";

export type Vector3Tuple = readonly [x: number, y: number, z: number];
export type QuaternionTuple = readonly [x: number, y: number, z: number, w: number];

export interface InstanceTransform {
  readonly position: Vector3Tuple;
  readonly rotation?: Vector3Tuple;
  readonly scale?: Vector3Tuple;
}

/**
 * Computes a unit quaternion `[x, y, z, w]` oriented from `eye` toward `target`
 * with world-up `[0, 1, 0]` using a right-handed camera convention (-Z forward).
 */
export function buildLookAtQuaternion(
  eye: Vector3Tuple,
  target: Vector3Tuple,
): QuaternionTuple {
  const m = new THREE.Matrix4();
  const eyeVec = new THREE.Vector3(eye[0], eye[1], eye[2]);
  const targetVec = new THREE.Vector3(target[0], target[1], target[2]);
  const upVec = new THREE.Vector3(0, 1, 0);
  m.lookAt(eyeVec, targetVec, upVec);
  const q = new THREE.Quaternion().setFromRotationMatrix(m).normalize();
  return [q.x, q.y, q.z, q.w] as const;
}

/**
 * Helper to create a `PointLightPoolEntry` strictly obeying `docs/06` & `ZoneGpuDescriptorSchema`:
 * - `castShadow: false` ALWAYS (6x cubemap shadow multiplier forbidden)
 * - `maxDistanceMeters: 5.5` (`<= 6.0`)
 * - `decay: 2`
 * - `usesEmissiveHaloSprite: true`
 */
export function createPalacePointLightPoolEntries(
  zonePrefix: string,
  count: number,
): PointLightPoolEntry[] {
  return Array.from({ length: count }, (_, idx) => ({
    lightId: `${zonePrefix}_pt_0${idx + 1}`,
    type: "PointLight" as const,
    castShadow: false as const,
    maxDistanceMeters: 5.5,
    decay: 2 as const,
    usesEmissiveHaloSprite: true,
  }));
}

export const PALACE_PALETTE = {
  travertineBase: "#d8be96",
  travertineWarm: "#c9aa7c",
  travertineShadow: "#8d714d",
  travertinePlinth: "#b7986c",
  cofferedDomeStone: "#bfa176",
  agedBronze: "#5d482e",
  verdigrisBronze: "#3d6458",
  polishedBrass1915: "#d6a848",
  porcelainInsulator: "#ece8df",
  castIronConduit: "#2a3036",
  concreteVault: "#51565a",
  lagoonMirrorWater: "#08131c",
  scintillatorAmber: "#ffaa3b",
  scintillatorTerraCotta: "#e86f38",
  scintillatorViolet: "#9a55f2",
  scintillatorIvory: "#ffe6a3",
  lidarCyan: "#1ee6ff",
  lidarDeepTeal: "#008da5",
  stageObsidian: "#121820",
  velvetCurtain: "#26172e",
  daySky: "#9eb3c2",
  dayFog: "#adc0cd",
  nightSky: "#09111b",
  nightFog: "#0d1824",
  vaultDark: "#121519",
  vaultFog: "#171c22",
} as const;

export interface PalaceLightNodeSpec {
  readonly lightId: string;
  readonly position: Vector3Tuple;
  readonly color: string;
  readonly intensity: number;
  readonly distance?: number;
}

export interface PalaceAtmosphereProps {
  readonly graphicsTier: GraphicsTierId;
  readonly timeOfDay: TimeOfDay;
  readonly isOutdoor: boolean;
}

/**
 * Renders Marina District "Karl the Fog" `<fogExp2>`, sky/vault background color,
 * baked-lightmap fill approximations, and tier-adaptive mist drift planes.
 */
export function PalaceAtmosphereAndFog({
  graphicsTier,
  timeOfDay,
  isOutdoor,
}: PalaceAtmosphereProps) {
  const isNight = timeOfDay !== "day";

  const bgColor = !isOutdoor
    ? PALACE_PALETTE.vaultDark
    : isNight
      ? PALACE_PALETTE.nightSky
      : PALACE_PALETTE.daySky;

  const fogColor = !isOutdoor
    ? PALACE_PALETTE.vaultFog
    : isNight
      ? PALACE_PALETTE.nightFog
      : PALACE_PALETTE.dayFog;

  const fogDensity = !isOutdoor
    ? isNight
      ? 0.032
      : 0.024
    : isNight
      ? 0.022
      : 0.012;

  const ambientIntensity = !isOutdoor
    ? isNight
      ? 0.34
      : 0.42
    : isNight
      ? 0.38
      : 0.72;

  const mistLayerCount =
    graphicsTier === "ultra" ? 4 : graphicsTier === "laptop" ? 3 : 2;
  // Outdoors the foggy-bay IBL supplies part of the fill; the vault keeps its authored fill.
  const fillScale = isOutdoor ? 0.75 : 1;

  return (
    <group name="palace-atmosphere-and-fog">
      <color attach="background" args={[bgColor]} />
      <SceneFog color={fogColor} density={fogDensity} />
      <ProceduralEnvironment
        preset={isOutdoor ? "foggyBay" : "wharfInterior"}
        timeOfDay={timeOfDay}
        tier={graphicsTier}
      />
      {isOutdoor && (
        <>
          <SkyDome
            preset={skyPresetForTimeOfDay(timeOfDay)}
            horizonColor={fogColor}
            tier={graphicsTier}
          />
          <DistantBackdrop
            tier={graphicsTier}
            preset="marinaPalace"
            timeOfDay={timeOfDay}
            hazeColor={fogColor}
          />
        </>
      )}

      <ambientLight
        color={isNight ? "#98b8d6" : "#fff1dc"}
        intensity={ambientIntensity * fillScale}
      />
      <hemisphereLight
        args={[
          isNight ? "#224663" : "#bcd4e6",
          isNight ? "#3a2918" : "#7a6448",
          (isNight ? 0.45 : 0.68) * fillScale,
        ]}
      />

      {/* Tier-adaptive Marina fog drift planes */}
      {isOutdoor &&
        Array.from({ length: mistLayerCount }, (_, idx) => {
          const zOffset = -8 + idx * 6.5;
          const yHeight = 1.1 + idx * 0.75;
          return (
            <mesh
              key={`marina-mist-plane-${idx}`}
              position={[0, yHeight, zOffset]}
              rotation={[-Math.PI * 0.04, idx * 0.22, 0]}
            >
              <planeGeometry args={[34, 4.5, 1, 1]} />
              <meshBasicMaterial
                color={isNight ? "#1a3347" : "#cad8e3"}
                transparent
                opacity={isNight ? 0.09 : 0.06}
                alphaMap={getSoftEdgeAlphaTexture()}
                depthWrite={false}
                side={THREE.DoubleSide}
              />
            </mesh>
          );
        })}
    </group>
  );
}

export interface PalacePointLightPoolProps {
  readonly graphicsTier: GraphicsTierId;
  readonly lights: readonly PalaceLightNodeSpec[];
  readonly tierCaps: Readonly<Record<GraphicsTierId, number>>;
  readonly timeOfDay: TimeOfDay;
}

/**
 * Strictly non-shadow `PointLight` pool (`castShadow={false}`, `distance <= 5.5`, `decay={2}`)
 * paired with camera-facing / spherical emissive halo meshes per `docs/06`.
 */
export function PalacePointLightPool({
  graphicsTier,
  lights,
  tierCaps,
  timeOfDay,
}: PalacePointLightPoolProps) {
  const activeCap = tierCaps[graphicsTier];
  const activeLights = lights.slice(0, activeCap);
  const intensityScale = timeOfDay === "day" ? 0.68 : 1.0;

  return (
    <group name="palace-point-light-pool">
      {activeLights.map((light) => {
        const clampedDistance = Math.min(light.distance ?? 5.5, 5.5);
        return (
          <group key={light.lightId} position={light.position}>
            <pointLight
              name={light.lightId}
              castShadow={false}
              color={light.color}
              intensity={light.intensity * intensityScale}
              distance={clampedDistance}
              decay={2}
            />
            {/* Emissive halo mesh matching usesEmissiveHaloSprite: true */}
            <mesh name={`${light.lightId}_emissive_halo`}>
              <sphereGeometry args={[0.16, 8, 6]} />
              <meshBasicMaterial
                color={light.color}
                transparent
                opacity={0.78}
                depthWrite={false}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

export interface PalaceShadowCasterRigProps {
  readonly graphicsTier: GraphicsTierId;
  readonly timeOfDay: TimeOfDay;
  readonly zonePrefix: string;
  readonly mode: "outdoor_dual" | "vault_single_spot";
  readonly keyPosition: Vector3Tuple;
  readonly rimPosition?: Vector3Tuple;
}

/**
 * Tier-gated shadow caster rig obeying `zone-graphics-budgets.json`:
 * - `mobile`: 0 shadow casters
 * - `laptop`: 1 shadow caster (`1024x1024`)
 * - `ultra`: 2 shadow casters (`2048x2048`) for `outdoor_dual`, or 1 for `vault_single_spot`
 */
export function PalaceShadowCasterRig({
  graphicsTier,
  timeOfDay,
  zonePrefix,
  mode,
  keyPosition,
  rimPosition = [-9, 11, 7],
}: PalaceShadowCasterRigProps) {
  if (graphicsTier === "mobile") {
    return null;
  }

  const shadowMapSize = graphicsTier === "ultra" ? 2048 : 1024;
  const isNight = timeOfDay !== "day";

  if (mode === "vault_single_spot") {
    return (
      <group name={`${zonePrefix}-shadow-casters`}>
        <spotLight
          name={`${zonePrefix}_key_spot_01`}
          position={keyPosition}
          angle={0.68}
          penumbra={0.45}
          intensity={isNight ? 2.6 : 2.2}
          distance={18}
          decay={2}
          color={PALACE_PALETTE.scintillatorAmber}
          castShadow={true}
          shadow-mapSize-width={shadowMapSize}
          shadow-mapSize-height={shadowMapSize}
          shadow-bias={-0.0002}
        />
      </group>
    );
  }

  return (
    <group name={`${zonePrefix}-shadow-casters`}>
      <directionalLight
        name={`${zonePrefix}_key_light_01`}
        position={keyPosition}
        intensity={isNight ? 1.45 : 2.1}
        color={isNight ? "#ffd296" : "#fff4df"}
        castShadow={true}
        shadow-mapSize-width={shadowMapSize}
        shadow-mapSize-height={shadowMapSize}
        shadow-camera-near={1}
        shadow-camera-far={48}
        shadow-camera-left={-22}
        shadow-camera-right={22}
        shadow-camera-top={22}
        shadow-camera-bottom={-22}
        shadow-bias={-0.0002}
      />
      {graphicsTier === "ultra" && (
        <spotLight
          name={`${zonePrefix}_rim_spot_02`}
          position={rimPosition}
          angle={0.58}
          penumbra={0.5}
          intensity={isNight ? 2.4 : 1.5}
          distance={32}
          decay={2}
          color={PALACE_PALETTE.lidarCyan}
          castShadow={true}
          shadow-mapSize-width={shadowMapSize}
          shadow-mapSize-height={shadowMapSize}
          shadow-bias={-0.0002}
        />
      )}
    </group>
  );
}

interface InstancedBatchHookProps {
  readonly transforms: readonly InstanceTransform[];
  readonly maxCount: number;
}

function useInstancedTransforms({ transforms, maxCount }: InstancedBatchHookProps) {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const activeSlice = useMemo(
    () => transforms.slice(0, maxCount),
    [transforms, maxCount],
  );

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < activeSlice.length; i++) {
      const item = activeSlice[i];
      if (!item) continue;
      dummy.position.set(item.position[0], item.position[1], item.position[2]);
      if (item.rotation) {
        dummy.rotation.set(item.rotation[0], item.rotation[1], item.rotation[2]);
      } else {
        dummy.rotation.set(0, 0, 0);
      }
      if (item.scale) {
        dummy.scale.set(item.scale[0], item.scale[1], item.scale[2]);
      } else {
        dummy.scale.set(1, 1, 1);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.count = activeSlice.length;
    mesh.instanceMatrix.needsUpdate = true;
    return () => {
      mesh.geometry.dispose();
    };
  }, [activeSlice]);

  return { meshRef, count: activeSlice.length };
}

export interface PalaceTierDetailProps {
  readonly graphicsTier: GraphicsTierId;
  readonly radius?: number;
  readonly heightY?: number;
}

/**
 * Tier-scaled 1915 Greco-Roman carved travertine entablature friezes, dentil moldings,
 * and classical architrave rings so both geometry detail and draw calls scale cleanly across tiers.
 */
export function PalaceArchitecturalFriezeDetail({
  graphicsTier,
  radius = 10.5,
  heightY = 9.2,
}: PalaceTierDetailProps) {
  const segmentRingCount =
    graphicsTier === "ultra" ? 14 : graphicsTier === "laptop" ? 8 : 3;
  const radialSegs =
    graphicsTier === "ultra" ? 36 : graphicsTier === "laptop" ? 24 : 20;
  const tubularSegs =
    graphicsTier === "ultra" ? 64 : graphicsTier === "laptop" ? 40 : 32;

  return (
    <group name="palace-architectural-frieze-detail">
      {Array.from({ length: segmentRingCount }, (_, idx) => {
        const y = heightY + (idx % 4) * 0.42;
        const r = radius - (idx % 3) * 0.35;
        return (
          <mesh
            key={`frieze-ring-${idx}`}
            position={[0, y, 0]}
            rotation={[Math.PI * 0.5, 0, idx * 0.25]}
            castShadow={false}
            receiveShadow={true}
          >
            <torusGeometry args={[r, 0.14, radialSegs, tubularSegs]} />
            <Pbr
              kind="plaster"
              color={
                idx % 2 === 0
                  ? PALACE_PALETTE.travertineBase
                  : PALACE_PALETTE.travertinePlinth
              }
            />
          </mesh>
        );
      })}
    </group>
  );
}

export interface InstancedBatchProps {
  readonly meshId: string;
  readonly transforms: readonly InstanceTransform[];
  readonly instanceCount: number;
  readonly castShadow?: boolean;
  readonly receiveShadow?: boolean;
}

/**
 * Instanced 1915 Greco-Roman fluted Corinthian columns (`corinthian_colonnade_flutes` / `rotunda_corinthian_columns`).
 * Cylinder(40 radial, 16 height) = 40 * 16 * 2 + 40 * 2 = 1,360 triangles per instance.
 */
export function InstancedCorinthianColumns({
  meshId,
  transforms,
  instanceCount,
  castShadow = true,
  receiveShadow = true,
}: InstancedBatchProps) {
  const { meshRef, count } = useInstancedTransforms({
    transforms,
    maxCount: instanceCount,
  });
  const material = usePbrMaterial("plaster", { color: PALACE_PALETTE.travertineBase });

  return (
    <instancedMesh
      ref={meshRef}
      name={meshId}
      args={[undefined, undefined, count]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    >
      <cylinderGeometry args={[0.58, 0.68, 9.6, 40, 16]} />
      <primitive object={material} attach="material" />
    </instancedMesh>
  );
}

/**
 * Instanced monumental travertine urn pedestals & weeping-maiden frieze plinths
 * (`monumental_urn_pedestals` / `weeping_maiden_colonnade_plinths`).
 * Cylinder(32 radial, 12 height) = 32 * 12 * 2 + 32 * 2 = 832 triangles per instance.
 */
export function InstancedUrnPedestals({
  meshId,
  transforms,
  instanceCount,
  castShadow = true,
  receiveShadow = true,
}: InstancedBatchProps) {
  const { meshRef, count } = useInstancedTransforms({
    transforms,
    maxCount: instanceCount,
  });
  const material = usePbrMaterial("plaster", { color: PALACE_PALETTE.travertinePlinth });

  return (
    <instancedMesh
      ref={meshRef}
      name={meshId}
      args={[undefined, undefined, count]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    >
      <cylinderGeometry args={[0.92, 0.78, 2.4, 32, 12]} />
      <primitive object={material} attach="material" />
    </instancedMesh>
  );
}

/**
 * Instanced keynote stage overhead truss RGB & LiDAR spotlight cans (`keynote_truss_spots`).
 * Cylinder(20 radial, 4 height) = 20 * 4 * 2 + 20 * 2 = 200 triangles per instance.
 */
export function InstancedKeynoteTrussSpots({
  meshId,
  transforms,
  instanceCount,
}: InstancedBatchProps) {
  const { meshRef, count } = useInstancedTransforms({
    transforms,
    maxCount: instanceCount,
  });

  return (
    <instancedMesh
      ref={meshRef}
      name={meshId}
      args={[undefined, undefined, count]}
      castShadow={false}
      receiveShadow={false}
    >
      <cylinderGeometry args={[0.18, 0.24, 0.52, 20, 4]} />
      <meshStandardMaterial
        color={PALACE_PALETTE.stageObsidian}
        emissive={PALACE_PALETTE.lidarCyan}
        emissiveIntensity={0.85}
        roughness={0.32}
        metalness={0.78}
      />
    </instancedMesh>
  );
}

/**
 * Instanced travertine lagoon balustrade posts (`lagoon_balustrade_posts`).
 * Cylinder(16 radial, 6 height) = 16 * 6 * 2 + 16 * 2 = 224 triangles per instance.
 */
export function InstancedLagoonBalusters({
  meshId,
  transforms,
  instanceCount,
}: InstancedBatchProps) {
  const { meshRef, count } = useInstancedTransforms({
    transforms,
    maxCount: instanceCount,
  });
  const material = usePbrMaterial("plaster", { color: PALACE_PALETTE.travertineWarm });

  return (
    <instancedMesh
      ref={meshRef}
      name={meshId}
      args={[undefined, undefined, count]}
      castShadow={false}
      receiveShadow={true}
    >
      <cylinderGeometry args={[0.11, 0.14, 0.95, 16, 6]} />
      <primitive object={material} attach="material" />
    </instancedMesh>
  );
}

/**
 * Instanced backstage tensor compute server blades with cyan status LEDs (`server_rack_blades`).
 * Box(4, 2, 4) = (4*2 + 4*4 + 2*4) * 4 = 112 triangles per instance.
 */
export function InstancedServerRackBlades({
  meshId,
  transforms,
  instanceCount,
}: InstancedBatchProps) {
  const { meshRef, count } = useInstancedTransforms({
    transforms,
    maxCount: instanceCount,
  });

  return (
    <instancedMesh
      ref={meshRef}
      name={meshId}
      args={[undefined, undefined, count]}
      castShadow={false}
      receiveShadow={true}
    >
      <boxGeometry args={[0.76, 0.09, 0.68, 4, 2, 4]} />
      <meshStandardMaterial
        color="#18222c"
        emissive={PALACE_PALETTE.lidarCyan}
        emissiveIntensity={0.42}
        roughness={0.28}
        metalness={0.82}
      />
    </instancedMesh>
  );
}

/**
 * Instanced octagonal Greco-Roman coffered dome rosettes (`octagonal_coffered_dome_rosettes`).
 * Cylinder(24 radial, 8 height) = 24 * 8 * 2 + 24 * 2 = 432 triangles per instance.
 */
export function InstancedRotundaDomeCoffers({
  meshId,
  transforms,
  instanceCount,
}: InstancedBatchProps) {
  const { meshRef, count } = useInstancedTransforms({
    transforms,
    maxCount: instanceCount,
  });
  const material = usePbrMaterial("plaster", { color: PALACE_PALETTE.cofferedDomeStone, emissive: "#3b2612", emissiveIntensity: 0.22 });

  return (
    <instancedMesh
      ref={meshRef}
      name={meshId}
      args={[undefined, undefined, count]}
      castShadow={false}
      receiveShadow={true}
    >
      <cylinderGeometry args={[0.68, 0.54, 0.34, 24, 8]} />
      <primitive object={material} attach="material" />
    </instancedMesh>
  );
}

/**
 * Instanced bronze parabolic acoustic dishes & 1915 chime sockets (`bronze_acoustic_dishes`).
 * Cylinder(24 radial, 6 height) = 24 * 6 * 2 + 24 * 2 = 336 triangles per instance.
 */
export function InstancedAcousticDishes({
  meshId,
  transforms,
  instanceCount,
}: InstancedBatchProps) {
  const { meshRef, count } = useInstancedTransforms({
    transforms,
    maxCount: instanceCount,
  });
  const material = usePbrMaterial("brass", { color: PALACE_PALETTE.polishedBrass1915, emissive: "#4a3210", emissiveIntensity: 0.28 });

  return (
    <instancedMesh
      ref={meshRef}
      name={meshId}
      args={[undefined, undefined, count]}
      castShadow={true}
      receiveShadow={true}
    >
      <cylinderGeometry args={[0.46, 0.18, 0.32, 24, 6]} />
      <primitive object={material} attach="material" />
    </instancedMesh>
  );
}

/**
 * Instanced 1915 ceramic high-voltage transformer bushings (`ceramic_transformer_bushings_1915`).
 * Cylinder(24 radial, 10 height) = 24 * 10 * 2 + 24 * 2 = 528 triangles per instance.
 */
export function InstancedCeramicBushings({
  meshId,
  transforms,
  instanceCount,
}: InstancedBatchProps) {
  const { meshRef, count } = useInstancedTransforms({
    transforms,
    maxCount: instanceCount,
  });
  const material = usePbrMaterial("paintedTimber", { color: PALACE_PALETTE.porcelainInsulator, roughness: 0.8 });

  return (
    <instancedMesh
      ref={meshRef}
      name={meshId}
      args={[undefined, undefined, count]}
      castShadow={false}
      receiveShadow={true}
    >
      <cylinderGeometry args={[0.09, 0.13, 0.44, 24, 10]} />
      <primitive object={material} attach="material" />
    </instancedMesh>
  );
}

/**
 * Instanced 1915 cast-iron electrical conduit elbows (`cast_iron_conduit_elbows`).
 * Torus(16 radial, 24 tubular) = 16 * 24 * 2 = 768 triangles per instance.
 */
export function InstancedConduitElbows({
  meshId,
  transforms,
  instanceCount,
}: InstancedBatchProps) {
  const { meshRef, count } = useInstancedTransforms({
    transforms,
    maxCount: instanceCount,
  });
  const material = usePbrMaterial("wroughtIron", { color: "#3a424a" });

  return (
    <instancedMesh
      ref={meshRef}
      name={meshId}
      args={[undefined, undefined, count]}
      castShadow={false}
      receiveShadow={true}
    >
      <torusGeometry args={[0.22, 0.055, 16, 24, Math.PI * 0.5]} />
      <primitive object={material} attach="material" />
    </instancedMesh>
  );
}

/**
 * Instanced 1915 copper rotary illumination transformer coils (`rotary_transformer_coils`).
 * Cylinder(28 radial, 12 height) = 28 * 12 * 2 + 28 * 2 = 728 triangles per instance.
 */
export function InstancedTransformerCoils({
  meshId,
  transforms,
  instanceCount,
}: InstancedBatchProps) {
  const { meshRef, count } = useInstancedTransforms({
    transforms,
    maxCount: instanceCount,
  });
  const material = usePbrMaterial("brass", { color: "#b86b35", emissive: "#3b1c08", emissiveIntensity: 0.2 });

  return (
    <instancedMesh
      ref={meshRef}
      name={meshId}
      args={[undefined, undefined, count]}
      castShadow={true}
      receiveShadow={true}
    >
      <cylinderGeometry args={[0.26, 0.26, 0.62, 28, 12]} />
      <primitive object={material} attach="material" />
    </instancedMesh>
  );
}
