import { useEffect, useMemo, useRef, type ReactElement } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { GraphicsTierId } from "../../contracts/graphics.js";
import { useGameStore } from "../../state/index.js";
import { activeShot } from "../../cinematics/timeline.js";
import { storyGateOpen } from "../../state/hotspots.js";
import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { StoryGate, ZoneSceneProps } from "../types.js";
import { Pbr } from "../shared/materials.js";
import { mergeWorldUvParts, type MergePart } from "../shared/world-uv.js";
import { WHARF_FINDS, WharfFindCards, addGpu, tileUv, useWharfAtlas, wharfCardsGpu, type WharfTile } from "./WharfFindCards.js";

/**
 * Story-reactive props of the Fisherman's Wharf zones, in each zone's legacy zone-local metres
 * (the level mounts them under the zone origin; the legacy Scenes mount them as they are). The
 * static architecture, furniture and machinery around them are in `level_3_wharf.glb`
 * (tools/blender/levels/level_3_wharf.py), and the pickups that sit on that furniture are glb
 * story nodes (`src/data/finds/wharf.ts`).
 */

type XYZ = readonly [number, number, number];
const box = (size: XYZ, position: XYZ, rotation?: XYZ): MergePart => ({ geometry: new THREE.BoxGeometry(...size), position, rotation });
const cylinder = (radius: number, height: number, segments: number, position: XYZ, rotation?: XYZ): MergePart =>
  ({ geometry: new THREE.CylinderGeometry(radius, radius, height, segments), position, rotation });

/** A flat atlas tile on a plane or disc (Laptop and Ultra only; Mobile keeps the plain material). */
function tileGeometry(tile: WharfTile, geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const { u0, u1, v0, v1 } = tileUv(tile);
  const uv = geometry.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
  return geometry;
}

// ------------------------------------------------------------------------------------------------
// zone_3d_chandlery_office: the clipper painting on brass piano hinges over the wall safe (puzzle
// 21). The office's east wall face is at local z -6.68; the framed watch-bell log hangs to the left
// of the painting (glb WharfWatchBellFrame, x 0.63 to 1.13).
// ------------------------------------------------------------------------------------------------
const SAFE_POSITION = [2.2, 1.65, -6.55] as const;
const SAFE_OUTER = 0.9;
const SAFE_DEPTH = 0.2;
/** Front of the safe carcass, relative to SAFE_POSITION (back plate 5 mm off the wall). */
const SAFE_MOUTH_Z = 0.08;
const DOOR_SIZE = 0.82;
const DOOR_THICK = 0.03;
const CANVAS: readonly [number, number] = [1.0, 0.74];
const FRAME_BAR = 0.09;
/** The painting's hinge line, 2 cm clear of the dial face when shut (the frame covers the whole safe). */
const PAINTING_Z = 0.19;
const HINGE_X = -(CANVAS[0] / 2 + FRAME_BAR);
/** Swung clear of the dial (seen from the safe close-up), still in front of the wall and the framed log. */
export const PAINTING_OPEN_RAD = -1.25;
/** The safe door is hung on its right edge so it opens away from the painting. */
export const SAFE_DOOR_OPEN_RAD = 1.7;

/** Replay the reveal in two stages, with the frame clear of the dial before the door opens. */
export function clipperReveal(t: number) {
  return {
    painting: PAINTING_OPEN_RAD * THREE.MathUtils.smoothstep(t, 0.01, 0.19),
    door: SAFE_DOOR_OPEN_RAD * THREE.MathUtils.smoothstep(t, 0.19, 0.44),
  };
}

/** The painting stays shut until the watch-bell log is read (`act4_deepfake_002`: behind it, the safe). */
export const PAINTING_OPEN_GATE: StoryGate = { condition: { requiredClues: ["clue_ship_watch_bells_cipher"] } };
export const SAFE_OPEN_GATE: StoryGate = { condition: { requiredFlags: ["solved_puzzle_21_clipper_safe"] } };
const CASSETTE_GATE = WHARF_FINDS.item_cloned_voicemail_microcassette.gate;

