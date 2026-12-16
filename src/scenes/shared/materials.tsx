/**
 * Shared procedural PBR material library.
 *
 * - Textures are generated once per (surface, resolution) from `texture-gen.ts` (seeded,
 *   power-of-two, mipmapped) and shared by every material that uses them; nothing is fetched.
 * - Materials are cached per (surface, tier, options): meshes share instances, never clone.
 * - Geometry UVs are expected in meters (see `world-uv.ts` / `<WorldUvScope>`); each texture's
 *   `repeat` is 1 / tileMeters so texel density is constant across mesh sizes.
 * - Exception: mesh-UV surfaces (`bookSpines`, `painting*`, see `SurfaceUvMode`) use the
 *   mesh's own UVs, clamp the axes they never repeat, and are flagged `userData.meshUv` so the
 *   world-UV pass leaves their geometry alone.
 * - Legacy textures are shared by the app. High/Ultra detail is owned by the active scene
 *   and released when its meshes or visible level chunks no longer use it.
 */
import { useThree } from "@react-three/fiber";
import { createContext, useContext, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import type { GraphicsQualityId, GraphicsTierId } from "../../contracts/graphics.js";
import { SURFACE_SPECS, generateSurfaceTextures, surfaceUvMode, type SurfaceKind, type SurfaceTextureData } from "./texture-gen.js";
import { DETAIL_TEXTURE_SIZE, meanLinearLuminance, type DetailedSurfaceData } from "./texture-bake.js";
import { SurfaceTextureBaker } from "./texture-baker.js";
import { applyWorldUvsToTree } from "./world-uv.js";

/** Material surfaces exposed to scenes (the water normal set is internal to `<WaterSurface>`). */
export type PbrMaterialKind = Exclude<SurfaceKind, "waterNormal">;

export interface MaterialTierSettings {
  /** Texture edge length in texels (power of two). */
  readonly textureSize: number;
  readonly anisotropy: number;
  /** Mobile skips the roughness/metalness map and uses the scalar fallback. */
  readonly roughnessMetalnessMap: boolean;
  readonly normalMap: boolean;
}

export const MATERIAL_TIER_SETTINGS: Readonly<Record<GraphicsTierId, MaterialTierSettings>> = {
  mobile: { textureSize: 256, anisotropy: 1, roughnessMetalnessMap: false, normalMap: true },
  laptop: { textureSize: 512, anisotropy: 4, roughnessMetalnessMap: true, normalMap: true },
  // Ultra shares Laptop's texel data (no regeneration hitch on an Auto upgrade); it gains anisotropy.
  ultra: { textureSize: 512, anisotropy: 8, roughnessMetalnessMap: true, normalMap: true },
};

export function usesDetailedPbr(preset: "auto" | GraphicsQualityId, tier: GraphicsTierId): boolean {
  return tier === "ultra" && (preset === "high" || preset === "ultra");
}

export function getMaterialTextureSettings(
  tier: GraphicsTierId, detailed: boolean, maxAnisotropy: number,
): MaterialTierSettings {
  const legacy = MATERIAL_TIER_SETTINGS[tier];
  return detailed && tier === "ultra"
    ? { ...legacy, textureSize: DETAIL_TEXTURE_SIZE, anisotropy: Math.max(1, Math.min(16, maxAnisotropy)) }
    : legacy;
}

export interface PbrMaterialOptions {
  /** Tint (sRGB hex). Defaults to the surface's base colour. Average albedo is preserved. */
  readonly color?: THREE.ColorRepresentation;
  /** Multiplies the generated roughness (or replaces the scalar on Mobile). */
  readonly roughness?: number;
  /** Multiplies the generated metalness. */
  readonly metalness?: number;
  readonly emissive?: THREE.ColorRepresentation;
  readonly emissiveIntensity?: number;
  readonly normalScale?: number;
  readonly side?: THREE.Side;
  readonly transparent?: boolean;
  readonly opacity?: number;
  /** IBL contribution multiplier for this material. */
  readonly envMapIntensity?: number;
}

interface TextureSet {
  readonly map: THREE.DataTexture;
  readonly normalMap: THREE.DataTexture;
  readonly ormMap: THREE.DataTexture;
  /** Mean linear albedo, used to keep a tinted surface's average colour = the tint. */
  readonly meanLinearAlbedo: number;
}

const dataCache = new Map<string, SurfaceTextureData>();
const textureCache = new Map<string, TextureSet>();
const materialCache = new Map<string, THREE.MeshStandardMaterial>();

const realTextureDispose = THREE.Texture.prototype.dispose;
const realMaterialDispose = THREE.Material.prototype.dispose;

/** Cached raw texture data (pure; exported for tests and other generators). */
export function getSurfaceTextureData(kind: SurfaceKind, size: number): SurfaceTextureData {
  const key = `${kind}@${size}`;
  let data = dataCache.get(key);
  if (!data) {
    data = generateSurfaceTextures(kind, size);
    dataCache.set(key, data);
  }
  return data;
}

interface TextureWrap {
  readonly s: THREE.Wrapping;
  readonly t: THREE.Wrapping;
}

/** Wrap modes per UV convention: book rows repeat along U only, canvases never repeat. */
export function surfaceWrap(kind: SurfaceKind): TextureWrap {
  switch (surfaceUvMode(kind)) {
    case "meshRow":
      return { s: THREE.RepeatWrapping, t: THREE.ClampToEdgeWrapping };
    case "meshCanvas":
      return { s: THREE.ClampToEdgeWrapping, t: THREE.ClampToEdgeWrapping };
    case "world":
      return { s: THREE.RepeatWrapping, t: THREE.RepeatWrapping };
  }
}

function makeDataTexture(
  pixels: Uint8Array,
  size: number,
  colorSpace: THREE.ColorSpace,
  repeat: readonly [number, number],
  anisotropy: number,
  name: string,
  wrap: TextureWrap,
): THREE.DataTexture {
  const texture = new THREE.DataTexture(pixels, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.name = name;
  texture.colorSpace = colorSpace;
  texture.wrapS = wrap.s;
  texture.wrapT = wrap.t;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = anisotropy;
  texture.repeat.set(1 / repeat[0], 1 / repeat[1]);
  texture.needsUpdate = true;
  // Shared library texture: a kit's unmount cleanup must not free it.
  texture.dispose = () => undefined;
  return texture;
}

function makeTextureSet(data: SurfaceTextureData, anisotropy: number, meanLinearAlbedo: number): TextureSet {
  const { kind, size } = data;
  const tile = SURFACE_SPECS[kind].tileMeters;
  const wrap = surfaceWrap(kind);
  return {
    map: makeDataTexture(data.albedo, size, THREE.SRGBColorSpace, tile, anisotropy, `${kind}_albedo`, wrap),
    normalMap: makeDataTexture(data.normal, size, THREE.NoColorSpace, tile, anisotropy, `${kind}_normal`, wrap),
    ormMap: makeDataTexture(data.orm, size, THREE.NoColorSpace, tile, anisotropy, `${kind}_orm`, wrap),
    meanLinearAlbedo,
  };
}

/** Shared, cached texture set for a surface at a tier's resolution and anisotropy. */
export function getSurfaceTextures(kind: SurfaceKind, tier: GraphicsTierId): TextureSet {
  const settings = MATERIAL_TIER_SETTINGS[tier];
  const key = `${kind}@${settings.textureSize}x${settings.anisotropy}`;
  let set = textureCache.get(key);
  if (!set) {
    const data = getSurfaceTextureData(kind, settings.textureSize);
    set = makeTextureSet(data, settings.anisotropy, meanLinearLuminance(data.albedo));
    textureCache.set(key, set);
  }
  return set;
}

/**
 * Hardens three's derivative-based normal mapping (no tangents) for library materials:
 * near-degenerate UV derivatives (cone apexes, lathe centres, thin instanced slivers) used to
 * produce an enormous `inversesqrt(det)` and a NaN normal. A single NaN pixel then spreads
 * through the bloom mip chain and blacks out the entire frame.
 */
const SAFE_NORMALMAP_PARS = THREE.ShaderChunk.normalmap_pars_fragment.replace(
  "float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );",
  "float scale = ( det < 1e-12 ) ? 0.0 : inversesqrt( det );",
);

function hardenNormalMapping(shader: { fragmentShader: string }): void {
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <normalmap_pars_fragment>", SAFE_NORMALMAP_PARS)
    .replace(
      "#include <normal_fragment_maps>",
      "#include <normal_fragment_maps>\n\tif ( any( isnan( normal ) ) || any( isinf( normal ) ) ) normal = nonPerturbedNormal;",
    );
}

/**
 * Large outdoor surfaces: a tiled texture repeats visibly across a plaza, a lawn or a cliff. On
 * Laptop/Ultra these kinds multiply their albedo by slow world-space noise (value and a slight
 * warm/cool drift), so no two tiles look alike. Mobile keeps the plain texture (fragment cost).
 */
export const MACRO_VARIATION_KINDS: ReadonlySet<PbrMaterialKind> = new Set<PbrMaterialKind>([
  "rock", "grass", "asphalt", "concrete", "sand", "stucco", "foliage", "paving", "redBrick", "bark", "foliageCard",
]);

/** Outdoor waterfront mineral/timber ground materials eligible for wet puddle specular sheen on High/Ultra. */
export const WETTABLE_SURFACE_KINDS: ReadonlySet<PbrMaterialKind> = new Set<PbrMaterialKind>([
  "paving", "asphalt", "pierPlanks", "concrete", "rock",
]);

const wetnessUniform = { value: 0 };

export function getMaterialWetness(): number {
  return wetnessUniform.value;
}

export function setMaterialWetness(value: number): void {
  wetnessUniform.value = Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}

const MACRO_VERTEX_PARS = "#include <common>\nvarying vec3 vSotggWorld;";
const MACRO_VERTEX_MAIN = `#include <project_vertex>
	{
		vec4 sotggWorld = vec4( transformed, 1.0 );
		#ifdef USE_INSTANCING
			sotggWorld = instanceMatrix * sotggWorld;
		#endif
		vSotggWorld = ( modelMatrix * sotggWorld ).xyz;
	}`;
const MACRO_FRAGMENT_PARS = `#include <common>
varying vec3 vSotggWorld;
float sotggHash( vec2 p ) {
	p = fract( p * vec2( 0.1031, 0.1030 ) );
	p += dot( p, p.yx + 33.33 );
	return fract( ( p.x + p.y ) * p.x );
}
float sotggNoise( vec2 p ) {
	vec2 i = floor( p );
	vec2 f = fract( p );
	f = f * f * ( 3.0 - 2.0 * f );
	return mix( mix( sotggHash( i ), sotggHash( i + vec2( 1.0, 0.0 ) ), f.x ),
		mix( sotggHash( i + vec2( 0.0, 1.0 ) ), sotggHash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
}`;
const MACRO_FRAGMENT_MAIN = `#include <map_fragment>
	{
		vec2 sotggQ = vSotggWorld.xz + vSotggWorld.y * vec2( 0.37, 0.61 );
		float sotggSlow = sotggNoise( sotggQ * 0.17 ) * 0.6 + sotggNoise( sotggQ * 0.47 + 17.0 ) * 0.4;
		float sotggFine = sotggNoise( sotggQ * 1.9 + 5.0 );
		diffuseColor.rgb *= 1.0 + ( sotggSlow - 0.5 ) * 0.36 + ( sotggFine - 0.5 ) * 0.07;
		diffuseColor.rgb *= mix( vec3( 1.035, 1.0, 0.95 ), vec3( 0.965, 1.0, 1.045 ), sotggSlow );
	}`;
const WETNESS_FRAGMENT_PARS = "uniform float uWetness;";
const WETNESS_FRAGMENT_MAIN = `if ( uWetness > 0.0 ) {
		vec3 sotggViewUp = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
		float sotggUp = dot( nonPerturbedNormal, sotggViewUp );
		float sotggFlat = smoothstep( 0.72, 0.94, sotggUp );
		float sotggSlope = smoothstep( 0.25, 0.65, sotggUp );
		float sotggPuddleField = sotggNoise( vSotggWorld.xz * 0.34 + vec2( 7.3, 19.1 ) ) * 0.65
			+ sotggNoise( vSotggWorld.xz * 1.15 - vec2( 3.7, 11.4 ) ) * 0.35;
		float sotggPuddle = smoothstep( 0.44, 0.72, sotggPuddleField ) * sotggFlat;
		float sotggDamp = clamp( ( 0.32 * sotggSlope + 0.68 * sotggPuddle ) * uWetness, 0.0, 1.0 );
		float sotggPool = sotggPuddle * uWetness;
		diffuseColor.rgb *= mix( 1.0, 0.66, sotggDamp );
		roughnessFactor = mix( roughnessFactor, 0.32, sotggDamp * 0.65 );
		roughnessFactor = mix( roughnessFactor, 0.11, sotggPool );
		normal = normalize( mix( normal, nonPerturbedNormal, sotggPool * 0.65 ) );
	}
	#include <lights_physical_fragment>`;

/**
 * Leaf cards: light them as part of a rounded crown rather than as flat quads by bending the
 * shading normal toward world up (both faces of a card then shade alike under the sky).
 * three flips the normal on back faces of double-sided materials; the second multiply by
 * `faceDirection` undoes that, so a card's authored (bent) normal is used as written on both
 * faces. Without it the back of a grass tuft or skirt card faces away from every lamp and
 * reads dark at night.
 */
const CUTOUT_NORMAL = `#include <normal_fragment_maps>
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
	normal = normalize( mix( normal, normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ), 0.4 ) );`;

// Dedicated procedural materials bind the same texture and UV transform for all three ORM
// channels. Share the sample so cavity AO doesn't add an anisotropic texture lookup.
const PACKED_ORM_METAL = THREE.ShaderChunk.metalnessmap_fragment.replace(
  "texture2D( metalnessMap, vMetalnessMapUv )", "texelRoughness",
);
const PACKED_ORM_AO = THREE.ShaderChunk.aomap_fragment.replace(
  "texture2D( aoMap, vAoMapUv ).r", "texelRoughness.r",
);

function libraryShaderHook(
  macro: boolean,
  cutout: boolean,
  wettable: boolean,
  detailed: boolean,
): (shader: { uniforms: Record<string, { value: unknown }>; vertexShader: string; fragmentShader: string }) => void {
  return (shader) => {
    hardenNormalMapping(shader);
    if (detailed) {
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <metalnessmap_fragment>", PACKED_ORM_METAL)
        .replace("#include <aomap_fragment>", PACKED_ORM_AO);
    }
    if (cutout) shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_maps>", CUTOUT_NORMAL);
    if (macro || wettable) {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", MACRO_VERTEX_PARS)
        .replace("#include <project_vertex>", MACRO_VERTEX_MAIN);
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <common>",
        wettable ? `${MACRO_FRAGMENT_PARS}\n${WETNESS_FRAGMENT_PARS}` : MACRO_FRAGMENT_PARS,
      );
    }
    if (macro) {
      shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", MACRO_FRAGMENT_MAIN);
    }
    if (wettable) {
      shader.uniforms.uWetness = wetnessUniform;
      shader.fragmentShader = shader.fragmentShader.replace("#include <lights_physical_fragment>", WETNESS_FRAGMENT_MAIN);
    }
  };
}

function optionsKey(options: PbrMaterialOptions): string {
  const color = options.color === undefined ? "" : new THREE.Color(options.color).getHexString();
  const emissive = options.emissive === undefined ? "" : new THREE.Color(options.emissive).getHexString();
  return [
    color,
    options.roughness ?? "",
    options.metalness ?? "",
    emissive,
    options.emissiveIntensity ?? "",
    options.normalScale ?? "",
    options.side ?? "",
    options.transparent ? 1 : "",
    options.opacity ?? "",
    options.envMapIntensity ?? "",
  ].join("|");
}

/**
 * The shared library material for `kind` at `tier` with optional tint/overrides.
 * Repeated calls with equal arguments return the same instance.
 */
export function getPbrMaterial(
  kind: PbrMaterialKind,
  tier: GraphicsTierId,
  options: PbrMaterialOptions = {},
): THREE.MeshStandardMaterial {
  const key = `${kind}|${tier}|${optionsKey(options)}`;
  const cached = materialCache.get(key);
  if (cached) return cached;

  const material = buildPbrMaterial(kind, tier, options, getSurfaceTextures(kind, tier));
  materialCache.set(key, material);
  return material;
}

function buildPbrMaterial(
  kind: PbrMaterialKind, tier: GraphicsTierId, options: PbrMaterialOptions, textures: TextureSet, detailed = false,
): THREE.MeshStandardMaterial {
  const spec = SURFACE_SPECS[kind];
  const settings = MATERIAL_TIER_SETTINGS[tier];
  const tint = new THREE.Color(options.color ?? spec.baseColor);
  // Detail-only surfaces: keep the average reflectance equal to the authored tint. Surfaces
  // whose albedo carries its own colour (brick, rug) use a white base and are not normalized.
  if (spec.baseColor.toLowerCase() !== "#ffffff") {
    tint.multiplyScalar(tintNormalization(textures.meanLinearAlbedo));
  } else if (options.color !== undefined) {
    // Colour-carrying surfaces (brick, rug, copper) already hold their own value range, so a
    // tint only adds a gentle hue cast: a dark "brick red" tint must not multiply them to black.
    const luminance = 0.2126 * tint.r + 0.7152 * tint.g + 0.0722 * tint.b;
    const cast = tint.clone().multiplyScalar(1 / Math.max(luminance, 0.02));
    cast.r = Math.min(cast.r, 2);
    cast.g = Math.min(cast.g, 2);
    cast.b = Math.min(cast.b, 2);
    tint.setRGB(1, 1, 1).lerp(cast, 0.3);
  }
  const roughnessScale = options.roughness ?? 1;
  const metalnessScale = options.metalness ?? 1;

  const material = new THREE.MeshStandardMaterial({
    name: `pbr_${kind}`,
    color: tint,
    map: textures.map,
    normalMap: settings.normalMap ? textures.normalMap : null,
    roughnessMap: settings.roughnessMetalnessMap ? textures.ormMap : null,
    // Three r187 selects UVs through Texture.channel (0 = the existing uv attribute).
    aoMap: detailed ? textures.ormMap : null,
    aoMapIntensity: detailed ? 0.65 : 1,
    metalnessMap: settings.roughnessMetalnessMap && spec.metalness > 0 ? textures.ormMap : null,
    roughness: settings.roughnessMetalnessMap ? Math.min(1, roughnessScale) : Math.min(1, spec.roughness * roughnessScale),
    metalness: settings.roughnessMetalnessMap && spec.metalness > 0 ? Math.min(1, metalnessScale) : Math.min(1, spec.metalness * metalnessScale),
    emissive: options.emissive ?? 0x000000,
    emissiveIntensity: options.emissiveIntensity ?? 1,
    side: options.side ?? (spec.cutout ? THREE.DoubleSide : THREE.FrontSide),
    alphaTest: spec.cutout ? 0.34 : 0,
    transparent: options.transparent ?? false,
    opacity: options.opacity ?? 1,
    envMapIntensity: options.envMapIntensity ?? 1,
  });
  const normalScale = options.normalScale ?? 1;
  material.normalScale.set(normalScale, normalScale);
  const macro = tier !== "mobile" && MACRO_VARIATION_KINDS.has(kind);
  const cutout = spec.cutout === true;
  const wettable = tier === "ultra" && WETTABLE_SURFACE_KINDS.has(kind);
  material.onBeforeCompile = libraryShaderHook(macro, cutout, wettable, detailed);
  material.customProgramCacheKey = () =>
    `pbr-safe-normal${macro ? "|macro" : ""}${cutout ? "|cutout2" : ""}${wettable ? "|wet" : ""}${detailed ? "|packed-orm" : ""}`;
  material.userData.pbrLibrary = true;
  // Mesh-UV surfaces keep the geometry's own UVs (see world-uv.ts).
  if (surfaceUvMode(kind) !== "world") material.userData.meshUv = true;
  material.dispose = () => undefined;
  return material;
}

let softEdgeTexture: THREE.DataTexture | undefined;

/**
 * Shared 64² alpha map that fades to zero at every edge (soft ellipse). Use it as `alphaMap` on
 * mist / haze cards so they never show hard rectangular borders.
 */
export function getSoftEdgeAlphaTexture(): THREE.DataTexture {
  if (softEdgeTexture) return softEdgeTexture;
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const u = ((x + 0.5) / size) * 2 - 1;
      const v = ((y + 0.5) / size) * 2 - 1;
      const r = Math.min(1, Math.hypot(u, v));
      const a = Math.round(255 * Math.pow(1 - r * r, 2) * (1 - Math.abs(v) ** 6));
      const o = (y * size + x) * 4;
      data[o] = a;
      data[o + 1] = a;
      data[o + 2] = a;
      data[o + 3] = 255;
    }
  }
  softEdgeTexture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  softEdgeTexture.magFilter = THREE.LinearFilter;
  softEdgeTexture.minFilter = THREE.LinearMipmapLinearFilter;
  softEdgeTexture.generateMipmaps = true;
  softEdgeTexture.needsUpdate = true;
  softEdgeTexture.dispose = () => undefined;
  return softEdgeTexture;
}

