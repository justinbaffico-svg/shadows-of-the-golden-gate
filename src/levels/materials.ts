import * as THREE from "three";
import type { GraphicsTierId } from "../contracts/graphics.js";
import { SURFACE_KINDS } from "../scenes/shared/texture-gen.js";
import { getPbrMaterial, type DetailedPbrLibrary, type PbrMaterialKind } from "../scenes/shared/materials.js";

/**
 * glb placeholder material names -> runtime materials (spec P8).
 *
 *  - `pbr:<kind>` / `pbr:<kind>:<rrggbb>`  shared procedural library (tinted)
 *  - `glass`                              transparent physical pane
 *  - `emissive:<rrggbb>`                  always-on glow (indicator lights, screens); HDR emissive
 *  - `lamp:<rrggbb>`                      lamp glass that follows the level's lamp glow: dim by
 *                                         day, HDR at night (Phase 4c)
 *  - `window:<style>:<rrggbb>`            lit window seen from outside: `shop` and `room` fake a
 *                                         room behind the glass (interior mapping, no geometry,
 *                                         no lights), `frost` is an obscured pane. UVs: one unit
 *                                         per bay across, 0..1 up the pane (Phase 4c)
 *  - anything else                        left as authored, reported once in dev
 *
 * A name in the `pbr:` / `emissive:` / `lamp:` / `window:` namespace that does not resolve (unknown kind, bad hex)
 * is an authoring error: `verify:levels` fails on it and dev logs an error. It is never
 * silently mapped to another kind.
 *
 * UVs: glb meshes are plain BufferGeometry, which the world-UV pass (`applyWorldUvs`, Box /
 * Plane / Cylinder only) never touches, so every level mesh keeps the UVs the Blender kit
 * wrote. World-scale kinds expect 1 UV unit = 1 m (texture.repeat = 1 / tileMeters).
 * Mesh-UV kinds (`bookSpines`: U 1.0 = 1 m of shelf, V 0..1 = one row bottom to top;
 * `painting*`: 0..1 across the canvas) expect the mesh's own UVs with repeat 1.
 */

export type LevelMaterialSpec =
  | { readonly kind: "pbr"; readonly surface: PbrMaterialKind; readonly tint?: string }
  | { readonly kind: "glass" }
  | { readonly kind: "emissive"; readonly color: string }
  | { readonly kind: "lamp"; readonly color: string }
  | { readonly kind: "window"; readonly style: WindowStyle; readonly color: string }
  | { readonly kind: "unknown"; readonly name: string };

export const WINDOW_STYLES = ["shop", "room", "frost"] as const;
export type WindowStyle = (typeof WINDOW_STYLES)[number];
/** Namespaces whose names must resolve (an unresolved one is an authoring error). */
export const LEVEL_MATERIAL_NAMESPACES = ["pbr", "emissive", "lamp", "window"] as const;

const HEX = /^[0-9a-fA-F]{6}$/;
const PBR_KINDS = new Set<string>(SURFACE_KINDS.filter((kind) => kind !== "waterNormal"));

export function parseLevelMaterialName(name: string): LevelMaterialSpec {
  const trimmed = name.trim();
  if (trimmed === "glass") return { kind: "glass" };
  const parts = trimmed.split(":");
  if (parts[0] === "emissive" && parts.length === 2 && HEX.test(parts[1]!)) {
    return { kind: "emissive", color: `#${parts[1]!.toLowerCase()}` };
  }
  if (parts[0] === "lamp" && parts.length === 2 && HEX.test(parts[1]!)) {
    return { kind: "lamp", color: `#${parts[1]!.toLowerCase()}` };
  }
  if (parts[0] === "window" && parts.length === 3 && (WINDOW_STYLES as readonly string[]).includes(parts[1]!) && HEX.test(parts[2]!)) {
    return { kind: "window", style: parts[1] as WindowStyle, color: `#${parts[2]!.toLowerCase()}` };
  }
  if (parts[0] === "pbr" && (parts.length === 2 || parts.length === 3) && PBR_KINDS.has(parts[1]!)) {
    if (parts.length === 2) return { kind: "pbr", surface: parts[1] as PbrMaterialKind };
    if (HEX.test(parts[2]!)) return { kind: "pbr", surface: parts[1] as PbrMaterialKind, tint: `#${parts[2]!.toLowerCase()}` };
  }
  return { kind: "unknown", name: trimmed };
}

