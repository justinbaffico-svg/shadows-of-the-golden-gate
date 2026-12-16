import { Vector3, type Object3D } from "three";
import type { GovernorSettings } from "./governor.js";

/**
 * Runtime LightPool clamp and close-up shadow freeze (docs/06 §2–3).
 *
 * Scenes already build tier-specific light pools from `ZoneSceneProps.graphicsTier`;
 * this pass is the engine-side guarantee that the governor's caps hold on the LIVE
 * Three.js graph regardless of what a scene mounted:
 *   - every `PointLight` has `castShadow = false`, `distance ≤ 6 m`, `decay = 2`;
 *   - only the nearest N point lights are visible (2 / 4 / 6);
 *   - at most N Spot/Directional lights cast shadows (0 / 1 / 2).
 * Authored scene modules (data) are never mutated; only live light objects are, and
 * authored visibility / shadow flags are restored when a cap rises again.
 */

export interface RendererLike {
  info: {
    autoReset: boolean;
    reset(): void;
    render: { triangles: number; calls: number };
  };
  setPixelRatio?(dpr: number): void;
  shadowMap?: { enabled: boolean; autoUpdate: boolean; needsUpdate: boolean };
}

export const MAX_POINT_LIGHT_DISTANCE_METERS = 6;
/** Active lights keep their slot unless a challenger is this much closer (prevents flicker). */
const ACTIVE_LIGHT_BIAS_METERS = 0.5;

interface LightLike extends Object3D {
  isLight?: boolean;
  isPointLight?: boolean;
  isSpotLight?: boolean;
  isDirectionalLight?: boolean;
  castShadow: boolean;
  distance?: number;
  decay?: number;
  shadow?: {
    mapSize: { x: number; y: number; set(x: number, y: number): unknown };
    map: { dispose(): void; width?: number; height?: number } | null;
  };
}

interface ManagedVisibility {
  authored: boolean;
  applied: boolean;
}

interface ManagedShadow {
  authored: boolean;
  applied: boolean;
}

const pointLightState = new WeakMap<Object3D, ManagedVisibility>();
const shadowLightState = new WeakMap<Object3D, ManagedShadow>();
const scratch = new Vector3();

function ancestorsVisible(object: Object3D): boolean {
  for (let node = object.parent; node; node = node.parent) {
    if (!node.visible) return false;
  }
  return true;
}

export function enforceLightPool(
  scene: Object3D,
  cameraPosition: { readonly x: number; readonly y: number; readonly z: number },
  settings: Pick<GovernorSettings, "maxPointLights" | "maxShadowLights" | "shadowMapSizePx">,
): { activePointLights: number; activeShadowLights: number } {
  const pointLights: { light: LightLike; state: ManagedVisibility; distance: number }[] = [];
  const shadowLights: { light: LightLike; state: ManagedShadow }[] = [];

  scene.traverse((object) => {
    const light = object as LightLike;
    if (light.isPointLight) {
      // Hard guardrail: a PointLight shadow is a 6-face cubemap pass. Never allowed.
      if (light.castShadow) light.castShadow = false;
      if (light.distance === undefined || !(light.distance > 0) || light.distance > MAX_POINT_LIGHT_DISTANCE_METERS) {
        light.distance = MAX_POINT_LIGHT_DISTANCE_METERS;
      }
      if (light.decay !== 2) light.decay = 2;

      let state = pointLightState.get(light);
      if (!state) {
        state = { authored: light.visible, applied: light.visible };
        pointLightState.set(light, state);
      } else if (light.visible !== state.applied) {
        // The scene toggled this light itself (e.g. a day/night prop); respect that.
        state.authored = light.visible;
        state.applied = light.visible;
      }
      if (!state.authored || !ancestorsVisible(light)) return;
      light.getWorldPosition(scratch);
      const distance = Math.hypot(
        scratch.x - cameraPosition.x,
        scratch.y - cameraPosition.y,
        scratch.z - cameraPosition.z,
      );
      pointLights.push({ light, state, distance });
      return;
    }

    if (light.isSpotLight || light.isDirectionalLight) {
      // A light whose owner declares its shadow intent (userData.shadowAuthored) is never
      // inferred from castShadow: the pool and React both write castShadow, and a React write
      // that lands in the same frame as a pool write would otherwise go unseen.
      const declared = light.userData?.shadowAuthored;
      let state = shadowLightState.get(light);
      if (!state) {
        const authored = typeof declared === "boolean" ? declared : light.castShadow;
        state = { authored, applied: light.castShadow };
        shadowLightState.set(light, state);
      } else if (typeof declared === "boolean") {
        state.authored = declared;
      } else if (light.castShadow !== state.applied) {
        state.authored = light.castShadow;
        state.applied = light.castShadow;
      }
      if (!state.authored || !light.visible || !ancestorsVisible(light)) return;
      shadowLights.push({ light, state });
    }
  });

  // Nearest N point lights, with a small bias toward lights that are already on.
  const pointCap = Math.max(0, Math.floor(settings.maxPointLights));
  pointLights.sort((a, b) => {
    const da = a.distance - (a.state.applied ? ACTIVE_LIGHT_BIAS_METERS : 0);
    const db = b.distance - (b.state.applied ? ACTIVE_LIGHT_BIAS_METERS : 0);
    return da - db || a.light.id - b.light.id;
  });
  let activePointLights = 0;
  pointLights.forEach(({ light, state }, index) => {
    const on = index < pointCap;
    if (light.visible !== on) light.visible = on;
    state.applied = on;
    if (on) activePointLights += 1;
  });

  // Shadow casters keep scene traversal order (key light first); extras stop casting.
  const shadowCap = Math.max(0, Math.floor(settings.maxShadowLights));
  let activeShadowLights = 0;
  shadowLights.forEach(({ light, state }, index) => {
    const on = index < shadowCap;
    if (light.castShadow !== on) light.castShadow = on;
    state.applied = on;
    if (!on) {
      // A caster switched off frees its shadow map now, not when its zone unmounts.
      if (light.shadow?.map) {
        light.shadow.map.dispose();
        light.shadow.map = null;
      }
      return;
    }
    activeShadowLights += 1;
    const shadow = light.shadow;
    if (shadow && settings.shadowMapSizePx > 0) {
      const size = settings.shadowMapSizePx;
      const mapResized =
        shadow.map !== null &&
        ((shadow.map.width !== undefined && shadow.map.width !== size) ||
          (shadow.map.height !== undefined && shadow.map.height !== size));
      if (shadow.mapSize.x !== size || shadow.mapSize.y !== size || mapResized) {
        shadow.mapSize.set(size, size);
        shadow.map?.dispose();
        shadow.map = null;
      }
    }
  });

  return { activePointLights, activeShadowLights };
}

/**
 * Close-up inspection: stop re-rendering background shadow maps. Returns a function that
 * restores the previous `autoUpdate` state and requests one refresh. The tier's shadow
 * limit still applies while frozen (zero casters on mobile).
 */
export function freezeBackgroundShadows(renderer: RendererLike): () => void {
  const shadowMap = renderer.shadowMap;
  if (!shadowMap) return () => undefined;
  const previous = shadowMap.autoUpdate;
  shadowMap.autoUpdate = false;
  let restored = false;
  return () => {
    if (restored) return;
    restored = true;
    shadowMap.autoUpdate = previous;
    shadowMap.needsUpdate = true;
  };
}
