/**
 * Legacy procedural room of this zone (pre-level shell). Not part of the production graph: every
 * zone is hosted by a continuous level, which mounts only the `Props` in ./zone_1a_parlor.tsx.
 */
import { Pbr, PbrScope } from "../shared/materials.js";
import { DISPLAY_CASE_POSITION } from "./ParlorDisplayCase.js";
import type { ZoneSceneProps } from "../types.js";
import {
  InstancedEastlakeDadoTiles,
  InstancedRedwoodSpindles,
  InstancedTiffanyPrisms,
  VictorianAtmosphere,
  VictorianPointLightPool,
  type VictorianPointLightSpec,
  VictorianRoomShell,
  type VictorianShadowSpotSpec,
} from "./kit.js";
import { Zone1aParlorProps } from "./zone_1a_parlor.js";

const FRETWORK_ORIGIN = [-3.5, 3.49, -4.33] as const;

const PARLOR_POINT_LIGHTS: readonly VictorianPointLightSpec[] = [
  {
    lightId: "zone_1a_parlor_pt_01",
    position: [-2.2, 2.3, -2.1],
    colorDay: "#f59e0b",
    colorNight: "#fbbf24",
    intensityDay: 0.9,
    intensityNight: 1.45,
  },
  {
    lightId: "zone_1a_parlor_pt_02",
    position: [2.2, 2.3, -2.1],
    colorDay: "#f59e0b",
    colorNight: "#fbbf24",
    intensityDay: 0.9,
    intensityNight: 1.45,
  },
  {
    lightId: "zone_1a_parlor_pt_03",
    position: [0.0, 2.7, 0.2],
    colorDay: "#fde68a",
    colorNight: "#f59e0b",
    intensityDay: 1.1,
    intensityNight: 1.65,
  },
  {
    lightId: "zone_1a_parlor_pt_04",
    position: [3.1, 1.5, 0.8],
    colorDay: "#fb923c",
    colorNight: "#f97316",
    intensityDay: 0.8,
    intensityNight: 1.25,
  },
  {
    lightId: "zone_1a_parlor_pt_05",
    position: [-2.6, 2.2, 2.1],
    colorDay: "#fcd34d",
    colorNight: "#fbbf24",
    intensityDay: 0.75,
    intensityNight: 1.15,
  },
  {
    lightId: "zone_1a_parlor_pt_06",
    position: [0.0, 2.4, 3.6],
    colorDay: "#e2e8f0",
    colorNight: "#93c5fd",
    intensityDay: 0.85,
    intensityNight: 0.95,
  },
];

const PARLOR_SHADOW_SPOTS: readonly VictorianShadowSpotSpec[] = [
  {
    lightId: "zone_1a_parlor_key_light_01",
    position: [0.0, 3.7, -3.4],
    targetPosition: [0.0, 0.6, 0.0],
    colorDay: "#fef3c7",
    colorNight: "#60a5fa",
    intensityDay: 2.2,
    intensityNight: 1.4,
    enabledOnTiers: ["laptop", "ultra"],
  },
  {
    lightId: "zone_1a_parlor_rim_spot_02",
    position: [-3.2, 3.4, 1.8],
    targetPosition: [1.2, 0.8, -1.2],
    colorDay: "#fde68a",
    colorNight: "#f59e0b",
    intensityDay: 1.35,
    intensityNight: 1.6,
    enabledOnTiers: ["ultra"],
  },
];

export function Zone1aParlorScene(props: ZoneSceneProps) {
  const { graphicsTier, timeOfDay } = props;
  const isNight = timeOfDay !== "day";

  return (
    <PbrScope tier={graphicsTier}>
    <group name="zone_1a_parlor_root">
      <VictorianAtmosphere
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        fogDensityDay={0.018}
        fogDensityNight={0.032}
        bounceScale={isNight ? 1.25 : 1.9}
        shadowSpots={PARLOR_SHADOW_SPOTS}
      />
      <VictorianPointLightPool
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        lights={PARLOR_POINT_LIGHTS}
      />

      <VictorianRoomShell
        width={10}
        depth={9}
        height={3.9}
        timeOfDay={timeOfDay}
        graphicsTier={graphicsTier}
        wallColor="#8c7f5a"
        floorColor="#64432e"
        wainscotColor="#5e4130"
      />

      {/* Instanced Architectural Fretwork, Dado Tiles & Tiffany Sconce Prisms */}
      <InstancedRedwoodSpindles instanceCount={36} origin={FRETWORK_ORIGIN} spacing={0.2} />
      <mesh position={[0, 3.09, -4.33]} receiveShadow>
        <boxGeometry args={[7.2, 0.085, 0.17]} />
        <Pbr kind="varnishedWood" color="#74442b" />
      </mesh>
      <InstancedEastlakeDadoTiles instanceCount={48} />
      <InstancedTiffanyPrisms instanceCount={32} />

      {/* Stained-Glass North Bay Window frame (the leaded plate is a reactive prop) */}
      <group name="parlor-stained-glass-bay" position={[0, 1.85, -4.35]}>
        <mesh>
          <boxGeometry args={[4.4, 2.4, 0.14]} />
          <Pbr kind="varnishedWood" color="#71492f" />
        </mesh>
      </group>

      {/* Smashed Civil War Display Case cabinet */}
      <group name="parlor-display-case-cabinet" position={DISPLAY_CASE_POSITION}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.15, 1.1, 0.72]} />
          <Pbr kind="varnishedWood" color="#4a3020" />
        </mesh>
      </group>

      <Zone1aParlorProps {...props} legacyBay />

      {/* Eastlake Restoration Workbench */}
      <group name="parlor-restoration-workbench" position={[4.0, 0.48, 0.5]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.65, 0.96, 2.1]} />
          <Pbr kind="varnishedWood" color="#5a3c26" roughness={1.5} />
        </mesh>
      </group>

      {/* Drafty Pocket Door & Secret Wainscot Panel */}
      <group name="prop-pocket_door" userData={{ required: "story" }} position={[-3.95, 1.2, -2.1]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.12, 2.35, 1.35]} />
          <Pbr kind="varnishedWood" color="#553a28" />
        </mesh>
      </group>

      {/* Center Persian Rug & Settee Table */}
      <group name="parlor-center-table" position={[0, 0.38, -0.15]}>
        <mesh receiveShadow position={[0, -0.36, 0]}>
          <boxGeometry args={[4.2, 0.02, 3.2]} />
          <Pbr kind="rug" />
        </mesh>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.45, 0.72, 0.85]} />
          <Pbr kind="varnishedWood" color="#4d3322" />
        </mesh>
      </group>
    </group>
    </PbrScope>
  );
}
