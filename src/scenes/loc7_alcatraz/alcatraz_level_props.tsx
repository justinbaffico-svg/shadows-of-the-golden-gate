import { useEffect, useMemo, useRef, type JSX, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { ZoneSceneProps } from "../types.js";
import alcatrazMarkers from "../../levels/data/level_7_alcatraz.markers.json";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useGameStore } from "../../state/index.js";
import { storyGateOpen } from "../../state/hotspots.js";
import { MergedMesh, box, countTriangles, cylinder, span, torus } from "../loc1_victorian/merged-props.js";
import { Pbr } from "../shared/materials.js";
import { BAY_SPANS, ISLAND_CENTRE } from "../shared/bay-bridge.js";
import { BayPanorama, shore, type BackdropLayer } from "../shared/backdrop.js";
import { mergeWorldUvParts, type MergePart } from "../shared/world-uv.js";
import {
  ARRIVAL_7A, AlcatrazDoorRelief, AlcatrazFinds, DOOR_GROUP_Z, HATCH_OPEN, POWERED, VAULT_OPEN, addGpu, alcatrazCardsGpu,
} from "./AlcatrazFinds.js";

/**
 * Phase 4, `level_7_alcatraz`: the story-reactive props of the three Alcatraz zones (zone-local metres,
 * mounted by LevelScene under each zone origin) plus two level-space pieces the glb cannot carry:
 *
 *  - the island's own distant panorama (the city to the south, the Golden Gate to the west-south-west,
 *    Marin and Angel Island to the north, the Bay Bridge and the East Bay to the east). No shared backdrop
 *    preset is drawn from Alcatraz (the waterfront presets include the island itself), so it is built here from
 *    the shared builder with the island's own layers, centred on the island;
 *  - the lighthouse's turning beam (both cones in one draw).
 *
 * Both render only while the player is in their owner zone (7a or 7b), so exactly one copy exists on every
 * tier (Laptop and Ultra mount all three zones' Props at once). The bay itself is the level atmosphere's
 * `exterior.water`; the citadel's cistern water is a story prop (`prop-cistern_water`, C10 / S4 cues).
 *
 * Every story-state piece here is listed with its gate, support and line in `ALCATRAZ_PROPS`
 * (`AlcatrazFinds.tsx`); the painted cards are drawn by `AlcatrazFinds` (one draw per zone).
 */

type AlcatrazZoneId = "zone_7a_alcatraz_powerhouse" | "zone_7b_cellhouse_broadway" | "zone_7c_brick_citadel_vault";
type Vec3 = readonly [number, number, number];

const POWER_FLAG = "solved_puzzle_06_alcatraz_powerhouse";
const VAULT_FLAG = "solved_puzzle_13_assay_triad_vault";

/** Level-space (three.js) anchors that match tools/blender/levels/level_7_alcatraz.py. */
export const ALCATRAZ_LEVEL_ANCHORS = {
  /** Lighthouse lens centre (LIGHTHOUSE (-52, 46), lantern 32.5 m). */
  lens: [-52, 32.5, -46] as Vec3,
  /** Island centre the panorama is drawn around. */
  panoramaCentre: ISLAND_CENTRE,
  /** Night haze the panorama recedes into (the atmosphere's night fog). */
  haze: "#0f1824",
} as const;

function originOf(zoneId: AlcatrazZoneId) {
  const zone = alcatrazMarkers.zones.find((entry) => entry.zoneId === zoneId);
  if (!zone) throw new Error(`level_7_alcatraz markers have no zone ${zoneId}`);
  return zone.origin;
}

/** Undoes the zone-origin transform LevelScene applies to a zone's Props: children are in level space. */
function LevelSpace({ zoneId, children }: { readonly zoneId: AlcatrazZoneId; readonly children: ReactNode }) {
  const origin = originOf(zoneId);
  const [ox = 0, oy = 0, oz = 0] = origin.position;
  return (
    <group rotation={[0, (-origin.yawQuarterTurns * Math.PI) / 2, 0]}>
      <group position={[-ox, -oy, -oz]}>{children}</group>
    </group>
  );
}

// ---------------------------------------------------------------------------------------
// The view from the island (original layers; deg 0 = north = three.js -Z, 90 = east)
// ---------------------------------------------------------------------------------------

