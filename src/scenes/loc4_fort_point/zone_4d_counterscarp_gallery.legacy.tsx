/**
 * Legacy procedural room of this zone (pre-level shell). Not part of the production graph: every
 * zone is hosted by a continuous level, which mounts only the `Props` in ./zone_4d_counterscarp_gallery.tsx.
 */
import "@react-three/fiber";
import * as THREE from "three";
import { Pbr, PbrScope } from "../shared/materials.js";
import type { ZoneSceneProps } from "../types.js";
import {
  CounterscarpLoopholeAndAshlarInstanced,
  type FortPointPositionedLight,
  type FortPointShadowCasterSpec,
  FortPointAtmosphereAndLights,
  HotspotBeaconGroup,
} from "./kit.js";
import {
  LIGHT_POOL_4D,
  ZONE_4D_GPU_DESCRIPTOR,
  ZONE_4D_HOTSPOTS,
} from "./zone_4d_counterscarp_gallery.js";

const POSITIONED_LIGHTS_4D: readonly FortPointPositionedLight[] = [
  {
    entry: LIGHT_POOL_4D[0]!,
    position: [0, 2.25, -4.8],
    dayColor: "#f2ba74",
    nightColor: "#ff983b",
    dayIntensity: 1.45,
    nightIntensity: 2.0,
  },
  {
    entry: LIGHT_POOL_4D[1]!,
    position: [0, 2.25, 3.6],
    dayColor: "#e8b06a",
    nightColor: "#ff8c2e",
    dayIntensity: 1.25,
    nightIntensity: 1.75,
  },
  {
    entry: LIGHT_POOL_4D[2]!,
    position: [1.4, 2.0, -1.6],
    dayColor: "#c2d8e8",
    nightColor: "#638db8",
    dayIntensity: 1.15,
    nightIntensity: 1.55,
  },
  {
    entry: LIGHT_POOL_4D[3]!,
    position: [-1.4, 2.0, 0.8],
    dayColor: "#e3ab64",
    nightColor: "#ff8a2b",
    dayIntensity: 1.05,
    nightIntensity: 1.45,
  },
  {
    entry: LIGHT_POOL_4D[4]!,
    position: [0, 2.35, -6.6],
    dayColor: "#f5c87f",
    nightColor: "#ffaa47",
    dayIntensity: 1.2,
    nightIntensity: 1.7,
  },
];

const SHADOW_CASTERS_4D: readonly FortPointShadowCasterSpec[] = [
  {
    lightId: "zone_4d_counterscarp_gallery_key_spot_01",
    kind: "SpotLight",
    position: [0, 3.1, -1.2],
    dayColor: "#f5c584",
    nightColor: "#ffa242",
    dayIntensity: 1.4,
    nightIntensity: 1.85,
    enabledOnTiers: ["laptop", "ultra"],
  },
];

export function Zone4DCounterscarpGalleryScene({
  graphicsTier,
  timeOfDay,
  sleuthMode,
}: ZoneSceneProps) {
  const tierSpec = ZONE_4D_GPU_DESCRIPTOR[graphicsTier];
  const loopholeCount = tierSpec.instancedMeshes[0]?.instanceCount ?? 16;
  const ashlarBlockCount = tierSpec.instancedMeshes[1]?.instanceCount ?? 40;

  return (
    <PbrScope tier={graphicsTier}>
    <group name="zone_4d_counterscarp_gallery_scene">
      <FortPointAtmosphereAndLights
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        isOutdoor={false}
        pointLights={POSITIONED_LIGHTS_4D}
        shadowCasters={SHADOW_CASTERS_4D}
        activePointLightCount={tierSpec.pointLights.length}
      />

      {/* Narrow 1858 brick drainage & harbor-mining gallery floor */}
      <mesh
        position={[0, -0.05, 0]}
        rotation={[-Math.PI * 0.5, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[6.8, 16, 4, 8]} />
        <Pbr kind="concrete" color="#5c544f" />
      </mesh>

      {/* Narrow brick barrel vault overhead */}
      <mesh position={[0, 3.2, 0]} rotation={[Math.PI * 0.5, 0, 0]} receiveShadow>
        <cylinderGeometry args={[3.35, 3.35, 16, 14, 2, true, 0, Math.PI]} />
        <Pbr kind="redBrick" color="#d8b0a2" side={THREE.DoubleSide} />
      </mesh>

      {/* Lead-lined 1864 ordnance reliquary pedestal & Bastion Ring cylinder */}
      <group name="bastion_ring_reliquary_niche" position={[0, 0, -5.5]}>
        <mesh position={[0, 0.58, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.05, 1.16, 0.92]} />
          <Pbr kind="concrete" color="#70767b" />
        </mesh>
        {/* Wax-sealed War Department brass reliquary cylinder */}
        <mesh position={[0, 1.24, 0]} castShadow>
          <cylinderGeometry args={[0.16, 0.16, 0.22, 16]} />
          <Pbr kind="brass" color="#cfa546" />
        </mesh>
      </group>

      {/* 1864 gutta-percha electromagnetic harbor-mine junction box & conduit */}
      <group name="civil_war_harbor_mine_junction" position={[1.75, 0, -1.7]}>
        <mesh position={[0, 0.85, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.72, 1.4, 0.95]} />
          <Pbr kind="wroughtIron" color="#4a5258" />
        </mesh>
        <mesh position={[-0.38, 1.1, 0]} rotation={[0, 0, Math.PI * 0.5]} castShadow>
          <cylinderGeometry args={[0.08, 0.08, 0.14, 12]} />
          <Pbr kind="copper" />
        </mesh>
      </group>

      {/* Pivoting granite ashlar entrance block on bronze trunnions at south threshold */}
      <group name="pivoting_ashlar_entrance_block" position={[-1.8, 1.1, 6.4]} rotation={[0, 0.58, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.25, 1.85, 0.65]} />
          <Pbr kind="concrete" color="#7a8086" />
        </mesh>
      </group>

      {/* Instanced 1858 brick loophole embrasures & sea-wall granite ashlar blocks */}
      <CounterscarpLoopholeAndAshlarInstanced
        loopholeCount={loopholeCount}
        ashlarBlockCount={ashlarBlockCount}
      />

      <HotspotBeaconGroup hotspots={ZONE_4D_HOTSPOTS} sleuthMode={sleuthMode} />
    </group>
    </PbrScope>
  );
}
