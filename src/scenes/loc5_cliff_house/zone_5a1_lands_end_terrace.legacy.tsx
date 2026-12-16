/**
 * Legacy procedural room of this zone (pre-level shell). Not part of the production graph: every
 * zone is hosted by a continuous level, which mounts only the `Props` in ./zone_5a1_lands_end_terrace.tsx.
 */
import { CulvertSluiceWheel } from "./lands_end_level_props.js";
import { type JSX } from "react";
import type { ZoneSceneProps } from "../types.js";
import {
  InstancedConcreteBalustrade,
  InstancedCypressWindbreak,
  PacificFogAndLighting,
  SealRocksSurfVista,
  type PointLightPlacement,
} from "./kit_2026_sutro.js";
import { Pbr, PbrScope } from "../shared/materials.js";
import {
  POINT_LIGHT_POOL,
  SUTRO_STAIR_OPENING,
  zone_5a1_lands_end_terrace_gpu,
} from "./zone_5a1_lands_end_terrace.js";

const POINT_LIGHT_PLACEMENTS: readonly PointLightPlacement[] = [
  {
    entry: POINT_LIGHT_POOL[0]!,
    position: [-5.4, 2.15, -6.6],
    color: "#ffd08a",
    intensityDay: 0.45,
    intensityNight: 1.55,
  },
  {
    entry: POINT_LIGHT_POOL[1]!,
    position: [5.4, 2.15, -6.6],
    color: "#ffd08a",
    intensityDay: 0.45,
    intensityNight: 1.55,
  },
  {
    entry: POINT_LIGHT_POOL[2]!,
    position: [0.0, 2.35, -3.2],
    color: "#bfe0ff",
    intensityDay: 0.35,
    intensityNight: 1.25,
  },
  {
    entry: POINT_LIGHT_POOL[3]!,
    position: [6.2, 2.25, 3.8],
    color: "#8ce8ff",
    intensityDay: 0.38,
    intensityNight: 1.35,
  },
  {
    entry: POINT_LIGHT_POOL[4]!,
    position: [-6.4, 1.45, -7.8],
    color: "#ffb969",
    intensityDay: 0.3,
    intensityNight: 1.2,
  },
  {
    entry: POINT_LIGHT_POOL[5]!,
    position: [3.2, 2.65, 5.2],
    color: "#ffd599",
    intensityDay: 0.32,
    intensityNight: 1.15,
  },
];

const SHADOW_CASTERS = [
  {
    lightId: "zone_5a1_lands_end_terrace_key_light_01",
    type: "DirectionalLight" as const,
    position: [-12, 18, -10] as const,
    colorDay: "#e6eef7",
    colorNight: "#5679a6",
    intensityDay: 1.15,
    intensityNight: 0.62,
  },
  {
    lightId: "zone_5a1_lands_end_terrace_rim_spot_02",
    type: "SpotLight" as const,
    position: [4.5, 6.8, 3.5] as const,
    colorDay: "#fff0d6",
    colorNight: "#8cb8e8",
    intensityDay: 0.85,
    intensityNight: 1.1,
  },
] as const;