/** Really releases every cached library material and texture (e.g. on app teardown). */
export function disposeMaterialLibrary(): void {
  for (const material of materialCache.values()) realMaterialDispose.call(material);
  for (const set of textureCache.values()) {
    realTextureDispose.call(set.map);
    realTextureDispose.call(set.normalMap);
    realTextureDispose.call(set.ormMap);
  }
  materialCache.clear();
  textureCache.clear();
}

interface DetailSurface {
  readonly fallback: DetailedSurfaceData;
  readonly textures: TextureSet;
  readonly materials: Map<string, { material: THREE.MeshStandardMaterial; fallbackColor: THREE.Color }>;
  meanLinearAlbedo: number;
  references: number;
  visibleInLevel: boolean;
  requested: boolean;
}

/** A flat set allows the level to render without synchronously baking any pixels on entry. */
function placeholder(kind: SurfaceKind): DetailedSurfaceData {
  const spec = SURFACE_SPECS[kind];
  const shade = spec.baseColor === "#ffffff" ? 192 : 207;
  const albedo = new Uint8Array([shade, shade, shade, 255]);
  return {
    kind, size: 1, albedo,
    normal: new Uint8Array([128, 128, 255, 255]),
    orm: new Uint8Array([255, Math.round(spec.roughness * 255), Math.round(spec.metalness * 255), 255]),
    meanLinearAlbedo: meanLinearLuminance(albedo),
  };
}

