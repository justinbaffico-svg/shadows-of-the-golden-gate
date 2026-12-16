import { findAnchor, FindCards, findCardsGpu } from "./FindCards.js";
import { MergedMesh, countTriangles, cylinder, torus } from "./merged-props.js";
import { Pbr } from "../shared/materials.js";
import { CLOCK_DIAL_TRIANGLES, ClockDial } from "./ClockDial.js";
import { ForensicTabletDock, TABLET_DRAW_CALLS, TABLET_TRIANGLES } from "./ForensicTabletDock.js";
import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { CameraNodeTransform, HotspotAnchor3D, WalkBoundsDefinition, ZoneSceneParts, ZoneSceneProps } from "../types.js";
import { buildVictorianPointLightPool, eulerToQuaternion } from "./kit.js";

const ZONE_ID = "zone_1c_guest_bedroom" as const;

const BEDROOM_INSTANCED_MESHES = [
  {
    meshId: "Four-poster turned bedposts",
    instanceCount: 16,
    trianglesPerInstance: 24,
    drawCalls: 1,
  },
  {
    meshId: "Wainscot wall panels",
    instanceCount: 32,
    trianglesPerInstance: 12,
    drawCalls: 1,
  },
] as const;

const BEDROOM_LIGHT_POOL = buildVictorianPointLightPool(ZONE_ID, 6);

/** The legacy LiDAR screen (one 12-triangle box) became the tablet dock. */
const TABLET_EXTRA_TRIANGLES = TABLET_TRIANGLES - 12;
const TABLET_EXTRA_DRAW_CALLS = TABLET_DRAW_CALLS - 1;
function brassClockCase() {
  const parts = [cylinder(.11, .11, .09, 24, [0, 0, 0], [Math.PI / 2, 0, 0])];
  for (const side of [-1, 1]) {
    parts.push(cylinder(.016, .012, .039, 8, [side * .070, .088, 0], [0, 0, -side * .42]));
    parts.push(cylinder(.019, .054, .038, 12, [side * .082, .115, 0], [0, 0, -side * .42]));
  }
  parts.push(torus(.037, .005, 5, 12, [0, .118, 0], undefined, Math.PI));
  return parts;
}
const ALARM_CLOCK_TRIANGLES = countTriangles(brassClockCase) + CLOCK_DIAL_TRIANGLES;
const ALARM_CLOCK_EXTRA_TRIANGLES = ALARM_CLOCK_TRIANGLES - 48; // Replaces the 12-segment cylinder.

export const zone1cGuestBedroomGpu: ZoneGpuDescriptor = {
  mobile: {
    pointLights: BEDROOM_LIGHT_POOL.slice(0, 2),
    nonInstancedTriangles: 3_644 + TABLET_EXTRA_TRIANGLES + ALARM_CLOCK_EXTRA_TRIANGLES,
    nonInstancedDrawCalls: 22 + TABLET_EXTRA_DRAW_CALLS,
    instancedMeshes: [...BEDROOM_INSTANCED_MESHES],
    shadowCasterCount: 0,
    shadowPassTrianglesPerLight: 0,
  },
  laptop: {
    pointLights: BEDROOM_LIGHT_POOL.slice(0, 4),
    nonInstancedTriangles: 7_348 + TABLET_EXTRA_TRIANGLES + ALARM_CLOCK_EXTRA_TRIANGLES,
    nonInstancedDrawCalls: 29 + TABLET_EXTRA_DRAW_CALLS,
    instancedMeshes: [...BEDROOM_INSTANCED_MESHES],
    shadowCasterCount: 1,
    shadowPassTrianglesPerLight: 8884,
  },
  ultra: {
    pointLights: BEDROOM_LIGHT_POOL.slice(0, 6),
    nonInstancedTriangles: 11_300 + TABLET_EXTRA_TRIANGLES + ALARM_CLOCK_EXTRA_TRIANGLES,
    nonInstancedDrawCalls: 35 + TABLET_EXTRA_DRAW_CALLS,
    instancedMeshes: [...BEDROOM_INSTANCED_MESHES],
    shadowCasterCount: 2,
    shadowPassTrianglesPerLight: 17828,
  },
};

