import type { ComponentType } from "react";
import type { CameraNodeTransform, ZoneSceneProps } from "../scenes/types.js";
import { levelZoneGpu } from "./chunks.js";
import { levelNavigation } from "./navigation.js";
import { localQuaternionToLevel, localToLevel, rotateQuarter } from "./space.js";
import type { ZoneGraphicsBudget } from "../contracts/graphics.js";
import type {
  AdoptedLevel,
  LevelAtmosphere,
  LevelVisibilityConfig,
  LevelDoor,
  LevelHotspot,
  LevelMarkers,
  LevelZoneModule,
  LevelZoneParts,
} from "./types.js";

/**
 * `adoptLevel(markers, legacyModules)` (spec §5): pure. Returns one level-space module per
 * hosted zone. IDs, targets, conditions, neighbours and pan bounds are carried over untouched;
 * only positions and orientations move (marker override, else the zone origin transform).
 */

export interface AdoptLevelOptions {
  /**
   * The level's shared scene component (one instance per level so a same-level zone change
   * never remounts it). Defaults to a component that renders nothing, which keeps adoption
   * importable in Node (tests, verifiers).
   */
  readonly Scene?: ComponentType<ZoneSceneProps>;
  readonly visibility?: LevelVisibilityConfig;
  readonly atmosphere?: LevelAtmosphere;
  /** Canonical budget per hosted zone (caps the declared light pool). */
  readonly budgetFor?: (zoneId: string) => ZoneGraphicsBudget | undefined;
}

const EmptyScene: ComponentType<ZoneSceneProps> = () => null;

/**
 * The door that drives a legacy transition hotspot of `zoneId` targeting `targetZoneId`: the
 * door naming the hotspot, else the door joining that zone pair (either direction). A door
 * carries one `transitionHotspotId`; the reverse transition shares it through the pair.
 */
export function doorForTransition<Z extends string>(
  doors: readonly LevelDoor<Z>[],
  hotspotId: string,
  zoneId: Z,
  targetZoneId: Z,
): LevelDoor<Z> | undefined {
  const joins = (door: LevelDoor<Z>) =>
    (door.fromZoneId === zoneId && door.toZoneId === targetZoneId)
    || (door.fromZoneId === targetZoneId && door.toZoneId === zoneId);
  return (
    doors.find((door) => door.transitionHotspotId === hotspotId)
    ?? doors.find((door) => door.transitionHotspotId === undefined && joins(door))
    ?? doors.find(joins)
  );
}

export function adoptLevel<Z extends string>(
  markers: LevelMarkers<Z>,
  legacyModules: Readonly<Record<Z, LevelZoneParts<Z>>> | Readonly<Partial<Record<Z, LevelZoneParts<Z>>>>,
  options: AdoptLevelOptions = {},
): AdoptedLevel<Z> {
  const Scene = options.Scene ?? EmptyScene;
  const hosted = new Set<Z>(markers.zones.map((zone) => zone.zoneId));
  const modules = {} as Record<Z, LevelZoneModule<Z>>;
  const legacy = {} as Record<Z, LevelZoneParts<Z>>;
  const doorByHotspot: Record<string, string> = {};
  const highlightNodes: Record<string, readonly string[]> = {};
  const hotspotZone: Record<string, Z> = {};
  const visibility = options.visibility ?? {};

  for (const zone of markers.zones) {
    const source = (legacyModules as Partial<Record<Z, LevelZoneParts<Z>>>)[zone.zoneId];
    if (!source) throw new Error(`${markers.levelId}: hosted zone "${zone.zoneId}" has no legacy module.`);
    if (source.zoneId !== zone.zoneId) {
      throw new Error(`${markers.levelId}: legacy module for "${zone.zoneId}" reports zoneId "${source.zoneId}".`);
    }
    legacy[zone.zoneId] = source;
    const origin = zone.origin;

    const hotspotOverrides = new Map(
      markers.hotspots.filter((entry) => entry.zoneId === zone.zoneId).map((entry) => [entry.hotspotId, entry]),
    );
    const hotspots: LevelHotspot<Z>[] = source.hotspots.map((hotspot) => {
      const override = hotspotOverrides.get(hotspot.hotspotId);
      if (override?.highlightNodes?.length) highlightNodes[hotspot.hotspotId] = [...override.highlightNodes];
      if (hotspot.target.kind === "transition" && hosted.has(hotspot.target.targetZoneId)) {
        const door = doorForTransition(markers.doors, hotspot.hotspotId, zone.zoneId, hotspot.target.targetZoneId);
        if (door) {
          doorByHotspot[hotspot.hotspotId] = door.doorId;
          hotspotZone[hotspot.hotspotId] = zone.zoneId;
        }
      }
      return {
        ...hotspot,
        position: override ? [...override.position] : localToLevel(origin, hotspot.position),
        ...(hotspot.markerPosition ? { markerPosition: localToLevel(origin, hotspot.markerPosition) } : {}),
        ...(hotspot.facing
          ? { facing: { ...hotspot.facing, normal: rotateQuarter(hotspot.facing.normal, origin.yawQuarterTurns) } }
          : {}),
        interactionRadiusMeters: override?.interactionRadiusMeters ?? hotspot.interactionRadiusMeters,
      };
    });

    const cameraOverrides = new Map(
      markers.cameraNodes.filter((entry) => entry.zoneId === zone.zoneId).map((entry) => [entry.nodeId, entry]),
    );
    const cameraNodes: CameraNodeTransform[] = source.cameraNodes.map((node) => {
      const override = cameraOverrides.get(node.nodeId);
      return {
        ...node,
        position: override ? [...override.position] : localToLevel(origin, node.position),
        quaternion: override ? [...override.quaternion] : localQuaternionToLevel(origin, node.quaternion),
      };
    });

    const navigation = levelNavigation(markers, zone.spawn.position);
    modules[zone.zoneId] = {
      zoneId: zone.zoneId,
      Scene,
      cameraNodes,
      walkBounds: navigation.bounds,
      hotspots,
      gpu: levelZoneGpu(markers, zone.zoneId, source.propsGpu, {
        config: visibility,
        ...(options.atmosphere ? { atmosphere: options.atmosphere } : {}),
        ...(options.budgetFor?.(zone.zoneId) ? { budget: options.budgetFor(zone.zoneId)! } : {}),
      }),
      ...(source.Props ? { Props: source.Props } : {}),
      ...(source.propsGpu ? { propsGpu: source.propsGpu } : {}),
      level: { levelId: markers.levelId, navigation: navigation.geometry, spawnYawRad: zone.spawn.yawRad },
    };
  }

  return {
    levelId: markers.levelId,
    markers,
    zoneIds: markers.zones.map((zone) => zone.zoneId),
    modules,
    legacy,
    doorByHotspot,
    highlightNodes,
    hotspotZone,
    visibility,
  };
}
