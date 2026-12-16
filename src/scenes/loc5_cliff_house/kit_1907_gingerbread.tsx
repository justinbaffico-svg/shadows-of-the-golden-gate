import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, type JSX } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { GraphicsTierId, PointLightPoolEntry } from "../../contracts/graphics.js";
import type { TimeOfDay } from "../../contracts/zones.js";
import { PUZZLE_11_NODE } from "../../data/finds/cliff-house-1907.js";
import { activeShot } from "../../cinematics/timeline.js";
import { useGameStore } from "../../state/index.js";
import { storyGateOpen } from "../../state/hotspots.js";
import { ProceduralEnvironment } from "../shared/environment.js";
import { usePbrMaterial, Pbr } from "../shared/materials.js";
import { EmissiveHaloSprite } from "./kit_2026_sutro.js";
import { SceneFog } from "../shared/fog.js";
import { mergeWorldUvParts, type MergePart } from "../shared/world-uv.js";
import type { StoryGate } from "../types.js";

const TEMP_OBJECT = new THREE.Object3D();

// ------------------------------------------------------------------ The Golden Gate Oracle, 1907

type XYZ = readonly [number, number, number];

/**
 * Zone-local seat of the booth on the glb alcove's rug. Round 5 moved it 0.3 m toward the room so its
 * glass and apron sit on the front face of the cabinet's glb collider (obstacle box z -4.6 .. -3.2):
 * the hotspots on them are then outside the box, where the Classic sight line can reach them.
 */
export const ORACLE_1907_POSITION: XYZ = [5.9, 0, -3.6];

/**
 * The lower maintenance apron opens once the camera obscura has given Ada the cam code (Puzzle 11):
 * its two mahogany leaves stand open on the five prime cams, the crimson velvet fortune tray is
 * drawn out above them and the escapement schematic is pinned inside the right leaf.
 */
export const ORACLE_1907_APRON_GATE: StoryGate = { requiredNodeIds: [PUZZLE_11_NODE] };

/** Booth-local apron opening (front plane of the plinth at z 0.455). */
const APRON = { halfWidth: 0.5, bottom: 0.24, top: 0.79, front: 0.455 } as const;
const LEAF_THICKNESS = 0.022;
const LEAF_SWING = (100 * Math.PI) / 180;

/** The five prime cams, spindles I to V left to right as seen from the parlor (patent and plate). */
export const ORACLE_1907_CAM_TEETH = [17, 11, 23, 13, 19] as const;
const CAM_MODULE = 0.0085;
const CAM_DEPTH = 0.012;
const CAM_SPACING = 0.18;
/** Booth-local centre height of the cam axle and the cams' front faces. */
const CAM_Y = 0.5;
const CAM_FACE_Z = 0.402;

/** Booth-local centre of each cam's front face. */
export function oracle1907CamCentres(): readonly XYZ[] {
  return ORACLE_1907_CAM_TEETH.map((_, i): XYZ => [(i - 2) * CAM_SPACING, CAM_Y, CAM_FACE_Z]);
}

/** Booth-local back edge of the tray. The cinematic draws it out to expose the hiding place. */
const TRAY_PIVOT: XYZ = [0, 0.675, 0.3];
const TRAY_SIZE = { width: 0.44, height: 0.05, depth: 0.24 } as const;
const TRAY_TRAVEL = { openZ: APRON.front, closedZ: APRON.front - TRAY_SIZE.depth };

/** The marquee fascia over the vitrine; its front face carries the `oracle-marquee` atlas card. */
export const ORACLE_1907_MARQUEE = { centre: [0, 2.175, 0.43] as XYZ, size: [1.06, 0.17] as const, depth: 0.03 } as const;

/**
 * Zone-local centre and outward normal of the right apron leaf's inner face (the pinned escapement
 * schematic, exhibit `cliff1907_oracle_apron`), with the leaf swung open.
 */
export function oracle1907SchematicFace(): { readonly centre: XYZ; readonly normal: XYZ } {
  const normal: XYZ = [-Math.sin(LEAF_SWING), 0, -Math.cos(LEAF_SWING)];
  const leaf = rightLeafCentre();
  const out = LEAF_THICKNESS / 2 + 0.002;
  return {
    centre: [ORACLE_1907_POSITION[0] + leaf[0] + normal[0] * out, ORACLE_1907_POSITION[1] + leaf[1] + 0.015,
      ORACLE_1907_POSITION[2] + leaf[2] + normal[2] * out],
    normal,
  };
}

function rightLeafCentre(): XYZ {
  const half = APRON.halfWidth / 2;
  return [APRON.halfWidth + half * Math.cos(Math.PI - LEAF_SWING), (APRON.bottom + APRON.top) / 2,
    APRON.front + LEAF_THICKNESS / 2 + half * Math.sin(LEAF_SWING)];
}

interface ColoredPart extends MergePart {
  readonly color: THREE.ColorRepresentation;
}

function box(size: XYZ, position: XYZ, rotation?: XYZ): MergePart {
  return { geometry: new THREE.BoxGeometry(...size), position, ...(rotation ? { rotation } : {}) };
}

/** Bake transforms and one colour per part into a single vertex-coloured batch (no UVs needed). */
function mergeColored(parts: readonly ColoredPart[]): THREE.BufferGeometry {
  const prepared = parts.map(({ geometry, position, rotation, color }) => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    geometry.dispose();
    for (const name of Object.keys(g.attributes)) if (name !== "position" && name !== "normal") g.deleteAttribute(name);
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...(position ?? [0, 0, 0])),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rotation ?? [0, 0, 0]))), new THREE.Vector3(1, 1, 1)));
    const c = new THREE.Color(color);
    const colors = new Float32Array(g.getAttribute("position").count * 3);
    for (let i = 0; i < colors.length; i += 3) colors.set([c.r, c.g, c.b], i);
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return g;
  });
  const merged = mergeGeometries(prepared)!;
  prepared.forEach((g) => g.dispose());
  return merged;
}

/**
 * A cam: a spur gear with `teeth` countable teeth (pitch radius module x teeth / 2), front face at z = depth.
 * Mobile draws only the toothed front face (the cams sit 5 cm deep in the dark housing, seen face on).
 */
