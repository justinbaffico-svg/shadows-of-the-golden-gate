import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, type ReactElement } from "react";
import * as THREE from "three";
import type { GraphicsTierId, PointLightPoolEntry } from "../../contracts/graphics.js";
import type { SleuthMode } from "../../contracts/puzzles.js";
import type { TimeOfDay, ZoneId } from "../../contracts/zones.js";
import type { CameraNodeTransform, HotspotAnchor3D } from "../types.js";
import { DistantBackdrop } from "../shared/backdrop.js";
import { ProceduralEnvironment } from "../shared/environment.js";
import { Pbr } from "../shared/materials.js";
import { SkyDome, skyPresetForTimeOfDay } from "../shared/sky.js";
import { WaterSurface, waterPresetForTimeOfDay } from "../shared/water.js";
import { mergeWorldUvParts } from "../shared/world-uv.js";
import { SceneFog } from "../shared/fog.js";
import { getSoftEdgeAlphaTexture } from "../shared/materials.js";


export type Vector3Tuple = readonly [x: number, y: number, z: number];
export type QuaternionTuple = readonly [x: number, y: number, z: number, w: number];

/**
 * Computes a unit-length quaternion `[x, y, z, w]` from yaw (around Y) and pitch (around X) in radians.
 */
export function eulerYawPitchQuaternion(yawRad: number, pitchRad = 0): QuaternionTuple {
  const euler = new THREE.Euler(pitchRad, yawRad, 0, "YXZ");
  const q = new THREE.Quaternion().setFromEuler(euler).normalize();
  return [Number(q.x.toFixed(6)), Number(q.y.toFixed(6)), Number(q.z.toFixed(6)), Number(q.w.toFixed(6))] as const;
}

/**
 * Helper to build a validated `CameraNodeTransform` with normalized quaternion and realistic panBounds.
 */
export function makeCameraNode(params: {
  readonly nodeId: string;
  readonly position: Vector3Tuple;
  readonly yawRad: number;
  readonly pitchRad?: number;
  readonly yawSpreadRad?: number;
  readonly pitchSpreadRad?: number;
  readonly neighbors: CameraNodeTransform["neighbors"];
}): CameraNodeTransform {
  const yawSpread = params.yawSpreadRad ?? 0.65;
  const pitchSpread = params.pitchSpreadRad ?? 0.38;
  return {
    nodeId: params.nodeId,
    position: params.position,
    quaternion: eulerYawPitchQuaternion(params.yawRad, params.pitchRad ?? -0.04),
    panBounds: {
      yaw: [-yawSpread, yawSpread],
      pitch: [-pitchSpread, pitchSpread],
    },
    neighbors: params.neighbors,
  };
}

/**
 * Helper to create a canonical `PointLightPoolEntry` obeying docs/06 guardrails:
 * `castShadow: false`, `maxDistanceMeters <= 6.0`, `decay: 2`, `usesEmissiveHaloSprite: true`.
 */
