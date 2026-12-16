import type { ComponentType } from "react";
import type { GraphicsTierId } from "../contracts/graphics.js";
import type { ColorGradeName } from "../engine/graphics/post/post-config.js";
import type { ZoneGpuDescriptor } from "../scenes/gpu-descriptor.js";
import type { StoryGate } from "../scenes/types.js";
import type { BayView } from "../scenes/shared/bay-bridge.js";
import type { BackdropPresetName } from "../scenes/shared/backdrop.js";
import type { EnvironmentPresetName } from "../scenes/shared/environment.js";
import type { SkyPresetName } from "../scenes/shared/sky.js";
import type {
  CameraNodeTransform,
  HotspotAnchor3D,
  WalkBoundsDefinition,
  ZoneLevelBinding,
  ZoneSceneProps,
} from "../scenes/types.js";

/**
 * Continuous-level types (docs/specs/phase2-level-pipeline.md §4, schema v1.1).
 *
 * Everything is generic over the zone id type `Z`. Canonical levels use `ZoneId`; the Phase 2
 * fixture and unit tests use synthetic ids (`zone_fixture_a`) without widening the canonical
 * `ZoneId` contract. Every number is already in three.js space (metres, radians, +Y up).
 */

export type Vec3 = readonly [x: number, y: number, z: number];
export type Quat = readonly [x: number, y: number, z: number, w: number];
export type TierId = GraphicsTierId;

export interface LevelBox {
  readonly min: Vec3;
  readonly max: Vec3;
}

export type YawQuarterTurns = 0 | 1 | 2 | 3;

export interface LevelZoneMarker<Z extends string = string> {
  readonly zoneId: Z;
  readonly origin: { readonly position: Vec3; readonly yawQuarterTurns: YawQuarterTurns };
  readonly volumes: readonly LevelBox[];
  readonly spawn: { readonly position: Vec3; readonly yawRad: number };
}

export interface LevelSupport {
  readonly id: string;
  readonly y: number;
  readonly minXZ: readonly [number, number];
  readonly maxXZ: readonly [number, number];
}

export interface LevelSolid extends LevelBox {
  readonly id: string;
}

export type DoorMotion =
  | { readonly kind: "hinge"; readonly openYawRad: number }
  | { readonly kind: "slide"; readonly offset: Vec3 };

export interface LevelDoor<Z extends string = string> {
  readonly doorId: string;
  readonly nodeName: string;
  readonly solidId: string;
  readonly motion: DoorMotion;
  readonly fromZoneId: Z;
  readonly toZoneId: Z;
  readonly transitionHotspotId?: string;
  readonly startsOpen?: boolean;
}

export interface LevelHotspotOverride<Z extends string = string> {
  readonly hotspotId: string;
  readonly zoneId: Z;
  readonly position: Vec3;
  readonly interactionRadiusMeters?: number;
  readonly highlightNodes?: readonly string[];
}

export interface LevelCameraOverride<Z extends string = string> {
  readonly zoneId: Z;
  readonly nodeId: string;
  readonly position: Vec3;
  readonly quaternion: Quat;
}

export interface LevelLight<Z extends string = string> {
  readonly id: string;
  readonly kind: "point" | "spot";
  readonly position: Vec3;
  readonly target?: Vec3;
  readonly color: string;
  readonly intensity: number;
  readonly distance: number;
  readonly angleRad?: number;
  readonly castShadow: boolean;
  readonly minTier: TierId;
  readonly zoneIds: readonly Z[];
  /**
   * Lamp ground pool (Phase 4c): the light of this lamp painted on the ground at height `y`
   * (level space) out to `radius` metres. Drawn for every lamp of the zone, including the ones
   * the light pool cannot afford to light, so paving reads between lamp posts at night.
   */
  readonly pool?: { readonly y: number; readonly radius: number };
  /** Lit only while the level's lamps are on (night); off in daylight. */
  readonly nightOnly?: boolean;
}

export interface LevelStats {
  readonly triangles: number;
  readonly meshes: number;
}

export type TierStats = Readonly<Record<TierId, LevelStats>>;

export interface LevelChunk<Z extends string = string> {
  readonly chunkId: string;
  readonly nodes: readonly string[];
  readonly visibleFromZones: readonly Z[];
  readonly stats: TierStats;
}

