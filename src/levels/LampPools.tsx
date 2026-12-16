import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { GraphicsTierId } from "../contracts/graphics.js";
import { getLevelLampGlow } from "./materials.js";
import type { LevelLight } from "./types.js";

/**
 * Lamp ground pools (Phase 4c, docs/06 §2 "baked light + emissive halos first").
 *
 * The light pool only lights the nearest 2 / 4 / 6 point lights, each clamped to 6 m, so a
 * plaza with a dozen lamps was dark between them. Every lamp that carries a `pool` marker gets
 * its light painted on the ground instead: one instanced quad per lamp, all lamps in ONE draw
 * call, no light evaluated per pixel.
 *
 * Laptop / Ultra render into a linear HDR target, so the quad multiplies what is already in the
 * frame buffer (`dst * (1 + pool)`), which is what a light does to a surface: paving keeps its
 * texture and joints, and a dark road brightens less than pale concrete.
 *
 * Mobile renders straight to the 8-bit, tone-mapped canvas. A multiply there clips each channel
 * on its own (pale paving turned into pink and green speckle), so Mobile uses a screen blend
 * instead (`dst + pool * (1 - dst)`): it can never exceed white and never shifts hue.
 *
 * The falloff is the irradiance of a point source at lamp height on a plane: (1 + (r / h)^2)^-1.5.
 */

/** Pool strength at lamp glow 1 for a lamp of marker intensity 6 (the kit's street lamp). */
const POOL_GAIN: Readonly<Record<GraphicsTierId, number>> = { mobile: 0.5, laptop: 4.6, ultra: 4.6 };
/** Screen blend only: the most a pool may lift a pixel toward white. */
const SCREEN_POOL_CEILING = 0.6;
const REFERENCE_INTENSITY = 6;
/** Lift above the support so the decal never z-fights the paving. */
const POOL_LIFT_METERS = 0.03;

const VERTEX = /* glsl */ `
attribute vec4 aPool;
varying vec2 vDisc;
varying vec4 vPool;
varying float vDepth;
void main() {
  vDisc = position.xz;
  vPool = aPool;
  vec4 mv = modelViewMatrix * instanceMatrix * vec4( position, 1.0 );
  vDepth = - mv.z;
  gl_Position = projectionMatrix * mv;
}`;

const FRAGMENT = /* glsl */ `
uniform float uGlow;
uniform float uFogDensity;
uniform float uCeiling;
varying vec2 vDisc;
varying vec4 vPool;
varying float vDepth;
void main() {
  float r = length( vDisc );
  if ( r >= 1.0 ) discard;
  float q = r * vPool.w;
  float e = pow( 1.0 + q * q, -1.5 ) * smoothstep( 1.0, 0.62, r );
  // The frame buffer already holds fogged colour: fade the pool with distance the same way.
  float clear = exp( - uFogDensity * uFogDensity * vDepth * vDepth );
  gl_FragColor = vec4( min( vPool.rgb * e * uGlow * clear, vec3( uCeiling ) ), 1.0 );
}`;

export interface LampPoolsProps {
  /** The zone's pooled lamps (`pooledLamps`), whatever tier their real light needs. */
  readonly lights: readonly LevelLight[];
  readonly tier: GraphicsTierId;
}

export function poolLights<L extends LevelLight>(lights: readonly L[]): readonly L[] {
  return lights.filter((light) => light.kind === "point" && light.pool !== undefined);
}

export default function LampPools({ lights, tier }: LampPoolsProps) {
  const pooled = useMemo(() => poolLights(lights), [lights]);
  const scene = useThree((state) => state.scene);
  const meshRef = useRef<THREE.InstancedMesh>(null);

  const geometry = useMemo(() => {
    const plane = new THREE.PlaneGeometry(2, 2);
    plane.rotateX(-Math.PI / 2);
    return plane;
  }, []);

  const screen = tier === "mobile";
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        name: "level_lamp_pools",
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        uniforms: { uGlow: { value: 0 }, uFogDensity: { value: 0 }, uCeiling: { value: screen ? SCREEN_POOL_CEILING : 1e6 } },
        transparent: true,
        depthWrite: false,
        depthTest: true,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -4,
        blending: THREE.CustomBlending,
        blendEquation: THREE.AddEquation,
        blendSrc: screen ? THREE.OneMinusDstColorFactor : THREE.DstColorFactor,
        blendDst: THREE.OneFactor,
        blendSrcAlpha: THREE.ZeroFactor,
        blendDstAlpha: THREE.OneFactor,
        toneMapped: false,
        fog: false,
      }),
    [screen],
  );

  const capacity = Math.max(1, pooled.length);
  const poolAttribute = useMemo(() => new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4), [capacity]);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    mesh.geometry.setAttribute("aPool", poolAttribute);
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const noRotation = new THREE.Quaternion();
    const color = new THREE.Color();
    const gain = POOL_GAIN[tier];
    pooled.forEach((light, index) => {
      const pool = light.pool!;
      const height = Math.max(0.5, light.position[1] - pool.y);
      position.set(light.position[0], pool.y + POOL_LIFT_METERS, light.position[2]);
      scale.set(pool.radius, 1, pool.radius);
      mesh.setMatrixAt(index, matrix.compose(position, noRotation, scale));
      color.set(light.color);
      const strength = gain * Math.min(2, light.intensity / REFERENCE_INTENSITY);
      poolAttribute.setXYZW(index, color.r * strength, color.g * strength, color.b * strength, pool.radius / height);
    });
    mesh.count = pooled.length;
    mesh.instanceMatrix.needsUpdate = true;
    poolAttribute.needsUpdate = true;
  }, [pooled, poolAttribute, tier]);

  useLayoutEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const glow = getLevelLampGlow();
    mesh.visible = glow > 0.01 && pooled.length > 0;
    material.uniforms.uGlow!.value = glow;
    const fog = scene.fog as THREE.FogExp2 | null;
    material.uniforms.uFogDensity!.value = fog && (fog as THREE.FogExp2).isFogExp2 ? fog.density : 0;
  });

  return (
    <instancedMesh
      ref={meshRef}
      name="level_lamp_pools"
      args={[geometry, material, capacity]}
      frustumCulled={false}
      castShadow={false}
      receiveShadow={false}
      renderOrder={2}
    />
  );
}