function safeBody(): MergePart[] {
  const half = SAFE_OUTER / 2, wall = 0.04, z = SAFE_MOUTH_Z - SAFE_DEPTH / 2;
  return [
    box([SAFE_OUTER, SAFE_OUTER, 0.012], [0, 0, SAFE_MOUTH_Z - SAFE_DEPTH + 0.006]),
    ...[-1, 1].map((side) => box([SAFE_OUTER, wall, SAFE_DEPTH], [0, side * (half - wall / 2), z])),
    ...[-1, 1].map((side) => box([wall, SAFE_OUTER - 2 * wall, SAFE_DEPTH], [side * (half - wall / 2), 0, z])),
    box([SAFE_OUTER - 2 * wall, 0.015, SAFE_DEPTH - 0.02], [0, -0.12, z]),
  ];
}
/** Door parts in the door's hinge frame (hinge on the right edge, at the carcass mouth). */
function doorBrass(segments: number): MergePart[] {
  const cx = -DOOR_SIZE / 2;
  return [
    cylinder(0.13, 0.03, segments, [cx, 0.05, DOOR_THICK + 0.015], [Math.PI / 2, 0, 0]),
    box([0.05, 0.22, 0.04], [cx - 0.24, -0.2, DOOR_THICK + 0.02]),
    ...[-0.3, 0, 0.3].map((y) => cylinder(0.012, 0.09, 8, [0, y, 0.006])),
  ];
}
function paintingFrame(): MergePart[] {
  const [w, h] = CANVAS, b = FRAME_BAR, cx = -HINGE_X;
  return [
    box([w + 2 * b, b, 0.06], [cx, h / 2 + b / 2, 0]),
    box([w + 2 * b, b, 0.06], [cx, -h / 2 - b / 2, 0]),
    box([b, h, 0.06], [cx - w / 2 - b / 2, 0, 0]),
    box([b, h, 0.06], [cx + w / 2 + b / 2, 0, 0]),
    // Brass piano-hinge knuckles down the left of the gilt frame (bark_act4_palace_020).
    ...[-0.3, -0.1, 0.1, 0.3].map((y) => cylinder(0.011, 0.12, 8, [0, y, -0.02])),
  ];
}
const CASSETTE_Z = SAFE_MOUTH_Z - 0.06;
function cassette(): MergePart[] {
  const shelfTop = -0.12 + 0.0075;
  const y = shelfTop + 0.025, z = CASSETTE_Z;
  return [
    box([0.072, 0.05, 0.012], [0, y, z]),
    box([0.065, 0.029, 0.001], [0, y + 0.004, z + 0.0065]),
    ...[-1, 1].map(side => cylinder(0.007, 0.002, 10, [side * 0.016, y + 0.004, z + 0.007], [Math.PI / 2, 0, 0])),
  ];
}

/** Light at the safe mouth, cool recessed steel, and enough contrast to
 * distinguish the shelf and reels at night. Baked into the existing batches. */
function safeInsert(parts: MergePart[], tape = false) {
  const g = mergeWorldUvParts(parts);
  const position = g.getAttribute("position"), normal = g.getAttribute("normal");
  const colors = new Float32Array(position.count * 3);
  const ink = new THREE.Color(), shadow = new THREE.Color("#29313e");
  for (let i = 0; i < position.count; ++i) {
    const y = position.getY(i), z = position.getZ(i);
    if (tape) {
      const offset = z - CASSETTE_Z;
      ink.set(offset > 0.0075 ? "#251811" : offset > 0.0065 ? "#ffe4ab" : "#b48444");
    } else {
      const depth = THREE.MathUtils.clamp((SAFE_MOUTH_Z - z) / SAFE_DEPTH, 0, 1);
      ink.set("#77879b").lerp(shadow, depth);
      ink.multiplyScalar((1 + y * 0.65) * (0.75 + 0.22 * normal.getX(i) + 0.4 * normal.getY(i)));
    }
    ink.toArray(colors, 3 * i);
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return g;
}

/** One hinge: rotation eases toward the story's target every frame (no React render per frame). */
function useHinge(target: number) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    const hinge = ref.current;
    if (!hinge) return;
    const gap = target - hinge.rotation.y;
    if (Math.abs(gap) < 1e-4) return;
    hinge.rotation.y += gap * Math.min(1, delta * 3);
  });
  return ref;
}

