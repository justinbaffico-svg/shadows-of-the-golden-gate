/**
 * Legacy procedural room of this zone (pre-level shell). Not part of the production graph: every
 * zone is hosted by a continuous level, which mounts only the `Props` in ./zone_2a_military_archive.tsx.
 */
import type { ReactElement } from "react";
import { Pbr, PbrScope } from "../shared/materials.js";
import type { GraphicsTierId } from "../../contracts/graphics.js";
import type { ZoneSceneProps } from "../types.js";
import {
  InstancedBrickPilasters,
  InstancedMahoganyCatalogDrawers,
  InstancedOrdnanceMapMoldings,
  PresidioFogAtmosphere,
  PresidioHotspotMarkers,
  PresidioPointLightPool,
  PresidioShadowRig,
  type InstanceTransformSpec,
  type PresidioPointLightRigSpec,
} from "./kit.js";
import {
  ZONE_ID,
  ARCHIVE_HOTSPOTS,
} from "./zone_2a_military_archive.js";

const ARCHIVE_POINT_LIGHTS: readonly PresidioPointLightRigSpec[] = [
  {
    lightId: "zone_2a_military_archive_pt_01",
    position: [-3.9, 1.55, 1.1],
    colorDay: "#ffcf86",
    colorNight: "#ffb65c",
    intensityDay: 1.35,
    intensityNight: 1.85,
    maxDistanceMeters: 5.5,
  },
  {
    lightId: "zone_2a_military_archive_pt_02",
    position: [0.0, 2.45, 0.0],
    colorDay: "#ffe2b0",
    colorNight: "#ffc978",
    intensityDay: 1.5,
    intensityNight: 1.9,
    maxDistanceMeters: 5.5,
  },
  {
    lightId: "zone_2a_military_archive_pt_03",
    position: [3.85, 1.55, 0.9],
    colorDay: "#ffdba4",
    colorNight: "#ffbe6b",
    intensityDay: 1.3,
    intensityNight: 1.75,
    maxDistanceMeters: 5.5,
  },
  {
    lightId: "zone_2a_military_archive_pt_04",
    position: [-1.8, 2.35, -3.4],
    colorDay: "#ffd296",
    colorNight: "#f7a94c",
    intensityDay: 1.15,
    intensityNight: 1.55,
    maxDistanceMeters: 5.5,
  },
  {
    lightId: "zone_2a_military_archive_pt_05",
    position: [2.6, 2.35, -3.2],
    colorDay: "#d8e6f5",
    colorNight: "#7eb0e2",
    intensityDay: 1.1,
    intensityNight: 1.4,
    maxDistanceMeters: 5.5,
  },
  {
    lightId: "zone_2a_military_archive_pt_06",
    position: [0.0, 2.6, 4.2],
    colorDay: "#ffe0b2",
    colorNight: "#ffbc69",
    intensityDay: 1.2,
    intensityNight: 1.5,
    maxDistanceMeters: 5.5,
  },
] as const;

function buildDrawerTransforms(tier: GraphicsTierId): readonly InstanceTransformSpec[] {
  const rows = tier === "ultra" ? 8 : tier === "laptop" ? 8 : 6;
  const cols = tier === "ultra" ? 12 : tier === "laptop" ? 8 : 6;
  const list: InstanceTransformSpec[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      list.push({
        position: [-3.4 + c * 0.42, 0.35 + r * 0.22, -4.12],
      });
    }
  }
  return list;
}

function buildMapMoldingTransforms(tier: GraphicsTierId): readonly InstanceTransformSpec[] {
  const count = tier === "ultra" ? 32 : tier === "laptop" ? 24 : 14;
  return Array.from({ length: count }, (_, idx) => {
    const onWestWall = idx % 2 === 0;
    const slot = Math.floor(idx / 2);
    const z = -3.8 + (slot % 8) * 1.05;
    const y = 1.65 + Math.floor(slot / 8) * 0.85;
    return {
      position: [onWestWall ? -5.32 : 5.32, y, z] as const,
      rotation: [0, onWestWall ? Math.PI / 2 : -Math.PI / 2, 0] as const,
    };
  });
}