export interface LevelMarkers<Z extends string = string> {
  readonly version: 1;
  readonly levelId: string;
  readonly glb: string;
  readonly zones: readonly LevelZoneMarker<Z>[];
  readonly nav: {
    readonly supports: readonly LevelSupport[];
    readonly stepLinks: readonly (readonly [string, string])[];
    readonly solids: readonly LevelSolid[];
  };
  readonly doors: readonly LevelDoor<Z>[];
  readonly hotspots: readonly LevelHotspotOverride<Z>[];
  readonly cameraNodes: readonly LevelCameraOverride<Z>[];
  readonly lights: readonly LevelLight<Z>[];
  readonly tierNodes: { readonly laptopOnly: readonly string[]; readonly ultraOnly: readonly string[] };
  readonly chunks: readonly LevelChunk<Z>[];
  readonly stats: TierStats;
}

// ---------------------------------------------------------------------------------------
// Zone modules over a generic id
// ---------------------------------------------------------------------------------------

type LegacyTarget = HotspotAnchor3D["target"];

/** `HotspotAnchor3D` whose transition target is any zone id of type `Z`. */
export type LevelHotspotTarget<Z extends string> =
  | Exclude<LegacyTarget, { readonly kind: "transition" }>
  | { readonly kind: "transition"; readonly targetZoneId: Z };

export interface LevelHotspot<Z extends string = string> extends Omit<HotspotAnchor3D, "target"> {
  readonly target: LevelHotspotTarget<Z>;
}

/**
 * The structural shape of a `ZoneSceneModule`, generic over the zone id. A canonical
 * `ZoneSceneModule` is a `LevelZoneModule<ZoneId>`; synthetic test modules use string ids.
 */
export interface LevelZoneModule<Z extends string = string> {
  readonly zoneId: Z;
  readonly Scene: ComponentType<ZoneSceneProps>;
  readonly cameraNodes: readonly CameraNodeTransform[];
  readonly walkBounds: WalkBoundsDefinition;
  readonly hotspots: readonly LevelHotspot<Z>[];
  readonly gpu: ZoneGpuDescriptor;
  /** Story-reactive props of the zone (no shell or static furniture). Mounted by LevelScene. */
  readonly Props?: ComponentType<ZoneSceneProps>;
  /** GPU cost of `Props` alone; added to the level chunk stats for this zone. */
  readonly propsGpu?: ZoneGpuDescriptor;
  /** Set on adopted modules: the hosting level and its full navigation geometry. */
  readonly level?: ZoneLevelBinding;
}

/** A zone module before a room is bound to it: what `adoptLevel` reads. */
export type LevelZoneParts<Z extends string = string> = Omit<LevelZoneModule<Z>, "Scene">;

/** Result of `adoptLevel`: one level-space module per hosted zone plus level-wide indexes. */
export interface AdoptedLevel<Z extends string = string> {
  readonly levelId: string;
  readonly markers: LevelMarkers<Z>;
  readonly zoneIds: readonly Z[];
  readonly modules: Readonly<Record<Z, LevelZoneModule<Z>>>;
  /** Zone-local parts the level was adopted from, for Props and diagnostics. */
  readonly legacy: Readonly<Record<Z, LevelZoneParts<Z>>>;
  /** Legacy transition hotspot id -> door id that now drives it. */
  readonly doorByHotspot: Readonly<Record<string, string>>;
  /** Hotspot id -> glb nodes pulsed while that hotspot is targeted. */
  readonly highlightNodes: Readonly<Record<string, readonly string[]>>;
  /** Transition hotspot id -> the zone it belongs to (door gating uses the player's side). */
  readonly hotspotZone: Readonly<Record<string, Z>>;
  readonly visibility: LevelVisibilityConfig;
}

/** Eye-height band (level-space metres) inside which something is drawn. */
export interface EyeBand {
  readonly minEyeY?: number;
  readonly maxEyeY?: number;
}

