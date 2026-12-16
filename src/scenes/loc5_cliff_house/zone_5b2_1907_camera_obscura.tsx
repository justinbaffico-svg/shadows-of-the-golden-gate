import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type JSX } from "react";
import * as THREE from "three";
import { PUZZLE_11_NODE } from "../../data/finds/cliff-house-1907.js";
import { useGameStore } from "../../state/index.js";
import { storyGateOpen } from "../../state/hotspots.js";
import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { CameraNodeTransform, HotspotAnchor3D, WalkBoundsDefinition, ZoneSceneParts, ZoneSceneProps } from "../types.js";
import {
  AFTER_P11, CLIFF_1907_FINDS, CUTTER_FLASH_SPOT, Cliff1907FindCards, SEA_CLIFF_RING_SEAT, addGpu, cliff1907CardsGpu, cliff1907FindAnchor,
  flatGpu, trianglesOf,
} from "./Cliff1907Finds.js";
import { buildPointLightPool } from "./kit_2026_sutro.js";
import { Pbr } from "../shared/materials.js";
import { mergeWorldUvParts, type MergePart } from "../shared/world-uv.js";

export const POINT_LIGHT_POOL = buildPointLightPool("zone_5b2_1907_camera_obscura", 6);

export const zone_5b2_1907_camera_obscura_gpu: ZoneGpuDescriptor = {
  mobile: {
    pointLights: POINT_LIGHT_POOL.slice(0, 2),
    nonInstancedTriangles: 886,
    nonInstancedDrawCalls: 14,
    instancedMeshes: [
      {
        meshId: "curved_turret_wainscot_ribs_1907",
        instanceCount: 16,
        trianglesPerInstance: 256,
        drawCalls: 1,
      },
      {
        meshId: "brass_optical_rail_brackets_1907",
        instanceCount: 20,
        trianglesPerInstance: 360,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 0,
    shadowPassTrianglesPerLight: 0,
  },
  laptop: {
    pointLights: POINT_LIGHT_POOL.slice(0, 4),
    nonInstancedTriangles: 1250,
    nonInstancedDrawCalls: 18,
    instancedMeshes: [
      {
        meshId: "curved_turret_wainscot_ribs_1907",
        instanceCount: 24,
        trianglesPerInstance: 448,
        drawCalls: 1,
      },
      {
        meshId: "brass_optical_rail_brackets_1907",
        instanceCount: 28,
        trianglesPerInstance: 960,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 1,
    shadowPassTrianglesPerLight: 11200,
  },
  ultra: {
    pointLights: POINT_LIGHT_POOL.slice(0, 6),
    nonInstancedTriangles: 1614,
    nonInstancedDrawCalls: 22,
    instancedMeshes: [
      {
        meshId: "curved_turret_wainscot_ribs_1907",
        instanceCount: 32,
        trianglesPerInstance: 640,
        drawCalls: 1,
      },
      {
        meshId: "brass_optical_rail_brackets_1907",
        instanceCount: 36,
        trianglesPerInstance: 2112,
        drawCalls: 1,
      },
    ],
    shadowCasterCount: 2,
    shadowPassTrianglesPerLight: 21000,
  },
};

export const zone_5b2_1907_camera_obscura_cameraNodes: readonly CameraNodeTransform[] = [
  {
    nodeId: "node_5b2_turret_stair_landing",
    position: [0.0, 1.65, 3.8],
    quaternion: [0, 0, 0, 1],
    panBounds: {
      yaw: [-0.92, 0.92],
      pitch: [-0.38, 0.42],
    },
    neighbors: {
      north: "node_5b2_projection_table_south",
      west: "node_5b2_west_shutter_walk",
      east: "node_5b2_pneumatic_receiver_desk",
    },
  },
  {
    nodeId: "node_5b2_projection_table_south",
    position: [0.0, 1.65, 2.05],
    quaternion: [-0.06975647, 0, 0, 0.99756405],
    panBounds: {
      yaw: [-1.05, 1.05],
      pitch: [-0.52, 0.45],
    },
    neighbors: {
      south: "node_5b2_turret_stair_landing",
      west: "node_5b2_west_shutter_walk",
      east: "node_5b2_periscope_crank_station",
      north: "node_5b2_north_azimuth_niche",
    },
  },
  {
    nodeId: "node_5b2_periscope_crank_station",
    position: [2.1, 1.65, -0.4],
    quaternion: [0, 0.70710678, 0, 0.70710678],
    panBounds: {
      yaw: [-0.95, 0.95],
      pitch: [-0.45, 0.45],
    },
    neighbors: {
      south: "node_5b2_pneumatic_receiver_desk",
      west: "node_5b2_projection_table_south",
      north: "node_5b2_north_azimuth_niche",
    },
  },
  {
    nodeId: "node_5b2_pneumatic_receiver_desk",
    position: [2.6, 1.65, 2.1],
    quaternion: [0, 0.3007058, 0, 0.95371695],
    panBounds: {
      yaw: [-0.85, 0.85],
      pitch: [-0.4, 0.35],
    },
    neighbors: {
      west: "node_5b2_turret_stair_landing",
      north: "node_5b2_periscope_crank_station",
    },
  },
  {
    nodeId: "node_5b2_west_shutter_walk",
    position: [-2.4, 1.65, -0.2],
    quaternion: [0, -0.70710678, 0, 0.70710678],
    panBounds: {
      yaw: [-0.92, 0.92],
      pitch: [-0.42, 0.4],
    },
    neighbors: {
      south: "node_5b2_turret_stair_landing",
      east: "node_5b2_projection_table_south",
      north: "node_5b2_north_azimuth_niche",
    },
  },
  {
    nodeId: "node_5b2_north_azimuth_niche",
    // Round 5: on the table side of the pedestal, just outside the viewing rail on the west, looking
    // across the table rim at the niche doors and the ring seat (it stood behind the pedestal and saw its back).
    position: [-1.85, 1.65, -0.55],
    quaternion: [-0.06547792, -0.53431419, -0.04156461, 0.84172048],
    panBounds: {
      yaw: [-1.0, 1.0],
      pitch: [-0.48, 0.45],
    },
    neighbors: {
      south: "node_5b2_projection_table_south",
      west: "node_5b2_west_shutter_walk",
      east: "node_5b2_periscope_crank_station",
    },
  },
];

export const zone_5b2_1907_camera_obscura_walkBounds: WalkBoundsDefinition = {
  spawn: [0.0, 0.0, 3.8],
  floors: [
    {
      min: [-4.6, -0.2, -4.6],
      max: [4.6, 0.4, 4.6],
    },
  ],
  obstacles: [
    // Central concave parabolic projection table & mahogany viewing rail
    {
      min: [-1.6, 0.0, -1.6],
      max: [1.6, 1.25, 1.6],
    },
    // Pneumatic lens receiver & engineer drafting stand
    {
      min: [2.4, 0.0, 1.2],
      max: [3.8, 1.6, 2.8],
    },
  ],
};

const facing = (normal: readonly [number, number, number]) => ({ normal, halfAngleDeg: 75 });

/**
 * Round 5 (Cliff House 1907 find standard): every hotspot sits on its object and shares its story gate.
 * Retired: the pneumatic hoist receiver, which let Puzzle 04 be solved from the turret desk without
 * going down to the cellar (the puzzle's device is the cellar switchboard).
 */
export const zone_5b2_1907_camera_obscura_hotspots: readonly HotspotAnchor3D[] = [
  {
    hotspotId: "hotspot_5b2_cutter_semaphore_clue",
    ...cliff1907FindAnchor("clue_1907_cutter_semaphore_coords"),
    target: {
      kind: "clue",
      clueId: "clue_1907_cutter_semaphore_coords",
    },
  },
  {
    hotspotId: "hotspot_5b2_sea_cliff_ring_item",
    ...cliff1907FindAnchor("item_1907_sea_cliff_ring"),
    target: {
      kind: "item",
      itemId: "item_1907_sea_cliff_ring",
    },
  },
  {
    // The brass focusing vernier post on the table rim (graduations facing out, +x).
    hotspotId: "hotspot_5b2_camera_obscura_puzzle",
    position: [1.4, 1.25, -0.2],
    markerPosition: [1.4, 1.25, -0.2],
    interactionRadiusMeters: 2.2,
    facing: facing([1, 0, 0]),
    target: {
      kind: "puzzle",
      puzzleId: "puzzle_11_1907_camera_obscura_alignment",
    },
  },
  {
    // The south viewing rail, where Ada stands to read the table.
    hotspotId: "hotspot_5b2_camera_obscura_dialogue",
    position: [0.0, 0.99, 1.645],
    markerPosition: [0.0, 0.99, 1.645],
    interactionRadiusMeters: 2.2,
    facing: facing([0, 0, 1]),
    target: {
      kind: "dialogue",
      treeId: "act3_1907_camera_obscura_tower",
    },
  },
  {
    // The blurred picture before the lens is focused (Cliff1907ObscuraBlurred).
    hotspotId: "hotspot_1907_concave_projection_table",
    position: [-0.2, 1.01, 1.1],
    markerPosition: [-0.2, 1.01, 1.1],
    interactionRadiusMeters: 2.0,
    target: {
      kind: "bark",
      barkId: "bark_act3_1907_obscura_concave_table",
    },
    condition: {
      forbiddenFlags: ["solved_puzzle_11_1907_camera_obscura"],
    },
  },
  {
    // The brass crank wheel on the table's east rim.
    hotspotId: "hotspot_1907_turret_mirror_crank",
    position: [1.555, 1.065, 0.0],
    markerPosition: [1.555, 1.065, 0.0],
    interactionRadiusMeters: 1.9,
    facing: facing([1, 0, 0]),
    target: {
      kind: "bark",
      barkId: "bark_act3_1907_obscura_periscope_wheel",
    },
  },
  {
    // The cutter's flash spot in the focused picture (Puzzle 11).
    hotspotId: "hotspot_1907_projected_cutter_horizon",
    position: [CUTTER_FLASH_SPOT.centre[0], 1.02, CUTTER_FLASH_SPOT.centre[2]],
    markerPosition: [CUTTER_FLASH_SPOT.centre[0], 1.02, CUTTER_FLASH_SPOT.centre[2]],
    interactionRadiusMeters: 2.1,
    target: {
      kind: "bark",
      barkId: "bark_act3_1907_obscura_seal_rocks_projection",
    },
    condition: {
      requiredFlags: ["solved_puzzle_11_1907_camera_obscura"],
    },
    requiredNodeIds: [PUZZLE_11_NODE],
  },
  {
    // The latched brass niche doors (Cliff1907NicheDoorClosed), until the mirror locks on the cutter.
    hotspotId: "hotspot_1907_periscope_ring_niche",
    position: [0.0, 1.35, -1.39],
    markerPosition: [0.0, 1.35, -1.39],
    // Reached from beside the table (its collider is a 3.2 m square around the rail).
    interactionRadiusMeters: 2.2,
    facing: facing([0, 0, 1]),
    target: {
      kind: "bark",
      barkId: "bark_act3_1907_obscura_azimuth_niche_locked",
    },
    condition: {
      forbiddenFlags: ["solved_puzzle_11_1907_camera_obscura"],
    },
  },
  {
    // The closed blackout shutter's inner face.
    hotspotId: "hotspot_1907_turret_blackout_shutter",
    position: [-4.63, 1.55, -0.4],
    markerPosition: [-4.63, 1.55, -0.4],
    interactionRadiusMeters: 2.1,
    facing: facing([1, 0, 0]),
    target: {
      kind: "bark",
      barkId: "bark_act3_1907_obscura_stained_glass_gale",
    },
  },
  {
    hotspotId: "hotspot_1907_ada_engineering_ledger",
    ...cliff1907FindAnchor("cliff1907_sketchbook"),
    target: { kind: "exhibit", id: "cliff1907_sketchbook" },
  },
  {
    hotspotId: "hotspot_5b2_to_ocean_parlor_stair",
    position: [0.0, 0.85, 4.35],
    interactionRadiusMeters: 2.2,
    target: {
      kind: "transition",
      targetZoneId: "zone_5b1_1907_ocean_parlor",
    },
  },
];

/** The Sea-Cliff Ring on the niche floor: a heavy gold-and-brass azimuth collar, a flat washer 12.4 cm across. */
export function seaCliffRingParts(): MergePart[] {
  const profile = [[0.032, 0], [0.062, 0], [0.062, 0.012], [0.032, 0.012], [0.032, 0]] as const;
  return [{ geometry: new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 20), position: SEA_CLIFF_RING_SEAT }];
}

/** The revolving periscope hood under the glb collar, and the ring while it waits in the niche: one brass batch. */
function periscopeBrass(ring: boolean): THREE.BufferGeometry {
  const hood: MergePart = { geometry: new THREE.CylinderGeometry(0.42, 0.52, 1.25, 18), position: [0, 3.3, 0] };
  return mergeWorldUvParts(ring ? [hood, ...seaCliffRingParts()] : [hood]);
}

const RING_GATE = CLIFF_1907_FINDS.item_1907_sea_cliff_ring.gate;
const FLASH_SEGMENTS = 20;
/** The meniscus lens seated in the periscope's Slot B, under the hood (Puzzle 11 consumes the lens). */
const PERISCOPE_LENS = { position: [0, 2.63, 0] as const, radius: 0.34, height: 0.12, segments: 18 } as const;

/**
 * Story-reactive camera obscura props (zone-local metres). The table picture is the glb's two story
 * nodes (blurred before Puzzle 11, sharp after); the painted grid card lies on the sharp one. After
 * Puzzle 11 the cutter's flash spot pulses in the sharp picture's hole (2.5 mm above the grid card)
 * and the meniscus lens sits in the periscope's Slot B; the Sea-Cliff Ring waits on the niche floor
 * until taken. Mounted by the legacy `Scene` above and, in the 1907 Cliff House level, by `LevelScene`.
 */
export function Zone5b2CameraObscuraProps({ graphicsTier }: ZoneSceneProps): JSX.Element {
  const semaphorePulseRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const focused = useGameStore((state) => storyGateOpen(state.progress, AFTER_P11));
  const ring = useGameStore((state) => storyGateOpen(state.progress, RING_GATE));
  const brass = useMemo(() => periscopeBrass(ring), [ring]);
  useEffect(() => () => brass.dispose(), [brass]);

  useFrame(({ clock }) => {
    if (semaphorePulseRef.current) {
      // The cutter's bull's-eye lantern, shuttered in flash groups.
      semaphorePulseRef.current.emissiveIntensity = Math.sin(clock.getElapsedTime() * 5.2) > 0.35 ? 1.8 : 0.25;
    }
  });

  return (
    <group name="zone_5b2_1907_camera_obscura_props">
      {focused ? (
        <mesh name="cutter-flash-spot" position={[CUTTER_FLASH_SPOT.centre[0], CUTTER_FLASH_SPOT.centre[1], CUTTER_FLASH_SPOT.centre[2]]}
          rotation={[-Math.PI * 0.5, 0, 0]}>
          <circleGeometry args={[CUTTER_FLASH_SPOT.radius, FLASH_SEGMENTS]} />
          <meshStandardMaterial ref={semaphorePulseRef} color="#fff2b2" emissive="#ffd269" emissiveIntensity={1.2} />
        </mesh>
      ) : null}
      <mesh name="revolving-periscope-assembly" geometry={brass}>
        <Pbr kind="brass" color="#c4943d" />
      </mesh>
      {focused ? (
        <mesh name="periscope-meniscus-lens" position={[...PERISCOPE_LENS.position]}>
          <cylinderGeometry args={[PERISCOPE_LENS.radius, PERISCOPE_LENS.radius, PERISCOPE_LENS.height, PERISCOPE_LENS.segments]} />
          <meshStandardMaterial color="#a3e0ff" transparent opacity={0.65} roughness={0.1} metalness={0.2} />
        </mesh>
      ) : null}
      <Cliff1907FindCards zone="5b2" graphicsTier={graphicsTier} />
    </group>
  );
}

/** Worst case (focused, ring still in the niche): flash spot, brass batch, lens, plus the cards. */
function cameraObscuraPropsGpu(): ZoneGpuDescriptor {
  const brass = periscopeBrass(true);
  const lens = new THREE.CylinderGeometry(PERISCOPE_LENS.radius, PERISCOPE_LENS.radius, PERISCOPE_LENS.height, PERISCOPE_LENS.segments);
  const triangles = FLASH_SEGMENTS + trianglesOf(brass) + trianglesOf(lens);
  brass.dispose();
  lens.dispose();
  return addGpu(flatGpu(triangles, 3), cliff1907CardsGpu("5b2"));
}

export const zone5b2CameraObscuraPropsGpu: ZoneGpuDescriptor = cameraObscuraPropsGpu();

export const zone_5b2_1907_camera_obscura: ZoneSceneParts<"zone_5b2_1907_camera_obscura"> = {
  zoneId: "zone_5b2_1907_camera_obscura",
  cameraNodes: zone_5b2_1907_camera_obscura_cameraNodes,
  walkBounds: zone_5b2_1907_camera_obscura_walkBounds,
  hotspots: zone_5b2_1907_camera_obscura_hotspots,
  gpu: zone_5b2_1907_camera_obscura_gpu,
  Props: Zone5b2CameraObscuraProps,
  propsGpu: zone5b2CameraObscuraPropsGpu,
};
