import { useEffect, useMemo } from "react";
import {
  BufferGeometry, CanvasTexture, DoubleSide, Float32BufferAttribute, Shape, ShapeGeometry,
  ShapeUtils, SRGBColorSpace, Vector2,
} from "three";
import { Pbr } from "../shared/materials.js";
import type { MergePart } from "../shared/world-uv.js";
import { MergedMesh, box, countTriangles, cylinder, span, torus } from "./merged-props.js";

export const DISPLAY_CASE_POSITION = [-2.75, 0.55, -0.95] as const;

type Point = readonly [number, number];
type Vec3 = readonly [number, number, number];

// The cabinet below is in the level GLB. Its top is y = .55 in this frame and its doors face +x.
const REAR = -0.51;
const FRONT = 0.53;
const HALF_WIDTH = 0.333;
const LINING_TOP = 0.618;
const slope = 0.205;
const lidHeight = (x: number) => 0.86 - slope * x;

function mouldings(): MergePart[] {
  const parts: MergePart[] = [];
  const lidAngle = -Math.atan(slope);
  const slopingLength = Math.hypot(FRONT - REAR, lidHeight(FRONT) - lidHeight(REAR));
  for (const z of [-HALF_WIDTH, HALF_WIDTH]) {
    parts.push(box([1.09, 0.060, 0.033], [0.01, 0.586, z]));
    parts.push(box([1.108, 0.012, 0.047], [0.01, 0.605, z]));
    parts.push(box([slopingLength + 0.04, 0.028, 0.036], [0.01, lidHeight(0.01), z], [0, 0, lidAngle]));
    parts.push(box([slopingLength + 0.024, 0.012, 0.043], [0.01, lidHeight(0.01) + 0.011, z], [0, 0, lidAngle]));
    for (const x of [REAR, FRONT]) {
      parts.push(span([x - 0.018, 0.61, z - 0.016], [x + 0.018, lidHeight(x) - 0.012, z + 0.016]));
    }
  }
  for (const x of [REAR, FRONT]) {
    parts.push(box([0.038, 0.06, 0.64], [x, 0.586, 0]));
    parts.push(box([0.045, 0.012, 0.652], [x, 0.605, 0]));
    parts.push(box([0.033, 0.029, 0.634], [x, lidHeight(x), 0], [0, 0, lidAngle]));
    parts.push(box([0.043, 0.012, 0.649], [x, lidHeight(x) + 0.011, 0], [0, 0, lidAngle]));
  }
  return parts;
}

function velvetLining(): MergePart[] {
  return [
    span([-0.493, 0.555, -0.317], [0.512, LINING_TOP, 0.317]),
    // Two soft rests once supported the edge and pivot of the quadrant.
    box([0.064, 0.025, 0.098], [-0.113, 0.623, -0.137], [0, -0.14, 0]),
    box([0.063, 0.023, 0.086], [0.197, 0.622, -0.140], [0, 0.27, 0]),
  ];
}

function recessAndKeyhole(): MergePart[] {
  const sector = new Shape();
  sector.moveTo(0, 0);
  sector.lineTo(-0.177, 0.106);
  sector.quadraticCurveTo(0.016, 0.32, 0.226, 0.102);
  sector.lineTo(0.072, 0);
  sector.lineTo(0.136, -0.065);
  sector.lineTo(0.098, -0.106);
  sector.lineTo(0.023, -0.063);
  sector.lineTo(-0.067, -0.058);
  sector.lineTo(-0.084, -0.024);
  return [
    { geometry: new ShapeGeometry(sector, 12), position: [-0.006, LINING_TOP + 0.001, -0.061], rotation: [-Math.PI / 2, 0, 0] },
    cylinder(0.008, 0.008, 0.001, 10, [0.551, 0.741, -0.045], [0, 0, -Math.PI / 2]),
    box([0.001, 0.014, 0.007], [0.552, 0.733, -0.045]),
  ];
}

function brassFittings(): MergePart[] {
  const parts: MergePart[] = [];
  for (const z of [-0.225, 0.225]) {
    // Flush hinge leaves and raised hinge pins along the high back of the case.
    parts.push(box([0.009, 0.049, 0.079], [REAR - 0.018, lidHeight(REAR) - 0.024, z]));
    parts.push(cylinder(0.008, 0.008, 0.087, 8, [REAR - 0.024, lidHeight(REAR) - 0.01, z], [Math.PI / 2, 0, 0]));
  }
  parts.push(
    box([0.009, 0.060, 0.085], [0.546, 0.745, -0.045], [0, -0.045, 0.11]),
    box([0.012, 0.041, 0.047], [0.539, 0.704, -0.042], [0.05, 0, -0.23]),
    box([0.025, 0.02, 0.054], [-0.249, 0.623, 0.164]),
  );
  return parts;
}

