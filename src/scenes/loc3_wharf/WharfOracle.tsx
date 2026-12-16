import { useEffect, useMemo, type ReactElement } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { GraphicsTierId } from "../../contracts/graphics.js";
import { useGameStore } from "../../state/index.js";
import { storyGateOpen } from "../../state/hotspots.js";
import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import { Pbr } from "../shared/materials.js";
import { mergeWorldUvParts, type MergePart } from "../shared/world-uv.js";
import type { ZoneSceneProps } from "../types.js";
import { WHARF_FINDS, WharfFindCards, addGpu, wharfCardsGpu } from "./WharfFindCards.js";

/**
 * The 1907 Golden Gate Oracle in the penny arcade (zone 3c), the twin of the Cliff House cabinet:
 * an Edwardian lady fortune-teller with pinned dark curls, a brass collar and the retrofitted
 * brass voice horn at her throat, behind beveled glass. Puzzle 18 opens the hidden crimson velvet
 * drawer under the cam train (the Sea-Cliff Ring waits there until taken) and exposes the
 * matte-black neural board bolted beside the cams (its silkscreen label is a painted card).
 *
 * Nine draws on every tier: same-material parts are merged, and the figure, the cloth and the
 * glowing bulbs use vertex colours so each becomes one batch. The head keeps its own batch in the
 * `oracle-head` group (the C2 storyboard turns it) and the red lens its own in `oracle-eyes`.
 */

const ORACLE_POSITION = [0, 0, -3.2] as const;
const HEAD_POSITION = [0, 1.98, -0.08] as const;
const MARQUEE_SIZE = [1.26, 0.35] as const;
type XYZ = readonly [number, number, number];

/** Oracle-local z of the GLB apron face (zone-local -2.48). */
const APRON_Z = 0.72;

function box(dimensions: XYZ, position: XYZ, rotation?: XYZ): MergePart {
  return { geometry: new THREE.BoxGeometry(...dimensions), position, rotation };
}

function crest(width: number, height: number, depth: number, position: XYZ): MergePart {
  const x = width / 2;
  const outline = new THREE.Shape();
  outline.moveTo(-x, 0);
  outline.lineTo(x, 0);
  outline.lineTo(x, height * 0.62);
  outline.bezierCurveTo(x * 0.58, height * 0.62, x * 0.54, height, 0, height);
  outline.bezierCurveTo(-x * 0.54, height, -x * 0.58, height * 0.62, -x, height * 0.62);
  outline.closePath();
  return { geometry: new THREE.ExtrudeGeometry(outline, { depth, bevelEnabled: false, curveSegments: 10 }), position };
}

interface ColoredPart extends MergePart { readonly color: THREE.ColorRepresentation }

/** Bake transforms and one colour per part into a single vertex-coloured batch. */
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

/** The story state the cabinet shows: the drawer and board after Puzzle 18, the ring until it is taken. */
export interface OracleState {
  readonly open: boolean;
  readonly ring: boolean;
}
const WORST_CASE: OracleState = { open: true, ring: true };

const SKIN = "#ecc9a8", HAIR = "#2b1a14", BROW = "#3a2219", LIPS = "#a8454c", GOLD = "#d9ab55";
const CURTAIN = "#6a1f2a", ROBE = "#2f4a35", ROBE_TRIM = "#b08a3e";

/** The matte-black board: 3 mm on 3 mm stand-offs, centred beside the cams (`WHARF_CARDS` label). */
export function oracleBoardParts(): MergePart[] {
  const [x, y] = [WHARF_FINDS.clue_oracle_edge_ai_board_serial.position[0], WHARF_FINDS.clue_oracle_edge_ai_board_serial.position[1]];
  return [
    box([0.14, 0.085, 0.003], [x, y, APRON_Z + 0.0045]),
    ...[-0.05, 0.05].map((dx) => box([0.012, 0.012, 0.003], [x + dx, y, APRON_Z + 0.0015])),
  ];
}