function camGeometry(teeth: number, tier: GraphicsTierId): THREE.BufferGeometry {
  const pitch = (CAM_MODULE * teeth) / 2;
  const tip = pitch + CAM_MODULE;
  const root = pitch - 1.25 * CAM_MODULE;
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  let first = true;
  for (let i = 0; i < teeth; i += 1) {
    const a = i * step + Math.PI / 2;
    for (const [r, t] of [[root, a], [tip, a + step * 0.16], [tip, a + step * 0.44], [root, a + step * 0.6]] as const) {
      const x = r * Math.cos(t), y = r * Math.sin(t);
      if (first) shape.moveTo(x, y); else shape.lineTo(x, y);
      first = false;
    }
  }
  shape.closePath();
  if (tier === "mobile") return new THREE.ShapeGeometry(shape, 1).translate(0, 0, CAM_DEPTH);
  return new THREE.ExtrudeGeometry(shape, { depth: CAM_DEPTH, bevelEnabled: false, curveSegments: 1 });
}

/** The Oracle's story state: the apron leaves and what they reveal. */
export interface Oracle1907State {
  readonly open: boolean;
  readonly hidingRing?: boolean;
}
const ORACLE_WORST_CASE: Oracle1907State = { open: true, hidingRing: true };

const MAHOGANY_DARK = "#2a130d", HOLLOW = "#140c09", VELVET = "#7a1626", CURTAIN = "#5c1824";
const SKIN = "#ecc9a8", HAIR = "#2b1a14", BROW = "#3a2219", LIPS = "#a8454c", IRIS = "#3b2a20", GOLD = "#d9ab55";
const ROBE = "#2f4a35", ROBE_TRIM = "#b08a3e", CARD = "#efe6cf", PAPER = "#e8dcbc", INK = "#5a4a3a";
const LEATHER = "#5b3520", LEATHER_DARK = "#3f2414", STRAP = "#2e1a10", IRON = "#8a8d90", HANDLE = "#3b2416";

/** Zone-local seat of Ada's leather satchel on the reception counter (act3_1907_parlor_007, act3_1907_arcade_003). */
export const PARLOR_SATCHEL = { base: [0.85, 1.112, 2.8] as XYZ, size: [0.38, 0.24, 0.13] as XYZ } as const;
/** Zone-local point where the case-knife's blade enters the vestibule wall over the Barbary note. */
export const BARBARY_KNIFE_SEAT: XYZ = [1.55, 1.578, 6.8];

/** Booth-local parts, shifted from zone-local (the satchel and the knife ride in the booth's batches). */
const fromZone = ([x, y, z]: XYZ): XYZ =>
  [x - ORACLE_1907_POSITION[0], y - ORACLE_1907_POSITION[1], z - ORACLE_1907_POSITION[2]];

/** Parts already transformed by a matrix (a tilted knife built in its own frame). */
function framed(parts: readonly ColoredPart[], matrix: THREE.Matrix4): ColoredPart[] {
  return parts.map(({ geometry, position, rotation, color }) => {
    geometry.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...(position ?? [0, 0, 0])),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rotation ?? [0, 0, 0]))), new THREE.Vector3(1, 1, 1)));
    geometry.applyMatrix4(matrix);
    return { geometry, color };
  });
}

function satchelParts(): ColoredPart[] {
  const [x, y, z] = PARLOR_SATCHEL.base;
  const [w, h, d] = PARLOR_SATCHEL.size;
  const front = z + d / 2;
  const at = (p: XYZ) => fromZone(p);
  return [
    { ...box([w, h, d], at([x, y + h / 2, z])), color: LEATHER },
    // the flap folds over the top and down the front, two straps buckle it shut
    { ...box([w + 0.004, 0.006, d + 0.004], at([x, y + h + 0.003, z])), color: LEATHER_DARK },
    { ...box([w + 0.004, 0.1, 0.006], at([x, y + h - 0.05, front + 0.003])), color: LEATHER_DARK },
    ...[-1, 1].flatMap((side): ColoredPart[] => [
      { ...box([0.03, 0.15, 0.004], at([x + side * 0.11, y + h - 0.1, front + 0.008])), color: STRAP },
      { ...box([0.036, 0.03, 0.006], at([x + side * 0.11, y + h - 0.165, front + 0.009])), color: GOLD },
    ]),
    { geometry: new THREE.TorusGeometry(0.06, 0.009, 4, 8, Math.PI), position: at([x, y + h + 0.006, z]), color: STRAP },
  ];
}

function knifeParts(): ColoredPart[] {
  // Built along +x from the buried tip; the handle rises up and to the viewer's right (-x) off the wall.
  const local: ColoredPart[] = [
    { ...box([0.085, 0.016, 0.003], [0.0225, 0, 0]), color: IRON },
    { ...box([0.012, 0.02, 0.012], [0.071, 0, 0]), color: IRON },
    { ...box([0.095, 0.02, 0.014], [0.1245, 0, 0]), color: HANDLE },
    ...[0.1, 0.145].map((px): ColoredPart => ({ ...box([0.006, 0.006, 0.016], [px, 0, 0]), color: GOLD })),
  ];
  const direction = new THREE.Vector3(-0.55, 0.32, -0.77).normalize();
  const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), direction);
  return framed(local, new THREE.Matrix4().compose(new THREE.Vector3(...fromZone(BARBARY_KNIFE_SEAT)), quaternion, new THREE.Vector3(1, 1, 1)));
}

/**
 * One mesh per batch, booth-local: mahogany, brass, a vertex-coloured batch (the lady, the hollow, the
 * curtain, the schematic, the satchel and the knife), the glass, and the fortune tray (its own mesh so
 * the C5 cue can slide it shut). Five draws on every tier.
 */
