import { useEffect, useMemo, useRef, type ReactElement } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { activeShot, type CinematicPlayback } from "../../cinematics/timeline.js";
import { AMBUSH_AFTERMATH, P05_SOLVED_NIGHT, PASSAGE_OPEN, RING_IN_CRADLE } from "../../data/finds/palace.js";
import { useGameStore } from "../../state/index.js";
import { storyGateOpen } from "../../state/hotspots.js";
import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { StoryGate, ZoneSceneProps } from "../types.js";
import { Pbr } from "../shared/materials.js";
import { mergeWorldUvParts, type MergePart } from "../shared/world-uv.js";
import { MergedMesh, box, countTriangles, cylinder, torus } from "../loc1_victorian/merged-props.js";
import { PALACE_PALETTE } from "./kit.js";
import { PalaceFindCards, palaceCardsGpu, type TileId } from "./PalaceFindCards.js";

/**
 * Story-reactive props of the Palace of Fine Arts zones, in each zone's legacy zone-local metres (the
 * level mounts them under the zone origin; see tools/blender/levels/level_6_palace.py). The static
 * architecture, furniture and machinery around them are in `level_6_palace.glb`; the story-state
 * glb nodes and the shared gates are in `src/data/finds/palace.ts`, the painted signs in
 * `PalaceFindCards.tsx`. Every group here is one merged draw, so an open precinct gate or hatch
 * (which mounts the neighbouring zone's props too) stays inside the Mobile draw budget.
 */

type V3 = readonly [number, number, number];
type TierGpu = ZoneGpuDescriptor["mobile"];

function tierOf(triangles: number, drawCalls: number): ZoneGpuDescriptor {
  const tier: TierGpu = {
    pointLights: [],
    nonInstancedTriangles: triangles,
    nonInstancedDrawCalls: drawCalls,
    instancedMeshes: [],
    shadowCasterCount: 0,
    shadowPassTrianglesPerLight: 0,
  };
  return { mobile: tier, laptop: tier, ultra: tier };
}

const useGate = (gate: StoryGate) => useGameStore(state => storyGateOpen(state.progress, gate));
/** The ambush scene itself: the wreck and the scuffs only exist once it is over. */
const useAmbushPlaying = () => useGameStore(state => state.cinematic?.definition.id === "C9");

// ------------------------------------------------------------------------------------------------
// zone_6a_lagoon_pavilion: the Scintillator beams and the 1906 hologram.
// ------------------------------------------------------------------------------------------------

/** The four projector heads (glb `PalaceScintillatorHeadFace01..04`), mouths toward the friezes. */
export const PROJECTOR_HEADS: readonly V3[] = [0, 1, 2, 3].map(i => [-6.75 + i * .56, 1.52, 2.3] as const);
/** The six frieze targets I-VI on their mounts above the stage (glb `PalaceFriezeFace01..06`). */
export const FRIEZE_TARGETS: readonly V3[] = [0, 1, 2, 3, 4, 5].map(i => [-4.5 + i * 1.8, 3.1, -9.9] as const);
/** Which head throws each column's beam. */
const BEAM_SOURCE = [0, 1, 1, 2, 2, 3] as const;
/**
 * The solved Scintillator (P05 `COLUMN_TARGETS`, the color chart and the late cousin hint agree):
 * Terra Cotta Dawn on I and VI, Gilded Ivory on II and IV, Lagoon Violet on III and V.
 */
export const SOLVED_BEAM_COLORS = [
  PALACE_PALETTE.scintillatorTerraCotta, PALACE_PALETTE.scintillatorIvory, PALACE_PALETTE.scintillatorViolet,
  PALACE_PALETTE.scintillatorIvory, PALACE_PALETTE.scintillatorViolet, PALACE_PALETTE.scintillatorTerraCotta,
] as const;
const WORK_LIGHT = "#f4f1ea";
const BEAM_SIDES = 12;

