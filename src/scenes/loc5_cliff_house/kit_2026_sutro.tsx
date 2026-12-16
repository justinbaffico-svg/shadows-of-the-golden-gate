import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, type JSX } from "react";
import * as THREE from "three";
import type { GraphicsTierId, PointLightPoolEntry } from "../../contracts/graphics.js";
import type { TimeOfDay } from "../../contracts/zones.js";
import { DistantBackdrop } from "../shared/backdrop.js";
import { ProceduralEnvironment } from "../shared/environment.js";
import { usePbrMaterial, Pbr } from "../shared/materials.js";
import { SkyDome, skyPresetForTimeOfDay } from "../shared/sky.js";
import { WaterSurface, waterPresetForTimeOfDay, type WaterPresetName } from "../shared/water.js";
import { SceneFog } from "../shared/fog.js";
import { getSoftEdgeAlphaTexture } from "../shared/materials.js";

const TEMP_OBJECT = new THREE.Object3D();

export function buildPointLightPool(
  zoneId: string,
  count: number,
): readonly PointLightPoolEntry[] {
  return Array.from({ length: count }, (_, idx) => ({
    lightId: `${zoneId}_pt_0${idx + 1}`,
    type: "PointLight" as const,
    castShadow: false as const,
    maxDistanceMeters: 5.5,
    decay: 2 as const,
    usesEmissiveHaloSprite: true,
  }));
}

export interface PointLightPlacement {
  readonly entry: PointLightPoolEntry;
  readonly position: readonly [number, number, number];
  readonly color: string;
  readonly intensityDay: number;
  readonly intensityNight: number;
}

export interface CoastalLightingProps {
  readonly graphicsTier: GraphicsTierId;
  readonly timeOfDay: TimeOfDay;
  readonly isOutdoor: boolean;
  readonly activePointLights: readonly PointLightPlacement[];
  readonly shadowCasterCount: number;
  readonly shadowCasters: ReadonlyArray<{
    readonly lightId: string;
    readonly type: "DirectionalLight" | "SpotLight";
    readonly position: readonly [number, number, number];
    readonly colorDay: string;
    readonly colorNight: string;
    readonly intensityDay: number;
    readonly intensityNight: number;
  }>;
}

/**
 * Camera-facing additive/emissive glow halo paired with a distance-clamped non-shadow PointLight.
 */
export function EmissiveHaloSprite({
  position,
  color,
  scale = 0.42,
  opacity = 0.72,
}: {
  readonly position: readonly [number, number, number];
  readonly color: string;
  readonly scale?: number;
  readonly opacity?: number;
}): JSX.Element {
  return (
    <group position={[position[0], position[1], position[2]]}>
      <mesh>
        <sphereGeometry args={[scale * 0.35, 10, 10]} />
        <meshBasicMaterial color={color} transparent opacity={opacity} />
      </mesh>
      <sprite scale={[scale, scale, scale]}>
        <spriteMaterial
          color={color}
          transparent
          opacity={opacity * 0.65}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
    </group>
  );
}

/**
 * Tier-adaptive Pacific coastal fog ("Karl the Fog") and strictly budgeted lighting rig
 * for Location 5A (Lands End Terrace, Sutro Baths Ruins, Point Lobos Basalt Sea-Cave).
 *
 * Enforces:
 * - ZERO PointLight shadow casters (`castShadow={false}` always, `distance <= 5.5`, `decay={2}`).
 * - Tier shadow map caps (`mobile`: 0 shadow casters, `laptop`: 1 @ 1024, `ultra`: 1-2 @ 2048).
 */