export const zone1cGuestBedroomCameraNodes: readonly CameraNodeTransform[] = [
  {
    nodeId: "bedroom_door_entry",
    position: [0.0, 1.65, 2.7],
    quaternion: eulerToQuaternion(0.0, 0.0, 0),
    panBounds: { yaw: [-0.95, 0.95], pitch: [-0.4, 0.35] },
    neighbors: {
      north: "bedroom_center_rug",
      west: "bedroom_four_poster_bed",
      east: "bedroom_forensics_workbench",
    },
  },
  {
    nodeId: "bedroom_center_rug",
    position: [0.0, 1.65, 0.3],
    quaternion: eulerToQuaternion(-0.06, 0.0, 0),
    panBounds: { yaw: [-1.45, 1.45], pitch: [-0.45, 0.4] },
    neighbors: {
      north: "bedroom_alarm_nightstand",
      south: "bedroom_door_entry",
      west: "bedroom_four_poster_bed",
      east: "bedroom_forensics_workbench",
    },
  },
  {
    nodeId: "bedroom_four_poster_bed",
    position: [-1.35, 1.6, 0.45],
    quaternion: eulerToQuaternion(-0.1, 0.65, 0),
    panBounds: { yaw: [-0.95, 0.95], pitch: [-0.45, 0.35] },
    neighbors: {
      east: "bedroom_center_rug",
      north: "bedroom_alarm_nightstand",
      south: "bedroom_door_entry",
    },
  },
  {
    nodeId: "bedroom_alarm_nightstand",
    position: [-0.45, 1.55, -1.45],
    quaternion: eulerToQuaternion(-0.18, 0.12, 0),
    panBounds: { yaw: [-0.9, 0.9], pitch: [-0.5, 0.3] },
    neighbors: {
      south: "bedroom_center_rug",
      west: "bedroom_four_poster_bed",
      east: "bedroom_side_alley_window",
    },
  },
  {
    nodeId: "bedroom_forensics_workbench",
    position: [1.35, 1.58, -0.55],
    quaternion: eulerToQuaternion(-0.16, -1.25, 0),
    panBounds: { yaw: [-0.95, 0.95], pitch: [-0.5, 0.35] },
    neighbors: {
      west: "bedroom_center_rug",
      north: "bedroom_side_alley_window",
      south: "bedroom_door_entry",
    },
  },
  {
    nodeId: "bedroom_side_alley_window",
    position: [2.2, 1.62, -2.1],
    quaternion: eulerToQuaternion(-0.05, -0.65, 0),
    panBounds: { yaw: [-0.9, 0.9], pitch: [-0.4, 0.4] },
    neighbors: {
      west: "bedroom_alarm_nightstand",
      south: "bedroom_forensics_workbench",
    },
  },
];

export const zone1cGuestBedroomWalkBounds: WalkBoundsDefinition = {
  spawn: [0.0, 0.0, 2.7],
  floors: [
    {
      min: [-3.7, 0.0, -3.4],
      max: [3.7, 0.2, 3.4],
    },
  ],
  obstacles: [
    // Four-poster Victorian Bed
    {
      min: [-3.1, 0.0, -2.6],
      max: [-1.0, 2.1, -0.3],
    },
    // Nightstand & Antique Brass Alarm Clock
    {
      min: [-0.9, 0.0, -2.6],
      max: [-0.2, 0.95, -1.9],
    },
    // Sleuth's Brass-Bound Detective Trunk
    {
      min: [-2.8, 0.0, 0.6],
      max: [-1.4, 0.75, 1.5],
    },
    // Portable LiDAR & Spectrogram Forensics Workbench
    {
      min: [1.5, 0.0, -1.8],
      max: [3.4, 1.15, 0.5],
    },
  ],
};