export const ALCATRAZ_PANORAMA: readonly BackdropLayer[] = [
  shore("marin", 206, -119, 10, 37, -1.4),
  shore("coast", 160, 4, 47, 22, -1.4),
  shore("ridge", 212, 34, 147, 24, -1.4),
  shore("coast", 187, 95, 119, 10, -1.4),
  { kind: "bridge", style: "bay", towers: [[121, 187], [136, 164]], height: 17, water: -1.4, haze: .18 },
  shore("city", 156, 127, 229, 34, -1.4),
  shore("coast", 153, 194, 237, 23, -1.4),
  shore("coast", 186, -102, -66, 23, -1.4),
  BAY_SPANS.alcatraz,
  { kind: "beacon", bearing: 24, distance: 167, height: 3.5 },
];

/** Both cones of the turning light in one geometry (vertex colours carry the warm and the cool beam). */
export function buildLighthouseBeamGeometry(segments: number): THREE.BufferGeometry {
  const cone = (radius: number, z: number, tilt: number, color: string, strength: number) => {
    const geometry = new THREE.ConeGeometry(radius, 26, segments, 1, true);
    geometry.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(0, -0.6, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, 0, 0)), new THREE.Vector3(1, 1, 1)));
    const tint = new THREE.Color(color).multiplyScalar(strength);
    const count = geometry.getAttribute("position").count;
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [tint.r, tint.g, tint.b]).flat(), 3));
    geometry.deleteAttribute("uv");
    return geometry;
  };
  // The cool beam was drawn at 0.6 of the warm one's opacity; at one shared opacity its colour carries that.
  const parts = [cone(3.6, 13, Math.PI / 2 + 0.05, "#fef3c7", 1), cone(3.0, -13, -Math.PI / 2 - 0.05, "#dbeafe", 0.62)];
  const merged = mergeGeometries(parts)!;
  for (const part of parts) part.dispose();
  return merged;
}

/** The light's two beams sweeping the fog (one turn every 10 s), one draw; the lens itself is in the glb. */
function LighthouseBeam({ graphicsTier }: { readonly graphicsTier: ZoneSceneProps["graphicsTier"] }) {
  const rotor = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (rotor.current) rotor.current.rotation.y = (clock.getElapsedTime() * Math.PI * 2) / 10;
  });
  const geometry = useMemo(() => buildLighthouseBeamGeometry(graphicsTier === "mobile" ? 10 : 18), [graphicsTier]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <group ref={rotor} name="alcatraz-lighthouse-beam" position={ALCATRAZ_LEVEL_ANCHORS.lens}>
      <mesh name="alcatraz-lighthouse-beam-cones" geometry={geometry} userData={{ skipWorldUv: true }}>
        <meshBasicMaterial vertexColors transparent opacity={graphicsTier === "mobile" ? 0.08 : 0.13} side={THREE.DoubleSide} depthWrite={false} fog={false} />
      </mesh>
    </group>
  );
}

/** The panorama and the beam, drawn by whichever outdoor-facing zone the player is in. */
function IslandSurroundings({ owner, graphicsTier, timeOfDay }: ZoneSceneProps & { readonly owner: AlcatrazZoneId }) {
  const zoneId = useGameStore((state) => state.progress.zoneId);
  if (zoneId !== owner) return null;
  return (
    <LevelSpace zoneId={owner}>
      <BayPanorama layers={ALCATRAZ_PANORAMA} name="alcatraz-panorama" tier={graphicsTier}
        timeOfDay={timeOfDay} position={ALCATRAZ_LEVEL_ANCHORS.panoramaCentre} hazeColor={ALCATRAZ_LEVEL_ANCHORS.haze} />
      <LighthouseBeam graphicsTier={graphicsTier} />
    </LevelSpace>
  );
}

// ---------------------------------------------------------------------------------------
// Tinted merges: several colours in one draw (one material, vertex colours)
// ---------------------------------------------------------------------------------------

interface TintedPart { readonly part: MergePart; readonly color: string }
const tint = (color: string, ...parts: MergePart[]): TintedPart[] => parts.map((part) => ({ part, color }));

/** Merges parts into one geometry with world-metre UVs and a per-part `color` attribute. */
export function mergeTinted(parts: readonly TintedPart[]): THREE.BufferGeometry {
  const counts = parts.map(({ part }) => part.geometry.index ? part.geometry.index.count : part.geometry.getAttribute("position").count);
  const merged = mergeWorldUvParts(parts.map(({ part }) => part));
  const colors: number[] = [];
  parts.forEach(({ color }, i) => {
    const c = new THREE.Color(color);
    for (let v = 0; v < counts[i]!; v += 1) colors.push(c.r, c.g, c.b);
  });
  merged.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return merged;
}
const tintedTriangles = (build: () => readonly TintedPart[]) => countTriangles(() => build().map(({ part }) => part));

