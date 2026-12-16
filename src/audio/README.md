# Step 2B audio integration

Import `SoundEngine` from `src/audio/index.ts`. It implements the existing
`SoundEngineController`; no application, scene, contract, or manifest changes are
needed to instantiate it. The application still needs to connect these methods to
its settings, scene navigation, dialogue UI and input handlers.

```ts
const audio = new SoundEngine({
  mode: "auto", // Use "subtitles" to skip VO requests during asset development.
  onSubtitle: frame => dialogueView.update(frame),
  onLipSync: frame => portrait.update(frame),
});

// Call directly from a mouse/touch/controller activation handler.
await audio.unlock();
audio.setZone("zone_1a_parlor", "day");
audio.setBusVolume("music", 0.6);
audio.setListenerPose([0, 1.6, 0], [0, 0, -1]);
await audio.playVoiceLine(spokenLine);
// On skip: audio.stopVoiceLine(). On teardown: audio.dispose().
```

- Four independent buses retain volume and mute while speech ducks ambient/music
  by exactly -5 dB. The authored Foley bus additionally ducks by -2 dB. A master
  compressor contains overlapping transients.
- All 58 cues are procedural: five exact manifest foghorn patterns, 16 ambient
  textures, 29 material-based Foley gestures and eight original chamber motifs.
  `playCue(id, { position, gainDb })` returns a stoppable handle; without options
  it remains compatible with the controller interface. `playFootstep(surface,
  position, variant)` covers locomotion without inventing canonical cue IDs.
- Azimuth zero is north (-Z), east is +X, and elevation is +Y. Scene listener and
  source positions use metres. Foghorn attenuation and echo delay come directly
  from the current zone bearings; distance attenuation is disabled for those
  panners to avoid applying authored distance loss twice.
- Zone ambience uses day/night/storm gain, frequency and modulation curves.
  Adaptive music uses the authored state mapping, BPM, meter and bar/beat
  crossfade rules, including closeup gain and filtering. The 1907 motif adds
  pitch wow and a narrow cylinder-style bandwidth.
- Eighteen deterministic stereo room impulses use authored RT60, predelay,
  damping and wet levels. Only four kernels are cached. The dome retains the
  manifest's 54 ms focused reflection. Telephone filtering applies 300–3400 Hz
  to both dry and wet voice paths. Current zone acoustics take priority over
  line defaults, except for telephone lines; voice room transitions crossfade.
- Auto voice mode tries `/audio/vo/<lineId>.opus`, then `.mp3`, followed by
  the generator's default `/assets/audio/voices/<speakerId>/<lineId>` layout.
  It reads the matching `.visemes.json` sidecar. Set `assetBaseUrl` to use only
  a custom flat layout. The whole load/decode operation times out
  after 1.8 seconds (configurable), then uses complete token-resolved subtitles
  with optional quiet cadence ticks. No runtime TTS/network API is used.
- Subtitle callbacks carry the full text, current word, elapsed/duration values,
  mode and completion state. Lip callbacks carry a mouth shape and RMS envelope
  sampled before reverb. Sidecar timings are estimates from the generator, scaled
  to decoded audio duration; they are not phoneme alignment. Without a sidecar,
  deterministic word estimates cover the entire line. Before/during/after SFX
  metadata is supported; choice selection remains the dialogue controller's job.
- Skip/replacement/disposal settles voice promises, aborts pending loads, clears
  delayed hooks, releases audio nodes and restores ducking. Decoded VO is capped
  at eight lines / 16 MiB; Foley at twelve buffers. Contexts supplied by the host
  are disconnected but not closed. Unsupported/locked audio still allows subtitles.

Validation: `tests/stage2b-audio.test.ts` exercises real generated PCM plus a
Web Audio graph/clock double, including every cue, every room, all 29 zones and
all 1,070 dialogue lines. Device listening, browser codec behavior and artistic
mix approval still need an in-game browser pass; these tests do not certify
perceptual realism or native audio-driver behavior.

## Ambient variation and the audition page

- World foghorns are sparse and random (35 to 110 s gaps, random pick, no immediate repeat, about 3 dB and 2 percent variation), only from the zone's own `positionalFoghorns`; indoor zones hear them muffled or not at all. Gull calls (25 to 90 s gaps, far more often distant and quiet, much rarer at night) play only in zones whose soundscape entry has a `seagulls` field. Scheduling rules are pure functions in `ambientEvents.ts`; the engine takes an injectable `random`.
- Ambient textures have no fixed-period accents: drips, barks, phrases, gusts and washes are randomly timed, and the noise bed is a 9 s buffer with a crossfaded seam. The parlor wall clock is the one deliberate steady beat.
- Weather heard indoors: one rule on `isOutdoor: false` (`weatherShelter` in `ambientEvents.ts`). Weather textures (rain, wind, storm, surf, bridge, lagoon) are low-passed (1200 Hz, or 700 Hz where the zone's reverb room is a cellar, vault, bunker, cave or masonry) and lowered 11 dB (14 dB buried); room tone (clock, hum, drips, machinery) is untouched; outdoor zones are unchanged. Crossing between indoor and outdoor crossfades in 600 ms. The audition page has indoor and outdoor parlor buttons for an A/B.
- Dev only: run `npx vite`, open `/audition.html` to play any zone for day or night and trigger one horn or gull. It is not part of the production build.
