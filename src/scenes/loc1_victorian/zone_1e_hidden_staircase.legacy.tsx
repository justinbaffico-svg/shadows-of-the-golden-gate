/**
 * Legacy procedural room of this zone (pre-level shell). Not part of the production graph: every
 * zone is hosted by a continuous level, which mounts only the `Props` in ./zone_1e_hidden_staircase.tsx.
 */
import { Pbr, PbrScope } from "../shared/materials.js";
import type { ZoneSceneProps } from "../types.js";
import {
  InstancedExposedLathStrips,
  InstancedSpiralTreads,
  VictorianAtmosphere,
  VictorianPointLightPool,
  type VictorianPointLightSpec,
  VictorianRoomShell,
  type VictorianShadowSpotSpec,
} from "./kit.js";

const STAIRCASE_POINT_LIGHTS: readonly VictorianPointLightSpec[] = [
  {
    lightId: "zone_1e_hidden_staircase_pt_01",
    position: [-1.1, 1.45, -1.1],
    colorDay: "#f59e0b",
    colorNight: "#fbbf24",
    intensityDay: 0.95,
    intensityNight: 1.35,
  },
  {
    lightId: "zone_1e_hidden_staircase_pt_02",
    position: [1.1, 1.65, 1.0],
    colorDay: "#fb923c",
    colorNight: "#f97316",
    intensityDay: 0.85,
    intensityNight: 1.25,
  },
  {
    lightId: "zone_1e_hidden_staircase_pt_03",
    position: [0.0, 2.6, 0.0],
    colorDay: "#fde68a",
    colorNight: "#f59e0b",
    intensityDay: 0.8,
    intensityNight: 1.15,
  },
  {
    lightId: "zone_1e_hidden_staircase_pt_04",
    position: [1.1, 1.75, -1.2],
    colorDay: "#fcd34d",
    colorNight: "#fbbf24",
    intensityDay: 0.75,
    intensityNight: 1.05,
  },
  {
    lightId: "zone_1e_hidden_staircase_pt_05",
    position: [0.0, 1.85, 1.85],
    colorDay: "#fed7aa",
    colorNight: "#fb923c",
    intensityDay: 0.7,
    intensityNight: 1.0,
  },
];

const STAIRCASE_SHADOW_SPOTS: readonly VictorianShadowSpotSpec[] = [
  {
    lightId: "zone_1e_hidden_staircase_key_spot_01",
    position: [0.0, 4.4, -0.6],
    targetPosition: [0.0, 0.8, 0.0],
    colorDay: "#fde68a",
    colorNight: "#f59e0b",
    intensityDay: 1.85,
    intensityNight: 1.55,
    enabledOnTiers: ["laptop", "ultra"],
  },
];

export function Zone1eHiddenStaircaseScene({ graphicsTier, timeOfDay }: ZoneSceneProps) {
  return (
    <PbrScope tier={graphicsTier}>
    <group name="zone_1e_hidden_staircase_root">
      <VictorianAtmosphere
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        fogDensityDay={0.032}
        fogDensityNight={0.044}
        shadowSpots={STAIRCASE_SHADOW_SPOTS}
      />
      <VictorianPointLightPool
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        lights={STAIRCASE_POINT_LIGHTS}
        tierCaps={{ mobile: 2, laptop: 3, ultra: 5 }}
      />

      <VictorianRoomShell
        width={4.0}
        depth={4.8}
        height={4.8}
        timeOfDay={timeOfDay}
        graphicsTier={graphicsTier}
        wallColor="#6a5a4a"
        floorColor="#3b2012"
        wainscotColor="#472414"
        wallSurface="plaster"
      />

      {/* Instanced Spiral Timber Stair Treads & Exposed Lath Strips */}
      <InstancedSpiralTreads instanceCount={22} />
      <InstancedExposedLathStrips instanceCount={40} />

      {/* Central Redwood Newel Post */}
      <mesh position={[0, 2.4, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.16, 0.18, 4.8, 10]} />
        <Pbr kind="varnishedWood" color="#421e0f" />
      </mesh>

      {/* Secret Study Niche Desk (West Wall) */}
      <group name="staircase-secret-study-niche" position={[-1.3, 0.48, -1.1]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.78, 0.92, 0.95]} />
          <Pbr kind="varnishedWood" color="#522613" />
        </mesh>
      </group>

      {/* Dumbwaiter Shaft & Call-Bell Cord (North-East Corner) */}
      <group name="staircase-dumbwaiter-shaft" position={[1.3, 1.9, -1.3]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.82, 3.8, 0.85]} />
          <Pbr kind="paintedTimber" color="#4a2a18" />
        </mesh>
      </group>

      {/* Locked Salvage Blueprint Closet (South-East Corner) */}
      <group name="staircase-blueprint-closet" position={[1.28, 1.05, 1.05]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.85, 2.1, 1.0]} />
          <Pbr kind="varnishedWood" color="#4a2212" />
        </mesh>
      </group>
    </group>
    </PbrScope>
  );
}
