import { z } from "zod";
import {
  EraIdSchema,
  ROOM_IMPULSE_REVERB_IDS,
  RoomImpulseReverbIdSchema,
  ZoneIdSchema,
  type RoomImpulseReverbId,
} from "./zones.js";

export { ROOM_IMPULSE_REVERB_IDS, RoomImpulseReverbIdSchema, type RoomImpulseReverbId };

/**
 * Canonical San Francisco Soundscape, Foghorn Acoustics & Music Stem Contracts
 * (`docs/06-sound-voice-and-graphics-budgets.md`).
 */

export const AUDIO_BUS_IDS = [
  "voice",
  "ambient_3d",
  "foley_sfx",
  "music",
] as const;

export type AudioBusId = (typeof AUDIO_BUS_IDS)[number];
export const AudioBusIdSchema = z.enum(AUDIO_BUS_IDS);

export const FOGHORN_CUE_IDS = [
  "foghorn_gg_south_tower",
  "foghorn_gg_mid_span",
  "foghorn_lime_point",
  "foghorn_alcatraz_north",
  "foghorn_pier43_harbor_bell",
] as const;

export type FoghornCueId = (typeof FOGHORN_CUE_IDS)[number];
export const FoghornCueIdSchema = z.enum(FOGHORN_CUE_IDS);

export const AMBIENT_LOOP_CUE_IDS = [
  "amb_victorian_parlor_clock_rain",
  "amb_victorian_turret_fog_wind",
  "amb_victorian_cellar_hum",
  "amb_presidio_archive_quiet",
  "amb_presidio_eucalyptus_wind_surf",
  "amb_wharf_boardwalk_sealions_chowder",
  "amb_cable_turnaround_rope_hum",
  "amb_penny_arcade_calliope_murmur",
  "amb_underground_sheave_machinery",
  "amb_fort_point_bridge_girders_surf",
  "amb_sutro_ruins_pacific_swells",
  "amb_sea_cave_echoing_tide",
  "amb_1907_cliff_house_thunder_gaslight",
  "amb_1907_edison_dynamo_whine",
  "amb_palace_lagoon_night_breeze",
  "amb_alcatraz_midnight_fog_cistern",
] as const;

export type AmbientLoopCueId = (typeof AMBIENT_LOOP_CUE_IDS)[number];
export const AmbientLoopCueIdSchema = z.enum(AMBIENT_LOOP_CUE_IDS);

export const MUSIC_STEM_CUE_IDS = [
  "music_stem_01_fog_over_alamo",
  "music_stem_02_presidio_brass_archive",
  "music_stem_03_wharf_tide_and_bells",
  "music_stem_04_fort_point_undertow",
  "music_stem_05_1907_wax_cylinder_waltz",
  "music_stem_06_cerebral_valley_pulse",
  "music_stem_07_snooping_in_the_dark",
  "music_stem_08_citadel_rising_tide",
] as const;

export type MusicStemCueId = (typeof MUSIC_STEM_CUE_IDS)[number];
export const MusicStemCueIdSchema = z.enum(MUSIC_STEM_CUE_IDS);

/**
 * Interface cues for the puzzle push-in (docs/12 section 2.4 and 7): quiet, unpitched, and
 * re-rendered with a different seed on every play. Triggered from the presentation phases.
 */
export const PUZZLE_PRESENTATION_CUE_IDS = [
  "sfx_puzzle_push_in_whoosh",
  "sfx_puzzle_panel_settle",
  "sfx_puzzle_panel_release",
  "sfx_puzzle_camera_return_whoosh",
] as const;

export type PuzzlePresentationCueId = (typeof PUZZLE_PRESENTATION_CUE_IDS)[number];

