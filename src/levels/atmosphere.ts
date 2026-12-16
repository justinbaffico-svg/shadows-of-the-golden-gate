import type { BayWeather } from "../state/bay-weather.js";
import type { AtmosphereLook, LevelAtmosphere } from "./types.js";

/**
 * Resolved look of a level for one zone and time of day (Phase 4c).
 *
 * A level states its outdoor look once (`LevelAtmosphere`), optionally with night overrides.
 * Zones that are not open to the sky (caves, cellars, vaults, bunkers) override the parts
 * that differ under `zones`, so a cellar is no longer lit and fogged like the street above it.
 *
 * Precedence, lowest to highest: level day, level night (at night), zone day, zone night (at
 * night). A zone's day values therefore also hold at night unless the zone gives night values:
 * a cave is as dark at noon as at midnight.
 */

export interface ResolvedKeyLight {
  readonly color: string;
  readonly intensity: number;
  /** Direction the light travels (from the sun or moon toward the ground), level space. */
  readonly direction: readonly [number, number, number];
}

export interface ResolvedAtmosphere {
  readonly environmentIntensity: number | undefined;
  readonly fog: { readonly color: string; readonly density: number };
  readonly ambient: { readonly color: string; readonly intensity: number };
  readonly hemisphere: { readonly sky: string; readonly ground: string; readonly intensity: number };
  readonly key: ResolvedKeyLight;
  /** 0 = lamps off (daylight), 1 = full lamp light, pools and lit windows. */
  readonly lampGlow: number;
}

const NO_KEY: ResolvedKeyLight = { color: "#ffffff", intensity: 0, direction: [-0.4, -1, -0.3] };

function overlay(base: ResolvedAtmosphere, look: AtmosphereLook | undefined): ResolvedAtmosphere {
  if (!look) return base;
  return {
    environmentIntensity: look.environmentIntensity ?? base.environmentIntensity,
    fog: look.fog ?? base.fog,
    ambient: look.ambient ?? base.ambient,
    hemisphere: look.hemisphere ?? base.hemisphere,
    key: look.key
      ? { color: look.key.color, intensity: look.key.intensity, direction: look.key.direction ?? base.key.direction }
      : base.key,
    lampGlow: look.lampGlow ?? base.lampGlow,
  };
}

/** The look to render for a player in `zoneId` (null before the first zone is known). */
export function resolveAtmosphere(
  atmosphere: LevelAtmosphere,
  zoneId: string | null | undefined,
  night: boolean,
): ResolvedAtmosphere {
  let look: ResolvedAtmosphere = {
    environmentIntensity: atmosphere.environmentIntensity,
    fog: atmosphere.fog,
    ambient: atmosphere.ambient,
    hemisphere: atmosphere.hemisphere,
    key: atmosphere.key
      ? { color: atmosphere.key.color, intensity: atmosphere.key.intensity, direction: atmosphere.key.direction ?? NO_KEY.direction }
      : NO_KEY,
    lampGlow: atmosphere.lampGlow ?? 0,
  };
  if (night) look = overlay({ ...look, lampGlow: atmosphere.night?.lampGlow ?? 1 }, atmosphere.night);
  const zone = zoneId ? atmosphere.zones?.[zoneId] : undefined;
  if (zone) {
    look = overlay(look, zone);
    if (night) look = overlay(look, zone.night);
  }
  return look;
}

// Scene fog covers actual nearby architecture. Only raise it in open air or
// rooms facing the street. Keep the authored cave, bunker and puzzle lighting.
export function coastalAtmosphere(
  look: ResolvedAtmosphere, zone: string | null, weather: BayWeather | null, night: boolean,
): ResolvedAtmosphere {
  if (!weather || weather === "storm" || !zone) return look;
  const window = zone === "zone_1a_parlor" || zone === "zone_1b_turret_library" || zone === "zone_1c_guest_bedroom";
  if (!window && !OPEN_AIR.has(zone)) return look;
  if (weather === "morning") {
    return {
      ...look,
      fog: { color: "#b4c9d4", density: 0.006 },
      key: { ...look.key, color: "#ffebc5", intensity: look.key.intensity * 1.4 },
      ambient: { ...look.ambient, intensity: look.ambient.intensity * 1.14 },
    };
  }
  const density = window ? (night ? 0.052 : 0.039) : OUTDOOR_DENSITY[weather];
  return { ...look, fog: { ...look.fog, density: Math.max(look.fog.density, density) } };
}

const OPEN_AIR = new Set([
  "zone_2b_battery_overlook", "zone_3a_cable_turnaround", "zone_3b_pier43_boardwalk",
  "zone_4a_fort_courtyard", "zone_4c_barbette_roof", "zone_5a1_lands_end_terrace",
  "zone_5a2_sutro_baths_ruins", "zone_6a_lagoon_pavilion", "zone_6b_whispering_rotunda",
  "zone_7a_alcatraz_powerhouse",
]);
const OUTDOOR_DENSITY = { breaks: 0.009, mist: 0.012, bank: 0.017, thick: 0.022, crossing: 0.024 };

/** Zone ids named under `zones` that the level does not host (authoring check for verify:levels). */
export function unknownAtmosphereZones(atmosphere: LevelAtmosphere, zoneIds: readonly string[]): readonly string[] {
  return Object.keys(atmosphere.zones ?? {}).filter((zoneId) => !zoneIds.includes(zoneId));
}
