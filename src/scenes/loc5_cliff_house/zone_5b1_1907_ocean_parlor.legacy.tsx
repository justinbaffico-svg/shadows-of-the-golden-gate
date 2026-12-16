/**
 * Legacy procedural room of this zone (pre-level shell). Not part of the production graph: every
 * zone is hosted by a continuous level, which mounts only the `Props` in ./zone_5b1_1907_ocean_parlor.tsx.
 */
import { type JSX } from "react";
import type { ZoneSceneProps } from "../types.js";
import {
  InstancedGasolierGlobes,
  InstancedGingerbreadFretwork,
  InstancedScaffoldingClamps,
  Storm1907AtmosphereAndLighting,
  type PointLight1907Placement,
} from "./kit_1907_gingerbread.js";
import { Pbr, PbrScope } from "../shared/materials.js";
import {
  POINT_LIGHT_POOL,
  zone_5b1_1907_ocean_parlor_gpu,
  Zone5b1OceanParlorProps,
} from "./zone_5b1_1907_ocean_parlor.js";

const POINT_LIGHT_PLACEMENTS: readonly PointLight1907Placement[] = [
  {
    entry: POINT_LIGHT_POOL[0]!,
    position: [-4.2, 3.45, -2.2],
    color: "#ffb65c",
    intensity: 1.65,
  },
  {
    entry: POINT_LIGHT_POOL[1]!,
    position: [4.8, 2.65, -2.8],
    color: "#ffc978",
    intensity: 1.55,
  },
  {
    entry: POINT_LIGHT_POOL[2]!,
    position: [0.0, 3.55, -0.8],
    color: "#d4ecff",
    intensity: 1.35,
  },
  {
    entry: POINT_LIGHT_POOL[3]!,
    position: [-5.8, 2.35, 2.6],
    color: "#ffa94d",
    intensity: 1.25,
  },
  {
    entry: POINT_LIGHT_POOL[4]!,
    position: [5.6, 2.45, 3.2],
    color: "#ffbe6b",
    intensity: 1.3,
  },
  {
    entry: POINT_LIGHT_POOL[5]!,
    position: [0.0, 2.85, -6.2],
    color: "#99ccff",
    intensity: 1.15,
  },
];

const SHADOW_CASTERS = [
  {
    lightId: "zone_5b1_1907_ocean_parlor_key_light_01",
    position: [-2.4, 4.4, 1.8] as const,
    color: "#ffca80",
    intensity: 1.45,
  },
  {
    lightId: "zone_5b1_1907_ocean_parlor_rim_spot_02",
    position: [4.6, 4.1, -1.6] as const,
    color: "#a8d4ff",
    intensity: 1.15,
  },
] as const;

export function OceanParlor1907Scene(sceneProps: ZoneSceneProps): JSX.Element {
  const { graphicsTier, timeOfDay } = sceneProps;
  const tierGpu = zone_5b1_1907_ocean_parlor_gpu[graphicsTier];
  const activePointLights = POINT_LIGHT_PLACEMENTS.slice(0, tierGpu.pointLights.length);
  const fretworkCount = tierGpu.instancedMeshes[0]?.instanceCount ?? 24;
  const globeCount = tierGpu.instancedMeshes[1]?.instanceCount ?? 18;
  const clampCount = tierGpu.instancedMeshes[2]?.instanceCount ?? 18;

  return (
    <PbrScope tier={graphicsTier}>
    <group name="zone_5b1_1907_ocean_parlor">
      <Storm1907AtmosphereAndLighting
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        roomTone="parlor_sepia"
        activePointLights={activePointLights}
        shadowCasterCount={tierGpu.shadowCasterCount}
        shadowCasters={SHADOW_CASTERS}
      />

      {/* Polished redwood parquet floor & coffered ceiling */}
      <mesh position={[0, -0.15, 0]} receiveShadow>
        <boxGeometry args={[18.4, 0.3, 15.2]} />
        <Pbr kind="woodFloor" color="#573220" />
      </mesh>
      <mesh position={[0, 4.4, 0]}>
        <boxGeometry args={[18.6, 0.32, 15.4]} />
        <Pbr kind="plaster" color="#5a4434" />
      </mesh>

      {/* Storm-lashed western bay window wall with stained-glass transoms */}
      <mesh position={[0, 2.2, -7.2]} receiveShadow>
        <boxGeometry args={[18.4, 4.5, 0.36]} />
        <Pbr kind="wallpaper" color="#8a6a4e" />
      </mesh>

      {/* Instanced 1907 gingerbread fretwork spandrels, gasolier globes & scaffolding clamps */}
      <InstancedGingerbreadFretwork count={fretworkCount} graphicsTier={graphicsTier} />
      <InstancedGasolierGlobes count={globeCount} graphicsTier={graphicsTier} />
      <InstancedScaffoldingClamps count={clampCount} graphicsTier={graphicsTier} />

      {/* 1907 Electrical Renovation Timber Scaffolding & Engineer's Drafting Trestle */}
      <group position={[-4.8, 0, -0.8]} name="renovation-drafting-trestle">
        <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.2, 0.9, 1.1]} />
          <Pbr kind="varnishedWood" color="#6e472b" />
        </mesh>
        {/* Blueprint roll & velvet-lined box of spare carbon commutator brushes */}
        <mesh position={[0.25, 0.94, 0.1]} castShadow>
          <boxGeometry args={[0.85, 0.04, 0.58]} />
          <Pbr kind="paintedTimber" color="#2f5a85" />
        </mesh>
        <mesh position={[-0.35, 0.98, 0.18]} castShadow>
          <boxGeometry args={[0.32, 0.12, 0.24]} />
          <Pbr kind="paintedTimber" color="#6d2a33" />
        </mesh>
      </group>

      {/* Reception Counter & Ornate Brass 1907 NCR Cash Register + Guest Ledger */}
      <group position={[-0.4, 0, 2.8]} name="parlor-reception-counter">
        <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.2, 1.1, 0.95]} />
          <Pbr kind="varnishedWood" color="#5c3322" />
        </mesh>
        <mesh position={[0.45, 1.28, 0]} castShadow>
          <boxGeometry args={[0.48, 0.42, 0.38]} />
          <Pbr kind="brass" color="#c99b42" />
        </mesh>
      </group>

      {/* Packed Drayage Crates & Wagon Manifest Tags in East Arcade */}
      <group position={[6.4, 0, 2.6]} name="drayage-crates-1907">
        <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.4, 1.1, 1.6]} />
          <Pbr kind="pierPlanks" color="#785536" />
        </mesh>
        <mesh position={[-0.2, 1.35, 0.2]} rotation={[0, 0.22, 0]} castShadow>
          <boxGeometry args={[0.95, 0.52, 0.95]} />
          <Pbr kind="pierPlanks" color="#87613e" />
        </mesh>
      </group>

      <Zone5b1OceanParlorProps {...sceneProps} />
    </group>
    </PbrScope>
  );
}
