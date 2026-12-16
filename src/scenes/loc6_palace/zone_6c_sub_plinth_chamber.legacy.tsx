/**
 * Legacy procedural room of this zone (pre-level shell). Not part of the production graph: every
 * zone is hosted by a continuous level, which mounts only the `Props` in ./zone_6c_sub_plinth_chamber.tsx.
 */
import "@react-three/fiber";
import type { ZoneSceneProps } from "../types.js";
import {
  InstancedCeramicBushings,
  InstancedConduitElbows,
  InstancedTransformerCoils,
  PALACE_PALETTE,
  PalaceArchitecturalFriezeDetail,
  PalaceAtmosphereAndFog,
  type PalaceLightNodeSpec,
  PalacePointLightPool,
  PalaceShadowCasterRig,
  type InstanceTransform,
} from "./kit.js";
import { Pbr, PbrScope } from "../shared/materials.js";
import {
  ZONE_ID,
  ZONE_6C_GPU_DESCRIPTOR,
} from "./zone_6c_sub_plinth_chamber.js";

const SUB_PLINTH_POINT_LIGHTS: readonly PalaceLightNodeSpec[] = [
  {
    lightId: "zone_6c_sub_plinth_chamber_pt_01",
    position: [0.0, 2.3, -2.8],
    color: PALACE_PALETTE.scintillatorAmber,
    intensity: 2.2,
    distance: 5.5,
  },
  {
    lightId: "zone_6c_sub_plinth_chamber_pt_02",
    position: [2.8, 2.1, -0.4],
    color: PALACE_PALETTE.scintillatorIvory,
    intensity: 1.8,
    distance: 5.5,
  },
  {
    lightId: "zone_6c_sub_plinth_chamber_pt_03",
    position: [-2.8, 2.1, -0.4],
    color: PALACE_PALETTE.scintillatorTerraCotta,
    intensity: 1.8,
    distance: 5.5,
  },
  {
    lightId: "zone_6c_sub_plinth_chamber_pt_04",
    position: [0.0, 2.4, 3.2],
    color: PALACE_PALETTE.scintillatorAmber,
    intensity: 1.7,
    distance: 5.5,
  },
  {
    lightId: "zone_6c_sub_plinth_chamber_pt_05",
    position: [1.8, 1.4, -2.6],
    color: PALACE_PALETTE.lidarCyan,
    intensity: 1.6,
    distance: 5.5,
  },
];

const CERAMIC_BUSHING_TRANSFORMS: readonly InstanceTransform[] = Array.from(
  { length: 48 },
  (_, idx) => {
    const bank = idx % 2 === 0 ? 1 : -1;
    const row = Math.floor(idx / 12);
    const col = idx % 12;
    return {
      position: [
        bank * (3.35 + row * 0.22),
        1.55 + (row % 2) * 0.38,
        -2.2 + col * 0.36,
      ],
      rotation: [0, bank * Math.PI * 0.5, 0],
      scale: [1, 1, 1],
    };
  },
);

const CONDUIT_ELBOW_TRANSFORMS: readonly InstanceTransform[] = Array.from(
  { length: 36 },
  (_, idx) => {
    const side = idx % 2 === 0 ? 1 : -1;
    const step = Math.floor(idx / 2);
    return {
      position: [
        side * 3.85,
        2.35 - (step % 3) * 0.28,
        -3.4 + step * 0.38,
      ],
      rotation: [0, side > 0 ? Math.PI : 0, Math.PI * 0.5],
      scale: [1, 1, 1],
    };
  },
);

const TRANSFORMER_COIL_TRANSFORMS: readonly InstanceTransform[] = Array.from(
  { length: 24 },
  (_, idx) => {
    const row = Math.floor(idx / 6);
    const col = idx % 6;
    return {
      position: [3.55 - row * 0.28, 0.72 + (row % 2) * 0.58, -2.0 + col * 0.68],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
    };
  },
);