function TintedMesh({ name, build, deps = [], castShadow = false, children }: {
  readonly name: string; readonly build: () => readonly TintedPart[]; readonly deps?: readonly unknown[];
  readonly castShadow?: boolean; readonly children: ReactNode;
}) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const geometry = useMemo(() => mergeTinted(build()), deps);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh name={name} geometry={geometry} castShadow={castShadow} receiveShadow>{children}</mesh>;
}

// ---------------------------------------------------------------------------------------
// 7a dock and powerhouse: the dropped (then seated) fuse, the switchboard's pilot lamps and synchroscope
// ---------------------------------------------------------------------------------------

/** Where the fuse is: on the dock timbers until it is taken, in its clips once Puzzle 06 has seated it. */
export const FUSE_POSES = {
  /** On the timber cap (top y 0.04) at the dock edge, slightly askew; the ferrules (r 0.082) rest on it. */
  dropped: { position: [-1.6, 0.122, -10.5] as Vec3, rotation: [0, 0.45, 0] as Vec3 },
  /** In the copper spring clips (x -2.02 / -2.38) in front of the porcelain base, its handle out toward the hall. */
  seated: { position: [-2.2, 1.35, 5.12] as Vec3, rotation: [-Math.PI / 2, 0, 0] as Vec3 },
} as const;

/**
 * 400 A cartridge fuse and exciter handle (`items/item_powerhouse_synchroscope_fuse__front.webp`):
 * fibre barrel, then the black ribbed T-grip of the exciter handle above it (fuse frame: barrel
 * along x, handle up +y).
 */
export function buildFuseBarrel(): TintedPart[] {
  return [
    ...tint("#6a3a22", cylinder(0.075, 0.075, 0.42, 10, [0, 0, 0], [0, 0, Math.PI / 2])),
    ...tint("#16161a",
      cylinder(0.022, 0.022, 0.16, 8, [0, 0.2, 0], [Math.PI / 2, 0, 0]),
      ...[-0.05, 0, 0.05].map((z) => cylinder(0.026, 0.026, 0.012, 8, [0, 0.2, z], [Math.PI / 2, 0, 0]))),
  ];
}
/** Copper ferrules and knife blades, then the brass yoke saddled on the barrel and the handle's stem. */
export function buildFuseCopper(): TintedPart[] {
  return [
    ...tint("#b87333",
      cylinder(0.082, 0.082, 0.06, 10, [-0.2, 0, 0], [0, 0, Math.PI / 2]),
      cylinder(0.082, 0.082, 0.06, 10, [0.2, 0, 0], [0, 0, Math.PI / 2]),
      span([-0.33, -0.01, -0.035], [-0.23, 0.01, 0.035]),
      span([0.23, -0.01, -0.035], [0.33, 0.01, 0.035])),
    ...tint("#c9a24a",
      span([-0.06, 0.074, -0.03], [0.06, 0.092, 0.03]),
      span([-0.06, -0.03, 0.074], [0.06, 0.092, 0.086]),
      span([-0.06, -0.03, -0.086], [0.06, 0.092, -0.074]),
      cylinder(0.012, 0.012, 0.1, 6, [0, 0.14, 0])),
  ];
}

/** Pilot lamps over the seven switchboard panels (legacy frame: board front at z 5.25, x -3.4..3.4). */
const PILOT_X = [-2.91, -1.94, -0.97, 0, 0.97, 1.94, 2.91];
function buildPilotLamps() {
  return PILOT_X.map((x) => cylinder(0.045, 0.045, 0.05, 8, [x, 2.48, 5.205], [Math.PI / 2, 0, 0]));
}

const FUSE_TRIANGLES = tintedTriangles(buildFuseBarrel) + tintedTriangles(buildFuseCopper);
const PILOT_TRIANGLES = countTriangles(buildPilotLamps);

