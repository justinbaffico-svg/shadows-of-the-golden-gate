/**
 * Legacy procedural room of this zone (pre-level shell). Not part of the production graph: every
 * zone is hosted by a continuous level, which mounts only the `Props` in ./Zone3eCableSheaveVault.tsx.
 */
import { useMemo, type ReactElement } from "react";
import * as THREE from "three";
import type { ZoneSceneProps } from "../types.js";
import {
  CableSheaveVaultHeroRig,
  InstancedPropBatch,
  WharfAtmosphereAndShadows,
  WharfHotspotBeacons,
  WharfPointLightPool,
  type InstanceTransformSpec,
  type WharfPointLightPlacement,
} from "./kit.js";
import { usePbrMaterial, PbrScope } from "../shared/materials.js";
import {
  ZONE_ID,
  ZONE_3E_HOTSPOTS,
} from "./Zone3eCableSheaveVault.js";

const POINT_LIGHT_PLACEMENTS: readonly WharfPointLightPlacement[] = [
  {
    lightId: "zone_3e_cable_sheave_vault_pt_01",
    position: [-2.6, 2.4, -2.2],
    colorDay: "#ffb74d",
    colorNight: "#ffa726",
    intensityDay: 1.45,
    intensityNight: 1.85,
    distance: 5.5,
  },
  {
    lightId: "zone_3e_cable_sheave_vault_pt_02",
    position: [2.2, 2.4, -2.2],
    colorDay: "#ffcc80",
    colorNight: "#ffb300",
    intensityDay: 1.4,
    intensityNight: 1.8,
    distance: 5.5,
  },
  {
    lightId: "zone_3e_cable_sheave_vault_pt_03",
    position: [-5.6, 2.1, -1.8],
    colorDay: "#4dd0e1",
    colorNight: "#00e5ff",
    intensityDay: 1.25,
    intensityNight: 1.75,
    distance: 5.5,
  },
  {
    lightId: "zone_3e_cable_sheave_vault_pt_04",
    position: [3.6, 1.9, 4.8],
    colorDay: "#81c784",
    colorNight: "#2ecc71",
    intensityDay: 1.15,
    intensityNight: 1.65,
    distance: 5.5,
  },
  {
    lightId: "zone_3e_cable_sheave_vault_pt_05",
    position: [-1.8, 2.5, -5.8],
    colorDay: "#ffe082",
    colorNight: "#ffca28",
    intensityDay: 1.05,
    intensityNight: 1.5,
    distance: 5.5,
  },
  {
    lightId: "zone_3e_cable_sheave_vault_pt_06",
    position: [5.0, 2.2, 2.6],
    colorDay: "#ffcc80",
    colorNight: "#ff8a65",
    intensityDay: 1.0,
    intensityNight: 1.45,
    distance: 5.5,
  },
];

