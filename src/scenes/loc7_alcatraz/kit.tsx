import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import type { GraphicsTierId, PointLightPoolEntry } from "../../contracts/graphics.js";
import type { TimeOfDay } from "../../contracts/zones.js";
import { ProceduralEnvironment, type EnvironmentPresetName } from "../shared/environment.js";
import { Pbr } from "../shared/materials.js";
import { WaterSurface } from "../shared/water.js";
import { SceneFog } from "../shared/fog.js";
import { getSoftEdgeAlphaTexture } from "../shared/materials.js";

export interface TransformSpec {
  readonly position: readonly [number, number, number];
  readonly rotation?: readonly [number, number, number];
  readonly scale?: readonly [number, number, number];
}

export interface AlcatrazPointLightSpec {
  readonly lightId: string;
  readonly position: readonly [number, number, number];
  readonly color: string;
  readonly intensity: number;
  readonly maxDistanceMeters: number;
  readonly haloScale?: number;
}

export interface AlcatrazSpotLightSpec {
  readonly lightId: string;
  readonly position: readonly [number, number, number];
  readonly targetPosition: readonly [number, number, number];
  readonly color: string;
  readonly intensity: number;
  readonly angle: number;
  readonly penumbra: number;
  readonly distance: number;
  readonly enabledOnTiers: readonly ("laptop" | "ultra")[];
}

/**
 * Helper to build canonical PointLightPoolEntry records for ZoneGpuDescriptor.
 * Enforces castShadow: false, maxDistanceMeters <= 6.0, and decay: 2.
 */
export function buildPointLightPoolEntries(
  zoneId: string,
  count: number,
  maxDistanceMeters = 5.5,
): PointLightPoolEntry[] {
  return Array.from({ length: count }, (_, idx) => ({
    lightId: `${zoneId}_pt_0${idx + 1}`,
    type: "PointLight" as const,
    castShadow: false as const,
    maxDistanceMeters,
    decay: 2 as const,
    usesEmissiveHaloSprite: true,
  }));
}

/**
 * Helper to compute a normalized quaternion [x, y, z, w] from yaw and pitch in radians.
 */
export function eulerYawPitchToQuaternion(
  yawRad: number,
  pitchRad = 0,
): readonly [number, number, number, number] {
  const euler = new THREE.Euler(pitchRad, yawRad, 0, "YXZ");
  const quat = new THREE.Quaternion().setFromEuler(euler).normalize();
  return [
    Number(quat.x.toFixed(6)),
    Number(quat.y.toFixed(6)),
    Number(quat.z.toFixed(6)),
    Number(quat.w.toFixed(6)),
  ] as const;
}

/**
 * Tier-clamped non-shadow PointLight pool with additive emissive halo spheres.
 * Mobile: max 2 active; Laptop: max 4 active; Ultra: max 6 active.
 */
