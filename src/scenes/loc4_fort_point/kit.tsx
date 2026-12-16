import "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { GraphicsTierId, PointLightPoolEntry } from "../../contracts/graphics.js";
import type { SleuthMode } from "../../contracts/puzzles.js";
import type { TimeOfDay } from "../../contracts/zones.js";
import type { HotspotAnchor3D } from "../types.js";
import { DistantBackdrop } from "../shared/backdrop.js";
import { ProceduralEnvironment } from "../shared/environment.js";
import { Pbr, usePbrMaterial } from "../shared/materials.js";
import { SkyDome, skyPresetForTimeOfDay } from "../shared/sky.js";
import { SceneFog } from "../shared/fog.js";
import { getSoftEdgeAlphaTexture } from "../shared/materials.js";

export type Vec3 = readonly [x: number, y: number, z: number];
export type Quat4 = readonly [x: number, y: number, z: number, w: number];

/**
 * Computes a normalized unit quaternion `[x, y, z, w]` oriented from `eye` toward `target`.
 */
export function makeLookAtQuaternion(eye: Vec3, target: Vec3): Quat4 {
  const m = new THREE.Matrix4();
  const eyeVec = new THREE.Vector3(eye[0], eye[1], eye[2]);
  const targetVec = new THREE.Vector3(target[0], target[1], target[2]);
  const upVec = new THREE.Vector3(0, 1, 0);
  m.lookAt(eyeVec, targetVec, upVec);
  const q = new THREE.Quaternion().setFromRotationMatrix(m).normalize();
  return [
    Number(q.x.toFixed(6)),
    Number(q.y.toFixed(6)),
    Number(q.z.toFixed(6)),
    Number(q.w.toFixed(6)),
  ] as const;
}

/**
 * Builds a deterministic pool of `PointLightPoolEntry` items for a zone.
 * Every PointLight strictly sets `castShadow: false`, `maxDistanceMeters <= 6.0`, and `decay: 2`.
 */
export function buildFortPointLightPool(
  zonePrefix: string,
  count: number,
  maxDistanceMeters = 5.5,
): readonly PointLightPoolEntry[] {
  const clampedDistance = Math.min(6.0, Math.max(0.5, maxDistanceMeters));
  return Array.from({ length: count }, (_, idx) => ({
    lightId: `${zonePrefix}_pt_${String(idx + 1).padStart(2, "0")}`,
    type: "PointLight" as const,
    castShadow: false as const,
    maxDistanceMeters: clampedDistance,
    decay: 2 as const,
    usesEmissiveHaloSprite: true,
  }));
}

export interface FortPointPositionedLight {
  readonly entry: PointLightPoolEntry;
  readonly position: Vec3;
  readonly dayColor: string;
  readonly nightColor: string;
  readonly dayIntensity: number;
  readonly nightIntensity: number;
}

export interface FortPointShadowCasterSpec {
  readonly lightId: string;
  readonly kind: "DirectionalLight" | "SpotLight";
  readonly position: Vec3;
  readonly dayColor: string;
  readonly nightColor: string;
  readonly dayIntensity: number;
  readonly nightIntensity: number;
  readonly enabledOnTiers: readonly ("laptop" | "ultra")[];
}

export interface FortPointAtmosphereAndLightsProps {
  readonly graphicsTier: GraphicsTierId;
  readonly timeOfDay: TimeOfDay;
  readonly isOutdoor: boolean;
  readonly pointLights: readonly FortPointPositionedLight[];
  readonly shadowCasters: readonly FortPointShadowCasterSpec[];
  readonly activePointLightCount?: number;
  /** Outdoor zones only: adds the distant San Francisco waterfront silhouette (default off). */
  readonly showBackdrop?: boolean;
}

