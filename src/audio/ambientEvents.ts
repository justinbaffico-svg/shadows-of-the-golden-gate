import type { FoghornCueId } from "../contracts/audio.js";
import type { TimeOfDay } from "../contracts/zones.js";
import type { PositionalFoghornBearing, ZoneSoundscapeEntry } from "../data/audio/index.js";

/** Pure, WebAudio-free scheduling rules for everything in the ambient bed that is an event
 * (foghorns, gull calls, drips, barks, gusts). Every function takes a random source so tests
 * are deterministic and the engine can inject a seeded one. */
export type Random = () => number;
export interface GapRange { readonly minSec: number; readonly maxSec: number }
export const uniform = (random: Random, lo: number, hi: number): number => lo + (hi - lo) * random();
export const nextGap = (random: Random, range: GapRange): number => uniform(random, range.minSec, range.maxSec);
export const pickIndex = (random: Random, length: number): number => Math.min(length - 1, Math.floor(random() * length));

// ---------------------------------------------------------------------------
// Texture events
// ---------------------------------------------------------------------------

export type AmbientTexture = "rain" | "wind" | "hum" | "quiet" | "surf" | "wharf" | "cable" | "calliope" | "machine"
  | "bridge" | "cave" | "storm" | "dynamo" | "lagoon" | "cistern";

/** Random gap range between accent events, per texture. `null` means the texture is a sustained
 * bed with no accents at all. A range, never a number: nothing here can be a fixed period. */
export const AMBIENT_EVENT_GAPS: Readonly<Record<AmbientTexture, GapRange | null>> = {
  rain: { minSec: .35, maxSec: 5 },
  wind: { minSec: 5, maxSec: 16 },
  hum: null,
  quiet: { minSec: 8, maxSec: 30 },
  surf: { minSec: 6, maxSec: 20 },
  wharf: { minSec: 8, maxSec: 30 },
  cable: null,
  calliope: { minSec: 6, maxSec: 22 },
  machine: null,
  bridge: null,
  cave: { minSec: 1.5, maxSec: 9 },
  storm: { minSec: 14, maxSec: 55 },
  dynamo: null,
  lagoon: { minSec: 4, maxSec: 18 },
  cistern: { minSec: 3, maxSec: 12 },
};
/** Storm drips on top of thunder, and the rain texture's own sparse drips, are separate streams. */
export const STORM_DRIP_GAP: GapRange = { minSec: .7, maxSec: 6 };
/** Slow, random level and tone drift of every bed. Each ramp lasts exactly its drawn gap. */
export const AMBIENT_DRIFT_GAP: GapRange = { minSec: 2.5, maxSec: 8 };
/** Length of the looped noise buffer; the seam is an equal-power crossfade of this length. */
export const NOISE_LOOP_SEC = 9;
export const NOISE_SEAM_SEC = .75;

/** The only fixed period in the ambient layer: a wall clock is meant to be steady, quiet and
 * clearly a clock. It belongs to the parlor cue's description and nothing else. */
export const AMBIENT_CLOCK = { cueId: "amb_victorian_parlor_clock_rain", periodSec: 1, tickHz: 1480, tockHz: 1120, gain: .0045 } as const;

/** Event times a texture would produce over `horizonSec` (used by tests, and the same gap rule the engine runs). */
export function planAmbientEvents(range: GapRange, random: Random, horizonSec: number, startSec = 0): number[] {
  const times: number[] = [];
  for (let t = startSec + nextGap(random, range); t < horizonSec; t += nextGap(random, range)) times.push(t);
  return times;
}

// ---------------------------------------------------------------------------
// Foghorns
// ---------------------------------------------------------------------------

/** A horn is a rare, distant event. Gaps are drawn, never fixed. */
export const FOGHORN_GAP_SEC: GapRange = { minSec: 35, maxSec: 110 };
export const FOGHORN_FIRST_DELAY_SEC: GapRange = { minSec: 15, maxSec: 60 };
export const FOGHORN_LEVEL_JITTER_DB = 3;
export const FOGHORN_PITCH_JITTER = .02;
export const HARBOR_BELL_CUE: FoghornCueId = "foghorn_pier43_harbor_bell";
export const FOGHORN_BASE_DB = { bell: -14, horn: -7 } as const;
/** Enclosed rooms: a horn is a dull, much quieter thud through the walls, and one that the
 * authored data already places below `inaudibleBelowDb` is not heard at all. */
