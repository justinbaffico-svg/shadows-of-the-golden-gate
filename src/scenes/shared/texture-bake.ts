import { SURFACE_SPECS, generateSurfaceTextureRows, generateSurfaceTextures, type SurfaceKind, type SurfaceTextureData } from "./texture-gen.js";

export const DETAIL_TEXTURE_SIZE = 1024;

export interface SurfaceBakeRequest {
  readonly kind: SurfaceKind;
  readonly seed?: number;
}

export interface DetailedSurfaceData extends SurfaceTextureData {
  readonly meanLinearAlbedo: number;
}

function srgbByteToLinear(byte: number): number {
  const c = byte / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

const linearValues = Array.from({ length: 256 }, (_, byte) => srgbByteToLinear(byte));

export function meanLinearLuminance(albedo: Uint8Array): number {
  let total = 0;
  let count = 0;
  // Sparse sampling is plenty for a mean.
  for (let o = 0; o < albedo.length; o += 4 * 7) {
    total += 0.2126 * linearValues[albedo[o]!]! + 0.7152 * linearValues[albedo[o + 1]!]! + 0.0722 * linearValues[albedo[o + 2]!]!;
    count += 1;
  }
  return count > 0 ? total / count : 1;
}

/** The module worker can run the whole bake without yielding. */
export function bakeDetailedSurface({ kind, seed = SURFACE_SPECS[kind].seed }: SurfaceBakeRequest): DetailedSurfaceData {
  const data = generateSurfaceTextures(kind, DETAIL_TEXTURE_SIZE, seed, true);
  return { ...data, meanLinearAlbedo: meanLinearLuminance(data.albedo) };
}

/** A few rows at a time on browsers that cannot create a worker. */
export async function bakeDetailedSurfaceOnMainThread(
  { kind, seed = SURFACE_SPECS[kind].seed }: SurfaceBakeRequest, signal: AbortSignal,
): Promise<DetailedSurfaceData> {
  const rows = generateSurfaceTextureRows(kind, DETAIL_TEXTURE_SIZE, seed, true);
  for (;;) {
    // Let the game paint and process input before starting another slice.
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    signal.throwIfAborted();
    const deadline = performance.now() + 4;
    do {
      const step = rows.next();
      if (step.done) {
        const data = step.value;
        return { ...data, meanLinearAlbedo: meanLinearLuminance(data.albedo) };
      }
    } while (performance.now() < deadline);
  }
}