/**
 * Shared Golden Gate & Civil War Casemate lighting + exponential fog controller.
 * Strictly enforces:
 * - ZERO shadow-casting PointLights (`castShadow={false}` always, `distance <= 6`, `decay={2}`)
 * - Additive emissive halo mesh per active PointLight
 * - Tier-capped Spot/Directional shadow casters (`0` on mobile, `<= 1` on laptop, `<= 2` on ultra)
 * - Tier-scaled Karl the Fog (`fogExp2` + 2D drift planes on mobile/laptop + god-ray cones on ultra)
 */
export function FortPointAtmosphereAndLights({
  graphicsTier,
  timeOfDay,
  isOutdoor,
  pointLights,
  shadowCasters,
  activePointLightCount,
  showBackdrop = false,
}: FortPointAtmosphereAndLightsProps) {
  const isNight = timeOfDay === "night";

  const fogColor = isOutdoor
    ? isNight
      ? "#0d1622"
      : "#7b8a96"
    : isNight
      ? "#0b1017"
      : "#25211e";

  const fogDensity = isOutdoor
    ? isNight
      ? 0.044
      : 0.026
    : isNight
      ? 0.036
      : 0.022;

  const ambientIntensity = isOutdoor
    ? isNight
      ? 0.32
      : 0.72
    : isNight
      ? 0.24
      : 0.46;

  // Outdoors the foggy-bay IBL supplies part of the fill; interiors keep their authored fill.
  const fillScale = isOutdoor ? 0.75 : 1;

  const shadowMapSize =
    graphicsTier === "ultra" ? 2048 : graphicsTier === "laptop" ? 1024 : 0;

  const activeShadowCasters = useMemo(() => {
    if (graphicsTier === "mobile") {
      return [];
    }
    const tierCap = graphicsTier === "laptop" ? 1 : 2;
    return shadowCasters
      .filter((s) => s.enabledOnTiers.includes(graphicsTier))
      .slice(0, tierCap);
  }, [graphicsTier, shadowCasters]);

  const tierHardCap =
    graphicsTier === "mobile" ? 2 : graphicsTier === "laptop" ? 4 : 6;
  const maxTierPoints =
    activePointLightCount !== undefined
      ? Math.min(tierHardCap, activePointLightCount)
      : tierHardCap;
  const activePointLights = useMemo(
    () => pointLights.slice(0, maxTierPoints),
    [pointLights, maxTierPoints],
  );

  return (
    <group name="fort_point_atmosphere_and_lights">
      <SceneFog color={fogColor} density={fogDensity} />
      <ProceduralEnvironment
        preset={isOutdoor ? "foggyBay" : "wharfInterior"}
        timeOfDay={timeOfDay}
        tier={graphicsTier}
      />
      {isOutdoor && (
        <>
          <SkyDome preset={skyPresetForTimeOfDay(timeOfDay)} horizonColor={fogColor} tier={graphicsTier} />
          {showBackdrop && (
            <DistantBackdrop tier={graphicsTier} preset="fortPoint" timeOfDay={timeOfDay} hazeColor={fogColor} />
          )}
        </>
      )}
      <ambientLight
        color={isNight ? "#6a82a2" : isOutdoor ? "#b8c7d4" : "#a88a6c"}
        intensity={ambientIntensity * fillScale}
      />
      <hemisphereLight
        args={[
          isNight ? "#243b55" : "#aebec9",
          isNight ? "#1b1410" : "#4a3326",
          (isOutdoor ? 0.45 : 0.28) * fillScale,
        ]}
      />

      {/* Non-shadow PointLight pool with mandatory emissive halo sprites */}
      {activePointLights.map((pl) => {
        const clampedDist = Math.min(6.0, pl.entry.maxDistanceMeters);
        const color = isNight ? pl.nightColor : pl.dayColor;
        const intensity = isNight ? pl.nightIntensity : pl.dayIntensity;
        return (
          <group key={pl.entry.lightId} position={pl.position} name={pl.entry.lightId}>
            <pointLight
              castShadow={false}
              color={color}
              intensity={intensity}
              distance={clampedDist}
              decay={2}
            />
            {pl.entry.usesEmissiveHaloSprite && (
              <mesh castShadow={false} receiveShadow={false}>
                <sphereGeometry args={[0.14, 8, 8]} />
                <meshBasicMaterial
                  color={new THREE.Color(color).multiplyScalar(isNight ? 2.4 : 1.4)}
                  transparent
                  opacity={isNight ? 0.86 : 0.68}
                />
              </mesh>
            )}
          </group>
        );
      })}

      {/* Shadow-casting Directional / Spot lights (0 on mobile, <=1 laptop, <=2 ultra) */}
      {activeShadowCasters.map((sc) => {
        const color = isNight ? sc.nightColor : sc.dayColor;
        const intensity = isNight ? sc.nightIntensity : sc.dayIntensity;
        if (sc.kind === "DirectionalLight") {
          return (
            <directionalLight
              key={sc.lightId}
              name={sc.lightId}
              position={sc.position}
              color={color}
              intensity={intensity}
              castShadow={true}
              shadow-mapSize-width={shadowMapSize}
              shadow-mapSize-height={shadowMapSize}
              shadow-bias={-0.0004}
            />
          );
        }
        return (
          <spotLight
            key={sc.lightId}
            name={sc.lightId}
            position={sc.position}
            color={color}
            intensity={intensity}
            angle={Math.PI / 3.2}
            penumbra={0.45}
            distance={28}
            decay={1.5}
            castShadow={true}
            shadow-mapSize-width={shadowMapSize}
            shadow-mapSize-height={shadowMapSize}
            shadow-bias={-0.0004}
          />
        );
      })}

      {/* Karl the Fog layered mist planes (2 planes on mobile, 4 simplex drift planes on laptop, 6 + god-ray cones on ultra) */}
      <KarlTheFogMistLayers
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        isOutdoor={isOutdoor}
      />
    </group>
  );
}

