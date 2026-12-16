import type { AmbientLoopCueId, AmbientLoopSpec } from "../contracts/audio.js";
import {
  AMBIENT_CLOCK, AMBIENT_DRIFT_GAP, AMBIENT_EVENT_GAPS, NOISE_LOOP_SEC, NOISE_SEAM_SEC, STORM_DRIP_GAP,
  WEATHER_TEXTURES, nextGap, pickIndex, uniform, type AmbientTexture, type Random, type WeatherShelter,
} from "./ambientEvents.js";
import { dbToGain, filterCutoff, playBuffer, positionPanner, ramp, randomFor, SoundHandle, tone, type Position3D } from "./dsp.js";

export const AMBIENT_PRESETS = {
  amb_victorian_parlor_clock_rain: "rain", amb_victorian_turret_fog_wind: "wind",
  amb_victorian_cellar_hum: "hum", amb_presidio_archive_quiet: "quiet",
  amb_presidio_eucalyptus_wind_surf: "surf", amb_wharf_boardwalk_sealions_chowder: "wharf",
  amb_cable_turnaround_rope_hum: "cable", amb_penny_arcade_calliope_murmur: "calliope",
  amb_underground_sheave_machinery: "machine", amb_fort_point_bridge_girders_surf: "bridge",
  amb_sutro_ruins_pacific_swells: "surf", amb_sea_cave_echoing_tide: "cave",
  amb_1907_cliff_house_thunder_gaslight: "storm", amb_1907_edison_dynamo_whine: "dynamo",
  amb_palace_lagoon_night_breeze: "lagoon", amb_alcatraz_midnight_fog_cistern: "cistern",
} as const satisfies Record<AmbientLoopCueId, AmbientTexture>;

export interface AmbientOptions {
  position?: Position3D; gainDb?: number; lowPassHz?: number; highPassHz?: number; stereoWidth?: number; modulationDepth?: number;
  /** Random source for every drawn gap and variation. Defaults to Math.random; tests inject a seeded one. */
  random?: Random;
  /** Indoor listening: the weather components (rain, wind, sea noise) are low-passed and attenuated; room tone is untouched. Omit for open air. */
  shelter?: WeatherShelter;
}

/** A noise bed that loops without a seam or a recognisable repeat: a long buffer whose end is
 * an equal-power crossfade into its start (no fade-to-zero dip, which would itself pulse). */
function noiseBed(context: BaseAudioContext, seed: string, kind: AmbientTexture, width: number): AudioBuffer {
  const length = Math.ceil(context.sampleRate * NOISE_LOOP_SEC), seam = Math.min(Math.floor(length / 3), Math.ceil(context.sampleRate * NOISE_SEAM_SEC));
  const buffer = context.createBuffer(2, length, context.sampleRate);
  const random = randomFor(seed), total = length + seam, mono = new Float32Array(total);
  let common = 0;
  for (let i = 0; i < total; i++) { common += .08 * (random() * 2 - 1 - common); mono[i] = common; }
  const coefficient = kind === "rain" ? .23 : kind === "storm" ? .10 : .06;
  for (let channel = 0; channel < 2; channel++) {
    const raw = new Float32Array(total), data = buffer.getChannelData(channel); let filtered = 0;
    for (let i = 0; i < total; i++) {
      filtered += coefficient * (random() * 2 - 1 - filtered);
      raw[i] = (mono[i]! * (1 - width) + filtered * width) * .5;
    }
    for (let i = 0; i < length; i++) {
      if (i < seam) { const a = Math.PI / 2 * i / seam; data[i] = raw[i]! * Math.sin(a) + raw[length + i]! * Math.cos(a); }
      else data[i] = raw[i]!;
    }
  }
  return buffer;
}

interface Env { handle: SoundHandle; dest: AudioNode; time: number; random: Random }
const SCALE = [261.63, 293.66, 329.63, 392, 440, 523.25] as const;

/** Single water drop or gutter tap. Pitch, length, level and the occasional double are all random. */
function rainDrip({ handle, dest, time, random }: Env, gain = 1): void {
  if (random() < .78) {
    const hz = uniform(random, 1600, 4200);
    tone(handle, dest, time, uniform(random, .018, .04), hz, uniform(random, .004, .012) * gain, "sine", .002, hz * uniform(random, .6, 1.1));
  } else {
    const hz = uniform(random, 420, 900);
    tone(handle, dest, time, uniform(random, .06, .12), hz, uniform(random, .006, .014) * gain, "sine", .003, hz * .7);
  }
  if (random() < .2) {
    const hz = uniform(random, 1500, 3800);
    tone(handle, dest, time + uniform(random, .06, .25), uniform(random, .015, .035), hz, uniform(random, .003, .008) * gain, "sine", .002, hz * .8);
  }
}

