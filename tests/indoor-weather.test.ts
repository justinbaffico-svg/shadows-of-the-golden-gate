import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AMBIENT_PRESETS, startAmbient } from "../src/audio/ambient.js";
import { INDOOR_WEATHER, WEATHER_TEXTURES, weatherShelter, type AmbientTexture } from "../src/audio/ambientEvents.js";
import { dbToGain, randomFor } from "../src/audio/dsp.js";
import { DEFAULT_AUDIO_MANIFESTS, SoundEngine } from "../src/audio/index.js";

// A small Web Audio double that keeps a real graph (gains, biquad settings, buffers) so the tests can
// run the ambient bed through it with real filter math, plus a clock for the engine crossfade check.
class Param {
  value = 1; events: { kind: string; value: number; time: number }[] = [];
  setValueAtTime(value: number, time: number) { this.value = value; this.events.push({ kind: "set", value, time }); return this; }
  linearRampToValueAtTime(value: number, time: number) { this.events.push({ kind: "linear", value, time }); return this; }
  exponentialRampToValueAtTime(value: number, time: number) { this.events.push({ kind: "exponential", value, time }); return this; }
  cancelScheduledValues(time: number) { this.events = this.events.filter(e => e.time < time); return this; }
  cancelAndHoldAtTime(time: number) { return this.cancelScheduledValues(time); }
}
class Node {
  connections = new Set<Node>();
  gain = new Param(); frequency = new Param(); Q = new Param(); delayTime = new Param();
  positionX = new Param(); positionY = new Param(); positionZ = new Param();
  threshold = new Param(); knee = new Param(); ratio = new Param(); attack = new Param(); release = new Param();
  type = "sine"; panningModel = "equalpower"; rolloffFactor = 1; maxDistance = 10000; refDistance = 1;
  buffer: { getChannelData(c: number): Float32Array } | null = null; fftSize = 256; loop = false;
  onended: ((event: Event) => void) | null = null;
  constructor(readonly kind: string) {}
  connect(node: Node) { this.connections.add(node); return node; }
  disconnect(node?: Node) { if (node) this.connections.delete(node); else this.connections.clear(); }
  start() { /* recorded by the graph only */ } stop() { /* no-op */ }
  getByteTimeDomainData(data: Uint8Array) { data.fill(140); }
}
class Context {
  sampleRate = 24000; currentTime = 0; state = "running";
  nodes: Node[] = []; oscillators: Node[] = []; destination = new Node("destination");
  listener = Object.fromEntries(["positionX", "positionY", "positionZ", "forwardX", "forwardY", "forwardZ", "upX", "upY", "upZ"].map(k => [k, new Param()]));
  private make(kind: string) { const n = new Node(kind); this.nodes.push(n); return n; }
  createGain() { return this.make("gain"); }
  createPanner() { return this.make("panner"); }
  createBiquadFilter() { return this.make("filter"); }
  createDelay() { return this.make("delay"); }
  createConvolver() { return this.make("convolver"); }
  createAnalyser() { return this.make("analyser"); }
  createDynamicsCompressor() { return this.make("compressor"); }
  createOscillator() { const n = this.make("oscillator"); this.oscillators.push(n); return n; }
  createBufferSource() { return this.make("buffer"); }
  createBuffer(channels: number, length: number, sampleRate: number) {
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    return { numberOfChannels: channels, length, sampleRate, duration: length / sampleRate, getChannelData: (c: number) => data[c]! };
  }
  resume = vi.fn(async () => { this.state = "running"; });
  close = vi.fn(async () => { this.state = "closed"; });
  asAudio() { return this as unknown as AudioContext; }
  advance(seconds: number) { this.currentTime += seconds; }
}

