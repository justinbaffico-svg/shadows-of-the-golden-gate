import type { AmbientLoopCueId, AmbientLoopSpec, FoghornSpec, MusicStemCueId, MusicStemSpec } from "../contracts/audio.js";
import type { PositionalFoghornBearing } from "../data/audio/index.js";
import { bearingPosition, dbToGain, filterCutoff, positionPanner, SoundHandle, type Position3D } from "./dsp.js";

export interface FoghornBlast { offsetSec: number; durationSec: number; frequencies: number[] }
export function foghornTimeline(spec: FoghornSpec): FoghornBlast[] {
  let cursor = 0;
  return spec.blastPattern.flatMap(segment => {
    const offsetSec = cursor; cursor += segment.durationSec;
    return segment.state === "on" ? [{ offsetSec, durationSec: segment.durationSec,
      frequencies: [spec.fundamentalHz, ...spec.harmonicHzList] }] : [];
  });
}

interface FoghornOptions { loop?: boolean; start?: number; position?: Position3D; repeatEverySec?: number; pitchRatio?: number; lowPassHz?: number }
export function startFoghorn(context: BaseAudioContext, destination: AudioNode, spec: FoghornSpec,
  bearing?: PositionalFoghornBearing,
  { loop = true, start = context.currentTime, position, repeatEverySec = spec.cyclePeriodSec, pitchRatio = 1, lowPassHz }: FoghornOptions = {}): SoundHandle {
  const handle = new SoundHandle(context, destination);
  const panner = handle.node(context.createPanner()); panner.panningModel = "HRTF";
  // Distance loss is already authored in attenuationGainDb: avoid attenuating twice.
  panner.rolloffFactor = 0; panner.maxDistance = 15000;
  positionPanner(panner, position ?? (bearing ? bearingPosition(bearing.azimuthDeg, bearing.elevationDeg, bearing.distanceMeters) : [0, 0, -10]), start);
  const filter = handle.node(context.createBiquadFilter()); filter.type = "lowpass";
  filter.frequency.value = filterCutoff(context, lowPassHz ?? bearing?.fogLowPassCutoffHz ?? 12000); filter.Q.value = .707;
  const attenuation = handle.node(context.createGain()); attenuation.gain.value = dbToGain(bearing?.attenuationGainDb ?? 0);
  filter.connect(panner); panner.connect(attenuation); attenuation.connect(handle.output);
  if (bearing) {
    const delay = handle.node(context.createDelay(45)), echo = handle.node(context.createGain());
    delay.delayTime.value = bearing.echoDelayMs / 1000; echo.gain.value = .24;
    // A single non-feedback echo retains the authored puzzle timing.
    filter.connect(delay); delay.connect(echo); echo.connect(panner);
  }
  const schedule = (time: number) => {
    for (const blast of foghornTimeline(spec)) {
      for (let i = 0; i < blast.frequencies.length; i++) {
        const oscillator = context.createOscillator(), gain = handle.node(context.createGain());
        oscillator.frequency.value = blast.frequencies[i]! * pitchRatio;
        const on = time + blast.offsetSec, off = on + blast.durationSec;
        gain.gain.setValueAtTime(0, on);
        gain.gain.linearRampToValueAtTime(.24 / (i + 1) ** 1.5, on + .025);
        gain.gain.setValueAtTime(.24 / (i + 1) ** 1.5, off - .04);
        gain.gain.linearRampToValueAtTime(0, off);
        oscillator.connect(gain); gain.connect(filter); handle.source(oscillator, [gain]);
        oscillator.start(on); oscillator.stop(off);
      }
    }
  };
  if (loop) handle.repeat(start, repeatEverySec, schedule);
  else { schedule(start); handle.finishAt(start + spec.cyclePeriodSec + (bearing?.echoDelayMs ?? 0) / 1000); }
  return handle;
}

export { AMBIENT_PRESETS, startAmbient, type AmbientOptions } from "./ambient.js";

