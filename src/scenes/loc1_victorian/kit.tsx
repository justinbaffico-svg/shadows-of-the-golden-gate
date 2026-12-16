import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { GraphicsTierId, PointLightPoolEntry } from "../../contracts/graphics.js";
import type { TimeOfDay } from "../../contracts/zones.js";
import { Pbr, type PbrMaterialKind } from "../shared/materials.js";
import { ProceduralEnvironment } from "../shared/environment.js";
import { mergeWorldUvParts, type MergePart } from "../shared/world-uv.js";
import { SceneFog } from "../shared/fog.js";

export type Vector3Tuple = readonly [x: number, y: number, z: number];
export type QuaternionTuple = readonly [x: number, y: number, z: number, w: number];

/**
 * Converts YXZ Euler angles (pitch around X, yaw around Y, roll around Z) into a
 * normalized unit quaternion tuple `[x, y, z, w]` suitable for CameraNodeTransform.
 */
export function eulerToQuaternion(
  pitchRad: number,
  yawRad: number,
  rollRad = 0,
): QuaternionTuple {
  const euler = new THREE.Euler(pitchRad, yawRad, rollRad, "YXZ");
  const q = new THREE.Quaternion().setFromEuler(euler).normalize();
  return [q.x, q.y, q.z, q.w] as const;
}

/**
 * Builds deterministic PointLightPoolEntry descriptors matching `zone-graphics-budgets.json`.
 * Every PointLight strictly sets `castShadow: false`, `maxDistanceMeters: 5.5`, `decay: 2`,
 * and `usesEmissiveHaloSprite: true`.
 */
export function buildVictorianPointLightPool(
  zoneId: string,
  count: number,
): PointLightPoolEntry[] {
  return Array.from({ length: count }, (_, idx) => ({
    lightId: `${zoneId}_pt_${String(idx + 1).padStart(2, "0")}`,
    type: "PointLight" as const,
    castShadow: false as const,
    maxDistanceMeters: 5.5,
    decay: 2,
    usesEmissiveHaloSprite: true as const,
  }));
}

export interface VictorianPointLightSpec {
  readonly lightId: string;
  readonly position: Vector3Tuple;
  readonly colorDay: string;
  readonly colorNight: string;
  readonly intensityDay: number;
  readonly intensityNight: number;
}

export interface VictorianPointLightPoolProps {
  readonly graphicsTier: GraphicsTierId;
  readonly timeOfDay: TimeOfDay;
  readonly lights: readonly VictorianPointLightSpec[];
  readonly tierCaps?: {
    readonly mobile: number;
    readonly laptop: number;
    readonly ultra: number;
  };
}

const DEFAULT_TIER_POINT_LIGHT_CAPS = {
  mobile: 2,
  laptop: 4,
  ultra: 6,
} as const;

/**
 * Renders the active subset of non-shadow PointLights for the current graphics tier,
 * paired with an additive emissive bulb halo mesh so no PointLight ever casts a cubemap shadow.
 */