export function Zone3dChandleryOfficeProps({ graphicsTier }: ZoneSceneProps): ReactElement {
  const paintingOpen = useGameStore((state) => storyGateOpen(state.progress, PAINTING_OPEN_GATE)
    || storyGateOpen(state.progress, SAFE_OPEN_GATE));
  const safeOpen = useGameStore((state) => storyGateOpen(state.progress, SAFE_OPEN_GATE));
  const tapeShown = useGameStore((state) => storyGateOpen(state.progress, CASSETTE_GATE));
  const revealing = useGameStore((state) => activeShot(state.cinematic)?.id === "safe-painting");
  const atlas = useWharfAtlas(graphicsTier !== "mobile");
  const parts = useMemo(() => {
    const segments = graphicsTier === "mobile" ? 16 : 24;
    return {
      body: safeInsert(safeBody()),
      door: mergeWorldUvParts([box([DOOR_SIZE, DOOR_SIZE, DOOR_THICK], [-DOOR_SIZE / 2, 0, DOOR_THICK / 2])]),
      doorBrass: mergeWorldUvParts(doorBrass(segments)),
      dial: tileGeometry("safe_dial_face", new THREE.CircleGeometry(0.125, segments * 2)),
      frame: mergeWorldUvParts(paintingFrame()),
      canvas: tileGeometry("flying_cloud_painting", new THREE.PlaneGeometry(...CANVAS)),
      backing: mergeWorldUvParts([box([CANVAS[0], CANVAS[1], 0.012], [-HINGE_X, 0, -0.024])]),
      cassette: safeInsert(cassette(), true),
    };
  }, [graphicsTier]);
  useEffect(() => () => Object.values(parts).forEach((geometry) => geometry.dispose()), [parts]);
  const painting = useHinge(paintingOpen ? PAINTING_OPEN_RAD : 0);
  const door = useHinge(safeOpen ? SAFE_DOOR_OPEN_RAD : 0);
  function swingOpen(t: number) {
    const pose = clipperReveal(t);
    if (painting.current) painting.current.rotation.y = pose.painting;
    if (door.current) door.current.rotation.y = pose.door;
  }
  const painted = graphicsTier !== "mobile" && atlas !== null;
  return (
    <group name="zone_3d_chandlery_office_props">
      <group name="clipper-painting-and-safe" position={SAFE_POSITION}>
        {/* The brass-bound wall safe. The low-detail stand-in for puzzle 21: the tier B host hides it
            by name while the 3D safe is mounted. */}
        <group name="PZLSTAND_puzzle_21_clipper_ship_safe">
          <mesh geometry={parts.body}>
            {revealing ? <meshBasicMaterial vertexColors /> : <Pbr kind="castIron" color="#3e444c" />}
          </mesh>
          <group name="clipper-safe-door" ref={door} position={[DOOR_SIZE / 2, 0, SAFE_MOUTH_Z]}>
            <mesh geometry={parts.door}><Pbr kind="castIron" color="#4a525c" emissive={revealing ? "#586475" : "#000000"} /></mesh>
            <mesh geometry={parts.doorBrass}><Pbr kind="brass" color="#d4af37" emissive={revealing ? "#946b33" : "#000000"} /></mesh>
            {painted && (
              <mesh geometry={parts.dial} position={[-DOOR_SIZE / 2, 0.05, DOOR_THICK + 0.0305]} userData={{ skipWorldUv: true }}>
                <meshLambertMaterial map={atlas} emissive="white" emissiveMap={atlas} emissiveIntensity={0.1} />
              </mesh>
            )}
          </group>
        </group>
        {(tapeShown || revealing) && (
          <mesh name="clipper-safe-shelf-cassette" geometry={parts.cassette}>
            <meshBasicMaterial vertexColors />
          </mesh>
        )}
        {/* The 1851 clipper painting on brass piano hinges down its left side, shut flat over the safe
            until the watch-bell log beside it has been read. During C7 the director supplies
            the line clock after the gameplay hinges have updated. */}
        <group name="prop-flying_cloud_painting" userData={{ required: "story", swingOpen }} />
        <group name="flying-cloud-painting-hinge" ref={painting} position={[HINGE_X, 0, PAINTING_Z]}>
          <mesh geometry={parts.frame}><Pbr kind="brass" color="#8a6a36" emissive={revealing ? "#8f6733" : "#000000"} /></mesh>
          <mesh geometry={parts.canvas} position={[-HINGE_X, 0, 0.012]} userData={{ skipWorldUv: painted }}>
            {painted
              ? <meshLambertMaterial map={atlas} emissive="white" emissiveMap={atlas} emissiveIntensity={revealing ? 0.48 : 0.08} />
              : <Pbr kind="paintingSeascape" />}
          </mesh>
          <mesh geometry={parts.backing}><Pbr kind="varnishedWood" color="#3b2314" /></mesh>
        </group>
      </group>
      <WharfFindCards zone="3d" graphicsTier={graphicsTier} />
    </group>
  );
}

function countTriangles(build: () => MergePart[]): number {
  const geometry = mergeWorldUvParts(build());
  const count = (geometry.index?.count ?? geometry.getAttribute("position").count) / 3;
  geometry.dispose();
  return count;
}
function chandleryTier(tier: GraphicsTierId): ZoneGpuDescriptor["mobile"] {
  const segments = tier === "mobile" ? 16 : 24;
  const painted = tier !== "mobile";
  // body, door, door brass (dial, lever, hinge pins), frame, canvas, backing, cassette; the dial face on Laptop and Ultra
  const triangles = countTriangles(safeBody) + 12 + countTriangles(() => doorBrass(segments)) + countTriangles(paintingFrame)
    + 2 + 12 + countTriangles(cassette) + (painted ? segments * 2 : 0);
  return { pointLights: [], nonInstancedTriangles: triangles, nonInstancedDrawCalls: 7 + (painted ? 1 : 0), instancedMeshes: [],
    shadowCasterCount: 0, shadowPassTrianglesPerLight: 0 };
}
export const zone3dChandleryOfficePropsGpu: ZoneGpuDescriptor = addGpu(
  { mobile: chandleryTier("mobile"), laptop: chandleryTier("laptop"), ultra: chandleryTier("ultra") },
  wharfCardsGpu("3d"),
);