export function Zone6CSubPlinthChamberScene({
  graphicsTier,
  timeOfDay,
}: ZoneSceneProps) {
  const tierGpu = ZONE_6C_GPU_DESCRIPTOR[graphicsTier];
  const bushingCount =
    tierGpu.instancedMeshes.find(
      (m) => m.meshId === "ceramic_transformer_bushings_1915",
    )?.instanceCount ?? 24;
  const elbowCount =
    tierGpu.instancedMeshes.find(
      (m) => m.meshId === "cast_iron_conduit_elbows",
    )?.instanceCount ?? 18;
  const coilCount =
    tierGpu.instancedMeshes.find(
      (m) => m.meshId === "rotary_transformer_coils",
    )?.instanceCount ?? 12;

  return (
    <PbrScope tier={graphicsTier}>
    <group name="zone_6c_sub_plinth_chamber_root">
      <PalaceAtmosphereAndFog
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        isOutdoor={false}
      />

      <PalaceShadowCasterRig
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        zonePrefix={ZONE_ID}
        mode="vault_single_spot"
        keyPosition={[0, 3.3, 1.2]}
      />

      <PalacePointLightPool
        graphicsTier={graphicsTier}
        lights={SUB_PLINTH_POINT_LIGHTS}
        tierCaps={{ mobile: 2, laptop: 3, ultra: 5 }}
        timeOfDay={timeOfDay}
      />

      <PalaceArchitecturalFriezeDetail
        graphicsTier={graphicsTier}
        radius={3.8}
        heightY={2.7}
      />

      {/* Instanced 1915 Ceramic Bushings, Cast-Iron Conduit Elbows & Rotary Coils */}
      <InstancedCeramicBushings
        meshId="ceramic_transformer_bushings_1915"
        transforms={CERAMIC_BUSHING_TRANSFORMS}
        instanceCount={bushingCount}
      />
      <InstancedConduitElbows
        meshId="cast_iron_conduit_elbows"
        transforms={CONDUIT_ELBOW_TRANSFORMS}
        instanceCount={elbowCount}
      />
      <InstancedTransformerCoils
        meshId="rotary_transformer_coils"
        transforms={TRANSFORMER_COIL_TRANSFORMS}
        instanceCount={coilCount}
      />

      {/* Subterranean Concrete & Travertine Vault Shell */}
      <group name="sub_plinth_vault_enclosure">
        <mesh position={[0, -0.1, 0]} receiveShadow={true}>
          <boxGeometry args={[9.4, 0.2, 9.8]} />
          <Pbr kind="concrete" color="#5e6468" />
        </mesh>
        <mesh position={[0, 3.25, 0]} receiveShadow={true}>
          <boxGeometry args={[9.4, 0.25, 9.8]} />
          <Pbr kind="concrete" color="#9a7c58" />
        </mesh>
      </group>

      {/* Sympathetic 4-Fork Acoustic Reed Lock Bench (West Wall) */}
      <group name="sympathetic_tuning_fork_bench" position={[-3.6, 0, -0.4]}>
        <mesh position={[0, 0.58, 0]} castShadow={true} receiveShadow={true}>
          <boxGeometry args={[1.1, 1.16, 3.4]} />
          <Pbr kind="plaster" color={PALACE_PALETTE.travertinePlinth} />
        </mesh>
        {Array.from({ length: 4 }, (_, idx) => (
          <mesh
            key={`tuning-fork-${idx}`}
            position={[0.15, 1.42, -1.05 + idx * 0.7]}
            castShadow={true}
          >
            <cylinderGeometry args={[0.045, 0.055, 0.55, 10]} />
            <Pbr kind="brass" color={PALACE_PALETTE.polishedBrass1915} />
          </mesh>
        ))}
      </group>

      {/* 1915 Brass Time-Capsule Vault & Velvet Sentinel Ring Cradle (North Alcove) */}
      <group name="time_capsule_triad_vault" position={[0, 0, -3.4]}>
        <mesh position={[0, 0.62, 0]} castShadow={true} receiveShadow={true}>
          <cylinderGeometry args={[1.05, 1.18, 1.24, 20]} />
          <Pbr kind="brass" color="#7a5e3a" />
        </mesh>
        <mesh position={[0, 1.32, 0]} rotation={[Math.PI * 0.5, 0, 0]}>
          <torusGeometry args={[0.32, 0.055, 12, 28]} />
          <meshStandardMaterial
            color={PALACE_PALETTE.polishedBrass1915}
            emissive={PALACE_PALETTE.scintillatorAmber}
            emissiveIntensity={0.45}
            roughness={0.22}
            metalness={0.92}
          />
        </mesh>
        {/* Modern Parasitic Cyan Fiber-Tap Conduit */}
        <mesh position={[1.15, 0.85, 0.45]} rotation={[0, 0, -0.45]}>
          <cylinderGeometry args={[0.03, 0.03, 1.8, 8]} />
          <meshBasicMaterial color={PALACE_PALETTE.lidarCyan} />
        </mesh>
      </group>

      {/* Shattered Carbon-Fiber Drone Rotor Prop near Stairwell */}
      <mesh
        name="shattered_ambush_drone_prop"
        position={[2.6, 0.12, -2.7]}
        rotation={[0.2, 0.65, 0.1]}
      >
        <boxGeometry args={[0.62, 0.03, 0.12]} />
        <meshStandardMaterial
          color="#1a222a"
          emissive={PALACE_PALETTE.lidarDeepTeal}
          emissiveIntensity={0.35}
          roughness={0.35}
          metalness={0.75}
        />
      </mesh>
    </group>
    </PbrScope>
  );
}