/**
 * Per-level visibility and collision tuning (src/levels/registry.ts), independent of markers.
 *  - `chunkEyeBands`: a chunk is drawn only while the eye is in its band
 *    (an upstairs room cannot be seen from the floor below).
 *  - `propsEyeBands`: same for a hosted zone's reactive `Props` (by zone id).
 *  - `doorPeekMeters`: chunks seen from the far side of an OPEN door within this distance are
 *    drawn too, as long as the zone's tier budget still holds (no void through a door).
 *  - `mobileOmitSolids`: solids of Laptop-only decor; dropped from collision on Mobile.
 *  - `shadowCastingChunks`: by zone, the chunks whose meshes cast shadows (others do not).
 *  - `storyNodes`: glb nodes that belong to the story (a desk that opens, a padlock that comes
 *    off, fuses that get picked up). A node is hidden while its gate is closed.
 */
/** A story node's gate; `hiddenWhileMounted` also hides it while that puzzle's live model is mounted. */
export type StoryNodeGate = StoryGate & { readonly hiddenWhileMounted?: string };

export interface LevelVisibilityConfig {
  readonly chunkEyeBands?: Readonly<Record<string, EyeBand>>;
  readonly propsEyeBands?: Readonly<Record<string, EyeBand>>;
  readonly doorPeekMeters?: number;
  readonly mobileOmitSolids?: readonly string[];
  readonly shadowCastingChunks?: Readonly<Record<string, readonly string[]>>;
  readonly storyNodes?: Readonly<Record<string, StoryNodeGate>>;
}

/**
 * The parts of a look that can change with the time of day or the zone the player stands in
 * (see `resolveAtmosphere` in atmosphere.ts for the precedence).
 */
export interface AtmosphereLook {
  readonly environmentIntensity?: number;
  readonly fog?: { readonly color: string; readonly density: number };
  readonly ambient?: { readonly color: string; readonly intensity: number };
  readonly hemisphere?: { readonly sky: string; readonly ground: string; readonly intensity: number };
  /**
   * Soft directional key light (overcast sun by day, moon by night). Never casts shadows; it
   * exists so rock, trees and facades get form shading that flat ambient cannot give.
   * `direction` is the way the light travels in level space (three.js axes); omitted, it keeps
   * the direction already in force. Enclosed zones set intensity 0.
   */
  readonly key?: { readonly color: string; readonly intensity: number; readonly direction?: readonly [number, number, number] };
  /** 0 = lamps off, 1 = full lamp light, ground pools and lit windows. Day defaults to 0, night to 1. */
  readonly lampGlow?: number;
}

/** A zone's own look: day values (which also hold at night) plus optional night values. */
export interface ZoneAtmosphere extends AtmosphereLook {
  readonly night?: AtmosphereLook;
}

/** Per-level look, independent of the markers (src/levels/registry.ts). */
export interface LevelAtmosphere {
  readonly environmentPreset: EnvironmentPresetName;
  readonly environmentIntensity?: number;
  readonly fog: { readonly color: string; readonly density: number };
  readonly ambient: { readonly color: string; readonly intensity: number };
  readonly hemisphere: { readonly sky: string; readonly ground: string; readonly intensity: number };
  readonly key?: AtmosphereLook["key"];
  readonly lampGlow?: number;
  /** Night overrides (any timeOfDay other than "day"). */
  readonly night?: AtmosphereLook;
  /**
   * Per-zone overrides for zones that are not lit like the level's outdoors: caves, cellars,
   * vaults, bunkers. Blended over about half a second when the player changes zone.
   */
  readonly zones?: Readonly<Record<string, ZoneAtmosphere>>;
  /** Sky dome and distant backdrop, drawn only while an exterior chunk is visible. */
  readonly exterior?: {
    readonly chunkIds: readonly string[];
    /** `"timeOfDay"` picks foggy day / night from the game clock. */
    readonly skyPreset?: SkyPresetName | "timeOfDay";
    readonly backdropPreset?: BackdropPresetName;
    readonly backdropRotationY?: number;
    /**
     * Animated bay water drawn with the sky (shared `WaterSurface`, day/night preset from the game
     * clock): a horizontal plane at level-space height `y`, `size` metres [x, z] centred on `center` [x, z].
     */
    readonly water?: {
      readonly bayView?: BayView;
      readonly y: number;
      readonly center?: readonly [number, number];
      readonly size?: readonly [number, number];
    };
  };
  readonly colorGrade: ColorGradeName;
}

export interface LevelDefinition<Z extends string = string> {
  readonly levelId: string;
  readonly markers: LevelMarkers<Z>;
  readonly atmosphere: LevelAtmosphere;
  readonly visibility?: LevelVisibilityConfig;
}