function tintNormalization(mean: number): number {
  return Math.min(1.6, 1 / Math.max(0.2, mean));
}

/** Detailed textures live only as long as a level or legacy scene uses them. */
export class DetailedPbrLibrary {
  private readonly surfaces = new Map<SurfaceKind, DetailSurface>();
  private readonly queue = new Set<DetailSurface>();
  private baking = false;
  private disposed = false;
  private readonly settings: MaterialTierSettings;

  constructor(maxAnisotropy: number, private readonly baker = new SurfaceTextureBaker()) {
    this.settings = getMaterialTextureSettings("ultra", true, maxAnisotropy);
  }

  private surface(kind: SurfaceKind): DetailSurface {
    const cached = this.surfaces.get(kind);
    if (cached) return cached;
    const fallback = placeholder(kind);
    const textures = makeTextureSet(fallback, this.settings.anisotropy, fallback.meanLinearAlbedo);
    const surface: DetailSurface = {
      fallback, textures, materials: new Map(), meanLinearAlbedo: fallback.meanLinearAlbedo,
      references: 0, visibleInLevel: false, requested: false,
    };
    const request = () => {
      if (surface.requested || this.disposed) return;
      surface.requested = true;
      this.queue.add(surface);
      void this.bakeNext();
    };
    // Only bake a surface once a renderer actually uploads it. Hidden GLB chunks can
    // share these lightweight handles without allocating 1K textures up front.
    textures.map.onUpdate = textures.normalMap.onUpdate = textures.ormMap.onUpdate = request;
    this.surfaces.set(kind, surface);
    return surface;
  }

