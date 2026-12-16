import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group, MeshStandardMaterial } from "three";
import { Pbr } from "../shared/materials.js";
import type { MergePart } from "../shared/world-uv.js";
import { MergedMesh, box, countTriangles, cylinder, span } from "./merged-props.js";
import { ClockDial } from "./ClockDial.js";

/**
 * The opened chimney breast on the parlor's west wall (inner face x -4.65, z -4.53 to -2.47):
 * a working Eastlake fireplace below (soot-darkened firebox that still catches the room light,
 * cast-iron grate and andirons, logs over an ember bed whose glow is emissive, green tile slips,
 * a varnished mantel and a tiled hearth) and, above the mantel, the plaster breast the seismic
 * retrofit opened: recessed old brick with a ragged edge of loose bricks and steel bracing.
 *
 * Group frame: x runs along the wall, +z points into the room, y up from the floor. Every piece
 * stays >= 16 mm off the floor and the wall plane. Eight merged draws; no light of its own.
 */
const CHIMNEY_POSITION = [-4.65, 0, -3.5] as const;
const CLEAR = 0.016;
const Z0 = 0.02; // back of the breast, clear of the wall plane
const ZF = 0.44; // breast face
const HALF = 1.025; // half the breast width
const FIRE_HALF = 0.45; // firebox opening half width
const FIRE_TOP = 0.93;
const FIRE_FLOOR = 0.08;
const OPEN_HALF = 0.75; // retrofit opening above the mantel
const OPEN_BOTTOM = 1.36;
const OPEN_TOP = 3.1;
const CEILING = 3.575;

function breastPlaster(): MergePart[] {
  return [
    span([-HALF, CLEAR, Z0], [-FIRE_HALF, 1.27, ZF]),
    span([FIRE_HALF, CLEAR, Z0], [HALF, 1.27, ZF]),
    span([-FIRE_HALF, FIRE_TOP, Z0], [FIRE_HALF, 1.27, ZF]),
    span([-HALF, 1.27, Z0], [-OPEN_HALF, CEILING, ZF]),
    span([OPEN_HALF, 1.27, Z0], [HALF, CEILING, ZF]),
    span([-OPEN_HALF, OPEN_TOP, Z0], [OPEN_HALF, CEILING, ZF]),
    span([-OPEN_HALF, 1.27, Z0], [OPEN_HALF, OPEN_BOTTOM, ZF]),
  ];
}

/** Firebox lining: back, splayed cheeks, floor and throat, all soot-darkened brick. */
function fireboxLining(): MergePart[] {
  const backHalf = 0.36;
  const backZ = 0.1;
  const cheeks = [-1, 1].map((sx) => {
    const dx = sx * (FIRE_HALF - backHalf);
    const dz = ZF - backZ;
    const length = Math.hypot(dx, dz);
    const yaw = Math.atan2(dx, dz);
    // Centre on the inner face's midpoint, pushed half a thickness outward (away from the fire).
    const nx = (sx * dz) / length;
    const nz = (-sx * dx) / length;
    const cx = (sx * (backHalf + FIRE_HALF)) / 2 + nx * 0.03;
    const cz = (backZ + ZF) / 2 + nz * 0.03;
    return box([0.06, FIRE_TOP - FIRE_FLOOR, length], [cx, (FIRE_TOP + FIRE_FLOOR) / 2, cz], [0, yaw, 0]);
  });
  return [
    span([-backHalf - 0.06, FIRE_FLOOR, Z0], [backHalf + 0.06, FIRE_TOP, backZ]),
    ...cheeks,
    span([-FIRE_HALF, CLEAR, Z0], [FIRE_HALF, FIRE_FLOOR, ZF]),
    span([-FIRE_HALF, FIRE_TOP - 0.05, Z0], [FIRE_HALF, FIRE_TOP, ZF - 0.02]),
  ];
}

/** Recessed old brickwork in the retrofit opening, with loose bricks along its ragged edge. */
function exposedBrick(): MergePart[] {
  const parts: MergePart[] = [span([-OPEN_HALF, OPEN_BOTTOM, Z0], [OPEN_HALF, OPEN_TOP, 0.3])];
  const course = 0.075;
  const rows = Math.floor((OPEN_TOP - OPEN_BOTTOM - 0.04) / course);
  for (let row = 0; row < rows; row += 1) {
    const y = OPEN_BOTTOM + 0.04 + row * course;
    // Broken plaster edge: one or two bricks proud on each side, stepping in and out.
    for (const sx of [-1, 1]) {
      const inset = ((row * 7 + (sx > 0 ? 3 : 0)) % 4) * 0.055;
      parts.push(box([0.2, 0.062, 0.1], [sx * (OPEN_HALF - 0.1 - inset), y, 0.33], [0, 0, ((row % 3) - 1) * 0.015]));
      if (row % 3 === 0) parts.push(box([0.2, 0.062, 0.08], [sx * (OPEN_HALF - 0.32 - inset), y, 0.32]));
    }
  }
  // A ragged top course where the plaster was cut back.
  for (let i = 0; i < 6; i += 1) parts.push(box([0.2, 0.062, 0.1], [-0.55 + i * 0.22, OPEN_TOP - 0.05 - (i % 2) * 0.075, 0.33]));
  return parts;
}