export function Zone3eCableSheaveVaultScene({
  graphicsTier,
  timeOfDay,
  sleuthMode,
}: ZoneSceneProps): ReactElement {
  const pulleyCount = graphicsTier === "mobile" ? 16 : graphicsTier === "laptop" ? 24 : 32;
  const standoffCount = graphicsTier === "mobile" ? 32 : graphicsTier === "laptop" ? 48 : 64;
  const blockCount = graphicsTier === "mobile" ? 64 : graphicsTier === "laptop" ? 96 : 144;

  const pulleyMaterial = usePbrMaterial("wroughtIron", { color: "#5a626b" }, graphicsTier);
  const pulleyBatch = useMemo(() => {
    const radSegs = graphicsTier === "mobile" ? 18 : graphicsTier === "laptop" ? 28 : 40;
    const hSegs = graphicsTier === "mobile" ? 4 : graphicsTier === "laptop" ? 6 : 10;
    const geometry = new THREE.CylinderGeometry(0.32, 0.32, 0.14, radSegs, hSegs);
    const instances: InstanceTransformSpec[] = Array.from({ length: pulleyCount }, (_, idx) => {
      const row = Math.floor(idx / 8);
      const col = idx % 8;
      return {
        position: [4.6 + (row % 2) * 0.75, 0.65 + (row >> 1) * 0.65, -4.8 + col * 1.15],
        rotation: [0, 0, Math.PI / 2],
      };
    });
    return { geometry, material: pulleyMaterial, instances };
  }, [graphicsTier, pulleyCount, pulleyMaterial]);

  const standoffBatch = useMemo(() => {
    const radSegs = graphicsTier === "mobile" ? 12 : graphicsTier === "laptop" ? 18 : 24;
    const hSegs = graphicsTier === "mobile" ? 4 : graphicsTier === "laptop" ? 6 : 8;
    const geometry = new THREE.CylinderGeometry(0.055, 0.075, 0.22, radSegs, hSegs);
    const material = new THREE.MeshStandardMaterial({
      color: "#e8ecef",
      roughness: 0.22,
      metalness: 0.12,
    });
    const instances: InstanceTransformSpec[] = Array.from({ length: standoffCount }, (_, idx) => {
      const row = Math.floor(idx / 8);
      const col = idx % 8;
      return {
        position: [-5.72, 0.75 + row * 0.35, -3.1 + col * 0.38],
        rotation: [0, 0, Math.PI / 2],
      };
    });
    return { geometry, material, instances };
  }, [graphicsTier, standoffCount]);

  const graniteMaterial = usePbrMaterial("concrete", { color: "#4a4f55" }, graphicsTier);
  const graniteBatch = useMemo(() => {
    const sx = graphicsTier === "mobile" ? 4 : graphicsTier === "laptop" ? 5 : 7;
    const sy = graphicsTier === "mobile" ? 3 : graphicsTier === "laptop" ? 4 : 5;
    const sz = graphicsTier === "mobile" ? 2 : graphicsTier === "laptop" ? 3 : 4;
    const geometry = new THREE.BoxGeometry(0.95, 0.48, 0.42, sx, sy, sz);
    const instances: InstanceTransformSpec[] = Array.from({ length: blockCount }, (_, idx) => {
      const wall = idx % 2 === 0 ? -8.4 : 8.4;
      const tier = Math.floor(idx / 2) % 6;
      const col = Math.floor(idx / 12);
      return {
        position: [wall, 0.28 + tier * 0.52, -6.8 + col * 1.05 + (tier % 2) * 0.45],
        rotation: [0, Math.PI / 2, 0],
      };
    });
    return { geometry, material: graniteMaterial, instances };
  }, [blockCount, graphicsTier, graniteMaterial]);

  return (
    <PbrScope tier={graphicsTier}>
    <group name={ZONE_ID}>
      <WharfAtmosphereAndShadows
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        isOutdoor={false}
        keyLightType="SpotLight"
        keyLightPosition={[0, 4.2, -1.8]}
        rimSpotPosition={[3.6, 3.8, 4.6]}
      />

      <WharfPointLightPool
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        placements={POINT_LIGHT_PLACEMENTS}
      />

      <CableSheaveVaultHeroRig graphicsTier={graphicsTier} timeOfDay={timeOfDay} />

      <InstancedPropBatch
        meshId="idler_pulley_sheaves"
        geometry={pulleyBatch.geometry}
        material={pulleyBatch.material}
        instances={pulleyBatch.instances}
      />
      <InstancedPropBatch
        meshId="600v_porcelain_busbar_standoffs"
        geometry={standoffBatch.geometry}
        material={standoffBatch.material}
        instances={standoffBatch.instances}
      />
      <InstancedPropBatch
        meshId="granite_vault_blocks"
        geometry={graniteBatch.geometry}
        material={graniteBatch.material}
        instances={graniteBatch.instances}
        castShadow={false}
      />

      <WharfHotspotBeacons hotspots={ZONE_3E_HOTSPOTS} sleuthMode={sleuthMode} />
    </group>
    </PbrScope>
  );
}
