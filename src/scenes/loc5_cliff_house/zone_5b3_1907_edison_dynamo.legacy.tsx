/**
 * Legacy procedural room of this zone (pre-level shell). Not part of the production graph: every
 * zone is hosted by a continuous level, which mounts only the `Props` in ./zone_5b3_1907_edison_dynamo.tsx.
 */
import { type JSX } from "react";
import type { ZoneSceneProps } from "../types.js";
import {
  InstancedCopperKnifeBlades,
  InstancedPneumaticBrassTubes,
  InstancedStatorWindingCoils,
  Storm1907AtmosphereAndLighting,
  type PointLight1907Placement,
} from "./kit_1907_gingerbread.js";
import { Pbr, PbrScope } from "../shared/materials.js";
import {
  POINT_LIGHT_POOL,
  zone_5b3_1907_edison_dynamo_gpu,
  Zone5b3EdisonDynamoProps,
} from "./zone_5b3_1907_edison_dynamo.js";

const POINT_LIGHT_PLACEMENTS: readonly PointLight1907Placement[] = [
  {
    entry: POINT_LIGHT_POOL[0]!,
    position: [0.0, 2.45, -4.8],
    color: "#ffc470",
    intensity: 1.6,
  },
  {
    entry: POINT_LIGHT_POOL[1]!,
    position: [2.8, 1.85, 0.6],
    color: "#7ad4ff",
    intensity: 1.5,
  },
  {
    entry: POINT_LIGHT_POOL[2]!,
    position: [-2.8, 1.95, 0.6],
    color: "#ffb457",
    intensity: 1.35,
  },
  {
    entry: POINT_LIGHT_POOL[3]!,
    position: [4.8, 2.25, -2.4],
    color: "#ffd185",
    intensity: 1.25,
  },
  {
    entry: POINT_LIGHT_POOL[4]!,
    position: [-4.6, 2.15, -2.2],
    color: "#ffa84a",
    intensity: 1.15,
  },
  {
    entry: POINT_LIGHT_POOL[5]!,
    position: [0.0, 2.35, 4.4],
    color: "#ffbe6b",
    intensity: 1.2,
  },
];

const SHADOW_CASTERS = [
  {
    lightId: "zone_5b3_1907_edison_dynamo_key_light_01",
    position: [0.0, 4.2, -1.8] as const,
    color: "#ffca7a",
    intensity: 1.5,
  },
  {
    lightId: "zone_5b3_1907_edison_dynamo_rim_spot_02",
    position: [3.6, 3.8, 1.4] as const,
    color: "#9ce0ff",
    intensity: 1.2,
  },
] as const;

export function EdisonDynamo1907Scene(sceneProps: ZoneSceneProps): JSX.Element {
  const { graphicsTier, timeOfDay } = sceneProps;
  const tierGpu = zone_5b3_1907_edison_dynamo_gpu[graphicsTier];
  const activePointLights = POINT_LIGHT_PLACEMENTS.slice(0, tierGpu.pointLights.length);
  const knifeCount = tierGpu.instancedMeshes[0]?.instanceCount ?? 20;
  const coilCount = tierGpu.instancedMeshes[1]?.instanceCount ?? 24;
  const tubeCount = tierGpu.instancedMeshes[2]?.instanceCount ?? 8;

  return (
    <PbrScope tier={graphicsTier}>
    <group name="zone_5b3_1907_edison_dynamo">
      <Storm1907AtmosphereAndLighting
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        roomTone="dynamo_cellar"
        activePointLights={activePointLights}
        shadowCasterCount={tierGpu.shadowCasterCount}
        shadowCasters={SHADOW_CASTERS}
      />

      {/* Basalt-and-brick cellar floor & vaulted timber-beam ceiling */}
      <mesh position={[0, -0.18, 0]} receiveShadow>
        <boxGeometry args={[15.6, 0.36, 13.6]} />
        <Pbr kind="concrete" color="#3c3531" />
      </mesh>
      <mesh position={[0, 4.2, 0]}>
        <boxGeometry args={[15.8, 0.36, 13.8]} />
        <Pbr kind="varnishedWood" color="#3a2d24" />
      </mesh>

      {/* Instanced copper knife-switch blades, stator winding coils, and pneumatic brass tubes */}
      <InstancedCopperKnifeBlades count={knifeCount} graphicsTier={graphicsTier} />
      <InstancedStatorWindingCoils count={coilCount} graphicsTier={graphicsTier} />
      <InstancedPneumaticBrassTubes count={tubeCount} graphicsTier={graphicsTier} />

      {/* White Vermont Marble Switchboard */}
      <mesh position={[0, 1.4, -5.65]} castShadow receiveShadow name="vermont-marble-switchboard">
        <boxGeometry args={[6.4, 2.8, 0.24]} />
        <Pbr kind="plaster" color="#d8dad4" />
      </mesh>

      {/* Twin 1907 General Electric Bipolar DC Dynamo bases */}
      {[-2.8, 2.8].map((x) => (
        <mesh key={`dynamo-base-${x}`} position={[x, 0.35, 0.6]} castShadow receiveShadow>
          <boxGeometry args={[1.9, 0.7, 1.5]} />
          <Pbr kind="wroughtIron" color="#3d4144" />
        </mesh>
      ))}

      {/* Pneumatic Lens Hoist Cradle */}
      <mesh position={[4.5, 0.65, -2.7]} castShadow receiveShadow name="pneumatic-lens-hoist-cradle">
        <cylinderGeometry args={[0.42, 0.48, 1.3, 16]} />
        <Pbr kind="wroughtIron" color="#6a5646" />
      </mesh>

      <Zone5b3EdisonDynamoProps {...sceneProps} />

      {/* Apprentice Engineer's Chalk Slate & Emergency Cliffside Sea-Cave Escape Door */}
      <mesh position={[-3.2, 1.35, -5.45]} castShadow>
        <boxGeometry args={[0.95, 0.68, 0.06]} />
        <Pbr kind="paintedTimber" color="#2e3b37" />
      </mesh>
      <mesh position={[-6.2, 1.15, -3.4]} castShadow receiveShadow>
        <boxGeometry args={[0.24, 2.3, 1.25]} />
        <Pbr kind="varnishedWood" color="#5a3a26" />
      </mesh>
    </group>
    </PbrScope>
  );
}