  getTextures(kind: SurfaceKind): TextureSet {
    return this.surface(kind).textures;
  }

  getMaterial(kind: PbrMaterialKind, options: PbrMaterialOptions): THREE.MeshStandardMaterial {
    const surface = this.surface(kind);
    const key = optionsKey(options);
    const cached = surface.materials.get(key);
    if (cached) return cached.material;
    const material = buildPbrMaterial(kind, "ultra", options, surface.textures, true);
    const fallbackColor = material.color.clone();
    material.color.multiplyScalar(this.tintRatio(surface, surface.meanLinearAlbedo));
    surface.materials.set(key, { material, fallbackColor });
    material.userData.detailedPbrSurface = kind;
    return material;
  }

  retain(kind: SurfaceKind): () => void {
    const surface = this.surface(kind);
    surface.references++;
    return () => {
      surface.references--;
      // Strict Mode and a prop moving between two meshes can release and retain in one commit.
      queueMicrotask(() => this.evictIfUnused(surface));
    };
  }

  setVisibleLevelSurfaces(kinds: ReadonlySet<SurfaceKind>): void {
    for (const [kind, surface] of this.surfaces) {
      surface.visibleInLevel = kinds.has(kind);
      this.evictIfUnused(surface);
    }
  }

  private evictIfUnused(surface: DetailSurface): void {
    if (this.disposed || surface.references > 0 || surface.visibleInLevel || !surface.requested) return;
    this.queue.delete(surface);
    surface.requested = false;
    this.install(surface, surface.fallback);
  }