/** One mesh per batch. The rotating head has its own batch so the lens stays in its socket. */
export function buildWharfOracleGeometry(tier: GraphicsTierId, state: OracleState = WORST_CASE) {
  const segments = tier === "mobile" ? 12 : 20;
  // Small trim stays coarse on Mobile (the arcade's Mobile triangle budget is close to full).
  const small = tier === "mobile" ? 8 : 16;
  const sphere = (size: XYZ) => new THREE.SphereGeometry(1, segments, segments / 2).scale(...size);
  const round = (size: XYZ, position: XYZ, rotation?: XYZ): MergePart => ({ geometry: sphere(size), position, rotation });
  const turned = (profile: readonly (readonly [number, number])[], position: XYZ, rotation?: XYZ): MergePart => ({
    geometry: new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments),
    position,
    rotation,
  });
  const tint = (part: MergePart, color: THREE.ColorRepresentation): ColoredPart => ({ ...part, color });
  const front: XYZ = [Math.PI / 2, 0, 0];
  const wood: MergePart[] = [
    crest(1.86, 0.63, 0.05, [0, 2.57, 0.85]),
    box([1.81, 0.055, 0.106], [0, 2.572, 0.832]),
    box([1.7, 0.06, 0.09], [0, 0.2, 0.72]),
    box([1.72, 0.065, 0.09], [0, 0.9, 0.72]),
  ];
  const brass: MergePart[] = [
    crest(1.76, 0.57, 0.015, [0, 2.602, 0.901]),
    box([1.79, 0.024, 0.07], [0, 2.561, 0.887]),
    box([1.62, 0.025, 0.058], [0, 1.143, 0.789]),
    box([1.22, 0.028, 0.058], [0, 0.785, 0.77]),
    box([1.22, 0.028, 0.058], [0, 0.322, 0.77]),
    box([0.43, 0.074, 0.055], [0.355, 1.03, 0.757]),
    turned([[0, 0], [0.15, 0], [0.15, 0.024], [0.09, 0.058], [0.088, 0.115], [0.113, 0.13], [0, 0.13]], [0.24, 1.16, 0.4]),
    box([0.43, 0.032, 0.067], [0.13, 1.618, 0.163], [0, 0, 0.94]),
    // Engraved collar and the retrofitted voice horn at her throat (bark_act2_arcade_003).
    { geometry: new THREE.TorusGeometry(0.088, 0.016, 6, segments), position: [0, 1.795, -0.08], rotation: [Math.PI / 2, 0, 0] },
    turned([[0.014, 0], [0.016, 0.05], [0.026, 0.085], [0.048, 0.11], [0.068, 0.125], [0.072, 0.13], [0.064, 0.13]], [0, 1.68, 0.15], front),
  ];
  const iron: MergePart[] = [
    box([0.34, 0.025, 0.01], [0.355, 1.037, 0.789]),
    box([0.01, 0.054, 0.012], [-0.47, 1.02, 0.8]),
    box([1.08, 0.025, 0.016], [0, 0.55, 0.772]),
    // The micro-speaker grille seated inside the horn's bell.
    { geometry: new THREE.CircleGeometry(0.06, segments), position: [0, 1.68, 0.272] },
  ];
  const glow: ColoredPart[] = [];
  for (const side of [-1, 1]) {
    // Turned mahogany columns over the frame of the display case, and reeded apron stiles.
    wood.push(
      turned([[0, 0], [0.065, 0], [0.065, 0.08], [0.046, 0.12], [0.038, 0.26], [0.046, 1.24], [0.065, 1.31], [0.065, 1.4], [0, 1.4]], [side * 0.734, 1.177, 0.668]),
      box([0.112, 0.69, 0.075], [side * 0.703, 0.552, 0.725]),
    );
    brass.push(
      box([0.023, 0.445, 0.044], [side * 0.602, 0.553, 0.77]),
      box([0.02, 0.659, 0.027], [side * 0.708, 0.552, 0.771]),
      box([0.016, 1.37, 0.019], [side * 0.657, 1.889, 0.666]),
      box([0.018, 1.37, 0.023], [side * 0.71, 1.885, -0.66]),
      turned([[0, 0], [0.049, 0], [0.049, 0.054], [0.028, 0.066], [0, 0.066]], [side * 0.85, 3.065, 0.61]),
      round([0.035, 0.041, 0.035], [side * 0.85, 3.144, 0.61]),
      turned([[0, 0], [0.053, 0], [0.053, 0.028], [0, 0.028]], [side * 0.414, 1.452, 0.321], [0, 0, side * 0.72]),
    );
    for (const y of [2.662, 2.756, 2.85]) {
      brass.push(turned([[0, 0], [0.036, 0], [0.036, 0.024], [0, 0.024]], [side * 0.736, y, 0.929], front));
      glow.push(tint(round([0.025, 0.025, 0.019], [side * 0.736, y, 0.949]), "#ffd9a0"));
    }
  }
  // The five spindle caps are visible on the maintenance apron. The puzzle reveals the teeth.
  for (let index = 0; index < 5; index += 1) {
    const x = 0.22 * (index - 2);
    brass.push(turned([[0, 0], [0.087, 0], [0.101, 0.014], [0.101, 0.024], [0.075, 0.041], [0.041, 0.041], [0.034, 0.057], [0, 0.057]], [x, 0.55, 0.773], front));
    iron.push(box([0.048, 0.01, 0.009], [x, 0.55, 0.834], [0, 0, 0.38 - index * 0.24]));
  }
  brass.push(turned([[0, 0], [0.054, 0], [0.054, 0.025], [0, 0.025]], [-0.47, 1.02, 0.793], front));
  // The maintenance release takes the cabinet hex key. Leave the centre open around the dark socket.
  brass.push(turned([[0.027, 0], [0.056, 0], [0.056, 0.032], [0.048, 0.044], [0.027, 0.044]], [0, 0.95, 0.733], front));
  iron.push({ geometry: new THREE.CylinderGeometry(0.03, 0.03, 0.023, 6), position: [0, 0.95, 0.751], rotation: front });
  glow.push(tint(round([0.128, 0.128, 0.128], [0.24, 1.415, 0.4]), "#9fd0e2"));

  // Cloth and figure: the crimson backing curtain, the green brocade robe with gilt trim, porcelain hands.
  const figure: ColoredPart[] = [tint(box([1.346, 1.37, 0.032], [0, 1.88, -0.666]), CURTAIN)];
  for (let i = -6; i <= 6; i += 1) figure.push(tint(box([0.043, 1.368, 0.036], [i * 0.101, 1.88, -0.646], [0, 0.28, 0]), CURTAIN));
  figure.push(
    tint(turned([[0, 0], [0.332, 0], [0.326, 0.16], [0.371, 0.36], [0.338, 0.48], [0.21, 0.575], [0.114, 0.6], [0, 0.6]], [0, 1.176, -0.11]), ROBE),
    tint(round([0.178, 0.17, 0.162], [-0.275, 1.586, -0.07]), ROBE),
    tint(round([0.178, 0.17, 0.162], [0.275, 1.586, -0.07]), ROBE),
    tint(round([0.119, 0.235, 0.118], [-0.36, 1.425, 0.212], [1.32, 0, -0.22]), ROBE),
    tint(round([0.119, 0.235, 0.118], [0.36, 1.425, 0.212], [1.32, 0, 0.22]), ROBE),
    tint({ geometry: new THREE.TorusGeometry(0.335, 0.012, 4, small * 2), position: [0, 1.336, -0.11], rotation: [Math.PI / 2, 0, 0] }, ROBE_TRIM),
    tint(round([0.096, 0.119, 0.047], [-0.405, 1.457, 0.417], [1.01, -0.27, -0.45]), SKIN),
    tint(round([0.081, 0.119, 0.046], [0.372, 1.46, 0.406], [1.09, 0.21, 0.34]), SKIN),
    tint(round([0.045, 0.021, 0.049], [-0.332, 1.456, 0.417]), SKIN),
  );

  // Head (local to HEAD_POSITION): porcelain face, pinned dark curls, brows, rose lips, gold comb and ear drops.
  const face = turned([[0, -0.218], [0.087, -0.218], [0.086, -0.176], [0.107, -0.15], [0.124, -0.116], [0.141, -0.046], [0.155, 0.021], [0.153, 0.091], [0.132, 0.145], [0.092, 0.171], [0, 0.182]], [0, 0, 0]);
  face.geometry.scale(1, 1, 0.83);
  const head: ColoredPart[] = [
    tint(face, SKIN),
    tint(round([0.032, 0.053, 0.035], [0, -0.019, 0.133], [-0.24, 0, 0]), SKIN),
    tint(round([0.025, 0.045, 0.032], [-0.137, -0.034, -0.009]), SKIN),
    tint(round([0.025, 0.045, 0.032], [0.137, -0.034, -0.009]), SKIN),
    // Hair swept up over the crown, a pinned bun behind, a soft roll over the brow and curls at the temples.
    tint(round([0.165, 0.118, 0.152], [0, 0.098, -0.03]), HAIR),
    tint(round([0.088, 0.078, 0.082], [0, 0.196, -0.088]), HAIR),
    tint(round([0.142, 0.042, 0.06], [0, 0.142, 0.06], [0.35, 0, 0]), HAIR),
    tint(round([0.046, 0.068, 0.05], [-0.134, 0.035, 0.012]), HAIR),
    tint(round([0.046, 0.068, 0.05], [0.134, 0.035, 0.012]), HAIR),
    tint(round([0.033, 0.016, 0.007], [-0.065, 0.037, 0.12], [0, -0.25, 0]), BROW),
    tint(round([0.033, 0.016, 0.007], [0.065, 0.037, 0.12], [0, 0.25, 0]), BROW),
    tint(round([0.033, 0.006, 0.012], [-0.066, 0.069, 0.118], [0, -0.28, -0.12]), BROW),
    tint(round([0.033, 0.006, 0.012], [0.066, 0.069, 0.118], [0, 0.28, 0.12]), BROW),
    tint(round([0.03, 0.009, 0.01], [0, -0.088, 0.104]), LIPS),
    tint(round([0.04, 0.022, 0.012], [-0.098, 0.162, 0.052], [0, 0, 0.5]), GOLD),
    tint(round([0.015, 0.024, 0.014], [-0.147, -0.064, 0.012]), GOLD),
    tint(round([0.015, 0.024, 0.014], [0.147, -0.064, 0.012]), GOLD),
  ];

  // Puzzle 18 open: the crimson velvet drawer under the cam train, the ring on its cushion, the neural board.
  if (state.open) {
    wood.push(
      box([0.3, 0.012, 0.26], [0, 0.361, APRON_Z + 0.03]),
      ...[-1, 1].map((side) => box([0.012, 0.06, 0.26], [side * 0.144, 0.397, APRON_Z + 0.03])),
      box([0.276, 0.06, 0.012], [0, 0.397, APRON_Z - 0.094]),
      box([0.32, 0.08, 0.018], [0, 0.39, APRON_Z + 0.169]),
    );
    brass.push(round([0.012, 0.012, 0.01], [0, 0.39, APRON_Z + 0.183]));
    figure.push(tint(box([0.27, 0.012, 0.23], [0, 0.373, APRON_Z + 0.035]), CURTAIN));
    iron.push(...oracleBoardParts());
    const [bx, by] = WHARF_FINDS.clue_oracle_edge_ai_board_serial.position;
    for (const [dx, dy] of [[-0.0655, -0.03], [0.0655, -0.03], [-0.0655, 0.03], [0.0655, 0.03]] as const) {
      brass.push({ geometry: new THREE.CylinderGeometry(0.004, 0.004, 0.003, 6), position: [bx + dx, by + dy, APRON_Z + 0.0075], rotation: front });
    }
  }
  if (state.open && state.ring) {
    // The Sea-Cliff Ring stands in a slot of the velvet cushion: gold band, abalone seat on top.
    const ringAt = RING_POSITION;
    brass.push({ geometry: new THREE.TorusGeometry(0.011, 0.0028, 4, small + 2), position: ringAt, rotation: [0, Math.PI / 2, 0] });
    glow.push(tint({ geometry: new THREE.SphereGeometry(1, small, small / 2).scale(0.008, 0.0045, 0.009),
      position: [ringAt[0], ringAt[1] + 0.0125, ringAt[2]] }, "#6fd2c0"));
  }

  const glass: MergePart[] = [
    { geometry: new THREE.PlaneGeometry(1.36, 1.385), position: [0, 1.873, 0.654] },
    { geometry: new THREE.PlaneGeometry(1.31, 1.385), position: [-0.684, 1.873, 0], rotation: [0, -Math.PI / 2, 0] },
    { geometry: new THREE.PlaneGeometry(1.31, 1.385), position: [0.684, 1.873, 0], rotation: [0, Math.PI / 2, 0] },
  ];
  return {
    wood: mergeWorldUvParts(wood),
    brass: mergeWorldUvParts(brass),
    iron: mergeWorldUvParts(iron),
    glow: mergeColored(glow),
    figure: mergeColored(figure),
    head: mergeColored(head),
    iris: mergeWorldUvParts([round([0.009, 0.009, 0.007], [-0.065, 0.037, 0.131])]),
    glass: mergeWorldUvParts(glass),
    marquee: new THREE.PlaneGeometry(...MARQUEE_SIZE),
  };
}