export const ENCLOSED_FOGHORN = { extraGainDb: -12, lowPassHz: 320, inaudibleBelowDb: -20 } as const;

export interface AudibleFoghorn { cueId: FoghornCueId; bearing: PositionalFoghornBearing; extraGainDb: number; lowPassHz: number }
export interface FoghornPick extends AudibleFoghorn { gainDb: number; pitchRatio: number }

/** Which horns a zone can hear: only its authored bearings. No bearings, no horn. */
export function audibleFoghorns(zone: Pick<ZoneSoundscapeEntry, "isOutdoor" | "positionalFoghorns">): AudibleFoghorn[] {
  const result: AudibleFoghorn[] = [];
  for (const bearing of zone.positionalFoghorns) {
    if (zone.isOutdoor) result.push({ cueId: bearing.cueId, bearing, extraGainDb: 0, lowPassHz: bearing.fogLowPassCutoffHz });
    else if (bearing.attenuationGainDb > ENCLOSED_FOGHORN.inaudibleBelowDb) {
      result.push({ cueId: bearing.cueId, bearing, extraGainDb: ENCLOSED_FOGHORN.extraGainDb,
        lowPassHz: Math.min(bearing.fogLowPassCutoffHz, ENCLOSED_FOGHORN.lowPassHz) });
    }
  }
  return result;
}

export class FoghornPlanner {
  private last: FoghornCueId | undefined;
  constructor(private readonly random: Random) {}
  firstDelaySec(): number { return nextGap(this.random, FOGHORN_FIRST_DELAY_SEC); }
  gapSec(): number { return nextGap(this.random, FOGHORN_GAP_SEC); }
  /** Random horn among the audible ones, never the same twice in a row when another is available. */
  pick(candidates: readonly AudibleFoghorn[]): FoghornPick | undefined {
    if (candidates.length === 0) return undefined;
    const pool = candidates.length > 1 ? candidates.filter(c => c.cueId !== this.last) : candidates;
    const choice = pool[pickIndex(this.random, pool.length)]!;
    this.last = choice.cueId;
    const base = choice.cueId === HARBOR_BELL_CUE ? FOGHORN_BASE_DB.bell : FOGHORN_BASE_DB.horn;
    return { ...choice,
      gainDb: base + choice.extraGainDb + uniform(this.random, -FOGHORN_LEVEL_JITTER_DB, FOGHORN_LEVEL_JITTER_DB),
      pitchRatio: 1 + uniform(this.random, -FOGHORN_PITCH_JITTER, FOGHORN_PITCH_JITTER) };
  }
}

// ---------------------------------------------------------------------------
// Seagulls
// ---------------------------------------------------------------------------

/** `ZoneSoundscapeEntry.seagulls` as the planner needs it. */
export interface GullConfig { gainDb: number; nightProbability: number }
export const GULL_GAP_SEC: GapRange = { minSec: 25, maxSec: 90 };
export const GULL_FIRST_DELAY_SEC: GapRange = { minSec: 8, maxSec: 45 };
export const GULL_DISTANCE_M = { near: 25, far: 450 } as const;
export const GULL_CRIES = { min: 2, max: 5 } as const;

export interface GullCry { offsetSec: number; durationSec: number; startHz: number; peakHz: number; endHz: number; peakAt: number; level: number }
export interface GullCallPlan {
  azimuthDeg: number; elevationDeg: number; distanceM: number; gainDb: number; lowPassHz: number;
  cries: GullCry[]; totalSec: number;
}

/** Gulls belong to open-air 2026 zones that carry the field, and never to the 1907 storm. */
export function gullsActive(zone: Pick<ZoneSoundscapeEntry, "isOutdoor" | "era" | "seagulls">, timeOfDay: TimeOfDay): GullConfig | undefined {
  if (!zone.seagulls || !zone.isOutdoor || zone.era !== "2026" || timeOfDay === "storm_1907") return undefined;
  return zone.seagulls;
}

/** One call: 2 to 5 short cries, each call different in pitch, speed and count. Far calls are
 * more likely than near ones (sqrt skews the distance draw toward `far`). */