export function buildOracle1907Batches(tier: GraphicsTierId, state: Oracle1907State = ORACLE_WORST_CASE) {
  const segments = tier === "mobile" ? 8 : tier === "laptop" ? 12 : 16;
  const fine = tier === "mobile" ? 10 : 18;
  const sphere = (size: XYZ) => new THREE.SphereGeometry(1, segments, Math.max(4, segments / 2)).scale(...size);
  const turned = (profile: readonly (readonly [number, number])[], position: XYZ, rotation?: XYZ, scale = 1): MergePart => ({
    geometry: new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r * scale, y * scale)), fine),
    position,
    ...(rotation ? { rotation } : {}),
  });
  const front: XYZ = [Math.PI / 2, 0, 0];
  const tint = (part: MergePart, color: THREE.ColorRepresentation): ColoredPart => ({ ...part, color });

  // ---- mahogany: the plinth is a hollow case so the apron can open on the cams
  const wood: MergePart[] = [
    ...[-1, 1].map((side) => box([0.03, 0.86, 0.91], [side * 0.595, 0.442, 0])),
    box([1.16, 0.86, 0.03], [0, 0.442, -0.44]),
    box([1.16, 0.03, 0.88], [0, 0.027, 0]),
    box([1.16, APRON.bottom - 0.012, 0.03], [0, (APRON.bottom + 0.012) / 2, 0.44]),
    box([1.16, 0.872 - APRON.top, 0.03], [0, (APRON.top + 0.872) / 2, 0.44]),
    ...[-1, 1].map((side) => box([0.08, APRON.top - APRON.bottom, 0.03], [side * 0.54, (APRON.top + APRON.bottom) / 2, 0.44])),
    box([1.3, 0.1, 1.0], [0, 0.922, 0]),
    box([1.12, 0.06, 0.82], [0, 1.002, -0.02]),
    ...[-1, 1].flatMap((side) => [box([0.06, 1.0, 0.06], [side * 0.53, 1.532, 0.37]), box([0.06, 1.0, 0.06], [side * 0.53, 1.532, -0.37])]),
    box([1.14, 0.06, 0.84], [0, 2.06, 0]),
    box([ORACLE_1907_MARQUEE.size[0], ORACLE_1907_MARQUEE.size[1], ORACLE_1907_MARQUEE.depth],
      [0, ORACLE_1907_MARQUEE.centre[1], ORACLE_1907_MARQUEE.centre[2] - ORACLE_1907_MARQUEE.depth / 2]),
  ];
  const crest = new THREE.Shape();
  crest.moveTo(-0.5, 0); crest.lineTo(0.5, 0); crest.lineTo(0.5, 0.06);
  crest.quadraticCurveTo(0.3, 0.06, 0.22, 0.16); crest.quadraticCurveTo(0, 0.3, -0.22, 0.16);
  crest.quadraticCurveTo(-0.3, 0.06, -0.5, 0.06); crest.closePath();
  wood.push({ geometry: new THREE.ExtrudeGeometry(crest, { depth: 0.04, bevelEnabled: false, curveSegments: 4 }), position: [0, 2.26, 0.39] });

  // ---- brass: trims, the coin plate, the lady's collar and throat voice horn, the cam train
  const brass: MergePart[] = [
    box([1.26, 0.025, 0.02], [0, 0.95, 0.505]),
    box([1.1, 0.02, 0.02], [0, 1.022, 0.4]),
    box([1.08, 0.012, 0.012], [0, 2.093, 0.436]),
    box([1.08, 0.012, 0.012], [0, 2.257, 0.436]),
    box([0.24, 0.026, 0.09], [0.33, 0.985, 0.445]),
    box([0.06, 0.004, 0.012], [0.33, 0.9995, 0.47]),
    { geometry: new THREE.TorusGeometry(0.07, 0.013, 6, fine), position: [0, 1.528, -0.094], rotation: [Math.PI / 2, 0, 0] },
    turned([[0.011, 0], [0.013, 0.04], [0.021, 0.068], [0.038, 0.088], [0.054, 0.1], [0.058, 0.104], [0.051, 0.104]], [0, 1.435, 0.09], front),
  ];
  // hinge knuckles beside the apron
  for (const side of [-1, 1]) for (const y of [0.32, 0.71]) {
    brass.push({ geometry: new THREE.CylinderGeometry(0.008, 0.008, 0.05, 6), position: [side * APRON.halfWidth, y, APRON.front + 0.012] });
  }

  // ---- colour batch: the lady (pinned dark hair, porcelain face, green brocade robe, a fan of fortune cards)
  const FIG = 0.8;
  const fy = (y: number) => 1.032 + (y - 1.176) * FIG;
  const fig = ([x, y, z]: XYZ): XYZ => [x * FIG, fy(y), z * FIG - 0.03];
  const round = (size: XYZ, at: XYZ, rotation?: XYZ): MergePart => ({
    geometry: sphere([size[0] * FIG, size[1] * FIG, size[2] * FIG]), position: fig(at), ...(rotation ? { rotation } : {}),
  });
  const colored: ColoredPart[] = [
    tint(box([1.0, 0.98, 0.02], [0, 1.53, -0.36]), CURTAIN),
    tint(turned([[0, 0], [0.332, 0], [0.326, 0.16], [0.371, 0.36], [0.338, 0.48], [0.21, 0.575], [0.114, 0.6], [0, 0.6]], fig([0, 1.176, -0.11]), undefined, FIG), ROBE),
    tint(round([0.178, 0.17, 0.162], [-0.275, 1.586, -0.07]), ROBE),
    tint(round([0.178, 0.17, 0.162], [0.275, 1.586, -0.07]), ROBE),
    tint(round([0.119, 0.235, 0.118], [-0.36, 1.425, 0.212], [1.32, 0, -0.22]), ROBE),
    tint(round([0.119, 0.235, 0.118], [0.36, 1.425, 0.212], [1.32, 0, 0.22]), ROBE),
    tint({ geometry: new THREE.TorusGeometry(0.335 * FIG, 0.012, 4, 16), position: fig([0, 1.336, -0.11]), rotation: [Math.PI / 2, 0, 0] }, ROBE_TRIM),
    tint(round([0.096, 0.119, 0.047], [-0.405, 1.457, 0.417], [1.01, -0.27, -0.45]), SKIN),
    tint(round([0.081, 0.119, 0.046], [0.372, 1.46, 0.406], [1.09, 0.21, 0.34]), SKIN),
  ];
  // a fan of four fortune cards in her right hand
  for (let i = 0; i < 4; i += 1) {
    const [hx, hy, hz] = fig([0.372, 1.52, 0.42]);
    colored.push(tint(box([0.045, 0.07, 0.002], [hx - 0.02 + i * 0.012, hy + 0.02, hz + 0.004 * i], [0, 0, 0.5 - i * 0.28]), CARD));
  }
  // head (Wharf twin): porcelain face, a pinned bun and a soft roll of dark hair, brows, rose lips, gold comb
  const head = (part: MergePart, color: THREE.ColorRepresentation): ColoredPart => {
    const [x, y, z] = part.position ?? [0, 0, 0];
    part.geometry.scale(FIG, FIG, FIG);
    return { ...part, position: fig([x, 1.98 + y, -0.08 + z]), color };
  };
  const hround = (size: XYZ, at: XYZ, rotation?: XYZ): MergePart => ({ geometry: sphere(size), position: at, ...(rotation ? { rotation } : {}) });
  const face = turned([[0, -0.218], [0.087, -0.218], [0.086, -0.176], [0.107, -0.15], [0.124, -0.116], [0.141, -0.046], [0.155, 0.021],
    [0.153, 0.091], [0.132, 0.145], [0.092, 0.171], [0, 0.182]], [0, 0, 0]);
  face.geometry.scale(1, 1, 0.83);
  colored.push(
    head(face, SKIN),
    head(hround([0.032, 0.053, 0.035], [0, -0.019, 0.133], [-0.24, 0, 0]), SKIN),
    head(hround([0.165, 0.118, 0.152], [0, 0.098, -0.03]), HAIR),
    head(hround([0.088, 0.078, 0.082], [0, 0.196, -0.088]), HAIR),
    head(hround([0.142, 0.042, 0.06], [0, 0.142, 0.06], [0.35, 0, 0]), HAIR),
    head(hround([0.046, 0.068, 0.05], [-0.134, 0.035, 0.012]), HAIR),
    head(hround([0.046, 0.068, 0.05], [0.134, 0.035, 0.012]), HAIR),
    head(hround([0.033, 0.006, 0.012], [-0.066, 0.069, 0.118], [0, -0.28, -0.12]), BROW),
    head(hround([0.033, 0.006, 0.012], [0.066, 0.069, 0.118], [0, 0.28, 0.12]), BROW),
    head(hround([0.012, 0.012, 0.008], [-0.065, 0.037, 0.128]), IRIS),
    head(hround([0.012, 0.012, 0.008], [0.065, 0.037, 0.128]), IRIS),
    head(hround([0.03, 0.009, 0.01], [0, -0.088, 0.104]), LIPS),
    head(hround([0.04, 0.022, 0.012], [-0.098, 0.162, 0.052], [0, 0, 0.5]), GOLD),
  );
  // the hollow behind the apron
  colored.push(tint(box([1.0, APRON.top - APRON.bottom, 0.01], [0, (APRON.top + APRON.bottom) / 2, 0.3]), HOLLOW));
  colored.push(...satchelParts(), ...knifeParts());

  const leafHeight = APRON.top - APRON.bottom;
  const leafY = (APRON.top + APRON.bottom) / 2;
  let tray: THREE.BufferGeometry | null = null;
  if (state.open) {
    // two leaves swung open on their outer hinges
    for (const side of [-1, 1]) {
      const [cx, , cz] = rightLeafCentre();
      wood.push(box([APRON.halfWidth, leafHeight, LEAF_THICKNESS], [side * cx, leafY, cz], [0, side * LEAF_SWING, 0]));
    }
    // the escapement schematic pinned inside the right leaf
    const [rx, , rz] = rightLeafCentre();
    const inward = LEAF_THICKNESS / 2 + 0.001;
    const nx = -Math.sin(LEAF_SWING), nz = -Math.cos(LEAF_SWING);
    colored.push(tint(box([0.3, 0.4, 0.002], [rx + nx * inward, leafY + 0.015, rz + nz * inward], [0, LEAF_SWING, 0]), PAPER));
    for (const [du, dv] of [[-0.13, 0.18], [0.13, 0.18], [-0.13, -0.18], [0.13, -0.18]] as const) {
      const along = new THREE.Vector3(du, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), LEAF_SWING);
      colored.push(tint(box([0.008, 0.008, 0.004], [rx + nx * (inward + 0.002) + along.x, leafY + 0.015 + dv, rz + nz * (inward + 0.002) + along.z],
        [0, LEAF_SWING, 0]), GOLD));
    }
    // ink lines of the five spindles on the schematic
    for (let i = 0; i < 5; i += 1) {
      const along = new THREE.Vector3((i - 2) * 0.05, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), LEAF_SWING);
      colored.push(tint(box([0.03, 0.03, 0.001], [rx + nx * (inward + 0.0015) + along.x, leafY - 0.04, rz + nz * (inward + 0.0015) + along.z],
        [0, LEAF_SWING, 0]), INK));
    }
    // the five prime cams on their axle (17, 11, 23, 13, 19 teeth), with hubs
    oracle1907CamCentres().forEach(([x, y, z], i) => {
      brass.push({ geometry: camGeometry(ORACLE_1907_CAM_TEETH[i]!, tier), position: [x, y, z - CAM_DEPTH] });
      brass.push({ geometry: new THREE.CylinderGeometry(0.018, 0.018, 0.024, 8), position: [x, y, z - CAM_DEPTH / 2], rotation: front });
    });
    brass.push({ geometry: new THREE.CylinderGeometry(0.008, 0.008, 0.96, 6), position: [0, CAM_Y, CAM_FACE_Z - 0.02], rotation: [0, 0, Math.PI / 2] });
    // the crimson velvet fortune tray, drawn out of the cam housing (local to TRAY_PIVOT)
    const { width, height, depth } = TRAY_SIZE;
    // The drawer disappears under the cabinet lip. Keep its contents in the same draw call.
    wood.push(box([width + 0.025, APRON.top - TRAY_PIVOT[1] - height, depth],
      [0, (APRON.top + TRAY_PIVOT[1] + height) / 2, APRON.front - depth / 2]));
    tray = mergeColored([
      tint(box([width, 0.008, depth], [0, 0.004, depth / 2]), MAHOGANY_DARK),
      tint(box([width - 0.02, 0.004, depth - 0.02], [0, 0.01, depth / 2]), VELVET),
      ...[-1, 1].map((side) => tint(box([0.01, height, depth], [side * (width / 2 - 0.005), height / 2, depth / 2]), MAHOGANY_DARK)),
      tint(box([width, height, 0.012], [0, height / 2, depth - 0.006]), MAHOGANY_DARK),
      tint({ geometry: sphere([0.012, 0.012, 0.012]), position: [0, height / 2, depth + 0.01] }, GOLD),
      ...(state.hidingRing ? [
        tint({ geometry: new THREE.TorusGeometry(0.053, 0.009, 8, 32), position: [0, 0.021, depth / 2], rotation: front }, "#ffcf63"),
        tint(box([0.038, 0.022, 0.022], [0, 0.024, depth / 2 + 0.052]), GOLD),
      ] : []),
    ]);
  } else {
    // the two leaves shut over the cams, with the hex-key escutcheon at the meeting stiles
    for (const side of [-1, 1]) {
      wood.push(box([APRON.halfWidth, leafHeight, LEAF_THICKNESS], [side * APRON.halfWidth / 2, leafY, APRON.front + LEAF_THICKNESS / 2]));
    }
    brass.push({ geometry: new THREE.CylinderGeometry(0.022, 0.022, 0.008, 8), position: [0, leafY + 0.06, APRON.front + LEAF_THICKNESS + 0.004], rotation: front });
    colored.push(tint({ geometry: new THREE.CylinderGeometry(0.008, 0.008, 0.004, 6), position: [0, leafY + 0.06, APRON.front + LEAF_THICKNESS + 0.009], rotation: front },
      MAHOGANY_DARK));
  }

  const glass: MergePart[] = [
    { geometry: new THREE.PlaneGeometry(1.0, 0.98), position: [0, 1.532, 0.4] },
    { geometry: new THREE.PlaneGeometry(0.74, 0.98), position: [-0.53, 1.532, 0], rotation: [0, -Math.PI / 2, 0] },
    { geometry: new THREE.PlaneGeometry(0.74, 0.98), position: [0.53, 1.532, 0], rotation: [0, Math.PI / 2, 0] },
  ];
  return {
    wood: mergeWorldUvParts(wood),
    brass: mergeWorldUvParts(brass),
    colored: mergeColored(colored),
    glass: mergeWorldUvParts(glass),
    tray,
  };
}