export function LandsEndTerraceScene({ graphicsTier, timeOfDay }: ZoneSceneProps): JSX.Element {
  const tierGpu = zone_5a1_lands_end_terrace_gpu[graphicsTier];
  const activePointLights = POINT_LIGHT_PLACEMENTS.slice(0, tierGpu.pointLights.length);
  const cypressCount = tierGpu.instancedMeshes[0]?.instanceCount ?? 18;
  const balustradeCount = tierGpu.instancedMeshes[1]?.instanceCount ?? 36;

  return (
    <PbrScope tier={graphicsTier}>
    <group name="zone_5a1_lands_end_terrace">
      <PacificFogAndLighting
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        isOutdoor={true}
        activePointLights={activePointLights}
        shadowCasterCount={tierGpu.shadowCasterCount}
        shadowCasters={SHADOW_CASTERS}
      />

      {/* Basalt headland terrace deck */}
      <mesh position={[0, -0.15, 0]} receiveShadow>
        <boxGeometry args={[20.0, 0.3, 16.0]} />
        <Pbr kind="rock" color="#646a66" />
      </mesh>

      {/* Cliffside stone balustrade cap rail, open at the Sutro stairhead */}
      {(
        [
          [-9.3, SUTRO_STAIR_OPENING[0]],
          [SUTRO_STAIR_OPENING[1], 9.3],
        ] as const
      ).map(([minX, maxX]) => (
        <mesh
          key={`balustrade-cap-${minX}`}
          position={[(minX + maxX) / 2, 1.12, -7.6]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[maxX - minX, 0.18, 0.44]} />
          <Pbr kind="concrete" color="#7d8480" />
        </mesh>
      ))}

      {/* Instanced concrete balustrade posts & Monterey cypress windbreak */}
      <InstancedConcreteBalustrade
        count={balustradeCount}
        graphicsTier={graphicsTier}
        opening={SUTRO_STAIR_OPENING}
      />
      <InstancedCypressWindbreak count={cypressCount} graphicsTier={graphicsTier} />

      {/* Historic Cliff House 1909 Concrete Revival Facade & four-generation bronze plaque */}
      <group position={[7.4, 0, -2.0]} name="cliff-house-2026-facade">
        <mesh position={[0, 3.0, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.4, 6.0, 9.6]} />
          <Pbr kind="plaster" color="#b9b5ab" />
        </mesh>
        <mesh position={[-1.24, 1.45, -0.2]} castShadow>
          <boxGeometry args={[0.08, 0.95, 1.45]} />
          <Pbr kind="brass" color="#8a6a3e" />
        </mesh>
      </group>

      {/* 1896 Adolph Sutro Brass Tide-Table Plaque on western parapet */}
      <group position={[-2.4, 1.08, -7.35]} name="sutro-1896-tide-table-plaque">
        <mesh castShadow>
          <boxGeometry args={[0.92, 0.56, 0.08]} />
          <Pbr kind="brass" color="#9c7a44" />
        </mesh>
      </group>

      {/* Heavy Cast-Aluminum Coin-Operated Binocular Post */}
      <group position={[1.1, 0, -6.8]} name="terrace-coin-binoculars">
        <mesh position={[0, 0.68, 0]} castShadow>
          <cylinderGeometry args={[0.09, 0.16, 1.36, 12]} />
          <Pbr kind="wroughtIron" color="#7a848a" />
        </mesh>
        <mesh position={[0, 1.42, -0.08]} rotation={[0.18, 0, 0]} castShadow>
          <boxGeometry args={[0.38, 0.22, 0.46]} />
          <Pbr kind="wroughtIron" color="#869196" />
        </mesh>
      </group>

      <CulvertSluiceWheel />

      {/* Stone Steps descending north toward Sutro Baths ruins. The first tread sits one
          0.28 m rise below the terrace deck and butts against its north edge (z = -8.0), so
          the flight is a continuous, walkable descent through the parapet opening. */}
      <group position={[-5.5, -0.41, -8.26]} name="sutro-descending-stairs">
        {[0, 1, 2, 3, 4, 5].map((step) => (
          <mesh
            key={`sutro-stair-${step}`}
            position={[0, -step * 0.28, -step * 0.45]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[2.8, 0.26, 0.52]} />
            <Pbr kind="concrete" color="#6a736f" />
          </mesh>
        ))}
      </group>

      {/* Autonomous Transit Drop-off Curb & Pythia Glass Kiosk */}
      <group position={[5.6, 0, 5.6]} name="autonomous-transit-curb">
        <mesh position={[0, 1.15, 0]} castShadow>
          <boxGeometry args={[0.85, 2.3, 0.32]} />
          <Pbr kind="wroughtIron" color="#2f4356" />
        </mesh>
        <mesh position={[0, 1.3, -0.18]}>
          <planeGeometry args={[0.62, 1.1]} />
          <meshStandardMaterial
            color="#5ce1e6"
            emissive="#2596be"
            emissiveIntensity={0.85}
            roughness={0.18}
          />
        </mesh>
      </group>

      {/* Pacific Ocean & Seal Rocks Vista */}
      <SealRocksSurfVista graphicsTier={graphicsTier} timeOfDay={timeOfDay} position={[0, -3.2, -21]} />
    </group>
    </PbrScope>
  );
}