  private tintRatio(surface: DetailSurface, mean: number): number {
    return SURFACE_SPECS[surface.fallback.kind].baseColor === "#ffffff"
      ? 1
      : tintNormalization(mean) / tintNormalization(surface.fallback.meanLinearAlbedo);
  }

  private install(surface: DetailSurface, data: DetailedSurfaceData): void {
    const swap = (texture: THREE.DataTexture, pixels: Uint8Array) => {
      // WebGL2 texture storage is immutable. Keep the object shared by material variants,
      // but release its old allocation and assign a fresh source before the next upload.
      realTextureDispose.call(texture);
      texture.source = new THREE.TextureSource({ data: pixels, width: data.size, height: data.size });
      texture.needsUpdate = true;
    };
    swap(surface.textures.map, data.albedo);
    swap(surface.textures.normalMap, data.normal);
    swap(surface.textures.ormMap, data.orm);
    surface.meanLinearAlbedo = data.meanLinearAlbedo;
    const ratio = this.tintRatio(surface, data.meanLinearAlbedo);
    for (const { material, fallbackColor } of surface.materials.values()) {
      material.color.copy(fallbackColor).multiplyScalar(ratio);
    }
  }

  private async bakeNext(): Promise<void> {
    if (this.baking || this.disposed) return;
    const surface = this.queue.values().next().value;
    if (!surface) return;
    this.queue.delete(surface);
    this.baking = true;
    try {
      const data = await this.baker.bake({ kind: surface.fallback.kind });
      if (!this.disposed && surface.requested) {
        this.queue.delete(surface);
        this.install(surface, data);
      }
    } catch (error) {
      if (!this.disposed) console.error("Could not bake procedural surface:", error);
    } finally {
      this.baking = false;
      void this.bakeNext();
    }
  }

