import type { ReactElement } from "react";
import * as THREE from "three";
import type { GraphicsTierId, PointLightPoolEntry } from "../../contracts/graphics.js";
import type { SleuthMode } from "../../contracts/puzzles.js";
import type { TimeOfDay, ZoneId } from "../../contracts/zones.js";
import type { HotspotAnchor3D } from "../types.js";
import { DistantBackdrop } from "../shared/backdrop.js";
import { ProceduralEnvironment, type EnvironmentPresetName } from "../shared/environment.js";
import { Pbr } from "../shared/materials.js";
import { SkyDome, skyPresetForTimeOfDay } from "../shared/sky.js";
import { SceneFog } from "../shared/fog.js";
import { getSoftEdgeAlphaTexture } from "../shared/materials.js";

export type Vec3Tuple = readonly [number, number, number];
export type QuatTuple = readonly [number, number, number, number];

/**
 * Computes a normalized unit quaternion `[x, y, z, w]` from yaw (around Y) and pitch (around X) in radians.
 */
export function quatFromYawPitch(yawRad: number, pitchRad = 0): QuatTuple {
  const euler = new THREE.Euler(pitchRad, yawRad, 0, "YXZ");
  const q = new THREE.Quaternion().setFromEuler(euler).normalize();
  return [
    Number(q.x.toFixed(6)),
    Number(q.y.toFixed(6)),
    Number(q.z.toFixed(6)),
    Number(q.w.toFixed(6)),
  ] as const;
}

/**
 * Builds canonical `PointLightPoolEntry` descriptors for a zone's tier light pool.
 * Strictly enforces `castShadow: false`, `maxDistanceMeters <= 6.0`, and `decay: 2`.
 */
export function buildPresidioPointLightPool(
  zoneId: ZoneId,
  count: number,
  maxDistanceMeters = 5.5,
): PointLightPoolEntry[] {
  return Array.from({ length: count }, (_, idx) => ({
    lightId: `${zoneId}_pt_${String(idx + 1).padStart(2, "0")}`,
    type: "PointLight" as const,
    castShadow: false as const,
    maxDistanceMeters,
    decay: 2 as const,
    usesEmissiveHaloSprite: true,
  }));
}

export interface PresidioPointLightRigSpec {
  readonly lightId: string;
  readonly position: Vec3Tuple;
  readonly colorDay: string;
  readonly colorNight: string;
  readonly intensityDay: number;
  readonly intensityNight: number;
  readonly maxDistanceMeters?: number;
}

export interface PresidioPointLightPoolProps {
  readonly graphicsTier: GraphicsTierId;
  readonly timeOfDay: TimeOfDay;
  readonly lights: readonly PresidioPointLightRigSpec[];
  readonly tierCap: Readonly<Record<GraphicsTierId, number>>;
}

/**
 * Distance-clamped non-shadow `PointLight` pool paired with additive emissive halo sprites.
 * NEVER enables `castShadow` on any `PointLight` (prevents 6x cubemap shadow multiplication).
 */
export function PresidioPointLightPool({
  graphicsTier,
  timeOfDay,
  lights,
  tierCap,
}: PresidioPointLightPoolProps): ReactElement {
  const maxActive = tierCap[graphicsTier];
  const activeLights = lights.slice(0, maxActive);
  const isNight = timeOfDay !== "day";

  return (
    <group name="presidio-point-light-pool">
      {activeLights.map((light) => {
        const color = isNight ? light.colorNight : light.colorDay;
        const intensity = isNight ? light.intensityNight : light.intensityDay;
        const distance = Math.min(light.maxDistanceMeters ?? 5.5, 6.0);
        return (
          <group key={light.lightId} name={light.lightId} position={light.position}>
            <pointLight
              castShadow={false}
              color={color}
              intensity={intensity}
              distance={distance}
              decay={2}
            />
            {/* Filament / fixture emissive core */}
            <mesh castShadow={false} receiveShadow={false}>
              <sphereGeometry args={[0.065, 8, 8]} />
              <meshBasicMaterial color={color} />
            </mesh>
            {/* Camera-facing additive emissive halo sprite */}
            <sprite scale={[0.42, 0.42, 0.42]}>
              <spriteMaterial
                color={color}
                transparent
                opacity={isNight ? 0.42 : 0.26}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
              />
            </sprite>
          </group>
        );
      })}
    </group>
  );
}

