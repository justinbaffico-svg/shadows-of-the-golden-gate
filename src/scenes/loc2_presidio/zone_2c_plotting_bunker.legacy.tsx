/**
 * Legacy procedural room of this zone (pre-level shell). Not part of the production graph: every
 * zone is hosted by a continuous level, which mounts only the `Props` in ./zone_2c_plotting_bunker.tsx.
 */
import type { ReactElement } from "react";
import { Pbr, PbrScope } from "../shared/materials.js";
import type { GraphicsTierId } from "../../contracts/graphics.js";
import type { ZoneSceneProps } from "../types.js";
import {
  InstancedRivetSteelWallRibs,
  InstancedSignalRelayModules,
  PresidioFogAtmosphere,
  PresidioHotspotMarkers,
  PresidioPointLightPool,
  PresidioShadowRig,
  type InstanceTransformSpec,
  type PresidioPointLightRigSpec,
} from "./kit.js";
import {
  ZONE_ID,
  BUNKER_HOTSPOTS,
} from "./zone_2c_plotting_bunker.js";

const BUNKER_POINT_LIGHTS: readonly PresidioPointLightRigSpec[] = [
  {
    lightId: "zone_2c_plotting_bunker_pt_01",
    position: [0.0, 2.35, 0.2],
    colorDay: "#ffcb78",
    colorNight: "#ffb24a",
    intensityDay: 1.45,
    intensityNight: 1.65,
    maxDistanceMeters: 5.5,
  },
  {
    lightId: "zone_2c_plotting_bunker_pt_02",
    position: [0.15, 2.15, -2.55],
    colorDay: "#ffd996",
    colorNight: "#ffbf61",
    intensityDay: 1.3,
    intensityNight: 1.55,
    maxDistanceMeters: 5.5,
  },
  {
    lightId: "zone_2c_plotting_bunker_pt_03",
    position: [2.25, 2.05, 0.35],
    colorDay: "#78e0a8",
    colorNight: "#56cc8d",
    intensityDay: 1.05,
    intensityNight: 1.25,
    maxDistanceMeters: 5.5,
  },
  {
    lightId: "zone_2c_plotting_bunker_pt_04",
    position: [-2.25, 2.05, -1.2],
    colorDay: "#ffbf70",
    colorNight: "#f59d3d",
    intensityDay: 1.0,
    intensityNight: 1.2,
    maxDistanceMeters: 5.5,
  },
  {
    lightId: "zone_2c_plotting_bunker_pt_05",
    position: [0.0, 2.25, 3.3],
    colorDay: "#f28e6b",
    colorNight: "#e86842",
    intensityDay: 0.95,
    intensityNight: 1.15,
    maxDistanceMeters: 5.5,
  },
] as const;

function buildWallRibTransforms(tier: GraphicsTierId): readonly InstanceTransformSpec[] {
  const count = tier === "ultra" ? 32 : tier === "laptop" ? 24 : 16;
  return Array.from({ length: count }, (_, idx) => {
    const side = idx % 2 === 0 ? -3.45 : 3.45;
    const slot = Math.floor(idx / 2);
    const z = -3.2 + (slot / Math.max(1, count / 2 - 1)) * 6.8;
    return {
      position: [side, 1.55, z] as const,
    };
  });
}

function buildRelayModuleTransforms(tier: GraphicsTierId): readonly InstanceTransformSpec[] {
  const count = tier === "ultra" ? 44 : tier === "laptop" ? 32 : 20;
  return Array.from({ length: count }, (_, idx) => {
    const row = idx % 4;
    const col = Math.floor(idx / 4);
    return {
      position: [2.78, 0.48 + row * 0.42, -2.15 + col * 0.42] as const,
    };
  });
}

const WALL_RIB_TRANSFORMS_BY_TIER: Readonly<Record<GraphicsTierId, readonly InstanceTransformSpec[]>> = {
  mobile: buildWallRibTransforms("mobile"),
  laptop: buildWallRibTransforms("laptop"),
  ultra: buildWallRibTransforms("ultra"),
};

