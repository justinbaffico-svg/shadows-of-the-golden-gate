/**
 * Legacy procedural room of this zone (pre-level shell). Not part of the production graph: every
 * zone is hosted by a continuous level, which mounts only the `Props` in ./zone_1d_cellar_workshop.tsx.
 */
import { Pbr, PbrScope } from "../shared/materials.js";
import type { ZoneSceneProps } from "../types.js";
import {
  InstancedPorcelainInsulators,
  InstancedSeismicBrickPiers,
  VictorianAtmosphere,
  VictorianPointLightPool,
  type VictorianPointLightSpec,
  VictorianRoomShell,
  type VictorianShadowSpotSpec,
} from "./kit.js";
import {
  SORTING_BENCH_POSITION,
  Zone1dCellarWorkshopProps,
} from "./zone_1d_cellar_workshop.js";

const CELLAR_POINT_LIGHTS: readonly VictorianPointLightSpec[] = [
  {
    lightId: "zone_1d_cellar_workshop_pt_01",
    position: [-1.8, 1.95, -0.5],
    colorDay: "#f59e0b",
    colorNight: "#fbbf24",
    intensityDay: 1.05,
    intensityNight: 1.45,
  },
  {
    lightId: "zone_1d_cellar_workshop_pt_02",
    position: [2.8, 1.85, -1.6],
    colorDay: "#fb923c",
    colorNight: "#f97316",
    intensityDay: 0.95,
    intensityNight: 1.35,
  },
  {
    lightId: "zone_1d_cellar_workshop_pt_03",
    position: [-2.9, 2.0, -2.7],
    colorDay: "#fcd34d",
    colorNight: "#f59e0b",
    intensityDay: 0.85,
    intensityNight: 1.2,
  },
  {
    lightId: "zone_1d_cellar_workshop_pt_04",
    position: [0.0, 2.35, 0.2],
    colorDay: "#fde68a",
    colorNight: "#fbbf24",
    intensityDay: 0.9,
    intensityNight: 1.25,
  },
  {
    lightId: "zone_1d_cellar_workshop_pt_05",
    position: [2.4, 1.95, 2.4],
    colorDay: "#93c5fd",
    colorNight: "#60a5fa",
    intensityDay: 0.75,
    intensityNight: 1.05,
  },
  {
    lightId: "zone_1d_cellar_workshop_pt_06",
    position: [0.0, 2.15, 3.1],
    colorDay: "#fed7aa",
    colorNight: "#fb923c",
    intensityDay: 0.8,
    intensityNight: 1.1,
  },
];

const CELLAR_SHADOW_SPOTS: readonly VictorianShadowSpotSpec[] = [
  {
    lightId: "zone_1d_cellar_workshop_key_light_01",
    position: [-0.8, 2.9, -1.2],
    targetPosition: [-1.8, 0.7, -0.5],
    colorDay: "#fde68a",
    colorNight: "#f59e0b",
    intensityDay: 1.95,
    intensityNight: 1.65,
    enabledOnTiers: ["laptop", "ultra"],
  },
  {
    lightId: "zone_1d_cellar_workshop_rim_spot_02",
    position: [2.5, 2.8, 0.5],
    targetPosition: [3.1, 1.2, -1.6],
    colorDay: "#93c5fd",
    colorNight: "#38bdf8",
    intensityDay: 1.25,
    intensityNight: 1.45,
    enabledOnTiers: ["ultra"],
  },
];

export function Zone1dCellarWorkshopScene(props: ZoneSceneProps) {
  const { graphicsTier, timeOfDay } = props;
  const isNight = timeOfDay !== "day";
  return (
    <PbrScope tier={graphicsTier}>
    <group name="zone_1d_cellar_workshop_root">
      <VictorianAtmosphere
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        fogDensityDay={0.028}
        fogDensityNight={0.04}
        bounceScale={isNight ? 1.15 : 1.55}
        shadowSpots={CELLAR_SHADOW_SPOTS}
      />
      <VictorianPointLightPool
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        lights={CELLAR_POINT_LIGHTS}
      />

      <VictorianRoomShell
        width={9}
        depth={8.2}
        height={3.1}
        timeOfDay={timeOfDay}
        graphicsTier={graphicsTier}
        wallColor="#c9b8a8"
        floorColor="#4a3e35"
        wainscotColor="#4a3626"
        wallSurface="redBrick"
        floorSurface="concrete"
      />

      {/* Instanced Brick Seismic Piers & Overhead Porcelain Knob-and-Tube Insulators */}
      <InstancedSeismicBrickPiers instanceCount={60} />
      <InstancedPorcelainInsulators instanceCount={28} />

      {/* Backlit Stained-Glass Transom Sorting Workbench */}
      <group name="cellar-stained-glass-workbench" position={SORTING_BENCH_POSITION}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.65, 0.92, 1.95]} />
          <Pbr kind="varnishedWood" color="#4a2615" roughness={1.7} />
        </mesh>
      </group>

      <Zone1dCellarWorkshopProps {...props} />

      {/* The dumbwaiter rig and its sash-weight locker are story props (Zone1dCellarWorkshopProps). */}
    </group>
    </PbrScope>
  );
}