export function VictorianPointLightPool({
  graphicsTier,
  timeOfDay,
  lights,
  tierCaps = DEFAULT_TIER_POINT_LIGHT_CAPS,
}: VictorianPointLightPoolProps) {
  const maxActive = tierCaps[graphicsTier];
  const activeLights = lights.slice(0, maxActive);
  const isNight = timeOfDay !== "day";

  return (
    <group name="victorian-point-light-pool">
      {activeLights.map((light) => {
        const color = isNight ? light.colorNight : light.colorDay;
        const intensity = isNight ? light.intensityNight : light.intensityDay;
        // HDR halo (> 1.0) so the post-processing bloom picks up the gas mantles.
        const haloColor = new THREE.Color(color).multiplyScalar(isNight ? 2.6 : 1.5);
        return (
          <group key={light.lightId} name={light.lightId} position={light.position}>
            <pointLight
              castShadow={false}
              color={color}
              intensity={intensity}
              distance={5.5}
              decay={2}
            />
            <mesh name={`${light.lightId}_emissive_halo`} castShadow={false} receiveShadow={false}>
              <sphereGeometry args={[0.09, 8, 8]} />
              <meshBasicMaterial
                color={haloColor}
                transparent
                opacity={isNight ? 0.82 : 0.55}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

export interface VictorianShadowSpotSpec {
  readonly lightId: string;
  readonly position: Vector3Tuple;
  readonly targetPosition: Vector3Tuple;
  readonly colorDay: string;
  readonly colorNight: string;
  readonly intensityDay: number;
  readonly intensityNight: number;
  readonly angle?: number;
  readonly penumbra?: number;
  readonly maxDistance?: number;
  readonly enabledOnTiers: readonly ("laptop" | "ultra")[];
}

export interface VictorianAtmosphereProps {
  readonly graphicsTier: GraphicsTierId;
  readonly timeOfDay: TimeOfDay;
  readonly fogDensityDay?: number;
  readonly fogDensityNight?: number;
  /** Local bounce from the room's finishes and windows, with no additional light pass. */
  readonly bounceScale?: number;
  readonly shadowSpots: readonly VictorianShadowSpotSpec[];
}

/**
 * Configures San Francisco marine fog (`<fogExp2>`), interior ambient/hemisphere bounce,
 * and tier-gated SpotLight shadow casters (`0` on `mobile`, `1` on `laptop`, `1..2` on `ultra`).
 */
export function VictorianAtmosphere({
  graphicsTier,
  timeOfDay,
  fogDensityDay = 0.022,
  fogDensityNight = 0.036,
  bounceScale = 1,
  shadowSpots,
}: VictorianAtmosphereProps) {
  const isNight = timeOfDay !== "day";
  const fogColor = isNight ? "#121824" : "#cbd5e1";
  const fogDensity = isNight ? fogDensityNight : fogDensityDay;

  const activeShadowSpots = useMemo(() => {
    if (graphicsTier === "mobile") {
      return [];
    }
    return shadowSpots.filter((spot) => spot.enabledOnTiers.includes(graphicsTier));
  }, [graphicsTier, shadowSpots]);

  const shadowMapSize = graphicsTier === "ultra" ? 1024 : 512;
  // Ambient/hemisphere fill stays at its authored level; the gaslit IBL adds reflections on top.
  const fillScale = 1;

  return (
    <group name="victorian-atmosphere">
      <SceneFog color={fogColor} density={fogDensity} />
      <ProceduralEnvironment preset="victorianGaslit" timeOfDay={timeOfDay} tier={graphicsTier} />
      <ambientLight
        color={isNight ? "#2a2438" : "#f5ebe0"}
        intensity={(isNight ? 0.38 : 0.68) * bounceScale * fillScale}
      />
      <hemisphereLight
        args={[
          isNight ? "#3b4c6b" : "#e2e8f0",
          isNight ? "#2b1d14" : "#5c3a21",
          (isNight ? 0.32 : 0.52) * bounceScale * fillScale,
        ]}
      />
      {activeShadowSpots.map((spot) => {
        const color = isNight ? spot.colorNight : spot.colorDay;
        const intensity = isNight ? spot.intensityNight : spot.intensityDay;
        return (
          <group key={spot.lightId} name={spot.lightId}>
            <spotLight
              position={spot.position}
              color={color}
              intensity={intensity}
              distance={spot.maxDistance ?? 14}
              angle={spot.angle ?? Math.PI / 3.2}
              penumbra={spot.penumbra ?? 0.45}
              decay={2}
              castShadow
              shadow-mapSize-width={shadowMapSize}
              shadow-mapSize-height={shadowMapSize}
              shadow-bias={-0.0005}
              shadow-normalBias={0.02}
              shadow-radius={graphicsTier === "ultra" ? 4 : 3}
            />
          </group>
        );
      })}
    </group>
  );
}

export interface VictorianRoomShellProps {
  readonly width: number;
  readonly depth: number;
  readonly height: number;
  readonly timeOfDay: TimeOfDay;
  readonly graphicsTier?: GraphicsTierId;
  readonly wallColor?: string;
  readonly floorColor?: string;
  readonly wainscotColor?: string;
  /** Shared-library surfaces (see `src/scenes/shared/materials.tsx`). */
  readonly wallSurface?: PbrMaterialKind;
  readonly floorSurface?: PbrMaterialKind;
  readonly ceilingSurface?: PbrMaterialKind;
}

/** Plaster ceiling-rosette profile (radius, drop) in meters, revolved by LatheGeometry. */
const ROSETTE_PROFILE: readonly (readonly [number, number])[] = [
  [0.001, -0.075],
  [0.08, -0.075],
  [0.1, -0.05],
  [0.16, -0.045],
  [0.2, -0.062],
  [0.26, -0.04],
  [0.32, -0.035],
  [0.36, -0.052],
  [0.42, -0.02],
  [0.45, 0],
];

function rosetteGeometry(segments: number, scale = 1): THREE.LatheGeometry {
  return new THREE.LatheGeometry(
    ROSETTE_PROFILE.map(([r, y]) => new THREE.Vector2(r * scale, y * scale)),
    segments,
  );
}

/**
 * Skirting boards, picture rail and two-step crown moulding around the room perimeter,
 * merged into ONE world-UV geometry (one draw call, 16 boxes = 192 triangles).
 */
export function buildVictorianTrimGeometry(width: number, depth: number, height: number): THREE.BufferGeometry {
  const parts: MergePart[] = [];
  const ring = (y: number, h: number, d: number) => {
    parts.push(
      { geometry: new THREE.BoxGeometry(width, h, d), position: [0, y, -depth / 2 + d / 2] },
      { geometry: new THREE.BoxGeometry(width, h, d), position: [0, y, depth / 2 - d / 2] },
      { geometry: new THREE.BoxGeometry(d, h, depth - 2 * d), position: [-width / 2 + d / 2, y, 0] },
      { geometry: new THREE.BoxGeometry(d, h, depth - 2 * d), position: [width / 2 - d / 2, y, 0] },
    );
  };
  ring(0.11, 0.22, 0.07); // skirting (proud of the wainscot band)
  ring(height - 0.45, 0.045, 0.035); // picture rail
  ring(height - 0.075, 0.15, 0.05); // crown frieze
  ring(height - 0.02, 0.04, 0.11); // crown cornice lip
  return mergeWorldUvParts(parts);
}

/**
 * Modular 1886 Queen Anne / Eastlake room envelope with redwood flooring,
 * wallpapered plaster walls, dado rail, a plaster ceiling, skirting / picture rail /
 * crown moulding, a plaster ceiling rosette and tier-scaled carved Eastlake millwork.
 */
export function VictorianRoomShell({
  width,
  depth,
  height,
  timeOfDay,
  graphicsTier = "laptop",
  wallColor = "#3d2b24",
  floorColor = "#4a2511",
  wainscotColor = "#5c2c16",
  wallSurface = "wallpaper",
  floorSurface = "woodFloor",
  ceilingSurface = "plaster",
}: VictorianRoomShellProps) {
  const isNight = timeOfDay !== "day";
  const shellRef = useRef<THREE.Group>(null);

  useEffect(() => {
    const group = shellRef.current;
    return () => {
      if (!group) return;
      group.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.geometry?.dispose();
          // Shared library materials ignore dispose(); per-mesh ones are freed.
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material?.dispose();
          }
        }
      });
    };
  }, []);

  const showLaptopDetail = graphicsTier === "laptop" || graphicsTier === "ultra";
  const showUltraDetail = graphicsTier === "ultra";
  const rosetteSegments = graphicsTier === "mobile" ? 20 : graphicsTier === "laptop" ? 32 : 48;

  const trimGeometry = useMemo(() => buildVictorianTrimGeometry(width, depth, height), [width, depth, height]);
  const rosette = useMemo(() => rosetteGeometry(rosetteSegments), [rosetteSegments]);
  const cartouche = useMemo(() => rosetteGeometry(24, 0.75), []);
  const ceilingColor = isNight ? "#8a7a64" : "#b5a587";

  return (
    <group ref={shellRef} name="victorian-room-shell">
      {/* Parquet Redwood Floor */}
      <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[width, depth, 16, 16]} />
        <Pbr kind={floorSurface} color={floorColor} />
      </mesh>

      {/* Plaster Ceiling */}
      <mesh position={[0, height, 0]} rotation={[Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[width, depth, 12, 12]} />
        <Pbr kind={ceilingSurface} color={ceilingColor} />
      </mesh>

      {/* North Wall */}
      <mesh position={[0, height / 2, -depth / 2]} receiveShadow>
        <planeGeometry args={[width, height, 12, 8]} />
        <Pbr kind={wallSurface} color={wallColor} />
      </mesh>

      {/* South Wall */}
      <mesh position={[0, height / 2, depth / 2]} rotation={[0, Math.PI, 0]} receiveShadow>
        <planeGeometry args={[width, height, 12, 8]} />
        <Pbr kind={wallSurface} color={wallColor} />
      </mesh>

      {/* West Wall */}
      <mesh position={[-width / 2, height / 2, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[depth, height, 12, 8]} />
        <Pbr kind={wallSurface} color={wallColor} />
      </mesh>

      {/* East Wall */}
      <mesh position={[width / 2, height / 2, 0]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[depth, height, 12, 8]} />
        <Pbr kind={wallSurface} color={wallColor} />
      </mesh>

      {/* Lower Redwood Wainscot Band (North & South) */}
      <mesh position={[0, 0.65, -depth / 2 + 0.03]} castShadow receiveShadow>
        <boxGeometry args={[width - 0.1, 1.3, 0.05, 8, 4, 1]} />
        <Pbr kind="varnishedWood" color={wainscotColor} />
      </mesh>
      <mesh position={[0, 0.65, depth / 2 - 0.03]} castShadow receiveShadow>
        <boxGeometry args={[width - 0.1, 1.3, 0.05, 8, 4, 1]} />
        <Pbr kind="varnishedWood" color={wainscotColor} />
      </mesh>

      {/* Skirting, Picture Rail & Crown Moulding (one merged draw call) */}
      <mesh name="victorian-trim-mouldings" geometry={trimGeometry} receiveShadow>
        <Pbr kind="varnishedWood" color={wainscotColor} />
      </mesh>

      {/* Plaster Ceiling Rosette & Brass Gasolier Stem (All Tiers) */}
      <mesh position={[0, height, 0]} geometry={rosette} receiveShadow>
        <Pbr kind="plaster" color="#d6c7b2" side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, height - 0.55, 0]} castShadow receiveShadow>
        <sphereGeometry args={[0.22, 24, 18]} />
        <Pbr kind="brass" color="#b45309" />
      </mesh>

      {/* Laptop + Ultra Tier: Turned Corner Pilasters & Brass Gasolier Ring */}
      {showLaptopDetail && (
        <group name="victorian-laptop-millwork">
          <mesh position={[-width / 2 + 0.15, height / 2, -depth / 2 + 0.15]} castShadow receiveShadow>
            <cylinderGeometry args={[0.11, 0.13, height - 0.1, 24, 6]} />
            <Pbr kind="varnishedWood" color={wainscotColor} />
          </mesh>
          <mesh position={[width / 2 - 0.15, height / 2, -depth / 2 + 0.15]} castShadow receiveShadow>
            <cylinderGeometry args={[0.11, 0.13, height - 0.1, 24, 6]} />
            <Pbr kind="varnishedWood" color={wainscotColor} />
          </mesh>
          <mesh position={[-width / 2 + 0.15, height / 2, depth / 2 - 0.15]} castShadow receiveShadow>
            <cylinderGeometry args={[0.11, 0.13, height - 0.1, 24, 6]} />
            <Pbr kind="varnishedWood" color={wainscotColor} />
          </mesh>
          <mesh position={[width / 2 - 0.15, height / 2, depth / 2 - 0.15]} castShadow receiveShadow>
            <cylinderGeometry args={[0.11, 0.13, height - 0.1, 24, 6]} />
            <Pbr kind="varnishedWood" color={wainscotColor} />
          </mesh>
          <mesh position={[0, height - 0.45, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
            <torusGeometry args={[0.62, 0.05, 20, 48]} />
            <Pbr kind="brass" color="#d97706" />
          </mesh>
        </group>
      )}

      {/* Ultra Tier: Carved Eastlake Overdoor Cartouches & Gas Globe Shades */}
      {showUltraDetail && (
        <group name="victorian-ultra-scrollwork">
          <mesh position={[0, height - 0.65, -depth / 2 + 0.005]} rotation={[-Math.PI / 2, 0, 0]} geometry={cartouche} castShadow receiveShadow>
            <Pbr kind="varnishedWood" color="#92400e" side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, height - 0.65, depth / 2 - 0.005]} rotation={[Math.PI / 2, 0, 0]} geometry={cartouche} castShadow receiveShadow>
            <Pbr kind="varnishedWood" color="#92400e" side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[-0.45, height - 0.52, 0]} castShadow receiveShadow>
            <sphereGeometry args={[0.14, 28, 24]} />
            <meshStandardMaterial
              color="#fef3c7"
              emissive="#f59e0b"
              emissiveIntensity={isNight ? 1.6 : 0.6}
              roughness={0.18}
              metalness={0.2}
            />
          </mesh>
          <mesh position={[0.45, height - 0.52, 0]} castShadow receiveShadow>
            <sphereGeometry args={[0.14, 28, 24]} />
            <meshStandardMaterial
              color="#fef3c7"
              emissive="#f59e0b"
              emissiveIntensity={isNight ? 1.6 : 0.6}
              roughness={0.18}
              metalness={0.2}
            />
          </mesh>
        </group>
      )}
    </group>
  );
}

