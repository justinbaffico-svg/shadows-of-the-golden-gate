/**
 * Fog-matched sky dome. A camera-centred inverted sphere with a zenith→horizon gradient whose
 * horizon (and everything below it) equals the kit's fog colour, so geometry fading into fog
 * meets the sky without a seam. Soft drifting cloud / fog banding is computed in the shader
 * plus a shared coastal mist field. Mobile skips the multi-octave overhead clouds.
 */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { MARINE_GLSL, useMarineFog } from "./marine-fog.js";
import type { GraphicsTierId } from "../../contracts/graphics.js";
import type { TimeOfDay } from "../../contracts/zones.js";

export interface SkyLook {
  readonly zenith: string;
  readonly upper: string;
  /** Cloud / fog-bank tint. */
  readonly cloud: string;
  /** 0 = clear, 1 = solid overcast. */
  readonly cloudCover: number;
  /** Height (0–1 of the upper hemisphere) of the dense fog bank hugging the horizon. */
  readonly fogBankHeight: number;
  readonly sunDirection: readonly [number, number, number];
  readonly sunColor: string;
  readonly sunGlow: number;
  /** Overall HDR multiplier. */
  readonly intensity: number;
}

export const SKY_PRESETS = {
  foggyDay: {
    zenith: "#8fa6ba",
    upper: "#b9c8d5",
    cloud: "#e4ebf1",
    cloudCover: 0.7,
    fogBankHeight: 0.22,
    sunDirection: [-0.45, 0.42, -0.35],
    sunColor: "#fff1d6",
    sunGlow: 0.35,
    intensity: 1,
  },
  dusk: {
    zenith: "#2e3a5c",
    upper: "#7a6a86",
    cloud: "#e0a27c",
    cloudCover: 0.55,
    fogBankHeight: 0.18,
    sunDirection: [-0.9, 0.06, -0.4],
    sunColor: "#ffb070",
    sunGlow: 0.9,
    intensity: 1,
  },
  night: {
    zenith: "#03070f",
    upper: "#0c1828",
    cloud: "#22324a",
    cloudCover: 0.6,
    fogBankHeight: 0.2,
    sunDirection: [0.3, 0.55, -0.6],
    sunColor: "#9fb8d8",
    sunGlow: 0.12,
    intensity: 1,
  },
} as const satisfies Record<string, SkyLook>;

export type SkyPresetName = keyof typeof SKY_PRESETS;

/** Default sky per game time of day. */
export function skyPresetForTimeOfDay(timeOfDay: TimeOfDay): SkyPresetName {
  return timeOfDay === "day" ? "foggyDay" : "night";
}

const VERTEX = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * viewMatrix * worldPosition;
  gl_Position.z = gl_Position.w; // pin to the far plane
}
`;

const FRAGMENT = /* glsl */ `
${MARINE_GLSL}
uniform vec3 uZenith;
uniform vec3 uUpper;
uniform vec3 uHorizon;
uniform vec3 uCloud;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uSunGlow;
uniform float uCloudCover;
uniform float uFogBank;
uniform float uTime;
varying vec3 vDir;

#ifdef SKY_CLOUDS
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
  return v;
}
#endif