const DRIPS: Partial<Record<AmbientTexture, { hz: readonly [number, number]; gain: readonly [number, number]; dur: readonly [number, number] }>> = {
  cave: { hz: [500, 1400], gain: [.012, .03], dur: [.12, .24] },
  cistern: { hz: [350, 900], gain: [.012, .028], dur: [.14, .3] },
  lagoon: { hz: [800, 1500], gain: [.006, .016], dur: [.2, .4] },
};

function waterDrop({ handle, dest, time, random }: Env, kind: "cave" | "cistern" | "lagoon"): void {
  const d = DRIPS[kind]!, hz = uniform(random, d.hz[0], d.hz[1]);
  tone(handle, dest, time, uniform(random, d.dur[0], d.dur[1]), hz, uniform(random, d.gain[0], d.gain[1]), "sine", .003, hz * uniform(random, .3, .5));
}

/** One to four sea-lion barks, each with its own pitch, length and level. */
function barks({ handle, dest, time, random }: Env): void {
  const count = 1 + pickIndex(random, 4), base = uniform(random, 220, 420);
  let at = time;
  for (let i = 0; i < count; i++) {
    const hz = base * uniform(random, .9, 1.12), length = uniform(random, .22, .4), level = uniform(random, .03, .06);
    tone(handle, dest, at, length, hz, level, "sawtooth", .03, hz * .53);
    tone(handle, dest, at + length * .55, length * .85, hz * 2, level * .4, "sine", .02, hz * 1.2);
    at += length + uniform(random, .15, .5);
  }
}

/** A short random phrase of two to five notes from a small scale, not a loop of one tune. */
function calliopePhrase({ handle, dest, time, random }: Env): void {
  const count = 2 + pickIndex(random, 4);
  let at = time;
  for (let i = 0; i < count; i++) {
    const length = uniform(random, .5, 1.4);
    tone(handle, dest, at, length, SCALE[pickIndex(random, SCALE.length)]!, uniform(random, .015, .03), "triangle", .08);
    at += length * uniform(random, .55, 1);
  }
}

/** A parallel noise path whose level is raised and released by random events (gusts, washes, thunder). */
function swellLayer(handle: SoundHandle, source: AudioNode, to: AudioNode, type: BiquadFilterType, hz: number, context: BaseAudioContext, q = .7): GainNode {
  const filter = handle.node(context.createBiquadFilter()), gain = handle.node(context.createGain());
  filter.type = type; filter.frequency.value = filterCutoff(context, hz); filter.Q.value = q; gain.gain.value = 0;
  source.connect(filter); filter.connect(gain); gain.connect(to);
  return gain;
}
function swell(gain: GainNode, time: number, peak: number, rise: number, fall: number): void {
  ramp(gain.gain, peak, time, rise);
  gain.gain.linearRampToValueAtTime(0, time + rise + fall);
}

