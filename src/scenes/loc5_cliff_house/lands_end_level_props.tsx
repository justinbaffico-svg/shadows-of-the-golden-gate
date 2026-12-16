import { useEffect, useMemo, type JSX, type ReactNode } from "react";
import { CanvasTexture, DoubleSide, SRGBColorSpace } from "three";
import {
  CHEST_CONTENTS_GATE, CHEST_HINGE, CHEST_ORIGIN, CULVERT_WHEEL_GATE, DIARY_DECAL, DIARY_PAGE_TOP, DIARY_Z,
  LANDS_END_DECALS, LANDS_END_ZONES, REFITTED_WHEEL_GATE, SLUICE_SOLVED, STEREOSCOPE_GATE, type LandsEndZoneId,
} from "../../data/finds/lands-end.js";
import { storyGateOpen } from "../../state/hotspots.js";
import { decalGeometry, LandsEndFinds, useLandsEndAtlas } from "./LandsEndFinds.js";
import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { ZoneSceneProps } from "../types.js";
import landsEndMarkers from "../../levels/data/level_5a_lands_end.markers.json";
import { useGameStore } from "../../state/index.js";
import { MergedMesh, box, countTriangles, cylinder, span, torus } from "../loc1_victorian/merged-props.js";
import { Pbr } from "../shared/materials.js";
import { useWorldStage } from "../../puzzles/world/store.js";
import { WaterSurface, waterPresetForTimeOfDay } from "../shared/water.js";

type Vec3 = readonly [number, number, number];

/** Level-space (three.js) water planes; heights match the level script's basins, tunnel and channel. */
export const LANDS_END_WATER = {
  ocean: { position: [25, -3.0, -110] as Vec3, size: [1600, 1600] as const },
  baths: { x: 27.5, z: -26.375, size: [26.6, 15.85] as const, flooded: -0.42, drained: -1.35 },
  tunnel: { position: [42.71, 0.1, -24.2] as Vec3, size: [2.58, 2.36] as const },
  channel: { position: [49.7, -0.7, -25.85] as Vec3, size: [6.16, 2.26] as const },
} as const;

function originOf(zoneId: LandsEndZoneId) {
  const zone = landsEndMarkers.zones.find((entry) => entry.zoneId === zoneId);
  if (!zone) throw new Error(`level_5a_lands_end markers have no zone ${zoneId}`);
  return zone.origin;
}

/** Undoes the zone-origin transform LevelScene applies to a zone's Props: children are in level space. */
function LevelSpace({ zoneId, children }: { readonly zoneId: LandsEndZoneId; readonly children: ReactNode }) {
  const origin = originOf(zoneId);
  const [ox = 0, oy = 0, oz = 0] = origin.position;
  return (
    <group rotation={[0, (-origin.yawQuarterTurns * Math.PI) / 2, 0]}>
      <group position={[-ox, -oy, -oz]}>{children}</group>
    </group>
  );
}

export function LandsEndWater({ owner, graphicsTier, timeOfDay }: ZoneSceneProps & { readonly owner: LandsEndZoneId }) {
  const zoneId = useGameStore((state) => state.progress.zoneId);
  const drained = useGameStore((state) => state.progress.flags.includes(SLUICE_SOLVED));
  const gauging = useWorldStage(s => s.mount !== null && s.status === "ready" && s.shown?.puzzleId === "puzzle_17_sutro_tide_sluice_wheel");
  if (zoneId !== owner) return null;
  const preset = waterPresetForTimeOfDay(timeOfDay);
  const { ocean, baths, tunnel, channel } = LANDS_END_WATER;
  return (
    <LevelSpace zoneId={owner}>
      <group name="lands-end-water">
        <WaterSurface bayView="landsEnd" tier={graphicsTier} preset={preset} position={ocean.position} size={ocean.size} />
        {owner !== "zone_5a3_basalt_sea_cave" && (
          <WaterSurface
            tier={graphicsTier}
            preset={preset}
            look={{ deep: timeOfDay === "day" ? "#1b3431" : "#06100f", choppiness: 0.3 }}
            position={gauging ? [21.45, baths.flooded, -25.1] : [baths.x, drained ? baths.drained : baths.flooded, baths.z]}
            size={gauging ? [9.86, 8.96] : baths.size}
            scale={1 / 4}
          />
        )}
        {owner === "zone_5a2_sutro_baths_ruins" && !drained && (
          <WaterSurface tier={graphicsTier} preset="tidalSlip" position={tunnel.position} size={tunnel.size} scale={1 / 3} />
        )}
        {owner === "zone_5a3_basalt_sea_cave" && (
          <WaterSurface tier={graphicsTier} preset="tidalSlip" position={channel.position} size={channel.size} scale={1 / 3} />
        )}
      </group>
    </LevelSpace>
  );
}