const glassCache = new Map<GraphicsTierId, THREE.Material>();
const emissiveCache = new Map<string, THREE.MeshStandardMaterial>();

/** Library-style cached materials ignore dispose() like the shared PBR library does. */
function pin<M extends THREE.Material>(material: M): M {
  material.userData.levelLibrary = true;
  material.dispose = () => undefined;
  return material;
}

/** Transparent pane: clear museum/cabinet glass with a subtle grazing reflection on every tier. */
export function getGlassMaterial(tier: GraphicsTierId): THREE.Material {
  let material = glassCache.get(tier);
  if (!material) {
    material = pin(
      tier === "mobile"
        ? new THREE.MeshStandardMaterial({
            name: "level_glass",
            color: "#22383c",
            roughness: 0.04,
            metalness: 0,
            envMapIntensity: 1.35,
            transparent: true,
            opacity: 0.06,
            depthWrite: false,
            side: THREE.DoubleSide,
          })
        : new THREE.MeshPhysicalMaterial({
            name: "level_glass",
            color: "#22383c",
            roughness: 0.03,
            metalness: 0,
            envMapIntensity: 1.45,
            transparent: true,
            opacity: 0.05,
            ior: 1.52,
            reflectivity: 0.9,
            specularIntensity: 1,
            clearcoat: 1,
            clearcoatRoughness: 0.03,
            depthWrite: false,
            side: THREE.DoubleSide,
          }),
    );
    material.customProgramCacheKey = () => `level-glass|${tier}`;
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `#include <opaque_fragment>
        float sotggNdv = abs( dot( normalize( normal ), normalize( vViewPosition ) ) );
        float sotggFresnel = pow( 1.0 - clamp( sotggNdv, 0.0, 1.0 ), 3.0 );
        vec3 sotggSpec = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
        float sotggSpecLuma = max( sotggSpec.r, max( sotggSpec.g, sotggSpec.b ) );
        gl_FragColor.rgb = mix( gl_FragColor.rgb, vec3( 0.82, 0.91, 0.94 ), sotggFresnel * 0.45 ) + sotggSpec * 0.35;
        gl_FragColor.a = clamp( diffuseColor.a + sotggFresnel * 0.22 + sotggSpecLuma * 0.38, diffuseColor.a, 0.72 );`,
      );
    };
    glassCache.set(tier, material);
  }
  return material;
}

/** HDR emissive above the bloom threshold (lamp glass, bulbs). */
export function getEmissiveMaterial(color: string, intensity = 6, vertexColors = false): THREE.MeshStandardMaterial {
  const key = `${color}|${intensity}|${vertexColors}`;
  let material = emissiveCache.get(key);
  if (!material) {
    material = pin(
      new THREE.MeshStandardMaterial({
        name: `level_emissive_${color.slice(1)}`,
        color,
        emissive: color,
        emissiveIntensity: intensity,
        vertexColors,
        roughness: 0.5,
        metalness: 0,
        toneMapped: true,
      }),
    );
    if (vertexColors) {
      // Three already tints reflected light. Apply the same lens tint to emitted light.
      material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <emissivemap_fragment>",
          "#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb;",
        );
      };
      material.customProgramCacheKey = () => "level-emissive-lens";
    }
    emissiveCache.set(key, material);
  }
  return material;
}

// ---------------------------------------------------------------------------------------
// Lamp glow (Phase 4c): one level-wide value in [0, 1] drives every lamp glass and lit window.
// ---------------------------------------------------------------------------------------

const LAMP_DAY_INTENSITY = 0.9;
const LAMP_NIGHT_INTENSITY = 6;
const WINDOW_DAY_GAIN = 0.55;
const WINDOW_NIGHT_GAIN = 1;

/**
 * Lamp bake (docs/11 A1). The Blender kit lights every vertex from every lamp of the level and
 * writes the result as the glTF attribute `_LAMP` (three.js: `_lamp`), stored as
 * sqrt(E / LAMP_BAKE_RANGE). Level PBR materials add `albedo x E x lamp glow x gain` to the shaded
 * colour, so walls, ceilings and props round a lamp are lit at night without a runtime light.
 * LAMP_BAKE_RANGE must match LAMP_RANGE in tools/blender/sotgg_kit.py.
 */