// --- real filter math over the recorded graph -------------------------------------------------
function coefficients(node: Node, fs: number) {
  const f = Math.min(node.frequency.value, fs / 2 - 1), w = 2 * Math.PI * f / fs, cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * 10 ** (node.Q.value / 20)); // Web Audio: lowpass and highpass Q is in dB
  const a0 = 1 + alpha, a1 = -2 * cos / a0, a2 = (1 - alpha) / a0;
  const b = node.type === "highpass" ? [(1 + cos) / 2 / a0, -(1 + cos) / a0, (1 + cos) / 2 / a0] : [(1 - cos) / 2 / a0, (1 - cos) / a0, (1 - cos) / 2 / a0];
  return { b, a1, a2 };
}
function biquad(node: Node, input: Float32Array, fs: number): Float32Array {
  const { b, a1, a2 } = coefficients(node, fs), out = new Float32Array(input.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < input.length; i++) {
    const x = input[i]!, y = b[0]! * x + b[1]! * x1 + b[2]! * x2 - a1 * y1 - a2 * y2;
    out[i] = y; x2 = x1; x1 = x; y2 = y1; y1 = y;
  }
  return out;
}
/** Run a signal from `node` to the destination through every path; returns the summed output. */
function render(node: Node, signal: Float32Array, fs: number, sink: Node, sum: Float32Array): void {
  if (node === sink) { for (let i = 0; i < sum.length; i++) sum[i]! += signal[i]!; return; }
  let out = signal;
  if (node.kind === "gain") { const g = node.gain.value; out = signal.map(v => v * g); }
  else if (node.kind === "filter") out = biquad(node, signal, fs);
  for (const next of node.connections) render(next, out, fs, sink, sum);
}
/** |H(f)| from `node` to the destination (parallel paths add in magnitude; each path here is a chain). */
function gainAt(node: Node, hz: number, fs: number, sink: Node): number {
  if (node === sink) return 1;
  let h = 1;
  if (node.kind === "gain") h = node.gain.value;
  else if (node.kind === "filter") {
    const { b, a1, a2 } = coefficients(node, fs), w = 2 * Math.PI * hz / fs;
    const z1 = [Math.cos(w), -Math.sin(w)], z2 = [Math.cos(2 * w), -Math.sin(2 * w)];
    const num = [b[0]! + b[1]! * z1[0]! + b[2]! * z2[0]!, b[1]! * z1[1]! + b[2]! * z2[1]!];
    const den = [1 + a1 * z1[0]! + a2 * z2[0]!, a1 * z1[1]! + a2 * z2[1]!];
    h = Math.hypot(num[0]!, num[1]!) / Math.hypot(den[0]!, den[1]!);
  }
  let total = 0;
  for (const next of node.connections) total += gainAt(next, hz, fs, sink);
  return h * total;
}
const rmsDb = (data: Float32Array) => 10 * Math.log10(data.reduce((a, v) => a + v * v, 0) / data.length + 1e-30);
/** Share of signal energy above 2 kHz (via a crude first difference of the first difference, enough to compare two renderings). */
function highShare(data: Float32Array, fs: number): number {
  const high = biquad(Object.assign(new Node("filter"), { type: "highpass" }, { frequency: { value: 2000 }, Q: { value: 1 } }) as Node, data, fs);
  let hi = 0, all = 0; for (let i = 0; i < data.length; i++) { hi += high[i]! ** 2; all += data[i]! ** 2; }
  return hi / (all + 1e-30);
}

const zones = DEFAULT_AUDIO_MANIFESTS.zoneSoundscapes.zones, cues = DEFAULT_AUDIO_MANIFESTS.soundCues;
interface Rendered { weather: boolean; texture: AmbientTexture; bedDb: number; high: number; finite: boolean; toneGain: Map<number, number> }
/** Start one zone layer exactly as the engine does and run its bed through the recorded graph. */
function renderLayer(zoneId: string, which: "primary" | "secondary", outdoor: boolean): Rendered | undefined {
  const zone = zones.find(z => z.zoneId === zoneId)!, layer = zone.ambientLayers[which];
  if (!layer) return;
  const spec = cues.ambientLoops.find(a => a.cueId === layer.cueId)!, curve = (zone.environmentCurves.day ?? zone.environmentCurves.night ?? zone.environmentCurves.storm_1907)!;
  const context = new Context(), sink = context.destination, texture = AMBIENT_PRESETS[spec.cueId];
  const handle = startAmbient(context.asAudio(), sink as unknown as AudioNode, spec, {
    gainDb: layer.baseGainDb + curve.ambientGainOffsetDb, lowPassHz: Math.min(layer.lowPassHz, curve.fogLowPassHz), highPassHz: layer.highPassHz,
    stereoWidth: "stereoWidth" in layer ? layer.stereoWidth : .35, random: randomFor(zoneId + which), shelter: weatherShelter(zone, outdoor),
  });
  const bed = context.nodes.find(n => n.kind === "buffer")!, buffer = bed.buffer!.getChannelData(0);
  const out = new Float32Array(buffer.length);
  for (const next of bed.connections) render(next, buffer, context.sampleRate, sink, out);
  // The room's own steady tones, at their own pitch: the clock tick and the 60 Hz hum.
  const toneGain = new Map<number, number>();
  for (const osc of context.oscillators) {
    const hz = osc.frequency.events[0]?.value ?? 0;
    for (const envelope of osc.connections) for (const entry of envelope.connections) toneGain.set(hz, gainAt(entry, hz, context.sampleRate, sink));
  }
  const settled = out.subarray(Math.floor(out.length / 4)); // Skip the filters' start-up.
  handle.stop();
  return { weather: WEATHER_TEXTURES.has(texture), texture, bedDb: rmsDb(settled), high: highShare(settled, context.sampleRate),
    finite: out.every(Number.isFinite), toneGain };
}

