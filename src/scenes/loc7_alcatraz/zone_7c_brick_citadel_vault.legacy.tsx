/**
 * Legacy procedural room of this zone (pre-level shell). Not part of the production graph: every
 * zone is hosted by a continuous level, which mounts only the `Props` in ./zone_7c_brick_citadel_vault.tsx.
 */
import type { ZoneSceneProps } from "../types.js";
import {
  AlcatrazBrickCitadelVaultKit,
  AlcatrazFogAndAtmosphere,
  AlcatrazPointLightPool,
  AlcatrazShadowSpotLights,
  InstancedTransformBatch,
  type AlcatrazPointLightSpec,
  type AlcatrazSpotLightSpec,
  type TransformSpec,
} from "./kit.js";
import { Pbr, PbrScope } from "../shared/materials.js";

const POINT_LIGHTS_7C: readonly AlcatrazPointLightSpec[] = [
  {
    lightId: "zone_7c_brick_citadel_vault_pt_01",
    position: [0, 3.2, 6.8],
    color: "#fbbf24",
    intensity: 2.3,
    maxDistanceMeters: 5.5,
    haloScale: 0.25,
  },
  {
    lightId: "zone_7c_brick_citadel_vault_pt_02",
    position: [-2.6, 2.3, 2.2],
    color: "#f59e0b",
    intensity: 2.0,
    maxDistanceMeters: 5.5,
    haloScale: 0.22,
  },
  {
    lightId: "zone_7c_brick_citadel_vault_pt_03",
    position: [3.4, 2.1, 0.8],
    color: "#38bdf8",
    intensity: 1.75,
    maxDistanceMeters: 5.5,
    haloScale: 0.2,
  },
  {
    lightId: "zone_7c_brick_citadel_vault_pt_04",
    position: [0, 2.8, -7.8],
    color: "#f97316",
    intensity: 1.7,
    maxDistanceMeters: 5.5,
    haloScale: 0.2,
  },
  {
    lightId: "zone_7c_brick_citadel_vault_pt_05",
    position: [-5.2, 1.4, -2.5],
    color: "#0ea5e9",
    intensity: 1.55,
    maxDistanceMeters: 5.5,
    haloScale: 0.18,
  },
  {
    lightId: "zone_7c_brick_citadel_vault_pt_06",
    position: [0, 2.5, 9.8],
    color: "#fde047",
    intensity: 1.85,
    maxDistanceMeters: 5.5,
    haloScale: 0.2,
  },
];

const SHADOW_SPOTS_7C: readonly AlcatrazSpotLightSpec[] = [
  {
    lightId: "zone_7c_brick_citadel_vault_key_light_01",
    position: [0, 6.8, 2.4],
    targetPosition: [0, 2.6, 8.4],
    color: "#fef3c7",
    intensity: 4.8,
    angle: 0.64,
    penumbra: 0.44,
    distance: 18,
    enabledOnTiers: ["laptop", "ultra"],
  },
  {
    lightId: "zone_7c_brick_citadel_vault_rim_spot_02",
    position: [-4.6, 5.8, -3.5],
    targetPosition: [-2.6, 1.1, 2.2],
    color: "#7dd3fc",
    intensity: 3.5,
    angle: 0.58,
    penumbra: 0.48,
    distance: 18,
    enabledOnTiers: ["ultra"],
  },
];

// 14 Subterranean 1859 Citadel casemate brick vault arches
const CASEMATE_BRICK_ARCH_TRANSFORMS: readonly TransformSpec[] = Array.from(
  { length: 14 },
  (_, i) => {
    const side = i < 7 ? -1 : 1;
    const slot = i % 7;
    return {
      position: [side * 4.8, 3.8, -8.4 + slot * 2.8] as const,
      rotation: [0, 0, side * 0.18] as const,
    };
  },
);

// 16 Wrought-iron howitzer gunport shutters along the scarp & moat walls
const IRON_GUNPORT_SHUTTER_TRANSFORMS: readonly TransformSpec[] = Array.from(
  { length: 16 },
  (_, i) => {
    const side = i < 8 ? -1 : 1;
    const slot = i % 8;
    return {
      position: [side * 8.32, 2.1, -8.8 + slot * 2.4] as const,
      rotation: [0, side === -1 ? Math.PI / 2 : -Math.PI / 2, 0] as const,
    };
  },
);