export const LAMP_BAKE_ATTRIBUTE = "_lamp";
export const LAMP_BAKE_RANGE = 2;
/** Strength of the baked lamp light at lamp glow 1 (a taste call: tuned on the Palace night stills). */
export const LAMP_BAKE_GAIN = 4.5;

/**
 * Night toe. The renderer's filmic curve crushes dark albedos much harder than pale ones: at the
 * night floor travertine keeps half its daytime value while bark, soil and asphalt lose over
 * nine tenths and print as flat black. Raising the ambient far enough to save them washes out
 * the stone. So a lamp-baked surface whose shaded radiance is near zero is lifted toward a small
 * radiance of its own colour (albedo to the power 0.25, so dark surfaces keep some texture); a surface
 * that is already lit gets nothing. It follows the lamp glow, so daylight is untouched.
 */
export const NIGHT_TOE_RADIANCE = 0.065;

let lampGlow = 1;
/** One uniform for every lamp-baked material: gain x lamp glow. */
const lampBakeUniform = { value: LAMP_BAKE_GAIN };
const nightToeUniform = { value: NIGHT_TOE_RADIANCE };
const lampCache = new Map<string, THREE.MeshStandardMaterial>();
const windowCache = new Map<string, THREE.MeshStandardMaterial>();
const windowGain = { value: WINDOW_NIGHT_GAIN };
/** One gain uniform per interior-mapped window material (its own gain times the level gain). */
const windowUniforms: { readonly uniform: { value: number }; readonly gain: number }[] = [];

function lampIntensity(): number {
  return LAMP_DAY_INTENSITY + (LAMP_NIGHT_INTENSITY - LAMP_DAY_INTENSITY) * lampGlow;
}

function windowGainNow(): number {
  return WINDOW_DAY_GAIN + (WINDOW_NIGHT_GAIN - WINDOW_DAY_GAIN) * lampGlow;
}

/** Current lamp glow in [0, 1]. */
export function getLevelLampGlow(): number {
  return lampGlow;
}

/**
 * Set how lit the level's lamps and windows are (0 daylight, 1 night). Called every frame by
 * `LevelScene` with the blended atmosphere value; only uniforms change, nothing recompiles.
 */
export function setLevelLampGlow(value: number): void {
  const next = Math.min(1, Math.max(0, value));
  if (next === lampGlow) return;
  lampGlow = next;
  const intensity = lampIntensity();
  lampBakeUniform.value = LAMP_BAKE_GAIN * lampGlow;
  nightToeUniform.value = NIGHT_TOE_RADIANCE * lampGlow;
  for (const material of lampCache.values()) material.emissiveIntensity = intensity;
  windowGain.value = windowGainNow();
  for (const entry of windowUniforms) entry.uniform.value = entry.gain * windowGain.value;
  for (const material of windowCache.values()) {
    if (material.userData.levelWindowFlat) material.emissiveIntensity = (material.userData.levelWindowFlat as number) * windowGain.value;
  }
}

/** Lamp glass: same look as `emissive:` at night, a pale unlit pane by day. */
export function getLampMaterial(color: string): THREE.MeshStandardMaterial {
  let material = lampCache.get(color);
  if (!material) {
    material = pin(
      new THREE.MeshStandardMaterial({
        name: `level_lamp_${color.slice(1)}`,
        color,
        emissive: color,
        emissiveIntensity: lampIntensity(),
        roughness: 0.35,
        metalness: 0,
        toneMapped: true,
      }),
    );
    lampCache.set(color, material);
  }
  return material;
}

const WINDOW_STYLE_INDEX: Readonly<Record<WindowStyle, number>> = { shop: 0, room: 1, frost: 2 };

