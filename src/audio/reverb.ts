import type { RoomImpulseReverbId, RoomImpulseReverbSpec } from "../contracts/audio.js";
import { filterCutoff, randomFor, ramp } from "./dsp.js";

/** RT60 is the time to -60 dB amplitude, not a time constant. Stereo noise is
 * decorrelated, low-pass damped and augmented with material-specific reflections. */
export function synthesizeImpulse(context: BaseAudioContext, spec: RoomImpulseReverbSpec): AudioBuffer {
  const rate = context.sampleRate, delay = spec.preDelayMs / 1000;
  const buffer = context.createBuffer(2, Math.ceil((delay + spec.rt60DecaySec) * rate), rate);
  const alpha = 1 - Math.exp(-2 * Math.PI * spec.highFreqDampingHz / rate);
  for (let channel = 0; channel < 2; channel++) {
    const samples = buffer.getChannelData(channel), random = randomFor(`${spec.reverbId}:${channel}`);
    let low = 0, energy = 0;
    const first = Math.ceil(delay * rate);
    for (let i = first; i < samples.length; i++) {
      const t = (i - first) / rate;
      low += alpha * (random() * 2 - 1 - low);
      const decay = Math.exp(-Math.log(1000) * t / spec.rt60DecaySec);
      const modal = /basalt|flooded|vault/.test(spec.reverbId) ? 0.18 * Math.sin(2 * Math.PI * (73 + channel * 7) * t) : 0;
      samples[i] = (low + modal) * decay;
      energy += samples[i]! ** 2;
    }
    const scale = 0.65 / Math.sqrt(Math.max(energy, 1));
    for (let i = first; i < samples.length; i++) samples[i] = samples[i]! * scale;
    // The dome's canonical 54 ms focused reflection is preserved explicitly.
    const spacing = spec.reverbId === "rotunda_whispering_dome" ? 0.054 : Math.max(0.009, delay * 1.6);
    for (let tap = 0; tap < 5; tap++) {
      const i = Math.round((delay + tap * spacing + (tap ? channel * 0.0013 : 0)) * rate);
      if (i < samples.length) samples[i] = samples[i]! + (spec.reverbId === "rotunda_whispering_dome" ? 0.65 : 0.32) * Math.exp(-tap * 0.65);
    }
  }
  return buffer;
}

export class ReverbBank {
  private readonly cache = new Map<RoomImpulseReverbId, AudioBuffer>();
  constructor(private readonly context: BaseAudioContext, readonly presets: readonly RoomImpulseReverbSpec[]) {}
  get(id: RoomImpulseReverbId): AudioBuffer {
    const existing = this.cache.get(id);
    if (existing) { this.cache.delete(id); this.cache.set(id, existing); return existing; }
    const spec = this.presets.find(p => p.reverbId === id);
    if (!spec) throw new Error(`Unknown room impulse: ${id}`);
    const buffer = synthesizeImpulse(this.context, spec); this.cache.set(id, buffer);
    // Lazy bounded cache, rather than allocating all 18 stereo kernels on mobile.
    if (this.cache.size > 4) this.cache.delete(this.cache.keys().next().value!);
    return buffer;
  }
  clear(): void { this.cache.clear(); }
}

/** Parallel dry/wet voice insert. Phone band limits apply to BOTH paths. */
export class RoomReverb {
  readonly input: GainNode;
  private readonly dry: GainNode;
  private readonly high: BiquadFilterNode;
  private readonly low: BiquadFilterNode;
  private readonly branches: { convolver: ConvolverNode; wet: GainNode; retire: number }[] = [];
  private readonly timer: ReturnType<typeof setInterval>;
  constructor(private readonly context: BaseAudioContext, private readonly bank: ReverbBank, private readonly destination: AudioNode) {
    this.input = context.createGain(); this.dry = context.createGain();
    this.high = context.createBiquadFilter(); this.high.type = "highpass"; this.high.frequency.value = 20;
    this.low = context.createBiquadFilter(); this.low.type = "lowpass"; this.low.frequency.value = filterCutoff(context, 20000);
    this.high.Q.value = this.low.Q.value = 0.707;
    this.input.connect(this.high); this.high.connect(this.low); this.low.connect(this.dry); this.dry.connect(destination);
    this.timer = setInterval(() => this.collect(), 100);
  }
  setRoom(id: RoomImpulseReverbId, fadeSec = 0.2, wet?: number, dry?: number): void {
    const now = this.context.currentTime, phone = id === "phone_speaker_filter";
    const spec = this.bank.presets.find(p => p.reverbId === id)!;
    ramp(this.high.frequency, phone ? 300 : 20, now, fadeSec);
    ramp(this.low.frequency, filterCutoff(this.context, phone ? 3400 : 20000), now, fadeSec);
    ramp(this.dry.gain, dry ?? 1 - spec.defaultWetMix, now, fadeSec);
    for (const branch of this.branches) {
      ramp(branch.wet.gain, 0, now, fadeSec); branch.retire = Math.min(branch.retire, now + fadeSec);
    }
    const convolver = this.context.createConvolver(), gain = this.context.createGain();
    convolver.normalize = false; convolver.buffer = this.bank.get(id);
    gain.gain.value = 0; ramp(gain.gain, wet ?? spec.defaultWetMix, now, fadeSec);
    this.low.connect(convolver); convolver.connect(gain); gain.connect(this.destination);
    this.branches.push({ convolver, wet: gain, retire: Infinity });
    // Bound rapid portal changes even when the audio clock is suspended.
    while (this.branches.length > 3) this.remove(this.branches[0]!);
  }
  private remove(branch: (typeof this.branches)[number]): void {
    this.low.disconnect(branch.convolver); branch.convolver.disconnect(); branch.wet.disconnect();
    this.branches.splice(this.branches.indexOf(branch), 1);
  }
  private collect(): void { for (const branch of [...this.branches]) if (branch.retire <= this.context.currentTime) this.remove(branch); }
  dispose(): void {
    clearInterval(this.timer); for (const branch of [...this.branches]) this.remove(branch);
    this.input.disconnect(); this.high.disconnect(); this.low.disconnect(); this.dry.disconnect();
  }
}
