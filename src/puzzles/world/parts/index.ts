/**
 * Shared tier B parts (docs/12 section 3.1). Pose functions are pure functions of logic state;
 * the two components add no light.
 */
export {
  dialDetentPose,
  glassFuseLook,
  glassFusePose,
  handwheelPose,
  knifeSwitchPose,
  knifeThrowOf,
  needleGaugePose,
  type GlassFuseState,
  type KnifeThrow,
} from "./poses.js";
export { SparkSprite, sparkOpacity } from "./SparkSprite.js";
export { FocusRing, focusOutline } from "./FocusRing.js";
