/**
 * Legacy procedural room of this zone (pre-level shell). Not part of the production graph: every
 * zone is hosted by a continuous level, which mounts only the `Props` in ./zone_4a_fort_courtyard.tsx.
 */
import "@react-three/fiber";
import { Pbr, PbrScope } from "../shared/materials.js";
import type { ZoneSceneProps } from "../types.js";
import {
  CannonballPyramidInstanced,
  CasemateBrickArchArcadeInstanced,
  type FortPointPositionedLight,
  type FortPointShadowCasterSpec,
  FortPointAtmosphereAndLights,
  GoldenGateBridgeUndersideArchKit,
  GraniteSpiralStairInstanced,
  HotspotBeaconGroup,
} from "./kit.js";
import {
  LIGHT_POOL_4A,
  ZONE_4A_GPU_DESCRIPTOR,
  ZONE_4A_HOTSPOTS,
} from "./zone_4a_fort_courtyard.js";

const POSITIONED_LIGHTS_4A: readonly FortPointPositionedLight[] = [
  {
    entry: LIGHT_POOL_4A[0]!,
    position: [0, 3.2, 11.2],
    dayColor: "#f2c48d",
    nightColor: "#ffae52",
    dayIntensity: 1.35,
    nightIntensity: 2.1,
  },
  {
    entry: LIGHT_POOL_4A[1]!,
    position: [-8.0, 2.8, -5.2],
    dayColor: "#e8ba84",
    nightColor: "#ff9e44",
    dayIntensity: 1.2,
    nightIntensity: 1.95,
  },
  {
    entry: LIGHT_POOL_4A[2]!,
    position: [5.2, 2.5, -2.4],
    dayColor: "#d9e4ec",
    nightColor: "#7ba7d4",
    dayIntensity: 1.05,
    nightIntensity: 1.55,
  },
  {
    entry: LIGHT_POOL_4A[3]!,
    position: [-5.8, 2.6, -9.2],
    dayColor: "#f0c288",
    nightColor: "#ffa84c",
    dayIntensity: 1.15,
    nightIntensity: 1.85,
  },
  {
    entry: LIGHT_POOL_4A[4]!,
    position: [-9.2, 5.8, 1.5],
    dayColor: "#e6b980",
    nightColor: "#ff9b3d",
    dayIntensity: 1.0,
    nightIntensity: 1.65,
  },
  {
    entry: LIGHT_POOL_4A[5]!,
    position: [8.8, 5.8, 1.5],
    dayColor: "#e6b980",
    nightColor: "#ff9b3d",
    dayIntensity: 1.0,
    nightIntensity: 1.65,
  },
];

const SHADOW_CASTERS_4A: readonly FortPointShadowCasterSpec[] = [
  {
    lightId: "zone_4a_fort_courtyard_key_light_01",
    kind: "DirectionalLight",
    position: [12, 24, 10],
    dayColor: "#dbe6f0",
    nightColor: "#48688c",
    dayIntensity: 1.55,
    nightIntensity: 0.82,
    enabledOnTiers: ["laptop", "ultra"],
  },
  {
    lightId: "zone_4a_fort_courtyard_rim_spot_02",
    kind: "SpotLight",
    position: [-6, 17, -6],
    dayColor: "#e89a78",
    nightColor: "#d95b38",
    dayIntensity: 1.2,
    nightIntensity: 1.65,
    enabledOnTiers: ["ultra"],
  },
];

export function Zone4AFortCourtyardScene({
  graphicsTier,
  timeOfDay,
  sleuthMode,
}: ZoneSceneProps) {
  const tierSpec = ZONE_4A_GPU_DESCRIPTOR[graphicsTier];
  const archCount = tierSpec.instancedMeshes[0]?.instanceCount ?? 24;
  const cannonballCount = tierSpec.instancedMeshes[1]?.instanceCount ?? 55;
  const stairRiserCount = tierSpec.instancedMeshes[2]?.instanceCount ?? 32;
  const bridgeStrutCount = tierSpec.instancedMeshes[3]?.instanceCount ?? 48;

  return (
    <PbrScope tier={graphicsTier}>
    <group name="zone_4a_fort_courtyard_scene">
      <FortPointAtmosphereAndLights
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        isOutdoor={true}
        pointLights={POSITIONED_LIGHTS_4A}
        activePointLightCount={tierSpec.pointLights.length}
        shadowCasters={SHADOW_CASTERS_4A}
      />

      {/* Parade ground flagstone & cobblestone courtyard floor */}
      <mesh
        position={[0, -0.06, 0]}
        rotation={[-Math.PI * 0.5, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[28, 30, 8, 8]} />
        <Pbr kind="concrete" color="#62676b" />
      </mesh>

      {/* Iron-studded white oak Sally Port tunnel & double gates */}
      <group name="sally_port_gate_assembly" position={[0, 0, 12.4]}>
        <mesh position={[-2.2, 2.1, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.6, 4.2, 0.28]} />
          <Pbr kind="varnishedWood" color="#5e4330" roughness={1.7} />
        </mesh>
        <mesh position={[2.2, 2.1, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.6, 4.2, 0.28]} />
          <Pbr kind="varnishedWood" color="#5e4330" roughness={1.7} />
        </mesh>
        {/* Granite sally port arch lintel */}
        <mesh position={[0, 4.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[6.8, 0.9, 1.4]} />
          <Pbr kind="concrete" color="#868b90" />
        </mesh>
      </group>

      {/* Movable granite ashlar keystone block on the north-west counterscarp wall */}
      <group name="movable_counterscarp_ashlar_keystone" position={[-5.6, 1.15, -10.8]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.25, 1.85, 0.65]} />
          <Pbr kind="concrete" color="#7a8086" />
        </mesh>
        {/* Chiseled compass-rose mason's mark medallion */}
        <mesh position={[0, 0.1, 0.34]} castShadow={false} receiveShadow>
          <cylinderGeometry args={[0.22, 0.22, 0.04, 12]} />
          <Pbr kind="brass" color="#9e8244" />
        </mesh>
      </group>

      {/* Instanced 3-tier Civil War brick casemate arcades */}
      <CasemateBrickArchArcadeInstanced
        instanceCount={archCount}
        radiusMeters={11.5}
        tiers={3}
      />

      {/* Instanced stacked 128-lb Columbiad cannonballs on brass monkey ring */}
      <CannonballPyramidInstanced
        instanceCount={cannonballCount}
        origin={[4.8, 0.22, -2.5]}
      />

      {/* Instanced spiral granite stairwell tower */}
      <GraniteSpiralStairInstanced
        instanceCount={stairRiserCount}
        origin={[-8.2, 0, -5.8]}
        totalHeightMeters={8.4}
      />

      {/* Towering International Orange Golden Gate Bridge steel underside arch overhead */}
      <GoldenGateBridgeUndersideArchKit
        instanceCount={bridgeStrutCount}
        elevationMeters={15.5}
        spanMeters={28}
      />

      <HotspotBeaconGroup hotspots={ZONE_4A_HOTSPOTS} sleuthMode={sleuthMode} />
    </group>
    </PbrScope>
  );
}
