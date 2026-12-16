/**
 * Legacy procedural room of this zone (pre-level shell). Not part of the production graph: every
 * zone is hosted by a continuous level, which mounts only the `Props` in ./Zone3cPennyArcade.tsx.
 */
import { useMemo, type ReactElement } from "react";
import * as THREE from "three";
import type { ZoneSceneProps } from "../types.js";
import {
  InstancedPropBatch,
  PennyArcadeOracleHeroRig,
  WharfAtmosphereAndShadows,
  WharfHotspotBeacons,
  WharfPointLightPool,
  type InstanceTransformSpec,
  type WharfPointLightPlacement,
} from "./kit.js";
import { usePbrMaterial, PbrScope } from "../shared/materials.js";
import {
  ZONE_ID,
  ZONE_3C_HOTSPOTS,
} from "./Zone3cPennyArcade.js";

const POINT_LIGHT_PLACEMENTS: readonly WharfPointLightPlacement[] = [
  {
    lightId: "zone_3c_penny_arcade_pt_01",
    position: [0, 2.7, -2.6],
    colorDay: "#ffca7a",
    colorNight: "#ff9800",
    intensityDay: 1.35,
    intensityNight: 1.95,
    distance: 5.5,
  },
  {
    lightId: "zone_3c_penny_arcade_pt_02",
    position: [-4.4, 2.5, -2.2],
    colorDay: "#ffd180",
    colorNight: "#ffb74d",
    intensityDay: 1.15,
    intensityNight: 1.7,
    distance: 5.5,
  },
  {
    lightId: "zone_3c_penny_arcade_pt_03",
    position: [4.4, 2.5, -1.8],
    colorDay: "#ffe082",
    colorNight: "#ffca28",
    intensityDay: 1.15,
    intensityNight: 1.7,
    distance: 5.5,
  },
  {
    lightId: "zone_3c_penny_arcade_pt_04",
    position: [-4.2, 2.4, 2.8],
    colorDay: "#ffcc80",
    colorNight: "#ffa726",
    intensityDay: 1.0,
    intensityNight: 1.5,
    distance: 5.5,
  },
  {
    lightId: "zone_3c_penny_arcade_pt_05",
    position: [4.2, 2.4, 2.8],
    colorDay: "#ffd54f",
    colorNight: "#ffb300",
    intensityDay: 1.0,
    intensityNight: 1.5,
    distance: 5.5,
  },
  {
    lightId: "zone_3c_penny_arcade_pt_06",
    position: [0, 2.6, 4.8],
    colorDay: "#ffe0b2",
    colorNight: "#ff8f00",
    intensityDay: 0.95,
    intensityNight: 1.45,
    distance: 5.5,
  },
];

