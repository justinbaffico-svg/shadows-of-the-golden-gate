/**
 * Legacy procedural room of this zone (pre-level shell). Not part of the production graph: every
 * zone is hosted by a continuous level, which mounts only the `Props` in ./zone_2b_battery_overlook.tsx.
 */
import type { ReactElement } from "react";
import { Pbr, PbrScope } from "../shared/materials.js";
import { WaterSurface, waterPresetForTimeOfDay } from "../shared/water.js";
import type { GraphicsTierId } from "../../contracts/graphics.js";
import type { ZoneSceneProps } from "../types.js";
import {
  InstancedEucalyptusTrunks,
  InstancedGunPitAnchorBolts,
  InstancedIronSafetyRailings,
  PresidioFogAtmosphere,
  PresidioHotspotMarkers,
  PresidioPointLightPool,
  PresidioShadowRig,
  type InstanceTransformSpec,
  type PresidioPointLightRigSpec,
} from "./kit.js";
import {
  ZONE_ID,
  BATTERY_HOTSPOTS,
} from "./zone_2b_battery_overlook.js";

const BATTERY_POINT_LIGHTS: readonly PresidioPointLightRigSpec[] = [
  {
    lightId: "zone_2b_battery_overlook_pt_01",
    position: [0.0, 1.45, -3.85],
    colorDay: "#ffe0a3",
    colorNight: "#ffba52",
    intensityDay: 1.2,
    intensityNight: 1.85,
    maxDistanceMeters: 5.5,
  },
  {
    lightId: "zone_2b_battery_overlook_pt_02",
    position: [4.25, 1.95, -1.2],
    colorDay: "#ffd38c",
    colorNight: "#ff9e3d",
    intensityDay: 1.25,
    intensityNight: 1.9,
    maxDistanceMeters: 5.5,
  },
  {
    lightId: "zone_2b_battery_overlook_pt_03",
    position: [-3.85, 2.05, -2.9],
    colorDay: "#d8e9ff",
    colorNight: "#79b4f2",
    intensityDay: 1.05,
    intensityNight: 1.6,
    maxDistanceMeters: 5.5,
  },
  {
    lightId: "zone_2b_battery_overlook_pt_04",
    position: [0.0, 1.25, 0.0],
    colorDay: "#ffe5b8",
    colorNight: "#ffc470",
    intensityDay: 1.1,
    intensityNight: 1.55,
    maxDistanceMeters: 5.5,
  },
  {
    lightId: "zone_2b_battery_overlook_pt_05",
    position: [-4.1, 2.15, 1.8],
    colorDay: "#d5e4f0",
    colorNight: "#6fa4d8",
    intensityDay: 0.95,
    intensityNight: 1.45,
    maxDistanceMeters: 5.5,
  },
  {
    lightId: "zone_2b_battery_overlook_pt_06",
    position: [2.8, 2.0, 4.4],
    colorDay: "#ffe0b2",
    colorNight: "#ffbc68",
    intensityDay: 1.0,
    intensityNight: 1.5,
    maxDistanceMeters: 5.5,
  },
] as const;

function buildEucalyptusTransforms(tier: GraphicsTierId): readonly InstanceTransformSpec[] {
  const count = tier === "ultra" ? 32 : tier === "laptop" ? 22 : 14;
  return Array.from({ length: count }, (_, idx) => {
    const isWestSide = idx % 3 !== 0;
    const x = isWestSide
      ? -5.1 - (idx % 4) * 0.45
      : 5.2 + (idx % 3) * 0.45;
    const z = -3.8 + (idx * 0.65) % 8.8;
    const tilt = ((idx % 5) - 2) * 0.035;
    return {
      position: [x, 2.8, z] as const,
      rotation: [tilt, idx * 0.5, -tilt * 0.8] as const,
    };
  });
}

function buildAnchorBoltTransforms(tier: GraphicsTierId): readonly InstanceTransformSpec[] {
  const count = tier === "ultra" ? 48 : tier === "laptop" ? 36 : 24;
  const radius = 1.15;
  return Array.from({ length: count }, (_, idx) => {
    const angle = (idx / count) * Math.PI * 2;
    return {
      position: [
        Math.cos(angle) * radius,
        0.52,
        Math.sin(angle) * radius,
      ] as const,
    };
  });
}

