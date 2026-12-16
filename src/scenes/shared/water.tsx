/**
 * Animated, fog-aware water surface. Two scrolling samples of a procedurally generated,
 * seamless normal map (no downloads) drive a fresnel blend between deep water and a sky tint,
 * plus a soft sun glint. One quad, one draw call; Mobile samples the normal map once.
 */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { GraphicsTierId } from "../../contracts/graphics.js";
import type { TimeOfDay } from "../../contracts/zones.js";
import { useSurfaceTextures } from "./materials.js";
import { MARINE_GLSL, useMarineFog } from "./marine-fog.js";
import { BAY_SPANS, deckHeight, ISLAND_CENTRE, spanFootprint, type BayView } from "./bay-bridge.js";

export interface WaterLook {
  readonly deep: string;
  readonly sky: string;
  readonly sunColor: string;
  readonly sunDirection: readonly [number, number, number];
  readonly sunStrength: number;
  /** Normal-map wave strength. */
  readonly choppiness: number;
}

export const WATER_PRESETS = {
  bayDay: {
    deep: "#1d3644",
    sky: "#b8c7d4",
    sunColor: "#fff1d6",
    sunDirection: [-0.45, 0.42, -0.35],
    sunStrength: 0.9,
    choppiness: 0.55,
  },
  bayNight: {
    deep: "#050c14",
    sky: "#1a2a3e",
    sunColor: "#ffb469",
    sunDirection: [0.4, 0.15, -1],
    sunStrength: 0.7,
    choppiness: 0.5,
  },
  tidalSlip: {
    deep: "#0d1c26",
    sky: "#3a3428",
    sunColor: "#ffc07a",
    sunDirection: [0, 0.6, -0.4],
    sunStrength: 0.5,
    choppiness: 0.3,
  },
} as const satisfies Record<string, WaterLook>;

export type WaterPresetName = keyof typeof WATER_PRESETS;

export function waterPresetForTimeOfDay(timeOfDay: TimeOfDay): WaterPresetName {
  return timeOfDay === "day" ? "bayDay" : "bayNight";
}

const VERTEX = /* glsl */ `
#include <fog_pars_vertex>
varying vec3 vWorldPosition;
void main() {
  vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  vWorldPosition = worldPosition.xyz;
  vec4 mvPosition = viewMatrix * worldPosition;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
  #if defined(OPEN_BAY) && defined(USE_FOG) && !defined(MARINE_FOG)
    // Keep the water distinct from sky at the far piers. Near fog still
    // follows the zone and the open horizon converges to its fog colour.
    vFogDepth *= 0.46;
  #endif
}
`;

const FRAGMENT = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
${MARINE_GLSL}
uniform sampler2D uNormalMap;
uniform float uTime;
uniform float uScale;
uniform float uChop;
uniform vec3 uDeep;
uniform vec3 uSky;
uniform vec3 uSunColor;
uniform vec3 uSunDir;
uniform float uSunStrength;
varying vec3 vWorldPosition;

#if defined(OPEN_BAY) && defined(WATER_DETAIL)
uniform vec4 uTowers;
uniform float uTowerHeight;
uniform float uDeck;
uniform vec2 uOrigin;
float crossXZ(vec2 a,vec2 b) { return a.x*b.y-a.y*b.x; }

