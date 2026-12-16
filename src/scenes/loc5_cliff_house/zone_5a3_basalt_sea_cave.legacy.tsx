/**
 * Legacy procedural room of this zone (pre-level shell). Not part of the production graph: every
 * zone is hosted by a continuous level, which mounts only the `Props` in ./zone_5a3_basalt_sea_cave.tsx.
 */
import { CopperDispatchChest } from "./lands_end_level_props.js";
import { type JSX } from "react";
import type { ZoneSceneProps } from "../types.js";
import {
  InstancedBasaltColumns,
  InstancedSurveyRingbolts,
  PacificFogAndLighting,
  type PointLightPlacement,
} from "./kit_2026_sutro.js";
import { WaterSurface } from "../shared/water.js";
import { Pbr, PbrScope } from "../shared/materials.js";
import {
  POINT_LIGHT_POOL,
  zone_5a3_basalt_sea_cave_gpu,
} from "./zone_5a3_basalt_sea_cave.js";

const POINT_LIGHT_PLACEMENTS: readonly PointLightPlacement[] = [
  {
    entry: POINT_LIGHT_POOL[0]!,
    position: [0.0, 1.55, -5.8],
    color: "#ffbd6b",
    intensityDay: 1.35,
    intensityNight: 1.65,
  },
  {
    entry: POINT_LIGHT_POOL[1]!,
    position: [-2.4, 1.45, -1.8],
    color: "#6ad4f5",
    intensityDay: 1.15,
    intensityNight: 0.95,
  },
  {
    entry: POINT_LIGHT_POOL[2]!,
    position: [2.2, 1.65, -4.4],
    color: "#ffd18c",
    intensityDay: 1.1,
    intensityNight: 1.35,
  },
  {
    entry: POINT_LIGHT_POOL[3]!,
    position: [-1.8, 1.5, 3.2],
    color: "#7ddbfa",
    intensityDay: 0.95,
    intensityNight: 0.85,
  },
  {
    entry: POINT_LIGHT_POOL[4]!,
    position: [1.6, 1.9, 5.8],
    color: "#ffc478",
    intensityDay: 0.9,
    intensityNight: 1.15,
  },
];

const SHADOW_CASTERS = [
  {
    lightId: "zone_5a3_basalt_sea_cave_key_spot_01",
    type: "SpotLight" as const,
    position: [-1.8, 3.8, -3.2] as const,
    colorDay: "#99d4f5",
    colorNight: "#659ec7",
    intensityDay: 1.25,
    intensityNight: 1.05,
  },
] as const;

export function BasaltSeaCaveScene({ graphicsTier, timeOfDay }: ZoneSceneProps): JSX.Element {
  const tierGpu = zone_5a3_basalt_sea_cave_gpu[graphicsTier];
  const activePointLights = POINT_LIGHT_PLACEMENTS.slice(0, tierGpu.pointLights.length);
  const columnCount = tierGpu.instancedMeshes[0]?.instanceCount ?? 28;
  const ringboltCount = tierGpu.instancedMeshes[1]?.instanceCount ?? 16;

  return (
    <PbrScope tier={graphicsTier}>
    <group name="zone_5a3_basalt_sea_cave">
      <PacificFogAndLighting
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        isOutdoor={false}
        activePointLights={activePointLights}
        shadowCasterCount={tierGpu.shadowCasterCount}
        shadowCasters={SHADOW_CASTERS}
      />

      {/* Wave-scoured basalt cave floor & central drained tidal sluice trough */}
      <mesh position={[0, -0.22, 0]} receiveShadow>
        <boxGeometry args={[8.4, 0.44, 18.6]} />
        <Pbr kind="concrete" color="#2b343a" />
      </mesh>
      {/* Tidal water in the sluice trough (lifted 1.5 cm so it clears the floor slab top at y = 0) */}
      <WaterSurface tier={graphicsTier} preset="tidalSlip" position={[0, 0.015, 0.8]} size={[1.6, 13.5]} />

      {/* Vaulted basalt cavern ceiling */}
      <mesh position={[0, 4.35, 0]}>
        <boxGeometry args={[8.8, 0.6, 18.8]} />
        <Pbr kind="concrete" color="#232b30" />
      </mesh>

      {/* Instanced hexagonal basalt columns & 1896 survey ringbolts */}
      <InstancedBasaltColumns count={columnCount} graphicsTier={graphicsTier} />
      <InstancedSurveyRingbolts count={ringboltCount} graphicsTier={graphicsTier} />

      {/* 1896 Brass Tidal Survey Benchmark Disc on eastern wall */}
      <mesh position={[2.68, 1.32, -2.6]} rotation={[0, 0, Math.PI * 0.5]} castShadow>
        <cylinderGeometry args={[0.19, 0.19, 0.05, 16]} />
        <Pbr kind="brass" color="#b58942" />
      </mesh>

      {/* Collapsed 1907 Cliffside Service Stair Landing above eastern ledge */}
      <group position={[2.4, 1.75, -4.8]} name="collapsed-1907-stair">
        {[0, 1, 2, 3].map((idx) => (
          <mesh
            key={`collapsed-step-${idx}`}
            position={[0, idx * 0.36, -idx * 0.38]}
            rotation={[0.12, 0, -0.18]}
            castShadow
          >
            <boxGeometry args={[0.95, 0.14, 0.36]} />
            <Pbr kind="varnishedWood" color="#5c4533" />
          </mesh>
        ))}
      </group>

      {/* Raised Dry Basalt Ledge & Waxed Canvas / Copper Stereoscope Chest */}
      <group position={[0, 0, -6.2]} name="stereoscope-chest-pedestal">
        <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.9, 0.96, 1.15]} />
          <Pbr kind="concrete" color="#35414a" />
        </mesh>
      </group>
      <CopperDispatchChest />
    </group>
    </PbrScope>
  );
}
