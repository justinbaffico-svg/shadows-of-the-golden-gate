/**
 * Legacy procedural room of this zone (pre-level shell). Not part of the production graph: every
 * zone is hosted by a continuous level, which mounts only the `Props` in ./zone_7b_cellhouse_broadway.tsx.
 */
import type { ZoneSceneProps } from "../types.js";
import {
  AlcatrazCellhouseBroadwayKit,
  AlcatrazFogAndAtmosphere,
  AlcatrazPointLightPool,
  AlcatrazShadowSpotLights,
  InstancedTransformBatch,
  type AlcatrazPointLightSpec,
  type AlcatrazSpotLightSpec,
  type TransformSpec,
} from "./kit.js";
import { Pbr, PbrScope } from "../shared/materials.js";

const POINT_LIGHTS_7B: readonly AlcatrazPointLightSpec[] = [
  {
    lightId: "zone_7b_cellhouse_broadway_pt_01",
    position: [0, 3.6, 0],
    color: "#f59e0b",
    intensity: 2.2,
    maxDistanceMeters: 5.5,
    haloScale: 0.24,
  },
  {
    lightId: "zone_7b_cellhouse_broadway_pt_02",
    position: [2.8, 2.4, -2.5],
    color: "#38bdf8",
    intensity: 1.9,
    maxDistanceMeters: 5.5,
    haloScale: 0.22,
  },
  {
    lightId: "zone_7b_cellhouse_broadway_pt_03",
    position: [0, 4.2, -8.5],
    color: "#fde68a",
    intensity: 1.75,
    maxDistanceMeters: 5.5,
    haloScale: 0.2,
  },
  {
    lightId: "zone_7b_cellhouse_broadway_pt_04",
    position: [0, 4.2, 8.5],
    color: "#93c5fd",
    intensity: 1.75,
    maxDistanceMeters: 5.5,
    haloScale: 0.2,
  },
  {
    lightId: "zone_7b_cellhouse_broadway_pt_05",
    position: [-2.8, 2.2, -5.8],
    color: "#fbbf24",
    intensity: 1.5,
    maxDistanceMeters: 5.5,
    haloScale: 0.18,
  },
  {
    lightId: "zone_7b_cellhouse_broadway_pt_06",
    position: [0, -1.2, 0],
    color: "#ea580c",
    intensity: 1.9,
    maxDistanceMeters: 5.5,
    haloScale: 0.22,
  },
];

const SHADOW_SPOTS_7B: readonly AlcatrazSpotLightSpec[] = [
  {
    lightId: "zone_7b_cellhouse_broadway_key_light_01",
    position: [0, 8.8, -3.2],
    targetPosition: [0, 0, 0],
    color: "#fef3c7",
    intensity: 4.5,
    angle: 0.65,
    penumbra: 0.42,
    distance: 20,
    enabledOnTiers: ["laptop", "ultra"],
  },
  {
    lightId: "zone_7b_cellhouse_broadway_rim_spot_02",
    position: [-2.6, 7.6, 6.4],
    targetPosition: [2.8, 1.2, -2.5],
    color: "#7dd3fc",
    intensity: 3.6,
    angle: 0.58,
    penumbra: 0.48,
    distance: 22,
    enabledOnTiers: ["ultra"],
  },
];

// 48 Three-tier steel cell bar cages lining both sides of Cellhouse Broadway
const THREE_TIER_CELL_BAR_TRANSFORMS: readonly TransformSpec[] = Array.from(
  { length: 48 },
  (_, i) => {
    const side = i < 24 ? -1 : 1;
    const localIdx = i % 24;
    const tier = Math.floor(localIdx / 8); // 0, 1, 2
    const bay = localIdx % 8; // 8 cells along corridor
    return {
      position: [
        side * 3.15,
        1.45 + tier * 3.2,
        -10.5 + bay * 3.0,
      ] as const,
      rotation: [0, side === -1 ? Math.PI / 2 : -Math.PI / 2, 0] as const,
    };
  },
);

