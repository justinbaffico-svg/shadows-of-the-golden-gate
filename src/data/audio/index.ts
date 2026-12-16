import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import {
  AmbientLoopCueIdSchema,
  CANONICAL_ZONES,
  CharactersConfigSchema,
  EraIdSchema,
  FoghornCueIdSchema,
  GOOGLE_VOICE_PRESET_IDS,
  GoogleVoicePresetIdSchema,
  LandmarkIdSchema,
  MusicStemCueIdSchema,
  RoomImpulseReverbIdSchema,
  SoundCueManifestSchema,
  SpeakerIdSchema,
  ZONE_IDS,
  ZoneCodeSchema,
  ZoneIdSchema,
  validateTokenizedText,
  type CharactersConfig,
  type FoghornCueId,
  type GoogleVoicePresetId,
  type SoundCueManifest,
  type ZoneId,
} from "../../contracts/index.js";

const AUDIO_DATA_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT_DIR = resolve(AUDIO_DATA_DIR, "../../..");

function stripDollarSchema(raw: Record<string, unknown>): Record<string, unknown> {
  const copy = { ...raw };
  delete copy.$schema;
  return copy;
}

// ============================================================================
// 1. Zone Soundscape & Adaptive Music Routing Contracts (`zone-soundscape-manifest.json`)
// ============================================================================

export const PrimaryAmbientLayerSchema = z.object({
  cueId: AmbientLoopCueIdSchema,
  baseGainDb: z.number().min(-36).max(6),
  lowPassHz: z.number().min(200).max(20000),
  highPassHz: z.number().min(20).max(2000),
  stereoWidth: z.number().min(0).max(1),
});

export const SecondaryAmbientLayerSchema = z.object({
  cueId: AmbientLoopCueIdSchema,
  baseGainDb: z.number().min(-42).max(0),
  lowPassHz: z.number().min(150).max(20000),
  highPassHz: z.number().min(20).max(2000),
  spatialAnchorNote: z.string().min(5),
});

export const DayNightAcousticCurveSchema = z.object({
  ambientGainOffsetDb: z.number().min(-12).max(12),
  fogLowPassHz: z.number().min(400).max(20000),
  fogDensityFactor: z.number().min(0).max(1),
  windGustModulationDepth: z.number().min(0).max(1),
});

export const Storm1907AcousticCurveSchema = z.object({
  ambientGainOffsetDb: z.number().min(-12).max(12),
  fogLowPassHz: z.number().min(400).max(20000),
  lightningDuckTriggerDb: z.number().min(-18).max(0),
  stormSurgeModulationDepth: z.number().min(0).max(1),
});

export const PositionalFoghornBearingSchema = z.object({
  cueId: FoghornCueIdSchema,
  azimuthDeg: z.number().min(0).lt(360),
  elevationDeg: z.number().min(-45).max(80),
  distanceMeters: z.number().gt(0).max(15000),
  attenuationGainDb: z.number().min(-42).max(0),
  fogLowPassCutoffHz: z.number().min(150).max(12000),
  echoDelayMs: z.number().min(10).max(45000),
  puzzleAcousticRole: z.string().min(5).optional(),
});

export type PositionalFoghornBearing = z.infer<typeof PositionalFoghornBearingSchema>;

export const AdaptiveMusicStatesSchema = z.object({
  exploration: MusicStemCueIdSchema,
  interrogation: MusicStemCueIdSchema,
  puzzle_closeup: MusicStemCueIdSchema,
  stealth_snooping: MusicStemCueIdSchema,
  climax: MusicStemCueIdSchema,
});

export type AdaptiveMusicStateKey = keyof z.infer<typeof AdaptiveMusicStatesSchema>;

export const AdaptiveMusicBarSyncSchema = z.object({
  quantizeTo: z.enum(["bar", "half_bar", "beat"]),
  entryCrossfadeBars: z.number().int().min(1).max(8),
  stateSwitchCrossfadeBeats: z.number().int().min(1).max(16),
  closeupGainOffsetDb: z.number().min(-18).max(3),
  closeupLowPassHz: z.number().min(1000).max(20000),
});

export const ReverbPortalTransitionSchema = z.object({
  targetZoneId: ZoneIdSchema,
  targetReverbId: RoomImpulseReverbIdSchema,
  crossfadeMs: z.number().int().min(100).max(5000),
  doorwayOcclusionLowPassHz: z.number().min(400).max(18000),
});

