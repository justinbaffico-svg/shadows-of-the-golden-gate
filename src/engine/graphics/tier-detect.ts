import type { GraphicsTierId } from "../../contracts/graphics.js";

export interface DeviceGraphicsHints {
  /** `navigator.deviceMemory` (GiB), where available. */
  readonly deviceMemoryGb?: number;
  readonly hardwareConcurrency?: number;
  /** `matchMedia("(pointer: coarse)")`: a phone or tablet. */
  readonly coarsePointer?: boolean;
  /** `gl.getParameter(gl.MAX_TEXTURE_SIZE)`. */
  readonly maxTextureSize?: number;
}

/**
 * Conservative starting tier for the Auto preset. These hints are weak evidence, so the
 * answer is never `ultra`: the measured governor promotes a capable machine after it has
 * demonstrated sustained headroom. An attached controller implies nothing about the GPU.
 */
export function suggestInitialTier(env: DeviceGraphicsHints): GraphicsTierId {
  if (env.coarsePointer === true) return "mobile";
  if (env.deviceMemoryGb !== undefined && env.deviceMemoryGb <= 4) return "mobile";
  if (env.hardwareConcurrency !== undefined && env.hardwareConcurrency <= 4) return "mobile";
  if (env.maxTextureSize !== undefined && env.maxTextureSize < 8192) return "mobile";
  return "laptop";
}
