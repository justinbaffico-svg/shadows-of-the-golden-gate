import { Color } from "three";
import type { ResolvedAtmosphere } from "../levels/atmosphere.js";
import type { LevelLight, Vec3 } from "../levels/types.js";

/**
 * Pure lighting math for the character standees (docs/12 section 4.1): the resolved level look,
 * the level's marker lamps and the figure's position in, uniform values out. Nothing here adds a
 * scene light; the standee shader reads these numbers instead.
 */

export type Rgb = readonly [r: number, g: number, b: number];

/** A lamp within this distance of the figure's chest may stand in for the key light. */
export const STANDEE_LAMP_RANGE_METERS = 6;
/** Lamps count only while the level's lamps are mostly on. */
export const STANDEE_LAMP_GLOW_THRESHOLD = 0.5;
/** Chest height as a fraction of the figure's height: where light is measured. */
export const STANDEE_CHEST_FRACTION = 0.6;

/**
 * Irradiance to outgoing radiance for a matte surface (the renderer's Lambert term, 1 / pi), times
 * a calibration that stands in for what the shader does not model: image-based light and the lamp
 * bake that the level's own surfaces receive. Tuned so the figure's mean luma sits within the
 * C5 band of the scene round it in the day, night and enclosed QA stills (docs/qa/phase5-characters).
 */
export const STANDEE_EXPOSURE = (1 / Math.PI) * 1.5;
/** Share of each further lamp in range that reaches the figure as flat fill (it is not facing them). */
export const STANDEE_LAMP_FILL = 0.5;
/** Image-based fill per unit of `environmentIntensity` (grey irradiance the IBL adds to a wall). */
export const STANDEE_ENVIRONMENT_FILL = 0.55;
/** Breathing: rows between 45 and 80 percent of height rise by this share of the height... */
export const STANDEE_BREATH_RISE = 0.006;
/** ...and widen by this share, over this period (seconds). */
export const STANDEE_BREATH_WIDEN = 0.004;
export const STANDEE_BREATH_PERIOD_SECONDS = 4.2;

export type StandeeKeySource =
  | { readonly kind: "level_key" }
  | { readonly kind: "lamp"; readonly lightId: string; readonly distance: number }
  | { readonly kind: "none" };

export interface StandeeLighting {
  /** Flat light on the figure (ambient plus hemisphere plus image-based fill), radiance per unit albedo. */
  readonly ambient: Rgb;
  /** Key light colour times its strength at the figure, radiance per unit albedo. */
  readonly key: Rgb;
  /** Unit vector from the figure's chest toward the key light, level space ([0, 0, 0] when none). */
  readonly towardKey: Vec3;
  readonly source: StandeeKeySource;
}

export interface StandeeLightingInput {
  readonly atmosphere: ResolvedAtmosphere;
  /** The level markers' lights (every zone); filtered here to the figure's zone. */
  readonly lights: readonly LevelLight[];
  readonly zoneId: string;
  /** Feet of the figure, level space. */
  readonly base: Vec3;
  readonly heightMeters: number;
}

const ZERO: Rgb = [0, 0, 0];

/** A zone no level hosts (none stages a figure today): flat light, no key. */
export const STANDEE_UNLIT_LEVEL_FALLBACK: StandeeLighting = { ambient: [1, 1, 1], key: ZERO, towardKey: [0, 0, 0], source: { kind: "none" } };

/** Hex sRGB colour to linear RGB (the renderer's working space). */
function linear(hex: string): Rgb {
  const c = new Color(hex);
  return [c.r, c.g, c.b];
}

const scale = (c: Rgb, k: number): Rgb => [c[0] * k, c[1] * k, c[2] * k];
const add = (a: Rgb, b: Rgb): Rgb => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const finite = (c: Rgb): Rgb => c.map((v) => (Number.isFinite(v) && v > 0 ? v : 0)) as unknown as Rgb;

function normalise(v: Vec3): Vec3 {
  const length = Math.hypot(v[0], v[1], v[2]);
  return length > 1e-6 && Number.isFinite(length) ? [v[0] / length, v[1] / length, v[2] / length] : [0, 0, 0];
}

/** The renderer's point light falloff (decay 2 with a smooth cutoff at `distance`). */
export function lampFalloff(distance: number, cutoff: number): number {
  const inverseSquare = 1 / Math.max(distance * distance, 0.01);
  if (!(cutoff > 0)) return inverseSquare;
  const ratio = Math.min(1, distance / cutoff);
  const window = Math.max(0, 1 - ratio ** 4);
  return inverseSquare * window * window;
}

/** The figure's chest point, level space. */
export function standeeChest(base: Vec3, heightMeters: number): Vec3 {
  return [base[0], base[1] + heightMeters * STANDEE_CHEST_FRACTION, base[2]];
}

/**
 * The nearest marker lamp of `zoneId` within `STANDEE_LAMP_RANGE_METERS` of the chest, or
 * undefined. Only while `lampGlow` is above the threshold (daylight never picks a lamp).
 */