// ---------------------------------------------------------------------------------------
// Cast-iron valve handwheel (the loose one on the terrace, and gate 4's once refitted)
// ---------------------------------------------------------------------------------------

/** Spoked handwheel in its own XY plane (axis +Z): rim, five spokes, hub and a squared boss. */
function buildHandwheel() {
  const parts = [torus(0.27, 0.028, 6, 18, [0, 0, 0])];
  for (let k = 0; k < 5; k += 1) {
    const a = (k * 2 * Math.PI) / 5 + 0.3;
    parts.push(box([0.034, 0.22, 0.026], [Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0], [0, 0, a - Math.PI / 2]));
  }
  // Four walls leave the square through-bore open.
  for (const side of [-1, 1]) {
    parts.push(box([0.024, 0.112, 0.088], [side * 0.034, 0, 0]));
    parts.push(box([0.024, 0.044, 0.088], [0, side * 0.034, 0]));
  }
  return parts;
}

const HANDWHEEL_TRIANGLES = countTriangles(buildHandwheel);

function WheelStamp() {
  const stamp = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#c4a981";
    ctx.font = "bold 24px serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("SUTRO GATE NO. 4", 128, 32, 246);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return texture;
  }, []);
  useEffect(() => () => stamp.dispose(), [stamp]);
  return (
    <mesh position={[0, 0.034, 0.0445]}>
      <planeGeometry args={[0.080, 0.020]} />
      <meshStandardMaterial map={stamp} transparent roughness={0.86} polygonOffset polygonOffsetFactor={-1} />
    </mesh>
  );
}

export function CulvertSluiceWheel() {
  const visible = useGameStore(state => storyGateOpen(state.progress, CULVERT_WHEEL_GATE));
  if (!visible) return null;
  return (
    <group name="culvert-sluice-wheel" position={[-6.68, 0.22, -2.1]} rotation={[-0.92, 0.38, -0.12]}>
      <MergedMesh name="culvert-sluice-wheel-iron" build={buildHandwheel}>
        <Pbr kind="rustedSteel" color="#8a5a3c" />
      </MergedMesh>
      <WheelStamp />
    </group>
  );
}

// ---------------------------------------------------------------------------------------
// 5a1 Lands End terrace
// ---------------------------------------------------------------------------------------

export function LandsEndTerraceProps(props: ZoneSceneProps): JSX.Element {
  return (
    <group name="zone_5a1_lands_end_terrace_props">
      <CulvertSluiceWheel />
      <LandsEndFinds zone={LANDS_END_ZONES.terrace} />
      <LandsEndWater {...props} owner="zone_5a1_lands_end_terrace" />
    </group>
  );
}

// ---------------------------------------------------------------------------------------
// 5a2 Sutro Baths ruins
// ---------------------------------------------------------------------------------------

/** Gate 4's handwheel seat in zone-local metres (the glb stanchion's boss, pedestal on the west side). */
export const GATE4_WHEEL_POSITION: Vec3 = [5.4, 1.06, -4.42];

export function Gate4RefittedWheel({ position = GATE4_WHEEL_POSITION }: { readonly position?: Vec3 }) {
  const refitted = useGameStore(state => storyGateOpen(state.progress, REFITTED_WHEEL_GATE));
  if (!refitted) return null;
  return (
    <group name="gate4-refitted-wheel" position={position}>
      <MergedMesh name="sluice-gate-4-wheel-iron" build={buildHandwheel}>
        <Pbr kind="castIron" color="#6d4d3b" />
      </MergedMesh>
      <WheelStamp />
    </group>
  );
}

export function SutroBathsProps(props: ZoneSceneProps): JSX.Element {
  return (
    <group name="zone_5a2_sutro_baths_ruins_props">
      <Gate4RefittedWheel />
      <LandsEndFinds zone={LANDS_END_ZONES.baths} />
      <LandsEndWater {...props} owner="zone_5a2_sutro_baths_ruins" />
    </group>
  );
}

// ---------------------------------------------------------------------------------------
// 5a3 basalt sea cave: the copper chest, the 1907 journal and the brass stereoscope
// ---------------------------------------------------------------------------------------

/** Chest body on the ledge (ledge top at 0.96): riveted copper carcass with banding. */
function buildChestBody() {
  const parts = [
    span([-0.39, 0.975, -0.26], [0.39, 1.035, 0.26]),
    span([-0.39, 1.035, -0.26], [0.39, 1.29, -0.232]),
    span([-0.39, 1.035, 0.232], [0.39, 1.29, 0.26]),
    span([-0.39, 1.035, -0.232], [-0.362, 1.29, 0.232]),
    span([0.362, 1.035, -0.232], [0.39, 1.29, 0.232]),
  ];
  for (const x of [-0.33, 0.33]) {
    for (const z of [-0.2, 0.2]) parts.push(box([0.07, 0.019, 0.07], [x, 0.968, z]));
  }
  return parts;
}

