import type { GullCallPlan } from "./ambientEvents.js";
import { bearingPosition, dbToGain, filterCutoff, playBuffer, positionPanner, randomFor, SoundHandle } from "./dsp.js";

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();
function breath(context: BaseAudioContext): AudioBuffer {
  let buffer = noiseCache.get(context);
  if (!buffer) {
    buffer = context.createBuffer(1, Math.ceil(context.sampleRate * .6), context.sampleRate);
    const data = buffer.getChannelData(0), random = randomFor("gull-breath");
    for (let i = 0; i < data.length; i++) data[i] = random() * 2 - 1;
    noiseCache.set(context, buffer);
  }
  return buffer;
}

/** One procedural gull call: a few frequency-swept sawtooth cries with a little breath noise,
 * through a formant band, a distance low-pass and an HRTF panner at the planned bearing.
 * Everything is owned by the returned handle, which disposes itself when the call ends. */
export function startGullCall(context: BaseAudioContext, destination: AudioNode, plan: GullCallPlan, start = context.currentTime): SoundHandle {
  const handle = new SoundHandle(context, destination);
  handle.output.gain.value = dbToGain(plan.gainDb);
  const panner = handle.node(context.createPanner()); panner.panningModel = "HRTF";
  // The plan already carries distance loss in gainDb: do not attenuate twice.
  panner.rolloffFactor = 0; panner.maxDistance = 15000;
  positionPanner(panner, bearingPosition(plan.azimuthDeg, plan.elevationDeg, plan.distanceM), start);
  const distance = handle.node(context.createBiquadFilter()); distance.type = "lowpass"; distance.frequency.value = filterCutoff(context, plan.lowPassHz);
  const formant = handle.node(context.createBiquadFilter()); formant.type = "bandpass"; formant.frequency.value = filterCutoff(context, 2600); formant.Q.value = .9;
  formant.connect(distance); distance.connect(panner); panner.connect(handle.output);
  const breathGain = handle.node(context.createGain()); breathGain.gain.setValueAtTime(0, start);
  const end = start + plan.totalSec + .05;
  const noise = playBuffer(handle, breath(context), breathGain, start, true); breathGain.connect(formant); noise.stop(end);
  for (const cry of plan.cries) {
    const on = start + cry.offsetSec, off = on + cry.durationSec, peak = .3 * cry.level;
    const oscillator = context.createOscillator(), envelope = handle.node(context.createGain());
    oscillator.type = "sawtooth";
    oscillator.frequency.setValueAtTime(cry.startHz, on);
    oscillator.frequency.linearRampToValueAtTime(cry.peakHz, on + cry.durationSec * cry.peakAt);
    oscillator.frequency.linearRampToValueAtTime(cry.endHz, off);
    envelope.gain.setValueAtTime(0, on);
    envelope.gain.linearRampToValueAtTime(peak, on + Math.min(.03, cry.durationSec / 4));
    envelope.gain.linearRampToValueAtTime(peak * .6, on + cry.durationSec * .7);
    envelope.gain.linearRampToValueAtTime(0, off);
    breathGain.gain.setValueAtTime(0, on);
    breathGain.gain.linearRampToValueAtTime(peak * .35, on + .03);
    breathGain.gain.linearRampToValueAtTime(0, off);
    oscillator.connect(envelope); envelope.connect(formant);
    handle.source(oscillator, [envelope]); oscillator.start(on); oscillator.stop(off);
  }
  handle.finishAt(end + .05);
  return handle;
}