  dispose(): void {
    this.disposed = true;
    this.baker.dispose();
    this.queue.clear();
    for (const { materials, textures } of this.surfaces.values()) {
      for (const { material } of materials.values()) realMaterialDispose.call(material);
      for (const texture of [textures.map, textures.normalMap, textures.ormMap]) {
        texture.onUpdate = null;
        realTextureDispose.call(texture);
        texture.image = { data: new Uint8Array(), width: 0, height: 0 };
      }
    }
    this.surfaces.clear();
  }
}

// ---------------------------------------------------------------------------------------
// React bindings
// ---------------------------------------------------------------------------------------

const MaterialTierContext = createContext<GraphicsTierId>("laptop");
const DetailedPbrContext = createContext<DetailedPbrLibrary | null>(null);

export function useDetailedPbrLibrary(): DetailedPbrLibrary | null {
  return useContext(DetailedPbrContext);
}

export function PbrDetailScope({ enabled, sceneKey, children }: {
  readonly enabled: boolean;
  readonly sceneKey: string;
  readonly children: ReactNode;
}) {
  const gl = useThree((state) => state.gl);
  const library = useMemo(() => enabled ? new DetailedPbrLibrary(gl.capabilities.getMaxAnisotropy()) : null, [enabled, sceneKey, gl]);
  const mounted = useRef<DetailedPbrLibrary | null>(null);
  useLayoutEffect(() => {
    mounted.current = library;
    return () => {
      mounted.current = null;
      // React's Strict Mode can immediately reattach the same scope.
      queueMicrotask(() => {
        if (mounted.current !== library) library?.dispose();
      });
    };
  }, [library]);
  return <DetailedPbrContext.Provider value={library}>{children}</DetailedPbrContext.Provider>;
}