void main() {
  vec3 dir = normalize(vDir);
  float h = dir.y;
  float up = clamp(h, 0.0, 1.0);
  vec3 col = mix(uUpper, uZenith, smoothstep(0.15, 0.9, up));
  // Dense fog bank hugging the horizon blends into the scene fog colour.
  float bank = 1.0 - smoothstep(0.0, max(uFogBank, 0.001), up);
  col = mix(col, uHorizon, bank);

#ifdef SKY_CLOUDS
  // Planar projection of drifting cloud layers; banding comes from stretched noise.
  // Only above the horizon, and with a clamped denominator: dir.y == -0.18 used to divide by
  // zero, and the resulting Inf/NaN was smeared over the whole frame by the bloom mip chain.
  if (h > -0.02) {
    vec2 cuv = dir.xz / max(h + 0.18, 0.16);
    float t = uTime * 0.004;
    float n = fbm(cuv * vec2(0.9, 2.2) + vec2(t, t * 0.35));
    float band = fbm(vec2(cuv.x * 0.35 + t * 0.5, h * 9.0));
    #ifdef BAY_SKY
      // Patchy marine stratus with a low, wind-sheared bank along the ridges.
      float detail = fbm(cuv*vec2(3.3,8.0)+vec2(t*2.1,t));
      float edge = .68*n + .38*band + .20*(detail-.5);
      float cover = smoothstep(.47,.69,edge);
      float veil = smoothstep(.51,.75,band+.22*(detail-.5))*(1.0-smoothstep(.045,.24,h));
      float lighting = .56+.57*smoothstep(.35,.67,detail);
      vec3 cloud = mix(uUpper*.72, uCloud*lighting, smoothstep(.40,.62,edge));
      col = mix(col, cloud, cover * smoothstep(.01,.18,h));
      col = mix(col, uCloud*.87, veil * smoothstep(.0,.055,h)*.67);
    #else
      float clouds = smoothstep(1.0 - uCloudCover, 1.0, n * 0.75 + band * 0.45);
      clouds *= smoothstep(-0.02, 0.12, h);
      col = mix(col, uCloud, clouds * 0.75);
    #endif
  }
#endif

  float sun = max(dot(dir, normalize(uSunDir)), 0.0);
  float glow = uSunGlow;
  #ifdef MARINE_FOG
    // Let a faint disc through the deck but keep shafts of full sun for breaks.
    float overcast = uMarineLook.w;
    #ifdef NIGHT_SKY
      // Let the dark sky show between the low lit banks.
      col = mix(col, uMarineTint, overcast * 0.38 * (1.0 - smoothstep(0.0, 0.26, up)));
    #else
      col = mix(col, mix(uMarineTint, uCloud, 0.14), overcast * (0.91 - 0.48 * up));
    #endif
    glow *= 1.0 - overcast * 0.95;
  #endif
  col += uSunColor * (pow(sun, 8.0) * 0.35 + pow(sun, 64.0) * 0.6) * glow * (1.0 - bank * 0.6);
  #ifdef BAY_SKY
    col += uSunColor * (pow(sun, 140.0)*.35+pow(sun, 1600.0)*.35)*glow;
  #endif
  // Below the horizon the dome is pure fog colour (seamless with fogged geometry).
  col = mix(uHorizon, col, smoothstep(-0.03, 0.01, h));
  #ifdef MARINE_FOG
    col = marineFog(col, dir, 260.0);
  #endif
  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export interface SkyDomeProps {
  readonly preset?: SkyPresetName;
  /** Optional per-call overrides of the preset (time-of-day tweaks, other locations). */
  readonly look?: Partial<SkyLook>;
  /** Horizon colour; pass the kit's fog colour. */
  readonly horizonColor: string;
  readonly tier: GraphicsTierId;
  /** Must stay below the camera far plane (260 m). */
  readonly radius?: number;
  /** More open Pacific sky above the fog bank, for modern exterior views. */
  readonly baySky?: boolean;
}

/** Fog-matched, camera-centred sky dome (one draw call, ~0.2–0.5k triangles). */
export function SkyDome({ preset = "foggyDay", look, horizonColor, tier, radius = 200, baySky = false }: SkyDomeProps) {
  const marine = useMarineFog();
  const resolved: SkyLook = { ...SKY_PRESETS[preset], ...(baySky && preset === "foggyDay" ? {
    zenith: "#497697", upper: "#7fa7c1", cloud: "#f6f5ef", cloudCover: .52, fogBankHeight: .29,
    sunDirection: [-.52, .305, -.69] as const, sunColor: "#ffe6bd", sunGlow: .61,
  } : {}), ...look };
  const clouds = tier !== "mobile";
  const night = preset === "night";
  const widthSegments = tier === "mobile" ? 16 : 24;
  const heightSegments = tier === "mobile" ? 8 : 12;

  const geometry = useMemo(
    () => new THREE.SphereGeometry(radius, widthSegments, heightSegments),
    [radius, widthSegments, heightSegments],
  );
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        name: "sky_dome",
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        defines: {
          ...(clouds ? { SKY_CLOUDS: "" } : {}),
          ...(baySky ? { BAY_SKY: "" } : {}),
          ...(marine ? { MARINE_FOG: "" } : {}),
          ...(night ? { NIGHT_SKY: "" } : {}),
        },
        uniforms: {
          ...marine,
          uZenith: { value: new THREE.Color() },
          uUpper: { value: new THREE.Color() },
          uHorizon: { value: new THREE.Color() },
          uCloud: { value: new THREE.Color() },
          uSunDir: { value: new THREE.Vector3() },
          uSunColor: { value: new THREE.Color() },
          uSunGlow: { value: 0 },
          uCloudCover: { value: 0 },
          uFogBank: { value: 0 },
          uTime: { value: 0 },
        },
      }),
    [clouds, baySky, marine, night],
  );

  const u = material.uniforms;
  (u.uZenith!.value as THREE.Color).set(resolved.zenith).multiplyScalar(resolved.intensity);
  (u.uUpper!.value as THREE.Color).set(resolved.upper).multiplyScalar(resolved.intensity);
  (u.uHorizon!.value as THREE.Color).set(horizonColor);
  (u.uCloud!.value as THREE.Color).set(resolved.cloud).multiplyScalar(resolved.intensity);
  (u.uSunDir!.value as THREE.Vector3).set(...resolved.sunDirection).normalize();
  (u.uSunColor!.value as THREE.Color).set(resolved.sunColor);
  u.uSunGlow!.value = resolved.sunGlow;
  u.uCloudCover!.value = resolved.cloudCover;
  u.uFogBank!.value = resolved.fogBankHeight;

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  useFrame((state) => {
    if (clouds) u.uTime!.value = marine?.uMarineTime.value ?? state.clock.elapsedTime;
  });

  const mesh = useMemo(() => {
    const m = new THREE.Mesh(geometry, material);
    m.name = "sky-dome";
    m.frustumCulled = false;
    m.renderOrder = -1000;
    m.castShadow = false;
    m.receiveShadow = false;
    m.userData.skipWorldUv = true;
    // Stay centred on whichever camera renders (main view, cinematic, close-up).
    m.onBeforeRender = (_renderer, _scene, camera) => {
      m.matrixWorld.copyPosition(camera.matrixWorld);
    };
    return m;
  }, [geometry, material]);

  return <primitive object={mesh} />;
}
