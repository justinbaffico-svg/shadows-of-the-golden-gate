import type { AudioBusId, SoundCueId, SoundCueManifest } from "../contracts/audio.js";
import type { SpokenLine } from "../contracts/dialogue.js";
import type { TimeOfDay, ZoneId } from "../contracts/zones.js";
import type { AdaptiveMusicStateKey, ZoneSoundscapeManifest } from "../data/audio/index.js";

/** Controller bus names mapped to the Stage 1 manifest's routing IDs. */
export const SOUND_ENGINE_BUS_ROUTES = {
  voice: "voice",
  ambient3d: "ambient_3d",
  sfx: "foley_sfx",
  music: "music",
} as const satisfies Record<string, AudioBusId>;

export type SoundEngineBus = keyof typeof SOUND_ENGINE_BUS_ROUTES;

export interface SoundEngineManifests {
  readonly soundCues: SoundCueManifest;
  readonly zoneSoundscapes: ZoneSoundscapeManifest;
}

export interface SoundEngineController {
  readonly manifests: SoundEngineManifests;
  /** Resume audio from a user gesture. */
  unlock(): Promise<void>;
  /** Linear volume in [0, 1], independent of the bus's muted state. */
  setBusVolume(bus: SoundEngineBus, volume: number): void;
  setBusMuted(bus: SoundEngineBus, muted: boolean): void;
  setZone(zoneId: ZoneId, timeOfDay: TimeOfDay): void;
  setMusicState(state: AdaptiveMusicStateKey): void;
  playCue(cueId: SoundCueId): void;
  /** Resolves when playback or its timed subtitle fallback finishes. */
  playVoiceLine(line: SpokenLine): Promise<void>;
  stopVoiceLine(): void;
  dispose(): void;
}
