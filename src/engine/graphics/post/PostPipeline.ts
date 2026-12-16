/**
 * Tier-gated post-processing stack built on `postprocessing` (pmndrs), driven imperatively by
 * the engine loop so the PerformanceGovernor keeps bracketing the whole displayed frame.
 *
 *   RenderPass → [NormalPass → DepthDownsampling → SSAO]  (Ultra, sheddable under pressure)
 *              → [depth of field]                         (Laptop/Ultra, tier B close-up only)
 *              → NaN/Inf sanitize (protects the bloom mip chain)
 *              → Bloom + ACES tone mapping + colour grade + vignette
 *              → [SMAA]                                    (only when MSAA is unavailable)
 *
 * The canvas DOM (HUD, markers, cinematic letterbox bars) sits above the canvas and is not
 * touched; the composer only replaces what is drawn into the WebGL canvas.
 */
import {
  BlendFunction,
  BloomEffect,
  DepthDownsamplingPass,
  DepthOfFieldEffect,
  Effect,
  EffectComposer,
  EffectPass,
  NormalPass,
  RenderPass,
  SMAAEffect,
  SMAAPreset,
  SSAOEffect,
  ToneMappingEffect,
  ToneMappingMode,
  VignetteEffect,
} from "postprocessing";
import * as THREE from "three";
import {
  GROUNDED_SSAO_CONFIG,
  LEGACY_SSAO_CONFIG,
  CLOSE_UP_DOF,
  COLOR_GRADES,
  filmGrainSeed,
  type ColorGradeName,
  type PostFxSettings,
} from "./post-config.js";

const GRADE_FRAGMENT = /* glsl */ `
uniform vec3 shadowTint;
uniform vec3 highlightTint;
uniform float saturation;
uniform float contrast;
uniform float uGrainStrength;
uniform float uGrainSeed;
uniform float uArchivalVignette;

float sotggGrainHash(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  // Grade in a perceptual (gamma 2.2) space: a contrast pivot in linear light would sit far
  // above typical interior values and crush dark wood to black.
  vec3 p = pow(max(inputColor.rgb, vec3(0.0)), vec3(1.0 / 2.2));
  float l = dot(p, vec3(0.2126, 0.7152, 0.0722));
  p *= mix(shadowTint, highlightTint, smoothstep(0.15, 0.85, l));
  p = mix(vec3(l), p, saturation);
  p = (p - 0.45) * contrast + 0.45;
  if (uArchivalVignette > 0.0) {
    vec2 centered = (uv - 0.5) * vec2(1.15, 1.0);
    float edge = smoothstep(0.32, 0.82, length(centered));
    p *= mix(vec3(1.0), vec3(0.86, 0.80, 0.70), edge * uArchivalVignette);
  }
  if (uGrainStrength > 0.0) {
    vec2 px = floor(uv * resolution);
    float h1 = sotggGrainHash(vec3(px, uGrainSeed));
    float h2 = sotggGrainHash(vec3(px + vec2(19.0, 47.0), uGrainSeed + 7.0));
    float grain = h1 + h2 - 1.0;
    float weight = mix(0.3, 1.0, smoothstep(0.03, 0.25, l)) * (1.0 - 0.4 * smoothstep(0.75, 1.0, l));
    p += grain * uGrainStrength * weight;
  }
  outputColor = vec4(pow(max(p, vec3(0.0)), vec3(2.2)), inputColor.a);
}
`;

const SANITIZE_FRAGMENT = /* glsl */ `
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 c = inputColor.rgb;
  bvec3 bad = bvec3(isnan(c.r) || isinf(c.r), isnan(c.g) || isinf(c.g), isnan(c.b) || isinf(c.b));
  outputColor = vec4(any(bad) ? vec3(0.0) : min(c, vec3(64.0)), inputColor.a);
}
`;

/**
 * Replaces NaN/Inf scene pixels (and clamps extreme HDR) before bloom. Without it, one bad
 * fragment from any material is blurred across the bloom mip chain and blacks out the frame.
 */
export class SanitizeEffect extends Effect {
  constructor() {
    super("SanitizeEffect", SANITIZE_FRAGMENT, { blendFunction: BlendFunction.NORMAL });
  }
}