export interface PresidioShadowRigProps {
  readonly graphicsTier: GraphicsTierId;
  readonly timeOfDay: TimeOfDay;
  readonly isOutdoor: boolean;
  readonly ultraAllowsSecondShadowLight: boolean;
  readonly keyPosition: Vec3Tuple;
  readonly rimPosition?: Vec3Tuple;
  /** IBL preset; defaults to foggyBay outdoors and victorianGaslit indoors. */
  readonly envPreset?: EnvironmentPresetName;
}

/**
 * Tier-governed shadow-caster rig:
 * - `mobile`: 0 shadow-casting lights (baked lightmap / ambient-hemisphere approximation only)
 * - `laptop`: 1 shadow-casting `SpotLight` (indoor) or `DirectionalLight` (outdoor) @ 1024x1024
 * - `ultra`: 1 or 2 shadow-casting lights @ 2048x2048 matching `zone-graphics-budgets.json`
 */
export function PresidioShadowRig({
  graphicsTier,
  timeOfDay,
  isOutdoor,
  ultraAllowsSecondShadowLight,
  keyPosition,
  rimPosition = [-4.2, 4.4, -3.5],
  envPreset,
}: PresidioShadowRigProps): ReactElement {
  const isNight = timeOfDay !== "day";
  const shadowMapSize = graphicsTier === "ultra" ? 2048 : graphicsTier === "laptop" ? 1024 : 0;
  const enablePrimaryShadow = graphicsTier === "laptop" || graphicsTier === "ultra";
  const enableSecondaryShadow = graphicsTier === "ultra" && ultraAllowsSecondShadowLight;

  // Outdoors the foggy-bay IBL supplies part of the fill; interiors keep their authored fill.
  const fillScale = isOutdoor ? 0.75 : 1;
  const environmentPreset: EnvironmentPresetName = envPreset ?? (isOutdoor ? "foggyBay" : "victorianGaslit");

  const keyColor = isOutdoor
    ? isNight
      ? "#7fa8d8"
      : "#e8dfc8"
    : isNight
      ? "#f3b36b"
      : "#ffe4b8";
  const keyIntensity = isOutdoor ? (isNight ? 1.15 : 2.1) : isNight ? 1.65 : 2.2;

  return (
    <group name="presidio-shadow-rig">
      <ProceduralEnvironment preset={environmentPreset} timeOfDay={timeOfDay} tier={graphicsTier} />
      {/* Baked lightmap + ambient bounce fill across all tiers */}
      <ambientLight
        color={isNight ? "#4a5a74" : "#a89c8c"}
        intensity={(isNight ? 0.55 : 0.85) * fillScale}
      />
      <hemisphereLight
        args={[
          isNight ? "#3a506b" : "#cad8e6",
          isNight ? "#1c1612" : "#4b382a",
          (isNight ? 0.48 : 0.72) * fillScale,
        ]}
      />

      {enablePrimaryShadow &&
        (isOutdoor ? (
          <directionalLight
            name="presidio-key-directional-shadow"
            position={keyPosition}
            color={keyColor}
            intensity={keyIntensity}
            castShadow={true}
            shadow-mapSize-width={shadowMapSize}
            shadow-mapSize-height={shadowMapSize}
            shadow-bias={-0.0004}
          />
        ) : (
          <spotLight
            name="presidio-key-spot-shadow"
            position={keyPosition}
            angle={0.68}
            penumbra={0.45}
            distance={18}
            decay={1.6}
            color={keyColor}
            intensity={keyIntensity}
            castShadow={true}
            shadow-mapSize-width={shadowMapSize}
            shadow-mapSize-height={shadowMapSize}
            shadow-bias={-0.0004}
          />
        ))}

      {enableSecondaryShadow && (
        <spotLight
          name="presidio-rim-spot-shadow"
          position={rimPosition}
          angle={0.62}
          penumbra={0.5}
          distance={16}
          decay={1.7}
          color={isNight ? "#6294c8" : "#ffd6a0"}
          intensity={isNight ? 1.25 : 1.45}
          castShadow={true}
          shadow-mapSize-width={shadowMapSize}
          shadow-mapSize-height={shadowMapSize}
          shadow-bias={-0.0004}
        />
      )}
    </group>
  );
}

export interface PresidioFogAtmosphereProps {
  readonly graphicsTier: GraphicsTierId;
  readonly timeOfDay: TimeOfDay;
  readonly isOutdoor: boolean;
  readonly isHiddenBunker?: boolean;
}

const MIST_Z_OFFSETS_BY_TIER: Readonly<Record<GraphicsTierId, readonly number[]>> = {
  mobile: [-1.8, -3.9],
  laptop: [-1.8, -3.9, -6.0, -8.1],
  ultra: [-1.8, -3.9, -6.0, -8.1, -10.2, -12.3],
};