function buildRailingTransforms(tier: GraphicsTierId): readonly InstanceTransformSpec[] {
  const count = tier === "ultra" ? 36 : tier === "laptop" ? 28 : 18;
  return Array.from({ length: count }, (_, idx) => ({
    position: [-5.1 + (idx / Math.max(1, count - 1)) * 10.2, 1.32, -4.3] as const,
  }));
}

const EUCALYPTUS_TRANSFORMS_BY_TIER: Readonly<Record<GraphicsTierId, readonly InstanceTransformSpec[]>> = {
  mobile: buildEucalyptusTransforms("mobile"),
  laptop: buildEucalyptusTransforms("laptop"),
  ultra: buildEucalyptusTransforms("ultra"),
};

const ANCHOR_BOLT_TRANSFORMS_BY_TIER: Readonly<Record<GraphicsTierId, readonly InstanceTransformSpec[]>> = {
  mobile: buildAnchorBoltTransforms("mobile"),
  laptop: buildAnchorBoltTransforms("laptop"),
  ultra: buildAnchorBoltTransforms("ultra"),
};

const RAILING_TRANSFORMS_BY_TIER: Readonly<Record<GraphicsTierId, readonly InstanceTransformSpec[]>> = {
  mobile: buildRailingTransforms("mobile"),
  laptop: buildRailingTransforms("laptop"),
  ultra: buildRailingTransforms("ultra"),
};

