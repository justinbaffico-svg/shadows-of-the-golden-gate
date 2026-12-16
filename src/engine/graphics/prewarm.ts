/**
 * First-look hitches: three compiles a program, and uploads a texture or geometry, the first time
 * it draws it, so the first camera pan of a zone stalls. On entering a zone behind a cover (level
 * load or world transition) the engine loop holds its drawing and does that work here:
 *
 *   waiting (level glb) -> settling (React commits lights and props) -> compiling (compileAsync)
 *   -> warm render (textures uploaded, one unculled frame through the post stack) -> released
 *
 * The first frame of the zone that reaches the canvas is the warm render.
 */
import * as THREE from "three";

export interface PrewarmEntry {
  readonly zoneId: string;
  /** Level hosting the zone; null for a zone without one (nothing to wait for). */
  readonly levelId: string | null;
  /** The level's glb is mounted with its materials and visibility applied. */
  readonly geometryReady: boolean;
  /** A world transition is covering the view (a door that is not walked through). */
  readonly behindTransition: boolean;
}

export interface PrewarmJob {
  now(): number;
  compile(): Promise<unknown>;
  warmRender(): void;
}

/**
 * - `idle`: draw as usual.
 * - `loading`: a prewarm is pending but the level is still streaming in; draw as usual.
 * - `hold`: the loop must not draw this frame.
 * - `release`: first frame after the warm render; draw as usual.
 */
export type PrewarmStep = "idle" | "loading" | "hold" | "release";

/** Frames after the glb mounts for lights, props and lazy pieces to commit before compiling. */
export const PREWARM_SETTLE_FRAMES = 3;
/** Never keep the view held longer than this once the geometry is in. */
export const PREWARM_TIMEOUT_MS = 6000;

type Phase = "idle" | "waiting" | "compiling" | "compiled" | "drawn";

export class ZonePrewarm {
  private phase: Phase = "idle";
  private zoneId: string | null = null;
  private levelId: string | null = null;
  private frames = 0;
  private readyAt: number | null = null;
  /** Invalidates the promise of a compile that a newer entry superseded. */
  private token = 0;

  get pending(): boolean {
    return this.phase !== "idle";
  }

  step(entry: PrewarmEntry, job: PrewarmJob): PrewarmStep {
    if (entry.zoneId !== this.zoneId || entry.levelId !== this.levelId) {
      // Walking through a door inside a level is not covered by anything, so it never holds.
      const covered = this.zoneId === null || entry.levelId !== this.levelId || entry.behindTransition;
      this.zoneId = entry.zoneId;
      this.levelId = entry.levelId;
      if (covered || this.pending) {
        this.phase = "waiting";
        this.frames = 0;
        this.readyAt = null;
        this.token += 1;
      }
    }
    if (this.phase === "idle") return "idle";
    if (this.phase === "drawn") {
      this.phase = "idle";
      return "release";
    }
    if (this.phase === "waiting" && entry.levelId !== null && !entry.geometryReady) return "loading";
    this.readyAt ??= job.now();
    if (job.now() - this.readyAt > PREWARM_TIMEOUT_MS) {
      this.token += 1;
      this.phase = "idle";
      return "release";
    }
    if (this.phase === "waiting") {
      this.frames += 1;
      if (this.frames <= PREWARM_SETTLE_FRAMES) return "hold";
      this.phase = "compiling";
      const token = this.token;
      const done = () => {
        if (token === this.token) this.phase = "compiled";
      };
      // A failed compile only costs the warm-up: the frame loop compiles on demand as before.
      try {
        void job.compile().then(done, done);
      } catch {
        done();
      }
      return "hold";
    }
    if (this.phase === "compiled") {
      this.phase = "drawn";
      try {
        job.warmRender();
      } catch (error) {
        console.warn("[prewarm] warm render failed", error);
      }
    }
    return "hold";
  }
}

/** Every texture with pixels ready to upload that a material in `scene` samples. */
export function sceneTextures(scene: THREE.Object3D): Set<THREE.Texture> {
  const found = new Set<THREE.Texture>();
  const add = (value: unknown) => {
    const texture = value as THREE.Texture | null | undefined;
    if (!texture?.isTexture || texture.isRenderTargetTexture || texture.version === 0) return;
    const image = texture.image as { complete?: boolean } | null | undefined;
    if (!image || image.complete === false) return;
    found.add(texture);
  };
  scene.traverse((object) => {
    const { material } = object as Partial<THREE.Mesh>;
    if (!material) return;
    for (const entry of Array.isArray(material) ? material : [material]) {
      for (const value of Object.values(entry)) add(value);
      const { uniforms } = entry as Partial<THREE.ShaderMaterial>;
      if (uniforms) for (const uniform of Object.values(uniforms)) add(uniform?.value);
    }
  });
  return found;
}

/**
 * `compileAsync` for every material in the scene, shown or hidden. Program keys depend on the
 * bound render target, so behind a post stack it compiles against a linear half-float target.
 */
export function compileScene(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  offscreen: boolean,
): Promise<unknown> {
  const previous = renderer.getRenderTarget();
  const target = offscreen ? new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }) : null;
  try {
    if (target) renderer.setRenderTarget(target);
    return renderer.compileAsync(scene, camera);
  } finally {
    // compileAsync creates the programs synchronously; only the readiness poll is async.
    renderer.setRenderTarget(previous);
    target?.dispose();
  }
}

/**
 * Upload the textures, then draw once with frustum culling off, so everything shown in this zone
 * has its geometry, shadow, post-processing and remaining programs on the GPU. The picture is the
 * same as a culled frame: what culling skips lies outside the view.
 */
export function drawWarmFrame(renderer: THREE.WebGLRenderer, scene: THREE.Scene, draw: () => void): void {
  for (const texture of sceneTextures(scene)) renderer.initTexture(texture);
  const culled: THREE.Object3D[] = [];
  scene.traverse((object) => {
    if (!object.frustumCulled) return;
    object.frustumCulled = false;
    culled.push(object);
  });
  try {
    renderer.info.reset();
    draw();
  } finally {
    for (const object of culled) object.frustumCulled = true;
  }
}
