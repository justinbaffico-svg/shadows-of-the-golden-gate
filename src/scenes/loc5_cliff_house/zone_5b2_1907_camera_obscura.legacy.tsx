/**
 * Legacy procedural room of this zone (pre-level shell). Not part of the production graph: every
 * zone is hosted by a continuous level, which mounts only the `Props` in ./zone_5b2_1907_camera_obscura.tsx.
 */
import { type JSX } from "react";
import type { ZoneSceneProps } from "../types.js";
import {
  InstancedOpticalRailBrackets,
  InstancedTurretWainscotRibs,
  Storm1907AtmosphereAndLighting,
  type PointLight1907Placement,
} from "./kit_1907_gingerbread.js";
import { Pbr, PbrScope } from "../shared/materials.js";
import {
  POINT_LIGHT_POOL,
  zone_5b2_1907_camera_obscura_gpu,
  Zone5b2CameraObscuraProps,
} from "./zone_5b2_1907_camera_obscura.js";

const POINT_LIGHT_PLACEMENTS: readonly PointLight1907Placement[] = [
  {
    entry: POINT_LIGHT_POOL[0]!,
    position: [0.0, 2.35, 0.0],
    color: "#9ce0ff",
    intensity: 1.55,
  },
  {
    entry: POINT_LIGHT_POOL[1]!,
    position: [2.1, 1.65, -1.8],
    color: "#ffbe6b",
    intensity: 1.25,
  },
  {
    entry: POINT_LIGHT_POOL[2]!,
    position: [-2.4, 1.75, 1.8],
    color: "#ffae52",
    intensity: 1.15,
  },
  {
    entry: POINT_LIGHT_POOL[3]!,
    position: [0.0, 3.65, 0.0],
    color: "#ffd591",
    intensity: 1.2,
  },
  {
    entry: POINT_LIGHT_POOL[4]!,
    position: [-3.2, 2.1, -2.4],
    color: "#82bfff",
    intensity: 0.95,
  },
  {
    entry: POINT_LIGHT_POOL[5]!,
    position: [3.2, 1.9, 2.4],
    color: "#ffb45c",
    intensity: 1.05,
  },
];

const SHADOW_CASTERS = [
  {
    lightId: "zone_5b2_1907_camera_obscura_key_light_01",
    position: [0.0, 4.4, 0.2] as const,
    color: "#b8e4ff",
    intensity: 1.6,
  },
  {
    lightId: "zone_5b2_1907_camera_obscura_rim_spot_02",
    position: [2.8, 3.6, -2.2] as const,
    color: "#ffbe73",
    intensity: 1.15,
  },
] as const;

export function CameraObscura1907Scene(sceneProps: ZoneSceneProps): JSX.Element {
  const { graphicsTier, timeOfDay } = sceneProps;
  const tierGpu = zone_5b2_1907_camera_obscura_gpu[graphicsTier];
  const activePointLights = POINT_LIGHT_PLACEMENTS.slice(0, tierGpu.pointLights.length);
  const ribCount = tierGpu.instancedMeshes[0]?.instanceCount ?? 16;
  const bracketCount = tierGpu.instancedMeshes[1]?.instanceCount ?? 20;

  return (
    <PbrScope tier={graphicsTier}>
    <group name="zone_5b2_1907_camera_obscura">
      <Storm1907AtmosphereAndLighting
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        roomTone="camera_obscura_dark"
        activePointLights={activePointLights}
        shadowCasterCount={tierGpu.shadowCasterCount}
        shadowCasters={SHADOW_CASTERS}
      />

      {/* Circular dark velvet-lined turret floor & conical cupola ceiling */}
      <mesh position={[0, -0.15, 0]} receiveShadow>
        <cylinderGeometry args={[5.8, 5.8, 0.3, 24]} />
        <Pbr kind="woodFloor" color="#3a2a20" />
      </mesh>
      <mesh position={[0, 4.6, 0]}>
        <coneGeometry args={[5.9, 2.2, 24]} />
        <Pbr kind="plaster" color="#34261e" />
      </mesh>

      {/* Instanced turret wainscot ribs & brass optical rail brackets */}
      <InstancedTurretWainscotRibs count={ribCount} graphicsTier={graphicsTier} />
      <InstancedOpticalRailBrackets count={bracketCount} graphicsTier={graphicsTier} />

      {/* Central Concave White Parabolic Projection Table & Mahogany Viewing Rail */}
      <mesh position={[0, 0.48, 0]} castShadow receiveShadow name="concave-projection-table">
        <cylinderGeometry args={[1.38, 1.15, 0.96, 24]} />
        <Pbr kind="varnishedWood" color="#58301e" />
      </mesh>

      <Zone5b2CameraObscuraProps {...sceneProps} />

      {/* Vernier Azimuth Crank Pedestal & Secret Key-Ring Niche (285° WNW) */}
      <group position={[0, 0, -1.48]} name="azimuth-vernier-niche">
        <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.52, 1.44, 0.38]} />
          <Pbr kind="brass" color="#8f6832" />
        </mesh>
      </group>

      {/* Pneumatic Hoist Receiver & Engineer's Sketchbook Desk */}
      <group position={[2.8, 0, 1.9]} name="obscura-engineer-desk">
        <mesh position={[0, 0.52, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.1, 1.04, 0.78]} />
          <Pbr kind="varnishedWood" color="#5c351f" />
        </mesh>
      </group>
    </group>
    </PbrScope>
  );
}