// Intersect the reflected sightline with the bridge's vertical plane. The
// normal map breaks up the reflected towers and streaks of light. No second
// camera, environment capture or reflection render pass.
vec3 bayReflection(vec3 water,vec2 waves) {
  vec2 eye = cameraPosition.xz-uOrigin;
  vec2 delta = vWorldPosition.xz-cameraPosition.xz;
  float d = max(0.01,length(delta));
  vec2 ray = delta/d;
  ray += vec2(-ray.y,ray.x)*waves.x*0.62;
  float slope = max(0.001, (cameraPosition.y-vWorldPosition.y)/d + waves.y*1.4);
  vec2 line = uTowers.zw-uTowers.xy;
  float det = crossXZ(ray,line);
  float shimmer = clamp(.58+waves.x*8.0+waves.y*6.0,0.0,1.0);
  if (abs(det) > .001) {
    float r = crossXZ(uTowers.xy-eye,line)/det;
    float t = crossXZ(uTowers.xy-eye,ray)/det;
    float h = (r-d)*slope/uTowerHeight + 1.5*waves.y;
    if (h>=0.0 && h<1.16 && t>-.37 && t<1.26) {
      float tower = min(abs(t),abs(t-1.0))*length(line)/uTowerHeight;
      float column = (1.0-smoothstep(.032,.11,tower))*(1.0-smoothstep(.72,1.16,h));
      float deck = 1.0-smoothstep(.018,.075,abs(h-uDeck));
      #ifdef BAY_NIGHT
        float lamps = pow(.5+.5*cos(86.0*t),4.0);
        water += shimmer*(column*vec3(.21,.022,.005) + deck*(.07+lamps)*vec3(.44,.169,.04));
      #else
        water = mix(water,vec3(.26,.059,.032),max(column,deck)*(.085+.42*shimmer));
      #endif
    }
  }
  #ifdef ISLAND_LIGHTS
    // Alcatraz looks across the city arc to the south. Fade the reflections
    // toward the ends of the waterfront and toward the viewer.
    float forward = dot(eye,ray);
    float reach = sqrt(max(0.0,forward*forward + 156.0*156.0-dot(eye,eye)))-forward;
    vec2 shore = eye+ray*reach;
    float height = (reach-d)*slope;
    if(shore.y>94.0 && height>0.0) {
      float stripe = sin(shore.x*1.3)*.5+.5;
      float light = pow(stripe,5.0)*(.52+.48*cos(shore.x*.27));
      float strength = smoothstep(94.0,131.0,shore.y)*exp(-height*.22)*shimmer;
      water += strength*(vec3(.03,.064,.096) + light*vec3(.63,.33,.127));
    }
  #endif
  return water;
}
#endif

