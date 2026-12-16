import type { Vector3 } from "three";
import type { WalkBoundsDefinition } from "../../scenes/types.js";

/**
 * Engine-local collision types (docs/specs/step3a-camera-and-capsule-math.md §7).
 *
 * Units: meters, radians, seconds; right-handed, +Y up. Nothing here edits the
 * locked `src/contracts/` or the authored scene coordinates.
 */

/** `WalkBox` is not exported by `src/scenes/types.ts`; obtain it by indexed access. */
export type WalkBox = WalkBoundsDefinition["floors"][number];

export type Result<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly reason: string };

export function ok<T>(value: T): Result<T> {
  return { ok: true, value };
}

export function fail<T = never>(reason: string): Result<T> {
  return { ok: false, reason };
}

export interface CapsuleSpec {
  /** Full standing height H. Physical capsule spans feet.y .. feet.y + H. */
  readonly height: number;
  /** Eye height h above the feet. */
  readonly eyeHeight: number;
  readonly radius: number;
  /** Collision skin s. A grounded body's feet rest at `support.y + skin`. */
  readonly skin: number;
  readonly maxStepHeight: number;
  readonly maxStepDown: number;
}

/** Chosen engine constants (spec §1), not authored measurements. */
export const DEFAULT_CAPSULE: CapsuleSpec = Object.freeze({
  height: 1.8,
  eyeHeight: 1.62,
  radius: 0.25,
  skin: 0.002,
  maxStepHeight: 0.3,
  maxStepDown: 0.3,
});

/** Geometric tolerance ε. */
export const GEOMETRIC_EPSILON = 1e-6;

export interface SupportPatch {
  readonly id: string;
  /** Index into `WalkBoundsDefinition.floors` whose envelope validates this patch. */
  readonly floorIndex: number;
  /** Walkable surface height (feet rest at `y + skin`). */
  readonly y: number;
  readonly minXZ: readonly [number, number];
  readonly maxXZ: readonly [number, number];
}

export interface NavigationGeometry {
  readonly supports: readonly SupportPatch[];
  /** Declared walkable step links between support ids (rise/drop must be <= step limit). */
  readonly stepLinks: readonly (readonly [string, string])[];
  /** Physical risers, shell pieces and ceilings that are not in `bounds.obstacles`. */
  readonly extraSolids: readonly WalkBox[];
  /** Zone diagnostics recorded while deriving the sidecar (unresolved stairs etc.). */
  readonly diagnostics?: readonly string[];
}

export interface CompiledPatch {
  readonly id: string;
  readonly index: number;
  readonly floorIndex: number;
  readonly y: number;
  readonly minX: number;
  readonly minZ: number;
  readonly maxX: number;
  readonly maxZ: number;
  /** Link-group id: coplanar patches plus patches joined by valid step links. */
  readonly group: number;
}

/** Exposed (covered/uncovered) boundary edge of a planar rectangle union. */
export interface CompiledEdge {
  readonly ax: number;
  readonly az: number;
  readonly bx: number;
  readonly bz: number;
  /** Unit normal pointing into the covered side. */
  readonly inx: number;
  readonly inz: number;
}

export interface CompiledSolid {
  /** `obstacle:<i>` for `bounds.obstacles[i]`, `extra:<i>` for `geometry.extraSolids[i]`. */
  readonly id: string;
  readonly minX: number;
  readonly minY: number;
  readonly minZ: number;
  readonly maxX: number;
  readonly maxY: number;
  readonly maxZ: number;
}

/** Immutable compiled CPU geometry. A new compile always gets a new `revision`. */
export interface CollisionWorld {
  readonly revision: number;
  readonly bounds: WalkBoundsDefinition;
  readonly geometry: NavigationGeometry;
  readonly spec: CapsuleSpec;
  readonly diagnostics: readonly string[];
  readonly patches: readonly CompiledPatch[];
  /** Exposed union boundary per link group (index = group id). */
  readonly groupEdges: readonly (readonly CompiledEdge[])[];
  /** Exposed boundary of the union of every support rectangle (camera room shell). */
  readonly shellEdges: readonly CompiledEdge[];
  readonly solids: readonly CompiledSolid[];
}

export interface CapsuleState {
  /** Physical feet position (support.y + skin when grounded). */
  readonly feet: Vector3;
  readonly velocity: Vector3;
  readonly supportId: string;
}

export interface Contact {
  /** Outward unit normal (pointing from the solid toward the capsule). */
  readonly normal: Vector3;
  /** Penetration depth along `normal` (0 for a touching contact). */
  readonly depth: number;
  readonly solidId: string;
}

export interface SafePath {
  readonly points: readonly Vector3[];
  readonly length: number;
  /** `CollisionWorld.revision` the path was validated against. */
  readonly revision: number;
}
