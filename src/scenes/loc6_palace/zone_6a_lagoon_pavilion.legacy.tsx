/**
 * Legacy procedural room of this zone (pre-level shell). Not part of the production graph: every
 * zone is hosted by a continuous level, which mounts only the `Props` in ./zone_6a_lagoon_pavilion.tsx.
 */
import "@react-three/fiber";
import type { ZoneSceneProps } from "../types.js";
import {
  InstancedCorinthianColumns,
  InstancedKeynoteTrussSpots,
  InstancedLagoonBalusters,
  InstancedServerRackBlades,
  InstancedUrnPedestals,
  PALACE_PALETTE,
  PalaceArchitecturalFriezeDetail,
  PalaceAtmosphereAndFog,
  type PalaceLightNodeSpec,
  PalacePointLightPool,
  PalaceShadowCasterRig,
  type InstanceTransform,
} from "./kit.js";
import { Pbr, PbrScope } from "../shared/materials.js";
import { WaterSurface, waterPresetForTimeOfDay } from "../shared/water.js";
import {
  ZONE_ID,
  ZONE_6A_GPU_DESCRIPTOR,
} from "./zone_6a_lagoon_pavilion.js";

const LAGOON_POINT_LIGHTS: readonly PalaceLightNodeSpec[] = [
  {
    lightId: "zone_6a_lagoon_pavilion_pt_01",
    position: [-5.8, 2.4, 2.2],
    color: PALACE_PALETTE.scintillatorAmber,
    intensity: 2.2,
    distance: 5.5,
  },
  {
    lightId: "zone_6a_lagoon_pavilion_pt_02",
    position: [5.8, 2.4, 1.8],
    color: PALACE_PALETTE.lidarCyan,
    intensity: 2.1,
    distance: 5.5,
  },
  {
    lightId: "zone_6a_lagoon_pavilion_pt_03",
    position: [0.0, 2.9, -5.2],
    color: PALACE_PALETTE.scintillatorIvory,
    intensity: 2.4,
    distance: 5.5,
  },
  {
    lightId: "zone_6a_lagoon_pavilion_pt_04",
    position: [9.2, 2.2, -3.6],
    color: PALACE_PALETTE.lidarCyan,
    intensity: 1.9,
    distance: 5.5,
  },
  {
    lightId: "zone_6a_lagoon_pavilion_pt_05",
    position: [-8.6, 3.2, -8.5],
    color: PALACE_PALETTE.scintillatorTerraCotta,
    intensity: 2.0,
    distance: 5.5,
  },
  {
    lightId: "zone_6a_lagoon_pavilion_pt_06",
    position: [8.6, 3.2, -8.5],
    color: PALACE_PALETTE.scintillatorViolet,
    intensity: 2.0,
    distance: 5.5,
  },
];

const COLONNADE_COLUMN_TRANSFORMS: readonly InstanceTransform[] = Array.from(
  { length: 48 },
  (_, idx) => {
    const arcT = (idx / 47) * Math.PI - Math.PI * 0.5;
    const radius = idx < 24 ? 16.5 : 19.2;
    const localIdx = idx % 24;
    const angle = ((localIdx / 23) - 0.5) * 1.45;
    return {
      position: [
        Number((Math.sin(angle) * radius).toFixed(3)),
        4.8,
        Number((-Math.cos(angle) * radius + 1.5).toFixed(3)),
      ],
      rotation: [0, -angle + arcT * 0.05, 0],
      scale: [1, 1, 1],
    };
  },
);

const URN_PEDESTAL_TRANSFORMS: readonly InstanceTransform[] = Array.from(
  { length: 16 },
  (_, idx) => {
    const angle = ((idx / 15) - 0.5) * 1.38;
    const radius = 14.4;
    return {
      position: [
        Number((Math.sin(angle) * radius).toFixed(3)),
        1.2,
        Number((-Math.cos(angle) * radius + 1.5).toFixed(3)),
      ],
      rotation: [0, -angle, 0],
      scale: [1, 1, 1],
    };
  },
);

const KEYNOTE_TRUSS_SPOT_TRANSFORMS: readonly InstanceTransform[] = Array.from(
  { length: 36 },
  (_, idx) => {
    const row = Math.floor(idx / 12);
    const col = idx % 12;
    return {
      position: [-6.6 + col * 1.2, 6.2 + row * 0.45, -5.8 - row * 1.6],
      rotation: [0.42, (col - 5.5) * 0.08, 0],
      scale: [1, 1, 1],
    };
  },
);

const BALUSTRADE_POST_TRANSFORMS: readonly InstanceTransform[] = Array.from(
  { length: 64 },
  (_, idx) => {
    const xPos = -12.6 + idx * 0.4;
    return {
      position: [Number(xPos.toFixed(3)), 0.48, -3.4],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
    };
  },
);