// 12 Submerged masonry cistern piers rising out of the tidal moat
const CISTERN_PIER_TRANSFORMS: readonly TransformSpec[] = Array.from(
  { length: 12 },
  (_, i) => {
    const side = i < 6 ? -1 : 1;
    const slot = i % 6;
    return {
      position: [side * 6.4, 0.9, -7.5 + slot * 3.0] as const,
      rotation: [0, 0, 0] as const,
    };
  },
);

// 24 Civil War stacked cannonball ordnance racks along the casemate apron
const CANNONBALL_RACK_TRANSFORMS: readonly TransformSpec[] = Array.from(
  { length: 24 },
  (_, i) => {
    const side = i < 12 ? -1 : 1;
    const localIdx = i % 12;
    const cluster = Math.floor(localIdx / 3);
    const offset = localIdx % 3;
    return {
      position: [
        side * 4.1 + (offset - 1) * 0.28,
        0.22,
        -6.2 + cluster * 3.8,
      ] as const,
      rotation: [0, 0, 0] as const,
    };
  },
);

export function Zone7cBrickCitadelVaultScene({
  graphicsTier,
  timeOfDay,
}: ZoneSceneProps) {
  const castInstancedShadow = graphicsTier !== "mobile";
  const segs =
    graphicsTier === "mobile" ? 8 : graphicsTier === "laptop" ? 14 : 20;

  return (
    <PbrScope tier={graphicsTier}>
    <group name="zone-7c-brick-citadel-vault-scene">
      <AlcatrazFogAndAtmosphere
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        fogColor="#09131c"
        baseDensity={0.034}
      />
      <AlcatrazPointLightPool
        graphicsTier={graphicsTier}
        lights={POINT_LIGHTS_7C}
      />
      <AlcatrazShadowSpotLights
        graphicsTier={graphicsTier}
        spots={SHADOW_SPOTS_7C}
      />

      <AlcatrazBrickCitadelVaultKit graphicsTier={graphicsTier} />

      {/* Instanced Batch 1: 1859 Citadel casemate brick arches */}
      <InstancedTransformBatch
        meshId="citadel_1859_casemate_brick_arches"
        transforms={CASEMATE_BRICK_ARCH_TRANSFORMS}
        castShadow={castInstancedShadow}
        receiveShadow
      >
        <boxGeometry args={[1.4, 4.6, 0.65]} />
        <Pbr kind="redBrick" color="#8a5240" />
      </InstancedTransformBatch>

      {/* Instanced Batch 2: Iron gunport shutters */}
      <InstancedTransformBatch
        meshId="iron_gunport_shutters"
        transforms={IRON_GUNPORT_SHUTTER_TRANSFORMS}
        castShadow={castInstancedShadow}
        receiveShadow
      >
        <boxGeometry args={[1.15, 1.35, 0.16]} />
        <Pbr kind="wroughtIron" color="#33425a" />
      </InstancedTransformBatch>

      {/* Instanced Batch 3: Cistern piers */}
      <InstancedTransformBatch
        meshId="cistern_piers"
        transforms={CISTERN_PIER_TRANSFORMS}
        castShadow={castInstancedShadow}
        receiveShadow
      >
        <cylinderGeometry args={[0.52, 0.64, 3.2, segs]} />
        <Pbr kind="redBrick" color="#7a5448" />
      </InstancedTransformBatch>

      {/* Instanced Batch 4: Ordnance cannonball racks */}
      <InstancedTransformBatch
        meshId="ordnance_cannonball_racks"
        transforms={CANNONBALL_RACK_TRANSFORMS}
        castShadow={false}
        receiveShadow
      >
        <sphereGeometry args={[0.16, segs, segs]} />
        <Pbr kind="wroughtIron" color="#2e3a4e" />
      </InstancedTransformBatch>
    </group>
    </PbrScope>
  );
}