/**
 * Instanced mesh batch for Victorian turned redwood spindles (`zone_1a_parlor`).
 * `instanceCount = 36`, `trianglesPerInstance = 24`.
 */
export function InstancedRedwoodSpindles({
  instanceCount = 36,
  origin = [-3.6, 1.1, -2.4] as Vector3Tuple,
  spacing = 0.2,
}: {
  readonly instanceCount?: number;
  readonly origin?: Vector3Tuple;
  readonly spacing?: number;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < instanceCount; i++) {
      dummy.position.set(
        origin[0] + i * spacing,
        origin[1],
        origin[2],
      );
      dummy.rotation.set(0, (i % 4) * (Math.PI / 2), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [instanceCount, origin, spacing]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, instanceCount]}
      name="Victorian turned redwood spindles"
      castShadow
      receiveShadow
    >
      <cylinderGeometry args={[0.028, 0.034, 0.78, 6, 1]} />
      <Pbr kind="varnishedWood" color="#6b2d14" />
    </instancedMesh>
  );
}

/**
 * Instanced mesh batch for Eastlake dado molding tiles (`zone_1a_parlor`).
 * `instanceCount = 48`, `trianglesPerInstance = 12`.
 */
export function InstancedEastlakeDadoTiles({
  instanceCount = 48,
}: {
  readonly instanceCount?: number;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < instanceCount; i++) {
      const wallIndex = Math.floor(i / 12);
      const offset = (i % 12) * 0.65 - 3.6;
      if (wallIndex === 0) {
        dummy.position.set(offset, 1.32, -4.44);
        dummy.rotation.set(0, 0, 0);
      } else if (wallIndex === 1) {
        dummy.position.set(offset, 1.32, 4.44);
        dummy.rotation.set(0, Math.PI, 0);
      } else if (wallIndex === 2) {
        dummy.position.set(-4.94, 1.32, offset);
        dummy.rotation.set(0, Math.PI / 2, 0);
      } else {
        dummy.position.set(4.94, 1.32, offset);
        dummy.rotation.set(0, -Math.PI / 2, 0);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [instanceCount]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, instanceCount]}
      name="Eastlake dado molding tiles"
      receiveShadow
    >
      <boxGeometry args={[0.56, 0.18, 0.04]} />
      <Pbr kind="varnishedWood" color="#664430" />
    </instancedMesh>
  );
}