function plaqueTexture(): CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const patina = ctx.createLinearGradient(0, 0, 512, 256);
  patina.addColorStop(0, "#8f6536");
  patina.addColorStop(0.44, "#c8a36d");
  patina.addColorStop(0.55, "#d5bd8d");
  patina.addColorStop(1, "#8b663c");
  ctx.fillStyle = patina;
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = "#5c422b";
  ctx.lineWidth = 3;
  ctx.strokeRect(11, 11, 490, 234);
  ctx.strokeRect(17, 17, 478, 222);
  ctx.fillStyle = "#392718";
  ctx.textAlign = "center";
  ctx.font = "bold 36px Georgia, serif";
  ctx.fillText("TEN-INCH COLUMBIAD", 256, 76);
  ctx.font = "27px Georgia, serif";
  ctx.fillText("Brass Quadrant & Azimuth Sight", 256, 111);
  ctx.font = "bold 23px Georgia, serif";
  ctx.fillText("FORT POINT · ALCATRAZ · 1864", 256, 143);
  ctx.fillRect(60, 159, 392, 2);
  ctx.font = "bold 25px Georgia, serif";
  ctx.fillText("SIGNAL CORPS INDEX", 220, 202);
  ctx.font = "bold 43px Georgia, serif";
  ctx.fillText("G", 392, 209);
  for (const x of [39, 473]) {
    ctx.beginPath();
    ctx.arc(x, 130, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#dfc492";
    ctx.fillRect(x - 5, 128, 10, 2);
    ctx.fillStyle = "#392718";
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function ExhibitPlaque() {
  const texture = useMemo(plaqueTexture, []);
  useEffect(() => () => texture?.dispose(), [texture]);
  return <group position={[-0.23, 0.652, 0.17]} rotation={[0, Math.PI / 3, 0]}>
    <mesh name="columbiad-exhibit-plaque" rotation={[-1.11, 0, 0]}>
      <planeGeometry args={[0.31, 0.145]} />
      <meshStandardMaterial color={texture ? "#f6e0bb" : "#ad875a"} map={texture} metalness={0.28} roughness={0.58} />
    </mesh>
  </group>;
}

// The sloping lid broke inward: larger pieces remain trapped under the retaining moulding.
// Coordinates are in the lid's x/z plane; the bevel follows the exposed fracture edges only.
const LID_GLASS: readonly { outline: readonly Point[]; start: number; end: number; alpha: number }[] = [
  { outline: [[-0.504, -0.327], [-0.09, -0.327], [-0.126, -0.286], [-0.197, -0.253], [-0.139, -0.186], [-0.293, -0.209], [-0.316, -0.147], [-0.451, -0.15], [-0.504, -0.058]], start: 1, end: 8, alpha: 0.24 },
  { outline: [[-0.504, 0.005], [-0.318, 0.124], [-0.396, 0.152], [-0.332, 0.212], [-0.192, 0.289], [-0.204, 0.327], [-0.504, 0.327]], start: 0, end: 5, alpha: 0.32 },
  { outline: [[0.16, 0.327], [0.223, 0.251], [0.342, 0.242], [0.294, 0.173], [0.44, 0.193], [0.529, 0.037], [0.529, 0.327]], start: 0, end: 5, alpha: 0.30 },
  { outline: [[0.127, -0.327], [0.529, -0.327], [0.529, -0.078], [0.388, -0.129], [0.411, -0.197], [0.276, -0.162], [0.28, -0.23]], start: 2, end: 7, alpha: 0.25 },
];

const FALLEN_GLASS: readonly { at: Point; tilt: Point; outline: readonly Point[] }[] = [
  { at: [-0.37, -0.183], tilt: [0.16, -0.31], outline: [[-0.09, -0.052], [0.067, -0.046], [0.022, 0.108], [-0.029, 0.025]] },
  { at: [-0.158, -0.252], tilt: [0.27, 0.17], outline: [[-0.042, 0.013], [0.084, -0.042], [0.048, 0.062]] },
  { at: [0.017, 0.035], tilt: [0.18, 0.12], outline: [[-0.075, -0.031], [0.093, -0.079], [0.041, 0.061]] },
  { at: [0.141, 0.111], tilt: [-0.08, 0.22], outline: [[-0.051, 0.027], [0.05, -0.041], [0.041, 0.034], [-0.009, 0.061]] },
  { at: [0.42, -0.168], tilt: [-0.3, 0.15], outline: [[-0.082, -0.027], [0.056, -0.076], [0.061, 0.004], [0.038, 0.086]] },
  { at: [0.372, -0.014], tilt: [0.25, -0.18], outline: [[-0.033, -0.014], [0.044, -0.042], [0.005, 0.036]] },
  { at: [0.262, 0.103], tilt: [-0.11, 0.19], outline: [[-0.033, -0.015], [0.031, -0.029], [0.012, 0.031]] },
  { at: [-0.435, 0.162], tilt: [-0.16, 0.25], outline: [[-0.044, -0.016], [0.039, -0.067], [0.031, 0.06]] },
];

function brokenGlazing(): BufferGeometry {
  const vertices: number[] = [];
  const colours: number[] = [];
  const tint = [0.55, 0.78, 0.81] as const;
  const edge = [0.89, 0.96, 0.93] as const;

  function pane(outline: readonly Point[], to3D: (p: Point) => Vec3, alpha: number) {
    for (const triangle of ShapeUtils.triangulateShape(outline.map(([u, v]) => new Vector2(u, v)), [])) {
      for (const i of triangle) {
        vertices.push(...to3D(outline[i]!));
        colours.push(...tint, alpha);
      }
    }
  }

  function bevel(a: Point, b: Point, to3D: (p: Point) => Vec3, depth: number, alpha: number) {
    const [ax, ay, az] = to3D(a);
    const [bx, by, bz] = to3D(b);
    // The exposed edge catches light along the thickness of the pane.
    vertices.push(ax, ay, az, bx, by, bz, ax, ay - depth, az, bx, by, bz, bx, by - depth, bz, ax, ay - depth, az);
    for (let i = 0; i < 6; i++) colours.push(...edge, alpha);
  }

  // Pane surfaces go in back-to-front order as seen from the close-up node (+x, +z).
  for (const x of [REAR, FRONT]) {
    pane([[-0.321, LINING_TOP], [0.321, LINING_TOP], [0.321, lidHeight(x)], [-0.321, lidHeight(x)]],
      ([z, y]) => [x, y, z], x === FRONT ? 0.12 : 0.18);
  }
  for (const z of [-0.329, 0.329]) {
    pane([[REAR, LINING_TOP], [FRONT, LINING_TOP], [FRONT, lidHeight(FRONT)], [REAR, lidHeight(REAR)]],
      ([x, y]) => [x, y, z], z > 0 ? 0.12 : 0.18);
  }
  for (const [i, shard] of FALLEN_GLASS.entries()) {
    const [x0, z0] = shard.at;
    const [pitch, roll] = shard.tilt;
    const lowest = Math.min(...shard.outline.map(([x, z]) => x * pitch + z * roll));
    const project = ([x, z]: Point): Vec3 => [x0 + x, LINING_TOP + 0.005 + x * pitch + z * roll - lowest, z0 + z];
    pane(shard.outline, project, 0.38 + (i % 3) * 0.07);
    shard.outline.forEach((p, j) => bevel(p, shard.outline[(j + 1) % shard.outline.length]!, project, 0.004, 0.72));
  }
  // Most glass fell inward. A few escaped onto the rug at the foot of the cabinet.
  for (const [x, z] of [[.67, .47], [.82, .30], [.77, .55], [.94, .46]] as const) {
    const piece: Point[] = [[-.048, -.026], [.062, -.015], [.018, .049]];
    const project = ([u, v]: Point): Vec3 => [x + u, -.532 + u * .034, z + v];
    pane(piece, project, .49);
    piece.forEach((p, j) => bevel(p, piece[(j + 1) % piece.length]!, project, .003, .76));
  }
  const onLid = ([x, z]: Point): Vec3 => [x, lidHeight(x), z];
  for (const fragment of LID_GLASS) {
    const { outline, start, end, alpha } = fragment;
    pane(outline, onLid, alpha);
    for (let j = start; j < end; j++) {
      bevel(outline[j]!, outline[(j + 1) % outline.length]!, onLid, 0.007, 0.93);
    }
  }
  // The longer cracks fork into the surviving glass nearest the break.
  bevel([-0.197, -0.253], [-0.272, -0.327], onLid, 0.003, 0.68);
  bevel([-0.332, 0.212], [-0.421, 0.323], onLid, 0.003, 0.67);
  bevel([0.342, 0.242], [0.377, 0.327], onLid, 0.003, 0.72);
  bevel([0.411, -0.197], [0.482, -0.327], onLid, 0.003, 0.65);

  const glass = new BufferGeometry();
  glass.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  glass.setAttribute("color", new Float32BufferAttribute(colours, 4));
  glass.computeVertexNormals();
  return glass;
}

function ShatteredDisplayGlass() {
  const glass = useMemo(brokenGlazing, []);
  useEffect(() => () => glass.dispose(), [glass]);
  return <group name="prop-display_case_glass" userData={{ required: "story" }}>
    <mesh name="fractured-case-glazing" geometry={glass}>
      <meshStandardMaterial
        color="#d3ebeb" emissive="#87a6af" emissiveIntensity={0.15} metalness={0.10} roughness={0.21}
        transparent depthWrite={false} vertexColors side={DoubleSide} forceSinglePass
      />
    </mesh>
  </group>;
}

function cufflinkSilver(): MergePart[] {
  return [
    cylinder(0.040, 0.043, 0.012, 12, [0, 0.002, 0]),
    torus(0.035, 0.0025, 5, 14, [0, 0.009, 0], [Math.PI / 2, 0, 0]),
    cylinder(0.007, 0.007, 0.029, 8, [0, -0.017, 0]),
    cylinder(0.008, 0.008, 0.048, 8, [0, -0.032, 0], [0, 0, Math.PI / 2]),
  ];
}

function cufflinkCrest(): MergePart[] {
  return [-0.0135, 0.0135].flatMap((x) => [
    box([0.0037, 0.0012, 0.034], [x, 0.010, 0]),
    box([0.023, 0.0012, 0.0038], [x, 0.010, -0.004]),
    box([0.0038, 0.0012, 0.014], [x - 0.010, 0.010, -0.010], [0, 0.09, 0]),
    box([0.0038, 0.0012, 0.014], [x + 0.010, 0.010, -0.010], [0, -0.09, 0]),
  ]);
}

function Cufflink() {
  return <group name="case-silver-trident-cufflink" position={[.65, -.503, .34]} rotation={[0.24, 0.43, -0.47]}>
    <MergedMesh name="cufflink-silver" build={cufflinkSilver} receiveShadow={false}>
      <meshStandardMaterial color="#c6d4dc" emissive="#738993" emissiveIntensity={0.22} metalness={0.45} roughness={0.31} />
    </MergedMesh>
    <MergedMesh name="cufflink-twin-trident-crest" build={cufflinkCrest} receiveShadow={false}>
      <meshStandardMaterial color="#383935" roughness={0.59} metalness={0.28} />
    </MergedMesh>
  </group>;
}

const BUILDERS = [mouldings, velvetLining, recessAndKeyhole, brassFittings, cufflinkSilver, cufflinkCrest];
export const DISPLAY_CASE_TRIANGLES = BUILDERS.reduce((sum, build) => sum + countTriangles(build), 0)
  + countTriangles(() => [{ geometry: brokenGlazing() }]) + 2; // exhibit plaque
export const DISPLAY_CASE_DRAW_CALLS = BUILDERS.length + 2; // glazing and exhibit plaque

export function ParlorDisplayCase({ foundCufflink }: { readonly foundCufflink: boolean }) {
  return <group name="parlor-smashed-display-case" position={DISPLAY_CASE_POSITION}>
    <MergedMesh name="case-mahogany-mouldings" build={mouldings}>
      <Pbr kind="varnishedWood" color="#74412a" roughness={0.64} />
    </MergedMesh>
    <MergedMesh name="case-pried-brass-lock-and-hinges" build={brassFittings}>
      <meshStandardMaterial color="#b28a52" roughness={0.46} metalness={0.43} />
    </MergedMesh>
    <MergedMesh name="case-red-velvet-lining" build={velvetLining}>
      <Pbr kind="velvet" color="#704049" roughness={0.98} />
    </MergedMesh>
    <MergedMesh name="case-empty-quadrant-recess" build={recessAndKeyhole}>
      <meshStandardMaterial color="#2c1821" roughness={1} />
    </MergedMesh>
    <ExhibitPlaque />
    {!foundCufflink && <Cufflink />}
    <ShatteredDisplayGlass />
  </group>;
}