const WINDOW_FRAGMENT_PARS = `#include <common>
uniform float sotggWindowGain;
uniform float sotggWindowStyle;
uniform vec3 sotggWindowTint;
float sotggWHash( vec2 p ) {
	p = fract( p * vec2( 0.1031, 0.1030 ) );
	p += dot( p, p.yx + 33.33 );
	return fract( ( p.x + p.y ) * p.x );
}
// Interior mapping: intersect the view ray with a box behind each UV cell of the pane.
vec3 sotggWindowInterior( vec2 uv, vec3 P ) {
	vec3 q0 = dFdx( P );
	vec3 q1 = dFdy( P );
	vec2 st0 = dFdx( uv );
	vec2 st1 = dFdy( uv );
	float det = st0.x * st1.y - st0.y * st1.x;
	vec2 cell = fract( uv );
	vec2 cellId = floor( uv );
	float seed = sotggWHash( cellId + 3.7 );
	vec3 warm = sotggWindowTint * ( 0.85 + 0.3 * seed );
	if ( sotggWindowStyle > 1.5 ) {
		// Frosted or painted pane: no view in, soft uneven light with a brighter band low down.
		vec2 fp = uv * vec2( 3.0, 5.0 );
		vec2 fi = floor( fp );
		vec2 ff = fract( fp );
		ff = ff * ff * ( 3.0 - 2.0 * ff );
		float blot = mix( mix( sotggWHash( fi ), sotggWHash( fi + vec2( 1.0, 0.0 ) ), ff.x ),
			mix( sotggWHash( fi + vec2( 0.0, 1.0 ) ), sotggWHash( fi + vec2( 1.0, 1.0 ) ), ff.x ), ff.y ) * 0.25 + 0.75;
		return warm * blot * mix( 1.15, 0.7, cell.y );
	}
	if ( abs( det ) < 1e-12 ) return warm * 0.6;
	vec3 Pu = ( q0 * st1.y - q1 * st0.y ) / det;
	vec3 Pv = ( q1 * st0.x - q0 * st1.x ) / det;
	vec3 n = normalize( cross( q0, q1 ) );
	vec3 d = normalize( P );
	if ( dot( n, d ) > 0.0 ) n = -n;
	float du = dot( d, Pu ) / max( dot( Pu, Pu ), 1e-8 );
	float dv = dot( d, Pv ) / max( dot( Pv, Pv ), 1e-8 );
	float dn = max( dot( d, -n ), 1e-3 );
	float depthM = sotggWindowStyle < 0.5 ? 3.4 : 4.2;
	float tu = du > 1e-6 ? ( 1.0 - cell.x ) / du : ( du < -1e-6 ? -cell.x / du : 1e9 );
	float tv = dv > 1e-6 ? ( 1.0 - cell.y ) / dv : ( dv < -1e-6 ? -cell.y / dv : 1e9 );
	float tw = depthM / dn;
	float t = min( tw, min( tu, tv ) );
	vec3 hit = vec3( cell.x + du * t, cell.y + dv * t, dn * t / depthM );
	float fade = mix( 1.0, 0.42, hit.z );
	vec3 col;
	if ( t == tw ) {
		// Back wall.
		if ( sotggWindowStyle < 0.5 ) {
			// Shop: shelves of goods under a pelmet.
			vec2 g = vec2( hit.x * 7.0, hit.y * 4.0 );
			vec2 gi = floor( g );
			vec2 gf = fract( g );
			float h = sotggWHash( gi + cellId * 9.0 );
			float item = step( 0.12, gf.x ) * step( gf.x, 0.88 ) * step( gf.y, 0.25 + 0.55 * h ) * step( 0.08, gf.y );
			vec3 goods = mix( vec3( 0.55, 0.3, 0.2 ), vec3( 0.25, 0.4, 0.5 ), sotggWHash( gi + 11.0 ) );
			goods = mix( goods, vec3( 0.75, 0.7, 0.5 ), step( 0.7, h ) );
			float board = step( gf.y, 0.08 );
			col = mix( warm * 0.55, goods * ( 0.7 + 0.5 * warm ), item );
			col = mix( col, warm * 0.2, board );
			col *= step( hit.y, 0.9 ) * 0.6 + 0.4;
		} else {
			// Room: plain wall with a dado line and one framed picture or doorway.
			col = warm * mix( 0.42, 0.62, step( 0.32, hit.y ) );
			float px = 0.25 + 0.5 * seed;
			float frame = step( abs( hit.x - px ), 0.11 ) * step( abs( hit.y - 0.6 ), 0.13 );
			col = mix( col, warm * vec3( 0.3, 0.26, 0.22 ), frame );
		}
	} else if ( t == tv ) {
		// Floor (dark boards) or ceiling (pale, with the pool of a pendant lamp).
		if ( dv < 0.0 ) col = warm * vec3( 0.26, 0.2, 0.15 ) * ( 0.8 + 0.2 * step( 0.5, fract( hit.x * 6.0 ) ) );
		else col = warm * ( 0.7 + 0.9 * exp( -18.0 * ( ( hit.x - 0.5 ) * ( hit.x - 0.5 ) + ( hit.z - 0.45 ) * ( hit.z - 0.45 ) ) ) );
	} else {
		// Side walls: plain in a room, shelved with goods in a shop (what a glancing view mostly shows).
		col = warm * 0.5 * ( 0.75 + 0.25 * hit.y );
		if ( sotggWindowStyle < 0.5 ) {
			vec2 sg = vec2( hit.z * 5.0, hit.y * 4.0 );
			float sh = sotggWHash( floor( sg ) + cellId * 5.0 + 23.0 );
			float sItem = step( 0.14, fract( sg.x ) ) * step( fract( sg.x ), 0.86 ) * step( 0.08, fract( sg.y ) ) * step( fract( sg.y ), 0.25 + 0.5 * sh );
			vec3 sGoods = mix( vec3( 0.5, 0.3, 0.2 ), vec3( 0.26, 0.38, 0.46 ), step( 0.5, sh ) );
			col = mix( col, sGoods * ( 0.6 + 0.4 * warm ), sItem * 0.85 );
			col = mix( col, warm * 0.2, step( fract( sg.y ), 0.08 ) );
		}
	}
	col *= fade;
	// Rooms: some are dark, and curtains hang at the edges of the pane.
	if ( sotggWindowStyle > 0.5 ) {
		float lit = step( 0.3, seed );
		col *= mix( 0.06, 1.0, lit );
		float curtain = 1.0 - smoothstep( 0.07, 0.15, min( cell.x, 1.0 - cell.x ) );
		col = mix( col, warm * 0.34 * mix( 0.25, 1.0, lit ) * ( 0.8 + 0.2 * sin( cell.x * 140.0 ) ), curtain );
	}
	return col;
}`;

