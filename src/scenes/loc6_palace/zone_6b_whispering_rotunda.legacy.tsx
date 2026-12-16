/**
 * Legacy procedural room of this zone (pre-level shell). Not part of the production graph: every
 * zone is hosted by a continuous level, which mounts only the `Props` in ./zone_6b_whispering_rotunda.tsx.
 */
import "@react-three/fiber";
import type { ZoneSceneProps } from "../types.js";
import {
  InstancedAcousticDishes,
  InstancedCorinthianColumns,
  InstancedRotundaDomeCoffers,
  InstancedUrnPedestals,
  PALACE_PALETTE,
  PalaceArchitecturalFriezeDetail,
  PalaceAtmosphereAndFog,
  type PalaceLightNodeSpec,
  PalacePointLightPool,
  PalaceShadowCasterRig,
  type InstanceTransform,
} from "./kit.js";
import * as THREE from "three";
import { Pbr, PbrScope } from "../shared/materials.js";
import { WaterSurface, waterPresetForTimeOfDay } from "../shared/water.js";
import {
  ZONE_ID,
  ZONE_6B_GPU_DESCRIPTOR,
} from "./zone_6b_whispering_rotunda.js";

const ROTUNDA_POINT_LIGHTS: readonly PalaceLightNodeSpec[] = [
  {
    lightId: "zone_6b_whispering_rotunda_pt_01",
    position: [0.0, 3.2, 0.0],
    color: PALACE_PALETTE.scintillatorAmber,
    intensity: 2.3,
    distance: 5.5,
  },
  {
    lightId: "zone_6b_whispering_rotunda_pt_02",
    position: [0.0, 2.6, -7.8],
    color: PALACE_PALETTE.scintillatorTerraCotta,
    intensity: 2.0,
    distance: 5.5,
  },
  {
    lightId: "zone_6b_whispering_rotunda_pt_03",
    position: [6.2, 2.6, -6.2],
    color: PALACE_PALETTE.scintillatorIvory,
    intensity: 1.9,
    distance: 5.5,
  },
  {
    lightId: "zone_6b_whispering_rotunda_pt_04",
    position: [-6.2, 2.6, -6.2],
    color: PALACE_PALETTE.scintillatorIvory,
    intensity: 1.9,
    distance: 5.5,
  },
  {
    lightId: "zone_6b_whispering_rotunda_pt_05",
    position: [6.2, 2.5, 6.2],
    color: PALACE_PALETTE.lidarCyan,
    intensity: 1.8,
    distance: 5.5,
  },
  {
    lightId: "zone_6b_whispering_rotunda_pt_06",
    position: [-6.2, 2.5, 6.2],
    color: PALACE_PALETTE.scintillatorViolet,
    intensity: 1.8,
    distance: 5.5,
  },
];

const DOME_COFFER_TRANSFORMS: readonly InstanceTransform[] = Array.from(
  { length: 96 },
  (_, idx) => {
    const ring = Math.floor(idx / 16);
    const seg = idx % 16;
    const angle = (seg / 16) * Math.PI * 2;
    const ringRadius = 9.2 - ring * 1.25;
    const yHeight = 11.4 + ring * 0.92;
    return {
      position: [
        Number((Math.cos(angle) * ringRadius).toFixed(3)),
        Number(yHeight.toFixed(3)),
        Number((Math.sin(angle) * ringRadius).toFixed(3)),
      ],
      rotation: [0.28 + ring * 0.12, -angle, 0],
      scale: [1 - ring * 0.08, 1, 1 - ring * 0.08],
    };
  },
);

const WEEPING_MAIDEN_PLINTH_TRANSFORMS: readonly InstanceTransform[] =
  Array.from({ length: 8 }, (_, idx) => {
    const angle = (idx / 8) * Math.PI * 2;
    const radius = 8.8;
    const facesInward = idx % 2 === 0;
    return {
      position: [
        Number((Math.sin(angle) * radius).toFixed(3)),
        1.25,
        Number((-Math.cos(angle) * radius).toFixed(3)),
      ],
      rotation: [0, facesInward ? -angle + Math.PI : -angle, 0],
      scale: [1.1, 1.15, 1.1],
    };
  });

const ROTUNDA_COLUMN_TRANSFORMS: readonly InstanceTransform[] = Array.from(
  { length: 16 },
  (_, idx) => {
    const pierIdx = Math.floor(idx / 2);
    const pairOffset = idx % 2 === 0 ? -0.09 : 0.09;
    const angle = (pierIdx / 8) * Math.PI * 2 + pairOffset;
    const radius = 10.2;
    return {
      position: [
        Number((Math.sin(angle) * radius).toFixed(3)),
        4.8,
        Number((-Math.cos(angle) * radius).toFixed(3)),
      ],
      rotation: [0, -angle, 0],
      scale: [1.05, 1.05, 1.05],
    };
  },
);

const ACOUSTIC_DISH_TRANSFORMS: readonly InstanceTransform[] = Array.from(
  { length: 8 },
  (_, idx) => {
    const angle = (idx / 8) * Math.PI * 2;
    const radius = 8.4;
    return {
      position: [
        Number((Math.sin(angle) * radius).toFixed(3)),
        2.55,
        Number((-Math.cos(angle) * radius).toFixed(3)),
      ],
      rotation: [Math.PI * 0.35, -angle, 0],
      scale: [1, 1, 1],
    };
  },
);

