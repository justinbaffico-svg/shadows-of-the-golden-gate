import { Color, DoubleSide, Mesh, PlaneGeometry, ShaderMaterial, UniformsLib, UniformsUtils, Vector2, Vector3, type Texture } from "three";
import type { GraphicsTierId } from "../contracts/graphics.js";
import {
  keyInQuadSpace, STANDEE_BREATH_PERIOD_SECONDS, STANDEE_BREATH_RISE, STANDEE_BREATH_WIDEN, type StandeeLighting,
} from "./standee-lighting.js";

/**
 * The standee look (docs/12 section 4.1): one alpha-tested 1 x 8 strip per figure, lit from
 * uniforms (no scene light), with an alpha-edge rim on the key side, a grounding gradient at the
 * feet and a slow vertex breath. Fog and tone mapping match the level's own materials.
 */

/** Rows of the strip; 1 x 8 quads = 16 triangles, one draw call. */
export const STANDEE_STRIP_ROWS = 8;
export const STANDEE_TRIANGLES_PER_FIGURE = STANDEE_STRIP_ROWS * 2;
export const STANDEE_ALPHA_TEST = 0.12;
/** Rim sample offset in texels toward the key (fewer on Mobile, where figures are smaller on screen). */
export const STANDEE_RIM_TEXELS: Readonly<Record<GraphicsTierId, number>> = { mobile: 4, laptop: 6, ultra: 6 };
/** Rim added on the lit edge, as a share of the key light. */
export const STANDEE_RIM_STRENGTH = 0.55;
/** Grounding: brightness at the feet, reaching 1 at this share of the height. */
export const STANDEE_GROUND_FLOOR = 0.78;
export const STANDEE_GROUND_HEIGHT = 0.25;

const vertexShader = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
uniform float uTime;
uniform float uPhase;
uniform float uBreath;
uniform float uPeriod;
uniform float uHeight;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec3 p = position;
  // Rows between 45 and 80 percent of the height rise and widen a little; the feet never move.
  float w = smoothstep(0.3, 0.45, uv.y) * (1.0 - smoothstep(0.8, 1.0, uv.y));
  float s = sin(6.28318530718 * uTime / uPeriod + uPhase) * uBreath * w;
  p.y += ${STANDEE_BREATH_RISE.toFixed(4)} * uHeight * s;
  p.x *= 1.0 + ${STANDEE_BREATH_WIDEN.toFixed(4)} * s;
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;