function tileSlipsAndHearth(): MergePart[] {
  const t = 0.012;
  return [
    span([-FIRE_HALF - 0.15, FIRE_FLOOR, ZF], [-FIRE_HALF, FIRE_TOP, ZF + t]),
    span([FIRE_HALF, FIRE_FLOOR, ZF], [FIRE_HALF + 0.15, FIRE_TOP, ZF + t]),
    span([-FIRE_HALF - 0.15, FIRE_TOP, ZF], [FIRE_HALF + 0.15, FIRE_TOP + 0.12, ZF + t]),
    // Hearth slab, raised on its own thickness and kept clear of the floorboards.
    span([-0.98, CLEAR, ZF - 0.02], [0.98, 0.07, ZF + 0.52]),
  ];
}

function mantel(): MergePart[] {
  const parts: MergePart[] = [];
  for (const sx of [-1, 1]) {
    parts.push(span([sx * 0.66 - (sx > 0 ? 0 : 0.2), 0.07, ZF], [sx * 0.66 + (sx > 0 ? 0.2 : 0), 1.06, ZF + 0.11]));
    parts.push(span([sx * 0.66 - (sx > 0 ? 0.015 : 0.215), 0.07, ZF], [sx * 0.66 + (sx > 0 ? 0.215 : 0.015), 0.2, ZF + 0.13]));
    parts.push(span([sx * 0.76 - 0.07, 1.12, ZF + 0.08], [sx * 0.76 + 0.07, 1.2, ZF + 0.2]));
  }
  parts.push(span([-0.88, 1.05, ZF], [0.88, 1.2, ZF + 0.1]));
  parts.push(span([-0.6, 1.08, ZF + 0.1], [0.6, 1.16, ZF + 0.115]));
  parts.push(span([-0.99, 1.2, ZF - 0.01], [0.99, 1.25, ZF + 0.25]));
  return parts;
}

function ironwork(): MergePart[] {
  const parts: MergePart[] = [];
  const gz = 0.33;
  const lift = FIRE_FLOOR + 0.004;
  // Grate basket: legs, bottom bars, front bars and rails.
  for (const sx of [-1, 1]) for (const z of [gz - 0.2, gz]) parts.push(span([sx * 0.25 - 0.012, lift, z - 0.012], [sx * 0.25 + 0.012, lift + 0.06, z + 0.012]));
  for (let i = 0; i < 5; i += 1) parts.push(span([-0.26, lift + 0.06, gz - 0.21 + i * 0.05], [0.26, lift + 0.075, gz - 0.2 + i * 0.05]));
  for (let i = 0; i < 7; i += 1) parts.push(cylinder(0.008, 0.008, 0.15, 5, [-0.24 + i * 0.08, lift + 0.14, gz + 0.012]));
  for (const y of [lift + 0.07, lift + 0.215]) parts.push(cylinder(0.01, 0.01, 0.54, 6, [0, y, gz + 0.012], [0, 0, Math.PI / 2]));
  // Andirons standing in front of the grate.
  for (const sx of [-1, 1]) {
    parts.push(span([sx * 0.33 - 0.015, lift, gz - 0.25], [sx * 0.33 + 0.015, lift + 0.03, gz + 0.06]));
    parts.push(cylinder(0.014, 0.018, 0.24, 6, [sx * 0.33, lift + 0.12, gz + 0.06]));
    parts.push(cylinder(0.03, 0.03, 0.04, 8, [sx * 0.33, lift + 0.26, gz + 0.06]));
  }
  // Retrofit bracing over the opened brick: crossed straps, a through-bolted channel, bolts.
  const width = OPEN_HALF * 2 - 0.1;
  const height = OPEN_TOP - OPEN_BOTTOM - 0.12;
  const diagonal = Math.hypot(width, height);
  const lean = Math.atan2(width, height);
  for (const sx of [-1, 1]) parts.push(box([0.075, diagonal, 0.012], [0, (OPEN_TOP + OPEN_BOTTOM) / 2, 0.385], [0, 0, sx * lean]));
  parts.push(span([-OPEN_HALF - 0.09, 2.18, 0.3], [OPEN_HALF + 0.09, 2.27, ZF + 0.015]));
  for (const sx of [-1, 1]) for (const y of [2.205, 2.245]) parts.push(cylinder(0.014, 0.014, 0.02, 6, [sx * (OPEN_HALF + 0.05), y, ZF + 0.025], [Math.PI / 2, 0, 0]));
  return parts;
}

