/**
 * Legacy procedural room of this zone (pre-level shell). Not part of the production graph: every
 * zone is hosted by a continuous level, which mounts only the `Props` in ./Zone3aCableTurnaround.tsx.
 */
import { useMemo, type ReactElement } from "react";
import * as THREE from "three";
import type { ZoneSceneProps } from "../types.js";
import {
  InstancedPropBatch,
  PowellHydeTurnaroundHeroRig,
  WharfAtmosphereAndShadows,
  WharfHotspotBeacons,
  WharfPointLightPool,
  type InstanceTransformSpec,
  type WharfPointLightPlacement,
} from "./kit.js";
import { usePbrMaterial, PbrScope } from "../shared/materials.js";
import {
  ZONE_ID,
  ZONE_3A_HOTSPOTS,
} from "./Zone3aCableTurnaround.js";

const POINT_LIGHT_PLACEMENTS: readonly WharfPointLightPlacement[] = [
  {
    lightId: "zone_3a_cable_turnaround_pt_01",
    position: [0, 2.5, 0],
    colorDay: "#ffe5b4",
    colorNight: "#ffb74d",
    intensityDay: 0.9,
    intensityNight: 2.2,
    distance: 5.5,
  },
  {
    lightId: "zone_3a_cable_turnaround_pt_02",
    position: [4.8, 2.4, -1.6],
    colorDay: "#ffdca8",
    colorNight: "#ffa726",
    intensityDay: 0.85,
    intensityNight: 2.0,
    distance: 5.5,
  },
  {
    lightId: "zone_3a_cable_turnaround_pt_03",
    position: [-5.2, 2.2, -2.0],
    colorDay: "#ffe0b2",
    colorNight: "#ffca28",
    intensityDay: 0.75,
    intensityNight: 1.8,
    distance: 5.5,
  },
  {
    lightId: "zone_3a_cable_turnaround_pt_04",
    position: [3.8, 1.6, 4.2],
    colorDay: "#d6e4f0",
    colorNight: "#64b5f6",
    intensityDay: 0.65,
    intensityNight: 1.6,
    distance: 5.5,
  },
  {
    lightId: "zone_3a_cable_turnaround_pt_05",
    position: [-3.6, 2.6, 3.8],
    colorDay: "#ffe8c2",
    colorNight: "#ffb300",
    intensityDay: 0.7,
    intensityNight: 1.75,
    distance: 5.5,
  },
  {
    lightId: "zone_3a_cable_turnaround_pt_06",
    position: [0, 2.8, -5.8],
    colorDay: "#e0f2f1",
    colorNight: "#4dd0e1",
    intensityDay: 0.7,
    intensityNight: 1.65,
    distance: 5.5,
  },
];

export function Zone3aCableTurnaroundScene({
  graphicsTier,
  timeOfDay,
  sleuthMode,
}: ZoneSceneProps): ReactElement {
  const plankCount = graphicsTier === "mobile" ? 36 : graphicsTier === "laptop" ? 48 : 64;
  const cobbleCount = graphicsTier === "mobile" ? 64 : graphicsTier === "laptop" ? 96 : 144;
  const yokeCount = graphicsTier === "mobile" ? 24 : graphicsTier === "laptop" ? 36 : 48;

  const plankMaterial = usePbrMaterial("pierPlanks", { color: "#8a6446" }, graphicsTier);
  const plankBatch = useMemo(() => {
    const sx = graphicsTier === "mobile" ? 3 : graphicsTier === "laptop" ? 4 : 6;
    const sy = graphicsTier === "mobile" ? 2 : graphicsTier === "laptop" ? 3 : 4;
    const sz = graphicsTier === "mobile" ? 5 : graphicsTier === "laptop" ? 8 : 11;
    const geometry = new THREE.BoxGeometry(0.24, 0.08, 8.2, sx, sy, sz);
    const instances: InstanceTransformSpec[] = Array.from({ length: plankCount }, (_, idx) => {
      const angle = (idx / plankCount) * Math.PI;
      return {
        position: [0, 0.11, 0],
        rotation: [0, angle, 0],
      };
    });
    return { geometry, material: plankMaterial, instances };
  }, [graphicsTier, plankCount, plankMaterial]);

  const cobbleMaterial = usePbrMaterial("concrete", { color: "#5a5f66" }, graphicsTier);
  const cobbleBatch = useMemo(() => {
    const sx = graphicsTier === "mobile" ? 4 : graphicsTier === "laptop" ? 5 : 6;
    const sy = graphicsTier === "mobile" ? 2 : graphicsTier === "laptop" ? 3 : 4;
    const sz = graphicsTier === "mobile" ? 3 : graphicsTier === "laptop" ? 5 : 6;
    const geometry = new THREE.BoxGeometry(0.45, 0.08, 0.28, sx, sy, sz);
    const instances: InstanceTransformSpec[] = Array.from({ length: cobbleCount }, (_, idx) => {
      const ring = Math.floor(idx / 24);
      const radius = 5.2 + ring * 0.85;
      const theta = ((idx % 24) / 24) * Math.PI * 2;
      return {
        position: [Math.cos(theta) * radius, 0.02, Math.sin(theta) * radius],
        rotation: [0, -theta, 0],
      };
    });
    return { geometry, material: cobbleMaterial, instances };
  }, [cobbleCount, graphicsTier, cobbleMaterial]);

  const yokeMaterial = usePbrMaterial("wroughtIron", { color: "#3a3f46" }, graphicsTier);
  const yokeBatch = useMemo(() => {
    const radSegs = graphicsTier === "mobile" ? 8 : graphicsTier === "laptop" ? 12 : 16;
    const tubSegs = graphicsTier === "mobile" ? 14 : graphicsTier === "laptop" ? 20 : 28;
    const geometry = new THREE.TorusGeometry(0.32, 0.05, radSegs, tubSegs, Math.PI);
    const instances: InstanceTransformSpec[] = Array.from({ length: yokeCount }, (_, idx) => ({
      position: [0, 0.04, -8.5 + idx * (17.0 / yokeCount)],
      rotation: [Math.PI, 0, 0],
    }));
    return { geometry, material: yokeMaterial, instances };
  }, [graphicsTier, yokeCount, yokeMaterial]);

  return (
    <PbrScope tier={graphicsTier}>
    <group name={ZONE_ID}>
      <WharfAtmosphereAndShadows
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        isOutdoor={true}
        keyLightType="DirectionalLight"
        keyLightPosition={[8.5, 14.0, 6.5]}
        rimSpotPosition={[-7.5, 9.5, -6.0]}
      />

      <WharfPointLightPool
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        placements={POINT_LIGHT_PLACEMENTS}
      />

      <PowellHydeTurnaroundHeroRig graphicsTier={graphicsTier} timeOfDay={timeOfDay} />

      <InstancedPropBatch
        meshId="turntable_timber_planks"
        geometry={plankBatch.geometry}
        material={plankBatch.material}
        instances={plankBatch.instances}
      />
      <InstancedPropBatch
        meshId="cobblestone_setts"
        geometry={cobbleBatch.geometry}
        material={cobbleBatch.material}
        instances={cobbleBatch.instances}
        castShadow={false}
      />
      <InstancedPropBatch
        meshId="cast_iron_track_yokes"
        geometry={yokeBatch.geometry}
        material={yokeBatch.material}
        instances={yokeBatch.instances}
      />

      <WharfHotspotBeacons hotspots={ZONE_3A_HOTSPOTS} sleuthMode={sleuthMode} />
    </group>
    </PbrScope>
  );
}