/** Gentle lift/gain tint + saturation + contrast + optional merged film grain, applied after tone mapping. */
export class ColorGradeEffect extends Effect {
  constructor(grade: ColorGradeName = "neutral") {
    super("ColorGradeEffect", GRADE_FRAGMENT, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map<string, THREE.Uniform>([
        ["shadowTint", new THREE.Uniform(new THREE.Vector3(1, 1, 1))],
        ["highlightTint", new THREE.Uniform(new THREE.Vector3(1, 1, 1))],
        ["saturation", new THREE.Uniform(1)],
        ["contrast", new THREE.Uniform(1)],
        ["uGrainStrength", new THREE.Uniform(0)],
        ["uGrainSeed", new THREE.Uniform(0)],
        ["uArchivalVignette", new THREE.Uniform(0)],
      ]),
    });
    this.setGrade(grade);
  }

  get grainStrength(): number {
    return this.uniforms.get("uGrainStrength")!.value as number;
  }

  get grainSeed(): number {
    return this.uniforms.get("uGrainSeed")!.value as number;
  }

  get archivalVignette(): number {
    return this.uniforms.get("uArchivalVignette")!.value as number;
  }

  setGrade(name: ColorGradeName): void {
    const grade = COLOR_GRADES[name];
    (this.uniforms.get("shadowTint")!.value as THREE.Vector3).fromArray(grade.shadowTint);
    (this.uniforms.get("highlightTint")!.value as THREE.Vector3).fromArray(grade.highlightTint);
    this.uniforms.get("saturation")!.value = grade.saturation;
    this.uniforms.get("contrast")!.value = grade.contrast;
  }

  setFilmGrain(strength: number, seed: number, archivalVignette = 0): void {
    this.uniforms.get("uGrainStrength")!.value = Math.max(0, strength);
    this.uniforms.get("uGrainSeed")!.value = seed;
    this.uniforms.get("uArchivalVignette")!.value = Math.max(0, archivalVignette);
  }
}

/**
 * Excludes alpha-tested 2D billboard standees (`userData.excludeFromAo`) from NormalPass:
 * NormalPass renders with an opaque MeshNormalMaterial override that ignores custom shader
 * discards, turning character quads into solid normal rectangles that halo adjacent walls.
 */
class SceneNormalPass extends NormalPass {
  private readonly aoScene: THREE.Scene;

  constructor(scene: THREE.Scene, camera: THREE.Camera, options: { readonly resolutionScale: number }) {
    super(scene, camera, options);
    this.aoScene = scene;
  }

  override render(
    renderer: THREE.WebGLRenderer,
    inputBuffer: THREE.WebGLRenderTarget,
    outputBuffer: THREE.WebGLRenderTarget,
    deltaTime?: number,
    stencilTest?: boolean,
  ): void {
    const hidden: THREE.Object3D[] = [];
    this.aoScene.traverse((obj) => {
      if (obj.visible && (obj.userData?.excludeFromAo === true || obj.name === "character-staging")) {
        obj.visible = false;
        hidden.push(obj);
      }
    });
    try {
      super.render(renderer, inputBuffer, outputBuffer, deltaTime, stencilTest);
    } finally {
      for (const obj of hidden) obj.visible = true;
    }
  }
}

export interface PostPipelineOptions {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.Camera;
  readonly settings: PostFxSettings;
  readonly grade: ColorGradeName;
}

/**
 * Owns one EffectComposer. Rebuild it when the tier's PostFxSettings change (except AO, which
 * toggles in place via `setAmbientOcclusion`).
 */
export class PostPipeline {
  readonly settings: PostFxSettings;
  private readonly composer: EffectComposer;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly gradeEffect: ColorGradeEffect | null;
  private readonly aoPasses: readonly { enabled: boolean }[];
  /** Tier B close-up depth of field: built disabled, enabled only by `setCloseUpFocus`. */
  private readonly dofPass: EffectPass | null;
  private readonly dofEffect: DepthOfFieldEffect | null;
  private readonly dofTarget = new THREE.Vector3();
  private readonly drawingBuffer = new THREE.Vector2();
  private readonly lastSize = new THREE.Vector2(-1, -1);
  private camera: THREE.Camera;
  private aoEnabled: boolean;
  private grainStrength = 0;
  private archivalVignette = 0;
  private grainReduceMotion = false;
  private grainElapsedSeconds = 0;