// 24 Concrete & iron catwalk brackets supporting Tiers 2 and 3
const CONCRETE_CATWALK_BRACKET_TRANSFORMS: readonly TransformSpec[] = Array.from(
  { length: 24 },
  (_, i) => {
    const side = i < 12 ? -1 : 1;
    const localIdx = i % 12;
    const tier = Math.floor(localIdx / 6); // 0 -> Tier 2, 1 -> Tier 3
    const bay = localIdx % 6;
    return {
      position: [
        side * 4.2,
        2.85 + tier * 3.2,
        -10.0 + bay * 4.0,
      ] as const,
      rotation: [0, 0, side * 0.25] as const,
    };
  },
);

// 18 Sliding steel cell doors & vertical lock bars
const CELLBLOCK_SLIDING_DOOR_TRANSFORMS: readonly TransformSpec[] = Array.from(
  { length: 18 },
  (_, i) => {
    const side = i < 9 ? -1 : 1;
    const localIdx = i % 9;
    const tier = Math.floor(localIdx / 3);
    const slot = localIdx % 3;
    return {
      position: [
        side * 3.22,
        1.35 + tier * 3.2,
        -8.2 + slot * 7.8,
      ] as const,
      rotation: [0, 0, 0] as const,
    };
  },
);

// 12 Overhead skylight steel roof girders spanning Broadway
const OVERHEAD_SKYLIGHT_GIRDER_TRANSFORMS: readonly TransformSpec[] = Array.from(
  { length: 12 },
  (_, i) => ({
    position: [0, 9.4, -12.0 + i * 2.2] as const,
    rotation: [0, 0, 0] as const,
  }),
);

export function Zone7bCellhouseBroadwayScene({
  graphicsTier,
  timeOfDay,
}: ZoneSceneProps) {
  const castInstancedShadow = graphicsTier !== "mobile";
  const cylSegments =
    graphicsTier === "mobile" ? 8 : graphicsTier === "laptop" ? 12 : 16;

  return (
    <PbrScope tier={graphicsTier}>
    <group name="zone-7b-cellhouse-broadway-scene">
      <AlcatrazFogAndAtmosphere
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        fogColor="#0b1520"
        baseDensity={0.028}
      />
      <AlcatrazPointLightPool
        graphicsTier={graphicsTier}
        lights={POINT_LIGHTS_7B}
      />
      <AlcatrazShadowSpotLights
        graphicsTier={graphicsTier}
        spots={SHADOW_SPOTS_7B}
      />

      <AlcatrazCellhouseBroadwayKit graphicsTier={graphicsTier} />

      {/* Instanced Batch 1: Three-tier steel cell bars */}
      <InstancedTransformBatch
        meshId="three_tier_steel_cell_bars"
        transforms={THREE_TIER_CELL_BAR_TRANSFORMS}
        castShadow={castInstancedShadow}
        receiveShadow
      >
        <cylinderGeometry args={[0.045, 0.045, 2.75, cylSegments]} />
        <Pbr kind="wroughtIron" color="#74839a" />
      </InstancedTransformBatch>

      {/* Instanced Batch 2: Concrete catwalk brackets */}
      <InstancedTransformBatch
        meshId="concrete_catwalk_brackets"
        transforms={CONCRETE_CATWALK_BRACKET_TRANSFORMS}
        castShadow={castInstancedShadow}
        receiveShadow
      >
        <boxGeometry args={[0.85, 0.42, 0.24]} />
        <Pbr kind="concrete" color="#5a6a80" />
      </InstancedTransformBatch>

      {/* Instanced Batch 3: Cellblock sliding doors */}
      <InstancedTransformBatch
        meshId="cellblock_sliding_doors"
        transforms={CELLBLOCK_SLIDING_DOOR_TRANSFORMS}
        castShadow={castInstancedShadow}
        receiveShadow
      >
        <boxGeometry args={[0.12, 2.45, 1.05]} />
        <Pbr kind="wroughtIron" color="#46566e" />
      </InstancedTransformBatch>

      {/* Instanced Batch 4: Overhead skylight girders */}
      <InstancedTransformBatch
        meshId="overhead_skylight_girders"
        transforms={OVERHEAD_SKYLIGHT_GIRDER_TRANSFORMS}
        castShadow={false}
        receiveShadow
      >
        <boxGeometry args={[12.8, 0.32, 0.28]} />
        <Pbr kind="wroughtIron" color="#33425a" />
      </InstancedTransformBatch>
    </group>
    </PbrScope>
  );
}