function SynchroscopePointer({ running }: { readonly running: boolean }) {
  const pointer = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!pointer.current) return;
    // Out of step the pointer wanders; once the sets are synchronised it creeps slowly towards twelve.
    const t = clock.getElapsedTime();
    pointer.current.rotation.z = running ? 0.06 * Math.sin(t * 0.4) : 1.9 + 0.5 * Math.sin(t * 0.7);
  });
  // The dial sits in the glb at legacy (0, 3.15, 5.1) facing the hall (-Z); the pointer stands 2 cm proud.
  return (
    <group ref={pointer} name="synchroscope-pointer" position={[0, 3.15, 4.935]}>
      <mesh position={[0, 0.15, 0]}>
        <boxGeometry args={[0.025, 0.3, 0.01]} />
        <meshStandardMaterial color="#1a1a1a" roughness={0.5} />
      </mesh>
    </group>
  );
}

/** The fuse in whichever pose the story has it in (one pose at a time: the same two draws). */
function PowerhouseFuse() {
  const pose = useGameStore((state) => {
    if (storyGateOpen(state.progress, POWERED)) return "seated";
    return storyGateOpen(state.progress, { ...ARRIVAL_7A, untilAcquired: "item_powerhouse_synchroscope_fuse" }) ? "dropped" : null;
  });
  if (!pose) return null;
  const { position, rotation } = FUSE_POSES[pose];
  return (
    <group name={pose === "seated" ? "seated-400a-fuse" : "dropped-400a-fuse"} position={position} rotation={rotation}>
      <TintedMesh name="fuse-barrel" build={buildFuseBarrel} castShadow>
        <meshStandardMaterial vertexColors roughness={0.7} />
      </TintedMesh>
      <TintedMesh name="fuse-copper" build={buildFuseCopper}>
        <meshStandardMaterial vertexColors metalness={0.85} roughness={0.35} />
      </TintedMesh>
    </group>
  );
}

export function PowerhouseProps(props: ZoneSceneProps): JSX.Element {
  const powered = useGameStore((state) => state.progress.flags.includes(POWER_FLAG as never));
  return (
    <group name="zone_7a_alcatraz_powerhouse_props">
      <PowerhouseFuse />
      <mesh name="switchboard-pilot-lamps">
        <MergedMeshGeometry build={buildPilotLamps} />
        <meshStandardMaterial
          color={powered ? "#4ade80" : "#7f1d1d"}
          emissive={powered ? "#22c55e" : "#b91c1c"}
          emissiveIntensity={powered ? 1.6 : 0.9}
          roughness={0.35}
        />
      </mesh>
      <group name="PZLSTAND_puzzle_06_alcatraz_powerhouse_manifold">
        <SynchroscopePointer running={powered} />
      </group>
      <AlcatrazFinds zone="7a" graphicsTier={props.graphicsTier} />
      <IslandSurroundings {...props} owner="zone_7a_alcatraz_powerhouse" />
    </group>
  );
}

/** Geometry-only twin of MergedMesh (for meshes whose material reacts to story state). */
function MergedMeshGeometry({ build }: { readonly build: () => readonly MergePart[] }) {
  const geometry = useMemo(() => {
    const parts = build();
    const merged = new THREE.BufferGeometry();
    const positions: number[] = [];
    const normals: number[] = [];
    for (const part of parts) {
      const g = part.geometry.toNonIndexed();
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(...(part.position ?? [0, 0, 0])),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...(part.rotation ?? [0, 0, 0]))),
        new THREE.Vector3(1, 1, 1),
      );
      g.applyMatrix4(m);
      positions.push(...(g.getAttribute("position").array as Float32Array));
      normals.push(...(g.getAttribute("normal").array as Float32Array));
      g.dispose();
      part.geometry.dispose();
    }
    merged.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    merged.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    return merged;
  }, [build]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <primitive object={geometry} attach="geometry" />;
}

// ---------------------------------------------------------------------------------------
// 7b Broadway: the painted cell plate and Times Square stencil (the hatch key is handed over in
// the double-cross talk, act5_broadway_013, and has no world object)
// ---------------------------------------------------------------------------------------

export function CellhouseProps(props: ZoneSceneProps): JSX.Element {
  return (
    <group name="zone_7b_cellhouse_broadway_props">
      <AlcatrazFinds zone="7b" graphicsTier={props.graphicsTier} />
      <IslandSurroundings {...props} owner="zone_7b_cellhouse_broadway" />
    </group>
  );
}

// ---------------------------------------------------------------------------------------
// 7c citadel vault: the triad treasury door, the cistern water, the gold-slug casket and cradle
// ---------------------------------------------------------------------------------------