export function planGullCall(random: Random, config: Pick<GullConfig, "gainDb">): GullCallPlan {
  const distanceM = GULL_DISTANCE_M.near + (GULL_DISTANCE_M.far - GULL_DISTANCE_M.near) * Math.sqrt(random());
  const count = GULL_CRIES.min + pickIndex(random, GULL_CRIES.max - GULL_CRIES.min + 1);
  const speed = uniform(random, .8, 1.35), pitchScale = uniform(random, .82, 1.22);
  const shape = pickIndex(random, 3); // 0 kee-yah, 1 descending, 2 rising
  const cries: GullCry[] = [];
  let cursor = 0;
  for (let i = 0; i < count; i++) {
    const base = uniform(random, 1500, 2300) * pitchScale * uniform(random, .94, 1.06);
    const durationSec = uniform(random, .28, .6) / speed;
    const [startHz, peakHz, endHz, peakAt] = shape === 0 ? [base * .9, base * 1.4, base * .65, .25]
      : shape === 1 ? [base * 1.25, base * 1.3, base * .7, .1] : [base * .8, base * 1.35, base * 1.1, .8] as const;
    cries.push({ offsetSec: cursor, durationSec, startHz, peakHz, endHz, peakAt, level: 1 - i * uniform(random, 0, .12) });
    cursor += durationSec + uniform(random, .12, .45) / speed;
  }
  return {
    azimuthDeg: uniform(random, 0, 360), elevationDeg: uniform(random, 5, 35), distanceM,
    gainDb: Math.max(-60, config.gainDb - 12 * Math.log10(distanceM / GULL_DISTANCE_M.near) + uniform(random, -2, 2)),
    lowPassHz: Math.max(2600, Math.min(8500, 9000 - distanceM * 14)),
    cries, totalSec: cursor,
  };
}

export class GullPlanner {
  constructor(private readonly random: Random, private readonly config: GullConfig, private readonly night: boolean) {}
  /** Seconds until the next audible call. At night most due calls are simply not made, so the
   * wait is several gaps long on average (1 / nightProbability gaps). */
  private wait(first: boolean): number {
    let total = first ? nextGap(this.random, GULL_FIRST_DELAY_SEC) : nextGap(this.random, GULL_GAP_SEC);
    for (let guard = 0; this.night && this.random() >= this.config.nightProbability && guard < 400; guard++) total += nextGap(this.random, GULL_GAP_SEC);
    return total;
  }
  firstDelaySec(): number { return this.wait(true); }
  gapSec(): number { return this.wait(false); }
  call(): GullCallPlan { return planGullCall(this.random, this.config); }
}

// ---------------------------------------------------------------------------
// Weather heard indoors
// ---------------------------------------------------------------------------

/** Textures that are the outdoor weather itself (rain, wind and the wind or water noise of the sea
 * and the lagoon). Everything else is a room's own tone (clock, hum, drips, machinery) and never sheltered. */
export const WEATHER_TEXTURES: ReadonlySet<AmbientTexture> = new Set<AmbientTexture>(["rain", "wind", "storm", "surf", "bridge", "lagoon"]);
export interface WeatherShelter { readonly lowPassHz: number; readonly attenuationDb: number }
/** One rule for every zone with `isOutdoor: false`: weather arrives through walls and windows, so it is
 * low-passed and brought down. Basements, vaults, bunkers and caves (known by their reverb room) are darker and quieter. */
export const INDOOR_WEATHER = {
  room: { lowPassHz: 1200, attenuationDb: 11 },
  buried: { lowPassHz: 700, attenuationDb: 14 },
  buriedReverb: /cellar|vault|bunker|cave|underground|masonry/,
  /** Crossfade when a zone change crosses between indoor and outdoor weather. */
  crossfadeSec: .6,
} as const satisfies { room: WeatherShelter; buried: WeatherShelter; buriedReverb: RegExp; crossfadeSec: number };

/** The weather treatment for a zone: none outdoors. `outdoorOverride` lets the audition page A/B one zone. */
export function weatherShelter(zone: Pick<ZoneSoundscapeEntry, "isOutdoor" | "reverbTransitions">, outdoorOverride?: boolean): WeatherShelter | undefined {
  if (outdoorOverride ?? zone.isOutdoor) return undefined;
  return INDOOR_WEATHER.buriedReverb.test(zone.reverbTransitions.defaultReverbId) ? INDOOR_WEATHER.buried : INDOOR_WEATHER.room;
}