/** Worst case (apron open, tray out): every batch's triangles and one draw each, from the real geometry. */
export function oracle1907BatchGpuStats(tier: GraphicsTierId): { readonly triangles: number; readonly drawCalls: number } {
  const geometries = Object.values(buildOracle1907Batches(tier)).filter((g): g is THREE.BufferGeometry => g !== null);
  const stats = {
    triangles: geometries.reduce((total, g) => total + (g.index?.count ?? g.getAttribute("position").count) / 3, 0),
    drawCalls: geometries.length,
  };
  geometries.forEach((geometry) => geometry.dispose());
  return stats;
}

export interface PointLight1907Placement {
  readonly entry: PointLightPoolEntry;
  readonly position: readonly [number, number, number];
  readonly color: string;
  readonly intensity: number;
}

export interface Storm1907LightingProps {
  readonly graphicsTier: GraphicsTierId;
  readonly timeOfDay: TimeOfDay;
  readonly roomTone: "parlor_sepia" | "camera_obscura_dark" | "dynamo_cellar";
  readonly activePointLights: readonly PointLight1907Placement[];
  readonly shadowCasterCount: number;
  readonly shadowCasters: ReadonlyArray<{
    readonly lightId: string;
    readonly position: readonly [number, number, number];
    readonly color: string;
    readonly intensity: number;
  }>;
}