export function useSurfaceTextures(kind: SurfaceKind, tier: GraphicsTierId): TextureSet {
  const library = useDetailedPbrLibrary();
  useLayoutEffect(() => library?.retain(kind), [library, kind]);
  return library ? library.getTextures(kind) : getSurfaceTextures(kind, tier);
}


/** The tier library materials resolve against inside a `<PbrScope>`. */
export function useMaterialTier(): GraphicsTierId {
  return useContext(MaterialTierContext);
}

/** Hook form of `getPbrMaterial` bound to the surrounding `<PbrScope>` tier. */
export function usePbrMaterial(
  kind: PbrMaterialKind, options: PbrMaterialOptions = {}, tierOverride?: GraphicsTierId,
): THREE.MeshStandardMaterial {
  const scopedTier = useMaterialTier();
  const tier = tierOverride ?? scopedTier;
  const library = useDetailedPbrLibrary();
  useLayoutEffect(() => library?.retain(kind), [library, kind]);
  const key = optionsKey(options);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` captures `options`.
  return useMemo(() => library ? library.getMaterial(kind, options) : getPbrMaterial(kind, tier, options), [kind, tier, key, library]);
}

export interface PbrProps extends PbrMaterialOptions {
  readonly kind: PbrMaterialKind;
}

/**
 * Drop-in replacement for an inline `<meshStandardMaterial>`:
 * `<mesh><boxGeometry args={[1, 2, 3]} /><Pbr kind="varnishedWood" color="#5c2e14" /></mesh>`.
 */
export function Pbr({ kind, ...options }: PbrProps) {
  const material = usePbrMaterial(kind, options);
  return <primitive object={material} attach="material" />;
}

export interface PbrScopeProps {
  readonly tier: GraphicsTierId;
  readonly children?: ReactNode;
}

/**
 * Provides the material tier to `<Pbr>` and rewrites Box/Plane/Cylinder/Cone geometries that
 * use a library material to world-scale UVs (once per geometry). Wrap each zone's root in one.
 * Opt a mesh out with `userData={{ skipWorldUv: true }}`.
 */
export function PbrScope({ tier, children }: PbrScopeProps) {
  const groupRef = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    if (groupRef.current) applyWorldUvsToTree(groupRef.current);
  });
  return (
    <MaterialTierContext.Provider value={tier}>
      <group ref={groupRef} name="pbr-scope">
        {children}
      </group>
    </MaterialTierContext.Provider>
  );
}
