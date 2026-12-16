/** Small, deterministic DSP and lifetime primitives shared by all generators. */
export const dbToGain = (db: number): number => 10 ** (db / 20);
/** Biquad frequency is limited by the output device's sample rate, including Bluetooth profiles. */
export const filterCutoff = (context: BaseAudioContext, hz: number): number => Math.min(hz, context.sampleRate / 2);
export type Position3D = readonly [number, number, number];

export function randomFor(seed: string): () => number {
  let state = 2166136261;
  for (const char of seed) state = Math.imul(state ^ char.charCodeAt(0), 16777619);
  return () => {
    state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

export function ramp(param: AudioParam, value: number, now: number, seconds = 0.04): void {
  // Hold the computed automation value, including during an interrupted fade.
  if (typeof param.cancelAndHoldAtTime === "function") param.cancelAndHoldAtTime(now);
  else { const previous = param.value; param.cancelScheduledValues(now); param.setValueAtTime(previous, now); }
  param.linearRampToValueAtTime(value, now + Math.max(0.001, seconds));
}

export function positionPanner(panner: PannerNode, position: Position3D, time: number): void {
  panner.positionX.setValueAtTime(position[0], time);
  panner.positionY.setValueAtTime(position[1], time);
  panner.positionZ.setValueAtTime(position[2], time);
}

/** Azimuth zero is north (-Z), east is +X, elevation is +Y. */
export function bearingPosition(azimuth: number, elevation: number, distance: number): Position3D {
  const a = azimuth * Math.PI / 180, e = elevation * Math.PI / 180;
  return [Math.sin(a) * Math.cos(e) * distance, Math.sin(e) * distance, -Math.cos(a) * Math.cos(e) * distance];
}

export interface PlaybackHandle { stop(fadeSec?: number): void; readonly stopped: boolean }

/** Owns every node/source/timer of a cue, including release tails. The scheduler
 * uses AudioContext time; suspension cannot advance patterns or accumulate notes. */
export class SoundHandle implements PlaybackHandle {
  readonly output: GainNode;
  private readonly nodes = new Set<AudioNode>();
  private readonly sources = new Set<AudioScheduledSourceNode>();
  private readonly jobs = new Set<{ next: number; period: number; run: (time: number, index: number) => void; index: number }>();
  /** Randomly spaced events: `run` returns the gap in seconds until its next event, or nothing to stop. */
  private readonly scheduled = new Set<{ next: number; run: (time: number) => number | void }>();
  private end = Infinity;
  private timer: ReturnType<typeof setInterval> | undefined;
  stopped = false;
  constructor(readonly context: BaseAudioContext, destination: AudioNode) {
    this.output = this.node(context.createGain());
    this.output.connect(destination);
    this.timer = setInterval(() => this.tick(), 40);
  }
  node<T extends AudioNode>(node: T): T { this.nodes.add(node); return node; }
  source<T extends AudioScheduledSourceNode>(source: T, companions: AudioNode[] = []): T {
    this.sources.add(source);
    source.onended = () => {
      source.disconnect(); this.sources.delete(source);
      for (const node of companions) { node.disconnect(); this.nodes.delete(node); }
    };
    return source;
  }
  repeat(start: number, period: number, run: (time: number, index: number) => void): void {
    this.jobs.add({ next: start, period, run, index: 0 }); this.tick();
  }
  /** Irregular scheduling on the audio clock. The caller draws every gap from its own random source,
   * so no fixed period exists. Overdue work (a throttled background tab) is run once, never replayed. */
  schedule(start: number, run: (time: number) => number | void): void {
    this.scheduled.add({ next: start, run }); this.tick();
  }
  tick(): void {
    if (this.stopped) return;
    const now = this.context.currentTime;
    if (now >= this.end) { this.dispose(); return; }
    if (this.context.state !== "running") return;
    for (const job of this.scheduled) {
      if (job.next < now - 1) job.next = now;
      while (job.next < now + 0.16 && job.next < this.end) {
        const time = Math.max(now, job.next), gap = job.run(time);
        if (!(typeof gap === "number" && gap > 0)) { this.scheduled.delete(job); break; }
        job.next = time + gap;
      }
    }
    for (const job of this.jobs) {
      // Recover from background-tab timer throttling without a burst of old notes.
      if (job.next < now - 0.1) {
        const skipped = Math.ceil((now - job.next) / job.period);
        job.next += skipped * job.period; job.index += skipped;
      }
      while (job.next < now + 0.16 && job.next < this.end) {
        job.run(Math.max(now, job.next), job.index++); job.next += job.period;
      }
    }
  }
  finishAt(time: number): void { this.end = time; }
  fadeIn(start: number, duration: number, gain = 1): void {
    this.output.gain.setValueAtTime(0, start);
    this.output.gain.linearRampToValueAtTime(gain, start + duration);
  }
  fadeOutAt(start: number, duration: number): void {
    ramp(this.output.gain, 0, start, duration);
    this.end = Math.min(this.end, start + duration);
  }
  stop(fadeSec = 0): void {
    if (this.stopped) return;
    this.jobs.clear(); this.scheduled.clear();
    if (fadeSec > 0 && this.context.state === "running") this.fadeOutAt(this.context.currentTime, fadeSec);
    else this.dispose();
  }
  dispose(): void {
    if (this.stopped) return;
    this.stopped = true; clearInterval(this.timer); this.jobs.clear(); this.scheduled.clear();
    for (const source of this.sources) { source.onended = null; try { source.stop(); } catch { /* already ended */ } source.disconnect(); }
    for (const node of this.nodes) node.disconnect();
    this.sources.clear(); this.nodes.clear();
  }
}

export function tone(handle: SoundHandle, destination: AudioNode, time: number, duration: number,
  hz: number, gain = 0.1, type: OscillatorType = "sine", attack = 0.008, endHz = hz): void {
  const c = handle.context, oscillator = c.createOscillator(), envelope = handle.node(c.createGain());
  oscillator.type = type; oscillator.frequency.setValueAtTime(hz, time);
  oscillator.frequency.linearRampToValueAtTime(endHz, time + duration);
  envelope.gain.setValueAtTime(0, time);
  envelope.gain.linearRampToValueAtTime(gain, time + Math.min(attack, duration / 3));
  envelope.gain.exponentialRampToValueAtTime(0.00001, time + duration);
  oscillator.connect(envelope); envelope.connect(destination);
  handle.source(oscillator, [envelope]); oscillator.start(time); oscillator.stop(time + duration);
}

export function playBuffer(handle: SoundHandle, buffer: AudioBuffer, destination: AudioNode,
  time: number, loop = false): AudioBufferSourceNode {
  const source = handle.source(handle.context.createBufferSource());
  source.buffer = buffer; source.loop = loop; source.connect(destination); source.start(time);
  return source;
}
