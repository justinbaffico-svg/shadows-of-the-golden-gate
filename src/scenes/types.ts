import type { ComponentType } from "react";
import type { ClueId } from "../contracts/clues.js";
import type { DialogueCondition, DialogueTree } from "../contracts/dialogue.js";
import type { StateFlagId } from "../contracts/flags.js";
import type { EvidenceId } from "../data/examine/evidence.js";
import type { GraphicsTierId } from "../contracts/graphics.js";
import type { ItemId } from "../contracts/items.js";
import type { PuzzleId, SleuthMode } from "../contracts/puzzles.js";
import type { TimeOfDay, ZoneId } from "../contracts/zones.js";
import type { InspectionBark } from "../data/scripts/index.js";
import type { NavigationGeometry } from "../engine/collision/types.js";
import type { ZoneGpuDescriptor } from "./gpu-descriptor.js";

type Vector3Tuple = readonly [x: number, y: number, z: number];
type QuaternionTuple = readonly [x: number, y: number, z: number, w: number];

export interface ZoneSceneProps {
  readonly graphicsTier: GraphicsTierId;
  readonly timeOfDay: TimeOfDay;
  readonly sleuthMode: SleuthMode;
}

export interface CameraNodeTransform {
  readonly nodeId: string;
  readonly position: Vector3Tuple;
  readonly quaternion: QuaternionTuple;
  /** Angular limits in radians relative to the authored orientation. */
  readonly panBounds: {
    readonly yaw: readonly [min: number, max: number];
    readonly pitch: readonly [min: number, max: number];
  };
  readonly neighbors: Readonly<Partial<Record<"north" | "east" | "south" | "west", string>>>;
}

interface WalkBox {
  readonly min: Vector3Tuple;
  readonly max: Vector3Tuple;
}

export interface WalkBoundsDefinition {
  readonly spawn: Vector3Tuple;
  /** Walkable floor regions and solid obstacle colliders in zone-local meters. */
  readonly floors: readonly WalkBox[];
  readonly obstacles: readonly WalkBox[];
}

type HotspotTarget =
  | { readonly kind: "exhibit"; readonly id: EvidenceId; readonly recordsFlag?: StateFlagId }
  | { readonly kind: "clue"; readonly clueId: ClueId }
  | { readonly kind: "item"; readonly itemId: ItemId }
  | { readonly kind: "puzzle"; readonly puzzleId: PuzzleId }
  | { readonly kind: "dialogue"; readonly treeId: DialogueTree["treeId"] }
  | { readonly kind: "bark"; readonly barkId: InspectionBark["barkId"] }
  | { readonly kind: "transition"; readonly targetZoneId: ZoneId };

/**
 * When something in the world is part of the story: the same three fields a hotspot uses.
 * A painted card, a story-state glb node and the hotspot on it share one gate so nothing is
 * visible or clickable before the story reveals it.
 */
export interface StoryGate {
  readonly condition?: DialogueCondition;
  readonly retireWhen?: readonly DialogueCondition[];
  readonly requiredNodeIds?: readonly string[];
  /** Gone for good once this item has been picked up (even if it later leaves the inventory). */
  readonly untilAcquired?: ItemId;
}

export interface HotspotAnchor3D {
  readonly hotspotId: string;
  readonly position: Vector3Tuple;
  /** Optional visual aim point when the interaction anchor sits outside a prop's collision box. */
  readonly markerPosition?: Vector3Tuple;
  readonly interactionRadiusMeters: number;
  readonly target: HotspotTarget;
  readonly condition?: DialogueCondition;
  /**
   * The hotspot goes away once ANY of these conditions holds (it has been superseded by, or has
   * fully been used up by, another point of interest). Nothing is deleted: the target, its text
   * and its grants stay in the data, and `condition` still decides when it first appears.
   */
  readonly retireWhen?: readonly DialogueCondition[];
  /**
   * Story-DAG beats that must be complete before the hotspot appears, for prerequisites that
   * no flag, item or clue records (a phone call whose beat has no outcome, for example).
   */
  readonly requiredNodeIds?: readonly string[];
  /**
   * Directional hotspot: it only highlights and responds while the player's eye is on the
   * object's front side. `normal` points out of the object's face, in the same zone-local
   * frame as `position` (only its horizontal part counts). The eye must lie within
   * `halfAngleDeg` (default 70) of that direction, measured from the hotspot position.
   * Hotspots without `facing` still get the global line-of-sight check, so one hidden behind
   * a wall or the object's own back is never clickable.
   */
  readonly facing?: { readonly normal: Vector3Tuple; readonly halfAngleDeg?: number };
}

/**
 * Present only on a zone hosted by a continuous level (src/levels, Phase 2 spec). Legacy zones
 * leave it undefined and keep deriving navigation from `walkBounds` exactly as before.
 */
export interface ZoneLevelBinding {
  readonly levelId: string;
  /** The whole level's navigation (all doors in their initial state), in level space. */
  readonly navigation: NavigationGeometry;
  /** Spawn facing (yaw about +Y, 0 = -Z). */
  readonly spawnYawRad: number;
}

export interface ZoneSceneModule<Id extends ZoneId = ZoneId> {
  readonly zoneId: Id;
  readonly Scene: ComponentType<ZoneSceneProps>;
  readonly cameraNodes: readonly CameraNodeTransform[];
  readonly walkBounds: WalkBoundsDefinition;
  readonly hotspots: readonly HotspotAnchor3D[];
  readonly gpu: ZoneGpuDescriptor;
  /** Story-reactive props only (no shell / static furniture); mounted by a hosting level. */
  readonly Props?: ComponentType<ZoneSceneProps>;
  /** GPU cost of `Props` alone, added to the level's chunk stats when the zone is hosted. */
  readonly propsGpu?: ZoneGpuDescriptor;
  readonly level?: ZoneLevelBinding;
}

/**
 * What a zone file authors: metadata plus its reactive `Props`, no room. The procedural `Scene`
 * lives in the sibling `*.legacy.tsx`, which the production graph never imports.
 */
export type ZoneSceneParts<Id extends ZoneId = ZoneId> = Omit<ZoneSceneModule<Id>, "Scene">;

/** `ZoneSceneRegistration` before level adoption. */
export type ZonePartsRegistration = {
  readonly [Id in ZoneId]: ZoneSceneParts<Id> | null;
};

/** Every canonical zone has a slot. A null slot is pending scene authoring. */
export type ZoneSceneRegistration = {
  readonly [Id in ZoneId]: ZoneSceneModule<Id> | null;
};