/** Six open cones from the heads to the frieze targets, vertex-coloured: one draw. */
export function beamGeometry(colors: readonly string[]): THREE.BufferGeometry {
  const parts = FRIEZE_TARGETS.map((target, column) => {
    const from = new THREE.Vector3(...PROJECTOR_HEADS[BEAM_SOURCE[column] ?? 0]!);
    const to = new THREE.Vector3(...target);
    const length = from.distanceTo(to);
    const cone = new THREE.CylinderGeometry(.55, .06, length, BEAM_SIDES, 1, true);
    cone.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()));
    cone.translate(...from.clone().add(to).multiplyScalar(.5).toArray());
    const color = new THREE.Color(colors[column]);
    const tint = new Float32Array(cone.getAttribute("position").count * 3);
    for (let i = 0; i < tint.length; i += 3) color.toArray(tint, i);
    cone.setAttribute("color", new THREE.Float32BufferAttribute(tint, 3));
    cone.deleteAttribute("uv");
    return cone;
  });
  const merged = mergeGeometries(parts)!;
  parts.forEach(part => part.dispose());
  return merged;
}
const BEAM_TRIANGLES = FRIEZE_TARGETS.length * BEAM_SIDES * 2;

function ScintillatorBeams({ night }: { readonly night: boolean }) {
  const solved = useGate(P05_SOLVED_NIGHT);
  const geometry = useMemo(() => beamGeometry(solved ? SOLVED_BEAM_COLORS : FRIEZE_TARGETS.map(() => WORK_LIGHT)), [solved]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh name="rgb_scintillator_beams" geometry={geometry} renderOrder={3}>
    <meshBasicMaterial vertexColors transparent opacity={night ? (solved ? .16 : .07) : .03} depthWrite={false}
      side={THREE.DoubleSide} blending={THREE.AdditiveBlending} />
  </mesh>;
}

/**
 * The 1906 Market Street demo (bark_act4_palace_001): a street of point-cloud blocks in which the
 * same block (footprint, height, cornice and corner tower) appears three times. The repeats are
 * drawn brighter. Zone-local offsets from the hologram centre above the pedestal.
 */
interface Block { readonly at: V3; readonly size: V3; readonly repeated?: boolean }
const REPEATED_MODULE: V3 = [.22, .46, .26];
export const HOLO_BLOCKS: readonly Block[] = [
  // north side of Market Street
  { at: [-.62, 0, -.3], size: [.2, .3, .24] },
  { at: [-.38, 0, -.3], size: REPEATED_MODULE, repeated: true },
  { at: [-.13, 0, -.3], size: [.2, .62, .26] },
  { at: [.12, 0, -.3], size: REPEATED_MODULE, repeated: true },
  { at: [.36, 0, -.3], size: [.18, .36, .22] },
  { at: [.6, 0, -.3], size: REPEATED_MODULE, repeated: true },
  // south side
  { at: [-.58, 0, .3], size: [.26, .4, .24] },
  { at: [-.3, 0, .3], size: [.24, .26, .22] },
  { at: [-.02, 0, .3], size: [.22, .74, .24] },
  { at: [.26, 0, .3], size: [.26, .34, .26] },
  { at: [.55, 0, .3], size: [.24, .5, .22] },
];
const HOLO_FLOOR = -.42;
const BOX_EDGES = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));

export function hologramGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const base = new THREE.Color(PALACE_PALETTE.lidarDeepTeal).lerp(new THREE.Color(PALACE_PALETTE.lidarCyan), .55);
  const bright = new THREE.Color("#d6fbff");
  const unit = BOX_EDGES.getAttribute("position");
  const addBox = ([cx, cy, cz]: V3, [w, h, d]: V3, color: THREE.Color) => {
    for (let i = 0; i < unit.count; i++) {
      positions.push(cx + unit.getX(i) * w, cy + unit.getY(i) * h, cz + unit.getZ(i) * d);
      colors.push(color.r, color.g, color.b);
    }
  };
  for (const block of HOLO_BLOCKS) {
    const [x, , z] = block.at;
    const color = block.repeated ? bright : base;
    addBox([x, HOLO_FLOOR + block.size[1] / 2, z], block.size, color);
    if (block.repeated) {
      // The same cornice and corner tower on every copy: the tell of a looped training sample.
      addBox([x, HOLO_FLOOR + block.size[1] + .015, z], [block.size[0] + .03, .03, block.size[2] + .03], color);
      addBox([x + .06, HOLO_FLOOR + block.size[1] + .1, z + .07], [.07, .14, .07], color);
    }
  }
  // The street itself: kerb lines and the pedestal's projection frame.
  addBox([0, HOLO_FLOOR, 0], [1.5, .001, .22], base);
  addBox([0, 0, 0], [1.5, .85, 1.1], base.clone().multiplyScalar(.6));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}
const HOLO_SEGMENTS = (HOLO_BLOCKS.length + HOLO_BLOCKS.filter(block => block.repeated).length * 2 + 2) * 12;