function buildChestBands() {
  const parts = [];
  for (const z of [-0.272, 0.266]) {
    parts.push(box([0.804, 0.031, 0.012], [0, 1.017, z]));
    for (const x of [-0.24, 0.24]) parts.push(box([0.048, 0.252, 0.014], [x, 1.157, z]));
  }
  for (const x of [-0.375, -0.24, 0.24, 0.375]) {
    for (const y of [1.05, 1.25]) {
      parts.push(cylinder(0.009, 0.009, 0.011, 6, [x, y, 0.278], [Math.PI / 2, 0, 0]));
    }
  }
  for (const x of [-0.41, 0.41]) parts.push(torus(0.05, 0.008, 4, 10, [x, 1.14, 0], [0, Math.PI / 2, 0]));
  parts.push(box([0.11, 0.12, 0.015], [0, 1.16, 0.267]));
  parts.push(torus(0.029, 0.007, 5, 6, [0, 1.16, 0.277]));
  return parts;
}

function buildCedarWool() {
  const parts = [span([-0.359, 1.035, -0.229], [0.359, 1.175, 0.229])];
  for (let i = 0; i < 32; i++) {
    const x = Math.sin(i * 2.4) * 0.31;
    const z = Math.cos(i * 3.7) * 0.2;
    parts.push(box([0.058, 0.007, 0.009], [x, 1.177 + (i % 3) * 0.003, z], [0, i * 1.6, 0]));
  }
  return parts;
}

const DIARY_PAPER_SIZE: Vec3 = [0.224, 0.026, 0.158];
const DIARY_LOCAL_Z = DIARY_Z - CHEST_ORIGIN[2];

/** Lid in the lid group's frame (hinge line at the group origin, the back top edge of the body). */
function buildChestLid() {
  return [span([-0.4, 0.002, 0.0], [0.4, 0.06, 0.54]), span([-0.36, 0.06, 0.04], [0.36, 0.085, 0.5])];
}

function buildLidTrim() {
  return [span([-0.27, 0.06, 0.0], [-0.21, 0.097, 0.54]), span([0.21, 0.06, 0.0], [0.27, 0.097, 0.54]), span([-0.05, -0.04, 0.54], [0.05, 0.05, 0.555])];
}

/** Holmes-pattern stereoscope (group frame): walnut hood, twin brass lens barrels, slide rod and a card. */
function buildStereoscopeBrass() {
  return [
    cylinder(0.022, 0.022, 0.05, 10, [-0.032, 0.0, -0.13], [Math.PI / 2, 0, 0]),
    cylinder(0.022, 0.022, 0.05, 10, [0.032, 0.0, -0.13], [Math.PI / 2, 0, 0]),
    span([-0.008, -0.03, -0.1], [0.008, -0.018, 0.17]),
    span([-0.058, -0.048, 0.118], [0.058, -0.036, 0.138]),
    span([-0.061, -0.048, 0.122], [-0.052, 0.034, 0.138]),
    span([0.052, -0.048, 0.122], [0.061, 0.034, 0.138]),
  ];
}

function buildStereoscopeHood() {
  return [span([-0.075, -0.04, -0.12], [0.075, 0.035, -0.073]), span([-0.012, -0.065, -0.08], [0.012, -0.04, 0.02])];
}

const CHEST_BODY_TRIANGLES = countTriangles(buildChestBody) + countTriangles(buildChestBands) + countTriangles(buildCedarWool);
const CHEST_LID_TRIANGLES = countTriangles(buildChestLid) + countTriangles(buildLidTrim);
const STEREOSCOPE_TRIANGLES = countTriangles(buildStereoscopeBrass) + countTriangles(buildStereoscopeHood) + 2;

function StereoscopePlate() {
  const atlas = useLandsEndAtlas();
  const geometry = useMemo(() => decalGeometry([{
    ...DIARY_DECAL, tile: "cliff_house_1907_photo", center: [0, -0.003, 0.122],
    size: [0.108, 0.072], right: [-1, 0, 0], normal: [0, 0, -1], offset: 0,
  }]), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh name="silvered-1907-glass" geometry={geometry}>
      <meshStandardMaterial map={atlas} transparent opacity={0.82} roughness={0.22} metalness={0.12} side={DoubleSide} forceSinglePass />
    </mesh>
  );
}