// Each character is one beat in the authored meter: a motif index, a held note (-),
// or a rest (.). The answering phrase changes register and leaves room for dialogue.
interface MusicPreset { root: number; motif: readonly number[]; bars: readonly string[] }
export const MUSIC_PRESETS = {
  music_stem_01_fog_over_alamo: { root: 48, motif: [0, 7, 10, 3, 2, 7], bars: ["0-.", ".12", "3--", "...", "4-5", ".32", "0-.", "..."] },
  music_stem_02_presidio_brass_archive: { root: 46, motif: [0, 5, 7, 1, 0, 10, 7, 5], bars: ["0-.1", "2-3.", "4--.", "....", ".56.", "7-31", "0---", "...."] },
  music_stem_03_wharf_tide_and_bells: { root: 50, motif: [0, 7, 14, 10, 5, 3, 9, 7], bars: ["0.12", ".3-.", "4.5.", "....", "6-72", ".3.1", "0--.", "...."] },
  music_stem_04_fort_point_undertow: { root: 38, motif: [0, 1, 7, 6, 3, 0, 10, 7, 1, 6], bars: ["0--.1", "..2-3", "4---.", ".....", "5.6-7", ".8.9-", "0----", "....."] },
  music_stem_05_1907_wax_cylinder_waltz: { root: 57, motif: [0, 7, 12, 3, 10, 7], bars: ["012", "3-1", "4-5", "...", "3.2", "145", "0--", "..."] },
  music_stem_06_cerebral_valley_pulse: { root: 45, motif: [0, 12, 7, 15, 0, 10, 6, 14], bars: ["0.12", ".3.4", "5-.2", "....", "6.17", ".5.2", "0-4.", "...."] },
  music_stem_07_snooping_in_the_dark: { root: 43, motif: [0, 0, 6, 7, 3, 2, 10, 7], bars: ["01..", ".2.3", "4..5", "....", "1.6.", "..73", "0...", "...."] },
  music_stem_08_citadel_rising_tide: { root: 38, motif: [0, 7, 10, 1, 8, 13], bars: ["0-1.2-", "3..41.", "2-1.0-", "......", "3-4.5-", ".4213.", "0---1.", "......"] },
} as const satisfies Record<MusicStemCueId, MusicPreset>;
export const musicBeatSeconds = (spec: MusicStemSpec): number => 60 / spec.bpm * (spec.timeSignature === "6/8" ? .5 : 1);
export const musicBeatsPerBar = (spec: MusicStemSpec): number => Number(spec.timeSignature.split("/")[0]);

function playNote(handle: SoundHandle, destination: AudioNode, midi: number, time: number,
  duration: number, waveform: OscillatorType, pluck: boolean, amplitude: number): void {
  const ctx = handle.context;
  const frequency = 440 * 2 ** ((midi - 69) / 12);
  // Pair a soft fundamental with a quieter, slightly detuned body. Each source
  // owns its envelope so that an ended note releases both nodes immediately.
  for (const body of [false, true]) {
    const osc = ctx.createOscillator();
    osc.type = body ? waveform : "sine";
    osc.frequency.value = frequency * (body ? (pluck ? 2.002 : 1.0025) : 1);
    const env = handle.node(ctx.createGain());
    const peak = amplitude * (body ? .28 : 1);
    const attack = Math.min(pluck ? .012 : .18, duration * .25);
    env.gain.setValueAtTime(0, time);
    env.gain.linearRampToValueAtTime(peak, time + attack);
    env.gain.exponentialRampToValueAtTime(peak * (pluck ? .18 : .76), time + duration * .6);
    env.gain.exponentialRampToValueAtTime(.00001, time + duration);
    osc.connect(env); env.connect(destination);
    handle.source(osc, [env]); osc.start(time); osc.stop(time + duration);
  }
}

export function startMusic(context: BaseAudioContext, destination: AudioNode, spec: MusicStemSpec, start = context.currentTime): SoundHandle {
  const handle = new SoundHandle(context, destination), preset = MUSIC_PRESETS[spec.cueId];
  const filter = handle.node(context.createBiquadFilter());
  filter.type = "lowpass"; filter.Q.value = .65;
  filter.frequency.value = filterCutoff(context, spec.era === "1907" ? 1450 : 2300);
  filter.connect(handle.output);
  const reflection = handle.node(context.createDelay(.1)), wet = handle.node(context.createGain());
  reflection.delayTime.value = .068; wet.gain.value = .14;
  filter.connect(reflection); reflection.connect(wet); wet.connect(handle.output);
  const beat = musicBeatSeconds(spec), meter = musicBeatsPerBar(spec);
  handle.repeat(start, beat, (time, index) => {
    const bar = Math.floor(index / meter) % preset.bars.length;
    const score = preset.bars[bar]!;
    const pulse = index % meter;
    if (pulse === 0 && bar % 4 !== 3) {
      const bass = preset.root - 12 + (bar % 4 === 1 ? 7 : 0);
      const length = beat * (meter - .35);
      playNote(handle, filter, bass, time, length, "triangle", false, .027);
      playNote(handle, filter, bass + 7, time, length * .91, "triangle", false, .014);
    }
    const step = score[pulse]!;
    if (step === "." || step === "-") return;
    const name = spec.instrumentation[bar < 4 ? 0 : 1]!;
    const pluck = /harp|pizzicato|piano|marimba|celesta|vibraphone|bell|pulse|synth/.test(name);
    const reed = /horn|bassoon|clarinet|harmonium/.test(name);
    let beats = 1;
    while (score[pulse + beats] === "-") beats++;
    playNote(handle, filter, preset.root + preset.motif[Number(step)]!, time,
      beat * (beats + (pluck ? .32 : -.08)), reed ? "sawtooth" : "triangle", pluck, .055);
  });
  return handle;
}
