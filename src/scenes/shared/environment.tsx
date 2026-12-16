/**
 * Procedural image-based lighting: a tiny generated "light-studio" scene (gradient dome plus a
 * few HDR emissive panels) is PMREM-filtered ONCE on mount and assigned to `scene.environment`.
 * No HDR files, no network, no per-frame cost. Presets are plain data so other locations can
 * add their own.
 */
import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import * as THREE from "three";
import type { GraphicsTierId } from "../../contracts/graphics.js";
import type { TimeOfDay } from "../../contracts/zones.js";

export interface EnvironmentPanel {
  /** Direction from the probe (normalized internally) and distance in meters. */
  readonly direction: readonly [number, number, number];
  readonly distance?: number;
  readonly size: readonly [width: number, height: number];
  readonly color: string;
  /** HDR multiplier (values > 1 give sharp metallic highlights). */
  readonly intensity: number;
}

export interface EnvironmentLook {
  readonly zenith: string;
  readonly horizon: string;
  readonly ground: string;
  /** Multiplier on the dome colours. */
  readonly domeIntensity: number;
  readonly panels: readonly EnvironmentPanel[];
  /** `scene.environmentIntensity` while this environment is active. */
  readonly environmentIntensity: number;
}

export interface EnvironmentPreset {
  readonly day: EnvironmentLook;
  readonly night: EnvironmentLook;
}

export const ENVIRONMENT_PRESETS = {
  /** Warm gaslit Victorian interior: amber sconce panels, dark wood surround, cool window. */
  victorianGaslit: {
    day: {
      zenith: "#4a3a30",
      horizon: "#6b4a34",
      ground: "#2a1a10",
      domeIntensity: 0.7,
      environmentIntensity: 0.75,
      panels: [
        { direction: [0, 0.35, -1], size: [3.5, 2.2], color: "#c9d6e2", intensity: 2.2 },
        { direction: [-1, 0.5, 0.4], size: [0.6, 0.6], color: "#ffb35c", intensity: 5 },
        { direction: [1, 0.5, 0.3], size: [0.6, 0.6], color: "#ffb35c", intensity: 5 },
        { direction: [0, 1, 0], size: [1.4, 1.4], color: "#ffd9a0", intensity: 2.5 },
      ],
    },
    night: {
      zenith: "#2a1d18",
      horizon: "#3d2618",
      ground: "#140c08",
      domeIntensity: 0.5,
      environmentIntensity: 0.6,
      panels: [
        { direction: [0, 0.35, -1], size: [3.5, 2.2], color: "#2c3c66", intensity: 0.8 },
        { direction: [-1, 0.45, 0.4], size: [0.6, 0.6], color: "#ff9a3c", intensity: 7 },
        { direction: [1, 0.45, 0.3], size: [0.6, 0.6], color: "#ff9a3c", intensity: 7 },
        { direction: [0.2, 1, -0.3], size: [1.2, 1.2], color: "#ffc070", intensity: 3.5 },
      ],
    },
  },
  /** Cool, soft, overcast San Francisco Bay exterior. */
  foggyBay: {
    day: {
      zenith: "#b4c3d0",
      horizon: "#d7e0e8",
      ground: "#3c4a52",
      domeIntensity: 1.1,
      environmentIntensity: 0.65,
      panels: [
        { direction: [-0.5, 0.75, 0.3], size: [6, 6], color: "#fff4e0", intensity: 3 },
        { direction: [0, 0.15, -1], size: [10, 2], color: "#e6eef5", intensity: 1.6 },
      ],
    },
    night: {
      zenith: "#0b1626",
      horizon: "#1d2c40",
      ground: "#05090f",
      domeIntensity: 0.7,
      environmentIntensity: 0.45,
      panels: [
        { direction: [0.4, 0.12, -1], size: [8, 1], color: "#ffb469", intensity: 2.5 },
        { direction: [-0.6, 0.6, 0.2], size: [3, 3], color: "#7aa2d4", intensity: 1.4 },
      ],
    },
  },
  /** Tungsten-lit waterfront interiors (arcade, chandlery, vaults). */
  wharfInterior: {
    day: {
      zenith: "#3a2f28",
      horizon: "#5a4636",
      ground: "#1d1712",
      domeIntensity: 0.6,
      environmentIntensity: 0.5,
      panels: [
        { direction: [0, 1, 0], size: [3, 3], color: "#ffd8a0", intensity: 3 },
        { direction: [1, 0.3, 0], size: [2.5, 1.6], color: "#d8e4ee", intensity: 1.8 },
        { direction: [-1, 0.4, -0.3], size: [0.8, 0.8], color: "#ffb04a", intensity: 5 },
      ],
    },
    night: {
      zenith: "#211a16",
      horizon: "#352a20",
      ground: "#0e0b08",
      domeIntensity: 0.45,
      environmentIntensity: 0.42,
      panels: [
        { direction: [0, 1, 0], size: [3, 3], color: "#ffbf70", intensity: 3.5 },
        { direction: [1, 0.3, 0], size: [2.5, 1.6], color: "#304a70", intensity: 0.8 },
        { direction: [-1, 0.4, -0.3], size: [0.8, 0.8], color: "#ff9a3c", intensity: 6 },
      ],
    },
  },
} as const satisfies Record<string, EnvironmentPreset>;