export function CopperDispatchChest() {
  const opened = useGameStore(state => storyGateOpen(state.progress, CHEST_CONTENTS_GATE));
  const c3OwnsLid = useGameStore(state => state.cinematic?.definition.id === "C3" || state.seenCinematics.includes("C3"));
  const showStereoscope = useGameStore(state => storyGateOpen(state.progress, STEREOSCOPE_GATE)
    || (storyGateOpen(state.progress, CHEST_CONTENTS_GATE) && state.cinematic?.definition.id === "C4"));
  return (
    <group name="stereoscope-chest-on-ledge" position={CHEST_ORIGIN}>
      <group name="copper-dispatch-chest-body">
        <MergedMesh name="copper-chest-body" build={buildChestBody} castShadow>
          <Pbr kind="copper" color="#7c9a83" />
        </MergedMesh>
        <MergedMesh name="copper-chest-bands" build={buildChestBands}>
          <Pbr kind="brass" color="#9c7a44" />
        </MergedMesh>
        <MergedMesh name="cedar-wool-bed" build={buildCedarWool}>
          <Pbr kind="varnishedWood" color="#8e4d31" />
        </MergedMesh>
      </group>
      {/* The director settles the hinge after C3. Saves that predate C3 use the flag's pose. */}
      <group name="prop-copper_dispatch_chest" position={CHEST_HINGE} rotation={[opened && !c3OwnsLid ? -1.15 : 0, 0, 0]} userData={{ required: "story" }}>
        <MergedMesh name="copper-chest-lid" build={buildChestLid} castShadow>
          <Pbr kind="copper" color="#7c9a83" />
        </MergedMesh>
        <MergedMesh name="copper-chest-lid-trim" build={buildLidTrim}>
          <Pbr kind="brass" color="#9c7a44" />
        </MergedMesh>
      </group>
      {opened && (
        <group name="open-morocco-leather-diary" position={[-0.18, 0, DIARY_LOCAL_Z]}>
          <mesh position={[0, 1.188, 0]}>
            <boxGeometry args={[0.239, 0.030, 0.174]} />
            <Pbr kind="leather" color="#5f2928" />
          </mesh>
          <mesh name="open-diary-paper" position={[0, DIARY_PAGE_TOP - DIARY_PAPER_SIZE[1] / 2, 0]}>
            <boxGeometry args={DIARY_PAPER_SIZE} />
            <Pbr kind="linen" color="#cebc95" />
          </mesh>
        </group>
      )}
      <group name="prop-brass_stereoscope" position={[0.18, 1.244, 0.035]} rotation={[0, Math.PI - 0.25, 0]} userData={{ required: "story" }}>
        {showStereoscope && (
          <>
            <MergedMesh name="stereoscope-brass" build={buildStereoscopeBrass}>
              <Pbr kind="brass" color="#c99846" />
            </MergedMesh>
            <MergedMesh name="stereoscope-hood" build={buildStereoscopeHood}>
              <Pbr kind="varnishedWood" color="#4a2a18" />
            </MergedMesh>
            <StereoscopePlate />
          </>
        )}
      </group>
    </group>
  );
}

export function SeaCaveProps(props: ZoneSceneProps): JSX.Element {
  return (
    <group name="zone_5a3_basalt_sea_cave_props">
      <CopperDispatchChest />
      <LandsEndFinds zone={LANDS_END_ZONES.cave} />
      <LandsEndWater {...props} owner="zone_5a3_basalt_sea_cave" />
    </group>
  );
}

// ---------------------------------------------------------------------------------------
// GPU descriptors of the Props (water planes: 2 triangles, 1 draw each; same on every tier)
// ---------------------------------------------------------------------------------------

function descriptor(triangles: number, drawCalls: number): ZoneGpuDescriptor {
  const tier = { pointLights: [], nonInstancedTriangles: triangles, nonInstancedDrawCalls: drawCalls, instancedMeshes: [], shadowCasterCount: 0, shadowPassTrianglesPerLight: 0 };
  return { mobile: { ...tier, pointLights: [], instancedMeshes: [] }, laptop: { ...tier, pointLights: [], instancedMeshes: [] }, ultra: { ...tier, pointLights: [], instancedMeshes: [] } };
}

const decalTriangles = (zone: LandsEndZoneId) => 2 * LANDS_END_DECALS.filter(decal => decal.zone === zone).length;

/** Wheel, hub stamp, decal batch, ocean and basins. */
export const landsEndTerracePropsGpu = descriptor(HANDWHEEL_TRIANGLES + 6 + decalTriangles(LANDS_END_ZONES.terrace), 5);
/** Worst case across water and puzzle states: wheel, hub stamp, decal batch and three water planes. */
export const sutroBathsPropsGpu = descriptor(HANDWHEEL_TRIANGLES + 8 + decalTriangles(LANDS_END_ZONES.baths), 6);
/** Hollow chest, lid, diary, stereoscope, decal batch and two water planes. */
export const seaCavePropsGpu = descriptor(CHEST_BODY_TRIANGLES + CHEST_LID_TRIANGLES + 24 + STEREOSCOPE_TRIANGLES + 4 + decalTriangles(LANDS_END_ZONES.cave), 13);
