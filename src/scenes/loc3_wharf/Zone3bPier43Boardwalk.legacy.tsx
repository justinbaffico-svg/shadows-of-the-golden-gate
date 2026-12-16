/**
 * Legacy procedural room of this zone (pre-level shell). Not part of the production graph: every
 * zone is hosted by a continuous level, which mounts only the `Props` in ./Zone3bPier43Boardwalk.tsx.
 */
import { useMemo, type ReactElement } from "react";
import * as THREE from "three";
import type { ZoneSceneProps } from "../types.js";
import {
  InstancedPropBatch,
  Pier43BoardwalkHeroRig,
  WharfAtmosphereAndShadows,
  WharfHotspotBeacons,
  WharfPointLightPool,
  type InstanceTransformSpec,
  type WharfPointLightPlacement,
} from "./kit.js";
import { usePbrMaterial, PbrScope } from "../shared/materials.js";
import {
  ZONE_ID,
  ZONE_3B_HOTSPOTS,
} from "./Zone3bPier43Boardwalk.js";

const POINT_LIGHT_PLACEMENTS: readonly WharfPointLightPlacement[] = [
  {
    lightId: "zone_3b_pier43_boardwalk_pt_01",
    position: [-5.4, 2.3, -1.2],
    colorDay: "#ffe0b2",
    colorNight: "#ffb74d",
    intensityDay: 0.95,
    intensityNight: 2.3,
    distance: 5.5,
  },
  {
    lightId: "zone_3b_pier43_boardwalk_pt_02",
    position: [5.2, 2.4, -2.0],
    colorDay: "#ffecb3",
    colorNight: "#ffd54f",
    intensityDay: 0.85,
    intensityNight: 2.1,
    distance: 5.5,
  },
  {
    lightId: "zone_3b_pier43_boardwalk_pt_03",
    position: [0, 3.2, -7.2],
    colorDay: "#fff3e0",
    colorNight: "#ff8a65",
    intensityDay: 0.8,
    intensityNight: 2.0,
    distance: 5.5,
  },
  {
    lightId: "zone_3b_pier43_boardwalk_pt_04",
    position: [-4.5, 2.5, -6.4],
    colorDay: "#e0f7fa",
    colorNight: "#4dd0e1",
    intensityDay: 0.7,
    intensityNight: 1.75,
    distance: 5.5,
  },
  {
    lightId: "zone_3b_pier43_boardwalk_pt_05",
    position: [3.2, 2.2, -6.2],
    colorDay: "#fff8e1",
    colorNight: "#ffca28",
    intensityDay: 0.7,
    intensityNight: 1.65,
    distance: 5.5,
  },
  {
    lightId: "zone_3b_pier43_boardwalk_pt_06",
    position: [0, 2.6, 3.8],
    colorDay: "#ffe8c8",
    colorNight: "#ffa726",
    intensityDay: 0.75,
    intensityNight: 1.8,
    distance: 5.5,
  },
];