/**
 * Instanced mesh batch for Tiffany sconce prisms (`zone_1a_parlor`).
 * `instanceCount = 32`, `trianglesPerInstance = 16`.
 */
export function InstancedTiffanyPrisms({
  instanceCount = 32,
}: {
  readonly instanceCount?: number;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < instanceCount; i++) {
      const cluster = Math.floor(i / 8);
      const angle = ((i % 8) / 8) * Math.PI * 2;
      const radius = 0.22;
      const cx = cluster % 2 === 0 ? -2.2 : 2.2;
      const cz = cluster < 2 ? -2.1 : 2.1;
      dummy.position.set(
        cx + Math.cos(angle) * radius,
        2.35,
        cz + Math.sin(angle) * radius,
      );
      dummy.rotation.set(0, angle, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [instanceCount]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, instanceCount]}
      name="Tiffany sconce prisms"
    >
      <octahedronGeometry args={[0.045, 0]} />
      <meshStandardMaterial
        color="#f59e0b"
        emissive="#d97706"
        emissiveIntensity={1.1}
        roughness={0.2}
        metalness={0.3}
      />
    </instancedMesh>
  );
}

/**
 * Instanced mesh batch for leather-bound shelf volumes (`zone_1b_turret_library`).
 * `instanceCount = 64`, `trianglesPerInstance = 12`.
 */