/** Cistern and moat-channel water in the zone-local frame (heights match the level script). */
export const CITADEL_WATER = {
  /** Drained level once Puzzle 13 opens the sluices (the C10 drain cue lowers it 0.65 m more). */
  y: -0.52,
  /** Flood level while the sluices are shut: the cistern and channel brim 10 cm under the gallery floor. */
  raisedY: -0.10,
  cistern: { position: [-6.7, -0.52, -0.67] as Vec3, size: [4.2, 18.5] as const },
  channel: { position: [0, -0.52, -3.5] as Vec3, size: [7.6, 2.2] as const },
  /** The sheet over the gallery floor round the assay table and the weir ("over my ankles", act5_citadel_004). */
  sheet: { position: [-2.35, 0.02, 1.9] as Vec3, size: [2.9, 2.6] as const },
} as const;

/** Every water surface the room shows in one geometry (cistern and channel, plus the floor sheet while flooded). */
export function buildCitadelWaterGeometry(flooded: boolean): THREE.BufferGeometry {
  const level = flooded ? CITADEL_WATER.raisedY : CITADEL_WATER.y;
  const planes = [
    { ...CITADEL_WATER.cistern, y: level },
    { ...CITADEL_WATER.channel, y: level },
    ...(flooded ? [{ ...CITADEL_WATER.sheet, y: CITADEL_WATER.sheet.position[1] }] : []),
  ].map(({ position, size, y }) => {
    const plane = new THREE.PlaneGeometry(size[0], size[1]);
    plane.rotateX(-Math.PI / 2);
    plane.translate(position[0], y, position[2]);
    return plane;
  });
  const merged = mergeGeometries(planes)!;
  for (const plane of planes) plane.dispose();
  return merged;
}

/** The door leaf in the door group's frame: a riveted iron disc and its three dark azimuth recess bezels. */
export function buildDoorDisc() {
  return [cylinder(2.5, 2.5, 0.3, 28, [0, 2.8, -0.3], [Math.PI / 2, 0, 0])];
}
/** Recess bezels (radius, tube): the channels the Bastion, Sea-Cliff and Sentinel Rings key into. */
const RECESS_BEZELS = [[1.85, 0.09], [1.28, 0.08], [0.8, 0.065]] as const;
function buildDoorDiscAndBezels() {
  return [...buildDoorDisc(), ...RECESS_BEZELS.map(([r, tube]) => torus(r, tube, 6, 32, [0, 2.8, -0.45]))];
}
/** Studs and the central spindle boss; once the vault is open the three small rings sit seated on the boss. */
function buildDoorStuds(seated: boolean) {
  const parts = [];
  for (let k = 0; k < 16; k += 1) {
    const a = (k * Math.PI) / 8;
    parts.push(cylinder(0.05, 0.05, 0.05, 6, [Math.cos(a) * 2.32, 2.8 + Math.sin(a) * 2.32, -0.47], [Math.PI / 2, 0, 0]));
  }
  parts.push(cylinder(0.3, 0.3, 0.12, 12, [0, 2.8, -0.51], [Math.PI / 2, 0, 0]));
  if (seated) parts.push(...SEATED_RINGS.map(([r, z]) => torus(r, 0.018, 5, 24, [0, 2.8, z])));
  return parts;
}
/** The seated Triad rings on the spindle boss (zone-local centre (0, 2.8, 8.03)): radius and door-frame z. */
const SEATED_RINGS = [[0.20, -0.585], [0.15, -0.585], [0.10, -0.585]] as const;
/** Seven radial bronze bolt bars across the rim, thrown out into the frame; drawn 0.12 m in once the vault opens. */
export const BOLT_THROW = 0.12;
export function buildDoorBolts(retracted: boolean) {
  const inward = retracted ? BOLT_THROW : 0;
  return Array.from({ length: 7 }, (_, k) => {
    const a = Math.PI / 2 + (k * 2 * Math.PI) / 7 + Math.PI / 16;
    const r = 2.35 - inward;
    return box([0.08, 0.5, 0.06], [Math.cos(a) * r, 2.8 + Math.sin(a) * r, -0.48], [0, 0, a - Math.PI / 2]);
  });
}

/**
 * The casket stands at the table's front right edge, low (14 cm), so the counterweight cradle behind
 * it along the back edge (z 2.72) stays in view from the stance in front of the table.
 */
