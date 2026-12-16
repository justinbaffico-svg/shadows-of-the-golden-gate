import soundCues from "../data/audio/sound-cue-manifest.json";
import zoneSoundscapes from "../data/audio/zone-soundscape-manifest.json";
import type { SoundEngineManifests } from "./types.js";

// The Stage 1 verifier validates these JSON files. Do not import the Node-only
// data/audio barrel at runtime: the browser must never bundle fs/path helpers.
export const DEFAULT_AUDIO_MANIFESTS = { soundCues, zoneSoundscapes } as SoundEngineManifests;