export type EnvironmentPresetName = keyof typeof ENVIRONMENT_PRESETS;

/** PMREM cube size per tier: Mobile stays tiny and static. */
export const ENVIRONMENT_RESOLUTION: Readonly<Record<GraphicsTierId, number>> = {
  mobile: 64,
  laptop: 128,
  ultra: 256,
};

export function environmentLookFor(preset: EnvironmentPresetName, timeOfDay: TimeOfDay): EnvironmentLook {
  const entry: EnvironmentPreset = ENVIRONMENT_PRESETS[preset];
  return timeOfDay === "day" ? entry.day : entry.night;
}

function buildEnvironmentScene(look: EnvironmentLook): THREE.Scene {
  const scene = new THREE.Scene();
  const dome = new THREE.SphereGeometry(50, 32, 16);
  const zenith = new THREE.Color(look.zenith).multiplyScalar(look.domeIntensity);
  const horizon = new THREE.Color(look.horizon).multiplyScalar(look.domeIntensity);
  const ground = new THREE.Color(look.ground).multiplyScalar(look.domeIntensity);
  const colors: number[] = [];
  const position = dome.getAttribute("position");
  const c = new THREE.Color();
  for (let i = 0; i < position.count; i += 1) {
    const y = position.getY(i) / 50;
    if (y >= 0) c.copy(horizon).lerp(zenith, Math.pow(y, 0.6));
    else c.copy(horizon).lerp(ground, Math.min(1, -y * 3));
    colors.push(c.r, c.g, c.b);
  }
  dome.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  scene.add(new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, toneMapped: false, fog: false })));

  for (const panel of look.panels) {
    const dir = new THREE.Vector3(...panel.direction).normalize();
    const distance = panel.distance ?? 10;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(panel.size[0], panel.size[1]),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(panel.color).multiplyScalar(panel.intensity),
        side: THREE.DoubleSide,
        toneMapped: false,
        fog: false,
      }),
    );
    mesh.position.copy(dir.multiplyScalar(distance));
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
  }
  return scene;
}

function disposeScene(scene: THREE.Scene): void {
  scene.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
  });
}

/** True only for a real WebGL2 renderer (headless test stubs skip PMREM entirely). */
function isRealRenderer(gl: THREE.WebGLRenderer): boolean {
  try {
    return typeof WebGL2RenderingContext !== "undefined" && gl.getContext() instanceof WebGL2RenderingContext;
  } catch {
    return false;
  }
}

export interface ProceduralEnvironmentProps {
  readonly preset: EnvironmentPresetName;
  readonly timeOfDay: TimeOfDay;
  readonly tier: GraphicsTierId;
  /** Overrides the preset's `environmentIntensity`. */
  readonly intensity?: number;
}

/**
 * Generates and installs a static PMREM environment for the current scene. Rebuilds only when
 * the preset, time of day or tier changes; restores the previous environment on unmount.
 */
export function ProceduralEnvironment({ preset, timeOfDay, tier, intensity }: ProceduralEnvironmentProps) {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);

  useEffect(() => {
    if (!isRealRenderer(gl)) return undefined;
    const look = environmentLookFor(preset, timeOfDay);
    const envScene = buildEnvironmentScene(look);
    const pmrem = new THREE.PMREMGenerator(gl);
    const target = pmrem.fromScene(envScene, 0.02, 0.1, 100, { size: ENVIRONMENT_RESOLUTION[tier] });
    pmrem.dispose();
    disposeScene(envScene);

    const previous = scene.environment;
    const previousIntensity = scene.environmentIntensity;
    scene.environment = target.texture;
    scene.environmentIntensity = intensity ?? look.environmentIntensity;
    return () => {
      if (scene.environment === target.texture) {
        scene.environment = previous;
        scene.environmentIntensity = previousIntensity;
      }
      target.dispose();
    };
  }, [gl, scene, preset, timeOfDay, tier, intensity]);

  return null;
}