function logs(): MergePart[] {
  const y = FIRE_FLOOR + 0.004 + 0.075;
  return [
    cylinder(0.055, 0.06, 0.5, 8, [0.0, y + 0.06, 0.24], [0, 0.12, Math.PI / 2]),
    cylinder(0.05, 0.052, 0.46, 8, [0.02, y + 0.06, 0.34], [0, -0.18, Math.PI / 2]),
    cylinder(0.045, 0.05, 0.42, 8, [-0.02, y + 0.15, 0.29], [0, 0.35, Math.PI / 2]),
  ];
}

function embers(): MergePart[] {
  const y = FIRE_FLOOR + 0.004 + 0.075;
  const parts: MergePart[] = [];
  for (let i = 0; i < 18; i += 1) {
    parts.push(box([0.06, 0.03, 0.05], [-0.23 + (i % 6) * 0.092, y + 0.016 + (i % 2) * 0.01, 0.16 + Math.floor(i / 6) * 0.08], [0.2 * (i % 3), i * 0.7, 0]));
  }
  // Glowing seams along the undersides of the logs.
  parts.push(box([0.4, 0.012, 0.02], [0, y + 0.012, 0.25], [0, 0.12, 0]));
  parts.push(box([0.36, 0.012, 0.02], [0.02, y + 0.012, 0.35], [0, -0.18, 0]));
  return parts;
}

export const FIREPLACE_BUILDERS: readonly (() => MergePart[])[] = [
  breastPlaster,
  fireboxLining,
  exposedBrick,
  tileSlipsAndHearth,
  mantel,
  ironwork,
  logs,
  embers,
];
export const FIREPLACE_TRIANGLES = FIREPLACE_BUILDERS.reduce((sum, build) => sum + countTriangles(build), 0);
export const FIREPLACE_DRAW_CALLS = FIREPLACE_BUILDERS.length;

/** Story-required set dressing remains present at every tier. No new lights. */
export function OpenedChimneyBreast() {
  const ember = useRef<MeshStandardMaterial>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (ember.current) ember.current.emissiveIntensity = 2.1 + Math.sin(t * 7.3) * 0.25 + Math.sin(t * 3.1 + 1.7) * 0.35;
  });
  return <group name="prop-chimney_breast_opened" position={CHIMNEY_POSITION} rotation={[0, Math.PI / 2, 0]} userData={{ required: "story" }}>
    <MergedMesh name="chimney-plaster" build={breastPlaster}><Pbr kind="plaster" color="#d9cbb0" /></MergedMesh>
    <MergedMesh name="chimney-firebox" build={fireboxLining}><Pbr kind="sootBrick" roughness={1.1} emissive="#5a1c06" emissiveIntensity={0.35} /></MergedMesh>
    <MergedMesh name="chimney-exposed-brick" build={exposedBrick}><Pbr kind="redBrick" color="#b3846c" /></MergedMesh>
    <MergedMesh name="chimney-tile-hearth" build={tileSlipsAndHearth}><Pbr kind="tile" color="#4d6a58" /></MergedMesh>
    <MergedMesh name="chimney-mantel" build={mantel} castShadow><Pbr kind="varnishedWood" color="#6b3f26" /></MergedMesh>
    <MergedMesh name="chimney-ironwork" build={ironwork}><Pbr kind="castIron" color="#5d5955" /></MergedMesh>
    <MergedMesh name="chimney-logs" build={logs} receiveShadow={false}>
      <meshStandardMaterial color="#2a1a10" roughness={0.95} emissive="#a3360c" emissiveIntensity={0.18} />
    </MergedMesh>
    <MergedMesh name="chimney-embers" build={embers} receiveShadow={false}>
      <meshStandardMaterial ref={ember} color="#ff8a3d" emissive="#ff4d12" emissiveIntensity={2.1} roughness={0.8} />
    </MergedMesh>
  </group>;
}

export function GrandfatherClock() {
  const pendulum = useRef<Group>(null);
  useFrame(({ clock }) => { if (pendulum.current) pendulum.current.rotation.z = Math.sin(clock.elapsedTime * Math.PI) * .07; });
  return <group name="prop-grandfather_clock" position={[2.15, .2, -3.92]} userData={{ required: "story" }}>
    <mesh position={[0, 1.13, 0]}><boxGeometry args={[.56, 2.26, .38]} /><Pbr kind="varnishedWood" color="#462a1c" /></mesh>
    <mesh position={[0, 1.88, .201]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[.23, .23, .035, 24]} /><Pbr kind="brass" color="#b18a4d" /></mesh>
    <ClockDial position={[0, 1.88, .224]} radius={.209} hour={10} minute={10} roman />
    <mesh position={[0, .92, .201]}><planeGeometry args={[.32, 1.18]} /><meshBasicMaterial color="#18140f" /></mesh>
    <group ref={pendulum} position={[0, 1.46, .225]}>
      <mesh position={[0, -.44, 0]}><boxGeometry args={[.025, .88, .02]} /><Pbr kind="brass" color="#c9ab67" /></mesh>
      <mesh position={[0, -.87, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[.12, .12, .035, 16]} /><Pbr kind="brass" color="#c9ab67" /></mesh>
    </group>
  </group>;
}