/** Optional open-air gull calls for a zone. Absent means the zone never hears a gull. Calls are
 * scheduled at random 25 to 90 s gaps; at night only `nightProbability` of the due calls are made. */
export const ZoneSeagullsSchema = z.object({
  /** Level of a call heard at 25 m; farther calls are quieter. */
  gainDb: z.number().min(-40).max(-6),
  nightProbability: z.number().min(0).max(0.5),
});

export type ZoneSeagulls = z.infer<typeof ZoneSeagullsSchema>;

export const ZoneSoundscapeEntrySchema = z.object({
  zoneId: ZoneIdSchema,
  zoneCode: ZoneCodeSchema,
  landmarkId: LandmarkIdSchema,
  era: EraIdSchema,
  isOutdoor: z.boolean(),
  ambientLayers: z.object({
    primary: PrimaryAmbientLayerSchema,
    secondary: SecondaryAmbientLayerSchema.nullable(),
  }),
  environmentCurves: z.object({
    day: DayNightAcousticCurveSchema.nullable(),
    night: DayNightAcousticCurveSchema.nullable(),
    storm_1907: Storm1907AcousticCurveSchema.nullable(),
  }),
  positionalFoghorns: z.array(PositionalFoghornBearingSchema),
  seagulls: ZoneSeagullsSchema.optional(),
  adaptiveMusic: z.object({
    states: AdaptiveMusicStatesSchema,
    barSync: AdaptiveMusicBarSyncSchema,
  }),
  reverbTransitions: z.object({
    defaultReverbId: RoomImpulseReverbIdSchema,
    wetLevel: z.number().min(0).max(0.75),
    dryLevel: z.number().min(0.4).max(1.0),
    portals: z.array(ReverbPortalTransitionSchema),
  }),
});

export type ZoneSoundscapeEntry = z.infer<typeof ZoneSoundscapeEntrySchema>;