export function AlcatrazPointLightPool({
  graphicsTier,
  lights,
}: {
  readonly graphicsTier: GraphicsTierId;
  readonly lights: readonly AlcatrazPointLightSpec[];
}) {
  const maxActive =
    graphicsTier === "mobile" ? 2 : graphicsTier === "laptop" ? 4 : 6;
  const activeLights = lights.slice(0, maxActive);

  return (
    <group name="alcatraz-point-light-pool">
      {activeLights.map((light) => {
        const clampedDistance = Math.min(6.0, light.maxDistanceMeters);
        const haloRadius = light.haloScale ?? 0.22;
        return (
          <group key={light.lightId} position={light.position}>
            <pointLight
              name={light.lightId}
              color={light.color}
              intensity={light.intensity}
              distance={clampedDistance}
              decay={2}
              castShadow={false}
            />
            <mesh name={`${light.lightId}_emissive_halo`}>
              <sphereGeometry args={[haloRadius, 12, 12]} />
              <meshBasicMaterial
                color={light.color}
                transparent
                opacity={0.78}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

/**
 * Tier-gated SpotLight shadow casters:
 * Mobile: 0 shadow casters
 * Laptop: 1 SpotLight shadow caster (1024x1024)
 * Ultra: up to 2 SpotLight shadow casters (2048x2048)
 */
export function AlcatrazShadowSpotLights({
  graphicsTier,
  spots,
}: {
  readonly graphicsTier: GraphicsTierId;
  readonly spots: readonly AlcatrazSpotLightSpec[];
}) {
  if (graphicsTier === "mobile") {
    return null;
  }

  const activeSpots = spots.filter((spot) =>
    spot.enabledOnTiers.includes(graphicsTier),
  );
  const shadowMapSize = graphicsTier === "ultra" ? 2048 : 1024;

  return (
    <group name="alcatraz-shadow-spotlights">
      {activeSpots.map((spot) => (
        <group key={spot.lightId}>
          <spotLight
            name={spot.lightId}
            position={spot.position}
            color={spot.color}
            intensity={spot.intensity}
            angle={spot.angle}
            penumbra={spot.penumbra}
            distance={spot.distance}
            decay={2}
            castShadow
            shadow-mapSize-width={shadowMapSize}
            shadow-mapSize-height={shadowMapSize}
            shadow-bias={-0.0002}
          />
          <mesh position={spot.targetPosition} visible={false}>
            <boxGeometry args={[0.1, 0.1, 0.1]} />
            <meshBasicMaterial />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * Midnight Alcatraz fog & tier-responsive atmospheric mist layers.
 */
export function AlcatrazFogAndAtmosphere({
  graphicsTier,
  timeOfDay,
  fogColor = "#0a131c",
  baseDensity = 0.036,
  environmentPreset = "wharfInterior",
}: {
  readonly graphicsTier: GraphicsTierId;
  readonly timeOfDay: TimeOfDay;
  readonly fogColor?: string;
  readonly baseDensity?: number;
  readonly environmentPreset?: EnvironmentPresetName;
}) {
  const driftRef = useRef<THREE.Group>(null);
  const density = timeOfDay === "night" ? baseDensity : baseDensity * 0.75;

  useFrame(({ clock }) => {
    if (!driftRef.current || graphicsTier === "mobile") return;
    const t = clock.getElapsedTime();
    driftRef.current.position.x = Math.sin(t * 0.25) * 1.4;
    driftRef.current.position.z = Math.cos(t * 0.18) * 1.1;
  });

  return (
    <group name="alcatraz-atmosphere">
      <SceneFog color={fogColor} density={density} />
      <ProceduralEnvironment preset={environmentPreset} timeOfDay={timeOfDay} tier={graphicsTier} />
      {/* Moonlit fill: low enough to stay nocturnal, high enough that dock and cellhouse
          shapes and materials still read outside the lamp pools (never pure black). */}
      <ambientLight color="#8aa2c4" intensity={0.55} />
      <hemisphereLight args={["#a8bede", "#2a3038", 0.75]} />

      {/* 2D mist planes on all tiers, animated drift on laptop/ultra, volumetric cones on ultra */}
      <group ref={driftRef} name="mist-drift-planes">
        <mesh position={[0, 1.1, -6]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[28, 22, 1, 1]} />
          <meshBasicMaterial
            color="#1e3246"
            transparent
            opacity={graphicsTier === "mobile" ? 0.14 : 0.2}
            alphaMap={getSoftEdgeAlphaTexture()}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[0, 2.8, 4]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[26, 20, 1, 1]} />
          <meshBasicMaterial
            color="#263f57"
            transparent
            opacity={graphicsTier === "mobile" ? 0.1 : 0.16}
            alphaMap={getSoftEdgeAlphaTexture()}
            depthWrite={false}
          />
        </mesh>
        {graphicsTier === "ultra" && (
          <mesh position={[0, 5.2, -2]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[32, 26, 2, 2]} />
            <meshBasicMaterial
              color="#335474"
              transparent
              opacity={0.12}
              alphaMap={getSoftEdgeAlphaTexture()}
              depthWrite={false}
            />
          </mesh>
        )}
      </group>
    </group>
  );
}

/**
 * Reusable InstancedMesh batch component that populates instance matrices
 * deterministically from TransformSpec[] and flags instanceMatrix.needsUpdate.
 */
export function InstancedTransformBatch({
  meshId,
  transforms,
  castShadow = false,
  receiveShadow = true,
  children,
}: {
  readonly meshId: string;
  readonly transforms: readonly TransformSpec[];
  readonly castShadow?: boolean;
  readonly receiveShadow?: boolean;
  readonly children: ReactNode;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useLayoutEffect(() => {
    const instanced = meshRef.current;
    if (!instanced) return;

    transforms.forEach((item, index) => {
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
      instanced.setMatrixAt(index, dummy.matrix);
    });
    instanced.count = transforms.length;
    instanced.instanceMatrix.needsUpdate = true;
    instanced.computeBoundingSphere();

    return () => {
      instanced.geometry?.dispose();
    };
  }, [dummy, transforms]);

  return (
    <instancedMesh
      ref={meshRef}
      name={meshId}
      args={[undefined, undefined, transforms.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    >
      {children}
    </instancedMesh>
  );
}

/**
 * Animated rotating Alcatraz Island Lighthouse beacon cone sweeping midnight bay fog.
 */
export function RotatingAlcatrazBeacon({
  position = [-14, 16, -18],
  graphicsTier,
}: {
  readonly position?: readonly [number, number, number];
  readonly graphicsTier: GraphicsTierId;
}) {
  const rotorRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!rotorRef.current) return;
    // 5-second period rotation matching the inspection bark description
    rotorRef.current.rotation.y = (clock.getElapsedTime() * (Math.PI * 2)) / 5.0;
  });

  return (
    <group name="alcatraz-lighthouse-beacon" position={position}>
      {/* Concrete octagonal lighthouse tower shaft */}
      <mesh position={[0, -6, 0]} receiveShadow>
        <cylinderGeometry args={[1.4, 2.1, 12, 8]} />
        <Pbr kind="concrete" color="#9aa1a6" />
      </mesh>
      {/* Lantern gallery cupola */}
      <mesh position={[0, 0.8, 0]}>
        <cylinderGeometry args={[1.25, 1.25, 1.8, 8]} />
        <Pbr kind="wroughtIron" color="#3a4651" />
      </mesh>
      {/* Rotating Fresnel lens & volumetric-style emissive fog cone */}
      <group ref={rotorRef} position={[0, 0.9, 0]}>
        <mesh>
          <sphereGeometry args={[0.55, 12, 12]} />
          <meshBasicMaterial color="#fff7d6" />
        </mesh>
        <mesh position={[0, -1.6, 11]} rotation={[Math.PI / 2 + 0.14, 0, 0]}>
          <coneGeometry
            args={[
              4.2,
              22,
              graphicsTier === "mobile" ? 12 : 24,
              1,
              true,
            ]}
          />
          <meshBasicMaterial
            color="#fef3c7"
            transparent
            opacity={graphicsTier === "mobile" ? 0.14 : 0.22}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
        {/* Opposite secondary counter-beam */}
        <mesh position={[0, -1.6, -11]} rotation={[-Math.PI / 2 - 0.14, 0, 0]}>
          <coneGeometry
            args={[
              3.4,
              22,
              graphicsTier === "mobile" ? 10 : 20,
              1,
              true,
            ]}
          />
          <meshBasicMaterial
            color="#dbeafe"
            transparent
            opacity={graphicsTier === "mobile" ? 0.08 : 0.14}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Zone 7A Modular Kit — Boat Dock, Culprit RIBs, 1939 Brick Powerhouse,
 * 3-Phase Copper Switchgear, Westinghouse Synchroscope, and Steam Manifold.
 */
export function AlcatrazPowerhouseKit({
  graphicsTier,
}: {
  readonly graphicsTier: GraphicsTierId;
}) {
  const segs = graphicsTier === "mobile" ? 16 : graphicsTier === "laptop" ? 32 : 48;
  const gridSegs = graphicsTier === "mobile" ? 48 : graphicsTier === "laptop" ? 96 : 144;

  return (
    <group name="alcatraz-powerhouse-kit">
      {/* Midnight Bay water expanse around the service wharf (subdivided wave mesh) */}
      <WaterSurface tier={graphicsTier} preset="bayNight" position={[0, -0.85, -10]} size={[300, 300]} />

      {/* Concrete & timber Powerhouse Service Dock apron */}
      <mesh position={[0, -0.25, -8.5]} receiveShadow>
        <boxGeometry args={[20, 0.5, 9, 12, 2, 8]} />
        <Pbr kind="concrete" color="#4b535a" />
      </mesh>

      {/* Darkened 32-ft Harbor Launch M/V hull at south berth + CRT radar helm */}
      <group name="allied-harbor-launch" position={[-4.5, -0.3, -12.2]}>
        <mesh castShadow={graphicsTier !== "mobile"} receiveShadow>
          <boxGeometry args={[3.2, 1.1, 7.6, 8, 4, 16]} />
          <Pbr kind="paintedTimber" color="#2c3b4b" />
        </mesh>
        {/* Pilothouse cabin & glowing green CRT radar hood */}
        <mesh position={[0, 1.05, 0.8]} castShadow={graphicsTier !== "mobile"}>
          <boxGeometry args={[2.2, 1.3, 2.8, 6, 4, 8]} />
          <Pbr kind="paintedTimber" color="#37495c" />
        </mesh>
        <mesh position={[0, 1.15, 2.22]}>
          <cylinderGeometry args={[0.38, 0.38, 0.16, segs, 4]} />
          <meshStandardMaterial
            color="#10b981"
            emissive="#059669"
            emissiveIntensity={1.35}
            roughness={0.25}
          />
        </mesh>
        {/* Dropped 400A copper cartridge fuse crate on dock timbers */}
        <mesh position={[2.3, 0.48, 2.8]}>
          <cylinderGeometry args={[0.16, 0.16, 0.65, segs, 4]} />
          <meshStandardMaterial
            color="#d97706"
            emissive="#92400e"
            emissiveIntensity={0.45}
            metalness={0.85}
            roughness={0.28}
          />
        </mesh>
      </group>

      {/* Two culprit black rigid-hull inflatables (RIBs) tied off by the coal chute */}
      <group name="culprit-black-ribs" position={[-7.8, -0.42, -9.6]}>
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[2.1, 0.65, 4.8, 6, 2, 10]} />
          <Pbr kind="paintedTimber" color="#232d40" />
        </mesh>
        <mesh position={[2.4, 0, -0.4]}>
          <boxGeometry args={[2.1, 0.65, 4.8, 6, 2, 10]} />
          <Pbr kind="paintedTimber" color="#27324a" />
        </mesh>
      </group>

      {/* 1939 Industrial Brick Powerhouse Interior Floor & Masonry Relief Walls */}
      <mesh position={[0, -0.1, 2.5]} receiveShadow>
        <boxGeometry args={[22, 0.2, 14, 24, 1, 16]} />
        <Pbr kind="concrete" color="#444b52" />
      </mesh>
      {/* Rear & side brick walls with masonry course subdivisions */}
      <mesh position={[0, 4.5, 9.3]} receiveShadow>
        <boxGeometry args={[22, 9.2, 0.45, gridSegs, 18, 2]} />
        <Pbr kind="redBrick" color="#7a4a40" />
      </mesh>
      <mesh position={[-10.8, 4.5, 2.5]} receiveShadow>
        <boxGeometry args={[0.45, 9.2, 14, 2, 18, 28]} />
        <Pbr kind="redBrick" color="#74443a" />
      </mesh>
      <mesh position={[10.8, 4.5, 2.5]} receiveShadow>
        <boxGeometry args={[0.45, 9.2, 14, 2, 18, 28]} />
        <Pbr kind="redBrick" color="#74443a" />
      </mesh>
      {/* Powerhouse tall smokestack rising on north-east corner */}
      <mesh position={[8.6, 11.0, -2.5]} castShadow={graphicsTier !== "mobile"} receiveShadow>
        <cylinderGeometry args={[1.15, 1.65, 16, segs, 16]} />
        <Pbr kind="redBrick" color="#80503f" />
      </mesh>

      {/* Three-Phase Copper Switchgear Cabinet, 400A Fuse Block & Rotary Synchroscope */}
      <group name="three-phase-switchgear-assembly" position={[0, 0, 5.8]}>
        <mesh position={[0, 1.9, 0]} castShadow={graphicsTier !== "mobile"} receiveShadow>
          <boxGeometry args={[6.8, 3.8, 1.2, 16, 10, 4]} />
          <Pbr kind="wroughtIron" color="#33425a" />
        </mesh>
        {/* Copper 3-phase busbars (A / B / C) */}
        <mesh position={[-1.8, 2.1, 0.65]}>
          <boxGeometry args={[1.6, 0.14, 0.08, 8, 2, 2]} />
          <Pbr kind="copper" />
        </mesh>
        <mesh position={[0, 2.1, 0.65]}>
          <boxGeometry args={[1.6, 0.14, 0.08, 8, 2, 2]} />
          <Pbr kind="copper" />
        </mesh>
        <mesh position={[1.8, 2.1, 0.65]}>
          <boxGeometry args={[1.6, 0.14, 0.08, 8, 2, 2]} />
          <Pbr kind="copper" />
        </mesh>
        {/* 400A Cartridge Fuse Clip Block */}
        <mesh position={[-2.2, 1.35, 0.68]}>
          <boxGeometry args={[0.7, 0.9, 0.24, 4, 4, 2]} />
          <meshStandardMaterial
            color="#d97706"
            emissive="#78350f"
            emissiveIntensity={0.4}
            metalness={0.85}
            roughness={0.3}
          />
        </mesh>
        {/* 1939 Rotary Synchroscope Dial at center top */}
        <mesh position={[0, 3.05, 0.66]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.58, 0.58, 0.18, segs, 6]} />
          <meshStandardMaterial
            color="#fef3c7"
            emissive="#f59e0b"
            emissiveIntensity={0.55}
            roughness={0.3}
            metalness={0.4}
          />
        </mesh>
        {/* 1859 Citadel Feeder Conduit Collar & Stamped Quartermaster Plaque */}
        <mesh position={[4.2, 1.2, 1.2]}>
          <cylinderGeometry args={[0.38, 0.44, 2.4, segs, 8]} />
          <Pbr kind="wroughtIron" color="#4a5568" />
        </mesh>
        <mesh position={[4.2, 1.4, 1.66]}>
          <boxGeometry args={[0.95, 0.55, 0.06, 4, 4, 1]} />
          <Pbr kind="brass" color="#a8672f" />
        </mesh>
      </group>

      {/* Steam Pressure Manifold & Boiler Drum on West Wall */}
      <group name="steam-boiler-manifold" position={[-6.4, 0, 3.2]}>
        <mesh position={[0, 1.8, 0]} rotation={[0, 0, Math.PI / 2]} castShadow={graphicsTier !== "mobile"}>
          <cylinderGeometry args={[1.35, 1.35, 4.6, segs, 14]} />
          <Pbr kind="wroughtIron" color="#5a4538" />
        </mesh>
        {/* Brass valve handwheels */}
        <mesh position={[1.4, 1.6, 1.45]}>
          <torusGeometry args={[0.32, 0.05, 16, segs]} />
          <Pbr kind="brass" color="#c9962a" />
        </mesh>
        <mesh position={[0.2, 1.6, 1.45]}>
          <torusGeometry args={[0.32, 0.05, 16, segs]} />
          <Pbr kind="brass" color="#c9962a" />
        </mesh>
      </group>

      {/* Cliffside Guard Walk ascending East toward Cellhouse Broadway */}
      <group name="cliffside-guard-walk" position={[8.2, 0.4, 4.8]}>
        <mesh position={[0, 0.4, 0]} rotation={[0, 0, 0.18]} receiveShadow>
          <boxGeometry args={[4.4, 0.3, 3.2, 10, 2, 8]} />
          <Pbr kind="concrete" color="#5d6775" />
        </mesh>
        <mesh position={[1.8, 2.1, 0]}>
          <boxGeometry args={[0.35, 2.8, 1.8, 4, 8, 6]} />
          <Pbr kind="wroughtIron" color="#4a5568" />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Zone 7B Modular Kit — Main Cellhouse ("Broadway") 3-Tier Concrete Aisle,
 * Cell 14-D Solitary Cage, "Times Square" Stencil, Utility Cut-Off Box,
 * and the Wrought-Iron Citadel Floor Grating in Central Broadway.
 */
export function AlcatrazCellhouseBroadwayKit({
  graphicsTier,
}: {
  readonly graphicsTier: GraphicsTierId;
}) {
  const segs = graphicsTier === "mobile" ? 16 : graphicsTier === "laptop" ? 32 : 48;
  const wallSegsZ = graphicsTier === "mobile" ? 36 : graphicsTier === "laptop" ? 72 : 112;

  return (
    <group name="alcatraz-cellhouse-broadway-kit">
      {/* Polished concrete Broadway central corridor floor (split around central hatch) */}
      <mesh position={[0, -0.1, -9.5]} receiveShadow>
        <boxGeometry args={[14, 0.2, 11, 20, 1, 20]} />
        <Pbr kind="concrete" color="#5a6a80" />
      </mesh>
      <mesh position={[0, -0.1, 9.5]} receiveShadow>
        <boxGeometry args={[14, 0.2, 11, 20, 1, 20]} />
        <Pbr kind="concrete" color="#5a6a80" />
      </mesh>
      <mesh position={[-4.5, -0.1, 0]} receiveShadow>
        <boxGeometry args={[5, 0.2, 8, 10, 1, 16]} />
        <Pbr kind="concrete" color="#5a6a80" />
      </mesh>
      <mesh position={[4.5, -0.1, 0]} receiveShadow>
        <boxGeometry args={[5, 0.2, 8, 10, 1, 16]} />
        <Pbr kind="concrete" color="#5a6a80" />
      </mesh>

      {/* B-Block & C-Block 3-Tier Concrete Cellblock Massing Walls */}
      <mesh position={[-5.8, 4.8, 0]} receiveShadow>
        <boxGeometry args={[2.2, 9.6, 28, 4, 24, wallSegsZ]} />
        <Pbr kind="concrete" color="#74839a" />
      </mesh>
      <mesh position={[5.8, 4.8, 0]} receiveShadow>
        <boxGeometry args={[2.2, 9.6, 28, 4, 24, wallSegsZ]} />
        <Pbr kind="concrete" color="#74839a" />
      </mesh>

      {/* Tier 2 & Tier 3 Concrete Catwalk Walkways */}
      <mesh position={[-3.9, 3.2, 0]} receiveShadow>
        <boxGeometry args={[1.6, 0.18, 28, 4, 2, wallSegsZ]} />
        <Pbr kind="concrete" color="#5d6775" />
      </mesh>
      <mesh position={[3.9, 3.2, 0]} receiveShadow>
        <boxGeometry args={[1.6, 0.18, 28, 4, 2, wallSegsZ]} />
        <Pbr kind="concrete" color="#5d6775" />
      </mesh>
      <mesh position={[-3.9, 6.4, 0]} receiveShadow>
        <boxGeometry args={[1.6, 0.18, 28, 4, 2, wallSegsZ]} />
        <Pbr kind="concrete" color="#5d6775" />
      </mesh>
      <mesh position={[3.9, 6.4, 0]} receiveShadow>
        <boxGeometry args={[1.6, 0.18, 28, 4, 2, wallSegsZ]} />
        <Pbr kind="concrete" color="#5d6775" />
      </mesh>

      {/* Cell 14-D Featured Solitary Cell Recess (East Side) */}
      <group name="cell-14d-recess" position={[3.8, 0, -2.5]}>
        <mesh position={[0.6, 1.4, 0]} castShadow={graphicsTier !== "mobile"}>
          <boxGeometry args={[1.8, 2.8, 2.4, 6, 8, 8]} />
          <Pbr kind="wroughtIron" color="#33425a" />
        </mesh>
        {/* Heavy 1934 sliding bar-lock box */}
        <mesh position={[-0.32, 1.35, 0.9]}>
          <boxGeometry args={[0.22, 0.48, 0.36, 4, 4, 4]} />
          <meshStandardMaterial
            color="#94a3b8"
            emissive="#38bdf8"
            emissiveIntensity={0.25}
            metalness={0.85}
            roughness={0.3}
          />
        </mesh>
      </group>

      {/* Central Broadway 1859 Wrought-Iron Citadel Floor Grating & Subterranean Brick Shaft */}
      <group name="broadway-citadel-floor-hatch" position={[0, -0.05, 0]}>
        {/* Red-brick 1859 Citadel shaft visible directly beneath the grating */}
        <mesh position={[0, -1.6, 0]}>
          <cylinderGeometry args={[2.1, 2.1, 3.0, segs, 12, true]} />
          <meshStandardMaterial
            color="#6b2d21"
            roughness={0.88}
            metalness={0.12}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* Subterranean amber glow rising from the 1859 Citadel below */}
        <mesh position={[0, -2.8, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[2.0, segs]} />
          <meshBasicMaterial color="#b45309" transparent opacity={0.42} />
        </mesh>
        {/* Heavy wrought-iron grating frame */}
        <mesh position={[0, 0.04, 0]} castShadow={graphicsTier !== "mobile"} receiveShadow>
          <boxGeometry args={[3.4, 0.12, 3.4, 12, 2, 12]} />
          <Pbr kind="wroughtIron" color="#37445a" />
        </mesh>
        {/* Dropped wrought-iron Citadel grate key & ring glint on grate bar */}
        <mesh position={[0.65, 0.14, 0.55]} rotation={[0, 0.6, 0]}>
          <torusGeometry args={[0.14, 0.035, 16, segs]} />
          <meshStandardMaterial
            color="#f59e0b"
            emissive="#d97706"
            emissiveIntensity={0.65}
            metalness={0.92}
            roughness={0.2}
          />
        </mesh>
      </group>

      {/* North End "Times Square" Stencil Bulkhead & Clock */}
      <group name="times-square-bulkhead" position={[0, 0, 13.8]}>
        <mesh position={[0, 4.8, 0]} receiveShadow>
          <boxGeometry args={[14, 9.6, 0.5, 20, 16, 2]} />
          <Pbr kind="concrete" color="#5a6a80" />
        </mesh>
        {/* Painted "BROADWAY / TIMES SQUARE" stencil plaque */}
        <mesh position={[0, 3.4, -0.28]}>
          <boxGeometry args={[4.2, 0.9, 0.06, 8, 2, 1]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.65} metalness={0.1} />
        </mesh>
        {/* Institutional wall clock above Times Square */}
        <mesh position={[0, 5.2, -0.3]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.65, 0.65, 0.14, segs, 4]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.4} metalness={0.3} />
        </mesh>
      </group>

      {/* Utility Cut-Off & Fire-Egress Latch Box on West Pillar */}
      <group name="broadway-utility-cutoff" position={[-3.2, 1.5, -5.8]}>
        <mesh castShadow={graphicsTier !== "mobile"}>
          <boxGeometry args={[0.45, 0.85, 0.65, 4, 6, 4]} />
          <Pbr kind="wroughtIron" color="#46566e" />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Zone 7C Modular Kit — Buried 1859 Civil War Brick Citadel, Dry Moat & Scarp Wall,
 * Creeping Tidal Cistern Water Plane, 1854 Gold Slug Assay Balance Table,
 * and the Monumental 1864 Brass-and-Iron Columbiad Triad Treasury Door.
 */
export function AlcatrazBrickCitadelVaultKit({
  graphicsTier,
}: {
  readonly graphicsTier: GraphicsTierId;
}) {
  const waterRef = useRef<THREE.Group>(null);
  const outerRingRef = useRef<THREE.Mesh>(null);
  const middleRingRef = useRef<THREE.Mesh>(null);
  const segs = graphicsTier === "mobile" ? 20 : graphicsTier === "laptop" ? 36 : 52;

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (waterRef.current) {
      // Subtle creeping tidal swell in the subterranean moat cistern
      waterRef.current.position.y = -0.52 + Math.sin(t * 1.1) * 0.045;
    }
    if (outerRingRef.current && middleRingRef.current) {
      // Subtle 2:1 planetary gear idle oscillation hint
      const baseAngle = Math.sin(t * 0.35) * 0.08;
      outerRingRef.current.rotation.z = baseAngle;
      middleRingRef.current.rotation.z = -baseAngle * 0.5;
    }
  });

  return (
    <group name="alcatraz-brick-citadel-vault-kit">
      {/* Subterranean 1859 Citadel Stone Causeway & Casemate Floor */}
      <mesh position={[0, -0.15, 0]} receiveShadow>
        <boxGeometry args={[12, 0.3, 22, 20, 2, 36]} />
        <Pbr kind="concrete" color="#5a4a42" />
      </mesh>

      {/* Dry Moat & Creeping San Francisco Bay Tidal Cistern Basin */}
      <group name="prop-cistern_water" userData={{ required: "story" }}>
      <group ref={waterRef} name="creeping-tidal-cistern-water" position={[0, -0.52, -1.5]}>
        <WaterSurface tier={graphicsTier} preset="tidalSlip" size={[22, 24]} />
      </group>

      </group>

      {/* 1859 Red-Brick Scarp & Counterscarp Fortification Walls */}
      <mesh position={[-8.8, 3.6, 0]} receiveShadow>
        <boxGeometry args={[0.8, 8.2, 24, 2, 20, 48]} />
        <Pbr kind="redBrick" color="#84503f" />
      </mesh>
      <mesh position={[8.8, 3.6, 0]} receiveShadow>
        <boxGeometry args={[0.8, 8.2, 24, 2, 20, 48]} />
        <Pbr kind="redBrick" color="#84503f" />
      </mesh>
      <mesh position={[0, 3.6, -11.5]} receiveShadow>
        <boxGeometry args={[18.4, 8.2, 0.8, 32, 20, 2]} />
        <Pbr kind="redBrick" color="#7a493b" />
      </mesh>

      {/* Wrought-Iron Ladder descending from Cellhouse Broadway Hatch */}
      <group name="broadway-descent-ladder" position={[0, 0, -9.2]}>
        <mesh position={[-0.35, 3.8, 0]}>
          <cylinderGeometry args={[0.04, 0.04, 7.6, 12, 8]} />
          <Pbr kind="wroughtIron" color="#37445a" />
        </mesh>
        <mesh position={[0.35, 3.8, 0]}>
          <cylinderGeometry args={[0.04, 0.04, 7.6, 12, 8]} />
          <Pbr kind="wroughtIron" color="#37445a" />
        </mesh>
      </group>

      {/* 1854 Gold Rush Assay Balance Table, Graduated Cylinder, Casket & 1864 Brass Plate */}
      <group name="assay-balance-station" position={[-2.6, 0, 2.2]}>
        {/* Heavy ordnance oak & iron assay table */}
        <mesh position={[0, 0.55, 0]} castShadow={graphicsTier !== "mobile"} receiveShadow>
          <boxGeometry args={[2.4, 1.1, 1.4, 8, 4, 6]} />
          <Pbr kind="varnishedWood" color="#6a3f1e" />
        </mesh>
        {/* Brass Archimedes hydrostatic balance beam */}
        <mesh position={[-0.4, 1.45, 0]} castShadow={graphicsTier !== "mobile"}>
          <cylinderGeometry args={[0.05, 0.08, 0.7, segs, 4]} />
          <Pbr kind="brass" color="#d1a52c" />
        </mesh>
        <mesh position={[-0.4, 1.78, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.025, 0.025, 0.95, segs, 4]} />
          <Pbr kind="brass" color="#d9b43a" />
        </mesh>
        {/* Glass graduated displacement cylinder */}
        <mesh position={[0.15, 1.38, 0.18]}>
          <cylinderGeometry args={[0.14, 0.14, 0.52, segs, 4]} />
          <meshStandardMaterial
            color="#bae6fd"
            transparent
            opacity={0.62}
            roughness={0.12}
            metalness={0.1}
          />
        </mesh>
        {/* Open iron-bound casket of eight 1854 octagonal $50 gold slugs */}
        <mesh position={[0.68, 1.2, -0.1]}>
          <boxGeometry args={[0.62, 0.22, 0.48, 4, 2, 4]} />
          <meshStandardMaterial
            color="#fbbf24"
            emissive="#b45309"
            emissiveIntensity={0.45}
            metalness={0.94}
            roughness={0.18}
          />
        </mesh>
        {/* 1864 Engraved Naval Brass Specific-Gravity & 2:1 Gear-Ratio Plate */}
        <mesh position={[-0.95, 1.22, 0.35]} rotation={[-0.35, 0, 0]}>
          <boxGeometry args={[0.68, 0.04, 0.46, 4, 1, 4]} />
          <meshStandardMaterial
            color="#d97706"
            emissive="#78350f"
            emissiveIntensity={0.3}
            metalness={0.88}
            roughness={0.26}
          />
        </mesh>
      </group>

      {/* Monumental 1864 Brass-and-Iron Columbiad Triad Treasury Door (North Wall) */}
      <group name="prop-triad_vault_door" userData={{ required: "story" }} position={[0, 0, 8.6]}>
        {/* Massive brick & granite casemate vault bulkhead */}
        <mesh position={[0, 3.8, 0.4]} receiveShadow>
          <boxGeometry args={[14, 7.8, 1.2, 24, 16, 4]} />
          <Pbr kind="redBrick" color="#7a4638" />
        </mesh>
        {/* Circular cast-iron Columbiad vault frame */}
        <mesh
          position={[0, 2.8, -0.12]}
          rotation={[Math.PI / 2, 0, 0]}
          castShadow={graphicsTier !== "mobile"}
          receiveShadow
        >
          <cylinderGeometry args={[2.55, 2.55, 0.42, segs, 6]} />
          <Pbr kind="wroughtIron" color="#33425a" />
        </mesh>
        {/* Outer Ring A — The Bastion Ring recess */}
        <mesh ref={outerRingRef} position={[0, 2.8, -0.36]}>
          <torusGeometry args={[1.85, 0.14, 24, segs]} />
          <meshStandardMaterial
            color="#d97706"
            emissive="#92400e"
            emissiveIntensity={0.35}
            metalness={0.92}
            roughness={0.22}
          />
        </mesh>
        {/* Middle Ring B — The Sea-Cliff Ring recess (2:1 coupled planetary gear) */}
        <mesh ref={middleRingRef} position={[0, 2.8, -0.4]}>
          <torusGeometry args={[1.28, 0.12, 24, segs]} />
          <meshStandardMaterial
            color="#eab308"
            emissive="#a16207"
            emissiveIntensity={0.4}
            metalness={0.94}
            roughness={0.2}
          />
        </mesh>
        {/* Inner Ring C — The Sentinel Ring recess */}
        <mesh position={[0, 2.8, -0.44]}>
          <torusGeometry args={[0.72, 0.11, 24, segs]} />
          <meshStandardMaterial
            color="#fde047"
            emissive="#ca8a04"
            emissiveIntensity={0.5}
            metalness={0.95}
            roughness={0.18}
          />
        </mesh>
        {/* Union Treasury Reserve Alcove behind the vault door */}
        <mesh position={[0, 2.2, 2.1]} receiveShadow>
          <boxGeometry args={[5.4, 4.2, 2.6, 10, 8, 6]} />
          <Pbr kind="redBrick" color="#6e4033" />
        </mesh>
        {/* Bullion chests & 1864 Harbor-Mine Ledger plinth inside reserve */}
        <mesh position={[0, 1.05, 2.0]}>
          <boxGeometry args={[1.6, 0.9, 0.95, 4, 4, 4]} />
          <meshStandardMaterial
            color="#f59e0b"
            emissive="#92400e"
            emissiveIntensity={0.38}
            metalness={0.9}
            roughness={0.24}
          />
        </mesh>
      </group>
    </group>
  );
}