export function PacificFogAndLighting({
  graphicsTier,
  timeOfDay,
  isOutdoor,
  activePointLights,
  shadowCasterCount,
  shadowCasters,
}: CoastalLightingProps): JSX.Element {
  const mistGroupRef = useRef<THREE.Group | null>(null);
  const isNight = timeOfDay === "night";

  const fogColor = isOutdoor
    ? isNight
      ? "#0d1824"
      : "#7b8d9c"
    : isNight
      ? "#071018"
      : "#182631";
  const fogDensity = isOutdoor
    ? isNight
      ? 0.042
      : 0.028
    : isNight
      ? 0.055
      : 0.045;

  const shadowMapSize = graphicsTier === "ultra" ? 2048 : graphicsTier === "laptop" ? 1024 : 0;
  const enabledShadowCasters = shadowCasters.slice(0, shadowCasterCount);
  // Outdoors the foggy-bay IBL supplies part of the fill; the sea cave keeps its authored fill.
  const fillScale = isOutdoor ? 0.75 : 1;
  const mistLayerCount = graphicsTier === "ultra" ? 4 : graphicsTier === "laptop" ? 3 : 2;

  useFrame(({ clock }) => {
    if (!mistGroupRef.current || graphicsTier === "mobile") return;
    const elapsed = clock.getElapsedTime();
    mistGroupRef.current.children.forEach((child, idx) => {
      child.position.x = Math.sin(elapsed * 0.22 + idx * 1.4) * 1.6;
      child.position.z = -4 - idx * 3.5 + Math.cos(elapsed * 0.16 + idx) * 0.6;
    });
  });

  return (
    <group name="pacific-fog-and-lighting">
      <SceneFog color={fogColor} density={fogDensity} />
      <ProceduralEnvironment preset={isOutdoor ? "foggyBay" : "wharfInterior"} timeOfDay={timeOfDay} tier={graphicsTier} />
      {isOutdoor && (
        <>
          <SkyDome preset={skyPresetForTimeOfDay(timeOfDay)} horizonColor={fogColor} tier={graphicsTier} />
          <DistantBackdrop tier={graphicsTier} preset="pacificFromLandsEnd" timeOfDay={timeOfDay} hazeColor={fogColor} />
        </>
      )}
      <ambientLight
        color={isNight ? "#566e8c" : "#9cb0c2"}
        intensity={(isOutdoor ? (isNight ? 0.36 : 0.72) : isNight ? 0.24 : 0.4) * fillScale}
      />
      <hemisphereLight
        args={[
          isNight ? "#6a86aa" : "#c7d8e6",
          isNight ? "#0b141c" : "#3b4742",
          (isOutdoor ? (isNight ? 0.42 : 0.68) : 0.32) * fillScale,
        ]}
      />

      {enabledShadowCasters.map((caster) => {
        const color = isNight ? caster.colorNight : caster.colorDay;
        const intensity = isNight ? caster.intensityNight : caster.intensityDay;
        if (caster.type === "DirectionalLight") {
          return (
            <directionalLight
              key={caster.lightId}
              name={caster.lightId}
              position={[caster.position[0], caster.position[1], caster.position[2]]}
              color={color}
              intensity={intensity}
              castShadow={true}
              shadow-mapSize={[shadowMapSize, shadowMapSize]}
              shadow-bias={-0.0004}
            />
          );
        }
        return (
          <spotLight
            key={caster.lightId}
            name={caster.lightId}
            position={[caster.position[0], caster.position[1], caster.position[2]]}
            color={color}
            intensity={intensity}
            angle={Math.PI / 3.2}
            penumbra={0.55}
            distance={28}
            decay={2}
            castShadow={true}
            shadow-mapSize={[shadowMapSize, shadowMapSize]}
            shadow-bias={-0.0004}
          />
        );
      })}

      {activePointLights.map((pt) => {
        const clampedDistance = Math.min(pt.entry.maxDistanceMeters, 6.0);
        const intensity = isNight ? pt.intensityNight : pt.intensityDay;
        return (
          <group key={pt.entry.lightId} name={pt.entry.lightId}>
            <pointLight
              position={[pt.position[0], pt.position[1], pt.position[2]]}
              color={pt.color}
              intensity={intensity}
              distance={clampedDistance}
              decay={2}
              castShadow={false}
            />
            {pt.entry.usesEmissiveHaloSprite && (
              <EmissiveHaloSprite
                position={pt.position}
                color={pt.color}
                scale={isNight ? 0.52 : 0.36}
                opacity={isNight ? 0.85 : 0.55}
              />
            )}
          </group>
        );
      })}

      <group ref={mistGroupRef} name="karl-coastal-mist-planes">
        {Array.from({ length: mistLayerCount }).map((_, idx) => (
          <mesh
            key={`mist-plane-${idx}`}
            position={[0, 1.35 + idx * 0.55, -4 - idx * 3.5]}
            rotation={[0, 0, 0]}
          >
            <planeGeometry args={[24, 4.2, 1, 1]} />
            <meshBasicMaterial
              color={isNight ? "#243b52" : "#b9cad8"}
              transparent
              opacity={graphicsTier === "ultra" ? 0.12 : 0.08}
              alphaMap={getSoftEdgeAlphaTexture()}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/**
 * Instanced Monterey Cypress windbreak trees (`Cypress windbreak trees` in `zone_5a1_lands_end_terrace`).
 */
export function InstancedCypressWindbreak({
  count,
  graphicsTier,
}: {
  readonly count: number;
  readonly graphicsTier: GraphicsTierId;
}): JSX.Element {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const radialSegments = graphicsTier === "ultra" ? 40 : graphicsTier === "laptop" ? 28 : 16;
  const heightSegments = graphicsTier === "ultra" ? 14 : graphicsTier === "laptop" ? 10 : 6;

  const geometry = useMemo(
    () => new THREE.ConeGeometry(1.15, 4.8, radialSegments, heightSegments),
    [radialSegments, heightSegments],
  );
  const material = usePbrMaterial("foliage", { color: "#3a5a44" }, graphicsTier);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useLayoutEffect(() => {
    const instanced = meshRef.current;
    if (!instanced) return;
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const row = Math.floor(i / 2);
      const x = side * (7.2 + (row % 3) * 1.15);
      const z = -6.5 + row * 1.1;
      const scaleY = 0.88 + (i % 5) * 0.08;
      TEMP_OBJECT.position.set(x, 2.2 * scaleY, z);
      TEMP_OBJECT.rotation.set(0.06, (i * 0.7) % (Math.PI * 2), -side * 0.09);
      TEMP_OBJECT.scale.set(0.9 + (i % 3) * 0.12, scaleY, 0.9 + (i % 4) * 0.1);
      TEMP_OBJECT.updateMatrix();
      instanced.setMatrixAt(i, TEMP_OBJECT.matrix);
    }
    instanced.instanceMatrix.needsUpdate = true;
  }, [count]);

  return (
    <instancedMesh
      ref={meshRef}
      name="cypress_windbreak_trees"
      args={[geometry, material, count]}
      castShadow={graphicsTier !== "mobile"}
      receiveShadow={graphicsTier !== "mobile"}
    />
  );
}

/**
 * Instanced concrete cliffside balustrade posts (`Concrete balustrade posts` in `zone_5a1_lands_end_terrace`).
 */
export function InstancedConcreteBalustrade({
  count,
  graphicsTier,
  opening,
}: {
  readonly count: number;
  readonly graphicsTier: GraphicsTierId;
  /** Optional `[minX, maxX]` stair opening; posts are spread over the run on either side. */
  readonly opening?: readonly [minX: number, maxX: number];
}): JSX.Element {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const radialSegments = graphicsTier === "ultra" ? 36 : graphicsTier === "laptop" ? 24 : 14;
  const heightSegments = graphicsTier === "ultra" ? 11 : graphicsTier === "laptop" ? 7 : 4;

  const geometry = useMemo(
    () => new THREE.CylinderGeometry(0.11, 0.14, 1.05, radialSegments, heightSegments),
    [radialSegments, heightSegments],
  );
  const material = usePbrMaterial("concrete", { color: "#8c928e" }, graphicsTier);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useLayoutEffect(() => {
    const instanced = meshRef.current;
    if (!instanced) return;
    const span = 18.0;
    const start = -span * 0.5;
    const openMin = opening ? Math.max(start, opening[0]) : 0;
    const openMax = opening ? Math.min(start + span, opening[1]) : 0;
    const openWidth = Math.max(0, openMax - openMin);
    for (let i = 0; i < count; i++) {
      const t = count > 1 ? i / (count - 1) : 0.5;
      // Same post count, evenly spaced along the railing that remains beside the opening.
      const along = t * (span - openWidth);
      const x = openWidth > 0 && start + along > openMin ? start + along + openWidth : start + along;
      const z = -7.6 + Math.sin(((x - start) / span) * Math.PI) * -0.45;
      TEMP_OBJECT.position.set(x, 0.55, z);
      TEMP_OBJECT.rotation.set(0, 0, 0);
      TEMP_OBJECT.scale.set(1, 1, 1);
      TEMP_OBJECT.updateMatrix();
      instanced.setMatrixAt(i, TEMP_OBJECT.matrix);
    }
    instanced.instanceMatrix.needsUpdate = true;
  }, [count, opening]);

  return (
    <instancedMesh
      ref={meshRef}
      name="concrete_balustrade_posts"
      args={[geometry, material, count]}
      castShadow={graphicsTier !== "mobile"}
      receiveShadow={graphicsTier !== "mobile"}
    />
  );
}

/**
 * Instanced ruined concrete basin piers (`Ruined concrete basin piers` in `zone_5a2_sutro_baths_ruins`).
 */
export function InstancedSutroBasinPiers({
  count,
  graphicsTier,
}: {
  readonly count: number;
  readonly graphicsTier: GraphicsTierId;
}): JSX.Element {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const segs = graphicsTier === "ultra" ? 10 : graphicsTier === "laptop" ? 7 : 4;

  const geometry = useMemo(
    () => new THREE.BoxGeometry(0.58, 2.3, 0.58, segs, segs, segs),
    [segs],
  );
  const material = usePbrMaterial("concrete", { color: "#5d6b61" }, graphicsTier);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useLayoutEffect(() => {
    const instanced = meshRef.current;
    if (!instanced) return;
    const cols = 7;
    for (let i = 0; i < count; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = -8.4 + col * 2.8;
      const z = -8.2 + row * 2.6;
      const hScale = 0.72 + ((i * 3) % 5) * 0.11;
      TEMP_OBJECT.position.set(x, 0.7 * hScale, z);
      TEMP_OBJECT.rotation.set(0, ((i % 4) * Math.PI) / 8, 0);
      TEMP_OBJECT.scale.set(1, hScale, 1);
      TEMP_OBJECT.updateMatrix();
      instanced.setMatrixAt(i, TEMP_OBJECT.matrix);
    }
    instanced.instanceMatrix.needsUpdate = true;
  }, [count]);

  return (
    <instancedMesh
      ref={meshRef}
      name="ruined_concrete_basin_piers"
      args={[geometry, material, count]}
      castShadow={graphicsTier !== "mobile"}
      receiveShadow={graphicsTier !== "mobile"}
    />
  );
}

/**
 * Instanced rusted iron sluice-gate rack teeth & bars (`Rusted sluice gate teeth` in `zone_5a2_sutro_baths_ruins`).
 */
export function InstancedSluiceGateTeeth({
  count,
  graphicsTier,
}: {
  readonly count: number;
  readonly graphicsTier: GraphicsTierId;
}): JSX.Element {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const segs = graphicsTier === "ultra" ? 32 : graphicsTier === "laptop" ? 20 : 12;
  const heightSegs = graphicsTier === "ultra" ? 11 : graphicsTier === "laptop" ? 7 : 4;

  const geometry = useMemo(
    () => new THREE.CylinderGeometry(0.045, 0.045, 1.45, segs, heightSegs),
    [segs, heightSegs],
  );
  const material = usePbrMaterial("wroughtIron", { color: "#6e4636" }, graphicsTier);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useLayoutEffect(() => {
    const instanced = meshRef.current;
    if (!instanced) return;
    const gates = 4;
    const perGate = Math.max(1, Math.ceil(count / gates));
    for (let i = 0; i < count; i++) {
      const gateIdx = Math.floor(i / perGate) % gates;
      const localIdx = i % perGate;
      const baseX = -5.4 + gateIdx * 3.6;
      const baseZ = -2.4 - (gateIdx % 2) * 2.8;
      TEMP_OBJECT.position.set(baseX + (localIdx - perGate * 0.5) * 0.11, 0.45, baseZ);
      TEMP_OBJECT.rotation.set(0, 0, 0);
      TEMP_OBJECT.scale.set(1, 1, 1);
      TEMP_OBJECT.updateMatrix();
      instanced.setMatrixAt(i, TEMP_OBJECT.matrix);
    }
    instanced.instanceMatrix.needsUpdate = true;
  }, [count]);

  return (
    <instancedMesh
      ref={meshRef}
      name="rusted_sluice_gate_teeth"
      args={[geometry, material, count]}
      castShadow={graphicsTier !== "mobile"}
      receiveShadow={graphicsTier !== "mobile"}
    />
  );
}

/**
 * Instanced hexagonal fractured basalt columns (`Fractured basalt rock columns` in `zone_5a3_basalt_sea_cave`).
 */
export function InstancedBasaltColumns({
  count,
  graphicsTier,
}: {
  readonly count: number;
  readonly graphicsTier: GraphicsTierId;
}): JSX.Element {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const heightSegs = graphicsTier === "ultra" ? 49 : graphicsTier === "laptop" ? 29 : 14;

  const geometry = useMemo(
    () => new THREE.CylinderGeometry(0.36, 0.42, 4.4, 6, heightSegs),
    [heightSegs],
  );
  const material = usePbrMaterial("rock", { color: "#424b50" }, graphicsTier);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useLayoutEffect(() => {
    const instanced = meshRef.current;
    if (!instanced) return;
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const idxAlong = Math.floor(i / 2);
      const z = -9.5 + (idxAlong * 19.0) / Math.max(1, Math.ceil(count / 2));
      const x = side * (3.6 + (idxAlong % 3) * 0.52);
      const hScale = 0.82 + (i % 5) * 0.12;
      TEMP_OBJECT.position.set(x, 1.9 * hScale, z);
      TEMP_OBJECT.rotation.set(0.03 * side, (i % 6) * (Math.PI / 3), -side * 0.05);
      TEMP_OBJECT.scale.set(1, hScale, 1);
      TEMP_OBJECT.updateMatrix();
      instanced.setMatrixAt(i, TEMP_OBJECT.matrix);
    }
    instanced.instanceMatrix.needsUpdate = true;
  }, [count]);

  return (
    <instancedMesh
      ref={meshRef}
      name="fractured_basalt_rock_columns"
      args={[geometry, material, count]}
      castShadow={graphicsTier !== "mobile"}
      receiveShadow={graphicsTier !== "mobile"}
    />
  );
}

/**
 * Instanced 1896 Victorian iron survey ringbolts (`Iron survey ringbolts` in `zone_5a3_basalt_sea_cave`).
 */
export function InstancedSurveyRingbolts({
  count,
  graphicsTier,
}: {
  readonly count: number;
  readonly graphicsTier: GraphicsTierId;
}): JSX.Element {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const radialSegs = graphicsTier === "ultra" ? 24 : graphicsTier === "laptop" ? 16 : 10;
  const tubularSegs = graphicsTier === "ultra" ? 40 : graphicsTier === "laptop" ? 28 : 16;

  const geometry = useMemo(
    () => new THREE.TorusGeometry(0.11, 0.026, radialSegs, tubularSegs),
    [radialSegs, tubularSegs],
  );
  const material = usePbrMaterial("brass", { color: "#8c693e" }, graphicsTier);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useLayoutEffect(() => {
    const instanced = meshRef.current;
    if (!instanced) return;
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const step = Math.floor(i / 2);
      const z = -8.0 + step * 1.05;
      TEMP_OBJECT.position.set(side * 3.15, 1.25 + (step % 2) * 0.25, z);
      TEMP_OBJECT.rotation.set(0, Math.PI * 0.5, 0);
      TEMP_OBJECT.scale.set(1, 1, 1);
      TEMP_OBJECT.updateMatrix();
      instanced.setMatrixAt(i, TEMP_OBJECT.matrix);
    }
    instanced.instanceMatrix.needsUpdate = true;
  }, [count]);

  return (
    <instancedMesh
      ref={meshRef}
      name="iron_survey_ringbolts"
      args={[geometry, material, count]}
      castShadow={false}
      receiveShadow={false}
    />
  );
}

/**
 * Pacific ocean & Seal Rocks vista shared across 2026 coastal zones. The animated shared water
 * plane keeps its near edge where the old 48 x 36 m plane started and runs out to the horizon.
 */
export function SealRocksSurfVista({
  position = [0, -2.6, -18],
  graphicsTier,
  timeOfDay,
}: {
  readonly position?: readonly [number, number, number];
  readonly graphicsTier: GraphicsTierId;
  readonly timeOfDay: TimeOfDay;
}): JSX.Element {
  const preset: WaterPresetName = waterPresetForTimeOfDay(timeOfDay);
  const rockColors = ["#4a504e", "#434946", "#545b58"] as const;

  return (
    <group name="seal-rocks-surf-vista">
      <WaterSurface
        tier={graphicsTier}
        preset={preset}
        position={[position[0], position[1], position[2] - 132]}
        size={[420, 300]}
      />

      {/* Seal Rocks craggy stacks */}
      <mesh position={[position[0] - 6.5, position[1] + 2.2, position[2] - 4.5]} castShadow>
        <dodecahedronGeometry args={[3.2, 1]} />
        <Pbr kind="rock" color={rockColors[0]} />
      </mesh>
      <mesh position={[position[0] + 4.8, position[1] + 1.8, position[2] - 6.0]} castShadow>
        <dodecahedronGeometry args={[2.6, 1]} />
        <Pbr kind="rock" color={rockColors[1]} />
      </mesh>
      <mesh position={[position[0] - 0.8, position[1] + 1.3, position[2] - 3.2]} castShadow>
        <dodecahedronGeometry args={[1.9, 1]} />
        <Pbr kind="rock" color={rockColors[2]} />
      </mesh>
    </group>
  );
}
