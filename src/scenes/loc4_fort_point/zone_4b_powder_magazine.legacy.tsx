/**
 * Legacy procedural room of this zone (pre-level shell). Not part of the production graph: every
 * zone is hosted by a continuous level, which mounts only the `Props` in ./zone_4b_powder_magazine.tsx.
 */
import "@react-three/fiber";
import * as THREE from "three";
import { Pbr, PbrScope } from "../shared/materials.js";
import type { ZoneSceneProps } from "../types.js";
import {
  CasemateBrickArchArcadeInstanced,
  type FortPointPositionedLight,
  type FortPointShadowCasterSpec,
  FortPointAtmosphereAndLights,
  HotspotBeaconGroup,
  IronMunitionGrateAndKegsInstanced,
} from "./kit.js";
import {
  LIGHT_POOL_4B,
  ZONE_4B_GPU_DESCRIPTOR,
  ZONE_4B_HOTSPOTS,
} from "./zone_4b_powder_magazine.js";

const POSITIONED_LIGHTS_4B: readonly FortPointPositionedLight[] = [
  {
    entry: LIGHT_POOL_4B[0]!,
    position: [0, 2.75, -1.8],
    dayColor: "#f0b975",
    nightColor: "#ff9b42",
    dayIntensity: 1.4,
    nightIntensity: 1.95,
  },
  {
    entry: LIGHT_POOL_4B[1]!,
    position: [-2.8, 2.4, -4.6],
    dayColor: "#ebaf68",
    nightColor: "#ff8f36",
    dayIntensity: 1.25,
    nightIntensity: 1.75,
  },
  {
    entry: LIGHT_POOL_4B[2]!,
    position: [2.8, 2.4, -4.6],
    dayColor: "#ebaf68",
    nightColor: "#ff8f36",
    dayIntensity: 1.2,
    nightIntensity: 1.7,
  },
  {
    entry: LIGHT_POOL_4B[3]!,
    position: [-4.6, 2.6, 3.8],
    dayColor: "#c8d9e6",
    nightColor: "#638ab3",
    dayIntensity: 1.1,
    nightIntensity: 1.45,
  },
  {
    entry: LIGHT_POOL_4B[4]!,
    position: [4.6, 2.6, 3.8],
    dayColor: "#e6b373",
    nightColor: "#ff963b",
    dayIntensity: 1.05,
    nightIntensity: 1.5,
  },
  {
    entry: LIGHT_POOL_4B[5]!,
    position: [0, 3.1, -6.8],
    dayColor: "#dfa862",
    nightColor: "#ff8a2b",
    dayIntensity: 1.0,
    nightIntensity: 1.55,
  },
];

const SHADOW_CASTERS_4B: readonly FortPointShadowCasterSpec[] = [
  {
    lightId: "zone_4b_powder_magazine_key_light_01",
    kind: "SpotLight",
    position: [0, 4.2, 1.5],
    dayColor: "#f5c98c",
    nightColor: "#ffaa4f",
    dayIntensity: 1.45,
    nightIntensity: 1.85,
    enabledOnTiers: ["laptop", "ultra"],
  },
  {
    lightId: "zone_4b_powder_magazine_rim_spot_02",
    kind: "SpotLight",
    position: [-3.5, 3.8, -5.8],
    dayColor: "#a3bfd9",
    nightColor: "#5c85b0",
    dayIntensity: 1.1,
    nightIntensity: 1.4,
    enabledOnTiers: ["ultra"],
  },
];

export function Zone4BPowderMagazineScene({
  graphicsTier,
  timeOfDay,
  sleuthMode,
}: ZoneSceneProps) {
  const tierSpec = ZONE_4B_GPU_DESCRIPTOR[graphicsTier];
  const vaultBrickCount = tierSpec.instancedMeshes[0]?.instanceCount ?? 28;
  const grateBarCount = tierSpec.instancedMeshes[1]?.instanceCount ?? 36;
  const powderKegCount = tierSpec.instancedMeshes[2]?.instanceCount ?? 24;

  return (
    <PbrScope tier={graphicsTier}>
    <group name="zone_4b_powder_magazine_scene">
      <FortPointAtmosphereAndLights
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        isOutdoor={false}
        pointLights={POSITIONED_LIGHTS_4B}
        activePointLightCount={tierSpec.pointLights.length}
        shadowCasters={SHADOW_CASTERS_4B}
      />

      {/* Damp brick & granite casemate floor */}
      <mesh
        position={[0, -0.05, 0]}
        rotation={[-Math.PI * 0.5, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[18, 18, 6, 6]} />
        <Pbr kind="concrete" color="#5c5350" />
      </mesh>

      {/* Vaulted Civil War brick ceiling shell */}
      <mesh position={[0, 4.2, 0]} rotation={[Math.PI * 0.5, 0, 0]} receiveShadow>
        <cylinderGeometry args={[8.6, 8.6, 17.5, 16, 2, true, 0, Math.PI]} />
        <Pbr kind="redBrick" color="#d8b0a2" side={THREE.DoubleSide} />
      </mesh>

      {/* Non-sparking copper-lined ordnance cartridge bench & Civil War sponge-ramrod rig */}
      <group name="copper_ordnance_cartridge_bench" position={[-2.85, 0, -4.9]}>
        <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.8, 0.96, 2.2]} />
          <Pbr kind="varnishedWood" color="#6a4a36" roughness={1.7} />
        </mesh>
        {/* Copper sheet bench top */}
        <mesh position={[0, 0.98, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.86, 0.05, 2.26]} />
          <Pbr kind="brass" color="#b56c3b" />
        </mesh>
        {/* Sponge-ramrod shaft & iron counterweight shot canister */}
        <mesh
          position={[0.15, 1.08, 0]}
          rotation={[0.08, 0.25, Math.PI * 0.5]}
          castShadow
        >
          <cylinderGeometry args={[0.03, 0.03, 2.1, 8]} />
          <Pbr kind="varnishedWood" color="#8a6444" roughness={1.7} />
        </mesh>
        <mesh position={[-0.4, 1.16, 0.45]} castShadow>
          <cylinderGeometry args={[0.14, 0.14, 0.32, 12]} />
          <Pbr kind="wroughtIron" color="#444a50" />
        </mesh>
      </group>

      {/* Tier II ordnance rack holding graded oak elevation quoins */}
      <group name="tier2_oak_quoin_rack" position={[2.8, 0, 1.8]}>
        <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.4, 1.1, 0.8]} />
          <Pbr kind="varnishedWood" color="#735038" roughness={1.7} />
        </mesh>
      </group>

      {/* Instanced damp saltpetre barrel-vault brick piers */}
      <CasemateBrickArchArcadeInstanced
        instanceCount={vaultBrickCount}
        radiusMeters={7.6}
        tiers={2}
        dampSaltpetre={true}
      />

      {/* Instanced iron munition grate bars & copper-hooped powder kegs */}
      <IronMunitionGrateAndKegsInstanced
        grateBarCount={grateBarCount}
        powderKegCount={powderKegCount}
      />

      <HotspotBeaconGroup hotspots={ZONE_4B_HOTSPOTS} sleuthMode={sleuthMode} />
    </group>
    </PbrScope>
  );
}