export const FOLEY_SFX_CUE_IDS = [
  "sfx_floorboard_creak_02",
  "sfx_locked_latch_rattle",
  "sfx_brass_key_unlock",
  "sfx_knife_switch_clunk",
  "sfx_glass_fuse_blow",
  "sfx_electric_arc_buzz",
  "sfx_dumbwaiter_pulley_glide",
  "sfx_pocket_door_rumble",
  "sfx_telegraph_paper_rustle",
  "sfx_wigwag_disc_click",
  "sfx_cable_car_bell_single",
  "sfx_cable_car_bell_double",
  "sfx_sourdough_timer_ding",
  "sfx_coin_slot_clink",
  "sfx_oracle_servo_whir",
  "sfx_cannon_traverse_crank",
  "sfx_munition_grate_slam",
  "sfx_sluice_wheel_groan",
  "sfx_stereoscope_thunder_transition",
  "sfx_camera_obscura_lens_slide",
  "sfx_safe_tumbler_click",
  "sfx_exposition_chime_harmonic",
  "sfx_drone_strobe_ambush",
  "sfx_radar_crt_ping",
  "sfx_synchroscope_breaker_lock",
  "sfx_gold_slug_water_plunge",
  "sfx_triad_vault_interlock",
  "sfx_phone_ring_vintage",
  "sfx_notebook_pencil_jot",
  "sfx_wayfarer_ev_glide",
  "sfx_coastal_trail_footsteps",
  ...PUZZLE_PRESENTATION_CUE_IDS,
] as const;

export type FoleySfxCueId = (typeof FOLEY_SFX_CUE_IDS)[number];
export const FoleySfxCueIdSchema = z.enum(FOLEY_SFX_CUE_IDS);

export const SOUND_CUE_IDS = [
  ...FOGHORN_CUE_IDS,
  ...AMBIENT_LOOP_CUE_IDS,
  ...MUSIC_STEM_CUE_IDS,
  ...FOLEY_SFX_CUE_IDS,
] as const;

export type SoundCueId = (typeof SOUND_CUE_IDS)[number];
export const SoundCueIdSchema = z.enum(SOUND_CUE_IDS);

export const BusRoutingPolicySchema = z.object({
  busId: AudioBusIdSchema,
  defaultGainDb: z.number().min(-36).max(6),
  duckedByVoiceDb: z.number().min(-24).max(0),
  spatialPannerEnabled: z.boolean(),
});

export type BusRoutingPolicy = z.infer<typeof BusRoutingPolicySchema>;

export const FoghornBlastSegmentSchema = z.object({
  state: z.enum(["on", "off"]),
  durationSec: z.number().gt(0).max(60),
});