export const ZoneSoundscapeManifestSchema = z
  .object({
    schemaVersion: z.literal("1.0.0"),
    speedOfSoundFogMetersPerSec: z.number().min(320).max(355),
    zones: z.array(ZoneSoundscapeEntrySchema).length(ZONE_IDS.length),
  })
  .superRefine((manifest, ctx) => {
    const seenZones = new Set<ZoneId>();
    for (const entry of manifest.zones) {
      if (seenZones.has(entry.zoneId)) {
        ctx.addIssue({
          code: "custom",
          path: ["zones", entry.zoneId],
          message: `Duplicate zone soundscape entry for "${entry.zoneId}".`,
        });
      }
      seenZones.add(entry.zoneId);

      const canonical = CANONICAL_ZONES[entry.zoneId];
      if (entry.zoneCode !== canonical.zoneCode) {
        ctx.addIssue({
          code: "custom",
          path: ["zones", entry.zoneId, "zoneCode"],
          message: `zoneCode "${entry.zoneCode}" does not match canonical "${canonical.zoneCode}".`,
        });
      }
      if (entry.landmarkId !== canonical.landmarkId) {
        ctx.addIssue({
          code: "custom",
          path: ["zones", entry.zoneId, "landmarkId"],
          message: `landmarkId "${entry.landmarkId}" does not match canonical "${canonical.landmarkId}".`,
        });
      }
      if (entry.era !== canonical.era) {
        ctx.addIssue({
          code: "custom",
          path: ["zones", entry.zoneId, "era"],
          message: `era "${entry.era}" does not match canonical "${canonical.era}".`,
        });
      }
      if (entry.isOutdoor !== canonical.isOutdoor) {
        ctx.addIssue({
          code: "custom",
          path: ["zones", entry.zoneId, "isOutdoor"],
          message: `isOutdoor (${String(entry.isOutdoor)}) does not match canonical (${String(canonical.isOutdoor)}).`,
        });
      }
      if (entry.reverbTransitions.defaultReverbId !== canonical.defaultReverbImpulse) {
        ctx.addIssue({
          code: "custom",
          path: ["zones", entry.zoneId, "reverbTransitions", "defaultReverbId"],
          message: `defaultReverbId "${entry.reverbTransitions.defaultReverbId}" must match CANONICAL_ZONES "${canonical.defaultReverbImpulse}".`,
        });
      }

      // Check Day/Night/1907 curve alignment with supportedTimesOfDay
      for (const tod of ["day", "night", "storm_1907"] as const) {
        const shouldExist = canonical.supportedTimesOfDay.includes(tod);
        const exists = entry.environmentCurves[tod] !== null;
        if (shouldExist !== exists) {
          ctx.addIssue({
            code: "custom",
            path: ["zones", entry.zoneId, "environmentCurves", tod],
            message: `Zone "${entry.zoneId}" environmentCurves.${tod} presence (${String(exists)}) must match supportedTimesOfDay (${canonical.supportedTimesOfDay.join(", ")}).`,
          });
        }
      }

      // Check portal transitions cover all adjacentWalkableZones
      const portalTargets = new Set(entry.reverbTransitions.portals.map((p) => p.targetZoneId));
      for (const adj of canonical.adjacentWalkableZones) {
        if (!portalTargets.has(adj)) {
          ctx.addIssue({
            code: "custom",
            path: ["zones", entry.zoneId, "reverbTransitions", "portals"],
            message: `Zone "${entry.zoneId}" is missing a reverb portal transition to adjacent walkable zone "${adj}".`,
          });
        }
      }
      for (const portal of entry.reverbTransitions.portals) {
        const targetCanonical = CANONICAL_ZONES[portal.targetZoneId];
        if (portal.targetReverbId !== targetCanonical.defaultReverbImpulse) {
          ctx.addIssue({
            code: "custom",
            path: ["zones", entry.zoneId, "reverbTransitions", "portals"],
            message: `Portal from "${entry.zoneId}" to "${portal.targetZoneId}" specifies "${portal.targetReverbId}" instead of "${targetCanonical.defaultReverbImpulse}".`,
          });
        }
      }

      // Gulls are open-air and modern only: never indoors, underground, or in the 1907 storm.
      if (entry.seagulls && (!entry.isOutdoor || entry.era !== "2026")) {
        ctx.addIssue({
          code: "custom",
          path: ["zones", entry.zoneId, "seagulls"],
          message: `Zone "${entry.zoneId}" sets seagulls but is not an outdoor 2026 zone.`,
        });
      }

      // Check unique foghorn bearings within a zone
      const seenFoghorns = new Set<FoghornCueId>();
      for (const fh of entry.positionalFoghorns) {
        if (seenFoghorns.has(fh.cueId)) {
          ctx.addIssue({
            code: "custom",
            path: ["zones", entry.zoneId, "positionalFoghorns"],
            message: `Duplicate positional foghorn "${fh.cueId}" in zone "${entry.zoneId}".`,
          });
        }
        seenFoghorns.add(fh.cueId);
      }
    }

    for (const zId of ZONE_IDS) {
      if (!seenZones.has(zId)) {
        ctx.addIssue({
          code: "custom",
          path: ["zones"],
          message: `Missing required ZoneId "${zId}" in zone-soundscape-manifest.json.`,
        });
      }
    }
  });

export type ZoneSoundscapeManifest = z.infer<typeof ZoneSoundscapeManifestSchema>;

// ============================================================================
// 2. Voice Cast Profiles Contracts (`voice-cast-profiles.json`)
// ============================================================================

export const VoiceCastPresetProfileSchema = z.object({
  presetId: GoogleVoicePresetIdSchema,
  defaultSpeakerId: SpeakerIdSchema,
  characterRoleToken: z.string().min(3),
  era: EraIdSchema,
  vocalRegister: z.enum([
    "soprano",
    "mezzo_soprano",
    "alto",
    "contralto",
    "tenor",
    "baritone",
    "bass",
  ]),
  googleCloudTts: z.object({
    provider: z.literal("google_chirp3_hd_and_gemini_tts"),
    languageCode: z.string().regex(/^[a-z]{2}-[A-Z]{2}$/),
    chirp3HdVoiceName: z.string().min(5),
    geminiTtsModel: z.string().min(5),
    geminiPrebuiltVoice: z.string().min(2),
    baseSpeakingRate: z.number().min(0.7).max(1.35),
    basePitchSemitones: z.number().min(-6).max(6),
    volumeGainDb: z.number().min(-12).max(6),
    personaSystemInstruction: z.string().min(15),
    dspPostProcessHint: z.string().min(3),
  }),
  webSpeechFallback: z.object({
    lang: z.string().regex(/^[a-z]{2}-[A-Z]{2}$/),
    preferredVoiceNames: z.array(z.string().min(1)).min(1),
    pitch: z.number().min(0.5).max(1.6),
    rate: z.number().min(0.7).max(1.35),
  }),
});