export const zone1cGuestBedroomHotspots: readonly HotspotAnchor3D[] = [
  // Clues
  {
    hotspotId: "hotspot_1c_clue_lidar_planted_cufflink_proof",
    position: [2.35, 1.05, -0.85],
    interactionRadiusMeters: 1.7,
    target: { kind: "clue", clueId: "clue_lidar_planted_cufflink_proof" },
    condition: { requiredFlags: ["solved_puzzle_20_wayfarer_lidar"] },
  },
  {
    hotspotId: "hotspot_1c_clue_spectrogram_presidio_foghorn_signature",
    position: [2.35, 1.05, -0.15],
    interactionRadiusMeters: 1.7,
    target: { kind: "clue", clueId: "clue_spectrogram_presidio_foghorn_signature" },
    condition: { requiredFlags: ["solved_puzzle_22_deepfake_spectrogram"] },
  },

  // Item
  {
    hotspotId: "hotspot_1c_item_wayfarer_lidar_capture_drive",
    position: [2.25, 0.96, -1.15],
    interactionRadiusMeters: 1.6,
    target: { kind: "item", itemId: "item_wayfarer_lidar_capture_drive" },
    condition: { requiredFlags: ["subpoena_wayfarer_received"] },
  },

  // Diegetic Puzzles
  {
    hotspotId: "hotspot_1c_puzzle_20_wayfarer_lidar_forensics",
    position: [2.4, 1.08, -0.75],
    interactionRadiusMeters: 1.8,
    target: { kind: "puzzle", puzzleId: "puzzle_20_wayfarer_lidar_forensics" },
    condition: { requiredItems: ["item_wayfarer_lidar_capture_drive"] },
  },
  {
    hotspotId: "hotspot_1c_puzzle_22_deepfake_foghorn_spectrogram",
    position: [2.4, 1.08, 0.05],
    interactionRadiusMeters: 1.8,
    target: { kind: "puzzle", puzzleId: "puzzle_22_deepfake_foghorn_spectrogram" },
    condition: { requiredItems: ["item_cloned_voicemail_microcassette"] },
  },

  // Dialogue Trees & Phone Check-Ins
  // The nightstand calls sit on real things: the hospital check-in on Eleanor's St. Mary's card
  // on the blotter, the friend calls on the handset of the cradle phone (glb). The clock keeps
  // its own spot to the right, so a click can never start the wrong call (QA-10). The cousins'
  // Act I call retires when the brothers' Act III call appears, so the handset holds one at a time.
  {
    hotspotId: "hotspot_1c_dialogue_phone_client_hospital_checkin",
    position: [-0.69, 0.86, -2.12],
    markerPosition: [-0.69, 0.86, -2.12],
    facing: { normal: [0, 0, 1], halfAngleDeg: 60 },
    interactionRadiusMeters: 1.7,
    target: { kind: "dialogue", treeId: "phone_client_act1_hospital_checkin" },
    // The beat only counts once the clock is wound (its DAG prerequisite): act1_bedroom_002
    // puts winding the clock first, and an earlier call would not complete the beat.
    requiredNodeIds: ["act1_unlock_guest_bedroom_clock"],
  },
  {
    hotspotId: "hotspot_1c_dialogue_phone_cousins_act1",
    position: [-0.75, 1.04, -2.37],
    markerPosition: [-0.75, 1.04, -2.37],
    facing: { normal: [0, 0, 1], halfAngleDeg: 60 },
    interactionRadiusMeters: 1.7,
    target: { kind: "dialogue", treeId: "phone_cousins_act1_alamo_and_presidio" },
    // The background check on Julian follows the hospital check-in and meeting him (the DAG
    // prerequisites of its beat).
    requiredNodeIds: ["act1_phone_check_on_eleanor", "act1_meet_julian_and_show_cufflink"],
    retireWhen: [{ requiredFlags: ["solved_puzzle_20_wayfarer_lidar"] }],
  },
  {
    hotspotId: "hotspot_1c_dialogue_act3_wayfarer_lidar_breakthrough_call",
    position: [2.2, 1.05, -1.2],
    interactionRadiusMeters: 1.8,
    target: { kind: "dialogue", treeId: "act3_wayfarer_lidar_breakthrough_call" },
    condition: { requiredFlags: ["subpoena_wayfarer_received"] },
  },
  {
    hotspotId: "hotspot_1c_dialogue_act3_wayfarer_lidar_forensics_reveal",
    position: [2.35, 1.08, -0.75],
    interactionRadiusMeters: 1.8,
    target: { kind: "dialogue", treeId: "act3_wayfarer_lidar_forensics_reveal" },
    condition: { requiredFlags: ["solved_puzzle_20_wayfarer_lidar"] },
  },
  {
    hotspotId: "hotspot_1c_dialogue_phone_brothers_act3_4",
    position: [-0.75, 1.04, -2.37],
    markerPosition: [-0.75, 1.04, -2.37],
    facing: { normal: [0, 0, 1], halfAngleDeg: 60 },
    interactionRadiusMeters: 1.7,
    target: { kind: "dialogue", treeId: "phone_brothers_act3_4_syndicate_and_snoop" },
    condition: { requiredFlags: ["solved_puzzle_20_wayfarer_lidar"] },
  },

  // Inspection Barks
  {
    hotspotId: "hotspot_1c_day_night_alarm_clock",
    position: [-0.42, 0.92, -2.25],
    markerPosition: [-0.42, 1.09, -2.19],
    facing: { normal: [0, 0, 1], halfAngleDeg: 60 },
    interactionRadiusMeters: 1.18,
    target: { kind: "bark", barkId: "bark_1c_brass_alarm_clock_unwound" },
    condition: { forbiddenFlags: ["unlocked_alarm_clock_day_night"] },
  },
  {
    hotspotId: "hotspot_1c_day_night_alarm_clock_ready",
    position: [-0.42, 0.92, -2.25],
    markerPosition: [-0.42, 1.09, -2.19],
    facing: { normal: [0, 0, 1], halfAngleDeg: 60 },
    interactionRadiusMeters: 1.18,
    target: { kind: "bark", barkId: "bark_1c_brass_alarm_clock_ready" },
    condition: { requiredFlags: ["unlocked_alarm_clock_day_night"] },
  },
  {
    hotspotId: "hotspot_1c_detective_trunk",
    ...findAnchor("detective_trunk"),
    target: { kind: "exhibit", id: "detective_trunk" },
  },
  {
    hotspotId: "hotspot_1c_forensics_workbench",
    position: [2.32, 0.911, -0.25],
    markerPosition: [2.32, 0.911, -0.25],
    facing: { normal: [-1, 0, 0], halfAngleDeg: 60 },
    interactionRadiusMeters: 1.32,
    target: { kind: "bark", barkId: "bark_1c_forensics_workbench" },
  },
  {
    hotspotId: "hotspot_1c_side_alley_window",
    position: [3.55, 1.55, -2.25],
    interactionRadiusMeters: 1.8,
    target: { kind: "bark", barkId: "bark_1c_side_alley_window" },
  },
  {
    hotspotId: "hotspot_bedroom_alley_window_angle",
    position: [3.55, 1.55, -2.15],
    interactionRadiusMeters: 1.8,
    target: { kind: "bark", barkId: "bark_act3_2026_bedroom_steiner_alley_sightline" },
    condition: { requiredFlags: ["subpoena_wayfarer_received"] },
  },
  {
    hotspotId: "hotspot_forensic_lidar_tablet",
    position: [2.35, 1.06, -0.8],
    interactionRadiusMeters: 1.7,
    target: { kind: "bark", barkId: "bark_act3_2026_bedroom_lidar_drive_status" },
    condition: { requiredFlags: ["solved_puzzle_20_wayfarer_lidar"] },
  },
  {
    hotspotId: "hotspot_1c_spectrogram_workbench",
    position: [2.35, 1.06, 0.0],
    interactionRadiusMeters: 1.7,
    target: { kind: "bark", barkId: "act4_bark_guest_room_spectrogram_rig" },
    condition: { requiredItems: ["item_cloned_voicemail_microcassette"] },
  },

  // Walkable Zone Transitions
  {
    hotspotId: "hotspot_1c_to_1a_parlor",
    position: [-1.2, 1.35, 3.25],
    interactionRadiusMeters: 1.9,
    target: { kind: "transition", targetZoneId: "zone_1a_parlor" },
  },
  {
    hotspotId: "hotspot_1c_to_1b_turret_library",
    position: [1.4, 1.35, 3.25],
    interactionRadiusMeters: 1.9,
    target: { kind: "transition", targetZoneId: "zone_1b_turret_library" },
  },
];