export const FoghornSpecSchema = z.object({
  cueId: FoghornCueIdSchema,
  bus: z.literal("ambient_3d"),
  stationName: z.string().min(1),
  musicalPitch: z.string().regex(/^[A-G](#|b)?[0-6]$/),
  fundamentalHz: z.number().min(30).max(1000),
  harmonicHzList: z.array(z.number().gt(0)).min(1),
  blastPattern: z.array(FoghornBlastSegmentSchema).min(2),
  cyclePeriodSec: z.number().min(4).max(60),
  originZoneId: ZoneIdSchema,
  audibleInZoneIds: z.array(ZoneIdSchema).min(1),
  spectrogramSignatureNote: z.string().min(1),
});

export type FoghornSpec = z.infer<typeof FoghornSpecSchema>;

export const AmbientLoopSpecSchema = z.object({
  cueId: AmbientLoopCueIdSchema,
  bus: z.literal("ambient_3d"),
  era: EraIdSchema,
  zoneIds: z.array(ZoneIdSchema).min(1),
  loopDurationSec: z.number().min(8).max(180),
  crossfadeSec: z.number().min(0.5).max(10),
  description: z.string().min(1),
});

export type AmbientLoopSpec = z.infer<typeof AmbientLoopSpecSchema>;

export const MusicStemSpecSchema = z.object({
  cueId: MusicStemCueIdSchema,
  bus: z.literal("music"),
  era: EraIdSchema,
  bpm: z.number().min(48).max(168),
  timeSignature: z.enum(["4/4", "3/4", "6/8", "5/4"]),
  instrumentation: z.array(z.string().min(1)).min(2),
  moodTag: z.enum([
    "parlor_mystery",
    "military_archive",
    "wharf_waterfront",
    "coastal_suspense",
    "victorian_1907_throwback",
    "ai_tech_noir",
    "stealth_snooping",
    "citadel_finale",
  ]),
  activeInZones: z.array(ZoneIdSchema).min(1),
});

export type MusicStemSpec = z.infer<typeof MusicStemSpecSchema>;

export const RoomImpulseReverbSpecSchema = z.object({
  reverbId: RoomImpulseReverbIdSchema,
  rt60DecaySec: z.number().min(0.08).max(6.5),
  preDelayMs: z.number().min(0).max(120),
  highFreqDampingHz: z.number().min(800).max(18000),
  defaultWetMix: z.number().min(0.02).max(0.75),
  acousticCharacter: z.string().min(1),
});

export type RoomImpulseReverbSpec = z.infer<typeof RoomImpulseReverbSpecSchema>;

export const FoleySfxSpecSchema = z.object({
  cueId: FoleySfxCueIdSchema,
  bus: z.literal("foley_sfx"),
  durationMs: z.number().int().min(40).max(10000),
  isPositional3d: z.boolean(),
  dualSenseHapticSync: z.boolean(),
  description: z.string().min(1),
});

export type FoleySfxSpec = z.infer<typeof FoleySfxSpecSchema>;

export const SoundCueManifestSchema = z
  .object({
    schemaVersion: z.literal("1.0.0"),
    targetSampleRateHz: z.literal(48000),
    voiceDuckingAttenuationDb: z.literal(-5),
    buses: z.array(BusRoutingPolicySchema).length(4),
    foghorns: z.array(FoghornSpecSchema).length(FOGHORN_CUE_IDS.length),
    ambientLoops: z.array(AmbientLoopSpecSchema).length(AMBIENT_LOOP_CUE_IDS.length),
    musicStems: z.array(MusicStemSpecSchema).length(8),
    reverbImpulses: z
      .array(RoomImpulseReverbSpecSchema)
      .length(ROOM_IMPULSE_REVERB_IDS.length),
    foleySfx: z.array(FoleySfxSpecSchema).length(FOLEY_SFX_CUE_IDS.length),
  })
  .superRefine((manifest, ctx) => {
    const ambientBus = manifest.buses.find((b) => b.busId === "ambient_3d");
    const musicBus = manifest.buses.find((b) => b.busId === "music");
    const voiceBus = manifest.buses.find((b) => b.busId === "voice");

    if (!voiceBus || voiceBus.duckedByVoiceDb !== 0) {
      ctx.addIssue({
        code: "custom",
        path: ["buses"],
        message: `Voice bus must exist and never duck itself (duckedByVoiceDb === 0).`,
      });
    }
    if (!ambientBus || ambientBus.duckedByVoiceDb !== -5) {
      ctx.addIssue({
        code: "custom",
        path: ["buses"],
        message: `Per docs/06, ambient_3d bus must duck by exactly -5 dB when voice speaks.`,
      });
    }
    if (!musicBus || musicBus.duckedByVoiceDb !== -5) {
      ctx.addIssue({
        code: "custom",
        path: ["buses"],
        message: `Per docs/06, music bus must duck by exactly -5 dB when voice speaks.`,
      });
    }

    // Verify foghorn blast pattern durations sum to cyclePeriodSec.
    for (const fh of manifest.foghorns) {
      const sum = fh.blastPattern.reduce((acc, seg) => acc + seg.durationSec, 0);
      if (Math.abs(sum - fh.cyclePeriodSec) > 0.001) {
        ctx.addIssue({
          code: "custom",
          path: ["foghorns", fh.cueId],
          message: `Foghorn "${fh.cueId}" blastPattern sum (${sum}s) must equal cyclePeriodSec (${fh.cyclePeriodSec}s).`,
        });
      }
    }

    // Verify uniqueness across all ID collections.
    const checkUnique = (ids: string[], label: string) => {
      const seen = new Set<string>();
      for (const id of ids) {
        if (seen.has(id)) {
          ctx.addIssue({
            code: "custom",
            path: [label],
            message: `Duplicate audio ID "${id}" in ${label}.`,
          });
        }
        seen.add(id);
      }
    };
    checkUnique(
      manifest.foghorns.map((f) => f.cueId),
      "foghorns",
    );
    checkUnique(
      manifest.ambientLoops.map((a) => a.cueId),
      "ambientLoops",
    );
    checkUnique(
      manifest.musicStems.map((m) => m.cueId),
      "musicStems",
    );
    checkUnique(
      manifest.reverbImpulses.map((r) => r.reverbId),
      "reverbImpulses",
    );
    checkUnique(
      manifest.foleySfx.map((s) => s.cueId),
      "foleySfx",
    );
  });

export type SoundCueManifest = z.infer<typeof SoundCueManifestSchema>;