export type VoiceCastPresetProfile = z.infer<typeof VoiceCastPresetProfileSchema>;

export const VoiceCastProfilesManifestSchema = z
  .object({
    schemaVersion: z.literal("1.0.0"),
    outputFormat: z.object({
      sampleRateHz: z.literal(48000),
      channels: z.literal(1),
      channelLayout: z.literal("mono"),
      primaryEncoding: z.object({
        container: z.literal("ogg_opus"),
        extension: z.literal(".opus"),
        googleAudioEncoding: z.literal("OGG_OPUS"),
        targetBitrateKbps: z.number().int().min(16).max(96),
        estimatedBytesPerSpokenChar: z.number().int().min(60).max(600),
      }),
      fallbackEncoding: z.object({
        container: z.literal("mp3"),
        extension: z.literal(".mp3"),
        googleAudioEncoding: z.enum(["MP3", "MP3_64_KBPS"]),
        targetBitrateKbps: z.number().int().min(32).max(192),
      }),
      loudnessTargetLufs: z.number().min(-24).max(-12),
      truePeakCeilingDbtp: z.number().min(-6).max(-0.5),
      drySignalPolicy: z.string().min(10),
    }),
    visemeAndWordTiming: z.object({
      enabled: z.boolean(),
      wordBoundaryTimepoints: z.boolean(),
      phonemeVisemeTimepoints: z.boolean(),
      portraitLipSyncFps: z.number().int().min(15).max(60),
      subtitleLeadInMs: z.number().int().min(0).max(250),
      subtitleHoldTailMs: z.number().int().min(0).max(1000),
      visemeSet: z.string().min(3),
      mouthShapes: z.array(z.string().min(1)).min(5),
    }),
    presets: z.array(VoiceCastPresetProfileSchema).length(GOOGLE_VOICE_PRESET_IDS.length),
  })
  .superRefine((manifest, ctx) => {
    const seenPresets = new Set<GoogleVoicePresetId>();
    for (const preset of manifest.presets) {
      if (seenPresets.has(preset.presetId)) {
        ctx.addIssue({
          code: "custom",
          path: ["presets", preset.presetId],
          message: `Duplicate voice preset "${preset.presetId}" in voice-cast-profiles.json.`,
        });
      }
      seenPresets.add(preset.presetId);
    }
    for (const expectedId of GOOGLE_VOICE_PRESET_IDS) {
      if (!seenPresets.has(expectedId)) {
        ctx.addIssue({
          code: "custom",
          path: ["presets"],
          message: `Missing required GoogleVoicePresetId "${expectedId}" in voice-cast-profiles.json.`,
        });
      }
    }
  });

export type VoiceCastProfilesManifest = z.infer<typeof VoiceCastProfilesManifestSchema>;

// ============================================================================
// 3. Content-Addressed TTS Cache Manifest Schema (`tts-voice-manifest.json`)
// ============================================================================

export const TtsCachedLineEntrySchema = z.object({
  lineId: z.string().min(1),
  act: z.number().int().min(1).max(5).nullable(),
  era: EraIdSchema.nullable(),
  sourceKind: z.enum([
    "dialogue_line",
    "player_choice_line",
    "inspection_bark",
    "document_excerpt",
    "standalone_line",
  ]),
  sourceRef: z.string().min(1),
  speakerId: SpeakerIdSchema,
  googleVoicePreset: GoogleVoicePresetIdSchema,
  stylePrompt: z.string().min(5),
  speakingRate: z.number().min(0.7).max(1.35),
  pitchSemitones: z.number().min(-6).max(6),
  roomImpulseReverb: RoomImpulseReverbIdSchema,
  interpolatedCharCount: z.number().int().min(1),
  estimatedOpusBytes: z.number().int().min(1),
  ttsContentHash: z.string().regex(/^[a-f0-9]{64}$/),
  opusRelPath: z.string().min(1),
  mp3FallbackRelPath: z.string().min(1),
  visemeTimingRelPath: z.string().min(1),
  synthesizedAtIso: z.string().nullable(),
});

export type TtsCachedLineEntry = z.infer<typeof TtsCachedLineEntrySchema>;