export function startAmbient(context: BaseAudioContext, destination: AudioNode, spec: AmbientLoopSpec, options: AmbientOptions = {}): SoundHandle {
  const handle = new SoundHandle(context, destination), kind: AmbientTexture = AMBIENT_PRESETS[spec.cueId], random = options.random ?? Math.random;
  const low = handle.node(context.createBiquadFilter()), high = handle.node(context.createBiquadFilter());
  const lowBase = filterCutoff(context, options.lowPassHz ?? 8000);
  low.type = "lowpass"; low.frequency.value = lowBase;
  high.type = "highpass"; high.frequency.value = filterCutoff(context, options.highPassHz ?? 30);
  // Weather heard indoors passes through a wall filter and an attenuator; the room's own sounds join at `high`.
  let weatherOut: AudioNode = high;
  if (options.shelter && WEATHER_TEXTURES.has(kind)) {
    const wall = handle.node(context.createBiquadFilter()), loss = handle.node(context.createGain());
    wall.type = "lowpass"; wall.frequency.value = filterCutoff(context, options.shelter.lowPassHz); wall.Q.value = .6;
    loss.gain.value = dbToGain(-options.shelter.attenuationDb);
    wall.connect(loss); loss.connect(high); weatherOut = wall;
  }
  low.connect(weatherOut);
  if (options.position) {
    const panner = handle.node(context.createPanner()); panner.panningModel = "HRTF";
    positionPanner(panner, options.position, context.currentTime); high.connect(panner); panner.connect(handle.output);
  } else high.connect(handle.output);
  handle.output.gain.value = dbToGain(options.gainDb ?? 0);
  const bed = handle.node(context.createGain());
  const bedLevel = kind === "rain" ? .10 : kind === "storm" ? .14 : .24;
  bed.gain.value = bedLevel;
  bed.connect(low);
  const bedSource = playBuffer(handle, noiseBed(context, spec.cueId, kind, options.stereoWidth ?? .7), bed, context.currentTime, true);
  const now = context.currentTime;

  // Sustained tonal beds (motors, hum) wobble slightly instead of sitting on one pitch.
  let motor: OscillatorNode | undefined, motorHz = 0;
  if (kind === "hum" || kind === "machine" || kind === "dynamo" || kind === "cable") {
    const level = handle.node(context.createGain());
    motor = handle.source(context.createOscillator());
    motorHz = kind === "dynamo" ? 230 : kind === "cable" ? 95 : 60;
    motor.type = "triangle"; motor.frequency.value = motorHz; level.gain.value = .012;
    motor.connect(level); level.connect(low); motor.start();
  }

  // Slow, non-periodic drift of level and tone: every ramp lasts a freshly drawn length.
  const depth = bedLevel * .8 * (options.modulationDepth ?? .3), toneDrift = kind === "rain" ? .2 : .1;
  handle.schedule(now + uniform(random, .2, AMBIENT_DRIFT_GAP.minSec), time => {
    const dur = nextGap(random, AMBIENT_DRIFT_GAP);
    ramp(bed.gain, Math.max(.0001, bedLevel + depth * (random() * 2 - 1)), time, dur);
    ramp(low.frequency, filterCutoff(context, lowBase * (1 + toneDrift * (random() * 2 - 1))), time, dur);
    if (motor) ramp(motor.frequency, motorHz * (1 + .012 * (random() * 2 - 1)), time, dur);
    return dur;
  });

  // The parlor's wall clock: the one deliberate steady beat, quiet, a tick and a lower tock.
  if (spec.cueId === AMBIENT_CLOCK.cueId) {
    handle.repeat(now + .02, AMBIENT_CLOCK.periodSec, (time, step) =>
      tone(handle, high, time, .018, step % 2 ? AMBIENT_CLOCK.tockHz : AMBIENT_CLOCK.tickHz, AMBIENT_CLOCK.gain, "triangle", .002));
  }

  const gaps = AMBIENT_EVENT_GAPS[kind];
  const events = (first: number, range: { minSec: number; maxSec: number }, run: (time: number) => void) =>
    handle.schedule(now + first, time => { run(time); return nextGap(random, range); });
  const env = (time: number): Env => ({ handle, dest: kind === "lagoon" ? high : low, time, random }); // lagoon drops are the room's own
  switch (kind) {
    case "rain": events(uniform(random, .3, 3), gaps!, time => rainDrip(env(time))); break;
    case "storm": {
      // Thunder swells from low, filtered noise at random, widely spread times and sizes.
      const swellGain = swellLayer(handle, bedSource, weatherOut, "lowpass", 140, context);
      events(uniform(random, 6, 20), gaps!, time => swell(swellGain, time + uniform(random, 0, 3), uniform(random, .18, .4), uniform(random, .8, 2.5), uniform(random, 2.5, 6)));
      events(uniform(random, .5, 3), STORM_DRIP_GAP, time => rainDrip(env(time), .7));
      break;
    }
    case "wind": {
      const gust = swellLayer(handle, bedSource, weatherOut, "bandpass", 380, context, .6);
      events(uniform(random, 1, 6), gaps!, time => swell(gust, time, uniform(random, .4, 1), uniform(random, 1.5, 3.5), uniform(random, 2, 5)));
      break;
    }
    case "surf": {
      const wash = swellLayer(handle, bedSource, weatherOut, "lowpass", 900, context);
      events(uniform(random, 1, 8), gaps!, time => swell(wash, time, uniform(random, .5, 1.1), uniform(random, 2, 4.5), uniform(random, 2.5, 6)));
      break;
    }
    case "wharf": events(uniform(random, 3, 12), gaps!, time => barks(env(time))); break;
    case "calliope": events(uniform(random, 2, 9), gaps!, time => calliopePhrase(env(time))); break;
    case "cave": case "cistern": case "lagoon": events(uniform(random, .5, 4), gaps!, time => waterDrop(env(time), kind)); break;
    case "quiet": events(uniform(random, 3, 12), gaps!, time => {
      const hz = uniform(random, 700, 1500);
      tone(handle, low, time, uniform(random, .04, .09), hz, uniform(random, .004, .01), "sine", .004, hz * uniform(random, .85, 1.05));
    }); break;
    default: break; // hum, cable, machine, dynamo, bridge: a sustained bed with drift only.
  }
  return handle;
}
