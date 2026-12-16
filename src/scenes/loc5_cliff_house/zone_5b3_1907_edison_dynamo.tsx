import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type JSX } from "react";
import * as THREE from "three";
import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { CameraNodeTransform, HotspotAnchor3D, WalkBoundsDefinition, ZoneSceneParts, ZoneSceneProps } from "../types.js";
import { Cliff1907FindCards, WESTON_GAUGES, addGpu, cliff1907CardsGpu, cliff1907FindAnchor, flatGpu, trianglesOf } from "./Cliff1907Finds.js";
import { buildPointLightPool } from "./kit_2026_sutro.js";
import { Pbr } from "../shared/materials.js";
import { mergeWorldUvParts, type MergePart } from "../shared/world-uv.js";

export const POINT_LIGHT_POOL = buildPointLightPool("zone_5b3_1907_edison_dynamo", 6);

export const zone_5b3_1907_edison_dynamo_gpu: ZoneGpuDescriptor = {
  mobile: {
    pointLights: POINT_LIGHT_POOL.slice(0, 2),
    nonInstancedTriangles: 2034,
    nonInstancedDrawCalls: 20,
    instancedMeshes: [
      {
        meshId: "copper_knife_switch_blades_1907",
        instanceCount: 20,
        trianglesPerInstance: 156,
        drawCalls: 1,
      },
      {
        meshId: "stator_winding_coils_1907",
        instanceCount: 24,
        trianglesPerInstance: 140,
        drawCalls: 1,
      },
      {
        meshId: "pneumatic_brass_tubes_1907",
        instanceCount: 8,
        trianglesPerInstance: 224,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 0,
    shadowPassTrianglesPerLight: 0,
  },
  laptop: {
    pointLights: POINT_LIGHT_POOL.slice(0, 4),
    nonInstancedTriangles: 2398,
    nonInstancedDrawCalls: 24,
    instancedMeshes: [
      {
        meshId: "copper_knife_switch_blades_1907",
        instanceCount: 30,
        trianglesPerInstance: 252,
        drawCalls: 1,
      },
      {
        meshId: "stator_winding_coils_1907",
        instanceCount: 32,
        trianglesPerInstance: 384,
        drawCalls: 1,
      },
      {
        meshId: "pneumatic_brass_tubes_1907",
        instanceCount: 12,
        trianglesPerInstance: 672,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 1,
    shadowPassTrianglesPerLight: 22000,
  },
  ultra: {
    pointLights: POINT_LIGHT_POOL.slice(0, 6),
    nonInstancedTriangles: 2762,
    nonInstancedDrawCalls: 28,
    instancedMeshes: [
      {
        meshId: "copper_knife_switch_blades_1907",
        instanceCount: 40,
        trianglesPerInstance: 372,
        drawCalls: 1,
      },
      {
        meshId: "stator_winding_coils_1907",
        instanceCount: 48,
        trianglesPerInstance: 864,
        drawCalls: 1,
      },
      {
        meshId: "pneumatic_brass_tubes_1907",
        instanceCount: 16,
        trianglesPerInstance: 1440,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 2,
    shadowPassTrianglesPerLight: 66000,
  },
};

export const zone_5b3_1907_edison_dynamo_cameraNodes: readonly CameraNodeTransform[] = [
  {
    nodeId: "node_5b3_dynamo_gallery_entry",
    position: [0.0, 1.65, 4.8],
    quaternion: [0, 0, 0, 1],
    panBounds: {
      yaw: [-0.95, 0.95],
      pitch: [-0.38, 0.35],
    },
    neighbors: {
      north: "node_5b3_dynamo_center_aisle",
      west: "node_5b3_dynamo_a_governor",
      east: "node_5b3_dynamo_b_commutator",
    },
  },
  {
    nodeId: "node_5b3_dynamo_center_aisle",
    position: [0.0, 1.65, 0.4],
    quaternion: [0, 0, 0, 1],
    panBounds: {
      yaw: [-1.05, 1.05],
      pitch: [-0.4, 0.38],
    },
    neighbors: {
      south: "node_5b3_dynamo_gallery_entry",
      north: "node_5b3_marble_switchboard",
      west: "node_5b3_dynamo_a_governor",
      east: "node_5b3_dynamo_b_commutator",
    },
  },
  {
    nodeId: "node_5b3_marble_switchboard",
    position: [0.0, 1.65, -3.8],
    quaternion: [0, 0, 0, 1],
    panBounds: {
      yaw: [-0.92, 0.92],
      pitch: [-0.38, 0.4],
    },
    neighbors: {
      south: "node_5b3_dynamo_center_aisle",
      west: "node_5b3_seacave_escape_door",
      east: "node_5b3_pneumatic_hoist_bay",
    },
  },
  {
    nodeId: "node_5b3_dynamo_a_governor",
    position: [-2.8, 1.65, 2.2],
    quaternion: [0, 0.3007058, 0, 0.95371695],
    panBounds: {
      yaw: [-0.88, 0.88],
      pitch: [-0.42, 0.35],
    },
    neighbors: {
      east: "node_5b3_dynamo_center_aisle",
      south: "node_5b3_dynamo_gallery_entry",
      north: "node_5b3_seacave_escape_door",
    },
  },
  {
    nodeId: "node_5b3_dynamo_b_commutator",
    position: [2.8, 1.65, 2.2],
    quaternion: [0, -0.3007058, 0, 0.95371695],
    panBounds: {
      yaw: [-0.88, 0.88],
      pitch: [-0.42, 0.35],
    },
    neighbors: {
      west: "node_5b3_dynamo_center_aisle",
      south: "node_5b3_dynamo_gallery_entry",
      north: "node_5b3_pneumatic_hoist_bay",
    },
  },
  {
    nodeId: "node_5b3_pneumatic_hoist_bay",
    position: [3.8, 1.65, -2.6],
    quaternion: [0, -0.70710678, 0, 0.70710678],
    panBounds: {
      yaw: [-0.85, 0.85],
      pitch: [-0.4, 0.4],
    },
    neighbors: {
      west: "node_5b3_marble_switchboard",
      south: "node_5b3_dynamo_b_commutator",
    },
  },
  {
    nodeId: "node_5b3_seacave_escape_door",
    position: [-4.2, 1.65, -3.2],
    quaternion: [0, 0.70710678, 0, 0.70710678],
    panBounds: {
      yaw: [-0.85, 0.85],
      pitch: [-0.4, 0.35],
    },
    neighbors: {
      east: "node_5b3_marble_switchboard",
      south: "node_5b3_dynamo_a_governor",
    },
  },
];

export const zone_5b3_1907_edison_dynamo_walkBounds: WalkBoundsDefinition = {
  spawn: [0.0, 0.0, 4.8],
  floors: [
    {
      min: [-6.8, -0.2, -5.4],
      max: [6.8, 0.4, 5.8],
    },
  ],
  obstacles: [
    // Edison Bipolar Dynamo A plinth & flywheel
    {
      min: [-3.9, 0.0, -0.4],
      max: [-1.7, 2.2, 1.6],
    },
    // Edison Bipolar Dynamo B plinth & flywheel
    {
      min: [1.7, 0.0, -0.4],
      max: [3.9, 2.2, 1.6],
    },
    // White Vermont marble switchboard & knife-switch panel
    {
      min: [-3.4, 0.0, -6.0],
      max: [3.4, 2.8, -5.2],
    },
    // Pneumatic lens hoist & brass tube manifold
    {
      min: [4.2, 0.0, -4.6],
      max: [6.2, 3.8, -1.2],
    },
  ],
};

const facing = (normal: readonly [number, number, number]) => ({ normal, halfAngleDeg: 75 });

/**
 * Round 5 (Cliff House 1907 find standard): every hotspot sits on its object and shares its story
 * gate. The governor now has a front-facing spot on its brass column (it was on the legacy Classic
 * fallback), and the paralleling chart on the cellar bench is a new exhibit.
 */
export const zone_5b3_1907_edison_dynamo_hotspots: readonly HotspotAnchor3D[] = [
  {
    hotspotId: "hotspot_5b3_meniscus_lens_item",
    ...cliff1907FindAnchor("item_1907_meniscus_lens"),
    target: {
      kind: "item",
      itemId: "item_1907_meniscus_lens",
    },
  },
  {
    // The central paralleling knife switch's porcelain base (Cliff1907SwitchOpen / Cliff1907SwitchClosed),
    // above the open blades.
    hotspotId: "hotspot_5b3_edison_dynamo_puzzle",
    position: [0.35, 1.46, -5.495],
    markerPosition: [0.35, 1.46, -5.495],
    interactionRadiusMeters: 2.3,
    facing: facing([0, 0, 1]),
    target: {
      kind: "puzzle",
      puzzleId: "puzzle_04_1907_edison_dynamo_balancer",
    },
  },
  {
    // The field rheostat wheel under the switch.
    hotspotId: "hotspot_5b3_edison_dynamo_dialogue",
    position: [0.35, 0.62, -5.36],
    markerPosition: [0.35, 0.62, -5.36],
    interactionRadiusMeters: 2.2,
    facing: facing([0, 0, 1]),
    target: {
      kind: "dialogue",
      treeId: "act3_1907_edison_dynamo_gallery",
    },
  },
  {
    // Dynamo B's commutator-end bearing, the brush rig chattering just behind it (the machine's collider
    // ends at z 1.35), until Puzzle 04 seats the fresh brushes.
    hotspotId: "hotspot_1907_dynamo_b_commutator",
    position: [2.8, 1.15, 1.36],
    markerPosition: [2.8, 1.15, 1.36],
    interactionRadiusMeters: 2.0,
    facing: facing([0, 0, 1]),
    target: {
      kind: "bark",
      barkId: "bark_act3_1907_dynamo_sparking_commutator",
    },
    condition: {
      forbiddenFlags: ["solved_puzzle_04_1907_edison_dynamo"],
    },
  },
  {
    hotspotId: "hotspot_1907_marble_weston_gauges",
    ...cliff1907FindAnchor("cliff1907_dynamo_gauges"),
    target: { kind: "exhibit", id: "cliff1907_dynamo_gauges" },
  },
  {
    // The carrier stalled behind the hoist tube's sight slot (Cliff1907LensCarrierStalled).
    hotspotId: "hotspot_1907_pneumatic_lens_hoist",
    position: [4.96, 2.2, -2.7],
    markerPosition: [4.96, 2.2, -2.7],
    interactionRadiusMeters: 2.0,
    facing: facing([-1, 0, 0]),
    target: {
      kind: "bark",
      barkId: "bark_act3_1907_dynamo_pneumatic_hoist_unpowered",
    },
    condition: {
      forbiddenFlags: ["solved_puzzle_04_1907_edison_dynamo"],
    },
  },
  {
    hotspotId: "hotspot_1907_apprentice_chalk_slate",
    ...cliff1907FindAnchor("cliff1907_chalk_slate"),
    target: { kind: "exhibit", id: "cliff1907_chalk_slate" },
  },
  {
    // The flyball governor's brass column on dynamo A.
    hotspotId: "hotspot_1907_centrifugal_governor",
    position: [-2.8, 1.65, 0.86],
    markerPosition: [-2.8, 1.65, 0.86],
    interactionRadiusMeters: 2.0,
    facing: facing([0, 0, 1]),
    target: {
      kind: "bark",
      barkId: "bark_act3_1907_dynamo_steam_governor",
    },
  },
  {
    // The iron sea-cave door (its hand-painted warning board above it).
    hotspotId: "hotspot_1907_emergency_seacave_stair",
    position: [-6.83, 1.4, -3.4],
    markerPosition: [-6.83, 1.4, -3.4],
    interactionRadiusMeters: 2.1,
    facing: facing([1, 0, 0]),
    target: {
      kind: "bark",
      barkId: "bark_act3_1907_dynamo_seacave_escape_door",
    },
    condition: {
      forbiddenFlags: ["solved_puzzle_11_1907_camera_obscura"],
    },
  },
  {
    hotspotId: "hotspot_5b3_to_ocean_parlor_stair",
    position: [0.0, 0.85, 5.4],
    interactionRadiusMeters: 2.3,
    target: {
      kind: "transition",
      targetZoneId: "zone_5b1_1907_ocean_parlor",
    },
  },
  {
    hotspotId: "hotspot_5b3_exhibit_dynamo_chart",
    ...cliff1907FindAnchor("cliff1907_dynamo_chart"),
    target: { kind: "exhibit", id: "cliff1907_dynamo_chart" },
  },
];

/** The two Weston voltmeter faces on the marble switchboard (their painted dials are disc cards). */
export function westonGaugeParts(): MergePart[] {
  return WESTON_GAUGES.xs.map((x): MergePart => ({
    geometry: new THREE.CylinderGeometry(WESTON_GAUGES.radius, WESTON_GAUGES.radius, WESTON_GAUGES.depth, 24),
    position: [x, WESTON_GAUGES.y, WESTON_GAUGES.z],
    rotation: [Math.PI * 0.5, 0, 0],
  }));
}

/** The flyball governor's two balls, one batch turning on the spindle (dynamo A). */
function governorBalls(): THREE.BufferGeometry {
  return mergeWorldUvParts([-0.18, 0.18].map((x): MergePart => ({ geometry: new THREE.SphereGeometry(0.09, 10, 10), position: [x, 0, 0] })));
}

const FLYWHEEL = { radius: 0.62, tube: 0.085, radial: 10, tubular: 24 } as const;

/**
 * Story-reactive dynamo cellar props (zone-local metres): the two spinning brass flywheels, the flyball
 * governor on dynamo A and the Weston voltmeter faces on the switchboard (their dials are painted cards:
 * needles low until Puzzle 04, on 115 V after). The lens carriers and the paralleling switch are glb
 * story nodes. Mounted by the legacy `Scene` above and, in the 1907 Cliff House level, by `LevelScene`.
 */
export function Zone5b3EdisonDynamoProps({ graphicsTier }: ZoneSceneProps): JSX.Element {
  const flywheelARef = useRef<THREE.Mesh | null>(null);
  const flywheelBRef = useRef<THREE.Mesh | null>(null);
  const governorSpinRef = useRef<THREE.Group | null>(null);
  const gauges = useMemo(() => mergeWorldUvParts(westonGaugeParts()), []);
  const balls = useMemo(governorBalls, []);
  useEffect(() => () => { gauges.dispose(); balls.dispose(); }, [gauges, balls]);

  useFrame((_, delta) => {
    if (flywheelARef.current) flywheelARef.current.rotation.z += delta * 4.2;
    if (flywheelBRef.current) flywheelBRef.current.rotation.z += delta * 3.85;
    if (governorSpinRef.current) governorSpinRef.current.rotation.y += delta * 5.0;
  });

  return (
    <group name="zone_5b3_1907_edison_dynamo_props">
      {/* Spinning brass flywheels (dynamo A at x -2.8, dynamo B at x 2.8) */}
      <mesh ref={flywheelARef} position={[-2.8, 1.15, 0.15]} castShadow>
        <torusGeometry args={[FLYWHEEL.radius, FLYWHEEL.tube, FLYWHEEL.radial, FLYWHEEL.tubular]} />
        <Pbr kind="brass" color="#cf9f42" />
      </mesh>
      <mesh ref={flywheelBRef} position={[2.8, 1.15, 0.15]} castShadow>
        <torusGeometry args={[FLYWHEEL.radius, FLYWHEEL.tube, FLYWHEEL.radial, FLYWHEEL.tubular]} />
        <Pbr kind="brass" color="#cf9f42" />
      </mesh>
      {/* Centrifugal flyball steam governor on dynamo A */}
      <group ref={governorSpinRef} position={[-2.8, 1.65, 0.8]}>
        <mesh geometry={balls}><Pbr kind="brass" color="#d4a64a" /></mesh>
      </group>
      {/* Twin illuminated Weston voltmeter faces on the marble switchboard */}
      <group name="PZLSTAND_puzzle_04_1907_edison_dynamo_balancer">
        <mesh name="weston-gauge-faces" geometry={gauges}>
          <meshStandardMaterial color="#d9c89c" emissive="#ffbd59" emissiveIntensity={0.35} roughness={0.3} metalness={0.25} />
        </mesh>
      </group>
      <Cliff1907FindCards zone="5b3" graphicsTier={graphicsTier} />
    </group>
  );
}

/** Two flywheel tori, the governor batch and the gauge batch counted from real geometry, plus the cards. */
function edisonDynamoPropsGpu(): ZoneGpuDescriptor {
  const torus = new THREE.TorusGeometry(FLYWHEEL.radius, FLYWHEEL.tube, FLYWHEEL.radial, FLYWHEEL.tubular);
  const balls = governorBalls();
  const gauges = mergeWorldUvParts(westonGaugeParts());
  const triangles = 2 * trianglesOf(torus) + trianglesOf(balls) + trianglesOf(gauges);
  [torus, balls, gauges].forEach((geometry) => geometry.dispose());
  return addGpu(flatGpu(triangles, 4), cliff1907CardsGpu("5b3"));
}

export const zone5b3EdisonDynamoPropsGpu: ZoneGpuDescriptor = edisonDynamoPropsGpu();

export const zone_5b3_1907_edison_dynamo: ZoneSceneParts<"zone_5b3_1907_edison_dynamo"> = {
  zoneId: "zone_5b3_1907_edison_dynamo",
  cameraNodes: zone_5b3_1907_edison_dynamo_cameraNodes,
  walkBounds: zone_5b3_1907_edison_dynamo_walkBounds,
  hotspots: zone_5b3_1907_edison_dynamo_hotspots,
  gpu: zone_5b3_1907_edison_dynamo_gpu,
  Props: Zone5b3EdisonDynamoProps,
  propsGpu: zone5b3EdisonDynamoPropsGpu,
};