/** Oracle-local centre of the ring band (zone-local: the ring find's spot). */
const RING_POSITION: XYZ = [
  WHARF_FINDS.item_artifact_sea_cliff_ring.position[0],
  WHARF_FINDS.item_artifact_sea_cliff_ring.position[1] - 0.007,
  WHARF_FINDS.item_artifact_sea_cliff_ring.position[2] - ORACLE_POSITION[2] - 0.01,
];

function makeMarqueeTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#3a141e";
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = "#c39555";
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 500, 148);
  ctx.lineWidth = 1;
  ctx.strokeRect(12, 12, 488, 136);

  ctx.textAlign = "center";
  ctx.fillStyle = "#f0d78e";
  ctx.font = "600 36px Georgia, serif";
  ctx.fillText("GOLDEN GATE", 256, 56);
  ctx.font = "700 45px Georgia, serif";
  ctx.fillText("ORACLE", 256, 102);
  ctx.fillStyle = "#d0ad69";
  ctx.font = "600 15px Georgia, serif";
  ctx.fillText("AUTOMATIC FORTUNES", 256, 129);
  for (const x of [56, 456]) {
    ctx.beginPath();
    ctx.moveTo(x, 33);
    ctx.lineTo(x + 15, 80);
    ctx.lineTo(x, 127);
    ctx.lineTo(x - 15, 80);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, 80, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const RING_GATE = WHARF_FINDS.item_artifact_sea_cliff_ring.gate;
const BOARD_GATE = WHARF_FINDS.clue_oracle_edge_ai_board_serial.gate;

export function Zone3cPennyArcadeProps({ timeOfDay, graphicsTier }: ZoneSceneProps): ReactElement {
  const isNight = timeOfDay !== "day";
  const open = useGameStore((state) => storyGateOpen(state.progress, BOARD_GATE));
  const ring = useGameStore((state) => storyGateOpen(state.progress, RING_GATE));
  const g = useMemo(() => buildWharfOracleGeometry(graphicsTier, { open, ring }), [graphicsTier, open, ring]);
  const marquee = useMemo(makeMarqueeTexture, []);
  useEffect(() => () => Object.values(g).forEach((geometry) => geometry.dispose()), [g]);
  useEffect(() => () => marquee?.dispose(), [marquee]);

  return (
    <group name="zone_3c_penny_arcade_props">
      <group name="prop-golden_gate_oracle" position={ORACLE_POSITION} userData={{ required: "story" }}>
        {/* The level GLB supplies the load-bearing apron, back and flat canopy. */}
        <mesh geometry={g.wood}><Pbr kind="varnishedWood" color="#54291f" /></mesh>
        <mesh geometry={g.brass}><Pbr kind="brass" color="#d4a35e" metalness={0.48} /></mesh>
        <mesh geometry={g.iron}><Pbr kind="castIron" color="#1d1719" /></mesh>
        <mesh geometry={g.marquee} position={[0, 2.805, 0.922]}>
          <meshStandardMaterial color="#ffdbaa" map={marquee} emissive="#d9a451" emissiveMap={marquee} emissiveIntensity={0.6} roughness={0.47} />
        </mesh>
        <mesh geometry={g.glow} userData={{ skipWorldUv: true }}>
          <meshBasicMaterial vertexColors color={isNight ? "#ffffff" : "#d8d2c8"} toneMapped={false} />
        </mesh>
        <mesh geometry={g.figure} userData={{ skipWorldUv: true }}>
          <meshStandardMaterial vertexColors roughness={0.82} metalness={0.02} />
        </mesh>
        <group name="oracle-head" position={HEAD_POSITION}>
          <mesh geometry={g.head} userData={{ skipWorldUv: true }}>
            <meshStandardMaterial vertexColors roughness={0.42} metalness={0.04} />
          </mesh>
          <group name="oracle-eyes">
            <mesh geometry={g.iris}>
              <meshStandardMaterial color="#fa2f3d" emissive="#ff1b49" emissiveIntensity={isNight ? 1.6 : 0.9} roughness={0.3} />
            </mesh>
          </group>
        </group>
        <mesh geometry={g.glass} renderOrder={2}>
          <meshStandardMaterial color="#b5d1d7" transparent opacity={0.115} roughness={0.13} metalness={0.2} depthWrite={false} />
        </mesh>
      </group>
      <WharfFindCards zone="3c" graphicsTier={graphicsTier} />
    </group>
  );
}

/** Every batch of the worst case (drawer open, ring in it), counted from the real geometry. */
function oracleTier(tier: GraphicsTierId): ZoneGpuDescriptor["mobile"] {
  const geometries = Object.values(buildWharfOracleGeometry(tier));
  const triangles = geometries.reduce((sum, geometry) => sum + (geometry.index?.count ?? geometry.getAttribute("position").count) / 3, 0);
  geometries.forEach((geometry) => geometry.dispose());
  return { pointLights: [], nonInstancedTriangles: triangles, nonInstancedDrawCalls: geometries.length, instancedMeshes: [],
    shadowCasterCount: 0, shadowPassTrianglesPerLight: 0 };
}

export const wharfOracleGpu: ZoneGpuDescriptor = { mobile: oracleTier("mobile"), laptop: oracleTier("laptop"), ultra: oracleTier("ultra") };

export const zone3cPennyArcadePropsGpu: ZoneGpuDescriptor = addGpu(wharfOracleGpu, wharfCardsGpu("3c"));
