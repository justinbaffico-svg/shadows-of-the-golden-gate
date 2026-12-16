/**
 * Legacy procedural room of this zone (pre-level shell). Not part of the production graph: every
 * zone is hosted by a continuous level, which mounts only the `Props` in ./zone_5a2_sutro_baths_ruins.tsx.
 */
import { Gate4RefittedWheel } from "./lands_end_level_props.js";
import { type JSX } from "react";
import type { ZoneSceneProps } from "../types.js";
import {
  InstancedSluiceGateTeeth,
  InstancedSutroBasinPiers,
  PacificFogAndLighting,
  SealRocksSurfVista,
  type PointLightPlacement,
} from "./kit_2026_sutro.js";
import { Pbr, PbrScope } from "../shared/materials.js";
import {
  POINT_LIGHT_POOL,
  zone_5a2_sutro_baths_ruins_gpu,
} from "./zone_5a2_sutro_baths_ruins.js";

const POINT_LIGHT_PLACEMENTS: readonly PointLightPlacement[] = [
  {
    entry: POINT_LIGHT_POOL[0]!,
    position: [-5.4, 1.35, -2.4],
    color: "#ffbe73",
    intensityDay: 0.42,
    intensityNight: 1.5,
  },
  {
    entry: POINT_LIGHT_POOL[1]!,
    position: [5.4, 1.35, -5.2],
    color: "#ffbe73",
    intensityDay: 0.42,
    intensityNight: 1.5,
  },
  {
    entry: POINT_LIGHT_POOL[2]!,
    position: [1.8, 1.55, -8.4],
    color: "#6cd9ff",
    intensityDay: 0.38,
    intensityNight: 1.4,
  },
  {
    entry: POINT_LIGHT_POOL[3]!,
    position: [-1.8, 1.35, -5.2],
    color: "#ffca85",
    intensityDay: 0.34,
    intensityNight: 1.25,
  },
  {
    entry: POINT_LIGHT_POOL[4]!,
    position: [-7.2, 1.25, -4.6],
    color: "#8ce0ff",
    intensityDay: 0.3,
    intensityNight: 1.15,
  },
  {
    entry: POINT_LIGHT_POOL[5]!,
    position: [-4.8, 1.85, 5.4],
    color: "#ffd699",
    intensityDay: 0.32,
    intensityNight: 1.2,
  },
];

const SHADOW_CASTERS = [
  {
    lightId: "zone_5a2_sutro_baths_ruins_key_light_01",
    type: "DirectionalLight" as const,
    position: [-14, 17, -11] as const,
    colorDay: "#dfeaf5",
    colorNight: "#4d6d96",
    intensityDay: 1.12,
    intensityNight: 0.58,
  },
  {
    lightId: "zone_5a2_sutro_baths_ruins_rim_spot_02",
    type: "SpotLight" as const,
    position: [2.2, 5.6, -6.2] as const,
    colorDay: "#ffe9c7",
    colorNight: "#79b8e8",
    intensityDay: 0.82,
    intensityNight: 1.15,
  },
] as const;

export function SutroBathsRuinsScene({ graphicsTier, timeOfDay }: ZoneSceneProps): JSX.Element {
  const tierGpu = zone_5a2_sutro_baths_ruins_gpu[graphicsTier];
  const activePointLights = POINT_LIGHT_PLACEMENTS.slice(0, tierGpu.pointLights.length);
  const pierCount = tierGpu.instancedMeshes[0]?.instanceCount ?? 21;
  const gateTeethCount = tierGpu.instancedMeshes[1]?.instanceCount ?? 32;

  return (
    <PbrScope tier={graphicsTier}>
    <group name="zone_5a2_sutro_baths_ruins">
      <PacificFogAndLighting
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        isOutdoor={true}
        activePointLights={activePointLights}
        shadowCasterCount={tierGpu.shadowCasterCount}
        shadowCasters={SHADOW_CASTERS}
      />

      {/* Concrete causeways & geometric tidal basin walls */}
      <mesh position={[0, -0.2, 0]} receiveShadow>
        <boxGeometry args={[18.8, 0.4, 18.0]} />
        <Pbr kind="concrete" color="#5f6a63" />
      </mesh>

      {/* Instanced ruined concrete basin piers & rusted sluice gate rack teeth */}
      <InstancedSutroBasinPiers count={pierCount} graphicsTier={graphicsTier} />
      <InstancedSluiceGateTeeth count={gateTeethCount} graphicsTier={graphicsTier} />

      {/* Four Sluice Gate Valve Stanchions & Handwheels (Gates 1, 2, 3, 4) */}
      {[0, 1, 2, 3].map((gateIdx) => {
        const x = -5.4 + gateIdx * 3.6;
        const z = -2.4 - (gateIdx % 2) * 2.8;
        return (
          <group key={`sluice-gate-stanchion-${gateIdx}`} position={[x, 0, z]}>
            <mesh position={[0, 0.62, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.14, 0.18, 1.24, 12]} />
              <Pbr kind="wroughtIron" color="#5e463a" />
            </mesh>
            {gateIdx === 3 ? <Gate4RefittedWheel position={[0, 1.28, 0.15]} /> : (
              <mesh position={[0, 1.28, 0]} rotation={[Math.PI * 0.35, 0, 0]} castShadow>
                <torusGeometry args={[0.26, 0.036, 8, 16]} />
                <Pbr kind="wroughtIron" color="#7d5444" />
              </mesh>
            )}
          </group>
        );
      })}

      {/* Central Roman-Numeral Tidal Depth Column (I - VI) */}
      <mesh position={[-0.2, 0.85, -5.8]} castShadow receiveShadow>
        <boxGeometry args={[0.48, 1.9, 0.48]} />
        <Pbr kind="concrete" color="#7a857e" />
      </mesh>

      {/* Northern Point Lobos Basalt Sea-Cave Archway */}
      <group position={[1.8, 0, -8.8]} name="point-lobos-cave-mouth">
        <mesh position={[-1.4, 1.6, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.1, 3.2, 1.4]} />
          <Pbr kind="concrete" color="#34404a" />
        </mesh>
        <mesh position={[1.4, 1.6, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.1, 3.2, 1.4]} />
          <Pbr kind="concrete" color="#34404a" />
        </mesh>
        <mesh position={[0, 2.95, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.9, 0.85, 1.5]} />
          <Pbr kind="concrete" color="#2c363c" />
        </mesh>
      </group>

      {/* Pacific Ocean & Seal Rocks Surf Beyond Western Seawall */}
      <SealRocksSurfVista graphicsTier={graphicsTier} timeOfDay={timeOfDay} position={[-4.0, -0.6, -20.0]} />
    </group>
    </PbrScope>
  );
}
