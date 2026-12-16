/**
 * Legacy procedural room of this zone (pre-level shell). Not part of the production graph: every
 * zone is hosted by a continuous level, which mounts only the `Props` in ./zone_4c_barbette_roof.tsx.
 */
import "@react-three/fiber";
import { Pbr, PbrScope } from "../shared/materials.js";
import { WaterSurface, waterPresetForTimeOfDay } from "../shared/water.js";
import type { ZoneSceneProps } from "../types.js";
import {
  ColumbiadTraverseRailAndMountKit,
  type FortPointPositionedLight,
  type FortPointShadowCasterSpec,
  FortPointAtmosphereAndLights,
  GoldenGateBridgeUndersideArchKit,
  HotspotBeaconGroup,
} from "./kit.js";
import {
  LIGHT_POOL_4C,
  ZONE_4C_GPU_DESCRIPTOR,
  ZONE_4C_HOTSPOTS,
} from "./zone_4c_barbette_roof.js";

const POSITIONED_LIGHTS_4C: readonly FortPointPositionedLight[] = [
  {
    entry: LIGHT_POOL_4C[0]!,
    position: [0, 2.4, -2.2],
    dayColor: "#f0c892",
    nightColor: "#ffaa4f",
    dayIntensity: 1.35,
    nightIntensity: 2.0,
  },
  {
    entry: LIGHT_POOL_4C[1]!,
    position: [-5.4, 2.2, -4.8],
    dayColor: "#dce7f0",
    nightColor: "#75a3d1",
    dayIntensity: 1.2,
    nightIntensity: 1.75,
  },
  {
    entry: LIGHT_POOL_4C[2]!,
    position: [4.8, 2.2, -4.6],
    dayColor: "#e89f7e",
    nightColor: "#e05a38",
    dayIntensity: 1.15,
    nightIntensity: 1.85,
  },
  {
    entry: LIGHT_POOL_4C[3]!,
    position: [-6.8, 2.4, 4.4],
    dayColor: "#ecc089",
    nightColor: "#ff9d42",
    dayIntensity: 1.15,
    nightIntensity: 1.8,
  },
  {
    entry: LIGHT_POOL_4C[4]!,
    position: [-6.2, 6.2, 0],
    dayColor: "#e68a6a",
    nightColor: "#d94f30",
    dayIntensity: 1.05,
    nightIntensity: 1.7,
  },
  {
    entry: LIGHT_POOL_4C[5]!,
    position: [6.2, 6.2, 0],
    dayColor: "#e68a6a",
    nightColor: "#d94f30",
    dayIntensity: 1.05,
    nightIntensity: 1.7,
  },
];

const SHADOW_CASTERS_4C: readonly FortPointShadowCasterSpec[] = [
  {
    lightId: "zone_4c_barbette_roof_key_light_01",
    kind: "DirectionalLight",
    position: [10, 18, 8],
    dayColor: "#e0ebf5",
    nightColor: "#4f7299",
    dayIntensity: 1.6,
    nightIntensity: 0.9,
    enabledOnTiers: ["laptop", "ultra"],
  },
  {
    lightId: "zone_4c_barbette_roof_rim_spot_02",
    kind: "SpotLight",
    position: [-7.5, 11.5, -5.5],
    dayColor: "#eb9470",
    nightColor: "#e05232",
    dayIntensity: 1.25,
    nightIntensity: 1.75,
    enabledOnTiers: ["ultra"],
  },
];

export function Zone4CBarbetteRoofScene({
  graphicsTier,
  timeOfDay,
  sleuthMode,
}: ZoneSceneProps) {
  const tierSpec = ZONE_4C_GPU_DESCRIPTOR[graphicsTier];
  const bridgeRivetCount = tierSpec.instancedMeshes[0]?.instanceCount ?? 80;
  const traversePlateCount = tierSpec.instancedMeshes[1]?.instanceCount ?? 36;
  const parapetCopingCount = tierSpec.instancedMeshes[2]?.instanceCount ?? 28;

  return (
    <PbrScope tier={graphicsTier}>
    <group name="zone_4c_barbette_roof_scene">
      <FortPointAtmosphereAndLights
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        isOutdoor={true}
        pointLights={POSITIONED_LIGHTS_4C}
        activePointLightCount={tierSpec.pointLights.length}
        shadowCasters={SHADOW_CASTERS_4C}
        showBackdrop
      />

      {/* San Francisco Bay far below the barbette parapet (beyond the walk bounds). */}
      <WaterSurface tier={graphicsTier} preset={waterPresetForTimeOfDay(timeOfDay)} position={[0, -14, 0]} size={[700, 700]} />

      {/* Barbette roof stone & asphalt gun-deck pavement */}
      <mesh
        position={[0, -0.05, 0]}
        rotation={[-Math.PI * 0.5, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[26, 22, 8, 8]} />
        <Pbr kind="concrete" color="#6a7075" />
      </mesh>

      {/* Acoustic foghorn & Helmholtz resonator triangulation stand on west parapet */}
      <group name="acoustic_foghorn_rangefinder_station" position={[-6.1, 0, -5.4]}>
        <mesh position={[0, 0.62, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.38, 0.46, 1.24, 14]} />
          <Pbr kind="concrete" color="#787d82" />
        </mesh>
        {/* Brass Helmholtz resonator mount & acoustic horn */}
        <mesh
          position={[0, 1.38, -0.15]}
          rotation={[0.32, -0.65, 0]}
          castShadow
        >
          <coneGeometry args={[0.24, 0.68, 14, 1, true]} />
          <Pbr kind="brass" color="#c99e42" />
        </mesh>
      </group>

      {/* Brick & granite spiral stairwell hood descending to 4B & 4A */}
      <group name="barbette_stairwell_hood" position={[-7.2, 0, 4.6]}>
        <mesh position={[0, 1.25, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.6, 2.5, 2.6]} />
          <Pbr kind="redBrick" color="#e8c8b8" />
        </mesh>
      </group>

      {/* 10-inch Civil War Columbiad cannon + instanced traverse rail plates & parapet copings */}
      <ColumbiadTraverseRailAndMountKit
        traversePlateCount={traversePlateCount}
        parapetCopingCount={parapetCopingCount}
      />

      {/* Vibrating Golden Gate Bridge steel truss belly directly overhead */}
      <GoldenGateBridgeUndersideArchKit
        instanceCount={bridgeRivetCount}
        elevationMeters={7.2}
        spanMeters={26}
      />

      <HotspotBeaconGroup hotspots={ZONE_4C_HOTSPOTS} sleuthMode={sleuthMode} />
    </group>
    </PbrScope>
  );
}