/**
 * September 6, 1907 evening storm & gaslight/Edison arc-lamp lighting rig for Location 5B.
 *
 * Enforces:
 * - ZERO PointLight shadow casters (`castShadow={false}` always, `distance <= 5.5`, `decay={2}`).
 * - Tier shadow map caps (`mobile`: 0 shadow casters, `laptop`: 1 SpotLight @ 1024, `ultra`: 2 SpotLights @ 2048).
 */
export function Storm1907AtmosphereAndLighting({
  graphicsTier,
  timeOfDay,
  roomTone,
  activePointLights,
  shadowCasterCount,
  shadowCasters,
}: Storm1907LightingProps): JSX.Element {
  const stormWindowGlowRef = useRef<THREE.MeshBasicMaterial | null>(null);

  const fogColor =
    roomTone === "camera_obscura_dark"
      ? "#080b12"
      : roomTone === "dynamo_cellar"
        ? "#1a1410"
        : "#241911";
  const fogDensity =
    roomTone === "camera_obscura_dark"
      ? 0.052
      : roomTone === "dynamo_cellar"
        ? 0.038
        : 0.032;

  // Ambient/hemisphere fill stays at its authored level; the IBL adds reflections on top.
  const fillScale = 1;
  const shadowMapSize = graphicsTier === "ultra" ? 2048 : graphicsTier === "laptop" ? 1024 : 0;
  const enabledShadowCasters = shadowCasters.slice(0, shadowCasterCount);

  useFrame(({ clock }) => {
    if (!stormWindowGlowRef.current) return;
    const t = clock.getElapsedTime();
    // Subtle storm lightning & arc-lamp pulse every ~7 seconds
    const flash = Math.pow(Math.max(0, Math.sin(t * 0.9) * Math.sin(t * 4.3)), 8);
    stormWindowGlowRef.current.opacity = 0.08 + flash * 0.35;
  });

  return (
    <group name="storm-1907-atmosphere-and-lighting">
      <SceneFog color={fogColor} density={fogDensity} />
      <ProceduralEnvironment
        preset={roomTone === "dynamo_cellar" ? "wharfInterior" : "victorianGaslit"}
        timeOfDay={timeOfDay}
        tier={graphicsTier}
      />
      {/* Warm gaslit fill bright enough that panelling and furniture read; the camera obscura
          stays deliberately dim but never black. */}
      <ambientLight
        color={roomTone === "camera_obscura_dark" ? "#3a4a64" : "#c49a70"}
        intensity={(roomTone === "camera_obscura_dark" ? 0.32 : 0.5) * fillScale}
      />
      <hemisphereLight
        args={[
          roomTone === "camera_obscura_dark" ? "#4a6088" : "#f2c48d",
          "#3a2a1e",
          (roomTone === "camera_obscura_dark" ? 0.3 : 0.6) * fillScale,
        ]}
      />

      {enabledShadowCasters.map((caster) => (
        <spotLight
          key={caster.lightId}
          name={caster.lightId}
          position={[caster.position[0], caster.position[1], caster.position[2]]}
          color={caster.color}
          intensity={caster.intensity}
          angle={Math.PI / 3.0}
          penumbra={0.6}
          distance={22}
          decay={2}
          castShadow={true}
          shadow-mapSize={[shadowMapSize, shadowMapSize]}
          shadow-bias={-0.0004}
        />
      ))}

      {activePointLights.map((pt) => {
        const clampedDistance = Math.min(pt.entry.maxDistanceMeters, 6.0);
        return (
          <group key={pt.entry.lightId} name={pt.entry.lightId}>
            <pointLight
              position={[pt.position[0], pt.position[1], pt.position[2]]}
              color={pt.color}
              intensity={pt.intensity}
              distance={clampedDistance}
              decay={2}
              castShadow={false}
            />
            {pt.entry.usesEmissiveHaloSprite && (
              <EmissiveHaloSprite
                position={pt.position}
                color={pt.color}
                scale={0.44}
                opacity={0.82}
              />
            )}
          </group>
        );
      })}

      {/* Exterior storm-lashed Pacific window flash plane */}
      <mesh position={[0, 3.2, -9.8]}>
        <planeGeometry args={[14, 3.6, 1, 1]} />
        <meshBasicMaterial
          ref={stormWindowGlowRef}
          color="#a8c8ff"
          transparent
          opacity={0.12}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

/**
 * Instanced 1907 Victorian gingerbread fretwork brackets (`1907 gingerbread fretwork brackets` in `zone_5b1_1907_ocean_parlor`).
 */
export function InstancedGingerbreadFretwork({
  count,
  graphicsTier,
}: {
  readonly count: number;
  readonly graphicsTier: GraphicsTierId;
}): JSX.Element {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const radialSegs = graphicsTier === "ultra" ? 24 : graphicsTier === "laptop" ? 16 : 10;
  const segs = graphicsTier === "ultra" ? 40 : graphicsTier === "laptop" ? 28 : 16;

  const geometry = useMemo(
    () => new THREE.TorusGeometry(0.32, 0.048, radialSegs, segs, Math.PI * 1.25),
    [radialSegs, segs],
  );
  const material = usePbrMaterial("varnishedWood", { color: "#7a4528" }, graphicsTier);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useLayoutEffect(() => {
    const instanced = meshRef.current;
    if (!instanced) return;
    for (let i = 0; i < count; i++) {
      const bay = i % 8;
      const tier = Math.floor(i / 8);
      const x = -8.4 + bay * 2.4;
      const z = tier % 2 === 0 ? -5.8 : 4.6;
      const y = 3.2 + (tier % 3) * 0.42;
      TEMP_OBJECT.position.set(x, y, z);
      TEMP_OBJECT.rotation.set(0, (bay % 2) * Math.PI, Math.PI * 0.25);
      TEMP_OBJECT.scale.set(1, 1, 1);
      TEMP_OBJECT.updateMatrix();
      instanced.setMatrixAt(i, TEMP_OBJECT.matrix);
    }
    instanced.instanceMatrix.needsUpdate = true;
  }, [count]);

  return (
    <instancedMesh
      ref={meshRef}
      name="gingerbread_fretwork_brackets_1907"
      args={[geometry, material, count]}
      castShadow={graphicsTier !== "mobile"}
      receiveShadow={graphicsTier !== "mobile"}
    />
  );
}

/**
 * Instanced sepia-amber Welsbach gasolier & Edison arc globes (`Gasolier globes` in `zone_5b1_1907_ocean_parlor`).
 */
export function InstancedGasolierGlobes({
  count,
  graphicsTier,
}: {
  readonly count: number;
  readonly graphicsTier: GraphicsTierId;
}): JSX.Element {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const segs = graphicsTier === "ultra" ? 28 : graphicsTier === "laptop" ? 20 : 12;

  const geometry = useMemo(
    () => new THREE.SphereGeometry(0.14, segs, segs),
    [segs],
  );
  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#ffd08a",
        emissive: "#ff9d3b",
        emissiveIntensity: 1.4,
        roughness: 0.25,
        metalness: 0.05,
      }),
    [],
  );

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useLayoutEffect(() => {
    const instanced = meshRef.current;
    if (!instanced) return;
    const chandeliers = 6;
    const perChandelier = Math.max(1, Math.ceil(count / chandeliers));
    for (let i = 0; i < count; i++) {
      const cIdx = Math.floor(i / perChandelier) % chandeliers;
      const armIdx = i % perChandelier;
      const angle = (armIdx / perChandelier) * Math.PI * 2;
      const cx = -6.0 + (cIdx % 3) * 6.0;
      const cz = cIdx < 3 ? -2.8 : 2.8;
      TEMP_OBJECT.position.set(
        cx + Math.cos(angle) * 0.65,
        3.65 + (armIdx % 2) * 0.12,
        cz + Math.sin(angle) * 0.65,
      );
      TEMP_OBJECT.rotation.set(0, 0, 0);
      TEMP_OBJECT.scale.set(1, 1, 1);
      TEMP_OBJECT.updateMatrix();
      instanced.setMatrixAt(i, TEMP_OBJECT.matrix);
    }
    instanced.instanceMatrix.needsUpdate = true;
  }, [count]);

  return (
    <instancedMesh
      ref={meshRef}
      name="gasolier_globes_1907"
      args={[geometry, material, count]}
      castShadow={false}
      receiveShadow={false}
    />
  );
}