function Hologram1906({ night }: { readonly night: boolean }) {
  const group = useRef<THREE.Group>(null);
  const geometry = useMemo(hologramGeometry, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame((_, dt) => {
    if (group.current) group.current.rotation.y += dt * .25;
  });
  return <group name="holo_1906_projection" position={[5.8, 1.55, 1.6]} ref={group}>
    <lineSegments geometry={geometry}>
      <lineBasicMaterial vertexColors transparent opacity={night ? .9 : .7} depthWrite={false} />
    </lineSegments>
  </group>;
}

export function Zone6aLagoonPavilionProps({ timeOfDay }: ZoneSceneProps): ReactElement {
  const night = timeOfDay !== "day";
  return (
    <group name="zone_6a_lagoon_pavilion_props">
      <ScintillatorBeams night={night} />
      <Hologram1906 night={night} />
      <PalaceFindCards zone="6a" />
    </group>
  );
}

const cards6a = palaceCardsGpu("6a");
export const zone6aLagoonPavilionPropsGpu: ZoneGpuDescriptor = tierOf(BEAM_TRIANGLES + HOLO_SEGMENTS + cards6a.triangles, 2 + cards6a.drawCalls);

// ------------------------------------------------------------------------------------------------
// zone_6b_whispering_rotunda: the monumental urn on its fluted travertine pedestal (story prop
// "prop-travertine_urn_pedestal"). It stands on the glb's octagonal two-step base, whose top is at
// 0.28 m, and slides along its guide to the parked pose at local +x 0.75 when the chord opens the
// hatch: animated if the player is watching, settled from the passage state otherwise (load, skip).
// ------------------------------------------------------------------------------------------------
export const URN_PARKED_OFFSET = .75;
const URN_SLIDE_SECONDS = 2.4;

function urnPedestalGeometry() {
  return new THREE.LatheGeometry(
    [[0.0, 0.0], [1.22, 0.0], [1.22, 0.16], [1.1, 0.24], [1.02, 0.3], [0.96, 1.2], [1.04, 1.28], [1.16, 1.36], [1.16, 1.52], [0.0, 1.52]]
      .map(([r, y]) => new THREE.Vector2(r, y)), 16);
}
function urnGeometry() {
  return new THREE.LatheGeometry(
    [[0.0, 0.0], [0.42, 0.0], [0.42, 0.08], [0.24, 0.16], [0.2, 0.34], [0.46, 0.56], [0.74, 0.84], [0.8, 1.08], [0.66, 1.32],
      [0.72, 1.38], [0.78, 1.46], [0.66, 1.5], [0.54, 1.44], [0.0, 1.44]].map(([r, y]) => new THREE.Vector2(r, y)), 18);
}

export function Zone6bWhisperingRotundaProps(_props: ZoneSceneProps): ReactElement {
  const open = useGate(PASSAGE_OPEN);
  const pedestal = useMemo(urnPedestalGeometry, []);
  const urn = useMemo(urnGeometry, []);
  useEffect(() => () => { pedestal.dispose(); urn.dispose(); }, [pedestal, urn]);
  const group = useRef<THREE.Group>(null);
  // Settled pose on mount (a loaded save or a skipped scene never shows the urn mid-slide).
  const settled = useRef<number>(open ? URN_PARKED_OFFSET : 0);
  useFrame((_, dt) => {
    const target = open ? URN_PARKED_OFFSET : 0;
    const step = URN_PARKED_OFFSET * dt / URN_SLIDE_SECONDS;
    settled.current = Math.abs(target - settled.current) <= step ? target : settled.current + Math.sign(target - settled.current) * step;
    if (group.current) group.current.position.x = settled.current;
  });
  return (
    <group name="zone_6b_whispering_rotunda_props">
      <group name="prop-travertine_urn_pedestal" userData={{ required: "story" }} ref={group} position={[settled.current, 0, 0]}>
        <mesh geometry={pedestal} position={[0, 0.29, 0]}>
          <Pbr kind="plaster" color={PALACE_PALETTE.travertinePlinth} />
        </mesh>
        <mesh geometry={urn} position={[0, 1.81, 0]}>
          <Pbr kind="brass" color="#a07c4c" metalness={0.35} />
        </mesh>
      </group>
      <PalaceFindCards zone="6b" />
    </group>
  );
}

const cards6b = palaceCardsGpu("6b");
// pedestal 9 x 16 x 2, urn 13 x 18 x 2
export const zone6bWhisperingRotundaPropsGpu: ZoneGpuDescriptor = tierOf(9 * 16 * 2 + 13 * 18 * 2 + cards6b.triangles, 2 + cards6b.drawCalls);

// ------------------------------------------------------------------------------------------------
// zone_6c_sub_plinth_chamber: the Sentinel Ring in its velvet cradle on the capsule drum (glb
// `PalaceSentinelVelvetCradle`, seat top 1.365 m at local (0, -3.4)), the parasitic cyan fibre tap
// down the drum, and after the ambush the snapped drone rotor by the transformer bank.
// ------------------------------------------------------------------------------------------------
const CRADLE_SEAT: V3 = [0, 1.365, -3.4];
const RING_TUBE = .04;
export const SENTINEL_CENTER: V3 = [CRADLE_SEAT[0], CRADLE_SEAT[1] + RING_TUBE, CRADLE_SEAT[2]];

/**
 * Triad Artifact No. 3 (act4_rotunda_006): an 1864 brass azimuth ring lying in its fitted bed: the
 * stepped outer rim with 24 calibration ticks, and the interlocking inner azimuth ring on three
 * teeth. One draw, built about its tilt axis so the Director can lift it clear of the velvet.
 */
export function sentinelRing(): MergePart[] {
  const flat: V3 = [Math.PI / 2, 0, 0];
  return [
    torus(.29, RING_TUBE, 6, 32, [0, 0, 0], flat),
    torus(.245, .012, 4, 32, [0, .028, 0], flat),
    torus(.19, .016, 5, 28, [0, -.012, 0], flat),
    ...Array.from({ length: 24 }, (_, i) => {
      const a = i * Math.PI * 2 / 24;
      return box([i % 3 === 0 ? .034 : .02, .006, .006], [Math.cos(a) * .29, RING_TUBE - .002, Math.sin(a) * .29], [0, -a, 0]);
    }),
    ...[0, 1, 2].map(i => {
      const a = Math.PI / 2 + i * Math.PI * 2 / 3;
      return box([.06, .014, .02], [Math.cos(a) * .215, -.006, Math.sin(a) * .215], [0, -a, 0]);
    }),
  ];
}

/** The snapped two-blade carbon rotor and its torn arm (act4_rotunda_007-008, bark_act4_palace_017). */
export const WRECK_ROOT: V3 = [2.6, .016, -2.7];
export function droneWreck(): MergePart[] {
  const [x, , z] = WRECK_ROOT;
  const yaw = .65;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const at = (dx: number, y: number, dz: number): V3 => [x + dx * c + dz * s, y, z - dx * s + dz * c];
  return [
    cylinder(.028, .03, .026, 10, at(0, .013, 0)),
    cylinder(.012, .012, .02, 8, at(0, .036, 0)),
    // the whole blade, and the stub of the snapped one with its broken tip lying beside it
    box([.24, .006, .032], at(.13, .004, 0), [0, yaw, .02]),
    box([.07, .006, .03], at(-.05, .004, 0), [0, yaw, -.03]),
    box([.11, .005, .026], at(-.2, .003, .09), [0, yaw + .9, 0]),
    // the torn carbon arm, frayed end toward the stair
    box([.2, .018, .022], at(.04, .009, -.12), [0, yaw - .4, 0]),
    box([.03, .012, .03], at(.15, .006, -.17), [0, yaw + .3, 0]),
  ];
}

const AMBUSH_TILES: readonly TileId[] = ["chamber_scuffs"];
const NO_TILES: readonly TileId[] = [];

/** The claim already retired the gameplay pickup when C9 opens. Only these shots
 * keep its physical prop on screen. The wreck and the empty cradle follow C9. */
export function chamberShot(playback: CinematicPlayback | null) {
  const shot = activeShot(playback);
  return playback?.definition.id === "C9" && shot?.kind === "ENGINE" && shot.zoneId === "zone_6c_sub_plinth_chamber"
    ? shot.id : undefined;
}

function SentinelRing({ night, staged }: { readonly night: boolean; readonly staged: boolean }) {
  const inCradle = useGate(RING_IN_CRADLE);
  if (!inCradle && !staged) return null;
  return <group name="prop-sentinel_ring" position={SENTINEL_CENTER} userData={{ required: "story" }}>
    <MergedMesh name="palace-sentinel-ring" build={sentinelRing} castShadow={false}>
      <meshStandardMaterial color={PALACE_PALETTE.polishedBrass1915} emissive={PALACE_PALETTE.scintillatorAmber}
        emissiveIntensity={staged ? .32 : night ? .16 : .08} roughness={.3} metalness={.85} />
    </MergedMesh>
  </group>;
}

/** The speaker of act4_rotunda_007. Bank the perimeter quadcopter toward the lens
 * so all four rotor guards read, with the twin strobes flanking its camera. */
export const AMBUSH_DRONE: V3 = [-.63, 1.86, -3.08];
function droneParts() {
  const shell = [
    box([.21, .08, .22], [0, 0, 0]),
    box([.105, .085, .075], [0, -.051, .104]),
    ...[-1, 1].map(side => box([.54, .026, .039], [0, .01, 0], [0, side * .64, 0])),
  ];
  const trim = [box([.165, .026, .165], [0, .05, 0]),
    cylinder(.038, .038, .022, 12, [0, -.051, .15], [Math.PI / 2, 0, 0])];
  const lamps = [cylinder(.023, .023, .006, 10, [0, -.051, .163], [Math.PI / 2, 0, 0])];
  for (const side of [-1, 1]) {
    lamps.push(box([.046, .018, .01], [side * .067, .014, .114]));
    for (const end of [-1, 1]) {
      const x = side * .212, z = end * .16;
      shell.push(torus(.128, .009, 3, 16, [x, .043, z], [Math.PI / 2, 0, 0]),
        cylinder(.025, .029, .056, 6, [x, .022, z]));
      trim.push(box([.222, .008, .023], [x, .055, z], [0, side * end * .7, 0]));
    }
  }
  return { shell, trim, lamps };
}

function droneGeometry() {
  const { shell, trim, lamps } = droneParts();
  const tint = (parts: MergePart[], color: THREE.Color) => {
    const geometry = mergeWorldUvParts(parts);
    const rgb = new Float32Array(geometry.getAttribute("position").count * 3);
    for (let i = 0; i < rgb.length; i += 3) color.toArray(rgb, i);
    return geometry.setAttribute("color", new THREE.Float32BufferAttribute(rgb, 3));
  };
  const parts = [tint(shell, new THREE.Color("#313c49")), tint(trim, new THREE.Color("#a4b6be")),
    tint(lamps, new THREE.Color(PALACE_PALETTE.lidarCyan).multiplyScalar(5))];
  const merged = mergeGeometries(parts)!;
  parts.forEach(part => part.dispose());
  return merged;
}

function AmbushDrone() {
  const geometry = useMemo(droneGeometry, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh name="palace-ambush-drone" position={AMBUSH_DRONE} rotation={[.28, .28, -.12]} geometry={geometry}>
    <meshStandardMaterial vertexColors metalness={.23} roughness={.48} />
  </mesh>;
}

function DroneWreck() {
  const aftermath = useGate(AMBUSH_AFTERMATH);
  const playing = useAmbushPlaying();
  if (!aftermath || playing) return null;
  return <MergedMesh name="palace-drone-wreck" build={droneWreck}>
    <meshStandardMaterial color="#15191e" emissive={PALACE_PALETTE.lidarDeepTeal} emissiveIntensity={.12} roughness={.42} metalness={.35} />
  </MergedMesh>;
}

export function Zone6cSubPlinthChamberProps({ timeOfDay }: ZoneSceneProps): ReactElement {
  const night = timeOfDay !== "day";
  const playing = useAmbushPlaying();
  const shot = useGameStore(state => chamberShot(state.cinematic));
  return (
    <group name="zone_6c_sub_plinth_chamber_props">
      <mesh name="sentinel_fibre_tap" position={[1.2, 0.75, -3.4]} rotation={[0, 0, -0.18]}>
        <cylinderGeometry args={[0.025, 0.025, 1.3, 8]} />
        <meshBasicMaterial color={PALACE_PALETTE.lidarCyan} />
      </mesh>
      <SentinelRing night={night} staged={!!shot} />
      {(shot === "drone-ambush" || shot === "slicker-snatch") && <AmbushDrone />}
      <DroneWreck />
      <PalaceFindCards zone="6c" hidden={playing ? AMBUSH_TILES : NO_TILES} />
    </group>
  );
}

const cards6c = palaceCardsGpu("6c");
// Fibre, cards, and the ring with the live drone (replaced by just the wreck after C9).
const ambushTriangles = countTriangles(sentinelRing) + countTriangles(() => Object.values(droneParts()).flat());
export const zone6cSubPlinthChamberPropsGpu: ZoneGpuDescriptor = tierOf(
  32 + Math.max(ambushTriangles, countTriangles(droneWreck)) + cards6c.triangles, 3 + cards6c.drawCalls);