const fragmentShader = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform sampler2D map;
uniform vec3 uAmbient;
uniform vec3 uKeyColor;
uniform vec3 uKeyLocal;
uniform vec2 uKeyDir2D;
uniform vec2 uTexel;
uniform float uRimTexels;
uniform float uRimStrength;
uniform float uAlphaTest;
varying vec2 vUv;
void main() {
  vec4 tex = texture2D(map, vUv);
  if (tex.a < uAlphaTest) discard;
  // A softly rounded stand-in normal: faces the camera, leaning out toward the sides and the top.
  vec3 n = normalize(vec3((vUv.x - 0.5) * 1.2, (vUv.y - 0.55) * 0.5, 1.0));
  float wrap = max(0.0, (dot(n, uKeyLocal) + 0.5) / 1.5);
  float ground = mix(${STANDEE_GROUND_FLOOR.toFixed(2)}, 1.0, smoothstep(0.0, ${STANDEE_GROUND_HEIGHT.toFixed(2)}, vUv.y));
  vec3 color = tex.rgb * (uAmbient + uKeyColor * wrap) * ground;
  // Rim: inside here, outside a few texels toward the light = the silhouette edge on the lit side.
  float there = texture2D(map, vUv + uKeyDir2D * uRimTexels * uTexel).a;
  float rim = clamp(tex.a - there, 0.0, 1.0);
  color += rim * uKeyColor * uRimStrength;
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`;

export interface StandeeUniforms {
  [name: string]: { value: unknown };
  map: { value: Texture | null };
  uAmbient: { value: Color };
  uKeyColor: { value: Color };
  uKeyLocal: { value: Vector3 };
  uKeyDir2D: { value: Vector2 };
  uTexel: { value: Vector2 };
  uRimTexels: { value: number };
  uRimStrength: { value: number };
  uAlphaTest: { value: number };
  uTime: { value: number };
  uPhase: { value: number };
  uBreath: { value: number };
  uPeriod: { value: number };
  uHeight: { value: number };
}

export type StandeeMaterial = ShaderMaterial & { uniforms: StandeeUniforms };

export function createStandeeGeometry(widthMeters: number, heightMeters: number): PlaneGeometry {
  return new PlaneGeometry(widthMeters, heightMeters, 1, STANDEE_STRIP_ROWS);
}

export function createStandeeMaterial(options: { readonly tier: GraphicsTierId; readonly heightMeters: number; readonly phase: number }): StandeeMaterial {
  const uniforms = UniformsUtils.merge([UniformsLib.fog, {
    map: { value: null },
    uAmbient: { value: new Color(1, 1, 1) },
    uKeyColor: { value: new Color(0, 0, 0) },
    uKeyLocal: { value: new Vector3(0, 0, 1) },
    uKeyDir2D: { value: new Vector2(0, 0) },
    uTexel: { value: new Vector2(1 / 1024, 1 / 1536) },
    uRimTexels: { value: STANDEE_RIM_TEXELS[options.tier] },
    uRimStrength: { value: STANDEE_RIM_STRENGTH },
    uAlphaTest: { value: STANDEE_ALPHA_TEST },
    uTime: { value: 0 },
    uPhase: { value: options.phase },
    uBreath: { value: 1 },
    uPeriod: { value: STANDEE_BREATH_PERIOD_SECONDS },
    uHeight: { value: options.heightMeters },
  }]) as StandeeUniforms;
  const material = new ShaderMaterial({
    name: "standee",
    uniforms,
    vertexShader,
    fragmentShader,
    fog: true,
    lights: false,
    side: DoubleSide,
    transparent: false,
    toneMapped: true,
  }) as StandeeMaterial;
  return material;
}

/** Sets the texture (or the fog fallback) and its texel size. */
export function setStandeeMap(material: StandeeMaterial, texture: Texture | null): void {
  material.uniforms.map.value = texture;
  const image = texture?.image as { width?: number; height?: number } | undefined;
  if (image?.width && image.height) material.uniforms.uTexel.value.set(1 / image.width, 1 / image.height);
}

/** Copies the lighting of the figure's spot into the uniforms (when staging or the look changes). */
export function applyStandeeLighting(material: StandeeMaterial, lighting: StandeeLighting): void {
  material.uniforms.uAmbient.value.setRGB(...lighting.ambient);
  material.uniforms.uKeyColor.value.setRGB(...lighting.key);
}

/** Per frame: the key direction in the billboard's frame for its current yaw, and the breath clock. */
export function updateStandeeFrame(material: StandeeMaterial, lighting: StandeeLighting, yaw: number, timeSeconds: number, breath: number): void {
  const { local, dir2D } = keyInQuadSpace(lighting.towardKey, yaw);
  material.uniforms.uKeyLocal.value.set(...local);
  material.uniforms.uKeyDir2D.value.set(dir2D[0], dir2D[1]);
  material.uniforms.uTime.value = timeSeconds;
  material.uniforms.uBreath.value = breath;
}

/** The one mesh a figure mounts: never casts or receives shadows, one material, one draw. */
export function createStandeeMesh(options: { readonly tier: GraphicsTierId; readonly widthMeters: number; readonly heightMeters: number; readonly phase: number }): Mesh<PlaneGeometry, StandeeMaterial> {
  const mesh = new Mesh(createStandeeGeometry(options.widthMeters, options.heightMeters), createStandeeMaterial(options));
  mesh.name = "standee-figure";
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.position.set(0, options.heightMeters / 2, 0);
  return mesh;
}