/**
 * Instanced 1907 electrical renovation timber scaffolding clamps (`Timber scaffolding clamps` in `zone_5b1_1907_ocean_parlor`).
 */
export function InstancedScaffoldingClamps({
  count,
  graphicsTier,
}: {
  readonly count: number;
  readonly graphicsTier: GraphicsTierId;
}): JSX.Element {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const segs = graphicsTier === "ultra" ? 28 : graphicsTier === "laptop" ? 20 : 12;
  const heightSegs = graphicsTier === "ultra" ? 8 : graphicsTier === "laptop" ? 5 : 3;

  const geometry = useMemo(
    () => new THREE.CylinderGeometry(0.08, 0.08, 0.28, segs, heightSegs),
    [segs, heightSegs],
  );
  const material = usePbrMaterial("wroughtIron", { color: "#5a4e45" }, graphicsTier);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useLayoutEffect(() => {
    const instanced = meshRef.current;
    if (!instanced) return;
    for (let i = 0; i < count; i++) {
      const col = i % 6;
      const level = Math.floor(i / 6);
      TEMP_OBJECT.position.set(-6.8 + col * 1.15, 0.6 + level * 0.55, -1.8 + (col % 2) * 1.4);
      TEMP_OBJECT.rotation.set(0, (col * Math.PI) / 4, Math.PI * 0.5);
      TEMP_OBJECT.scale.set(1, 1, 1);
      TEMP_OBJECT.updateMatrix();
      instanced.setMatrixAt(i, TEMP_OBJECT.matrix);
    }
    instanced.instanceMatrix.needsUpdate = true;
  }, [count]);

  return (
    <instancedMesh
      ref={meshRef}
      name="timber_scaffolding_clamps_1907"
      args={[geometry, material, count]}
      castShadow={false}
      receiveShadow={false}
    />
  );
}