describe("indoor weather: one rule driven by isOutdoor", () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "performance"] }));
  afterEach(() => { expect(vi.getTimerCount()).toBe(0); vi.useRealTimers(); });

  it("gives outdoor zones nothing and every indoor zone a 700 to 1200 Hz wall and 10 to 14 dB of loss", () => {
    let indoor = 0;
    for (const zone of zones) {
      const shelter = weatherShelter(zone);
      if (zone.isOutdoor) { expect(shelter, zone.zoneId).toBeUndefined(); continue; }
      indoor++;
      expect(shelter!.lowPassHz, zone.zoneId).toBeGreaterThanOrEqual(700); expect(shelter!.lowPassHz).toBeLessThanOrEqual(1200);
      expect(shelter!.attenuationDb, zone.zoneId).toBeGreaterThanOrEqual(10); expect(shelter!.attenuationDb).toBeLessThanOrEqual(14);
    }
    expect(indoor).toBe(zones.filter(z => !z.isOutdoor).length);
    const cellar = zones.find(z => z.zoneId === "zone_1d_cellar_workshop")!, vault = zones.find(z => z.zoneId === "zone_3e_cable_sheave_vault")!;
    const parlor = zones.find(z => z.zoneId === "zone_1a_parlor")!;
    for (const buried of [cellar, vault]) expect(weatherShelter(buried), buried.zoneId).toEqual(INDOOR_WEATHER.buried);
    expect(weatherShelter(parlor)).toEqual(INDOOR_WEATHER.room);
    expect(INDOOR_WEATHER.buried.lowPassHz).toBeLessThan(INDOOR_WEATHER.room.lowPassHz);
    expect(INDOOR_WEATHER.buried.attenuationDb).toBeGreaterThan(INDOOR_WEATHER.room.attenuationDb);
  });

  it("renders weather at least 10 dB below the same zone outdoors, duller, with room tone unchanged and no NaN", () => {
    const report: string[] = [];
    for (const zone of zones.filter(z => !z.isOutdoor)) {
      for (const which of ["primary", "secondary"] as const) {
        const open = renderLayer(zone.zoneId, which, true), shut = renderLayer(zone.zoneId, which, false);
        if (!open || !shut) continue;
        const name = `${zone.zoneId} ${which} (${open.texture})`;
        expect(open.finite && shut.finite, name).toBe(true);
        expect(Number.isFinite(open.bedDb) && Number.isFinite(shut.bedDb), name).toBe(true);
        for (const [hz, gain] of shut.toneGain) { expect(Number.isFinite(gain), name).toBe(true); expect(gain, `${name} tone ${hz}`).toBeCloseTo(open.toneGain.get(hz)!, 12); }
        if (open.weather) {
          expect(shut.bedDb, name).toBeLessThanOrEqual(open.bedDb - 10);
          expect(shut.high, name).toBeLessThan(open.high);
          report.push(`${name}: ${open.bedDb.toFixed(1)} -> ${shut.bedDb.toFixed(1)} dB`);
        } else expect(shut.bedDb, name).toBeCloseTo(open.bedDb, 9); // The room's own bed is untouched.
      }
    }
    if (process.env.SHOW_LEVELS) process.stderr.write("\n" + report.join("\n"));
    expect(report.length).toBeGreaterThan(10);
  });

  it("parlor: rain bed drops, the wall clock tick and tock keep their exact level", () => {
    const open = renderLayer("zone_1a_parlor", "primary", true)!, shut = renderLayer("zone_1a_parlor", "primary", false)!;
    expect(open.texture).toBe("rain");
    expect(shut.bedDb).toBeLessThanOrEqual(open.bedDb - 10);
    expect(shut.toneGain.size).toBeGreaterThan(0);
    for (const [hz, gain] of shut.toneGain) expect(gain).toBeCloseTo(open.toneGain.get(hz)!, 12);
    if (process.env.SHOW_LEVELS) process.stderr.write("\n" + `parlor rain bed: outdoor ${open.bedDb.toFixed(2)} dB, indoor ${shut.bedDb.toFixed(2)} dB, delta ${(shut.bedDb - open.bedDb).toFixed(2)} dB; clock gain ${[...shut.toneGain.values()].map(g => (20 * Math.log10(g)).toFixed(2)).join(", ")} dB`);
  });

  it("crossfades over 600 ms when a zone change crosses indoor and outdoor, with ramps and no hard cut", async () => {
    const context = new Context(), engine = new SoundEngine({ context: context.asAudio(), mode: "subtitles", random: randomFor("fade") });
    try {
      engine.setBusMuted("music", true); await engine.unlock();
      engine.setZone("zone_1a_parlor", "day"); context.advance(5);
      const before = context.nodes.length;
      engine.setZone("zone_2b_battery_overlook", "day"); // indoor to outdoor
      const t = context.currentTime, fresh = context.nodes.slice(before);
      const rampsTo = (nodes: Node[], value: (v: number) => boolean) => nodes.filter(n => n.kind === "gain" && n.gain.events.some(e => e.kind === "linear" && Math.abs(e.time - (t + INDOOR_WEATHER.crossfadeSec)) < 1e-9 && value(e.value)));
      expect(rampsTo(fresh, v => v > 0).length).toBeGreaterThanOrEqual(2); // New layers ramp up in 600 ms.
      const fadedOut = rampsTo(context.nodes.slice(0, before), v => v === 0);
      expect(fadedOut.length).toBeGreaterThanOrEqual(1); // Old layers ramp to 0 in 600 ms, not a cut.
      for (const n of fadedOut) expect(n.gain.events.some(e => e.kind === "set" && e.time >= t && e.value === 0)).toBe(false);
      // Same side (indoor to indoor) keeps the existing, longer crossfade.
      context.advance(5); const mark = context.nodes.length; engine.setZone("zone_1b_turret_library", "day"); // outdoor to indoor
      const t2 = context.currentTime;
      expect(context.nodes.slice(mark).some(n => n.gain.events.some(e => e.kind === "linear" && Math.abs(e.time - (t2 + .6)) < 1e-9 && e.value > 0))).toBe(true);
      context.advance(5); const mark2 = context.nodes.length; engine.setZone("zone_1a_parlor", "day"); // indoor to indoor
      const t3 = context.currentTime;
      expect(context.nodes.slice(mark2).some(n => n.gain.events.some(e => e.kind === "linear" && Math.abs(e.time - (t3 + .6)) < 1e-9))).toBe(false);
    } finally { engine.dispose(); }
  });

  it("audition override flips the parlor between indoor and outdoor weather in 600 ms", async () => {
    const context = new Context(), engine = new SoundEngine({ context: context.asAudio(), mode: "subtitles", random: randomFor("ab") });
    try {
      engine.setBusMuted("music", true); await engine.unlock();
      engine.setWeatherAudition("outdoor"); engine.setZone("zone_1a_parlor", "day"); context.advance(3);
      const walls = () => context.nodes.filter(n => n.kind === "filter" && n.frequency.value === INDOOR_WEATHER.room.lowPassHz);
      expect(walls()).toHaveLength(0);
      engine.setWeatherAudition("indoor"); expect(walls().length).toBeGreaterThan(0);
      const gain = dbToGain(-INDOOR_WEATHER.room.attenuationDb);
      expect(context.nodes.some(n => n.kind === "gain" && Math.abs(n.gain.value - gain) < 1e-12)).toBe(true);
    } finally { engine.dispose(); }
  });
});
