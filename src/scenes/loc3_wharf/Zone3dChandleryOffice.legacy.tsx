/**
 * Legacy procedural room of this zone (pre-level shell). Not part of the production graph: every
 * zone is hosted by a continuous level, which mounts only the `Props` in ./Zone3dChandleryOffice.tsx.
 */
import { useMemo, type ReactElement } from "react";
import * as THREE from "three";
import type { ZoneSceneProps } from "../types.js";
import {
  ChandleryOfficeHeroRig,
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
  ZONE_3D_HOTSPOTS,
} from "./Zone3dChandleryOffice.js";

const POINT_LIGHT_PLACEMENTS: readonly WharfPointLightPlacement[] = [
  {
    lightId: "zone_3d_chandlery_office_pt_01",
    position: [0, 2.2, -1.2],
    colorDay: "#80deea",
    colorNight: "#26c6da",
    intensityDay: 1.15,
    intensityNight: 1.85,
    distance: 5.5,
  },
  {
    lightId: "zone_3d_chandlery_office_pt_02",
    position: [2.2, 2.3, -5.4],
    colorDay: "#ffe082",
    colorNight: "#ffb74d",
    intensityDay: 1.1,
    intensityNight: 1.7,
    distance: 5.5,
  },
  {
    lightId: "zone_3d_chandlery_office_pt_03",
    position: [-3.4, 2.2, -3.2],
    colorDay: "#ffd54f",
    colorNight: "#ffa726",
    intensityDay: 0.95,
    intensityNight: 1.5,
    distance: 5.5,
  },
  {
    lightId: "zone_3d_chandlery_office_pt_04",
    position: [3.4, 1.8, 2.6],
    colorDay: "#ffcc80",
    colorNight: "#ff8a65",
    intensityDay: 0.85,
    intensityNight: 1.45,
    distance: 5.5,
  },
  {
    lightId: "zone_3d_chandlery_office_pt_05",
    position: [-3.2, 2.3, 2.8],
    colorDay: "#ffe0b2",
    colorNight: "#ffca28",
    intensityDay: 0.85,
    intensityNight: 1.4,
    distance: 5.5,
  },
  {
    lightId: "zone_3d_chandlery_office_pt_06",
    position: [0, 2.5, 4.6],
    colorDay: "#fff3e0",
    colorNight: "#ffb300",
    intensityDay: 0.8,
    intensityNight: 1.35,
    distance: 5.5,
  },
];

export function Zone3dChandleryOfficeScene({
  graphicsTier,
  timeOfDay,
  sleuthMode,
}: ZoneSceneProps): ReactElement {
  const tubeCount = graphicsTier === "mobile" ? 32 : graphicsTier === "laptop" ? 48 : 64;
  const cleatCount = graphicsTier === "mobile" ? 24 : graphicsTier === "laptop" ? 36 : 48;
  const hawserCount = graphicsTier === "mobile" ? 18 : graphicsTier === "laptop" ? 28 : 36;

  const chartTubeBatch = useMemo(() => {
    const radSegs = graphicsTier === "mobile" ? 12 : graphicsTier === "laptop" ? 16 : 22;
    const hSegs = graphicsTier === "mobile" ? 3 : graphicsTier === "laptop" ? 5 : 8;
    const geometry = new THREE.CylinderGeometry(0.055, 0.055, 0.85, radSegs, hSegs);
    const material = new THREE.MeshStandardMaterial({
      color: "#d4c39a",
      roughness: 0.65,
      metalness: 0.08,
    });
    const instances: InstanceTransformSpec[] = Array.from({ length: tubeCount }, (_, idx) => {
      const col = idx % 8;
      const row = Math.floor(idx / 8);
      return {
        position: [-4.8 + col * 0.22, 0.65 + row * 0.22, -6.35],
        rotation: [Math.PI / 2, 0, 0],
      };
    });
    return { geometry, material, instances };
  }, [graphicsTier, tubeCount]);

  const cleatMaterial = usePbrMaterial("brass", { color: "#c9a23f" }, graphicsTier);
  const cleatBatch = useMemo(() => {
    const radSegs = graphicsTier === "mobile" ? 12 : graphicsTier === "laptop" ? 16 : 22;
    const hSegs = graphicsTier === "mobile" ? 4 : graphicsTier === "laptop" ? 6 : 9;
    const geometry = new THREE.CylinderGeometry(0.03, 0.05, 0.28, radSegs, hSegs);
    const instances: InstanceTransformSpec[] = Array.from({ length: cleatCount }, (_, idx) => {
      const side = idx % 2 === 0 ? -6.2 : 6.2;
      const zPos = -5.2 + Math.floor(idx / 2) * (10.4 / (cleatCount / 2));
      return {
        position: [side, 1.55, zPos],
        rotation: [0, 0, Math.PI / 2],
      };
    });
    return { geometry, material: cleatMaterial, instances };
  }, [cleatCount, graphicsTier, cleatMaterial]);

  const hawserBatch = useMemo(() => {
    const radSegs = graphicsTier === "mobile" ? 10 : graphicsTier === "laptop" ? 14 : 18;
    const tubSegs = graphicsTier === "mobile" ? 18 : graphicsTier === "laptop" ? 24 : 32;
    const geometry = new THREE.TorusGeometry(0.28, 0.075, radSegs, tubSegs);
    const material = new THREE.MeshStandardMaterial({
      color: "#9e8256",
      roughness: 0.88,
      metalness: 0.04,
    });
    const instances: InstanceTransformSpec[] = Array.from({ length: hawserCount }, (_, idx) => {
      const stack = idx % 3;
      const groupIdx = Math.floor(idx / 3);
      return {
        position: [4.8 - (groupIdx % 3) * 0.78, 0.08 + stack * 0.13, -3.8 + Math.floor(groupIdx / 3) * 1.2],
        rotation: [Math.PI / 2, 0, idx * 0.4],
      };
    });
    return { geometry, material, instances };
  }, [graphicsTier, hawserCount]);

  return (
    <PbrScope tier={graphicsTier}>
    <group name={ZONE_ID}>
      <WharfAtmosphereAndShadows
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        isOutdoor={false}
        keyLightType="SpotLight"
        keyLightPosition={[0, 3.8, 1.2]}
        rimSpotPosition={[3.2, 3.6, -4.5]}
      />

      <WharfPointLightPool
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        placements={POINT_LIGHT_PLACEMENTS}
      />

      <ChandleryOfficeHeroRig graphicsTier={graphicsTier} timeOfDay={timeOfDay} />

      <InstancedPropBatch
        meshId="nautical_chart_tubes"
        geometry={chartTubeBatch.geometry}
        material={chartTubeBatch.material}
        instances={chartTubeBatch.instances}
      />
      <InstancedPropBatch
        meshId="brass_cleat_hooks"
        geometry={cleatBatch.geometry}
        material={cleatBatch.material}
        instances={cleatBatch.instances}
      />
      <InstancedPropBatch
        meshId="coiled_hemp_hawsers"
        geometry={hawserBatch.geometry}
        material={hawserBatch.material}
        instances={hawserBatch.instances}
      />

      <WharfHotspotBeacons hotspots={ZONE_3D_HOTSPOTS} sleuthMode={sleuthMode} />
    </group>
    </PbrScope>
  );
}
