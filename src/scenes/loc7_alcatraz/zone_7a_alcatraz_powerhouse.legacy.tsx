/**
 * Legacy procedural room of this zone (pre-level shell). Not part of the production graph: every
 * zone is hosted by a continuous level, which mounts only the `Props` in ./zone_7a_alcatraz_powerhouse.tsx.
 */
import type { ZoneSceneProps } from "../types.js";
import {
  AlcatrazFogAndAtmosphere,
  AlcatrazPointLightPool,
  AlcatrazPowerhouseKit,
  AlcatrazShadowSpotLights,
  InstancedTransformBatch,
  RotatingAlcatrazBeacon,
  type AlcatrazPointLightSpec,
  type AlcatrazSpotLightSpec,
  type TransformSpec,
} from "./kit.js";
import { Pbr, PbrScope } from "../shared/materials.js";
import { SkyDome } from "../shared/sky.js";

const POINT_LIGHTS_7A: readonly AlcatrazPointLightSpec[] = [
  {
    lightId: "zone_7a_alcatraz_powerhouse_pt_01",
    position: [0, 3.3, 5.2],
    color: "#fbbf24",
    intensity: 2.1,
    maxDistanceMeters: 5.5,
    haloScale: 0.24,
  },
  {
    lightId: "zone_7a_alcatraz_powerhouse_pt_02",
    position: [-4.5, 2.2, -9.8],
    color: "#38bdf8",
    intensity: 1.8,
    maxDistanceMeters: 5.5,
    haloScale: 0.22,
  },
  {
    lightId: "zone_7a_alcatraz_powerhouse_pt_03",
    position: [-6.0, 2.9, 3.2],
    color: "#f97316",
    intensity: 1.75,
    maxDistanceMeters: 5.5,
    haloScale: 0.2,
  },
  {
    lightId: "zone_7a_alcatraz_powerhouse_pt_04",
    position: [7.6, 2.6, 4.6],
    color: "#fde047",
    intensity: 1.65,
    maxDistanceMeters: 5.5,
    haloScale: 0.2,
  },
  {
    lightId: "zone_7a_alcatraz_powerhouse_pt_05",
    position: [-7.4, 2.0, -8.6],
    color: "#60a5fa",
    intensity: 1.45,
    maxDistanceMeters: 5.5,
    haloScale: 0.18,
  },
  {
    lightId: "zone_7a_alcatraz_powerhouse_pt_06",
    position: [4.2, 2.5, 1.4],
    color: "#f59e0b",
    intensity: 1.5,
    maxDistanceMeters: 5.5,
    haloScale: 0.18,
  },
];

const SHADOW_SPOTS_7A: readonly AlcatrazSpotLightSpec[] = [
  {
    lightId: "zone_7a_alcatraz_powerhouse_key_light_01",
    position: [0, 7.8, 1.2],
    targetPosition: [0, 1.5, 5.8],
    color: "#fef3c7",
    intensity: 4.2,
    angle: 0.68,
    penumbra: 0.45,
    distance: 18,
    enabledOnTiers: ["laptop", "ultra"],
  },
  {
    lightId: "zone_7a_alcatraz_powerhouse_rim_spot_02",
    position: [-6.5, 8.5, -6.5],
    targetPosition: [-4.5, 0.2, -10.5],
    color: "#93c5fd",
    intensity: 3.4,
    angle: 0.62,
    penumbra: 0.5,
    distance: 20,
    enabledOnTiers: ["ultra"],
  },
];

// 12 Industrial brick window bays along east, west, and north powerhouse walls
const BRICK_WINDOW_BAY_TRANSFORMS: readonly TransformSpec[] = Array.from(
  { length: 12 },
  (_, i) => {
    if (i < 4) {
      return {
        position: [-10.55, 4.6, -2.2 + i * 3.2] as const,
        rotation: [0, Math.PI / 2, 0] as const,
      };
    }
    if (i < 8) {
      return {
        position: [10.55, 4.6, -2.2 + (i - 4) * 3.2] as const,
        rotation: [0, -Math.PI / 2, 0] as const,
      };
    }
    return {
      position: [-6.0 + (i - 8) * 4.0, 5.4, 9.05] as const,
      rotation: [0, 0, 0] as const,
    };
  },
);