/**
 * Golden Gate marine-layer `<fogExp2>` and tier-progressive atmospheric drift planes:
 * - `mobile`: `fog_exp2_2d_planes` (2 low-cost mist planes)
 * - `laptop`: `fog_exp2_simplex_drift` (4 layered drift planes)
 * - `ultra`: `multi_layer_depth_godrays` (6 depth mist planes + volumetric god-ray cone)
 */
export function PresidioFogAtmosphere({
  graphicsTier,
  timeOfDay,
  isOutdoor,
  isHiddenBunker = false,
}: PresidioFogAtmosphereProps): ReactElement {
  const isNight = timeOfDay !== "day";
  const fogColor = isHiddenBunker
    ? isNight
      ? "#141a20"
      : "#1e252c"
    : isOutdoor
      ? isNight
        ? "#182432"
        : "#b7c4ce"
      : isNight
        ? "#1d1918"
        : "#40352f";

  const fogDensity = isHiddenBunker
    ? isNight
      ? 0.048
      : 0.038
    : isOutdoor
      ? isNight
        ? 0.055
        : 0.034
      : isNight
        ? 0.032
        : 0.022;

  const mistZOffsets = MIST_Z_OFFSETS_BY_TIER[graphicsTier];

  return (
    <group name="presidio-fog-atmosphere">
      <SceneFog color={fogColor} density={fogDensity} />
      {isOutdoor && (
        <>
          <SkyDome preset={skyPresetForTimeOfDay(timeOfDay)} horizonColor={fogColor} tier={graphicsTier} />
          <DistantBackdrop tier={graphicsTier} preset="goldenGateStrait" timeOfDay={timeOfDay} hazeColor={fogColor} />
        </>
      )}
      {mistZOffsets.map((zPos, idx) => (
        <mesh
          key={`mist-plane-${idx}`}
          position={[0, isOutdoor ? 1.35 + (idx % 2) * 0.45 : 1.85, zPos]}
          rotation={[0, (idx % 2 === 0 ? 1 : -1) * 0.08, 0]}
          castShadow={false}
          receiveShadow={false}
        >
          <planeGeometry args={[isOutdoor ? 16 : 9.5, isOutdoor ? 3.2 : 2.1, 1, 1]} />
          <meshBasicMaterial
            color={fogColor}
            transparent
            opacity={isOutdoor ? 0.11 : 0.055}
            alphaMap={getSoftEdgeAlphaTexture()}
            depthWrite={false}
          />
        </mesh>
      ))}
      {graphicsTier === "ultra" && (
        <mesh
          name="presidio-ultra-godray-cone"
          position={[0, 3.6, -2.4]}
          rotation={[0.22, 0, -0.12]}
          castShadow={false}
          receiveShadow={false}
        >
          <coneGeometry args={[2.2, 5.4, 16, 1, true]} />
          <meshBasicMaterial
            color={isNight ? "#76a9e0" : "#fff1d0"}
            transparent
            opacity={0.075}
            alphaMap={getSoftEdgeAlphaTexture()}
            side={THREE.DoubleSide}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      )}
    </group>
  );
}

export interface InstanceTransformSpec {
  readonly position: Vec3Tuple;
  readonly rotation?: Vec3Tuple;
  readonly scale?: Vec3Tuple;
}

/**
 * Populates a `THREE.InstancedMesh` with deterministic transform matrices and marks
 * `instanceMatrix.needsUpdate = true`.
 */
export function applyInstancedTransforms(
  mesh: THREE.InstancedMesh | null,
  transforms: readonly InstanceTransformSpec[],
): void {
  if (!mesh) return;
  const dummy = new THREE.Object3D();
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
    mesh.setMatrixAt(index, dummy.matrix);
  });
  mesh.count = transforms.length;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
}

/**
 * Explicitly disposes imperative `BufferGeometry` and `Material` instances on an Object3D subtree.
 */
export function disposePresidioObject3D(root: THREE.Object3D | null): void {
  if (!root) return;
  root.traverse((obj) => {
    const candidate = obj as THREE.Mesh;
    if (candidate.geometry) {
      candidate.geometry.dispose();
    }
    if (Array.isArray(candidate.material)) {
      candidate.material.forEach((mat) => mat.dispose());
    } else if (candidate.material) {
      candidate.material.dispose();
    }
  });
}

/**
 * Instanced 1860s Montgomery Street Barracks red-brick pilasters & arched piers (`zone_2a_military_archive`).
 */