function buildPilasterTransforms(tier: GraphicsTierId): readonly InstanceTransformSpec[] {
  const count = tier === "ultra" ? 20 : tier === "laptop" ? 16 : 12;
  return Array.from({ length: count }, (_, idx) => {
    const side = idx % 2 === 0 ? -5.38 : 5.38;
    const zSlot = Math.floor(idx / 2);
    return {
      position: [side, 1.9, -4.4 + zSlot * 1.05] as const,
    };
  });
}

const DRAWER_TRANSFORMS_BY_TIER: Readonly<Record<GraphicsTierId, readonly InstanceTransformSpec[]>> = {
  mobile: buildDrawerTransforms("mobile"),
  laptop: buildDrawerTransforms("laptop"),
  ultra: buildDrawerTransforms("ultra"),
};

const MAP_MOLDING_TRANSFORMS_BY_TIER: Readonly<Record<GraphicsTierId, readonly InstanceTransformSpec[]>> = {
  mobile: buildMapMoldingTransforms("mobile"),
  laptop: buildMapMoldingTransforms("laptop"),
  ultra: buildMapMoldingTransforms("ultra"),
};

const PILASTER_TRANSFORMS_BY_TIER: Readonly<Record<GraphicsTierId, readonly InstanceTransformSpec[]>> = {
  mobile: buildPilasterTransforms("mobile"),
  laptop: buildPilasterTransforms("laptop"),
  ultra: buildPilasterTransforms("ultra"),
};

