import type { ZoneGpuDescriptor } from "../scenes/gpu-descriptor.js";
import type { CameraNodeTransform } from "../scenes/types.js";
import { adoptLevel } from "./adopt.js";
import { level0FixtureAtmosphere } from "./atmospheres/level_0_fixture.js";
import rawFixtureMarkers from "./data/level_0_fixture.markers.json";
import { defineLevel } from "./registry.js";
import { levelToLocal } from "./space.js";
import type {
  AdoptedLevel,
  LevelDefinition,
  LevelHotspot,
  LevelMarkers,
  LevelZoneModule,
  Vec3,
} from "./types.js";

/**
 * The Phase 2 fixture level (`level_0_fixture`) and its two SYNTHETIC legacy modules.
 *
 * The fixture hosts no canonical zone; its placeholder ids `zone_fixture_a` / `zone_fixture_b`
 * stay out of the `ZoneId` contract. The synthetic modules are derived from the markers so
 * they survive a fixture rebuild: zone-local positions are the marker positions taken back
 * through the zone origin, so adoption must reproduce them exactly. Each zone gets one
 * examine hotspot (the marker's highlight target) and one legacy `transition` hotspot at the
 * door, which adoption maps onto the hinged door.
 */

export const FIXTURE_LEVEL_ID = "level_0_fixture";
export const FIXTURE_ZONE_A = "zone_fixture_a";
export const FIXTURE_ZONE_B = "zone_fixture_b";
export type FixtureZoneId = typeof FIXTURE_ZONE_A | typeof FIXTURE_ZONE_B;

export function fixtureDefinition(raw: unknown = rawFixtureMarkers): LevelDefinition<FixtureZoneId> {
  return defineLevel<FixtureZoneId>(raw, level0FixtureAtmosphere);
}

const EMPTY_TIER = {
  pointLights: [],
  nonInstancedTriangles: 0,
  nonInstancedDrawCalls: 0,
  instancedMeshes: [],
  shadowCasterCount: 0,
  shadowPassTrianglesPerLight: 0,
} as const;

export const EMPTY_GPU: ZoneGpuDescriptor = {
  mobile: { ...EMPTY_TIER, pointLights: [], instancedMeshes: [] },
  laptop: { ...EMPTY_TIER, pointLights: [], instancedMeshes: [] },
  ultra: { ...EMPTY_TIER, pointLights: [], instancedMeshes: [] },
};

/** Hotspot id of the synthetic legacy transition from `zoneId` through the door. */
export function fixtureTransitionHotspotId(zoneId: FixtureZoneId): string {
  return zoneId === FIXTURE_ZONE_A ? "fixture_a_to_b" : "fixture_b_to_a";
}

function boxCentre(box: { readonly min: Vec3; readonly max: Vec3 }): Vec3 {
  return [(box.min[0] + box.max[0]) / 2, (box.min[1] + box.max[1]) / 2, (box.min[2] + box.max[2]) / 2];
}

export function createFixtureLegacyModules(
  markers: LevelMarkers<FixtureZoneId>,
): Record<FixtureZoneId, LevelZoneModule<FixtureZoneId>> {
  const door = markers.doors[0];
  const doorSolid = door ? markers.nav.solids.find((solid) => solid.id === door.solidId) : undefined;
  const out = {} as Record<FixtureZoneId, LevelZoneModule<FixtureZoneId>>;
  for (const zone of markers.zones) {
    const zoneId = zone.zoneId;
    const other: FixtureZoneId = zoneId === FIXTURE_ZONE_A ? FIXTURE_ZONE_B : FIXTURE_ZONE_A;
    const toLocal = (p: Vec3) => levelToLocal(zone.origin, p);

    const hotspots: LevelHotspot<FixtureZoneId>[] = markers.hotspots
      .filter((entry) => entry.zoneId === zoneId)
      .map((entry) => ({
        hotspotId: entry.hotspotId,
        // Deliberately offset: the marker override must win over the origin transform.
        position: toLocal([entry.position[0] + 0.5, entry.position[1], entry.position[2]]),
        interactionRadiusMeters: 1.2,
        target: { kind: "bark", barkId: `${entry.hotspotId}_bark` },
      }));
    if (doorSolid) {
      hotspots.push({
        hotspotId: fixtureTransitionHotspotId(zoneId),
        position: toLocal(boxCentre(doorSolid)),
        interactionRadiusMeters: 1.6,
        target: { kind: "transition", targetZoneId: other },
      });
    }

    const eyeAboveSpawn: Vec3 = [zone.spawn.position[0], zone.spawn.position[1] + 1.62, zone.spawn.position[2]];
    const cameraNodes: CameraNodeTransform[] = markers.cameraNodes
      .filter((entry) => entry.zoneId === zoneId)
      .map((entry) => ({
        nodeId: entry.nodeId,
        // Legacy shot at the spawn eye; the marker override supplies the real level pose.
        position: toLocal(eyeAboveSpawn),
        quaternion: [0, 0, 0, 1],
        panBounds: { yaw: [-1.2, 1.2], pitch: [-0.5, 0.4] },
        neighbors: {},
      }));

    const volume = zone.volumes[0]!;
    const lo = toLocal(volume.min);
    const hi = toLocal(volume.max);
    out[zoneId] = {
      zoneId,
      Scene: () => null,
      cameraNodes,
      walkBounds: {
        spawn: toLocal(zone.spawn.position),
        floors: [
          {
            min: [Math.min(lo[0], hi[0]), 0, Math.min(lo[2], hi[2])],
            max: [Math.max(lo[0], hi[0]), 0.2, Math.max(lo[2], hi[2])],
          },
        ],
        obstacles: [],
      },
      hotspots,
      gpu: EMPTY_GPU,
    };
  }
  return out;
}

/** Adopt the fixture against its synthetic modules (no scene; for tests and verifiers). */
export function adoptFixture(raw: unknown = rawFixtureMarkers): AdoptedLevel<FixtureZoneId> {
  const definition = fixtureDefinition(raw);
  return adoptLevel(definition.markers, createFixtureLegacyModules(definition.markers));
}