const WINDOW_FRAGMENT_MAIN = `#include <emissivemap_fragment>
	totalEmissiveRadiance = sotggWindowInterior( vUv, - vViewPosition ) * sotggWindowGain;`;

/**
 * Lit window seen from outside. Laptop/Ultra: dark reflective glass whose emissive term is a
 * procedural room behind each bay (parallax-correct, zero extra triangles, zero lights).
 * Mobile: a flat, dimmer lit pane (no derivative-heavy fragment work).
 */
export function getWindowMaterial(style: WindowStyle, color: string, tier: GraphicsTierId): THREE.MeshStandardMaterial {
  const flat = tier === "mobile";
  const key = `${style}|${color}|${flat ? "flat" : "interior"}`;
  let material = windowCache.get(key);
  if (!material) {
    if (flat) {
      const base = style === "frost" ? 0.7 : 1.0;
      material = pin(
        new THREE.MeshStandardMaterial({
          name: `level_window_${style}_${color.slice(1)}`,
          color: "#1a1d20",
          emissive: color,
          emissiveIntensity: base * windowGain.value,
          roughness: 0.3,
          metalness: 0,
        }),
      );
      material.userData.levelWindowFlat = base;
    } else {
      material = pin(
        new THREE.MeshStandardMaterial({
          name: `level_window_${style}_${color.slice(1)}`,
          color: "#0c1014",
          emissive: "#ffffff",
          emissiveIntensity: 1,
          roughness: style === "frost" ? 0.45 : 0.06,
          metalness: 0,
          envMapIntensity: style === "frost" ? 0.5 : 1.3,
        }),
      );
      material.defines = { ...(material.defines ?? {}), USE_UV: "" };
      const tint = new THREE.Color(color);
      const gain = style === "frost" ? 0.85 : 1.3;
      const gainUniform = { value: gain * windowGain.value };
      windowUniforms.push({ uniform: gainUniform, gain });
      material.onBeforeCompile = (shader) => {
        shader.uniforms.sotggWindowGain = gainUniform;
        shader.uniforms.sotggWindowStyle = { value: WINDOW_STYLE_INDEX[style] };
        shader.uniforms.sotggWindowTint = { value: tint };
        shader.fragmentShader = shader.fragmentShader
          .replace("#include <common>", WINDOW_FRAGMENT_PARS)
          .replace("#include <emissivemap_fragment>", WINDOW_FRAGMENT_MAIN);
      };
      material.customProgramCacheKey = () => "level-window-interior";
    }
    windowCache.set(key, material);
  }
  return material;
}