  constructor({ renderer, scene, camera, settings, grade }: PostPipelineOptions) {
    this.renderer = renderer;
    this.camera = camera;
    this.settings = settings;
    this.composer = new EffectComposer(renderer, {
      frameBufferType: THREE.HalfFloatType,
      multisampling: settings.msaaSamples,
    });

    const renderPass = new RenderPass(scene, camera);
    this.composer.addPass(renderPass);

    const aoPasses: { enabled: boolean }[] = [];
    if (settings.ambientOcclusion) {
      const ao = settings.ssaoQuality === "grounded" ? GROUNDED_SSAO_CONFIG : LEGACY_SSAO_CONFIG;
      const normalPass = new SceneNormalPass(scene, camera, { resolutionScale: ao.resolutionScale });
      const depthDownsampling = new DepthDownsamplingPass({
        normalBuffer: normalPass.texture,
        resolutionScale: ao.resolutionScale,
      });
      const ssao = new SSAOEffect(camera, normalPass.texture, {
        blendFunction: BlendFunction.MULTIPLY,
        normalDepthBuffer: depthDownsampling.texture,
        depthAwareUpsampling: true,
        samples: ao.samples,
        rings: ao.rings,
        worldDistanceThreshold: ao.worldDistanceThreshold,
        worldDistanceFalloff: ao.worldDistanceFalloff,
        worldProximityThreshold: ao.worldProximityThreshold,
        worldProximityFalloff: ao.worldProximityFalloff,
        luminanceInfluence: ao.luminanceInfluence,
        minRadiusScale: ao.minRadiusScale,
        radius: ao.radius,
        intensity: ao.intensity,
        bias: ao.bias,
        fade: ao.fade,
        resolutionScale: ao.resolutionScale,
      });
      const aoPass = new EffectPass(camera, ssao);
      this.composer.addPass(normalPass);
      this.composer.addPass(depthDownsampling);
      this.composer.addPass(aoPass);
      aoPasses.push(normalPass, depthDownsampling, aoPass);
    }
    this.aoPasses = aoPasses;
    this.aoEnabled = aoPasses.length > 0;

    if (settings.depthOfField) {
      this.dofEffect = new DepthOfFieldEffect(camera, {
        focusRange: CLOSE_UP_DOF.focusRange,
        bokehScale: CLOSE_UP_DOF.bokehScale,
        resolutionScale: CLOSE_UP_DOF.resolutionScale,
      });
      this.dofEffect.target = this.dofTarget;
      this.dofPass = new EffectPass(camera, this.dofEffect);
      this.dofPass.enabled = false;
      this.composer.addPass(this.dofPass);
    } else {
      this.dofEffect = null;
      this.dofPass = null;
    }

    if (settings.bloom) this.composer.addPass(new EffectPass(camera, new SanitizeEffect()));

    const effects: Effect[] = [];
    if (settings.bloom) {
      effects.push(
        new BloomEffect({
          luminanceThreshold: settings.bloomThreshold,
          luminanceSmoothing: 0.25,
          intensity: settings.bloomIntensity,
          mipmapBlur: true,
          radius: 0.62,
        }),
      );
    }
    effects.push(new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }));
    this.gradeEffect = settings.colorGrade ? new ColorGradeEffect(grade) : null;
    if (this.gradeEffect) effects.push(this.gradeEffect);
    if (settings.vignette) effects.push(new VignetteEffect({ offset: 0.32, darkness: 0.42 }));
    this.composer.addPass(new EffectPass(camera, ...effects));

    if (settings.smaa) {
      this.composer.addPass(new EffectPass(camera, new SMAAEffect({ preset: SMAAPreset.MEDIUM })));
    }
  }

  get ambientOcclusionActive(): boolean {
    return this.aoEnabled;
  }

  /** Pressure hook: shed or restore the AO passes without rebuilding the composer. */
  setAmbientOcclusion(enabled: boolean): void {
    if (this.aoPasses.length === 0 || enabled === this.aoEnabled) return;
    this.aoEnabled = enabled;
    for (const pass of this.aoPasses) pass.enabled = enabled;
  }

  get depthOfFieldActive(): boolean {
    return this.dofPass?.enabled === true;
  }

  /**
   * Tier B: keep `target` (world space, the mounted device) sharp and blur the room behind it,
   * or pass null to switch depth of field off (no cost while off: the pass is skipped).
   */
  setCloseUpFocus(target: THREE.Vector3 | null): void {
    if (!this.dofPass) return;
    if (target) this.dofTarget.copy(target);
    this.dofPass.enabled = target !== null;
  }

  setGrade(grade: ColorGradeName): void {
    this.gradeEffect?.setGrade(grade);
  }

  setFilmGrain(options: {
    readonly strength: number;
    readonly archivalVignette?: number;
    readonly reduceMotion: boolean;
  }): void {
    this.grainStrength = this.settings.filmGrain ? Math.max(0, options.strength) : 0;
    this.archivalVignette = this.settings.filmGrain ? Math.max(0, options.archivalVignette ?? 0) : 0;
    this.grainReduceMotion = options.reduceMotion;
    this.gradeEffect?.setFilmGrain(
      this.grainStrength,
      filmGrainSeed(this.grainElapsedSeconds, this.grainReduceMotion),
      this.archivalVignette,
    );
  }

  /** Render one frame through the stack (keeps size in sync with R3F's DPR/resize). */
  render(camera: THREE.Camera, deltaSeconds: number): void {
    if (camera !== this.camera) {
      this.camera = camera;
      this.composer.setMainCamera(camera);
    }
    if (this.gradeEffect && this.grainStrength > 0 && !this.grainReduceMotion && Number.isFinite(deltaSeconds) && deltaSeconds > 0) {
      this.grainElapsedSeconds += Math.min(deltaSeconds, 0.1);
      this.gradeEffect.setFilmGrain(
        this.grainStrength,
        filmGrainSeed(this.grainElapsedSeconds, false),
        this.archivalVignette,
      );
    }
    this.renderer.getDrawingBufferSize(this.drawingBuffer);
    if (!this.drawingBuffer.equals(this.lastSize)) {
      this.lastSize.copy(this.drawingBuffer);
      const size = this.renderer.getSize(new THREE.Vector2());
      this.composer.setSize(size.width, size.height, false);
    }
    this.composer.render(deltaSeconds);
  }

  dispose(): void {
    this.composer.dispose();
  }
}
