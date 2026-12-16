/**
 * Shared look-development modules for every location kit:
 *  - `materials`   procedural PBR material library + `<PbrScope>` / `<Pbr>`
 *  - `world-uv`    world-scale UV helpers and single-draw-call trim merging
 *  - `environment` procedural PMREM image-based lighting presets
 *  - `sky`         fog-matched sky dome
 *  - `water`       animated, fog-aware water surface
 *  - `backdrop`    distant silhouette panorama (one draw call)
 */
export * from "./materials.js";
export * from "./world-uv.js";
export * from "./environment.js";
export * from "./sky.js";
export * from "./water.js";
export * from "./backdrop.js";
export { SURFACE_KINDS, SURFACE_SPECS, generateSurfaceTextures, isPowerOfTwo, surfaceUvMode, type SurfaceKind, type SurfaceSpec, type SurfaceTextureData, type SurfaceUvMode } from "./texture-gen.js";
export * from "./fog.js";