export function InstancedBrickPilasters({
  transforms,
  graphicsTier,
  castShadow,
}: {
  readonly transforms: readonly InstanceTransformSpec[];
  readonly graphicsTier: GraphicsTierId;
  readonly castShadow: boolean;
}): ReactElement {
  const segH = graphicsTier === "ultra" ? 16 : graphicsTier === "laptop" ? 10 : 6;
  const segW = graphicsTier === "ultra" ? 6 : graphicsTier === "laptop" ? 4 : 3;
  return (
    <instancedMesh
      ref={(mesh) => applyInstancedTransforms(mesh, transforms)}
      name="instanced_2a_brick_pilasters"
      args={[undefined, undefined, transforms.length]}
      castShadow={castShadow}
      receiveShadow={true}
    >
      <boxGeometry args={[0.48, 3.8, 0.36, segW, segH, segW]} />
      <Pbr kind="redBrick" color="#8a4a3c" />
    </instancedMesh>
  );
}

/**
 * Instanced mahogany card-catalog drawers with brass label plates (`zone_2a_military_archive`).
 */
export function InstancedMahoganyCatalogDrawers({
  transforms,
  graphicsTier,
  castShadow,
}: {
  readonly transforms: readonly InstanceTransformSpec[];
  readonly graphicsTier: GraphicsTierId;
  readonly castShadow: boolean;
}): ReactElement {
  const seg = graphicsTier === "ultra" ? 6 : graphicsTier === "laptop" ? 5 : 4;
  return (
    <instancedMesh
      ref={(mesh) => applyInstancedTransforms(mesh, transforms)}
      name="instanced_2a_mahogany_catalog_drawers"
      args={[undefined, undefined, transforms.length]}
      castShadow={castShadow}
      receiveShadow={true}
    >
      <boxGeometry args={[0.34, 0.16, 0.42, seg, seg, seg]} />
      <Pbr kind="varnishedWood" color="#5e3424" />
    </instancedMesh>
  );
}

/**
 * Instanced framed 1864 ordnance map moldings & archival ledger spines (`zone_2a_military_archive`).
 */
export function InstancedOrdnanceMapMoldings({
  transforms,
  graphicsTier,
  castShadow,
}: {
  readonly transforms: readonly InstanceTransformSpec[];
  readonly graphicsTier: GraphicsTierId;
  readonly castShadow: boolean;
}): ReactElement {
  const seg = graphicsTier === "ultra" ? 6 : graphicsTier === "laptop" ? 5 : 4;
  return (
    <instancedMesh
      ref={(mesh) => applyInstancedTransforms(mesh, transforms)}
      name="instanced_2a_ordnance_map_moldings"
      args={[undefined, undefined, transforms.length]}
      castShadow={castShadow}
      receiveShadow={true}
    >
      <boxGeometry args={[0.88, 0.64, 0.06, seg, seg, 2]} />
      <Pbr kind="brass" color="#9a7848" />
    </instancedMesh>
  );
}

/**
 * Instanced Presidio eucalyptus windbreak trunks (`zone_2b_battery_overlook`).
 */
export function InstancedEucalyptusTrunks({
  transforms,
  radialSegments,
  castShadow,
}: {
  readonly transforms: readonly InstanceTransformSpec[];
  readonly radialSegments: number;
  readonly castShadow: boolean;
}): ReactElement {
  const heightSegments = radialSegments >= 16 ? 18 : radialSegments >= 12 ? 14 : 10;
  return (
    <instancedMesh
      ref={(mesh) => applyInstancedTransforms(mesh, transforms)}
      name="instanced_2b_eucalyptus_trunks"
      args={[undefined, undefined, transforms.length]}
      castShadow={castShadow}
      receiveShadow={true}
    >
      <cylinderGeometry args={[0.22, 0.34, 6.2, radialSegments, heightSegments]} />
      <Pbr kind="varnishedWood" color="#7a7a68" roughness={2.3} />
    </instancedMesh>
  );
}

/**
 * Instanced disappearing-carriage gun-pit steel anchor bolts (`zone_2b_battery_overlook`).
 */
export function InstancedGunPitAnchorBolts({
  transforms,
  radialSegments,
  castShadow,
}: {
  readonly transforms: readonly InstanceTransformSpec[];
  readonly radialSegments: number;
  readonly castShadow: boolean;
}): ReactElement {
  const heightSegments = radialSegments >= 16 ? 10 : radialSegments >= 12 ? 8 : 6;
  return (
    <instancedMesh
      ref={(mesh) => applyInstancedTransforms(mesh, transforms)}
      name="instanced_2b_gun_pit_anchor_bolts"
      args={[undefined, undefined, transforms.length]}
      castShadow={castShadow}
      receiveShadow={true}
    >
      <cylinderGeometry args={[0.055, 0.065, 0.24, radialSegments, heightSegments]} />
      <Pbr kind="wroughtIron" color="#4c545a" />
    </instancedMesh>
  );
}

