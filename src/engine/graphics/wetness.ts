import type { GraphicsQualityId } from "../../contracts/graphics.js";
import { CANONICAL_ZONES, type TimeOfDay, type ZoneId } from "../../contracts/zones.js";
import { resolveAtmosphere } from "../../levels/atmosphere.js";
import { levelForZone } from "../../levels/registry.js";
import type { GraphicsPreset } from "./governor.js";
import { resolveQualityEffects } from "./post/post-config.js";

export interface WetnessContext {
  readonly quality: GraphicsQualityId;
  readonly preset?: GraphicsPreset;
  readonly zoneId: string;
  readonly timeOfDay: TimeOfDay;
}

/**
 * Derives wet-surface specular sheen strength (`0..1`) from zone & atmosphere metadata:
 * - Active only on Desktop High/Ultra (never Mobile, Laptop, or web `"auto"`).
 * - Never touches interior / enclosed zones (`CANONICAL_ZONES[zoneId].isOutdoor === false` or
 *   zone atmosphere suppresses outdoor key light).
 * - Targets marine-fog waterfront zones (`environmentPreset === "foggyBay"`), scaling from
 *   subtle fog dampness by day to reflective night/fog puddles after dusk.
 */
export function resolveZoneWetness(input: WetnessContext): number {
  const effects = resolveQualityEffects(
    input.quality,
    input.preset !== undefined ? { preset: input.preset } : {},
  );
  if (!effects.wetSheen) return 0;

  const zone = CANONICAL_ZONES[input.zoneId as ZoneId];
  const level = levelForZone(input.zoneId);
  if (!zone || !level || !zone.isOutdoor) return 0;
  if (level.atmosphere.environmentPreset !== "foggyBay") return 0;

  const isNight = input.timeOfDay !== "day";
  const look = resolveAtmosphere(level.atmosphere, input.zoneId, isNight);
  if (look.key.intensity <= 0) return 0;

  const fogDensity = look.fog.density;
  if (isNight) {
    return Math.round(Math.min(0.95, Math.max(0.65, 0.65 + (fogDensity - 0.008) * 22)) * 1000) / 1000;
  }
  if (fogDensity <= 0.0082) return 0;
  return Math.round(Math.min(0.78, Math.max(0.32, 0.32 + (fogDensity - 0.0082) * 38)) * 1000) / 1000;
}