function KarlTheFogMistLayers({
  graphicsTier,
  timeOfDay,
  isOutdoor,
}: {
  readonly graphicsTier: GraphicsTierId;
  readonly timeOfDay: TimeOfDay;
  readonly isOutdoor: boolean;
}) {
  const isNight = timeOfDay === "night";
  const mistPlaneCount =
    graphicsTier === "mobile" ? 2 : graphicsTier === "laptop" ? 4 : 6;
  const mistColor = isNight ? "#1c2d40" : "#cad6df";
  const baseOpacity = isOutdoor
    ? isNight
      ? 0.14
      : 0.18
    : isNight
      ? 0.08
      : 0.06;

  return (
    <group name="karl_the_fog_mist_layers">
      {Array.from({ length: mistPlaneCount }, (_, idx) => {
        const zOffset = -8 + idx * 3.2;
        const yOffset = isOutdoor ? 2.4 + idx * 1.35 : 1.8 + idx * 0.55;
        return (
          <mesh
            key={`fog_mist_plane_${idx}`}
            position={[0, yOffset, zOffset]}
            rotation={[-0.08, (idx % 2 === 0 ? 1 : -1) * 0.12, 0]}
            castShadow={false}
            receiveShadow={false}
          >
            <planeGeometry args={[isOutdoor ? 26 : 14, isOutdoor ? 6.5 : 3.2, 2, 2]} />
            <meshBasicMaterial
              color={mistColor}
              transparent
              opacity={baseOpacity}
              alphaMap={getSoftEdgeAlphaTexture()}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        );
      })}

      {graphicsTier === "ultra" && isOutdoor && (
        <group name="ultra_golden_gate_godray_cones">
          <mesh
            position={[-4.5, 11.5, -5.0]}
            rotation={[0.22, 0, -0.18]}
            castShadow={false}
            receiveShadow={false}
          >
            <coneGeometry args={[3.8, 16, 12, 1, true]} />
            <meshBasicMaterial
              color={isNight ? "#4f7ca8" : "#e8dec8"}
              transparent
              opacity={0.075}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh
            position={[5.2, 12.0, -3.5]}
            rotation={[0.18, 0, 0.15]}
            castShadow={false}
            receiveShadow={false}
          >
            <coneGeometry args={[3.4, 15, 12, 1, true]} />
            <meshBasicMaterial
              color={isNight ? "#c04b36" : "#f0e6d2"}
              transparent
              opacity={0.065}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      )}
    </group>
  );
}

