export { SoundEngine, type SoundEngineOptions, type CuePlaybackOptions } from "./SoundEngine.js";
export { VoiceLinePlayer, subtitleTimeline, type VoiceLinePlayerOptions, type SubtitleFrame, type LipSyncFrame, type VisemeFrame, type VoicePosition } from "./VoiceLinePlayer.js";
export { DEFAULT_AUDIO_MANIFESTS } from "./manifests.js";
export { ReverbBank, RoomReverb, synthesizeImpulse } from "./reverb.js";
export { FOLEY_PRESETS, PLAYER_STEP_VARIANTS, PUZZLE_PRESENTATION_PEAKS, isPuzzlePresentationCue, synthesizeFoley, synthesizePuzzlePresentation, synthesizeFootstep, synthesizePlayerStep, type FootstepSurface } from "./foley.js";
export { AMBIENT_PRESETS, MUSIC_PRESETS, foghornTimeline } from "./generators.js";
export { dbToGain, bearingPosition, type PlaybackHandle, type Position3D } from "./dsp.js";
export * from "./types.js";