/**
 * Instanced curved octagonal turret wainscot ribs (`Curved turret wainscot ribs` in `zone_5b2_1907_camera_obscura`).
 */
export function InstancedTurretWainscotRibs({
  count,
  graphicsTier,
}: {
  readonly count: number;
  readonly graphicsTier: GraphicsTierId;
}): JSX.Element {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const segs = graphicsTier === "ultra" ? 18 : graphicsTier === "laptop" ? 12 : 6;

  const geometry = useMemo(
    () => new THREE.BoxGeometry(0.14, 3.8, 0.22, 4, segs, 4),
    [segs],
  );
  const material = usePbrMaterial("varnishedWood", { color: "#4f3322" }, graphicsTier);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useLayoutEffect(() => {
    const instanced = meshRef.current;
    if (!instanced) return;
    const radius = 5.6;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      TEMP_OBJECT.position.set(Math.cos(angle) * radius, 1.9, Math.sin(angle) * radius);
      TEMP_OBJECT.rotation.set(0, -angle, 0);
      TEMP_OBJECT.scale.set(1, 1, 1);
      TEMP_OBJECT.updateMatrix();
      instanced.setMatrixAt(i, TEMP_OBJECT.matrix);
    }
    instanced.instanceMatrix.needsUpdate = true;
  }, [count]);

  return (
    <instancedMesh
      ref={meshRef}
      name="curved_turret_wainscot_ribs_1907"
      args={[geometry, material, count]}
      castShadow={graphicsTier !== "mobile"}
      receiveShadow={graphicsTier !== "mobile"}
    />
  );
}

/**
 * Instanced brass optical rail brackets (`Brass optical rail brackets` in `zone_5b2_1907_camera_obscura`).
 */
export function InstancedOpticalRailBrackets({
  count,
  graphicsTier,
}: {
  readonly count: number;
  readonly graphicsTier: GraphicsTierId;
}): JSX.Element {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const radialSegs = graphicsTier === "ultra" ? 24 : graphicsTier === "laptop" ? 16 : 10;
  const segs = graphicsTier === "ultra" ? 44 : graphicsTier === "laptop" ? 30 : 18;

  const geometry = useMemo(
    () => new THREE.TorusGeometry(0.18, 0.03, radialSegs, segs),
    [radialSegs, segs],
  );
  const material = usePbrMaterial("brass", { color: "#c99b42" }, graphicsTier);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useLayoutEffect(() => {
    const instanced = meshRef.current;
    if (!instanced) return;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const r = i % 2 === 0 ? 1.55 : 0.65;
      const y = i % 2 === 0 ? 1.15 : 2.35 + (i % 5) * 0.25;
      TEMP_OBJECT.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
      TEMP_OBJECT.rotation.set(Math.PI * 0.5, 0, angle);
      TEMP_OBJECT.scale.set(1, 1, 1);
      TEMP_OBJECT.updateMatrix();
      instanced.setMatrixAt(i, TEMP_OBJECT.matrix);
    }
    instanced.instanceMatrix.needsUpdate = true;
  }, [count]);

  return (
    <instancedMesh
      ref={meshRef}
      name="brass_optical_rail_brackets_1907"
      args={[geometry, material, count]}
      castShadow={false}
      receiveShadow={false}
    />
  );
}

/**
 * Instanced copper knife-switch blades on Vermont marble switchboard (`Copper knife-switch blades` in `zone_5b3_1907_edison_dynamo`).
 */
export function InstancedCopperKnifeBlades({
  count,
  graphicsTier,
}: {
  readonly count: number;
  readonly graphicsTier: GraphicsTierId;
}): JSX.Element {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const segs = graphicsTier === "ultra" ? 14 : graphicsTier === "laptop" ? 9 : 5;

  const geometry = useMemo(
    () => new THREE.BoxGeometry(0.06, 0.36, 0.12, 3, segs, 3),
    [segs],
  );
  const material = usePbrMaterial("copper", {}, graphicsTier);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useLayoutEffect(() => {
    const instanced = meshRef.current;
    if (!instanced) return;
    const cols = 10;
    for (let i = 0; i < count; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      TEMP_OBJECT.position.set(-2.7 + col * 0.6, 1.15 + row * 0.52, -5.55);
      TEMP_OBJECT.rotation.set(0.35 + (i % 3) * 0.15, 0, 0);
      TEMP_OBJECT.scale.set(1, 1, 1);
      TEMP_OBJECT.updateMatrix();
      instanced.setMatrixAt(i, TEMP_OBJECT.matrix);
    }
    instanced.instanceMatrix.needsUpdate = true;
  }, [count]);

  return (
    <instancedMesh
      ref={meshRef}
      name="copper_knife_switch_blades_1907"
      args={[geometry, material, count]}
      castShadow={false}
      receiveShadow={false}
    />
  );
}

/**
 * Instanced Edison bipolar dynamo stator winding coils (`Stator winding coils` in `zone_5b3_1907_edison_dynamo`).
 */