const SERVER_RACK_BLADE_TRANSFORMS: readonly InstanceTransform[] = Array.from(
  { length: 36 },
  (_, idx) => {
    const rackIdx = Math.floor(idx / 12);
    const slotIdx = idx % 12;
    return {
      position: [8.9 + rackIdx * 0.85, 0.42 + slotIdx * 0.16, -4.1],
      rotation: [0, -0.25, 0],
      scale: [1, 1, 1],
    };
  },
);

export function Zone6ALagoonPavilionScene({
  graphicsTier,
  timeOfDay,
}: ZoneSceneProps) {
  const tierGpu = ZONE_6A_GPU_DESCRIPTOR[graphicsTier];
  const columnCount =
    tierGpu.instancedMeshes.find(
      (m) => m.meshId === "corinthian_colonnade_flutes",
    )?.instanceCount ?? 24;
  const urnCount =
    tierGpu.instancedMeshes.find(
      (m) => m.meshId === "monumental_urn_pedestals",
    )?.instanceCount ?? 8;
  const trussSpotCount =
    tierGpu.instancedMeshes.find((m) => m.meshId === "keynote_truss_spots")
      ?.instanceCount ?? 16;
  const balusterCount =
    tierGpu.instancedMeshes.find((m) => m.meshId === "lagoon_balustrade_posts")
      ?.instanceCount ?? 32;
  const serverBladeCount =
    tierGpu.instancedMeshes.find((m) => m.meshId === "server_rack_blades")
      ?.instanceCount ?? 18;

  const isNight = timeOfDay !== "day";

  return (
    <PbrScope tier={graphicsTier}>
    <group name="zone_6a_lagoon_pavilion_root">
      <PalaceAtmosphereAndFog
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        isOutdoor={true}
      />

      <PalaceShadowCasterRig
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        zonePrefix={ZONE_ID}
        mode="outdoor_dual"
        keyPosition={[12, 18, 9]}
        rimPosition={[-11, 13, -6]}
      />

      <PalacePointLightPool
        graphicsTier={graphicsTier}
        lights={LAGOON_POINT_LIGHTS}
        tierCaps={{ mobile: 2, laptop: 4, ultra: 6 }}
        timeOfDay={timeOfDay}
      />

      <PalaceArchitecturalFriezeDetail
        graphicsTier={graphicsTier}
        radius={16.5}
        heightY={9.8}
      />

      {/* Instanced 1915 Greco-Roman Colonnade & Keynote Rig Batches */}
      <InstancedCorinthianColumns
        meshId="corinthian_colonnade_flutes"
        transforms={COLONNADE_COLUMN_TRANSFORMS}
        instanceCount={columnCount}
      />
      <InstancedUrnPedestals
        meshId="monumental_urn_pedestals"
        transforms={URN_PEDESTAL_TRANSFORMS}
        instanceCount={urnCount}
      />
      <InstancedKeynoteTrussSpots
        meshId="keynote_truss_spots"
        transforms={KEYNOTE_TRUSS_SPOT_TRANSFORMS}
        instanceCount={trussSpotCount}
      />
      <InstancedLagoonBalusters
        meshId="lagoon_balustrade_posts"
        transforms={BALUSTRADE_POST_TRANSFORMS}
        instanceCount={balusterCount}
      />
      <InstancedServerRackBlades
        meshId="server_rack_blades"
        transforms={SERVER_RACK_BLADE_TRANSFORMS}
        instanceCount={serverBladeCount}
      />

      {/* Mirror Lagoon Reflective Water Plane */}
      <WaterSurface
        tier={graphicsTier}
        preset={waterPresetForTimeOfDay(timeOfDay)}
        position={[0, -0.35, -11.5]}
        size={[44, 22]}
      />

      {/* Promenade Travertine Walkway Deck */}
      <mesh
        name="lagoon_promenade_walkway"
        position={[0, -0.1, 4.5]}
        receiveShadow={true}
      >
        <boxGeometry args={[26, 0.24, 16.5]} />
        <Pbr kind="concrete" color="#a8957a" />
      </mesh>

      {/* Floating Keynote Stage & Lagoon Bridge */}
      <group name="keynote_floating_stage" position={[0, 0.08, -6.2]}>
        <mesh receiveShadow={true} castShadow={true}>
          <cylinderGeometry args={[4.4, 4.6, 0.36, 24]} />
          <Pbr kind="wroughtIron" color="#2a3340" />
        </mesh>
        {/* Cyan LiDAR Stage Rim Ring */}
        <mesh position={[0, 0.2, 0]} rotation={[Math.PI * 0.5, 0, 0]}>
          <torusGeometry args={[4.35, 0.04, 8, 36]} />
          <meshBasicMaterial color={PALACE_PALETTE.lidarCyan} />
        </mesh>
        {/* Keynote Podium Lectern */}
        <mesh position={[0, 0.78, -1.2]} castShadow={true}>
          <boxGeometry args={[1.1, 1.15, 0.65]} />
          <meshStandardMaterial
            color="#1b2634"
            emissive={PALACE_PALETTE.lidarDeepTeal}
            emissiveIntensity={0.45}
            roughness={0.25}
            metalness={0.8}
          />
        </mesh>
      </group>

      {/* 1915-Meets-2026 RGB Scintillator Searchlight Console & 6 Dichroic Beams */}
      <group name="rgb_scintillator_console_rig" position={[-5.9, 0, 2.1]}>
        <mesh position={[0, 0.62, 0]} castShadow={true} receiveShadow={true}>
          <boxGeometry args={[2.3, 1.24, 1.4]} />
          <Pbr kind="brass" color="#7a5e3a" />
        </mesh>
        {/* Dichroic Gobo Filter Turrets */}
        {([
          PALACE_PALETTE.scintillatorTerraCotta,
          PALACE_PALETTE.scintillatorViolet,
          PALACE_PALETTE.scintillatorIvory,
        ] as const).map((beamColor, idx) => (
          <group
            key={`scintillator-beam-${idx}`}
            position={[-0.75 + idx * 0.75, 1.42, -0.35]}
          >
            <mesh rotation={[-0.55, (idx - 1) * 0.14, 0]}>
              <cylinderGeometry args={[0.16, 0.22, 0.48, 12]} />
              <Pbr kind="brass" color={PALACE_PALETTE.polishedBrass1915} />
            </mesh>
            <mesh
              position={[0, 1.8, -3.6]}
              rotation={[-1.12, (idx - 1) * 0.12, 0]}
            >
              <coneGeometry args={[1.25, 7.5, 12, 1, true]} />
              <meshBasicMaterial
                color={beamColor}
                transparent
                opacity={isNight ? 0.14 : 0.05}
                depthWrite={false}
              />
            </mesh>
          </group>
        ))}
      </group>

      {/* Floating 1906 Market Street Holographic Point-Cloud Pedestal */}
      <group name="holo_1906_projection_station" position={[5.8, 0, 1.6]}>
        <mesh position={[0, 0.54, 0]} castShadow={true} receiveShadow={true}>
          <cylinderGeometry args={[1.15, 1.28, 1.08, 20]} />
          <Pbr kind="wroughtIron" color="#2a3340" />
        </mesh>
        <mesh position={[0, 1.55, 0]}>
          <boxGeometry args={[1.5, 0.85, 1.5]} />
          <meshBasicMaterial
            color={PALACE_PALETTE.lidarCyan}
            wireframe={true}
            transparent
            opacity={0.75}
          />
        </mesh>
      </group>

      {/* Ceremonial Matcha Bar & Hidden Directional VHF SDR Tripod */}
      <group name="ceremonial_matcha_and_sdr_tent" position={[8.8, 0, 6.2]}>
        <mesh position={[0, 0.58, 0]} castShadow={true} receiveShadow={true}>
          <boxGeometry args={[2.8, 1.16, 1.4]} />
          <Pbr kind="varnishedWood" color="#5a4430" roughness={1.8} />
        </mesh>
        {/* Hidden Directional SDR Antenna Tripod behind Tent */}
        <mesh position={[1.4, 1.15, -1.7]} rotation={[0.25, -0.6, 0]}>
          <cylinderGeometry args={[0.06, 0.35, 1.9, 8]} />
          <Pbr kind="wroughtIron" color="#3a424a" />
        </mesh>
      </group>

      {/* Backstage VIP Pavilion Compute Rack Enclosure & Drone Docking Case */}
      <group name="vip_backstage_compute_pavilion" position={[9.3, 0, -3.9]}>
        <mesh position={[0, 1.4, 0]} castShadow={true} receiveShadow={true}>
          <boxGeometry args={[2.9, 2.8, 1.6]} />
          <Pbr kind="wroughtIron" color="#2a3340" />
        </mesh>
        {/* Drone Docking Case */}
        <mesh position={[1.1, 0.45, 1.7]} castShadow={true} receiveShadow={true}>
          <boxGeometry args={[1.1, 0.9, 0.95]} />
          <meshStandardMaterial
            color="#26313a"
            emissive={PALACE_PALETTE.lidarDeepTeal}
            emissiveIntensity={0.3}
            roughness={0.42}
            metalness={0.72}
          />
        </mesh>
      </group>
    </group>
    </PbrScope>
  );
}
