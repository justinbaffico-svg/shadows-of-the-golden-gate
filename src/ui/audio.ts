import { useEffect } from "react";
import { startPresentationSounds } from "../puzzles/presentation/sounds.js";
import { createStore } from "zustand/vanilla";
import { SoundEngine, type LipSyncFrame, type SubtitleFrame } from "../audio/index.js";
import type { AdaptiveMusicStateKey } from "../data/audio/index.js";
import {
  AUDIO_BUS_KEYS,
  activeIsolationRegion,
  gameStore,
  getCharactersConfig,
  settingsStore,
  useStoreSelector,
  type GameState,
} from "../state/index.js";

/**
 * HUD ⇄ `SoundEngine` wiring.
 *
 * One engine instance for the whole app. It allocates no `AudioContext` until `unlockAudio()`
 * runs inside a user gesture, and it keeps working as a subtitle-only timer when Web Audio is
 * unavailable, so the Dialogue Panel never has to special-case silence.
 */

interface VoiceState {
  readonly subtitle: SubtitleFrame | null;
  readonly lip: LipSyncFrame | null;
  readonly speaking: boolean;
}

export const voiceStore = createStore<VoiceState>(() => ({
  subtitle: null,
  lip: null,
  speaking: false,
}));

export function useVoiceState<T>(selector: (state: VoiceState) => T): T {
  return useStoreSelector(voiceStore, selector);
}

let engine: SoundEngine | null = null;

export function getSoundEngine(): SoundEngine {
  if (!engine) {
    engine = new SoundEngine({
      characters: getCharactersConfig(),
      onSubtitle: (subtitle) => voiceStore.setState({ subtitle }),
      onLipSync: (lip) => voiceStore.setState({ lip }),
      onSpeakingChange: (speaking) => voiceStore.setState({ speaking }),
    });
    const audio = engine;
    gameStore.services.playCue = (cueId) => {
      try {
        audio.playCue(cueId);
      } catch {
        // A cue the current zone cannot place is not worth interrupting play for.
      }
    };
    startPresentationSounds((cueId) => gameStore.services.playCue?.(cueId));
  }
  return engine;
}

/** Call from a click / tap / button-press handler: browsers only start audio on a gesture. */
export function unlockAudio(): void {
  void getSoundEngine()
    .unlock()
    .catch(() => undefined);
}

/** Which adaptive music stem the current moment calls for. */
export function musicStateFor(state: Pick<GameState, "progress" | "dialogue" | "activePuzzle">): AdaptiveMusicStateKey {
  if (state.activePuzzle) return "puzzle_closeup";
  const { progress } = state;
  if (activeIsolationRegion(progress) === "alcatraz_endgame") return "climax";
  const snooping = progress.flags.some((flag) => flag.startsWith("snoop_") && flag.endsWith("_active"));
  if (snooping || progress.flags.includes("trapped_in_fort_point_magazine")) return "stealth_snooping";
  if (state.dialogue && state.dialogue.source !== "phone") return "interrogation";
  return "exploration";
}

/** Keeps buses, zone soundscape and adaptive music in step with settings and story state. */
export function useAudioSync(): void {
  useEffect(() => {
    const audio = getSoundEngine();

    const applySettings = () => {
      const settings = settingsStore.getState();
      for (const bus of AUDIO_BUS_KEYS) {
        audio.setBusVolume(bus, settings.busVolumes[bus]);
        audio.setBusMuted(bus, settings.busMuted[bus]);
      }
    };

    let lastZoneKey = "";
    let lastMusic: AdaptiveMusicStateKey | null = null;
    const applyGame = () => {
      const state = gameStore.getState();
      if (state.phase !== "playing") return;
      const zoneId = state.cinematic?.visualZoneId ?? state.progress.zoneId;
      const zoneKey = `${zoneId}|${state.progress.timeOfDay}`;
      if (zoneKey !== lastZoneKey) {
        lastZoneKey = zoneKey;
        try {
          audio.setZone(zoneId, state.progress.timeOfDay);
        } catch {
          // The soundscape manifest has no curve for this zone/time pairing; keep the last one.
        }
      }
      const music = musicStateFor(state);
      if (music !== lastMusic) {
        lastMusic = music;
        audio.setMusicState(music);
      }
    };

    applySettings();
    applyGame();
    const offSettings = settingsStore.subscribe(applySettings);
    const offGame = gameStore.subscribe(applyGame);
    return () => {
      offSettings();
      offGame();
    };
  }, []);
}