export function InstancedLeatherVolumes({
  instanceCount = 64,
}: {
  readonly instanceCount?: number;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < instanceCount; i++) {
      const shelf = Math.floor(i / 16);
      const slot = i % 16;
      dummy.position.set(
        -2.8 + slot * 0.14,
        0.55 + shelf * 0.52,
        -3.55,
      );
      dummy.rotation.set(0, 0, (i % 5 === 0 ? 0.06 : 0));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [instanceCount]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, instanceCount]}
      name="Leather-bound shelf volumes"
      castShadow
      receiveShadow
    >
      <boxGeometry args={[0.09, 0.34, 0.24]} />
      <Pbr kind="varnishedWood" color="#5b2318" roughness={1.7} />
    </instancedMesh>
  );
}

/**
 * Instanced mesh batch for leaded octagonal window mullions (`zone_1b_turret_library`).
 * `instanceCount = 24`, `trianglesPerInstance = 12`.
 */
export function InstancedOctagonalMullions({
  instanceCount = 24,
}: {
  readonly instanceCount?: number;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < instanceCount; i++) {
      const bayIndex = i % 8;
      const tier = Math.floor(i / 8);
      const angle = ((bayIndex - 3.5) / 8) * Math.PI * 0.85;
      const radius = 3.45;
      dummy.position.set(
        Math.sin(angle) * radius,
        0.95 + tier * 0.72,
        -Math.cos(angle) * radius,
      );
      dummy.rotation.set(0, -angle, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [instanceCount]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, instanceCount]}
      name="Leaded octagonal window mullions"
      castShadow
      receiveShadow
    >
      <boxGeometry args={[0.06, 0.68, 0.06]} />
      <Pbr kind="wroughtIron" color="#3b2316" />
    </instancedMesh>
  );
}