export function Zone2bBatteryOverlookScene({
  graphicsTier,
  timeOfDay,
  sleuthMode,
}: ZoneSceneProps): ReactElement {
  const enableShadows = graphicsTier !== "mobile";
  const radialSegments = graphicsTier === "ultra" ? 16 : graphicsTier === "laptop" ? 12 : 8;
  const isNight = timeOfDay !== "day";
  const eucalyptusTransforms = EUCALYPTUS_TRANSFORMS_BY_TIER[graphicsTier];
  const anchorBoltTransforms = ANCHOR_BOLT_TRANSFORMS_BY_TIER[graphicsTier];
  const railingTransforms = RAILING_TRANSFORMS_BY_TIER[graphicsTier];

  return (
    <PbrScope tier={graphicsTier}>
    <group name={ZONE_ID}>
      <PresidioFogAtmosphere
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        isOutdoor={true}
      />
      <PresidioShadowRig
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        isOutdoor={true}
        ultraAllowsSecondShadowLight={true}
        keyPosition={[-6.5, 9.2, -5.5]}
        rimPosition={[4.8, 4.6, -2.2]}
      />
      <PresidioPointLightPool
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        lights={BATTERY_POINT_LIGHTS}
        tierCap={{ mobile: 2, laptop: 4, ultra: 6 }}
      />

      {/* Pacific approaches north of the bluff, beyond the walk bounds. */}
      <WaterSurface tier={graphicsTier} preset={waterPresetForTimeOfDay(timeOfDay)} position={[0, -3, -130]} size={[420, 220]} />

      {/* Endicott Concrete Coastal Battery Emplacement & Gun Pit */}
      <group name="endicott-coastal-battery-concrete">
        {/* Weathered concrete battery deck & coastal bluff terrain */}
        <mesh position={[0, -0.06, 0.5]} receiveShadow={true} castShadow={false}>
          <boxGeometry
            args={[
              13.2,
              0.12,
              12.2,
              graphicsTier === "ultra" ? 80 : graphicsTier === "laptop" ? 52 : 30,
              2,
              graphicsTier === "ultra" ? 80 : graphicsTier === "laptop" ? 52 : 30,
            ]}
          />
          <Pbr kind="concrete" color="#7a807d" />
        </mesh>

        {/* Sunken circular disappearing-carriage gun well */}
        <mesh position={[0, 0.22, 0.0]} receiveShadow={true} castShadow={enableShadows}>
          <cylinderGeometry args={[1.38, 1.48, 0.44, 48, 8]} />
          <Pbr kind="concrete" color="#686e6b" />
        </mesh>
        {/* Cast-iron traverse degree ring inside gun pit */}
        <mesh position={[0, 0.46, 0.0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={true}>
          <ringGeometry args={[0.92, 1.28, 64, 4]} />
          <Pbr kind="wroughtIron" color="#4c5559" />
        </mesh>

        {/* Seaward Endicott Concrete Parapet Breastwork */}
        <mesh position={[0, 0.62, -4.65]} receiveShadow={true} castShadow={enableShadows}>
          <boxGeometry args={[11.6, 1.24, 0.85]} />
          <Pbr kind="concrete" color="#707673" />
        </mesh>

        {/* Encrypted US Army Azimuth & Foghorn Acoustic Plaque + Helmholtz Pedestal */}
        <group position={[0.0, 1.24, -4.2]} name="azimuth-plaque-and-resonator">
          <mesh position={[-0.4, 0.04, 0]} rotation={[-0.45, 0, 0]} castShadow={enableShadows}>
            <boxGeometry args={[0.64, 0.04, 0.44]} />
            <Pbr kind="brass" color="#a8843c" />
          </mesh>
          {/* Brass Helmholtz acoustic resonator cylinder on mounting cradle */}
          <mesh position={[0.52, 0.12, 0.06]} rotation={[0.18, 0.54, 0]} castShadow={enableShadows}>
            <cylinderGeometry args={[0.08, 0.11, 0.36, 14]} />
            <Pbr kind="brass" color="#cf9f42" />
          </mesh>
        </group>

        {/* East Magazine Casemate Wall & Sliding Coastal Map Rack (hiding Zone 2C Bunker) */}
        <group position={[4.95, 0.0, -1.2]} name="battery-magazine-and-map-rack">
          <mesh position={[0.35, 1.45, 0]} receiveShadow={true} castShadow={enableShadows}>
            <boxGeometry args={[0.9, 2.9, 5.8]} />
            <Pbr kind="concrete" color="#656b68" />
          </mesh>
          {/* Sliding steel coastal defense map rack */}
          <mesh position={[-0.14, 1.32, 0.0]} castShadow={enableShadows} receiveShadow={true}>
            <boxGeometry args={[0.12, 2.15, 1.65]} />
            <Pbr kind="wroughtIron" color="#4c5a53" />
          </mesh>
          {/* Concealed steel blast-door seam behind map rack */}
          <mesh position={[-0.08, 1.22, -0.35]} castShadow={false} receiveShadow={true}>
            <boxGeometry args={[0.08, 2.05, 1.15]} />
            <Pbr kind="wroughtIron" color="#3c464c" />
          </mesh>
        </group>

        {/* Distant Golden Gate Bridge South Tower Silhouette in Fog */}
        <group position={[-4.5, 0.0, -11.5]} name="golden-gate-south-tower-silhouette">
          <mesh position={[-0.65, 4.2, 0]} castShadow={false}>
            <boxGeometry args={[0.38, 8.4, 0.38]} />
            <meshStandardMaterial
              color="#9e3b28"
              emissive={isNight ? "#4f1c12" : "#2e100a"}
              emissiveIntensity={0.28}
              roughness={0.72}
              metalness={0.35}
            />
          </mesh>
          <mesh position={[0.65, 4.2, 0]} castShadow={false}>
            <boxGeometry args={[0.38, 8.4, 0.38]} />
            <meshStandardMaterial
              color="#9e3b28"
              emissive={isNight ? "#4f1c12" : "#2e100a"}
              emissiveIntensity={0.28}
              roughness={0.72}
              metalness={0.35}
            />
          </mesh>
          <mesh position={[0, 6.4, 0]} castShadow={false}>
            <boxGeometry args={[1.65, 0.34, 0.34]} />
            <meshStandardMaterial color="#9e3b28" roughness={0.72} metalness={0.35} />
          </mesh>
        </group>
      </group>

      {/* Instanced Eucalyptus Trunks, Gun-Pit Anchor Bolts & Iron Safety Railings */}
      <InstancedEucalyptusTrunks
        transforms={eucalyptusTransforms}
        radialSegments={radialSegments}
        castShadow={enableShadows}
      />
      <InstancedGunPitAnchorBolts
        transforms={anchorBoltTransforms}
        radialSegments={radialSegments}
        castShadow={enableShadows}
      />
      <InstancedIronSafetyRailings
        transforms={railingTransforms}
        radialSegments={radialSegments}
        castShadow={enableShadows}
      />

      <PresidioHotspotMarkers hotspots={BATTERY_HOTSPOTS} sleuthMode={sleuthMode} />
    </group>
    </PbrScope>
  );
}