export function makePointLightPoolEntries(
  zoneId: ZoneId,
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
 * Returns the maximum active PointLights allowed for the current `GraphicsTierId`.
 */
export function getTierPointLightCount(tier: GraphicsTierId, poolLength = 6): number {
  const tierCap = tier === "mobile" ? 2 : tier === "laptop" ? 4 : 6;
  return Math.min(tierCap, poolLength);
}

/**
 * Returns the active shadow-casting Directional/Spot light count for the current `GraphicsTierId`.
 */
export function getTierShadowCasterCount(tier: GraphicsTierId): number {
  if (tier === "mobile") return 0;
  if (tier === "laptop") return 1;
  return 2;
}

export interface WharfPointLightPlacement {
  readonly lightId: string;
  readonly position: Vector3Tuple;
  readonly colorDay: string;
  readonly colorNight: string;
  readonly intensityDay: number;
  readonly intensityNight: number;
  readonly distance?: number;
}

/**
 * Renders the tier-clamped non-shadow PointLight pool (`mobile <= 2`, `laptop <= 4`, `ultra <= 6`)
 * with distance <= 6m, decay = 2, and camera-facing additive emissive halo spheres.
 */
export function WharfPointLightPool({
  graphicsTier,
  timeOfDay,
  placements,
}: {
  readonly graphicsTier: GraphicsTierId;
  readonly timeOfDay: TimeOfDay;
  readonly placements: readonly WharfPointLightPlacement[];
}): ReactElement {
  const activeCount = getTierPointLightCount(graphicsTier, placements.length);
  const activeLights = placements.slice(0, activeCount);
  const isNight = timeOfDay !== "day";

  return (
    <group name="wharf-point-light-pool">
      {activeLights.map((light) => {
        const color = isNight ? light.colorNight : light.colorDay;
        const intensity = isNight ? light.intensityNight : light.intensityDay;
        const clampedDistance = Math.min(light.distance ?? 5.5, 6.0);
        // HDR halo (> 1.0) so post-processing bloom catches the lamps.
        const haloColor = new THREE.Color(color).multiplyScalar(isNight ? 2.4 : 1.4);
        return (
          <group key={light.lightId} position={light.position} name={light.lightId}>
            <pointLight
              castShadow={false}
              color={color}
              intensity={intensity}
              distance={clampedDistance}
              decay={2}
            />
            {/* Emissive halo glow sprite/sphere per docs/06 */}
            <mesh castShadow={false} receiveShadow={false}>
              <sphereGeometry args={[0.14, 10, 10]} />
              <meshBasicMaterial
                color={haloColor}
                transparent
                opacity={isNight ? 0.82 : 0.55}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

/**
 * Renders tier-aware shadow casters (`0` on mobile, `1` on laptop, `2` on ultra)
 * plus San Francisco Bay `<fogExp2>` and drifting fog planes ("Karl the Fog").
 */
export function WharfAtmosphereAndShadows({
  graphicsTier,
  timeOfDay,
  isOutdoor,
  keyLightType,
  keyLightPosition,
  rimSpotPosition,
}: {
  readonly graphicsTier: GraphicsTierId;
  readonly timeOfDay: TimeOfDay;
  readonly isOutdoor: boolean;
  readonly keyLightType: "DirectionalLight" | "SpotLight";
  readonly keyLightPosition: Vector3Tuple;
  readonly rimSpotPosition: Vector3Tuple;
}): ReactElement {
  const isNight = timeOfDay !== "day";
  const shadowCasters = getTierShadowCasterCount(graphicsTier);
  const shadowMapSize = graphicsTier === "ultra" ? 2048 : 1024;

  const fogColor = isOutdoor
    ? isNight
      ? "#0d1826"
      : "#b8c7d4"
    : isNight
      ? "#12131c"
      : "#27221d";
  const fogDensity = isOutdoor
    ? isNight
      ? 0.042
      : 0.026
    : isNight
      ? 0.022
      : 0.015;

  const mistGroupRef = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (!mistGroupRef.current || graphicsTier === "mobile") return;
    const t = state.clock.getElapsedTime();
    mistGroupRef.current.children.forEach((child, idx) => {
      child.position.x = Math.sin(t * 0.18 + idx * 1.7) * 1.2;
    });
  });

  const mistPlaneCount = graphicsTier === "mobile" ? 2 : graphicsTier === "laptop" ? 3 : 4;
  // Outdoors the foggy-bay IBL supplies part of the fill; interiors keep their authored fill.
  const fillScale = isOutdoor ? 0.75 : 1;
  const shadowRadius = graphicsTier === "ultra" ? 4 : 3;
  const roseSegments = graphicsTier === "mobile" ? 16 : graphicsTier === "laptop" ? 20 : 24;
  const roseCount = isOutdoor ? 0 : graphicsTier === "mobile" ? 2 : graphicsTier === "laptop" ? 6 : 12;
  const groundSegments = graphicsTier === "mobile" ? 4 : 8;
  const rosettes = useMemo(() => buildCastIronRosettes(roseCount, roseSegments), [roseCount, roseSegments]);
  useEffect(() => () => rosettes?.dispose(), [rosettes]);

  return (
    <group name="wharf-atmosphere-and-shadows">
      <SceneFog color={fogColor} density={fogDensity} />
      <ProceduralEnvironment preset={isOutdoor ? "foggyBay" : "wharfInterior"} timeOfDay={timeOfDay} tier={graphicsTier} />
      {isOutdoor && (
        <>
          <SkyDome preset={skyPresetForTimeOfDay(timeOfDay)} horizonColor={fogColor} tier={graphicsTier} />
          <DistantBackdrop tier={graphicsTier} preset="sfNorthWaterfront" timeOfDay={timeOfDay} hazeColor={fogColor} />
        </>
      )}

      <ambientLight
        color={isNight ? "#2a3c58" : "#dce6f0"}
        intensity={(isOutdoor ? (isNight ? 0.38 : 0.72) : isNight ? 0.32 : 0.52) * fillScale}
      />
      <hemisphereLight
        args={[
          isNight ? "#3a557c" : "#e3edf7",
          isNight ? "#1a1410" : "#594b3d",
          (isOutdoor ? 0.45 : 0.3) * fillScale,
        ]}
      />

      {/* Key Light: casts shadow on laptop (1) and ultra (2); never casts shadow on mobile (0) */}
      {keyLightType === "DirectionalLight" ? (
        <directionalLight
          position={keyLightPosition}
          castShadow={shadowCasters >= 1}
          color={isNight ? "#7aa2d4" : "#fff4e0"}
          intensity={isNight ? 0.85 : 1.45}
          shadow-mapSize={[shadowMapSize, shadowMapSize]}
          shadow-camera-near={0.5}
          shadow-camera-far={35}
          shadow-camera-left={-14}
          shadow-camera-right={14}
          shadow-camera-top={14}
          shadow-camera-bottom={-14}
          shadow-normalBias={0.03}
          shadow-radius={shadowRadius}
        />
      ) : (
        <spotLight
          position={keyLightPosition}
          castShadow={shadowCasters >= 1}
          color={isNight ? "#ffb969" : "#ffe6bf"}
          intensity={isNight ? 1.6 : 1.9}
          distance={24}
          angle={0.68}
          penumbra={0.45}
          decay={1.5}
          shadow-mapSize={[shadowMapSize, shadowMapSize]}
          shadow-normalBias={0.02}
          shadow-radius={shadowRadius}
        />
      )}

      {/* Rim SpotLight: casts shadow ONLY on ultra tier (shadowCasters >= 2) */}
      {shadowCasters >= 2 && (
        <spotLight
          position={rimSpotPosition}
          castShadow={true}
          color={isNight ? "#52b6ff" : "#ffd29c"}
          intensity={isNight ? 1.35 : 1.15}
          distance={22}
          angle={0.62}
          penumbra={0.5}
          decay={1.5}
          shadow-mapSize={[shadowMapSize, shadowMapSize]}
          shadow-normalBias={0.02}
          shadow-radius={shadowRadius}
        />
      )}

      {/* Drifting SF Bay Mist Layers ("Karl the Fog") */}
      <group ref={mistGroupRef} name="karl-the-fog-layers">
        {Array.from({ length: mistPlaneCount }, (_, idx) => (
          <mesh
            key={`fog-plane-${idx}`}
            position={[0, 1.4 + idx * 0.75, -3.5 - idx * 2.8]}
            rotation={[0, 0, 0]}
            castShadow={false}
            receiveShadow={false}
          >
            <planeGeometry args={[22, 3.2, 1, 1]} />
            <meshBasicMaterial
              color={isNight ? "#334d6e" : "#dbe7f2"}
              transparent
              opacity={isOutdoor ? (isNight ? 0.08 : 0.06) : 0.03}
              alphaMap={getSoftEdgeAlphaTexture()}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        ))}
      </group>

      {/* Sub-floor apron (hidden under every zone floor) & Cast-Iron Wall Rosettes */}
      <group name="wharf-tier-architectural-detail">
        <mesh position={[0, -0.06, 0]} rotation={[-Math.PI / 2, 0, 0]} castShadow={false} receiveShadow>
          <planeGeometry args={[20, 20, groundSegments, groundSegments]} />
          <Pbr kind="concrete" color={isOutdoor ? "#242c35" : "#221a14"} />
        </mesh>
        {/* Interiors only: outdoors these used to float in mid-air beside the walk area. */}
        {rosettes && (
          <mesh name="wharf-cast-iron-rosettes" geometry={rosettes} receiveShadow>
            <Pbr kind="wroughtIron" color="#8c6d3b" side={THREE.DoubleSide} />
          </mesh>
        )}
      </group>
    </group>
  );
}

/** Cast-iron rosette profile (radius, relief) in meters: bulges toward +Y before rotation. */
const ROSETTE_PROFILE: readonly (readonly [number, number])[] = [
  [0.3, 0],
  [0.27, 0.03],
  [0.22, 0.025],
  [0.17, 0.05],
  [0.11, 0.045],
  [0.06, 0.08],
  [0.001, 0.09],
];

/**
 * Replaces the old per-mesh torus-knot "filigree": period cast-iron wall rosettes at the same
 * anchor points, merged into one geometry (one draw call instead of up to 12).
 */
export function buildCastIronRosettes(count: number, segments: number): THREE.BufferGeometry | null {
  if (count <= 0) return null;
  const parts = Array.from({ length: count }, (_, idx) => {
    const side = idx % 2 === 0 ? -7.2 : 7.2;
    const zOffset = -6.0 + Math.floor(idx / 2) * 2.4;
    return {
      geometry: new THREE.LatheGeometry(
        ROSETTE_PROFILE.map(([r, y]) => new THREE.Vector2(r, y)),
        segments,
      ),
      position: [side, 2.85, zOffset] as const,
      // Lathe axis +Y → facing into the room (+X on the west side, −X on the east side).
      rotation: [0, 0, side < 0 ? -Math.PI / 2 : Math.PI / 2] as const,
    };
  });
  return mergeWorldUvParts(parts);
}

export interface InstanceTransformSpec {
  readonly position: Vector3Tuple;
  readonly rotation?: Vector3Tuple;
  readonly scale?: Vector3Tuple;
}

/**
 * Reusable `<instancedMesh>` batch component with deterministic matrix layout
 * and automatic geometry/material disposal on unmount.
 */
export function InstancedPropBatch({
  meshId,
  geometry,
  material,
  instances,
  castShadow = true,
  receiveShadow = true,
}: {
  readonly meshId: string;
  readonly geometry: THREE.BufferGeometry;
  readonly material: THREE.Material;
  readonly instances: readonly InstanceTransformSpec[];
  readonly castShadow?: boolean;
  readonly receiveShadow?: boolean;
}): ReactElement {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    instances.forEach((item, index) => {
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
      mesh.setMatrixAt(index, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [instances]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  return (
    <instancedMesh
      ref={meshRef}
      name={meshId}
      args={[geometry, material, instances.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    />
  );
}

/**
 * Renders diegetic interaction beacons for every `HotspotAnchor3D` in the zone.
 * Amateur Sleuth mode shows subtle brass/cyan shimmer rings; Master Sleuth mode uses minimal pins.
 */
export function WharfHotspotBeacons({
  hotspots,
  sleuthMode,
}: {
  readonly hotspots: readonly HotspotAnchor3D[];
  readonly sleuthMode: SleuthMode;
}): ReactElement {
  const isAmateur = sleuthMode === "amateur";
  return (
    <group name="wharf-hotspot-beacons">
      {hotspots.map((h) => {
        const ringColor =
          h.target.kind === "puzzle"
            ? "#f5b041"
            : h.target.kind === "transition"
              ? "#5dade2"
              : h.target.kind === "dialogue"
                ? "#58d68d"
                : "#f8c471";
        return (
          <group key={h.hotspotId} position={h.position} name={h.hotspotId}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} castShadow={false} receiveShadow={false}>
              <ringGeometry args={[isAmateur ? 0.14 : 0.08, isAmateur ? 0.22 : 0.12, 16]} />
              <meshBasicMaterial
                color={ringColor}
                transparent
                opacity={isAmateur ? 0.65 : 0.25}
                side={THREE.DoubleSide}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

/**
 * Zone 3A Hero Prop: Maroon-and-cream Powell-Hyde wooden cable car on the Douglas-fir turntable,
 * plus the octagonal Gripman kiosk, bell rhythm trainer rig, workbench, and locked substation manhole hatch.
 */
export function PowellHydeTurnaroundHeroRig({
  graphicsTier,
  timeOfDay,
}: {
  readonly graphicsTier: GraphicsTierId;
  readonly timeOfDay: TimeOfDay;
}): ReactElement {
  const segs = graphicsTier === "mobile" ? 12 : graphicsTier === "laptop" ? 20 : 28;
  const isNight = timeOfDay !== "day";

  return (
    <group name="powell-hyde-turnaround-hero-rig">
      {/* Aquatic Park cove to the north, beyond the plaza edge and walk bounds. */}
      <WaterSurface tier={graphicsTier} preset={waterPresetForTimeOfDay(timeOfDay)} position={[0, -1.0, -162]} size={[420, 300]} />

      {/* Cobblestone & Aquatic Park Plaza Base */}
      <mesh position={[0, -0.05, 0]} receiveShadow>
        <boxGeometry args={[24, 0.1, 24]} />
        <Pbr kind="concrete" color="#4a4d52" />
      </mesh>

      {/* Circular Cast-Iron Turntable Rim & Ring Pit */}
      <mesh position={[0, 0.04, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[4.4, 4.5, 0.12, segs * 2]} />
        <Pbr kind="wroughtIron" color="#5c4028" />
      </mesh>

      {/* Maroon-and-Cream Wooden Powell-Hyde Cable Car #22 */}
      <group position={[0, 0.65, 0]} name="cable-car-body">
        {/* Lower Maroon Chassis */}
        <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.5, 1.1, 6.8]} />
          <Pbr kind="paintedTimber" color="#6e1a24" />
        </mesh>
        {/* Upper Cream Clerestory Cabin */}
        <mesh position={[0, 1.55, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.35, 0.95, 5.2]} />
          <Pbr kind="paintedTimber" color="#efe3c8" />
        </mesh>
        {/* Clerestory Roof & Brass Bell */}
        <mesh position={[0, 2.15, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.45, 0.22, 6.9]} />
          <Pbr kind="varnishedWood" color="#3b2316" roughness={1.8} />
        </mesh>
        <mesh position={[0, 2.38, 2.4]} castShadow>
          <cylinderGeometry args={[0.14, 0.22, 0.26, segs]} />
          <Pbr kind="brass" color="#d4af37" />
        </mesh>
        {/* Warm Interior Clerestory Glow Plane */}
        <mesh position={[0, 1.55, 0]}>
          <boxGeometry args={[2.1, 0.7, 4.8]} />
          <meshStandardMaterial
            color="#ffcf7c"
            emissive="#ffae42"
            emissiveIntensity={isNight ? 1.1 : 0.35}
            roughness={0.4}
          />
        </mesh>
      </group>

      {/* Gripman Kiosk & Bell Rhythm Trainer Rig (East Side) */}
      <group position={[5.6, 0, -1.8]} name="gripman-kiosk-and-bell-trainer">
        <mesh position={[0, 1.35, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.65, 1.65, 2.7, 8]} />
          <Pbr kind="paintedTimber" color="#4a3222" />
        </mesh>
        <mesh position={[0, 3.05, 0]} castShadow>
          <coneGeometry args={[1.95, 0.9, 8]} />
          <Pbr kind="wroughtIron" color="#3a4a56" />
        </mesh>
        {/* Trainer Rig Oak Stand & Brass Pendulum Bell */}
        <mesh position={[-1.9, 0.65, 1.1]} castShadow receiveShadow>
          <boxGeometry args={[0.9, 1.3, 0.7]} />
          <Pbr kind="varnishedWood" color="#6b442a" roughness={1.7} />
        </mesh>
        <mesh position={[-1.9, 1.48, 1.1]} castShadow>
          <cylinderGeometry args={[0.16, 0.24, 0.28, segs]} />
          <Pbr kind="brass" color="#e5c158" />
        </mesh>
      </group>

      {/* Mechanic's Tool Bench with Monterey Pine Brake Blocks (West Side) */}
      <group position={[-5.4, 0, -2.2]} name="mechanic-tool-bench">
        <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.4, 0.96, 1.1]} />
          <Pbr kind="varnishedWood" color="#523a28" roughness={2} />
        </mesh>
        {/* Pine Brake Blocks & Substation Wrench Rack */}
        <mesh position={[-0.5, 1.05, 0]} castShadow>
          <boxGeometry args={[0.6, 0.18, 0.4]} />
          <Pbr kind="varnishedWood" color="#b8844c" roughness={2} />
        </mesh>
        <mesh position={[0.55, 1.08, 0]} castShadow>
          <cylinderGeometry args={[0.04, 0.04, 0.75, 10]} />
          <meshStandardMaterial color="#c0392b" roughness={0.45} metalness={0.5} />
        </mesh>
      </group>

      {/* Locked Cast-Iron Substation Manhole Hatch to Zone 3E (South-East) */}
      <group position={[3.8, 0.03, 4.2]} name="substation-manhole-hatch">
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow castShadow>
          <ringGeometry args={[0.62, 0.82, segs]} />
          <Pbr kind="wroughtIron" color="#3a3c3f" />
        </mesh>
        <mesh position={[0, 0.02, 0]} receiveShadow castShadow>
          <cylinderGeometry args={[0.62, 0.62, 0.06, segs]} />
          <Pbr kind="wroughtIron" color="#45484b" />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Classical trim for the Pier 43 ferry arch (local to the arch group): pilaster plinths and
 * capitals, a two-step cornice, a keystone and a semicircular arch rib springing from the
 * pilasters. Purely visual; the pilaster colliders are unchanged.
 */
export function buildPier43ArchTrim(archSegments: number): THREE.BufferGeometry {
  return mergeWorldUvParts([
    { geometry: new THREE.BoxGeometry(1.7, 0.5, 1.7), position: [-3.2, 0.25, 0] },
    { geometry: new THREE.BoxGeometry(1.7, 0.5, 1.7), position: [3.2, 0.25, 0] },
    { geometry: new THREE.BoxGeometry(1.62, 0.22, 1.62), position: [-3.2, 5.04, 0] },
    { geometry: new THREE.BoxGeometry(1.62, 0.22, 1.62), position: [3.2, 5.04, 0] },
    { geometry: new THREE.BoxGeometry(8.9, 0.22, 1.9), position: [0, 6.56, 0] },
    { geometry: new THREE.BoxGeometry(9.15, 0.09, 2.02), position: [0, 6.715, 0] },
    { geometry: new THREE.BoxGeometry(0.55, 0.85, 1.72), position: [0, 5.2, 0] },
    { geometry: new THREE.TorusGeometry(2.33, 0.17, 8, archSegments, Math.PI), position: [0, 2.82, 0] },
  ]);
}

/**
 * Zone 3B Hero Prop: Pier 43 Historic Beaux-Arts Ferry Arch, Sourdough Chowder & Startup Matcha Stand,
 * Harbor Coin Telescope, Bronze Fog-Bell Post, and Midnight Alcatraz Charter Boat Booth.
 */
export function Pier43BoardwalkHeroRig({
  graphicsTier,
  timeOfDay,
}: {
  readonly graphicsTier: GraphicsTierId;
  readonly timeOfDay: TimeOfDay;
}): ReactElement {
  const segs = graphicsTier === "mobile" ? 12 : graphicsTier === "laptop" ? 18 : 26;
  const isNight = timeOfDay !== "day";
  const archTrim = useMemo(() => buildPier43ArchTrim(graphicsTier === "mobile" ? 16 : 24), [graphicsTier]);
  useEffect(() => () => archTrim.dispose(), [archTrim]);

  return (
    <group name="pier43-boardwalk-hero-rig">
      {/* Timber Pier Decking & Dark Bay Water Plane */}
      <mesh position={[0, -0.06, 0]} receiveShadow>
        <boxGeometry args={[26, 0.12, 22]} />
        <Pbr kind="pierPlanks" color="#6e5845" />
      </mesh>
      {/* Animated bay water out to the fog line (the pier no longer ends in a void). */}
      <WaterSurface tier={graphicsTier} preset={waterPresetForTimeOfDay(timeOfDay)} position={[0, -1.2, -12]} size={[420, 420]} />

      {/* Historic Pier 43 Ferry Arch Headhouse (North Harbor Edge) */}
      <group position={[0, 0, -8.2]} name="pier43-ferry-arch">
        <mesh position={[-3.2, 2.8, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.4, 5.6, 1.4]} />
          <Pbr kind="concrete" color="#e5dfd3" />
        </mesh>
        <mesh position={[3.2, 2.8, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.4, 5.6, 1.4]} />
          <Pbr kind="concrete" color="#e5dfd3" />
        </mesh>
        <mesh position={[0, 5.8, 0]} castShadow receiveShadow>
          <boxGeometry args={[8.4, 1.3, 1.6]} />
          <Pbr kind="concrete" color="#d8d0c1" />
        </mesh>
        {/* Beaux-Arts trim: plinths, capitals, cornice, keystone and arch rib (one draw call). */}
        <mesh name="pier43-arch-trim" geometry={archTrim} castShadow receiveShadow>
          <Pbr kind="concrete" color="#ece6da" />
        </mesh>
      </group>

      {/* Sourdough Chowder & Startup Matcha Counter (West Boardwalk) */}
      <group position={[-5.8, 0, -1.2]} name="chowder-and-matcha-stand">
        <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.8, 1.1, 1.5]} />
          <Pbr kind="paintedTimber" color="#6b4e3c" />
        </mesh>
        {/* Steaming Copper Chowder Cauldron */}
        <mesh position={[-0.95, 1.32, 0]} castShadow>
          <cylinderGeometry args={[0.42, 0.36, 0.52, segs]} />
          <Pbr kind="brass" color="#b86b35" />
        </mesh>
        {/* Startup Nitro Oat-Matcha Tap Tower */}
        <mesh position={[0.85, 1.38, 0]} castShadow>
          <cylinderGeometry args={[0.16, 0.2, 0.62, segs]} />
          <meshStandardMaterial color="#82c96e" emissive="#2e6b22" emissiveIntensity={0.4} roughness={0.3} metalness={0.6} />
        </mesh>
        {/* Souvenir Snack Rack */}
        <mesh position={[1.65, 1.4, 0.35]} castShadow>
          <boxGeometry args={[0.55, 0.85, 0.45]} />
          <Pbr kind="paintedTimber" color="#7d6450" />
        </mesh>
      </group>

      {/* Brass Coin Telescope Aimed at Alcatraz (North-East Rail) */}
      <group position={[3.2, 0, -6.4]} name="alcatraz-coin-telescope">
        <mesh position={[0, 0.65, 0]} castShadow>
          <cylinderGeometry args={[0.1, 0.18, 1.3, segs]} />
          <Pbr kind="brass" color="#b5943b" />
        </mesh>
        <mesh position={[0, 1.38, -0.1]} rotation={[0.12, 0, 0]} castShadow>
          <cylinderGeometry args={[0.09, 0.13, 0.72, segs]} />
          <Pbr kind="brass" color="#d4af37" />
        </mesh>
      </group>

      {/* Pier 43 Bronze Fog-Bell Post (North-West Slip Corner) */}
      <group position={[-4.5, 0, -6.6]} name="pier43-fog-bell-post">
        <mesh position={[0, 1.25, 0]} castShadow>
          <boxGeometry args={[0.28, 2.5, 0.28]} />
          <Pbr kind="varnishedWood" color="#423122" roughness={2.2} />
        </mesh>
        <mesh position={[0, 2.15, 0.28]} castShadow>
          <cylinderGeometry args={[0.2, 0.32, 0.38, segs]} />
          <Pbr kind="brass" color="#cd9b4a" />
        </mesh>
      </group>

      {/* Charter Boat Booth & Midnight Harbor Launch Slip (East Side) */}
      <group position={[5.6, 0, -2.0]} name="charter-boat-booth">
        <mesh position={[0, 1.25, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.6, 2.5, 2.2]} />
          <Pbr kind="paintedTimber" color="#2c4459" />
        </mesh>
        <mesh position={[0, 2.65, 0]} castShadow>
          <boxGeometry args={[2.9, 0.3, 2.5]} />
          <Pbr kind="paintedTimber" color="#d9c6a3" />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Zone 3C Hero Prop: Historic 1907 "Golden Gate Oracle" Automaton Booth behind beveled glass,
 * with glowing 850nm IR left eye, 5-cam brass gear apron, and 1903 steam calliope.
 */
export function PennyArcadeOracleHeroRig({
  graphicsTier,
  timeOfDay,
}: {
  readonly graphicsTier: GraphicsTierId;
  readonly timeOfDay: TimeOfDay;
}): ReactElement {
  const segs = graphicsTier === "mobile" ? 12 : graphicsTier === "laptop" ? 20 : 28;
  const isNight = timeOfDay !== "day";

  return (
    <group name="penny-arcade-oracle-hero-rig">
      {/* Timber Hall Floor & Coffered Ceiling Shell */}
      <mesh position={[0, -0.05, 0]} receiveShadow>
        <boxGeometry args={[18, 0.1, 20]} />
        <Pbr kind="woodFloor" color="#4a3020" />
      </mesh>
      <mesh position={[0, 4.6, 0]} receiveShadow>
        <boxGeometry args={[18, 0.2, 20]} />
        <Pbr kind="varnishedWood" color="#2a1b12" roughness={2.2} />
      </mesh>

      {/* Centerpiece 1907 "Golden Gate Oracle" Fortune-Teller Booth */}
      <group position={[0, 0, -3.2]} name="prop-golden_gate_oracle" userData={{ required: "story" }}>
        {/* Lower Mahogany Maintenance Apron housing the 5 Brass Cam Spindles */}
        <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.65, 1.1, 1.45]} />
          <Pbr kind="varnishedWood" color="#4f1f14" />
        </mesh>
        {/* 5 Brass Cam-Gear Spindles inside Apron */}
        {[-0.44, -0.22, 0, 0.22, 0.44].map((xOffset, idx) => (
          <mesh key={`oracle-cam-${idx}`} position={[xOffset, 0.55, 0.74]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.09, 0.09, 0.08, segs]} />
            <Pbr kind="brass" color="#d4af37" />
          </mesh>
        ))}

        {/* Upper Beveled-Glass Display Case */}
        <mesh position={[0, 1.75, 0]} castShadow>
          <boxGeometry args={[1.55, 1.3, 1.35]} />
          <meshStandardMaterial
            color="#a8d5e5"
            transparent
            opacity={0.34}
            roughness={0.12}
            metalness={0.3}
          />
        </mesh>

        {/* Automaton Bust & Painted Porcelain Head */}
        <mesh position={[0, 1.55, -0.1]} castShadow>
          <cylinderGeometry args={[0.28, 0.36, 0.58, segs]} />
          <meshStandardMaterial color="#7d1e2d" roughness={0.62} />
        </mesh>
        <mesh name="oracle-head" position={[0, 1.98, -0.08]} castShadow>
          <sphereGeometry args={[0.21, segs, segs]} />
          <meshStandardMaterial color="#f2e2ce" roughness={0.35} />
        </mesh>
        {/* 850nm Infrared Pinhole Camera Glint in Left Iris */}
        <mesh name="oracle-eyes" position={[-0.07, 2.01, 0.11]}>
          <sphereGeometry args={[0.025, 8, 8]} />
          <meshBasicMaterial color="#ff1744" />
        </mesh>

        {/* Ornate Carved Crown Crest */}
        <mesh position={[0, 2.58, 0]} castShadow>
          <boxGeometry args={[1.75, 0.36, 1.5]} />
          <Pbr kind="brass" color="#d4af37" />
        </mesh>
      </group>

      {/* 1903 Perforated-Paper-Roll Steam Calliope (West Alcove) */}
      <group position={[-5.2, 0, -2.5]} name="steam-calliope">
        <mesh position={[0, 0.9, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.8, 1.8, 1.1]} />
          <Pbr kind="varnishedWood" color="#61291b" roughness={1.5} />
        </mesh>
        {[-0.5, -0.25, 0, 0.25, 0.5].map((x, idx) => (
          <mesh key={`calliope-pipe-${idx}`} position={[x, 2.15 + idx * 0.08, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.06, 0.7 + idx * 0.14, 10]} />
            <Pbr kind="brass" color="#e0b84c" />
          </mesh>
        ))}
      </group>

      {/* 1905 Cliff House Flip-Card Mutoscope & Spliced Coax Conduit (East Side) */}
      <group position={[4.8, 0, -1.8]} name="mutoscope-and-conduit">
        <mesh position={[0, 0.85, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.38, 0.42, 1.7, segs]} />
          <Pbr kind="wroughtIron" color={isNight ? "#5a4030" : "#6f4c32"} />
        </mesh>
        {/* Spliced Matte-Black Coax Cable along Baseboard */}
        <mesh position={[0.6, 0.08, 1.2]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.03, 0.03, 2.8, 8]} />
          <meshStandardMaterial color="#141619" roughness={0.4} metalness={0.6} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Zone 3D Hero Prop: Maritime Chandlery Office — Backlit SF Bay AIS Chart Table,
 * Brass Ship Engine-Order Telegraphs, Hinged 1851 Clipper Painting & Wall Safe,
 * and Coiled Anchor Rope concealing the Shanghaiing Trapdoor to Zone 3E.
 */
export function ChandleryOfficeHeroRig({
  graphicsTier,
  timeOfDay,
}: {
  readonly graphicsTier: GraphicsTierId;
  readonly timeOfDay: TimeOfDay;
}): ReactElement {
  const segs = graphicsTier === "mobile" ? 12 : graphicsTier === "laptop" ? 20 : 28;
  const isNight = timeOfDay !== "day";

  return (
    <group name="chandlery-office-hero-rig">
      {/* Teak Cabin Deck & Redwood Bulkhead Walls */}
      <mesh position={[0, -0.05, 0]} receiveShadow>
        <boxGeometry args={[14, 0.1, 14]} />
        <Pbr kind="woodFloor" color="#5a3820" />
      </mesh>
      <mesh position={[0, 2.1, -6.8]} receiveShadow>
        <boxGeometry args={[14, 4.2, 0.25]} />
        <Pbr kind="varnishedWood" color="#3b2314" roughness={1.6} />
      </mesh>

      {/* Backlit SF Bay AIS Chart Table (Center) */}
      <group position={[0, 0, -1.2]} name="ais-chart-table">
        <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.8, 0.96, 1.75]} />
          <Pbr kind="varnishedWood" color="#3d2618" />
        </mesh>
        {/* Illuminated Backlit Harbor Chart Surface */}
        <mesh position={[0, 0.98, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.45, 1.4]} />
          <meshStandardMaterial
            color="#1c4e63"
            emissive="#187896"
            emissiveIntensity={isNight ? 0.95 : 0.55}
            roughness={0.25}
          />
        </mesh>
      </group>

      {/* Twin Brass Ship Engine-Order Telegraphs (West Bulkhead) */}
      <group position={[-3.6, 0, -3.4]} name="ship-engine-telegraphs">
        {[-0.45, 0.45].map((xOff, idx) => (
          <group key={`telegraph-${idx}`} position={[xOff, 0, 0]}>
            <mesh position={[0, 0.65, 0]} castShadow>
              <cylinderGeometry args={[0.1, 0.18, 1.3, segs]} />
              <Pbr kind="brass" color="#c9a23f" />
            </mesh>
            <mesh position={[0, 1.42, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.26, 0.26, 0.18, segs]} />
              <Pbr kind="brass" color="#e0bc58" />
            </mesh>
          </group>
        ))}
      </group>

      {/* Hinged 1851 Clipper "Flying Cloud" Painting & Brass Wall Safe (North Wall) */}
      <group position={[2.2, 1.65, -6.55]} name="clipper-painting-and-safe">
        {/* Recessed brass wall safe */}
        <mesh position={[0, 0, -0.05]} castShadow receiveShadow>
          <boxGeometry args={[0.95, 0.95, 0.18]} />
          <Pbr kind="wroughtIron" color="#3e444c" />
        </mesh>
        <mesh position={[0, 0, 0.06]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.16, 0.16, 0.06, segs]} />
          <Pbr kind="brass" color="#d4af37" />
        </mesh>
        {/* Swinging Oil Painting Frame on Brass Piano Hinges */}
        <group name="prop-flying_cloud_painting" position={[-0.48, 0, 0.14]} rotation={[0, -0.42, 0]} userData={{ required: "story" }}>
        <mesh castShadow>
          <boxGeometry args={[1.15, 0.98, 0.06]} />
          <Pbr kind="brass" color="#8a6a36" roughness={1.6} />
        </mesh>
        </group>
      </group>

      {/* Coiled Anchor Rope Concealing the Shanghaiing Trapdoor to Zone 3E (South-East Corner) */}
      <group position={[3.4, 0.02, 2.6]} name="shanghai-trapdoor">
        <mesh position={[0, 0.02, 0]} receiveShadow castShadow>
          <boxGeometry args={[1.55, 0.08, 1.55]} />
          <Pbr kind="varnishedWood" color="#332012" roughness={2} />
        </mesh>
        <mesh position={[0.45, 0.18, -0.35]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.36, 0.11, 10, segs]} />
          <meshStandardMaterial color="#9e8256" roughness={0.88} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Zone 3E Hero Prop: Underground Cable Sheave Vault & Gold Rush Tidal Slip.
 * Features two counter-rotating 12-foot cast-iron haulage sheaves driven by `useFrame`,
 * the 600V DC copper busbar & relay cage, parasitic 915MHz LoRa tap, ladders, and moored launch.
 */
export function CableSheaveVaultHeroRig({
  graphicsTier,
  timeOfDay,
}: {
  readonly graphicsTier: GraphicsTierId;
  readonly timeOfDay: TimeOfDay;
}): ReactElement {
  const segs = graphicsTier === "mobile" ? 16 : graphicsTier === "laptop" ? 24 : 32;
  const isNight = timeOfDay !== "day";

  const northSheaveRef = useRef<THREE.Group>(null);
  const southSheaveRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    const angularSpeed = 1.35; // radians/sec representing 9.5 mph cable haulage
    if (northSheaveRef.current) {
      northSheaveRef.current.rotation.y += delta * angularSpeed;
    }
    if (southSheaveRef.current) {
      southSheaveRef.current.rotation.y -= delta * angularSpeed;
    }
  });

  return (
    <group name="cable-sheave-vault-hero-rig">
      {/* Subterranean Masonry Floor & Flooded Gold Rush Tidal Slip Basin */}
      <mesh position={[0, -0.08, -1.5]} receiveShadow>
        <boxGeometry args={[18, 0.16, 13]} />
        <Pbr kind="concrete" color="#3a3e43" />
      </mesh>
      <WaterSurface
        tier={graphicsTier}
        preset="tidalSlip"
        look={isNight ? { deep: "#06121c" } : undefined}
        position={[0, -0.45, 7.2]}
        size={[18, 8.5]}
        scale={1 / 4}
      />

      {/* Spinning 12-Foot (3.66m diameter, r = 1.83m) Cast-Iron Haulage Sheave A */}
      <group ref={northSheaveRef} position={[-2.6, 0.65, -2.2]} name="twelve-foot-sheave-west">
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[1.83, 1.83, 0.28, segs]} />
          <Pbr kind="wroughtIron" color="#4a5058" />
        </mesh>
        <mesh castShadow>
          <cylinderGeometry args={[0.38, 0.38, 0.48, 12]} />
          <Pbr kind="brass" color="#8c6d32" />
        </mesh>
      </group>

      {/* Spinning 12-Foot (3.66m diameter, r = 1.83m) Cast-Iron Haulage Sheave B */}
      <group ref={southSheaveRef} position={[2.2, 0.65, -2.2]} name="twelve-foot-sheave-east">
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[1.83, 1.83, 0.28, segs]} />
          <Pbr kind="wroughtIron" color="#4a5058" />
        </mesh>
        <mesh castShadow>
          <cylinderGeometry args={[0.38, 0.38, 0.48, 12]} />
          <Pbr kind="brass" color="#8c6d32" />
        </mesh>
      </group>

      {/* 600V DC Copper Busbar & Interlocked Relay Rack + Parasitic 915MHz LoRa Tap (West Wall) */}
      <group position={[-6.2, 0, -1.8]} name="busbar-and-lora-rack">
        <mesh position={[0, 1.25, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.9, 2.5, 3.2]} />
          <Pbr kind="wroughtIron" color="#353b43" />
        </mesh>
        {/* Heavy Copper Busbar #402-DC */}
        <mesh position={[0.48, 1.65, 0]} castShadow>
          <boxGeometry args={[0.08, 0.16, 2.8]} />
          <meshStandardMaterial
            color="#d97b38"
            emissive="#7a3208"
            emissiveIntensity={0.35}
            roughness={0.26}
            metalness={0.92}
          />
        </mesh>
        {/* Parasitic Matte-Black 915MHz LoRa Transceiver Node */}
        <mesh position={[0.52, 1.32, 0.85]} castShadow>
          <boxGeometry args={[0.22, 0.28, 0.34]} />
          <meshStandardMaterial
            color="#111317"
            emissive="#00e5ff"
            emissiveIntensity={0.45}
            roughness={0.35}
            metalness={0.7}
          />
        </mesh>
      </group>

      {/* Moored Harbor Launch & Shanghaiing Trapdoor Ladder in Tidal Slip (South-East) */}
      <group position={[3.6, -0.2, 5.4]} name="tidal-slip-boat-and-ladder">
        <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.1, 0.65, 4.6]} />
          <Pbr kind="paintedTimber" color="#263847" />
        </mesh>
        {/* Green CRT Radar Hood on Launch Console */}
        <mesh position={[0, 0.88, -0.6]} castShadow>
          <boxGeometry args={[0.52, 0.48, 0.46]} />
          <meshStandardMaterial
            color="#1b2b22"
            emissive="#2ecc71"
            emissiveIntensity={0.65}
            roughness={0.3}
          />
        </mesh>
        {/* Shanghaiing Iron Rung Ladder ascending to Chandlery Office (Zone 3D) */}
        <mesh position={[1.8, 1.9, -1.8]} castShadow>
          <boxGeometry args={[0.55, 3.8, 0.14]} />
          <Pbr kind="wroughtIron" color="#5a463a" />
        </mesh>
      </group>
    </group>
  );
}
