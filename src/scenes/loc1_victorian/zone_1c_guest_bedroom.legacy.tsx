/**
 * Legacy procedural room of this zone (pre-level shell). Not part of the production graph: every
 * zone is hosted by a continuous level, which mounts only the `Props` in ./zone_1c_guest_bedroom.tsx.
 */
import { Pbr, PbrScope } from "../shared/materials.js";
import type { ZoneSceneProps } from "../types.js";
import {
  InstancedTurnedBedposts,
  InstancedWainscotPanels,
  VictorianAtmosphere,
  VictorianPointLightPool,
  type VictorianPointLightSpec,
  VictorianRoomShell,
  type VictorianShadowSpotSpec,
} from "./kit.js";
import {
  NIGHTSTAND_POSITION,
  Zone1cGuestBedroomProps,
} from "./zone_1c_guest_bedroom.js";

const BEDROOM_POINT_LIGHTS: readonly VictorianPointLightSpec[] = [
  {
    lightId: "zone_1c_guest_bedroom_pt_01",
    position: [-0.55, 1.2, -2.2],
    colorDay: "#fcd34d",
    colorNight: "#f59e0b",
    intensityDay: 0.95,
    intensityNight: 1.5,
  },
  {
    lightId: "zone_1c_guest_bedroom_pt_02",
    position: [2.3, 1.35, -0.6],
    colorDay: "#93c5fd",
    colorNight: "#38bdf8",
    intensityDay: 0.85,
    intensityNight: 1.35,
  },
  {
    lightId: "zone_1c_guest_bedroom_pt_03",
    position: [-2.1, 1.4, 1.0],
    colorDay: "#fde68a",
    colorNight: "#fbbf24",
    intensityDay: 0.8,
    intensityNight: 1.2,
  },
  {
    lightId: "zone_1c_guest_bedroom_pt_04",
    position: [0.0, 2.5, 0.0],
    colorDay: "#fef3c7",
    colorNight: "#f59e0b",
    intensityDay: 1.0,
    intensityNight: 1.3,
  },
  {
    lightId: "zone_1c_guest_bedroom_pt_05",
    position: [3.2, 1.6, -2.2],
    colorDay: "#e0f2fe",
    colorNight: "#60a5fa",
    intensityDay: 0.85,
    intensityNight: 1.0,
  },
  {
    lightId: "zone_1c_guest_bedroom_pt_06",
    position: [0.0, 2.2, 2.7],
    colorDay: "#fed7aa",
    colorNight: "#fb923c",
    intensityDay: 0.75,
    intensityNight: 1.05,
  },
];

const BEDROOM_SHADOW_SPOTS: readonly VictorianShadowSpotSpec[] = [
  {
    lightId: "zone_1c_guest_bedroom_key_light_01",
    position: [3.2, 3.2, -2.0],
    targetPosition: [0.0, 0.6, -0.4],
    colorDay: "#e0f2fe",
    colorNight: "#3b82f6",
    intensityDay: 2.0,
    intensityNight: 1.3,
    enabledOnTiers: ["laptop", "ultra"],
  },
  {
    lightId: "zone_1c_guest_bedroom_rim_spot_02",
    position: [-2.4, 3.1, 1.5],
    targetPosition: [1.8, 0.8, -0.8],
    colorDay: "#fde68a",
    colorNight: "#f59e0b",
    intensityDay: 1.2,
    intensityNight: 1.45,
    enabledOnTiers: ["ultra"],
  },
];

const WORKBENCH_POSITION = [2.4, 0.48, -0.65] as const;

export function Zone1cGuestBedroomScene(props: ZoneSceneProps) {
  const { graphicsTier, timeOfDay } = props;
  const isNight = timeOfDay !== "day";

  return (
    <PbrScope tier={graphicsTier}>
    <group name="zone_1c_guest_bedroom_root">
      <VictorianAtmosphere
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        fogDensityDay={0.02}
        fogDensityNight={0.034}
        shadowSpots={BEDROOM_SHADOW_SPOTS}
      />
      <VictorianPointLightPool
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        lights={BEDROOM_POINT_LIGHTS}
      />

      <VictorianRoomShell
        width={8}
        depth={7.2}
        height={3.6}
        timeOfDay={timeOfDay}
        graphicsTier={graphicsTier}
        wallColor="#8a6e5e"
        floorColor="#472312"
        wainscotColor="#553a28"
      />

      {/* Instanced Four-Poster Turned Bedposts & Wainscot Wall Panels */}
      <InstancedTurnedBedposts instanceCount={16} />
      <InstancedWainscotPanels instanceCount={32} />

      {/* Four-Poster Victorian Bed Mattress & Canopy */}
      <group name="bedroom-four-poster-bed" position={[-2.0, 0.45, -1.45]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.85, 0.55, 2.1]} />
          <Pbr kind="rug" color="#e0b0a8" />
        </mesh>
        <mesh position={[0, 1.65, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.9, 0.08, 2.15]} />
          <Pbr kind="varnishedWood" color="#4a2010" />
        </mesh>
      </group>

      {/* Nightstand & Antique Brass Day/Night Alarm Clock */}
      <group name="bedroom-alarm-nightstand" position={NIGHTSTAND_POSITION}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.58, 0.84, 0.52]} />
          <Pbr kind="varnishedWood" color="#542713" />
        </mesh>
      </group>

      {/* Brass-Bound Detective Trunk */}
      <group name="bedroom-detective-trunk" position={[-2.1, 0.34, 1.05]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.25, 0.68, 0.76]} />
          <Pbr kind="varnishedWood" color="#3b2112" roughness={1.5} />
        </mesh>
      </group>

      {/* Forensics Workbench (LiDAR Tablet & Foghorn Spectrogram Rig) */}
      <group name="bedroom-forensics-workbench" position={WORKBENCH_POSITION}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.35, 0.92, 2.15]} />
          <Pbr kind="varnishedWood" color="#4f2513" roughness={1.4} />
        </mesh>
      </group>

      <Zone1cGuestBedroomProps {...props} />

      {/* Side-Alley Window Overlooking Steiner Street */}
      <group name="bedroom-side-alley-window" position={[3.92, 1.65, -2.2]}>
        <mesh receiveShadow>
          <boxGeometry args={[0.1, 1.75, 1.15]} />
          <meshStandardMaterial
            color={isNight ? "#1e293b" : "#8d9cab"}
            emissive={isNight ? "#2563eb" : "#94a3b8"}
            emissiveIntensity={isNight ? 0.3 : 0.22}
            roughness={0.22}
          />
        </mesh>
      </group>
    </group>
    </PbrScope>
  );
}
