export {
  DEFAULT_CAPSULE,
  GEOMETRIC_EPSILON,
  fail,
  ok,
  type CapsuleSpec,
  type CapsuleState,
  type CollisionWorld,
  type CompiledEdge,
  type CompiledPatch,
  type CompiledSolid,
  type Contact,
  type NavigationGeometry,
  type Result,
  type SafePath,
  type SupportPatch,
  type WalkBox,
} from "./types.js";
export { deriveNavigationGeometry } from "./navigation-sidecar.js";
export {
  AUTHORED_NAVIGATION,
  UNWALKABLE_STAIRS,
  type AuthoredNavigation,
} from "./authored-navigation.js";
export {
  HOLD_SLACK,
  TOUCH_EPSILON,
  VALIDITY_TOLERANCE,
  capsuleSolidClearance,
  compileCollisionWorld,
  findSupport,
  footRadius,
  groupBoundaryDistance,
  inflatedRadius,
  isFeetValid,
  unionBoundaryEdges,
} from "./world.js";
export {
  advanceCapsule,
  capsuleBoxMtv,
  depenetrateCapsule,
  projectOntoContactCone,
  sweepCapsule,
  type SweepResult,
} from "./capsule.js";
export {
  isEyeClear,
  isEyeSegmentClear,
  planEyePath,
  solidsOverlappingEye,
  type EyePathOptions,
} from "./eye-path.js";
export { nearestSafeFeet, walkComponentAt, type NearestSafeFeetOptions } from "./placement.js";
export { hasLineOfSight, sightLineBlockers, type LineOfSightOptions } from "./line-of-sight.js";