export function nearestStandeeLamp(
  lights: readonly LevelLight[],
  zoneId: string,
  chest: Vec3,
  lampGlow: number,
): { readonly light: LevelLight; readonly distance: number } | undefined {
  if (!(lampGlow > STANDEE_LAMP_GLOW_THRESHOLD)) return undefined;
  let best: { light: LevelLight; distance: number } | undefined;
  for (const light of lights) {
    if (!light.zoneIds.includes(zoneId) || !(light.intensity > 0)) continue;
    const distance = Math.hypot(light.position[0] - chest[0], light.position[1] - chest[1], light.position[2] - chest[2]);
    if (!(distance <= STANDEE_LAMP_RANGE_METERS)) continue;
    if (!best || distance < best.distance || (distance === best.distance && light.id < best.light.id)) best = { light, distance };
  }
  return best;
}

/** Uniform values for one figure. Never NaN; zero key when there is no key light. */
export function standeeLighting(input: StandeeLightingInput): StandeeLighting {
  const { atmosphere } = input;
  const chest = standeeChest(input.base, input.heightMeters);
  const ambientIrradiance = scale(linear(atmosphere.ambient.color), atmosphere.ambient.intensity);
  // A vertical surface sees half sky, half ground.
  const sky = linear(atmosphere.hemisphere.sky);
  const ground = linear(atmosphere.hemisphere.ground);
  const hemisphereIrradiance = scale(add(sky, ground), 0.5 * atmosphere.hemisphere.intensity);
  const environment = Math.max(0, atmosphere.environmentIntensity ?? 1) * STANDEE_ENVIRONMENT_FILL;
  const ambient = finite(scale(add(add(ambientIrradiance, hemisphereIrradiance), [environment, environment, environment]), STANDEE_EXPOSURE));

  const lamp = nearestStandeeLamp(input.lights, input.zoneId, chest, atmosphere.lampGlow);
  if (lamp) {
    // The other lamps in range light the figure too, without a direction (they also bake the room round it).
    let fill: Rgb = ZERO;
    for (const light of input.lights) {
      if (light === lamp.light || !light.zoneIds.includes(input.zoneId) || !(light.intensity > 0)) continue;
      const distance = Math.hypot(light.position[0] - chest[0], light.position[1] - chest[1], light.position[2] - chest[2]);
      if (!(distance <= STANDEE_LAMP_RANGE_METERS)) continue;
      fill = add(fill, scale(linear(light.color), light.intensity * lampFalloff(distance, light.distance) * STANDEE_LAMP_FILL));
    }
    const lit = finite(add(ambient, scale(fill, Math.min(1, atmosphere.lampGlow) * STANDEE_EXPOSURE)));
    const strength = lamp.light.intensity * Math.min(1, atmosphere.lampGlow) * lampFalloff(lamp.distance, lamp.light.distance);
    const toward = normalise([lamp.light.position[0] - chest[0], lamp.light.position[1] - chest[1], lamp.light.position[2] - chest[2]]);
    return {
      ambient: lit,
      key: finite(scale(linear(lamp.light.color), strength * STANDEE_EXPOSURE)),
      towardKey: toward,
      source: { kind: "lamp", lightId: lamp.light.id, distance: lamp.distance },
    };
  }
  if (atmosphere.key.intensity > 0) {
    const toward = normalise([-atmosphere.key.direction[0], -atmosphere.key.direction[1], -atmosphere.key.direction[2]]);
    if (toward[0] !== 0 || toward[1] !== 0 || toward[2] !== 0) {
      return { ambient, key: finite(scale(linear(atmosphere.key.color), atmosphere.key.intensity * STANDEE_EXPOSURE)), towardKey: toward, source: { kind: "level_key" } };
    }
  }
  return { ambient, key: ZERO, towardKey: [0, 0, 0], source: { kind: "none" } };
}

/**
 * The key direction in the billboard's own frame: x along the quad (right), y up, z toward the
 * camera. `yaw` is the billboard group's rotation about +Y (the quad's normal is
 * [sin yaw, 0, cos yaw]). `dir2D` is the unit in-plane part the rim light steps along, or
 * [0, 0] when the light is straight in front of or behind the figure.
 */
export function keyInQuadSpace(towardKey: Vec3, yaw: number): { readonly local: Vec3; readonly dir2D: readonly [number, number] } {
  const s = Math.sin(yaw), c = Math.cos(yaw);
  const local: Vec3 = [towardKey[0] * c - towardKey[2] * s, towardKey[1], towardKey[0] * s + towardKey[2] * c];
  const planar = Math.hypot(local[0], local[1]);
  const dir2D: readonly [number, number] = planar > 1e-3 ? [local[0] / planar, local[1] / planar] : [0, 0];
  return { local, dir2D };
}

/** Breathing phase in [0, 2 pi), a stable hash of the character id (FNV-1a). */
export function breathingPhase(characterId: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < characterId.length; i++) {
    hash ^= characterId.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return (hash / 0x100000000) * Math.PI * 2;
}

/** Breathing amount: 1 normally, 0 under Reduce Motion. */
export function breathingAmount(reduceMotion: boolean): number {
  return reduceMotion ? 0 : 1;
}

/** Vertical offset (metres) of a strip row at height fraction `v`, the same curve as the vertex shader. */
export function breathingOffset(v: number, timeSeconds: number, phase: number, heightMeters: number, amount: number): number {
  const smooth = (e0: number, e1: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };
  const weight = smooth(0.3, 0.45, v) * (1 - smooth(0.8, 1, v));
  return amount * STANDEE_BREATH_RISE * heightMeters * weight * Math.sin((2 * Math.PI * timeSeconds) / STANDEE_BREATH_PERIOD_SECONDS + phase);
}