export const TtsVoiceManifestSchema = z.object({
  schemaVersion: z.literal("1.0.0"),
  generatedBy: z.literal("scripts/generate-voices.ts"),
  sampleRateHz: z.literal(48000),
  totalLines: z.number().int().min(0),
  totalInterpolatedChars: z.number().int().min(0),
  totalEstimatedOpusBytes: z.number().int().min(0),
  lines: z.record(z.string().min(1), TtsCachedLineEntrySchema),
});

export type TtsVoiceManifest = z.infer<typeof TtsVoiceManifestSchema>;

// ============================================================================
// 4. Typed Loaders & Cross-Manifest Acoustic Integrity Verifier
// ============================================================================

export function loadSoundCueManifest(
  manifestPath = resolve(AUDIO_DATA_DIR, "sound-cue-manifest.json"),
): SoundCueManifest {
  const raw = JSON.parse(readFileSync(manifestPath, "utf8")) as Record<string, unknown>;
  return SoundCueManifestSchema.parse(stripDollarSchema(raw));
}

export function loadZoneSoundscapeManifest(
  manifestPath = resolve(AUDIO_DATA_DIR, "zone-soundscape-manifest.json"),
): ZoneSoundscapeManifest {
  const raw = JSON.parse(readFileSync(manifestPath, "utf8")) as Record<string, unknown>;
  return ZoneSoundscapeManifestSchema.parse(stripDollarSchema(raw));
}

export function loadVoiceCastProfilesManifest(
  manifestPath = resolve(AUDIO_DATA_DIR, "voice-cast-profiles.json"),
): VoiceCastProfilesManifest {
  const raw = JSON.parse(readFileSync(manifestPath, "utf8")) as Record<string, unknown>;
  return VoiceCastProfilesManifestSchema.parse(stripDollarSchema(raw));
}

export interface AudioSuiteValidationResult {
  readonly soundCueManifest: SoundCueManifest;
  readonly zoneSoundscapeManifest: ZoneSoundscapeManifest;
  readonly voiceCastProfiles: VoiceCastProfilesManifest;
}

/**
 * Validates `sound-cue-manifest.json`, `zone-soundscape-manifest.json`, and
 * `voice-cast-profiles.json` both individually AND cross-referentially against
 * `CANONICAL_ZONES` and `config/characters.json` (zero hardcoded names).
 */