export function Zone6BWhisperingRotundaScene({
  graphicsTier,
  timeOfDay,
}: ZoneSceneProps) {
  const tierGpu = ZONE_6B_GPU_DESCRIPTOR[graphicsTier];
  const cofferCount =
    tierGpu.instancedMeshes.find(
      (m) => m.meshId === "octagonal_coffered_dome_rosettes",
    )?.instanceCount ?? 32;
  const plinthCount =
    tierGpu.instancedMeshes.find(
      (m) => m.meshId === "weeping_maiden_colonnade_plinths",
    )?.instanceCount ?? 8;
  const columnCount =
    tierGpu.instancedMeshes.find(
      (m) => m.meshId === "rotunda_corinthian_columns",
    )?.instanceCount ?? 16;
  const dishCount =
    tierGpu.instancedMeshes.find((m) => m.meshId === "bronze_acoustic_dishes")
      ?.instanceCount ?? 8;

  return (
    <PbrScope tier={graphicsTier}>
    <group name="zone_6b_whispering_rotunda_root">
      <PalaceAtmosphereAndFog
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        isOutdoor={true}
      />

      <PalaceShadowCasterRig
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        zonePrefix={ZONE_ID}
        mode="outdoor_dual"
        keyPosition={[10, 19, 8]}
        rimPosition={[-9, 14, -7]}
      />

      <PalacePointLightPool
        graphicsTier={graphicsTier}
        lights={ROTUNDA_POINT_LIGHTS}
        tierCaps={{ mobile: 2, laptop: 4, ultra: 6 }}
        timeOfDay={timeOfDay}
      />

      <PalaceArchitecturalFriezeDetail
        graphicsTier={graphicsTier}
        radius={10.4}
        heightY={9.5}
      />

      {/* Instanced Octagonal Coffered Dome, Plinths, Columns & Acoustic Dishes */}
      <InstancedRotundaDomeCoffers
        meshId="octagonal_coffered_dome_rosettes"
        transforms={DOME_COFFER_TRANSFORMS}
        instanceCount={cofferCount}
      />
      <InstancedUrnPedestals
        meshId="weeping_maiden_colonnade_plinths"
        transforms={WEEPING_MAIDEN_PLINTH_TRANSFORMS}
        instanceCount={plinthCount}
      />
      <InstancedCorinthianColumns
        meshId="rotunda_corinthian_columns"
        transforms={ROTUNDA_COLUMN_TRANSFORMS}
        instanceCount={columnCount}
      />
      <InstancedAcousticDishes
        meshId="bronze_acoustic_dishes"
        transforms={ACOUSTIC_DISH_TRANSFORMS}
        instanceCount={dishCount}
      />

      {/* Octagonal Travertine Rotunda Floor & Parabolic Acoustic Inlay */}
      <mesh
        name="rotunda_octagonal_pavement"
        position={[0, -0.1, 0]}
        receiveShadow={true}
      >
        <cylinderGeometry args={[11.2, 11.6, 0.24, 8]} />
        <Pbr kind="plaster" color={PALACE_PALETTE.travertineBase} />
      </mesh>

      {/* Soaring Octagonal Greco-Roman Dome Shell */}
      <group name="whispering_rotunda_dome_shell" position={[0, 9.8, 0]}>
        <mesh castShadow={true} receiveShadow={true}>
          <cylinderGeometry args={[10.4, 10.8, 2.2, 8, 1, true]} />
          <Pbr kind="plaster" color={PALACE_PALETTE.travertineWarm} />
        </mesh>
        <mesh position={[0, 1.1, 0]} receiveShadow={true}>
          <sphereGeometry
            args={[10.3, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.48]}
          />
          <Pbr kind="plaster" color={PALACE_PALETTE.cofferedDomeStone} side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* Central Monumental Urn Pedestal & Hidden Sub-Plinth Sliding Hatch */}
      <group name="prop-travertine_urn_pedestal" userData={{ required: "story" }} position={[0, 0, 0]}>
        <mesh position={[0, 0.95, 0]} castShadow={true} receiveShadow={true}>
          <cylinderGeometry args={[1.18, 1.32, 1.9, 16]} />
          <Pbr kind="plaster" color={PALACE_PALETTE.travertinePlinth} />
        </mesh>
        <mesh position={[0, 2.35, 0]} castShadow={true} receiveShadow={true}>
          <sphereGeometry args={[0.92, 18, 14]} />
          <Pbr kind="brass" color="#7a5e3a" />
        </mesh>
        {/* Sliding Seam & Sub-Plinth Steps Reveal */}
        <mesh position={[0, 0.04, -0.55]} receiveShadow={true}>
          <boxGeometry args={[1.45, 0.08, 1.45]} />
          <Pbr kind="brass" color={PALACE_PALETTE.polishedBrass1915} />
        </mesh>
      </group>

      {/* Bordering Mirror Lagoon Water Reflection Strip */}
      <WaterSurface
        tier={graphicsTier}
        preset={waterPresetForTimeOfDay(timeOfDay)}
        position={[0, -0.32, 14.2]}
        size={[28, 8]}
      />
    </group>
    </PbrScope>
  );
}