/**
 * Instanced Civil War red-brick casemate arcade piers & barrel-vault arch courses.
 */
export function CasemateBrickArchArcadeInstanced({
  instanceCount,
  radiusMeters = 11.5,
  tiers = 3,
  dampSaltpetre = false,
}: {
  readonly instanceCount: number;
  readonly radiusMeters?: number;
  readonly tiers?: number;
  readonly dampSaltpetre?: boolean;
}) {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const geometry = useMemo(() => new THREE.BoxGeometry(1.35, 2.85, 0.95, 5, 8, 4), []);
  const material = usePbrMaterial("redBrick", {
    color: dampSaltpetre ? "#cfb0a4" : "#e8c8b8",
    roughness: dampSaltpetre ? 0.8 : 1,
  });

  useLayoutEffect(() => {
    const inst = meshRef.current;
    if (!inst) return;
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const perTier = Math.max(1, Math.ceil(instanceCount / tiers));

    for (let i = 0; i < instanceCount; i++) {
      const tierIdx = i % tiers;
      const slotIdx = Math.floor(i / tiers);
      const angle = (slotIdx / perTier) * Math.PI * 1.65 - Math.PI * 0.825;
      const x = Math.sin(angle) * radiusMeters;
      const z = -Math.cos(angle) * radiusMeters;
      const y = 1.45 + tierIdx * 3.1;

      dummy.position.set(x, y, z);
      dummy.rotation.set(0, -angle, 0);
      dummy.scale.set(1, 1 - tierIdx * 0.04, 1);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);

      const shade = 0.92 + ((i * 17) % 15) * 0.008;
      color.set(dampSaltpetre ? "#d8c2b8" : "#ffffff").multiplyScalar(shade);
      inst.setColorAt(i, color);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) {
      inst.instanceColor.needsUpdate = true;
    }
  }, [instanceCount, radiusMeters, tiers, dampSaltpetre]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  return (
    <instancedMesh
      ref={meshRef}
      name="instanced_casemate_brick_arches"
      args={[geometry, material, instanceCount]}
      castShadow
      receiveShadow
    />
  );
}

/**
 * Instanced 128-lb solid cast-iron Civil War Columbiad cannonballs stacked on a brass monkey ring.
 */