// 24 Steam manifold flanges along overhead and boiler pressure lines
const STEAM_MANIFOLD_FLANGE_TRANSFORMS: readonly TransformSpec[] = Array.from(
  { length: 24 },
  (_, i) => {
    const row = Math.floor(i / 8);
    const col = i % 8;
    return {
      position: [-7.2 + col * 1.85, 2.3 + row * 1.15, 2.8 + row * 0.9] as const,
      rotation: [0, 0, Math.PI / 2] as const,
    };
  },
);

// 16 Switchgear gauges & rotary dials across the 3-phase copper panel
const SWITCHGEAR_GAUGE_TRANSFORMS: readonly TransformSpec[] = Array.from(
  { length: 16 },
  (_, i) => {
    const row = Math.floor(i / 8);
    const col = i % 8;
    return {
      position: [-2.8 + col * 0.8, 2.55 + row * 0.55, 6.42] as const,
      rotation: [Math.PI / 2, 0, 0] as const,
    };
  },
);

// 30 Boiler fire-tubes & porcelain high-voltage busbar insulators
const BOILER_TUBE_INSULATOR_TRANSFORMS: readonly TransformSpec[] = Array.from(
  { length: 30 },
  (_, i) => {
    const bank = Math.floor(i / 10);
    const idx = i % 10;
    return {
      position: [-3.6 + idx * 0.8, 3.85 + bank * 0.35, 5.45 + bank * 0.25] as const,
      rotation: [0, 0, 0] as const,
    };
  },
);

export function Zone7aAlcatrazPowerhouseScene({
  graphicsTier,
  timeOfDay,
}: ZoneSceneProps) {
  const castInstancedShadow = graphicsTier !== "mobile";
  const cylSegments =
    graphicsTier === "mobile" ? 8 : graphicsTier === "laptop" ? 14 : 20;

  return (
    <PbrScope tier={graphicsTier}>
    <group name="zone-7a-alcatraz-powerhouse-scene">
      <SkyDome preset="night" horizonColor="#08121c" tier={graphicsTier} />
      <AlcatrazFogAndAtmosphere
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        fogColor="#08121c"
        baseDensity={0.038}
      />
      <AlcatrazPointLightPool
        graphicsTier={graphicsTier}
        lights={POINT_LIGHTS_7A}
      />
      <AlcatrazShadowSpotLights
        graphicsTier={graphicsTier}
        spots={SHADOW_SPOTS_7A}
      />

      <RotatingAlcatrazBeacon
        position={[-14, 15.5, -17]}
        graphicsTier={graphicsTier}
      />
      <AlcatrazPowerhouseKit graphicsTier={graphicsTier} />

      {/* Instanced Batch 1: Industrial brick window bays */}
      <InstancedTransformBatch
        meshId="industrial_brick_window_bays"
        transforms={BRICK_WINDOW_BAY_TRANSFORMS}
        castShadow={castInstancedShadow}
        receiveShadow
      >
        <boxGeometry args={[1.9, 3.2, 0.28]} />
        <Pbr kind="redBrick" color="#6a4034" />
      </InstancedTransformBatch>

      {/* Instanced Batch 2: Steam manifold flanges */}
      <InstancedTransformBatch
        meshId="steam_manifold_flanges"
        transforms={STEAM_MANIFOLD_FLANGE_TRANSFORMS}
        castShadow={castInstancedShadow}
        receiveShadow
      >
        <cylinderGeometry args={[0.24, 0.24, 0.12, cylSegments]} />
        <Pbr kind="copper" />
      </InstancedTransformBatch>

      {/* Instanced Batch 3: Switchgear gauges */}
      <InstancedTransformBatch
        meshId="switchgear_gauges"
        transforms={SWITCHGEAR_GAUGE_TRANSFORMS}
        castShadow={false}
        receiveShadow
      >
        <cylinderGeometry args={[0.16, 0.16, 0.08, cylSegments]} />
        <meshStandardMaterial
          color="#fef3c7"
          emissive="#d97706"
          emissiveIntensity={0.35}
          metalness={0.5}
          roughness={0.28}
        />
      </InstancedTransformBatch>

      {/* Instanced Batch 4: Boiler tubes & porcelain busbar insulators */}
      <InstancedTransformBatch
        meshId="boiler_tubes_and_insulators"
        transforms={BOILER_TUBE_INSULATOR_TRANSFORMS}
        castShadow={false}
        receiveShadow
      >
        <cylinderGeometry args={[0.09, 0.12, 0.36, cylSegments]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.22} metalness={0.15} />
      </InstancedTransformBatch>
    </group>
    </PbrScope>
  );
}