export const CASKET = { position: [-1.75, 0, 1.78] as Vec3, yaw: 0.2, top: 1.24 } as const;
export function buildCasket() {
  return [span([-0.31, 1.1, -0.24], [0.31, CASKET.top, 0.24])];
}
export function buildCasketBands() {
  return [span([-0.325, 1.12, -0.07], [0.325, CASKET.top + 0.02, -0.03]), span([-0.325, 1.12, 0.03], [0.325, CASKET.top + 0.02, 0.07])];
}
/** Eight octagonal $50 slugs lying in the open casket, two rows of four clear of its two iron bands (casket frame). */
function buildSlugs() {
  const parts = [];
  for (let k = 0; k < 8; k += 1) {
    parts.push(cylinder(0.045, 0.045, 0.02, 8, [-0.2 + (k % 4) * 0.13, CASKET.top + 0.01 + 0.011 * (k % 2), -0.15 + Math.floor(k / 4) * 0.30]));
  }
  return parts;
}
/** After Puzzle 13: seven genuine slugs in the counterweight cradle's pockets, the counterfeit set aside on the table (zone frame). */
export const SEATED_SLUGS = {
  pockets: Array.from({ length: 7 }, (_, k) => [-2.1125 + k * 0.0875, 1.15, 2.72] as Vec3),
  counterfeit: [-2.55, 1.11, 1.75] as Vec3,
} as const;
function buildSeatedSlugs() {
  return [...SEATED_SLUGS.pockets, SEATED_SLUGS.counterfeit].map((at) => cylinder(0.045, 0.045, 0.02, 8, at, [0, Math.PI / 8, 0]));
}

const DOOR_TRIANGLES = countTriangles(buildDoorDiscAndBezels) + countTriangles(() => buildDoorStuds(true)) + countTriangles(() => buildDoorBolts(false));
const CASKET_TRIANGLES = countTriangles(buildCasket) + countTriangles(buildCasketBands)
  + Math.max(countTriangles(buildSlugs), countTriangles(buildSeatedSlugs));
const WATER_TRIANGLES = (() => {
  const geometry = buildCitadelWaterGeometry(true);
  const triangles = (geometry.index?.count ?? geometry.getAttribute("position").count) / 3;
  geometry.dispose();
  return triangles;
})();

function TreasuryDoor({ graphicsTier }: { readonly graphicsTier: ZoneSceneProps["graphicsTier"] }) {
  const solved = useGameStore((state) => state.progress.flags.includes(VAULT_FLAG as never));
  // Hinged on its west edge (legacy +x 2.5); swung back against the wall once the triad is solved.
  // The recesses stay empty and still until then: the rings are seated on the spindle by Puzzle 13.
  return (
    <group name="prop-triad_vault_door" position={[0, 0, DOOR_GROUP_Z]} userData={{ required: "story" }}>
      <group position={[2.5, 0, -0.3]} rotation={[0, solved ? -1.45 : 0, 0]}>
        <group position={[-2.5, 0, 0.3]}>
          <MergedMesh name="triad-door-disc" build={buildDoorDiscAndBezels} castShadow>
            <Pbr kind="castIron" color="#2e3640" />
          </MergedMesh>
          {/* The citadel has no sky reflection, so the door's bronze is mostly diffuse: it reads under the door lamp. */}
          <MergedMesh name="triad-door-studs" build={() => buildDoorStuds(solved)} deps={[solved]}>
            <meshStandardMaterial color="#c4943e" metalness={0.3} roughness={0.42} />
          </MergedMesh>
          {/* The C10 "bolts_retract" cue moves this group +y in its parent, which is turned so +y runs
              into the door: the bolt heads sink 0.18 m into the leaf as they retract. */}
          <group rotation={[Math.PI / 2, 0, 0]}>
            <group name="prop-triad_vault_bolts" userData={{ required: "story" }}>
              <group rotation={[-Math.PI / 2, 0, 0]}>
                <MergedMesh name="triad-door-bolts" build={() => buildDoorBolts(solved)} deps={[solved]}>
                  <meshStandardMaterial color="#a8703a" metalness={0.3} roughness={0.45} />
                </MergedMesh>
              </group>
            </group>
          </group>
          <AlcatrazDoorRelief graphicsTier={graphicsTier} />
        </group>
      </group>
    </group>
  );
}