export function validateAudioDataSuite(
  charactersConfig?: CharactersConfig,
): AudioSuiteValidationResult {
  const config =
    charactersConfig ??
    CharactersConfigSchema.parse(
      JSON.parse(readFileSync(resolve(REPO_ROOT_DIR, "config/characters.json"), "utf8")),
    );

  const soundCueManifest = loadSoundCueManifest();
  const zoneSoundscapeManifest = loadZoneSoundscapeManifest();
  const voiceCastProfiles = loadVoiceCastProfilesManifest();

  const errors: string[] = [];

  const ambientById = new Map(soundCueManifest.ambientLoops.map((a) => [a.cueId, a]));
  const stemById = new Map(soundCueManifest.musicStems.map((m) => [m.cueId, m]));
  const foghornById = new Map(soundCueManifest.foghorns.map((f) => [f.cueId, f]));

  // Cross-check bidirectional zone <-> ambient / music / foghorn consistency
  for (const zoneEntry of zoneSoundscapeManifest.zones) {
    const primaryLoop = ambientById.get(zoneEntry.ambientLayers.primary.cueId);
    if (!primaryLoop) {
      errors.push(
        `[ZoneSoundscape:${zoneEntry.zoneId}] Unknown primary ambient "${zoneEntry.ambientLayers.primary.cueId}".`,
      );
    } else {
      if (!primaryLoop.zoneIds.includes(zoneEntry.zoneId)) {
        errors.push(
          `[ZoneSoundscape:${zoneEntry.zoneId}] Primary ambient "${primaryLoop.cueId}" does not list "${zoneEntry.zoneId}" in sound-cue-manifest.json zoneIds.`,
        );
      }
      if (primaryLoop.era !== zoneEntry.era) {
        errors.push(
          `[ZoneSoundscape:${zoneEntry.zoneId}] Primary ambient "${primaryLoop.cueId}" era "${primaryLoop.era}" mismatches zone era "${zoneEntry.era}".`,
        );
      }
    }

    if (zoneEntry.ambientLayers.secondary) {
      const secLoop = ambientById.get(zoneEntry.ambientLayers.secondary.cueId);
      if (!secLoop) {
        errors.push(
          `[ZoneSoundscape:${zoneEntry.zoneId}] Unknown secondary ambient "${zoneEntry.ambientLayers.secondary.cueId}".`,
        );
      } else if (secLoop.era !== zoneEntry.era) {
        errors.push(
          `[ZoneSoundscape:${zoneEntry.zoneId}] Secondary ambient "${secLoop.cueId}" era "${secLoop.era}" mismatches zone era "${zoneEntry.era}".`,
        );
      }
    }

    const explorationStem = stemById.get(zoneEntry.adaptiveMusic.states.exploration);
    if (!explorationStem || !explorationStem.activeInZones.includes(zoneEntry.zoneId)) {
      errors.push(
        `[ZoneSoundscape:${zoneEntry.zoneId}] Exploration stem "${zoneEntry.adaptiveMusic.states.exploration}" must list "${zoneEntry.zoneId}" in sound-cue-manifest.json activeInZones.`,
      );
    }

    // Verify bidirectional foghorn audibility between sound-cue-manifest and zone-soundscape-manifest
    const declaredInZone = new Set(zoneEntry.positionalFoghorns.map((f) => f.cueId));
    for (const fh of soundCueManifest.foghorns) {
      const expectedAudible = fh.audibleInZoneIds.includes(zoneEntry.zoneId);
      const actualAudible = declaredInZone.has(fh.cueId);
      if (expectedAudible !== actualAudible) {
        errors.push(
          `[ZoneSoundscape:${zoneEntry.zoneId}] Foghorn "${fh.cueId}" audibility mismatch: sound-cue-manifest=${String(expectedAudible)} vs zone-soundscape-manifest=${String(actualAudible)}.`,
        );
      }
    }

    for (const fhBearing of zoneEntry.positionalFoghorns) {
      if (!foghornById.has(fhBearing.cueId)) {
        errors.push(
          `[ZoneSoundscape:${zoneEntry.zoneId}] Unknown foghorn "${fhBearing.cueId}".`,
        );
      }
    }
  }

  // Zero Hardcoded Character/Brand Names Check across all prose fields
  const checkText = (label: string, text: string | undefined) => {
    if (!text) return;
    for (const issue of validateTokenizedText(text, config)) {
      errors.push(`[${label}] ${issue.message}`);
    }
  };

  for (const fh of soundCueManifest.foghorns) {
    checkText(`soundCue.foghorn.${fh.cueId}.stationName`, fh.stationName);
    checkText(`soundCue.foghorn.${fh.cueId}.note`, fh.spectrogramSignatureNote);
  }
  for (const amb of soundCueManifest.ambientLoops) {
    checkText(`soundCue.ambient.${amb.cueId}`, amb.description);
  }
  for (const rev of soundCueManifest.reverbImpulses) {
    checkText(`soundCue.reverb.${rev.reverbId}`, rev.acousticCharacter);
  }
  for (const sfx of soundCueManifest.foleySfx) {
    checkText(`soundCue.sfx.${sfx.cueId}`, sfx.description);
  }
  for (const zEntry of zoneSoundscapeManifest.zones) {
    checkText(
      `zoneSoundscape.${zEntry.zoneId}.secondaryNote`,
      zEntry.ambientLayers.secondary?.spatialAnchorNote,
    );
    for (const fh of zEntry.positionalFoghorns) {
      checkText(`zoneSoundscape.${zEntry.zoneId}.${fh.cueId}.role`, fh.puzzleAcousticRole);
    }
  }
  for (const preset of voiceCastProfiles.presets) {
    checkText(`voicePreset.${preset.presetId}.role`, preset.characterRoleToken);
    checkText(
      `voicePreset.${preset.presetId}.instruction`,
      preset.googleCloudTts.personaSystemInstruction,
    );
    for (const fallbackVoice of preset.webSpeechFallback.preferredVoiceNames) {
      checkText(`voicePreset.${preset.presetId}.webSpeech`, fallbackVoice);
    }
  }

  if (errors.length > 0) {
    throw new Error(`Audio Data Suite Validation Failed:\n  - ${errors.join("\n  - ")}`);
  }

  return {
    soundCueManifest,
    zoneSoundscapeManifest,
    voiceCastProfiles,
  };
}