/**
 * Instanced mesh batch for four-poster turned bedposts & finials (`zone_1c_guest_bedroom`).
 * `instanceCount = 16`, `trianglesPerInstance = 24`.
 */
export function InstancedTurnedBedposts({
  instanceCount = 16,
}: {
  readonly instanceCount?: number;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    const corners: readonly [number, number][] = [
      [-2.9, -2.5],
      [-1.1, -2.5],
      [-2.9, -0.4],
      [-1.1, -0.4],
    ];
    for (let i = 0; i < instanceCount; i++) {
      const corner = corners[i % 4]!;
      const segment = Math.floor(i / 4);
      dummy.position.set(corner[0], 0.35 + segment * 0.55, corner[1]);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [instanceCount]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, instanceCount]}
      name="Four-poster turned bedposts"
      castShadow
      receiveShadow
    >
      <cylinderGeometry args={[0.055, 0.065, 0.54, 6, 1]} />
      <Pbr kind="varnishedWood" color="#4f2211" />
    </instancedMesh>
  );
}

/**
 * Instanced mesh batch for bedroom wainscot wall panels (`zone_1c_guest_bedroom`).
 * `instanceCount = 32`, `trianglesPerInstance = 12`.
 */
export function InstancedWainscotPanels({
  instanceCount = 32,
}: {
  readonly instanceCount?: number;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < instanceCount; i++) {
      const side = Math.floor(i / 8);
      const idx = i % 8;
      const offset = -2.8 + idx * 0.8;
      if (side === 0) {
        dummy.position.set(offset, 0.62, -3.54);
        dummy.rotation.set(0, 0, 0);
      } else if (side === 1) {
        dummy.position.set(offset, 0.62, 3.54);
        dummy.rotation.set(0, Math.PI, 0);
      } else if (side === 2) {
        dummy.position.set(-3.94, 0.62, offset);
        dummy.rotation.set(0, Math.PI / 2, 0);
      } else {
        dummy.position.set(3.94, 0.62, offset);
        dummy.rotation.set(0, -Math.PI / 2, 0);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [instanceCount]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, instanceCount]}
      name="Wainscot wall panels"
      receiveShadow
    >
      <boxGeometry args={[0.68, 0.95, 0.04]} />
      <Pbr kind="varnishedWood" color="#553a28" />
    </instancedMesh>
  );
}