function CisternWater() {
  // Flooded from the moment the hatch opens until Puzzle 13 opens the sluices (the C10 drain cue then lowers it).
  const flooded = useGameStore((state) => !state.progress.flags.includes(VAULT_FLAG as never));
  const geometry = useMemo(() => buildCitadelWaterGeometry(flooded), [flooded]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <group name="prop-cistern_water" userData={{ required: "story" }}>
      <mesh name="citadel-water" geometry={geometry} userData={{ skipWorldUv: true }}>
        <meshStandardMaterial color="#0d2226" roughness={0.08} metalness={0.35} transparent opacity={0.88} />
      </mesh>
    </group>
  );
}

const SLUG_MATERIAL = { color: "#f5c542", emissive: "#9a6a10", emissiveIntensity: 0.45, metalness: 0.95, roughness: 0.2 } as const;

export function CitadelVaultProps(props: ZoneSceneProps): JSX.Element {
  const slugsInCasket = useGameStore((state) => storyGateOpen(state.progress, { ...HATCH_OPEN, untilAcquired: "item_1854_octagonal_gold_slugs" }));
  const slugsSeated = useGameStore((state) => storyGateOpen(state.progress, VAULT_OPEN));
  return (
    <group name="zone_7c_brick_citadel_vault_props">
      <TreasuryDoor graphicsTier={props.graphicsTier} />
      <CisternWater />
      {/* The iron-bound casket of eight 1854 octagonal slugs, front right on the assay table. */}
      <group name="gold-slug-casket" position={CASKET.position} rotation={[0, CASKET.yaw, 0]}>
        <MergedMesh name="gold-slug-casket-box" build={buildCasket} castShadow>
          <Pbr kind="varnishedWood" color="#4a2a18" />
        </MergedMesh>
        <MergedMesh name="gold-slug-casket-bands" build={buildCasketBands}>
          <Pbr kind="castIron" color="#2e3236" />
        </MergedMesh>
        {slugsInCasket && (
          <mesh name="gold-slugs">
            <MergedMeshGeometry build={buildSlugs} />
            <meshStandardMaterial {...SLUG_MATERIAL} />
          </mesh>
        )}
      </group>
      {slugsSeated && (
        <mesh name="gold-slugs-seated">
          <MergedMeshGeometry build={buildSeatedSlugs} />
          <meshStandardMaterial {...SLUG_MATERIAL} />
        </mesh>
      )}
      <AlcatrazFinds zone="7c" graphicsTier={props.graphicsTier} />
    </group>
  );
}

// ---------------------------------------------------------------------------------------
// GPU descriptors (panorama: one draw; beam: one merged draw; cards: one draw per zone)
// ---------------------------------------------------------------------------------------

function descriptor(triangles: number, drawCalls: number): ZoneGpuDescriptor {
  const tier = { pointLights: [], nonInstancedTriangles: triangles, nonInstancedDrawCalls: drawCalls, instancedMeshes: [], shadowCasterCount: 0, shadowPassTrianglesPerLight: 0 };
  return { mobile: { ...tier, pointLights: [], instancedMeshes: [] }, laptop: { ...tier, pointLights: [], instancedMeshes: [] }, ultra: { ...tier, pointLights: [], instancedMeshes: [] } };
}

/** Upper bound of the panorama's triangles (shorelines, bridges, approach piers and lights). */
const PANORAMA_TRIANGLES = 1600;
/** Both cones at the finest (Laptop) segment count. */
export const BEAM_TRIANGLES = (() => {
  const geometry = buildLighthouseBeamGeometry(18);
  const triangles = (geometry.index?.count ?? geometry.getAttribute("position").count) / 3;
  geometry.dispose();
  return triangles;
})();

/** Fuse (2) + pilot lamps + pointer + panorama + beam (1), plus the painted cards. */
export const powerhousePropsGpu = addGpu(
  descriptor(FUSE_TRIANGLES + PILOT_TRIANGLES + 12 + PANORAMA_TRIANGLES + BEAM_TRIANGLES, 6), alcatrazCardsGpu("7a"));
/** Panorama + beam (1), plus the painted cards. */
export const cellhousePropsGpu = addGpu(descriptor(PANORAMA_TRIANGLES + BEAM_TRIANGLES, 2), alcatrazCardsGpu("7b"));
/** Door (disc and bezels, studs and seated rings, bolts) + water (1) + casket (box, bands, slugs), plus the cards and the door relief. */
export const citadelVaultPropsGpu = addGpu(descriptor(DOOR_TRIANGLES + WATER_TRIANGLES + CASKET_TRIANGLES, 7), alcatrazCardsGpu("7c"));