const RELAY_MODULE_TRANSFORMS_BY_TIER: Readonly<Record<GraphicsTierId, readonly InstanceTransformSpec[]>> = {
  mobile: buildRelayModuleTransforms("mobile"),
  laptop: buildRelayModuleTransforms("laptop"),
  ultra: buildRelayModuleTransforms("ultra"),
};

export function Zone2cPlottingBunkerScene({
  graphicsTier,
  timeOfDay,
  sleuthMode,
}: ZoneSceneProps): ReactElement {
  const enableShadows = graphicsTier !== "mobile";
  const wallRibTransforms = WALL_RIB_TRANSFORMS_BY_TIER[graphicsTier];
  const relayModuleTransforms = RELAY_MODULE_TRANSFORMS_BY_TIER[graphicsTier];

  return (
    <PbrScope tier={graphicsTier}>
    <group name={ZONE_ID}>
      <PresidioFogAtmosphere
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        isOutdoor={false}
        isHiddenBunker={true}
      />
      <PresidioShadowRig
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        isOutdoor={false}
        ultraAllowsSecondShadowLight={false}
        keyPosition={[0.0, 2.95, 0.25]}
        envPreset="wharfInterior"
      />
      <PresidioPointLightPool
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        lights={BUNKER_POINT_LIGHTS}
        tierCap={{ mobile: 2, laptop: 3, ultra: 5 }}
      />

      {/* Subterranean Reinforced Concrete & Riveted Steel Signal Corps Bunker Shell */}
      <group name="signal-corps-bunker-shell">
        <mesh position={[0, -0.05, 0.2]} receiveShadow={true} castShadow={false}>
          <boxGeometry args={[7.2, 0.1, 8.2]} />
          <Pbr kind="concrete" color="#474d50" />
        </mesh>
        <mesh position={[0, 3.15, 0.2]} receiveShadow={false} castShadow={false}>
          <boxGeometry args={[7.2, 0.14, 8.2]} />
          <Pbr kind="concrete" color="#3a4144" />
        </mesh>
        <mesh position={[0, 1.55, -3.65]} receiveShadow={true} castShadow={enableShadows}>
          <boxGeometry args={[7.2, 3.2, 0.24]} />
          <Pbr kind="concrete" color="#4c5357" />
        </mesh>
        <mesh position={[-3.58, 1.55, 0.2]} receiveShadow={true} castShadow={enableShadows}>
          <boxGeometry args={[0.24, 3.2, 8.0]} />
          <Pbr kind="concrete" color="#4c5357" />
        </mesh>
        <mesh position={[3.58, 1.55, 0.2]} receiveShadow={true} castShadow={enableShadows}>
          <boxGeometry args={[0.24, 3.2, 8.0]} />
          <Pbr kind="concrete" color="#4c5357" />
        </mesh>

        {/* Wheel-Dogged Steel Blast Door & Sliding Battery Map-Rack Entrance (South) */}
        <group position={[0.0, 1.25, 4.12]} name="bunker-steel-blast-door">
          <mesh castShadow={enableShadows} receiveShadow={true}>
            <boxGeometry args={[1.45, 2.35, 0.18]} />
            <Pbr kind="wroughtIron" color="#3c474d" />
          </mesh>
          <mesh position={[0.32, 0.0, -0.12]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.22, 0.03, 8, 16]} />
            <Pbr kind="brass" color="#967434" />
          </mesh>
        </group>
      </group>

      {/* Instanced Rivet-Plate Steel Wall Ribs & Signal Corps Relay Rack Modules */}
      <InstancedRivetSteelWallRibs
        transforms={wallRibTransforms}
        graphicsTier={graphicsTier}
        castShadow={enableShadows}
      />
      <InstancedSignalRelayModules
        transforms={relayModuleTransforms}
        graphicsTier={graphicsTier}
        castShadow={enableShadows}
      />

      {/* Central Coastal Artillery Glass Plotting Board & Range-Table Drums */}
      <group position={[0.0, 0.0, 0.0]} name="coastal-artillery-plotting-table">
        <mesh position={[0, 0.46, 0]} castShadow={enableShadows} receiveShadow={true}>
          <boxGeometry args={[2.18, 0.92, 1.38, 6, 4, 6]} />
          <Pbr kind="wroughtIron" color="#3d4a43" />
        </mesh>
        {/* Backlit Golden Gate Harbor Fire-Control Grid Surface */}
        <mesh position={[0, 0.94, 0]} receiveShadow={false} castShadow={enableShadows}>
          <boxGeometry
            args={[
              1.96,
              0.04,
              1.18,
              graphicsTier === "ultra" ? 64 : graphicsTier === "laptop" ? 42 : 24,
              2,
              graphicsTier === "ultra" ? 64 : graphicsTier === "laptop" ? 42 : 24,
            ]}
          />
          <meshStandardMaterial
            color="#96e6b8"
            emissive="#45b576"
            emissiveIntensity={0.48}
            roughness={0.24}
            metalness={0.18}
          />
        </mesh>
        {/* Brass Plotting Arm & Protractor */}
        <mesh position={[0.12, 0.98, 0.04]} rotation={[0, 0.42, 0]}>
          <boxGeometry args={[1.45, 0.02, 0.06, 4, 1, 2]} />
          <Pbr kind="brass" color="#cfa246" />
        </mesh>
      </group>

      {/* West Mechanical Range-Table Drums */}
      <group position={[-2.85, 0.0, -0.65]} name="mechanical-range-table-drums">
        <mesh position={[0, 0.72, 0]} castShadow={enableShadows} receiveShadow={true}>
          <boxGeometry args={[0.72, 1.44, 2.4]} />
          <Pbr kind="wroughtIron" color="#43504a" />
        </mesh>
        {[-0.65, 0.0, 0.65].map((zOffset, idx) => (
          <mesh
            key={`range-drum-${idx}`}
            position={[0.22, 1.18, zOffset]}
            rotation={[0, 0, Math.PI / 2]}
            castShadow={enableShadows}
          >
            <cylinderGeometry args={[0.22, 0.22, 0.38, 16]} />
            <Pbr kind="brass" color="#b88c3b" />
          </mesh>
        ))}
      </group>

      {/* North Alcove Stolen Museum Crates, 1915 Brass Chimes & Federal Audit Ledger */}
      <group position={[0.0, 0.0, -2.95]} name="stolen-archive-crates-alcove">
        <mesh position={[-0.68, 0.46, 0]} castShadow={enableShadows} receiveShadow={true}>
          <boxGeometry args={[1.15, 0.92, 0.82]} />
          <Pbr kind="varnishedWood" color="#6e5036" />
        </mesh>
        <mesh position={[0.65, 0.44, 0.04]} castShadow={enableShadows} receiveShadow={true}>
          <boxGeometry args={[1.08, 0.88, 0.78]} />
          <Pbr kind="varnishedWood" color="#765639" />
        </mesh>
        {/* Four Tuned 1915 Panama-Pacific Brass Exposition Chimes inside Open Crate */}
        {[-0.22, -0.07, 0.08, 0.23].map((xOff, idx) => (
          <mesh
            key={`brass-chime-${idx}`}
            position={[0.65 + xOff, 0.94, 0.04]}
            rotation={[0, 0, Math.PI / 2]}
            castShadow={enableShadows}
          >
            <cylinderGeometry args={[0.032, 0.032, 0.46 - idx * 0.05, 12]} />
            <Pbr kind="brass" color="#deb24e" />
          </mesh>
        ))}
      </group>

      <PresidioHotspotMarkers hotspots={BUNKER_HOTSPOTS} sleuthMode={sleuthMode} />
    </group>
    </PbrScope>
  );
}
