/**
 * Legacy procedural room of this zone (pre-level shell). Not part of the production graph: every
 * zone is hosted by a continuous level, which mounts only the `Props` in ./zone_1b_turret_library.tsx.
 */
import { Pbr, PbrScope } from "../shared/materials.js";
import type { ZoneSceneProps } from "../types.js";
import {
  InstancedLeatherVolumes,
  InstancedOctagonalMullions,
  VictorianAtmosphere,
  VictorianPointLightPool,
  type VictorianPointLightSpec,
  VictorianRoomShell,
  type VictorianShadowSpotSpec,
} from "./kit.js";

const LIBRARY_POINT_LIGHTS: readonly VictorianPointLightSpec[] = [
  {
    lightId: "zone_1b_turret_library_pt_01",
    position: [0.0, 1.35, -0.3],
    colorDay: "#fbbf24",
    colorNight: "#f59e0b",
    intensityDay: 1.0,
    intensityNight: 1.55,
  },
  {
    lightId: "zone_1b_turret_library_pt_02",
    position: [2.2, 1.45, -1.5],
    colorDay: "#fcd34d",
    colorNight: "#fbbf24",
    intensityDay: 0.9,
    intensityNight: 1.4,
  },
  {
    lightId: "zone_1b_turret_library_pt_03",
    position: [-2.4, 2.1, -0.8],
    colorDay: "#fde68a",
    colorNight: "#f59e0b",
    intensityDay: 0.85,
    intensityNight: 1.25,
  },
  {
    lightId: "zone_1b_turret_library_pt_04",
    position: [0.0, 2.3, -2.9],
    colorDay: "#e0f2fe",
    colorNight: "#60a5fa",
    intensityDay: 0.95,
    intensityNight: 1.1,
  },
  {
    lightId: "zone_1b_turret_library_pt_05",
    position: [-1.8, 2.2, 2.1],
    colorDay: "#fed7aa",
    colorNight: "#fb923c",
    intensityDay: 0.75,
    intensityNight: 1.1,
  },
  {
    lightId: "zone_1b_turret_library_pt_06",
    position: [1.9, 2.2, 2.1],
    colorDay: "#fed7aa",
    colorNight: "#fb923c",
    intensityDay: 0.75,
    intensityNight: 1.1,
  },
];

const LIBRARY_SHADOW_SPOTS: readonly VictorianShadowSpotSpec[] = [
  {
    lightId: "zone_1b_turret_library_key_light_01",
    position: [0.0, 3.5, -3.1],
    targetPosition: [0.0, 0.7, 0.0],
    colorDay: "#e0f2fe",
    colorNight: "#3b82f6",
    intensityDay: 2.1,
    intensityNight: 1.35,
    enabledOnTiers: ["laptop", "ultra"],
  },
  {
    lightId: "zone_1b_turret_library_rim_spot_02",
    position: [2.4, 3.2, 1.4],
    targetPosition: [-1.2, 0.8, -1.2],
    colorDay: "#fde68a",
    colorNight: "#f59e0b",
    intensityDay: 1.25,
    intensityNight: 1.5,
    enabledOnTiers: ["ultra"],
  },
];

export function Zone1bTurretLibraryScene({ graphicsTier, timeOfDay }: ZoneSceneProps) {
  const isNight = timeOfDay !== "day";

  return (
    <PbrScope tier={graphicsTier}>
    <group name="zone_1b_turret_library_root">
      <VictorianAtmosphere
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        fogDensityDay={0.024}
        fogDensityNight={0.038}
        shadowSpots={LIBRARY_SHADOW_SPOTS}
      />
      <VictorianPointLightPool
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        lights={LIBRARY_POINT_LIGHTS}
      />

      <VictorianRoomShell
        width={8}
        depth={7.6}
        height={3.8}
        timeOfDay={timeOfDay}
        graphicsTier={graphicsTier}
        wallColor="#56604a"
        floorColor="#422010"
        wainscotColor="#4e3624"
      />

      {/* Instanced Leather Volumes & Leaded Octagonal Mullions */}
      <InstancedLeatherVolumes instanceCount={64} />
      <InstancedOctagonalMullions instanceCount={24} />

      {/* Octagonal Turret Bay Window Overlooking Steiner Street & SF Fog */}
      <group name="library-octagonal-turret-bay" position={[0, 1.6, -3.45]}>
        <mesh receiveShadow>
          <cylinderGeometry args={[1.95, 1.95, 2.6, 8, 1, true, -Math.PI * 0.45, Math.PI * 0.9]} />
          <meshStandardMaterial
            color={isNight ? "#1e293b" : "#8d9cab"}
            emissive={isNight ? "#1d4ed8" : "#94a3b8"}
            emissiveIntensity={isNight ? 0.25 : 0.2}
            roughness={0.2}
            metalness={0.15}
            side={2}
          />
        </mesh>
      </group>

      {/* Locked Rolltop Desk */}
      <group name="library-rolltop-desk" position={[2.6, 0.62, -1.4]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.25, 1.24, 0.88]} />
          <Pbr kind="varnishedWood" color="#563a26" />
        </mesh>
      </group>

      {/* Center Observatory Reading Table & Vintage Brass Lamp */}
      <group name="library-observatory-table" position={[0, 0.42, -0.25]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.6, 0.82, 1.05]} />
          <Pbr kind="varnishedWood" color="#4a3220" />
        </mesh>
        <mesh position={[0, 0.62, 0]} castShadow>
          <coneGeometry args={[0.24, 0.22, 12]} />
          <meshStandardMaterial
            color="#15803d"
            emissive="#22c55e"
            emissiveIntensity={0.6}
            roughness={0.3}
          />
        </mesh>
      </group>

      {/* Ancestor Portrait Gallery Frames (West Wall) */}
      <group name="library-portrait-gallery" position={[-3.92, 1.75, 0.4]}>
        <mesh castShadow receiveShadow position={[0, 0, -0.9]}>
          <boxGeometry args={[0.08, 0.95, 0.72]} />
          <Pbr kind="brass" color="#b45309" roughness={1.2} />
        </mesh>
        <mesh castShadow receiveShadow position={[0, 0.1, 0.0]}>
          <boxGeometry args={[0.08, 1.1, 0.82]} />
          <Pbr kind="brass" color="#b45309" roughness={1.2} />
        </mesh>
        <mesh castShadow receiveShadow position={[0, -0.05, 0.9]}>
          <boxGeometry args={[0.08, 0.9, 0.68]} />
          <Pbr kind="brass" color="#b45309" roughness={1.2} />
        </mesh>
      </group>
    </group>
    </PbrScope>
  );
}