const LAMP_BAKE_VERTEX_PARS = `#include <common>
attribute vec3 ${LAMP_BAKE_ATTRIBUTE};
varying vec3 vSotggLamp;`;
const LAMP_BAKE_VERTEX_MAIN = `#include <begin_vertex>
	vSotggLamp = ${LAMP_BAKE_ATTRIBUTE} * ${LAMP_BAKE_ATTRIBUTE} * ${LAMP_BAKE_RANGE.toFixed(1)};`;
const LAMP_BAKE_FRAGMENT_PARS = `#include <common>
uniform float sotggLampBake;
uniform float sotggNightToe;
varying vec3 vSotggLamp;`;
// Metals keep a share of the bake so iron and brass still read under a lamp (a pure metal has no
// diffuse term and its highlights come from the runtime lights and the environment).
const LAMP_BAKE_FRAGMENT_MAIN = `outgoingLight += diffuseColor.rgb * vSotggLamp * ( sotggLampBake * ( 1.0 - 0.6 * metalnessFactor ) );
	vec3 sotggToe = pow( max( diffuseColor.rgb, vec3( 0.0 ) ), vec3( 0.25 ) ) * sotggNightToe;
	const vec3 sotggLuma = vec3( 0.2126, 0.7152, 0.0722 );
	outgoingLight += sotggToe * exp( - max( dot( outgoingLight, sotggLuma ), 0.0 ) / max( dot( sotggToe, sotggLuma ), 1e-5 ) );
	#include <opaque_fragment>`;

interface LevelVariants {
  bake?: THREE.Material;
  color?: THREE.Material;
  bakeColor?: THREE.Material;
}
const levelVariants = new WeakMap<THREE.Material, LevelVariants>();

/**
 * The library material as a level mesh needs it: with the lamp bake added when the geometry
 * carries `_lamp`, and with vertex colours on when it carries `color` (rock strata, lawn tints).
 * Variants are clones that share the library textures; the library material itself is never
 * touched, so scenes outside the level pipeline compile the shader they always did. A mesh with
 * neither attribute (a glb built before kit version 5) gets the library material unchanged.
 */
export function levelPbrVariant(base: THREE.Material, options: { readonly lampBake: boolean; readonly vertexColors: boolean }): THREE.Material {
  if (!options.lampBake && !options.vertexColors) return base;
  let variants = levelVariants.get(base);
  if (!variants) {
    variants = {};
    levelVariants.set(base, variants);
  }
  const slot = options.lampBake ? (options.vertexColors ? "bakeColor" : "bake") : "color";
  let variant = variants[slot];
  if (!variant) {
    variant = base.clone();
    variant.name = base.name;
    variant.userData = { ...base.userData, levelLibrary: true, levelVariantOf: base };
    variant.vertexColors = options.vertexColors;
    if (base.userData.detailedPbrSurface) {
      // The worker can update the tint after this variant was created.
      (variant as THREE.MeshStandardMaterial).color = (base as THREE.MeshStandardMaterial).color;
      base.addEventListener("dispose", () => THREE.Material.prototype.dispose.call(variant));
    }
    const baseHook = base.onBeforeCompile;
    const baseKey = base.customProgramCacheKey;
    const lampBake = options.lampBake;
    variant.onBeforeCompile = (shader, renderer) => {
      baseHook.call(base, shader, renderer);
      if (!lampBake) return;
      shader.uniforms.sotggLampBake = lampBakeUniform;
      shader.uniforms.sotggNightToe = nightToeUniform;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", LAMP_BAKE_VERTEX_PARS)
        .replace("#include <begin_vertex>", LAMP_BAKE_VERTEX_MAIN);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", LAMP_BAKE_FRAGMENT_PARS)
        .replace("#include <opaque_fragment>", LAMP_BAKE_FRAGMENT_MAIN);
    };
    variant.customProgramCacheKey = () => `${baseKey.call(base)}${lampBake ? "|lamp-bake" : ""}`;
    variant.dispose = () => undefined;
    variants[slot] = variant;
  }
  return variant;
}