/**
 * Instanced mesh batch for seismic brick pier courses (`zone_1d_cellar_workshop`).
 * `instanceCount = 60`, `trianglesPerInstance = 12`.
 */
export function InstancedSeismicBrickPiers({
  instanceCount = 60,
}: {
  readonly instanceCount?: number;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    const piers: readonly [number, number][] = [
      [-3.8, -3.2],
      [3.8, -3.2],
      [-3.8, 0.0],
      [3.8, 0.0],
      [-3.8, 3.2],
      [3.8, 3.2],
    ];
    for (let i = 0; i < instanceCount; i++) {
      const pier = piers[i % piers.length]!;
      const course = Math.floor(i / piers.length);
      dummy.position.set(pier[0], 0.16 + course * 0.28, pier[1]);
      dummy.rotation.set(0, (course % 2) * (Math.PI / 2), 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [instanceCount]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, instanceCount]}
      name="Seismic brick pier courses"
      castShadow
      receiveShadow
    >
      <boxGeometry args={[0.52, 0.24, 0.38]} />
      <Pbr kind="redBrick" />
    </instancedMesh>
  );
}

/**
 * Instanced mesh batch for porcelain knob-and-tube insulators (`zone_1d_cellar_workshop`).
 * `instanceCount = 28`, `trianglesPerInstance = 16`.
 */
export function InstancedPorcelainInsulators({
  instanceCount = 28,
}: {
  readonly instanceCount?: number;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < instanceCount; i++) {
      const row = Math.floor(i / 7);
      const col = i % 7;
      dummy.position.set(-2.4 + col * 0.8, 2.72, -3.0 + row * 1.9);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [instanceCount]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, instanceCount]}
      name="Porcelain knob-and-tube insulators"
    >
      <cylinderGeometry args={[0.032, 0.038, 0.09, 8, 1]} />
      <meshStandardMaterial color="#f1f5f9" roughness={0.25} metalness={0.1} />
    </instancedMesh>
  );
}

/**
 * Instanced mesh batch for spiral timber stair treads (`zone_1e_hidden_staircase`).
 * `instanceCount = 22`, `trianglesPerInstance = 12`.
 */
export function InstancedSpiralTreads({
  instanceCount = 22,
}: {
  readonly instanceCount?: number;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < instanceCount; i++) {
      const angle = i * 0.38;
      const radius = 0.72;
      dummy.position.set(
        Math.cos(angle) * radius,
        0.18 + i * 0.22,
        Math.sin(angle) * radius,
      );
      dummy.rotation.set(0, -angle, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [instanceCount]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, instanceCount]}
      name="Spiral timber stair treads"
      castShadow
      receiveShadow
    >
      <boxGeometry args={[0.95, 0.07, 0.36]} />
      <Pbr kind="varnishedWood" color="#4a2414" roughness={1.6} />
    </instancedMesh>
  );
}

/**
 * Instanced mesh batch for exposed lath strips behind plaster (`zone_1e_hidden_staircase`).
 * `instanceCount = 40`, `trianglesPerInstance = 12`.
 */
export function InstancedExposedLathStrips({
  instanceCount = 40,
}: {
  readonly instanceCount?: number;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < instanceCount; i++) {
      const wall = i < 20 ? -1 : 1;
      const idx = i % 20;
      dummy.position.set(
        wall * 1.92,
        0.35 + idx * 0.22,
        -0.8 + (idx % 3) * 0.65,
      );
      dummy.rotation.set(0, Math.PI / 2, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [instanceCount]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, instanceCount]}
      name="Exposed lath strips"
      receiveShadow
    >
      <boxGeometry args={[1.45, 0.04, 0.02]} />
      <Pbr kind="varnishedWood" color="#784421" roughness={2.2} />
    </instancedMesh>
  );
}