export function Zone3bPier43BoardwalkScene({
  graphicsTier,
  timeOfDay,
  sleuthMode,
}: ZoneSceneProps): ReactElement {
  const pilingCount = graphicsTier === "mobile" ? 28 : graphicsTier === "laptop" ? 44 : 64;
  const bowlCount = graphicsTier === "mobile" ? 32 : graphicsTier === "laptop" ? 48 : 72;
  const bulbCount = graphicsTier === "mobile" ? 48 : graphicsTier === "laptop" ? 72 : 96;

  const pilingMaterial = usePbrMaterial("varnishedWood", { color: "#5e4e40", roughness: 2.3 }, graphicsTier);
  const pilingBatch = useMemo(() => {
    const radialSegs = graphicsTier === "mobile" ? 14 : graphicsTier === "laptop" ? 20 : 28;
    const heightSegs = graphicsTier === "mobile" ? 4 : graphicsTier === "laptop" ? 8 : 12;
    const geometry = new THREE.CylinderGeometry(0.22, 0.24, 3.2, radialSegs, heightSegs);
    const instances: InstanceTransformSpec[] = Array.from({ length: pilingCount }, (_, idx) => {
      const side = idx % 2 === 0 ? -11.8 : 11.8;
      const zPos = -8.5 + Math.floor(idx / 2) * (17.0 / (pilingCount / 2));
      return {
        position: [side, 0.4, zPos],
      };
    });
    return { geometry, material: pilingMaterial, instances };
  }, [graphicsTier, pilingCount, pilingMaterial]);

  const bowlBatch = useMemo(() => {
    const wSegs = graphicsTier === "mobile" ? 12 : graphicsTier === "laptop" ? 16 : 22;
    const hSegs = graphicsTier === "mobile" ? 10 : graphicsTier === "laptop" ? 14 : 18;
    const geometry = new THREE.SphereGeometry(0.14, wSegs, hSegs);
    const material = new THREE.MeshStandardMaterial({
      color: "#b87a3d",
      roughness: 0.72,
      metalness: 0.04,
    });
    const instances: InstanceTransformSpec[] = Array.from({ length: bowlCount }, (_, idx) => {
      const col = idx % 8;
      const row = Math.floor(idx / 8);
      return {
        position: [-7.1 + col * 0.34, 1.16 + (row % 2) * 0.14, -1.55 + (row % 3) * 0.26],
        scale: [1.0, 0.68, 1.0],
      };
    });
    return { geometry, material, instances };
  }, [bowlCount, graphicsTier]);

  const bulbBatch = useMemo(() => {
    const wSegs = graphicsTier === "mobile" ? 8 : graphicsTier === "laptop" ? 12 : 16;
    const hSegs = graphicsTier === "mobile" ? 8 : graphicsTier === "laptop" ? 10 : 14;
    const geometry = new THREE.SphereGeometry(0.055, wSegs, hSegs);
    const material = new THREE.MeshStandardMaterial({
      color: "#ffe082",
      emissive: "#ffae00",
      emissiveIntensity: timeOfDay === "day" ? 0.45 : 1.35,
      roughness: 0.25,
    });
    const instances: InstanceTransformSpec[] = Array.from({ length: bulbCount }, (_, idx) => {
      const t = idx / bulbCount;
      const xPos = -9.5 + t * 19.0;
      const sag = Math.sin(t * Math.PI * 4) * 0.35;
      return {
        position: [xPos, 3.6 - sag, -3.5 + (idx % 2) * 3.2],
      };
    });
    return { geometry, material, instances };
  }, [bulbCount, graphicsTier, timeOfDay]);

  return (
    <PbrScope tier={graphicsTier}>
    <group name={ZONE_ID}>
      <WharfAtmosphereAndShadows
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        isOutdoor={true}
        keyLightType="DirectionalLight"
        keyLightPosition={[-9.0, 15.0, 5.0]}
        rimSpotPosition={[8.0, 9.5, -7.5]}
      />

      <WharfPointLightPool
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        placements={POINT_LIGHT_PLACEMENTS}
      />

      <Pier43BoardwalkHeroRig graphicsTier={graphicsTier} timeOfDay={timeOfDay} />

      <InstancedPropBatch
        meshId="creosote_pier_pilings"
        geometry={pilingBatch.geometry}
        material={pilingBatch.material}
        instances={pilingBatch.instances}
      />
      <InstancedPropBatch
        meshId="sourdough_bread_bowls"
        geometry={bowlBatch.geometry}
        material={bowlBatch.material}
        instances={bowlBatch.instances}
      />
      <InstancedPropBatch
        meshId="string_light_bulbs"
        geometry={bulbBatch.geometry}
        material={bulbBatch.material}
        instances={bulbBatch.instances}
        castShadow={false}
        receiveShadow={false}
      />

      <WharfHotspotBeacons hotspots={ZONE_3B_HOTSPOTS} sleuthMode={sleuthMode} />
    </group>
    </PbrScope>
  );
}