/** Runtime material for a spec at a tier, or undefined to keep the authored one. */
export function resolveLevelMaterial(
  spec: LevelMaterialSpec, tier: GraphicsTierId, detail?: DetailedPbrLibrary,
): THREE.Material | undefined {
  switch (spec.kind) {
    case "pbr": {
      const options = spec.tint ? { color: spec.tint } : {};
      return detail ? detail.getMaterial(spec.surface, options) : getPbrMaterial(spec.surface, tier, options);
    }
    case "glass":
      return getGlassMaterial(tier);
    case "emissive":
      return getEmissiveMaterial(spec.color);
    case "lamp":
      return getLampMaterial(spec.color);
    case "window":
      return getWindowMaterial(spec.style, spec.color, tier);
    case "unknown":
      return undefined;
  }
}

/** Authoring problem with a glb material name, or undefined when it is fine. */
export function levelMaterialIssue(name: string): { readonly severity: "error" | "warning"; readonly message: string } | undefined {
  const spec = parseLevelMaterialName(name);
  if (spec.kind !== "unknown") return undefined;
  const namespace = name.trim().split(":")[0];
  if ((LEVEL_MATERIAL_NAMESPACES as readonly string[]).includes(namespace ?? "")) {
    return {
      severity: "error",
      message: `glb material "${name}" is in the ${namespace}: namespace but does not resolve (valid pbr kinds: ${[...PBR_KINDS].join(", ")}; window styles: ${WINDOW_STYLES.join(", ")}; tint/colour must be 6 hex digits).`,
    };
  }
  return { severity: "warning", message: `glb material "${name}" is not a library name; it renders as authored.` };
}

const reportedUnknown = new Set<string>();

/**
 * Swap every mesh material under `root` for its library counterpart. The authored name is
 * remembered on the mesh (`userData.levelMaterialNames`) so a tier change re-resolves it.
 * Returns the unknown names seen (each reported once per session in dev).
 */
export function applyLevelMaterials(root: THREE.Object3D, tier: GraphicsTierId, detail?: DetailedPbrLibrary): readonly string[] {
  const unknown: string[] = [];
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    const authored = mesh.userData.levelMaterialNames as string[] | undefined;
    const current = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const names = authored ?? current.map((material) => material.name);
    mesh.userData.levelMaterialNames = names;
    const authoredMaterials = (mesh.userData.levelAuthoredMaterials as THREE.Material[] | undefined) ?? current;
    mesh.userData.levelAuthoredMaterials = authoredMaterials;
    const next = names.map((name, index) => {
      const spec = parseLevelMaterialName(name);
      if (spec.kind === "unknown") {
        unknown.push(name);
        return authoredMaterials[index] ?? current[index]!;
      }
      if (spec.kind === "emissive" && mesh.geometry.hasAttribute("color")) {
        return getEmissiveMaterial(spec.color, 6, true);
      }
      const material = resolveLevelMaterial(spec, tier, detail)!;
      if (spec.kind !== "pbr") return material;
      return levelPbrVariant(material, {
        lampBake: mesh.geometry.hasAttribute(LAMP_BAKE_ATTRIBUTE),
        vertexColors: mesh.geometry.hasAttribute("color"),
      });
    });
    mesh.material = Array.isArray(mesh.material) ? next : next[0]!;
    // Glass and lamp glass never cast shadows; everything else participates.
    const spec = parseLevelMaterialName(names[0] ?? "");
    mesh.castShadow = spec.kind === "pbr";
    mesh.receiveShadow = spec.kind !== "emissive" && spec.kind !== "lamp" && spec.kind !== "window";
  });
  for (const name of unknown) {
    if (reportedUnknown.has(name)) continue;
    reportedUnknown.add(name);
    if (!import.meta.env?.DEV) continue;
    const issue = levelMaterialIssue(name);
    if (issue?.severity === "error") console.error(`[levels] ${issue.message} Left as authored.`);
    else console.warn(`[levels] unknown glb material "${name}" left as authored.`);
  }
  return [...new Set(unknown)];
}

/** Detach scene-owned materials from the loader's cached GLB before releasing the scene. */
export function restoreLevelMaterials(root: THREE.Object3D): void {
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    const authored = mesh.userData.levelAuthoredMaterials as THREE.Material[] | undefined;
    if (mesh.isMesh && authored) mesh.material = Array.isArray(mesh.material) ? authored : authored[0]!;
  });
}