export function InstancedStatorWindingCoils({
  count,
  graphicsTier,
}: {
  readonly count: number;
  readonly graphicsTier: GraphicsTierId;
}): JSX.Element {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const segs = graphicsTier === "ultra" ? 36 : graphicsTier === "laptop" ? 24 : 14;
  const heightSegs = graphicsTier === "ultra" ? 11 : graphicsTier === "laptop" ? 7 : 4;

  const geometry = useMemo(
    () => new THREE.CylinderGeometry(0.24, 0.24, 0.18, segs, heightSegs),
    [segs, heightSegs],
  );
  const material = usePbrMaterial("copper", {}, graphicsTier);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useLayoutEffect(() => {
    const instanced = meshRef.current;
    if (!instanced) return;
    for (let i = 0; i < count; i++) {
      const unit = i % 2 === 0 ? -1 : 1;
      const pole = i % 4 < 2 ? -0.52 : 0.52;
      const stack = Math.floor(i / 4);
      TEMP_OBJECT.position.set(unit * 2.8 + pole, 0.75 + stack * 0.14, 0.6);
      TEMP_OBJECT.rotation.set(0, 0, 0);
      TEMP_OBJECT.scale.set(1, 1, 1);
      TEMP_OBJECT.updateMatrix();
      instanced.setMatrixAt(i, TEMP_OBJECT.matrix);
    }
    instanced.instanceMatrix.needsUpdate = true;
  }, [count]);

  return (
    <instancedMesh
      ref={meshRef}
      name="stator_winding_coils_1907"
      args={[geometry, material, count]}
      castShadow={graphicsTier !== "mobile"}
      receiveShadow={graphicsTier !== "mobile"}
    />
  );
}

/**
 * Instanced pneumatic brass dispatch & lens-hoist tubes (`Pneumatic brass tubes` in `zone_5b3_1907_edison_dynamo`).
 */
export function InstancedPneumaticBrassTubes({
  count,
  graphicsTier,
}: {
  readonly count: number;
  readonly graphicsTier: GraphicsTierId;
}): JSX.Element {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const segs = graphicsTier === "ultra" ? 40 : graphicsTier === "laptop" ? 28 : 16;
  const heightSegs = graphicsTier === "ultra" ? 17 : graphicsTier === "laptop" ? 11 : 6;

  const geometry = useMemo(
    () => new THREE.CylinderGeometry(0.085, 0.085, 3.8, segs, heightSegs),
    [segs, heightSegs],
  );
  const material = usePbrMaterial("brass", { color: "#d4a64a" }, graphicsTier);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useLayoutEffect(() => {
    const instanced = meshRef.current;
    if (!instanced) return;
    for (let i = 0; i < count; i++) {
      const x = 4.6 + (i % 4) * 0.34;
      const z = -4.2 + Math.floor(i / 4) * 0.95;
      TEMP_OBJECT.position.set(x, 1.9, z);
      TEMP_OBJECT.rotation.set(0, 0, 0);
      TEMP_OBJECT.scale.set(1, 1, 1);
      TEMP_OBJECT.updateMatrix();
      instanced.setMatrixAt(i, TEMP_OBJECT.matrix);
    }
    instanced.instanceMatrix.needsUpdate = true;
  }, [count]);

  return (
    <instancedMesh
      ref={meshRef}
      name="pneumatic_brass_tubes_1907"
      args={[geometry, material, count]}
      castShadow={graphicsTier !== "mobile"}
      receiveShadow={graphicsTier !== "mobile"}
    />
  );
}

/**
 * "The Golden Gate Oracle" on September 6, 1907: an Edwardian lady fortune-teller (pinned dark hair,
 * porcelain face, green brocade, a brass collar and the speaking horn at her throat) behind beveled
 * glass on a mahogany plinth, the twin of the 2026 cabinet in the Wharf arcade (`WharfOracle.tsx`).
 * Before Puzzle 11 the lower maintenance apron is shut; after it the two leaves stand open on the
 * five prime cams (17, 11, 23, 13, 19 teeth) with the crimson velvet fortune tray drawn out above
 * them and the escapement schematic pinned inside the right leaf. Ada's satchel on the counter and
 * the case-knife over the Barbary note ride in the same batches. Five draws on every tier
 * (Round 5 folded the old eight: 5b1 keeps its Mobile draw headroom).
 */
export function GoldenGateOracle1907Booth({ graphicsTier = "mobile" }: { readonly graphicsTier?: GraphicsTierId }): JSX.Element {
  const open = useGameStore((state) => storyGateOpen(state.progress, ORACLE_1907_APRON_GATE));
  const hidingRing = useGameStore((state) => activeShot(state.cinematic)?.id === "oracle-tray");
  const batches = useMemo(() => buildOracle1907Batches(graphicsTier, { open, hidingRing }), [graphicsTier, open, hidingRing]);
  useEffect(() => () => {
    for (const geometry of Object.values(batches)) geometry?.dispose();
  }, [batches]);
  return (
    <group position={[ORACLE_1907_POSITION[0], ORACLE_1907_POSITION[1], ORACLE_1907_POSITION[2]]}
      name="prop-golden_gate_oracle_1907" userData={{ required: "story" }}>
      <mesh geometry={batches.wood} castShadow receiveShadow><Pbr kind="varnishedWood" color="#54251b" /></mesh>
      <mesh geometry={batches.brass}><Pbr kind="brass" color="#c59a51" metalness={0.48} /></mesh>
      <mesh geometry={batches.colored} userData={{ skipWorldUv: true }}>
        <meshStandardMaterial vertexColors roughness={0.72} metalness={0.03} />
      </mesh>
      <mesh geometry={batches.glass} renderOrder={2}>
        <meshStandardMaterial color="#b5d1d7" transparent opacity={0.13} roughness={0.13} metalness={0.2} depthWrite={false} />
      </mesh>
      {batches.tray ? (
        <group name="oracle-fortune-tray" position={TRAY_PIVOT} userData={TRAY_TRAVEL}>
          <mesh geometry={batches.tray} userData={{ skipWorldUv: true }}>
            <meshStandardMaterial vertexColors roughness={0.82} metalness={0.02} />
          </mesh>
        </group>
      ) : null}
    </group>
  );
}