void main() {
  vec2 uv = vWorldPosition.xz * uScale;
  vec2 n = texture2D(uNormalMap, uv + vec2(uTime * 0.012, uTime * 0.008)).xy * 2.0 - 1.0;
#ifdef WATER_DETAIL
  n += texture2D(uNormalMap, uv * 2.3 - vec2(uTime * 0.017, -uTime * 0.011)).xy * 2.0 - 1.0;
  n *= 0.6;
#endif
  vec3 normal = normalize(vec3(n.x * uChop, 1.0, n.y * uChop));
  vec3 viewDir = normalize(cameraPosition - vWorldPosition);
  float fresnel = 0.02 + 0.98 * pow(1.0 - max(dot(normal, viewDir), 0.0), 5.0);
  vec3 color = mix(uDeep, uSky, clamp(fresnel, 0.0, 1.0));
  #ifdef OPEN_BAY
    color *= vec3(.55,.75,.82) * clamp(.93+n.x*3.5-n.y*5.0,.52,1.45);
    #ifdef WATER_DETAIL
      vec3 reflected = bayReflection(color, n);
      #ifdef MARINE_FOG
        // Light travels through the layer on both legs of the reflection.
        color = mix(color, reflected, exp(-0.53 * uMarineLook.x - 0.32 * uMarineLook.y));
      #else
        color = reflected;
      #endif
    #endif
  #endif
  vec3 halfVector = normalize(viewDir + normalize(uSunDir));
  float glint = pow(max(dot(normal, halfVector), 0.0), 180.0);
  #ifdef MARINE_FOG
    color += uSunColor * glint * uSunStrength * 2.0 * (1.0 - 0.94 * uMarineLook.w);
    color = marineFog(color, -viewDir, distance(cameraPosition, vWorldPosition));
  #else
    color += uSunColor * glint * uSunStrength * 2.0;
  #endif
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #ifndef MARINE_FOG
    #include <fog_fragment>
  #endif
}
`;

export interface WaterSurfaceProps {
  readonly tier: GraphicsTierId;
  /** Open water only. Smaller pools and the 1907 ocean have no modern span. */
  readonly bayView?: BayView;
  /** Exterior water without a modern bridge, such as the 1907 Pacific. */
  readonly exterior?: boolean;
  readonly preset?: WaterPresetName;
  readonly look?: Partial<WaterLook>;
  readonly position?: readonly [number, number, number];
  /** Plane size in meters [x, z]. */
  readonly size?: readonly [number, number];
  /** Wave pattern repeats per meter. */
  readonly scale?: number;
}

/** Horizontal animated water plane (two triangles, one draw call). */
export function WaterSurface({
  tier,
  bayView,
  exterior,
  preset = "bayDay",
  look,
  position = [0, 0, 0],
  size = [400, 400],
  scale = 1 / 9,
}: WaterSurfaceProps) {
  const weather = useMarineFog();
  const marine = bayView || exterior ? weather : null;
  const resolved: WaterLook = { ...WATER_PRESETS[preset], ...look };
  const detail = tier !== "mobile";
  const night = preset === "bayNight";
  const normalMap = useSurfaceTextures("waterNormal", tier).normalMap;

  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(size[0], size[1]);
    g.rotateX(-Math.PI / 2);
    return g;
  }, [size]);

  const material = useMemo(() => {
    const uniforms = THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uScale: { value: 1 },
        uChop: { value: 0.5 },
        uDeep: { value: new THREE.Color() },
        uSky: { value: new THREE.Color() },
        uSunColor: { value: new THREE.Color() },
        uSunDir: { value: new THREE.Vector3() },
        uSunStrength: { value: 1 },
      },
    ]);
    // Assigned after merge so the shared texture is not cloned.
    uniforms.uNormalMap = { value: normalMap };
    const defines: Record<string, string> = detail ? { WATER_DETAIL: "" } : {};
    if (marine) {
      defines.MARINE_FOG = "";
      Object.assign(uniforms, marine);
    }
    if (bayView) {
      defines.OPEN_BAY = "";
      const span = BAY_SPANS[bayView];
      const centre = bayView === "alcatraz" ? ISLAND_CENTRE : ([0, 0, 0] as const);
      if (night) defines.BAY_NIGHT = "";
      if (night && bayView === "alcatraz") defines.ISLAND_LIGHTS = "";
      uniforms.uTowers = { value: new THREE.Vector4(...spanFootprint(span)) };
      uniforms.uTowerHeight = { value: span.height };
      uniforms.uDeck = { value: deckHeight(span) / span.height };
      uniforms.uOrigin = { value: new THREE.Vector2(centre[0], centre[2]) };
    }
    return new THREE.ShaderMaterial({
      name: "water_surface",
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms,
      fog: true,
      defines,
    });
  }, [detail, normalMap, bayView, night, marine]);

  const u = material.uniforms;
  u.uScale!.value = scale;
  u.uChop!.value = resolved.choppiness;
  (u.uDeep!.value as THREE.Color).set(resolved.deep);
  (u.uSky!.value as THREE.Color).set(resolved.sky);
  (u.uSunColor!.value as THREE.Color).set(resolved.sunColor);
  (u.uSunDir!.value as THREE.Vector3).set(...resolved.sunDirection).normalize();
  u.uSunStrength!.value = resolved.sunStrength;

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  useFrame((state) => {
    u.uTime!.value = state.clock.elapsedTime;
  });

  return (
    <mesh
      name="water-surface"
      geometry={geometry}
      material={material}
      position={position as [number, number, number]}
      receiveShadow={false}
      castShadow={false}
      userData={{ skipWorldUv: true }}
    />
  );
}