/**
 * Instanced coastal battery iron safety railings (`zone_2b_battery_overlook`).
 */
export function InstancedIronSafetyRailings({
  transforms,
  radialSegments,
  castShadow,
}: {
  readonly transforms: readonly InstanceTransformSpec[];
  readonly radialSegments: number;
  readonly castShadow: boolean;
}): ReactElement {
  const heightSegments = radialSegments >= 16 ? 12 : radialSegments >= 12 ? 9 : 6;
  return (
    <instancedMesh
      ref={(mesh) => applyInstancedTransforms(mesh, transforms)}
      name="instanced_2b_iron_safety_railings"
      args={[undefined, undefined, transforms.length]}
      castShadow={castShadow}
      receiveShadow={true}
    >
      <cylinderGeometry args={[0.04, 0.04, 1.15, radialSegments, heightSegments]} />
      <Pbr kind="wroughtIron" color="#3c474e" />
    </instancedMesh>
  );
}

/**
 * Instanced rivet-plate steel wall ribs (`zone_2c_plotting_bunker`).
 */
export function InstancedRivetSteelWallRibs({
  transforms,
  graphicsTier,
  castShadow,
}: {
  readonly transforms: readonly InstanceTransformSpec[];
  readonly graphicsTier: GraphicsTierId;
  readonly castShadow: boolean;
}): ReactElement {
  const segH = graphicsTier === "ultra" ? 14 : graphicsTier === "laptop" ? 10 : 6;
  const segW = graphicsTier === "ultra" ? 6 : graphicsTier === "laptop" ? 4 : 3;
  return (
    <instancedMesh
      ref={(mesh) => applyInstancedTransforms(mesh, transforms)}
      name="instanced_2c_rivet_steel_wall_ribs"
      args={[undefined, undefined, transforms.length]}
      castShadow={castShadow}
      receiveShadow={true}
    >
      <boxGeometry args={[0.18, 3.1, 0.22, segW, segH, segW]} />
      <Pbr kind="wroughtIron" color="#4a555c" />
    </instancedMesh>
  );
}

/**
 * Instanced Signal Corps coastal artillery telephone & plotting relay rack modules (`zone_2c_plotting_bunker`).
 */
export function InstancedSignalRelayModules({
  transforms,
  graphicsTier,
  castShadow,
}: {
  readonly transforms: readonly InstanceTransformSpec[];
  readonly graphicsTier: GraphicsTierId;
  readonly castShadow: boolean;
}): ReactElement {
  const seg = graphicsTier === "ultra" ? 6 : graphicsTier === "laptop" ? 5 : 4;
  return (
    <instancedMesh
      ref={(mesh) => applyInstancedTransforms(mesh, transforms)}
      name="instanced_2c_signal_relay_modules"
      args={[undefined, undefined, transforms.length]}
      castShadow={castShadow}
      receiveShadow={true}
    >
      <boxGeometry args={[0.46, 0.28, 0.34, seg, seg, seg]} />
      <Pbr kind="wroughtIron" color="#3a4a40" />
    </instancedMesh>
  );
}

/**
 * Diegetic 3D hotspot anchor markers.
 * In `amateur` SleuthMode, renders an additional subtle brass/cyan guidance ring;
 * in `master` SleuthMode, keeps only a minimal diegetic glint pin.
 */
export function PresidioHotspotMarkers({
  hotspots,
  sleuthMode,
}: {
  readonly hotspots: readonly HotspotAnchor3D[];
  readonly sleuthMode: SleuthMode;
}): ReactElement {
  const isAmateur = sleuthMode === "amateur";
  return (
    <group name="presidio-hotspot-markers">
      {hotspots.map((h) => {
        const markerColor =
          h.target.kind === "puzzle"
            ? "#f0b849"
            : h.target.kind === "clue" || h.target.kind === "item"
              ? "#6bd4b8"
              : h.target.kind === "dialogue"
                ? "#7eb8f0"
                : h.target.kind === "transition"
                  ? "#d89b64"
                  : "#c6bfa8";
        return (
          <group key={h.hotspotId} name={h.hotspotId} position={h.position}>
            <mesh castShadow={false} receiveShadow={false}>
              <octahedronGeometry args={[isAmateur ? 0.075 : 0.045, 0]} />
              <meshStandardMaterial
                color={markerColor}
                emissive={markerColor}
                emissiveIntensity={isAmateur ? 0.65 : 0.28}
                roughness={0.3}
                metalness={0.7}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