/** The alarm clock stands right of the cradle phone and blotter on the glb nightstand. */
export const NIGHTSTAND_POSITION = [-0.42, 0.42, -2.25] as const;

/**
 * Story-reactive bedroom props (zone-local metres): the brass day/night alarm clock (puzzle
 * prop) and the forensics tablet on its charging dock. Shared by the legacy `Scene` and the
 * Hawthorne House level, where they sit on the glb nightstand (top 0.84 m) and forensics bench
 * (top 0.9 m).
 */
export function Zone1cGuestBedroomProps({ timeOfDay, graphicsTier }: ZoneSceneProps) {
  const isNight = timeOfDay !== "day";
  return (
    <group name="zone_1c_guest_bedroom_props">
      <FindCards zone="1c" graphicsTier={graphicsTier} />
      <group name="bedroom-alarm-clock" position={NIGHTSTAND_POSITION}>
        <group position={[0, .53, 0]}>
          <MergedMesh name="twin-bell-brass-case" build={brassClockCase} castShadow>
            <Pbr kind="brass" color="#c6a463" />
          </MergedMesh>
        </group>
        <ClockDial position={[0, 0.53, 0.05]} radius={0.093} hour={isNight ? 2 : 10} />
      </group>
      <ForensicTabletDock isNight={isNight} />
    </group>
  );
}

const BEDROOM_PROPS_TIER = {
  pointLights: [],
  // Brass alarm clock (24-segment cylinder and painted dial) and the tablet dock.
  nonInstancedTriangles: ALARM_CLOCK_TRIANGLES + TABLET_TRIANGLES,
  nonInstancedDrawCalls: 2 + TABLET_DRAW_CALLS,
  instancedMeshes: [],
  shadowCasterCount: 0,
  shadowPassTrianglesPerLight: 0,
} as const;

export const zone1cGuestBedroomPropsGpu: ZoneGpuDescriptor = findCardsGpu("1c", BEDROOM_PROPS_TIER);

export const zone1cGuestBedroomScene: ZoneSceneParts<"zone_1c_guest_bedroom"> = {
  zoneId: ZONE_ID,
  cameraNodes: zone1cGuestBedroomCameraNodes,
  walkBounds: zone1cGuestBedroomWalkBounds,
  hotspots: zone1cGuestBedroomHotspots,
  gpu: zone1cGuestBedroomGpu,
  Props: Zone1cGuestBedroomProps,
  propsGpu: zone1cGuestBedroomPropsGpu,
};