// ------------------------------------------------------------------------------------------------
// zone_3e_cable_sheave_vault: the two counter-rotating 12-foot haulage sheaves over their glb pits
// (coping top 0.25 m, shaft pedestal top 0.5 m) and the live 600 V busbar on the glb relay rack
// (front face at local x -5.8; cage bars at -5.35). The LoRa radio clipped to feeder #402-DC is the
// glb story node WharfLoRaTransceiver; the fog-bell striker on the quay crate is WharfFogBellMallet.
// ------------------------------------------------------------------------------------------------
// Legacy centres were x -2.6 / 2.2; moved to -2.2 / 2.0 with the glb pits so the legacy busbar and
// tensioner camera nodes stand outside the sheave guards.
const SHEAVE_WEST = [-2.2, 0.65, -2.2] as const;
const SHEAVE_EAST = [2.0, 0.65, -2.2] as const;
const RACK_POSITION = [-6.2, 0, -1.8] as const;

function sheaveWheel(): THREE.BufferGeometry {
  const parts: MergePart[] = [{ geometry: new THREE.TorusGeometry(1.7, 0.13, 6, 28), rotation: [Math.PI / 2, 0, 0] }];
  for (let k = 0; k < 6; k += 1) {
    const a = (k / 6) * Math.PI;
    parts.push({ geometry: new THREE.BoxGeometry(3.3, 0.09, 0.12), rotation: [0, a, 0] });
  }
  return mergeWorldUvParts(parts);
}

export function Zone3eCableSheaveVaultProps({ timeOfDay, graphicsTier }: ZoneSceneProps): ReactElement {
  const isNight = timeOfDay !== "day";
  const west = useRef<THREE.Group>(null);
  const east = useRef<THREE.Group>(null);
  const wheel = useMemo(() => sheaveWheel(), []);
  useEffect(() => () => wheel.dispose(), [wheel]);
  useFrame((_, delta) => {
    const speed = 1.35; // rad/s: the haulage rope running at about 9.5 mph
    if (west.current) west.current.rotation.y += delta * speed;
    if (east.current) east.current.rotation.y -= delta * speed;
  });
  return (
    <group name="zone_3e_cable_sheave_vault_props">
      {[
        { ref: west, position: SHEAVE_WEST, name: "twelve-foot-sheave-west" },
        { ref: east, position: SHEAVE_EAST, name: "twelve-foot-sheave-east" },
      ].map(({ ref, position, name }) => (
        <group key={name} ref={ref} position={position} name={name}>
          <mesh geometry={wheel}>
            <Pbr kind="castIron" color="#4a5058" />
          </mesh>
          <mesh>
            <cylinderGeometry args={[0.38, 0.38, 0.4, 12]} />
            <Pbr kind="brass" color="#8c6d32" />
          </mesh>
        </group>
      ))}
      <group name="busbar-rack" position={RACK_POSITION}>
        <mesh position={[0.43, 1.65, 0]}>
          <boxGeometry args={[0.08, 0.16, 2.8]} />
          <meshStandardMaterial color="#d97b38" emissive="#7a3208" emissiveIntensity={isNight ? 0.55 : 0.35} roughness={0.26} metalness={0.92} />
        </mesh>
      </group>
      <WharfFindCards zone="3e" graphicsTier={graphicsTier} />
    </group>
  );
}

const VAULT_TIER = {
  pointLights: [],
  // two wheels (torus 336 + six spokes 72) and two hubs (48), and the busbar (12)
  nonInstancedTriangles: 2 * (336 + 72) + 2 * 48 + 12,
  nonInstancedDrawCalls: 5,
  instancedMeshes: [],
  shadowCasterCount: 0,
  shadowPassTrianglesPerLight: 0,
} as const;

export const zone3eCableSheaveVaultPropsGpu: ZoneGpuDescriptor = addGpu(
  { mobile: { ...VAULT_TIER, pointLights: [], instancedMeshes: [] }, laptop: { ...VAULT_TIER, pointLights: [], instancedMeshes: [] },
    ultra: { ...VAULT_TIER, pointLights: [], instancedMeshes: [] } },
  wharfCardsGpu("3e"),
);