export function Zone2aMilitaryArchiveScene({
  graphicsTier,
  timeOfDay,
  sleuthMode,
}: ZoneSceneProps): ReactElement {
  const enableShadows = graphicsTier !== "mobile";
  const isNight = timeOfDay !== "day";
  const drawerTransforms = DRAWER_TRANSFORMS_BY_TIER[graphicsTier];
  const mapMoldingTransforms = MAP_MOLDING_TRANSFORMS_BY_TIER[graphicsTier];
  const pilasterTransforms = PILASTER_TRANSFORMS_BY_TIER[graphicsTier];

  return (
    <PbrScope tier={graphicsTier}>
    <group name={ZONE_ID}>
      <PresidioFogAtmosphere
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        isOutdoor={false}
      />
      <PresidioShadowRig
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        isOutdoor={false}
        ultraAllowsSecondShadowLight={true}
        keyPosition={[2.4, 4.3, 2.2]}
        rimPosition={[-3.6, 3.9, -2.5]}
      />
      <PresidioPointLightPool
        graphicsTier={graphicsTier}
        timeOfDay={timeOfDay}
        lights={ARCHIVE_POINT_LIGHTS}
        tierCap={{ mobile: 2, laptop: 4, ultra: 6 }}
      />

      {/* 1860s Montgomery Street Barracks Reading Room Shell */}
      <group name="archive-barracks-architecture">
        {/* Heart-pine & oak parquet reading room floor */}
        <mesh
          position={[0, -0.04, 0.5]}
          receiveShadow={true}
          castShadow={false}
        >
          <boxGeometry args={[11.2, 0.08, 11.2]} />
          <Pbr kind="woodFloor" color="#5a3d2a" />
        </mesh>

        {/* Coffered timber barracks ceiling */}
        <mesh position={[0, 4.1, 0.5]} receiveShadow={false} castShadow={false}>
          <boxGeometry args={[11.2, 0.14, 11.2]} />
          <Pbr kind="varnishedWood" color="#4a3322" />
        </mesh>

        {/* North, South, East, West 1860s red-brick perimeter walls */}
        <mesh position={[0, 2.0, -4.75]} receiveShadow={true} castShadow={enableShadows}>
          <boxGeometry args={[11.2, 4.0, 0.28]} />
          <Pbr kind="redBrick" color="#7a4538" />
        </mesh>
        <mesh position={[0, 2.0, 5.95]} receiveShadow={true} castShadow={enableShadows}>
          <boxGeometry args={[11.2, 4.0, 0.28]} />
          <Pbr kind="redBrick" color="#7a4538" />
        </mesh>
        <mesh position={[-5.55, 2.0, 0.5]} receiveShadow={true} castShadow={enableShadows}>
          <boxGeometry args={[0.28, 4.0, 11.0]} />
          <Pbr kind="redBrick" color="#804a3c" />
        </mesh>
        <mesh position={[5.55, 2.0, 0.5]} receiveShadow={true} castShadow={enableShadows}>
          <boxGeometry args={[0.28, 4.0, 11.0]} />
          <Pbr kind="redBrick" color="#804a3c" />
        </mesh>

        {/* Frosted arched barracks window panes along West/East walls */}
        {[-2.2, 0.4, 3.0].map((zPos, i) => (
          <mesh
            key={`barracks-window-${i}`}
            position={[-5.38, 2.35, zPos]}
            rotation={[0, Math.PI / 2, 0]}
            castShadow={false}
            receiveShadow={false}
          >
            <planeGeometry args={[1.15, 2.1]} />
            <meshStandardMaterial
              color={isNight ? "#24374d" : "#cad8e3"}
              emissive={isNight ? "#1a2b40" : "#8ea7ba"}
              emissiveIntensity={isNight ? 0.35 : 0.55}
              roughness={0.25}
              metalness={0.1}
            />
          </mesh>
        ))}

        {/* North-East Heavy Oak & Brass Doorway to Battery Overlook (Zone 2B) */}
        <group position={[3.35, 1.15, -4.55]} name="battery-overlook-doorway">
          <mesh castShadow={enableShadows} receiveShadow={true}>
            <boxGeometry args={[1.35, 2.3, 0.16]} />
            <Pbr kind="varnishedWood" color="#4d3220" />
          </mesh>
          <mesh position={[-0.48, -0.05, 0.1]} castShadow={false}>
            <sphereGeometry args={[0.045, 10, 10]} />
            <Pbr kind="brass" color="#d2a64a" />
          </mesh>
        </group>
      </group>

      {/* Instanced Architectural & Archival Kit Batches */}
      <InstancedBrickPilasters
        transforms={pilasterTransforms}
        graphicsTier={graphicsTier}
        castShadow={enableShadows}
      />
      <InstancedMahoganyCatalogDrawers
        transforms={drawerTransforms}
        graphicsTier={graphicsTier}
        castShadow={enableShadows}
      />
      <InstancedOrdnanceMapMoldings
        transforms={mapMoldingTransforms}
        graphicsTier={graphicsTier}
        castShadow={enableShadows}
      />

      {/* Central 1864 San Francisco Harbor & Golden Gate Topographic Relief Table */}
      <group position={[0.0, 0.0, 0.0]} name="harbor-relief-table-1864">
        <mesh position={[0, 0.48, 0]} castShadow={enableShadows} receiveShadow={true}>
          <boxGeometry args={[2.75, 0.96, 1.62, 6, 4, 6]} />
          <Pbr kind="varnishedWood" color="#563222" />
        </mesh>
        {/* High-detail bathymetric & topographic 1864 SF Bay water/shoreline relief grid */}
        <mesh position={[0, 0.98, 0]} receiveShadow={true} castShadow={enableShadows}>
          <boxGeometry
            args={[
              2.5,
              0.04,
              1.38,
              graphicsTier === "ultra" ? 80 : graphicsTier === "laptop" ? 50 : 28,
              2,
              graphicsTier === "ultra" ? 80 : graphicsTier === "laptop" ? 50 : 28,
            ]}
          />
          <meshStandardMaterial color="#254759" roughness={0.32} metalness={0.35} />
        </mesh>
        {/* Sculpted miniature headlands: Fort Point, Alcatraz Island, Point Lobos */}
        <mesh position={[-0.78, 1.05, -0.22]} castShadow={enableShadows}>
          <coneGeometry args={[0.28, 0.18, 24, 8]} />
          <Pbr kind="plaster" color="#8f6d46" />
        </mesh>
        <mesh position={[0.42, 1.04, 0.08]} castShadow={enableShadows}>
          <cylinderGeometry args={[0.18, 0.24, 0.14, 24, 6]} />
          <Pbr kind="plaster" color="#a68354" />
        </mesh>
        <mesh position={[-0.95, 1.06, 0.38]} castShadow={enableShadows}>
          <coneGeometry args={[0.25, 0.2, 24, 8]} />
          <Pbr kind="plaster" color="#8a6a46" />
        </mesh>
      </group>

      {/* Chief Curator Mahogany Desk, Locked Ordnance Drawer & Banker's Lamp */}
      <group position={[-4.2, 0.0, 1.1]} name="curator-mahogany-desk">
        <mesh position={[0, 0.44, 0]} castShadow={enableShadows} receiveShadow={true}>
          <boxGeometry args={[1.38, 0.88, 1.92]} />
          <Pbr kind="varnishedWood" color="#52291c" />
        </mesh>
        {/* Locked Ordnance Drawer front with brass keyhole escutcheon */}
        <mesh position={[0.7, 0.68, 0.0]} castShadow={false}>
          <boxGeometry args={[0.04, 0.22, 0.56]} />
          <Pbr kind="varnishedWood" color="#6c3825" />
        </mesh>
        {/* Emerald-shade brass banker's lamp */}
        <mesh position={[0.18, 1.05, -0.45]} castShadow={false}>
          <cylinderGeometry args={[0.14, 0.18, 0.16, 12]} />
          <meshStandardMaterial
            color="#1c6b48"
            emissive="#195c3d"
            emissiveIntensity={0.45}
            roughness={0.28}
            metalness={0.35}
          />
        </mesh>
      </group>

      {/* Signal Corps Telegraph Exhibit, Lightbox & Myer Wig-Wag Cipher Station */}
      <group position={[4.15, 0.0, 0.85]} name="signal-corps-telegraph-lightbox">
        <mesh position={[0, 0.46, 0]} castShadow={enableShadows} receiveShadow={true}>
          <boxGeometry args={[1.32, 0.92, 2.05]} />
          <Pbr kind="varnishedWood" color="#5a3324" />
        </mesh>
        {/* Illuminated glass lightbox for torn 1864 Point Lobos telegraph strips */}
        <mesh position={[-0.12, 0.95, 0.0]} receiveShadow={false}>
          <boxGeometry args={[0.72, 0.05, 0.98]} />
          <meshStandardMaterial
            color="#fff4d2"
            emissive="#ffdf9a"
            emissiveIntensity={0.62}
            roughness={0.22}
            metalness={0.1}
          />
        </mesh>
        {/* Brass concentric Myer Wig-Wag cipher disc mount */}
        <mesh position={[-0.1, 0.99, 0.28]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.09, 0.19, 24]} />
          <Pbr kind="brass" color="#d4a84f" />
        </mesh>
      </group>

      {/* Wig-Wag Signal Flags & 1854 Gold Rush Bullion Manifest Display Case */}
      <group position={[-4.25, 0.0, -2.4]} name="wigwag-and-gold-rush-cases">
        <mesh position={[0, 0.85, 0]} castShadow={enableShadows} receiveShadow={true}>
          <boxGeometry args={[1.1, 1.7, 1.75]} />
          <Pbr kind="varnishedWood" color="#4e2c20" />
        </mesh>
      </group>

      <PresidioHotspotMarkers hotspots={ARCHIVE_HOTSPOTS} sleuthMode={sleuthMode} />
    </group>
    </PbrScope>
  );
}