export function CannonballPyramidInstanced({
  instanceCount,
  origin = [4.8, 0.22, -2.5],
}: {
  readonly instanceCount: number;
  readonly origin?: Vec3;
}) {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const geometry = useMemo(() => new THREE.SphereGeometry(0.19, 14, 12), []);
  const material = usePbrMaterial("wroughtIron", { color: "#3c4146" });

  useLayoutEffect(() => {
    const inst = meshRef.current;
    if (!inst) return;
    const dummy = new THREE.Object3D();
    const ballDiameter = 0.38;
    let placed = 0;

    for (let layer = 0; layer < 8 && placed < instanceCount; layer++) {
      const side = Math.max(1, 6 - layer);
      const y = origin[1] + layer * (ballDiameter * 0.82);
      for (let row = 0; row < side && placed < instanceCount; row++) {
        for (let col = 0; col < side && placed < instanceCount; col++) {
          const offset = (side - 1) * 0.5 * ballDiameter;
          const x = origin[0] + col * ballDiameter - offset;
          const z = origin[2] + row * ballDiameter - offset;
          dummy.position.set(x, y, z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          inst.setMatrixAt(placed, dummy.matrix);
          placed++;
        }
      }
    }
    inst.instanceMatrix.needsUpdate = true;
  }, [instanceCount, origin]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  return (
    <group name="cannonball_pyramid_assembly">
      {/* Brass monkey base frame */}
      <mesh position={[origin[0], 0.06, origin[2]]} receiveShadow>
        <cylinderGeometry args={[1.35, 1.42, 0.12, 16]} />
        <Pbr kind="brass" color="#8f7236" />
      </mesh>
      <instancedMesh
        ref={meshRef}
        name="instanced_stacked_iron_cannonballs"
        args={[geometry, material, instanceCount]}
        castShadow
        receiveShadow
      />
    </group>
  );
}

/**
 * Instanced spiral granite stairwell risers winding through Fort Point's curved stair towers.
 */
export function GraniteSpiralStairInstanced({
  instanceCount,
  origin = [-8.2, 0, -5.8],
  totalHeightMeters = 8.4,
}: {
  readonly instanceCount: number;
  readonly origin?: Vec3;
  readonly totalHeightMeters?: number;
}) {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const geometry = useMemo(() => new THREE.BoxGeometry(1.45, 0.24, 0.52, 4, 2, 4), []);
  const material = usePbrMaterial("concrete", { color: "#8e9296" });

  useLayoutEffect(() => {
    const inst = meshRef.current;
    if (!inst) return;
    const dummy = new THREE.Object3D();

    for (let i = 0; i < instanceCount; i++) {
      const t = i / Math.max(1, instanceCount - 1);
      const angle = i * 0.34;
      const radius = 1.35;
      const x = origin[0] + Math.cos(angle) * radius;
      const z = origin[2] + Math.sin(angle) * radius;
      const y = origin[1] + 0.14 + t * totalHeightMeters;
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, -angle + Math.PI * 0.5, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  }, [instanceCount, origin, totalHeightMeters]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  return (
    <group name="spiral_granite_stairwell_tower">
      {/* Central granite newel column */}
      <mesh
        position={[origin[0], origin[1] + totalHeightMeters * 0.5, origin[2]]}
        castShadow
        receiveShadow
      >
        <cylinderGeometry args={[0.52, 0.56, totalHeightMeters + 0.4, 14]} />
        <Pbr kind="concrete" color="#7a7f84" />
      </mesh>
      <instancedMesh
        ref={meshRef}
        name="instanced_granite_spiral_stair_risers"
        args={[geometry, material, instanceCount]}
        castShadow
        receiveShadow
      />
    </group>
  );
}

/**
 * Towering International Orange Golden Gate Bridge underside steel arch & instanced truss rivets/struts.
 */
export function GoldenGateBridgeUndersideArchKit({
  instanceCount,
  elevationMeters = 15.5,
  spanMeters = 28,
}: {
  readonly instanceCount: number;
  readonly elevationMeters?: number;
  readonly spanMeters?: number;
}) {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const geometry = useMemo(() => new THREE.CylinderGeometry(0.11, 0.11, 1.8, 12, 4), []);
  const material = usePbrMaterial("wroughtIron", { color: "#a0584c" });

  useLayoutEffect(() => {
    const inst = meshRef.current;
    if (!inst) return;
    const dummy = new THREE.Object3D();

    for (let i = 0; i < instanceCount; i++) {
      const u = (i / Math.max(1, instanceCount - 1)) * 2 - 1;
      const archX = u * (spanMeters * 0.5);
      const archRise = (1 - u * u) * 5.2;
      const y = elevationMeters + archRise + (i % 3) * 0.55;
      const z = (i % 2 === 0 ? -1 : 1) * 3.8 + ((i % 5) - 2) * 0.65;

      dummy.position.set(archX, y, z);
      dummy.rotation.set(
        (i % 2 === 0 ? 1 : -1) * 0.52,
        0,
        -u * 0.35 + (i % 3 === 0 ? Math.PI * 0.25 : 0),
      );
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  }, [instanceCount, elevationMeters, spanMeters]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  return (
    <group name="golden_gate_bridge_underside_steel_arch">
      {/* Twin primary International Orange steel arch box chords overhead */}
      <mesh position={[0, elevationMeters + 3.6, -4.2]} castShadow receiveShadow>
        <boxGeometry args={[spanMeters, 1.45, 1.25]} />
        <Pbr kind="wroughtIron" color="#a0584c" />
      </mesh>
      <mesh position={[0, elevationMeters + 3.6, 4.2]} castShadow receiveShadow>
        <boxGeometry args={[spanMeters, 1.45, 1.25]} />
        <Pbr kind="wroughtIron" color="#a0584c" />
      </mesh>
      {/* Cross-girder floor beams */}
      <mesh position={[-7.5, elevationMeters + 2.8, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.1, 1.1, 9.6]} />
        <Pbr kind="wroughtIron" color="#965045" />
      </mesh>
      <mesh position={[0, elevationMeters + 3.9, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.1, 1.1, 9.6]} />
        <Pbr kind="wroughtIron" color="#965045" />
      </mesh>
      <mesh position={[7.5, elevationMeters + 2.8, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.1, 1.1, 9.6]} />
        <Pbr kind="wroughtIron" color="#965045" />
      </mesh>
      <instancedMesh
        ref={meshRef}
        name="instanced_gg_bridge_steel_truss_rivets"
        args={[geometry, material, instanceCount]}
        castShadow
        receiveShadow
      />
    </group>
  );
}

/**
 * Instanced wrought-iron munition grate bars & copper-hooped black-powder kegs for Zone 4B.
 */
export function IronMunitionGrateAndKegsInstanced({
  grateBarCount,
  powderKegCount,
}: {
  readonly grateBarCount: number;
  readonly powderKegCount: number;
}) {
  const grateRef = useRef<THREE.InstancedMesh | null>(null);
  const kegRef = useRef<THREE.InstancedMesh | null>(null);

  const grateGeo = useMemo(() => new THREE.CylinderGeometry(0.032, 0.032, 3.1, 12, 4), []);
  const grateMat = usePbrMaterial("wroughtIron", { color: "#3a4045" });

  const kegGeo = useMemo(() => new THREE.CylinderGeometry(0.28, 0.31, 0.68, 16, 4), []);
  const kegMat = usePbrMaterial("varnishedWood", { color: "#6a4a36", roughness: 1.6 });

  useLayoutEffect(() => {
    const inst = grateRef.current;
    if (!inst) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < grateBarCount; i++) {
      const u = i / Math.max(1, grateBarCount - 1) - 0.5;
      dummy.position.set(u * 4.8, 1.55, -2.4);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  }, [grateBarCount]);

  useLayoutEffect(() => {
    const inst = kegRef.current;
    if (!inst) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < powderKegCount; i++) {
      const row = Math.floor(i / 8);
      const col = i % 8;
      const side = col < 4 ? -1 : 1;
      const localCol = col % 4;
      dummy.position.set(
        side * (4.4 + (row % 2) * 0.45),
        0.42 + row * 0.64,
        -5.6 + localCol * 1.45,
      );
      dummy.rotation.set(Math.PI * 0.5, 0, side * 0.12);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  }, [powderKegCount]);

  useEffect(() => {
    return () => {
      grateGeo.dispose();
      grateMat.dispose();
      kegGeo.dispose();
      kegMat.dispose();
    };
  }, [grateGeo, grateMat, kegGeo, kegMat]);

  return (
    <group name="powder_magazine_grate_and_kegs">
      {/* Upper ventilation embrasure & outer iron drop-bar assembly */}
      <mesh position={[0, 3.25, -2.4]} castShadow receiveShadow>
        <boxGeometry args={[5.2, 0.28, 0.42]} />
        <Pbr kind="redBrick" color="#c8a090" />
      </mesh>
      <mesh position={[0, 1.52, -2.52]} castShadow receiveShadow>
        <boxGeometry args={[2.2, 0.12, 0.08]} />
        <Pbr kind="wroughtIron" color="#444a50" />
      </mesh>
      <group name="prop-magazine_iron_grate" userData={{ required: "story" }}>
      <instancedMesh
        ref={grateRef}
        name="instanced_iron_munition_grate_bars"
        args={[grateGeo, grateMat, grateBarCount]}
        castShadow
        receiveShadow
      />
      </group>
      <instancedMesh
        ref={kegRef}
        name="instanced_copper_hooped_powder_kegs"
        args={[kegGeo, kegMat, powderKegCount]}
        castShadow
        receiveShadow
      />
    </group>
  );
}

/**
 * 10-inch Civil War Rodman Columbiad smoothbore cannon, iron eccentric carriage,
 * curved granite vernier traverse circle, and instanced traverse rail plates & parapet copings.
 */
export function ColumbiadTraverseRailAndMountKit({
  traversePlateCount,
  parapetCopingCount,
}: {
  readonly traversePlateCount: number;
  readonly parapetCopingCount: number;
}) {
  const railRef = useRef<THREE.InstancedMesh | null>(null);
  const copingRef = useRef<THREE.InstancedMesh | null>(null);

  const railGeo = useMemo(() => new THREE.BoxGeometry(0.46, 0.08, 0.34, 4, 2, 4), []);
  const railMat = usePbrMaterial("wroughtIron", { color: "#464c52" });

  const copingGeo = useMemo(() => new THREE.BoxGeometry(0.95, 0.85, 0.78, 4, 4, 4), []);
  const copingMat = usePbrMaterial("concrete", { color: "#93989d" });

  useLayoutEffect(() => {
    const inst = railRef.current;
    if (!inst) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < traversePlateCount; i++) {
      const inner = i % 2 === 0;
      const radius = inner ? 2.4 : 4.2;
      const angle = (i / Math.max(1, traversePlateCount - 1)) * Math.PI * 1.35 - Math.PI * 0.675;
      dummy.position.set(Math.sin(angle) * radius, 0.08, -1.2 - Math.cos(angle) * radius);
      dummy.rotation.set(0, -angle, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  }, [traversePlateCount]);

  useLayoutEffect(() => {
    const inst = copingRef.current;
    if (!inst) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < parapetCopingCount; i++) {
      const t = i / Math.max(1, parapetCopingCount - 1) - 0.5;
      const angle = t * Math.PI * 1.4;
      const radius = 9.2;
      dummy.position.set(Math.sin(angle) * radius, 0.52, -Math.cos(angle) * radius);
      dummy.rotation.set(0, -angle, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  }, [parapetCopingCount]);

  useEffect(() => {
    return () => {
      railGeo.dispose();
      railMat.dispose();
      copingGeo.dispose();
      copingMat.dispose();
    };
  }, [railGeo, railMat, copingGeo, copingMat]);

  return (
    <group name="columbiad_cannon_and_traverse_mount">
      {/* 10-inch Rodman Columbiad barrel aimed toward 312 deg NW (+7.5 deg elevation) */}
      <group position={[0, 1.38, -2.4]} rotation={[0.13, 0.82, 0]}>
        <mesh rotation={[Math.PI * 0.5, 0, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.26, 0.44, 3.6, 18]} />
          <Pbr kind="wroughtIron" color="#3a4045" />
        </mesh>
        {/* Brass bore-sight & oak elevation quoin cradle under breech */}
        <mesh position={[0, 0.42, 0.85]} castShadow>
          <cylinderGeometry args={[0.04, 0.04, 0.35, 10]} />
          <Pbr kind="brass" color="#c49b42" />
        </mesh>
        <mesh position={[0, -0.34, 1.1]} castShadow receiveShadow>
          <boxGeometry args={[0.42, 0.22, 0.58]} />
          <Pbr kind="varnishedWood" color="#755233" roughness={1.7} />
        </mesh>
      </group>

      {/* Iron barbette carriage cheeks */}
      <mesh position={[0, 0.68, -2.4]} rotation={[0, 0.82, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.35, 0.96, 2.8]} />
        <Pbr kind="wroughtIron" color="#444a50" />
      </mesh>

      <instancedMesh
        ref={railRef}
        name="instanced_iron_cannon_traverse_rail_plates"
        args={[railGeo, railMat, traversePlateCount]}
        castShadow
        receiveShadow
      />
      <instancedMesh
        ref={copingRef}
        name="instanced_barbette_parapet_granite_copings"
        args={[copingGeo, copingMat, parapetCopingCount]}
        castShadow
        receiveShadow
      />
    </group>
  );
}

/**
 * Instanced 1858 brick loophole embrasures & dressed granite ashlar blocks for Zone 4D.
 */
export function CounterscarpLoopholeAndAshlarInstanced({
  loopholeCount,
  ashlarBlockCount,
}: {
  readonly loopholeCount: number;
  readonly ashlarBlockCount: number;
}) {
  const loopholeRef = useRef<THREE.InstancedMesh | null>(null);
  const ashlarRef = useRef<THREE.InstancedMesh | null>(null);

  const loopholeGeo = useMemo(() => new THREE.BoxGeometry(0.48, 1.65, 0.92, 4, 6, 4), []);
  const loopholeMat = usePbrMaterial("redBrick", { color: "#d8b0a2" });

  const ashlarGeo = useMemo(() => new THREE.BoxGeometry(0.88, 0.46, 0.54, 4, 3, 4), []);
  const ashlarMat = usePbrMaterial("concrete", { color: "#80858b" });

  useLayoutEffect(() => {
    const inst = loopholeRef.current;
    if (!inst) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < loopholeCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const slot = Math.floor(i / 2);
      dummy.position.set(side * 2.85, 1.45, -6.8 + slot * 1.75);
      dummy.rotation.set(0, side * 0.08, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  }, [loopholeCount]);

  useLayoutEffect(() => {
    const inst = ashlarRef.current;
    if (!inst) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < ashlarBlockCount; i++) {
      const course = i % 6;
      const col = Math.floor(i / 6);
      const stagger = (course % 2) * 0.44;
      dummy.position.set(-3.1, 0.28 + course * 0.48, -7.2 + col * 0.92 + stagger);
      dummy.rotation.set(0, Math.PI * 0.5, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  }, [ashlarBlockCount]);

  useEffect(() => {
    return () => {
      loopholeGeo.dispose();
      loopholeMat.dispose();
      ashlarGeo.dispose();
      ashlarMat.dispose();
    };
  }, [loopholeGeo, loopholeMat, ashlarGeo, ashlarMat]);

  return (
    <group name="counterscarp_loopholes_and_ashlar_masonry">
      <instancedMesh
        ref={loopholeRef}
        name="instanced_brick_loophole_embrasures"
        args={[loopholeGeo, loopholeMat, loopholeCount]}
        castShadow
        receiveShadow
      />
      <instancedMesh
        ref={ashlarRef}
        name="instanced_granite_ashlar_blocks"
        args={[ashlarGeo, ashlarMat, ashlarBlockCount]}
        castShadow
        receiveShadow
      />
    </group>
  );
}

/**
 * Renders subtle diegetic anchor markers at each hotspot location.
 * In `amateur` sleuthMode, displays a soft brass shimmer ring for discoverability.
 */
export function HotspotBeaconGroup({
  hotspots,
  sleuthMode,
}: {
  readonly hotspots: readonly HotspotAnchor3D[];
  readonly sleuthMode: SleuthMode;
}) {
  const showAmateurShimmer = sleuthMode === "amateur";
  return (
    <group name="zone_hotspot_anchors">
      {hotspots.map((h) => (
        <group key={h.hotspotId} position={h.position} name={h.hotspotId}>
          <mesh rotation={[-Math.PI * 0.5, 0, 0]} castShadow={false} receiveShadow={false}>
            <ringGeometry args={[0.14, 0.22, 16]} />
            <meshBasicMaterial
              color={showAmateurShimmer ? "#e0b85c" : "#8b7238"}
              transparent
              opacity={showAmateurShimmer ? 0.52 : 0.14}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}