export function Zone3cPennyArcadeScene({
  graphicsTier,
  timeOfDay,
  sleuthMode,
}: ZoneSceneProps): ReactElement {
  const cabinetCount = graphicsTier === "mobile" ? 16 : graphicsTier === "laptop" ? 24 : 32;
  const bulbCount = graphicsTier === "mobile" ? 48 : graphicsTier === "laptop" ? 72 : 112;

  const cabinetMaterial = usePbrMaterial("varnishedWood", { color: "#542216" }, graphicsTier);
  const cabinetBatch = useMemo(() => {
    const sx = graphicsTier === "mobile" ? 4 : graphicsTier === "laptop" ? 6 : 8;
    const sy = graphicsTier === "mobile" ? 8 : graphicsTier === "laptop" ? 12 : 16;
    const sz = graphicsTier === "mobile" ? 4 : graphicsTier === "laptop" ? 6 : 8;
    const geometry = new THREE.BoxGeometry(0.86, 1.95, 0.78, sx, sy, sz);
    const instances: InstanceTransformSpec[] = Array.from({ length: cabinetCount }, (_, idx) => {
      const side = idx % 2 === 0 ? -6.4 : 6.4;
      const row = Math.floor(idx / 2);
      const zPos = -5.8 + row * (11.6 / (cabinetCount / 2));
      return {
        position: [side, 0.98, zPos],
        rotation: [0, side < 0 ? Math.PI / 2 : -Math.PI / 2, 0],
      };
    });
    return { geometry, material: cabinetMaterial, instances };
  }, [cabinetCount, graphicsTier, cabinetMaterial]);

  const bulbBatch = useMemo(() => {
    const wSegs = graphicsTier === "mobile" ? 8 : graphicsTier === "laptop" ? 10 : 14;
    const hSegs = graphicsTier === "mobile" ? 8 : graphicsTier === "laptop" ? 10 : 12;
    const geometry = new THREE.SphereGeometry(0.048, wSegs, hSegs);
    const material = new THREE.MeshStandardMaterial({
      color: "#ffe082",
      emissive: "#ffb300",
      emissiveIntensity: 1.2,
      roughness: 0.2,
    });
    const instances: InstanceTransformSpec[] = Array.from({ length: bulbCount }, (_, idx) => {
      const side = idx % 2 === 0 ? -5.9 : 5.9;
      const zPos = -6.2 + Math.floor(idx / 2) * (12.4 / (bulbCount / 2));
      return {
        position: [side, 2.35, zPos],
      };
    });
    return { geometry, material, instances };
  }, [bulbCount, graphicsTier]);

  const coinSlotMaterial = usePbrMaterial("brass", { color: "#d4af37" }, graphicsTier);
  const coinSlotBatch = useMemo(() => {
    const sx = graphicsTier === "mobile" ? 3 : graphicsTier === "laptop" ? 5 : 6;
    const sy = graphicsTier === "mobile" ? 4 : graphicsTier === "laptop" ? 6 : 8;
    const sz = graphicsTier === "mobile" ? 2 : graphicsTier === "laptop" ? 3 : 4;
    const geometry = new THREE.BoxGeometry(0.14, 0.18, 0.06, sx, sy, sz);
    const instances: InstanceTransformSpec[] = Array.from({ length: cabinetCount }, (_, idx) => {
      const side = idx % 2 === 0 ? -5.95 : 5.95;
      const row = Math.floor(idx / 2);
      const zPos = -5.8 + row * (11.6 / (cabinetCount / 2));
      return {
        position: [side, 1.12, zPos],
        rotation: [0, side < 0 ? Math.PI / 2 : -Math.PI / 2, 0],
      };
    });
    return { geometry, material: coinSlotMaterial, instances };
  }, [cabinetCount, graphicsTier, coinSlotMaterial]);

  return (
    <PbrScope tier={graphicsTier}>
    <group name={ZONE_ID}>
      <WharfAtmosphereAndShadows
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        isOutdoor={false}
        keyLightType="SpotLight"
        keyLightPosition={[0, 4.3, 1.5]}
        rimSpotPosition={[-4.5, 4.0, -3.5]}
      />

      <WharfPointLightPool
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        placements={POINT_LIGHT_PLACEMENTS}
      />

      <PennyArcadeOracleHeroRig graphicsTier={graphicsTier} timeOfDay={timeOfDay} />

      <InstancedPropBatch
        meshId="mahogany_penny_arcade_cabinets"
        geometry={cabinetBatch.geometry}
        material={cabinetBatch.material}
        instances={cabinetBatch.instances}
      />
      <InstancedPropBatch
        meshId="marquee_incandescent_bulbs"
        geometry={bulbBatch.geometry}
        material={bulbBatch.material}
        instances={bulbBatch.instances}
        castShadow={false}
        receiveShadow={false}
      />
      <InstancedPropBatch
        meshId="brass_coin_slots"
        geometry={coinSlotBatch.geometry}
        material={coinSlotBatch.material}
        instances={coinSlotBatch.instances}
      />

      <WharfHotspotBeacons hotspots={ZONE_3C_HOTSPOTS} sleuthMode={sleuthMode} />
    </group>
    </PbrScope>
  );
}
