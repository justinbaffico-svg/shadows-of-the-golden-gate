import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SOUND_CUE_IDS, ROOM_IMPULSE_REVERB_IDS, PUZZLE_PRESENTATION_CUE_IDS, SoundCueManifestSchema } from "../src/contracts/audio.js";
import { ZoneSoundscapeManifestSchema } from "../src/data/audio/index.js";
import { ALL_DIALOGUE_TREES, ALL_INSPECTION_BARKS, IN_WORLD_DOCUMENTS } from "../src/data/scripts/index.js";
import type { SpokenLine } from "../src/contracts/dialogue.js";
import { DEFAULT_AUDIO_MANIFESTS, SoundEngine, VoiceLinePlayer, ReverbBank, RoomReverb,
  synthesizeImpulse, synthesizeFoley, synthesizeFootstep, foghornTimeline, subtitleTimeline,
  AMBIENT_PRESETS, MUSIC_PRESETS, FOLEY_PRESETS, synthesizePuzzlePresentation, PUZZLE_PRESENTATION_PEAKS, dbToGain, bearingPosition } from "../src/audio/index.js";
import { startFoghorn, startMusic, musicBeatSeconds, musicBeatsPerBar } from "../src/audio/generators.js";
import { randomFor } from "../src/audio/dsp.js";
import type { SubtitleFrame } from "../src/audio/VoiceLinePlayer.js";

// Graph-aware Web Audio test double: records actual connections, scheduled source
// lifetimes and AudioParam automation. PCM synthesizers below run their real DSP.
class Param {
  value = 1;
  events: { kind: string; value: number; time: number }[] = [];
  setValueAtTime(value: number, time: number) { this.value = value; this.events.push({ kind: "set", value, time }); return this; }
  linearRampToValueAtTime(value: number, time: number) { this.events.push({ kind: "linear", value, time }); return this; }
  exponentialRampToValueAtTime(value: number, time: number) { this.events.push({ kind: "exponential", value, time }); return this; }
  cancelScheduledValues(time: number) { this.events = this.events.filter(e => e.time < time); return this; }
  cancelAndHoldAtTime(time: number) { return this.cancelScheduledValues(time); }
  get target() { return this.events.at(-1)?.value ?? this.value; }
}
class Node {
  connections = new Set<Node | Param>(); disconnected = false;
  gain = new Param(); frequency = new Param(); Q = new Param(); delayTime = new Param();
  positionX = new Param(); positionY = new Param(); positionZ = new Param();
  threshold = new Param(); knee = new Param(); ratio = new Param(); attack = new Param(); release = new Param();
  type = "sine"; normalize = true; panningModel = "equalpower"; rolloffFactor = 1; maxDistance = 10000; refDistance = 1;
  buffer: AudioBuffer | null = null; fftSize = 256;
  constructor(readonly kind: string) {}
  connect(node: Node | Param) { this.connections.add(node); return node; }
  disconnect(node?: Node) { if (node) this.connections.delete(node); else this.connections.clear(); this.disconnected = true; }
  getByteTimeDomainData(data: Uint8Array) { data.fill(140); }
}
class Source extends Node {
  starts: number[] = []; stops: number[] = []; loop = false;
  onended: ((event: Event) => void) | null = null;
  constructor(kind: string, private readonly context: Context) { super(kind); }
  start(time = this.context.currentTime) { this.starts.push(time); }
  stop(time = this.context.currentTime) { this.stops.push(time); if (time <= this.context.currentTime) this.end(); }
  end() { const callback = this.onended; this.onended = null; callback?.(new Event("ended")); }
}
class Context {
  sampleRate = 8000; currentTime = 0; state = "running";
  nodes: Node[] = []; destination = new Node("destination");
  listener = Object.fromEntries(["positionX", "positionY", "positionZ", "forwardX", "forwardY", "forwardZ", "upX", "upY", "upZ"].map(k => [k, new Param()]));
  create(kind: string) { const node = new Node(kind); this.nodes.push(node); return node; }
  createGain() { return this.create("gain"); }
  createPanner() { return this.create("panner"); }
  createBiquadFilter() { return this.create("filter"); }
  createDelay() { return this.create("delay"); }
  createConvolver() { return this.create("convolver"); }
  createAnalyser() { return this.create("analyser"); }
  createDynamicsCompressor() { return this.create("compressor"); }
  createOscillator() { const n = new Source("oscillator", this); this.nodes.push(n); return n; }
  createBufferSource() { const n = new Source("buffer", this); this.nodes.push(n); return n; }
  createBuffer(channels: number, length: number, sampleRate: number): AudioBuffer {
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    return { numberOfChannels: channels, length, sampleRate, duration: length / sampleRate,
      getChannelData: (channel: number) => data[channel]! } as AudioBuffer;
  }
  decodeAudioData = vi.fn(async (_data: ArrayBuffer) => this.createBuffer(1, 16000, 8000));
  resume = vi.fn(async () => { this.state = "running"; });
  close = vi.fn(async () => { this.state = "closed"; });
  asAudio() { return this as unknown as AudioContext; }
  get sources() { return this.nodes.filter((n): n is Source => n instanceof Source); }
  advance(seconds: number) {
    this.currentTime += seconds;
    for (const source of [...this.sources]) {
      const stop = source.stops.at(-1) ?? (!source.loop && source.buffer ? (source.starts[0] ?? Infinity) + source.buffer.duration : Infinity);
      if (stop <= this.currentTime) source.end();
    }
  }
}
const cues = DEFAULT_AUDIO_MANIFESTS.soundCues;
const zones = DEFAULT_AUDIO_MANIFESTS.zoneSoundscapes.zones;
const line = ALL_DIALOGUE_TREES.flatMap(t => Object.values(t.nodes)).flatMap(n => n.lines)
  .find(l => !l.voiceMeta.sfxCueBefore && !l.sfxHooks?.some(h => h.timing === "before_line"))!;
const rms = (samples: Float32Array) => Math.sqrt(samples.reduce((s, n) => s + n * n, 0) / samples.length);
const engines: SoundEngine[] = [];
const players: VoiceLinePlayer[] = [];
function engine(context = new Context(), extra: ConstructorParameters<typeof SoundEngine>[0] = {}) {
  const e = new SoundEngine({ context: context.asAudio(), mode: "subtitles", ...extra }); engines.push(e); return e;
}
async function flush() { for (let i = 0; i < 20; i++) await Promise.resolve(); }
beforeEach(() => vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "performance"] }));
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose(); for (const p of players.splice(0)) p.dispose();
  expect(vi.getTimerCount()).toBe(0); vi.useRealTimers();
});

describe("Stage 2B — complete manifest-backed generators", () => {
  it("covers all 64 canonical cues, 18 rooms, and every canonical zone without a Node runtime dependency", () => {
    expect(() => SoundCueManifestSchema.parse(cues)).not.toThrow();
    expect(() => ZoneSoundscapeManifestSchema.parse(DEFAULT_AUDIO_MANIFESTS.zoneSoundscapes)).not.toThrow();
    const covered = [...cues.foghorns.map(f => f.cueId), ...Object.keys(AMBIENT_PRESETS), ...Object.keys(MUSIC_PRESETS), ...Object.keys(FOLEY_PRESETS), ...PUZZLE_PRESENTATION_CUE_IDS];
    expect(new Set(covered)).toEqual(new Set(SOUND_CUE_IDS)); expect(covered).toHaveLength(64);
    expect(new Set(cues.reverbImpulses.map(r => r.reverbId))).toEqual(new Set(ROOM_IMPULSE_REVERB_IDS));
    expect(zones).toHaveLength(29);
  });
  it("creates a connected, stoppable generator for every cue and releases every node", async () => {
    const context = new Context(), e = engine(context); await e.unlock();
    for (const cue of SOUND_CUE_IDS) {
      const before = context.nodes.length;
      const handle = e.playCue(cue)!;
      expect(handle, cue).toBeDefined();
      const allocated = context.nodes.slice(before);
      expect(allocated.some(n => n instanceof Source && n.starts.length), cue).toBe(true);
      expect((handle.output as unknown as Node).connections.size).toBeGreaterThan(0);
      handle.stop(); expect(handle.stopped).toBe(true);
      expect(allocated.every(n => n.connections.size === 0), cue).toBe(true);
    }
  });
  it.each(["sfx_telegraph_paper_rustle", "sfx_notebook_pencil_jot"] as const)(
    "plays %s with audible strokes, soft edges and little high-frequency energy", async cue => {
      const c = new Context(); c.sampleRate = 48000;
      const e = engine(c); await e.unlock();
      expect(e.playCue(cue)).toBeDefined();
      const data = c.sources.at(-1)!.buffer!.getChannelData(0);
      const differences = data.slice(1).map((value, i) => value - data[i]!);
      expect(rms(data)).toBeGreaterThan(.003);
      expect(rms(differences)).toBeLessThan(rms(data) * .4);
      expect(Math.max(...data.map(Math.abs))).toBeLessThan(.15);
      expect(Math.max(...data.slice(0, 48).map(Math.abs))).toBeLessThan(.002);
    });
  it("renders distinct finite, bounded, non-silent PCM for all 35 Foley gestures and four footstep surfaces", () => {
    const context = new Context(), signatures = new Set<string>();
    for (const spec of cues.foleySfx) {
      const buffer = synthesizeFoley(context.asAudio(), spec), data = buffer.getChannelData(0);
      expect(buffer.duration).toBeCloseTo(spec.durationMs / 1000, 3);
      expect(data.every(Number.isFinite)).toBe(true); expect(rms(data)).toBeGreaterThan(.002);
      expect(Math.max(...data.map(Math.abs))).toBeLessThanOrEqual(.55);
      expect(Math.abs(data[0]!)).toBeLessThan(.001); expect(Math.abs(data.at(-1)!)).toBeLessThan(.001);
      signatures.add(Array.from(data.slice(40, 60)).map(n => n.toFixed(5)).join(","));
    }
    expect(signatures.size).toBe(35);
    for (const surface of ["wood", "stone", "metal", "water"] as const) expect(rms(synthesizeFootstep(context.asAudio(), surface).getChannelData(0))).toBeGreaterThan(.01);
  });
  it("synthesizes all room responses with predelay, RT60 decay, stereo decorrelation and bounded lazy caching", () => {
    const context = new Context(), bank = new ReverbBank(context.asAudio(), cues.reverbImpulses);
    for (const spec of cues.reverbImpulses) {
      const buffer = bank.get(spec.reverbId), data = buffer.getChannelData(0), first = Math.ceil(spec.preDelayMs * context.sampleRate / 1000);
      expect(buffer.duration).toBeCloseTo(spec.rt60DecaySec + spec.preDelayMs / 1000, 3);
      expect(data.slice(0, Math.floor(spec.preDelayMs * context.sampleRate / 1000)).every(n => n === 0)).toBe(true);
      expect(data.every(Number.isFinite)).toBe(true); expect(rms(data)).toBeGreaterThan(0);
      expect(rms(data.slice(-Math.floor(context.sampleRate * spec.rt60DecaySec * .1)))).toBeLessThan(rms(data.slice(first, first + Math.floor(context.sampleRate * spec.rt60DecaySec * .1))) * .025);
      expect(data).not.toEqual(buffer.getChannelData(1));
      expect(bank.get(spec.reverbId)).toBe(buffer);
    }
    const spec = cues.reverbImpulses[0]!;
    expect(bank.get(spec.reverbId).getChannelData(0)).toEqual(synthesizeImpulse(context.asAudio(), spec).getChannelData(0));
    const dome = bank.get("rotunda_whispering_dome").getChannelData(0);
    expect(dome[Math.round(.054 * context.sampleRate)]).toBeGreaterThan(.5);
    const room = new RoomReverb(context.asAudio(), bank, context.destination as unknown as AudioNode);
    room.setRoom("phone_speaker_filter");
    expect(context.nodes.filter(n => n.kind === "filter").map(n => [n.type, n.frequency.target])).toEqual([["highpass", 300], ["lowpass", 3400]]);
    for (const spec of cues.reverbImpulses) room.setRoom(spec.reverbId);
    expect(context.nodes.filter(n => n.kind === "convolver" && n.connections.size)).toHaveLength(3);
    room.dispose(); bank.clear();
  });
});

describe("puzzle-critical foghorns and adaptive music", () => {
  it("schedules exact fundamental/harmonic pitches and on/off boundaries for all five stations", () => {
    for (const spec of cues.foghorns) {
      const context = new Context();
      const bearing = zones.flatMap(z => z.positionalFoghorns).find(b => b.cueId === spec.cueId)!;
      const h = startFoghorn(context.asAudio(), context.destination as unknown as AudioNode, spec, bearing);
      const timeline = foghornTimeline(spec), sources = context.sources;
      expect(sources).toHaveLength(timeline.length * (spec.harmonicHzList.length + 1));
      let index = 0;
      for (const blast of timeline) for (const hz of blast.frequencies) {
        const oscillator = sources[index++]!;
        expect(oscillator.frequency.value).toBe(hz);
        expect(oscillator.starts[0]).toBe(blast.offsetSec);
        expect(oscillator.stops[0]).toBe(blast.offsetSec + blast.durationSec);
      }
      const panner = context.nodes.find(n => n.kind === "panner")!;
      expect([panner.positionX.value, panner.positionY.value, panner.positionZ.value]).toEqual(bearingPosition(bearing.azimuthDeg, bearing.elevationDeg, bearing.distanceMeters));
      expect(panner.rolloffFactor).toBe(0);
      expect(context.nodes.find(n => n.kind === "delay")!.delayTime.value).toBe(bearing.echoDelayMs / 1000);
      context.advance(spec.cyclePeriodSec); h.tick();
      expect(context.sources[sources.length]!.starts[0]).toBe(spec.cyclePeriodSec);
      context.state = "suspended"; context.advance(spec.cyclePeriodSec); const count = context.sources.length; h.tick(); expect(context.sources).toHaveLength(count);
      h.stop();
    }
    expect(foghornTimeline(cues.foghorns[0]!)[0]!.frequencies[0]).toBe(58.27);
    expect(foghornTimeline(cues.foghorns[1]!).map(b => [b.offsetSec, b.durationSec])).toEqual([[0, 1], [2, 1]]);
  });
  it("does not start a world horn at once on a zone change, and still plays an explicit cue immediately", async () => {
    const c = new Context(), e = engine(c, { random: randomFor("harbor-bells") });
    const cue = "foghorn_pier43_harbor_bell";
    const bellStarts = () => c.sources.filter(source => Math.abs(source.frequency.value / 349.23 - 1) < .03).flatMap(source => source.starts);
    await e.unlock();
    e.setZone("zone_3b_pier43_boardwalk", "day");
    c.advance(10); vi.advanceTimersByTime(40);
    e.setZone("zone_3a_cable_turnaround", "day");
    c.advance(4); vi.advanceTimersByTime(40);
    expect(bellStarts()).toEqual([]); // The first world horn is at least 15 s out.
    e.playCue(cue);
    expect(bellStarts().slice(-2)).toEqual([c.currentTime, c.currentTime + .8]);
  });
  it("keeps eight-bar scores in meter, with rests and at most 16 simultaneous oscillators per stem", () => {
    for (const spec of cues.musicStems) {
      const c = new Context(), h = startMusic(c.asAudio(), c.destination as unknown as AudioNode, spec);
      const beat = musicBeatSeconds(spec), meter = musicBeatsPerBar(spec);
      const score = MUSIC_PRESETS[spec.cueId];
      expect(score.bars.every(bar => bar.length === meter)).toBe(true);
      const phrase = beat * meter * score.bars.length;
      for (let i = 0; i < 2 * phrase; i += .05) { c.currentTime = i; h.tick(); }
      const events = c.sources.flatMap(s => [[s.starts[0]!, 1], [s.stops[0]!, -1]]);
      events.sort((a, b) => a[0]! - b[0]! || a[1]! - b[1]!);
      let active = 0, peak = 0;
      for (const [, delta] of events) { active += delta!; peak = Math.max(peak, active); }
      expect(peak, spec.cueId).toBeGreaterThan(2);
      expect(peak, spec.cueId).toBeLessThanOrEqual(16);
      expect(c.sources.some(s => Math.abs(s.starts[0]! - phrase) < .001)).toBe(true);
      const rest = phrase - beat * meter / 2;
      expect(c.sources.some(s => s.starts[0]! <= rest && s.stops[0]! > rest)).toBe(false);
      const count = c.sources.length;
      c.advance(300); h.tick(); expect(c.sources.length - count).toBeLessThan(12);
      h.stop();
    }
  });
  it("applies every zone/era/time curve and bar-quantized music changes without retaining old graphs", async () => {
    const c = new Context(), e = engine(c); await e.unlock();
    for (const zone of zones) {
      for (const time of ["day", "night", "storm_1907"] as const) if (zone.environmentCurves[time]) {
        e.setZone(zone.zoneId, time); e.setMusicState("puzzle_closeup"); e.setMusicState("stealth_snooping");
        c.advance(20); vi.advanceTimersByTime(100);
      }
    }
    e.dispose();
    expect(c.nodes.every(n => n.connections.size === 0)).toBe(true);
    expect(c.close).not.toHaveBeenCalled(); // Shared context ownership.
  });
  it("keeps music fades on the outgoing bar grid and applies closeup filtering even when the cue is unchanged", async () => {
    const c = new Context(); c.sampleRate = 48000;
    const e = engine(c); await e.unlock(); e.setZone("zone_1a_parlor", "day");
    c.advance(1); const before = c.nodes.length; e.setMusicState("stealth_snooping");
    const epoch = 3 * 60 / 76;
    const newGains = c.nodes.slice(before).filter(n => n.kind === "gain");
    expect(newGains.some(n => n.gain.events.some(v => v.kind === "set" && v.value === 0 && Math.abs(v.time - epoch) < .0001))).toBe(true);
    e.setMusicState("exploration"); e.setMusicState("puzzle_closeup");
    expect(c.nodes.some(n => n.kind === "filter" && n.frequency.target === zones[0]!.adaptiveMusic.barSync.closeupLowPassHz)).toBe(true);
  });
  it("keeps opening ambience, music and dialogue filter automation within a 24 kHz device's range", async () => {
    const c = new Context(); c.sampleRate = 24000;
    const e = engine(c); await e.unlock(); e.setZone("zone_1a_parlor", "day");
    const playback = e.playVoiceLine(line);
    e.setMusicState("puzzle_closeup"); e.setMusicState("exploration");
    const filters = c.nodes.filter(n => n.kind === "filter");
    expect(filters.length).toBeGreaterThan(4);
    expect(filters.flatMap(n => [n.frequency.value, ...n.frequency.events.map(event => event.value)])
      .every(hz => hz >= 0 && hz <= 12000)).toBe(true);
    e.stopVoiceLine(); await playback; e.dispose();
  });
});

describe("four buses, gesture unlock, subtitles and generated voice playback", () => {
  it("preserves independent volume/mute through exact -5 dB speech ducking and interruption", async () => {
    const c = new Context(), e = engine(c);
    e.setBusVolume("music", .35); e.setBusMuted("music", true); e.setZone("zone_1a_parlor", "day");
    expect(c.nodes).toHaveLength(0); await e.unlock();
    const first = e.playVoiceLine(line);
    expect(e.getBusState("music")).toEqual({ volume: .35, muted: true, duckGain: dbToGain(-5) });
    expect(e.getBusState("ambient3d").duckGain).toBeCloseTo(.562341325, 8);
    expect(e.getBusState("voice").duckGain).toBe(1);
    const buses = c.nodes.filter(n => n.kind === "gain").slice(0, 12);
    expect(buses[5]!.gain.target).toBeCloseTo(dbToGain(-5), 10);
    expect(buses[11]!.gain.target).toBeCloseTo(dbToGain(-5), 10);
    expect(buses[10]!.gain.target).toBe(0);
    expect(buses[2]!.gain.target).toBe(1);
    e.setBusVolume("music", .7); e.setBusMuted("music", false);
    const second = e.playVoiceLine(line); await first; e.stopVoiceLine(); await second;
    expect(e.getBusState("music")).toEqual({ volume: .7, muted: false, duckGain: 1 });
    expect(() => e.setBusVolume("voice", NaN)).toThrow();
    e.setBusVolume("sfx", 5); expect(e.getBusState("sfx").volume).toBe(1);
    expect(c.nodes.filter(n => n.kind === "compressor")).toHaveLength(1);
    expect(buses[10]!.gain.target).toBe(.7); expect(buses[11]!.gain.target).toBe(1);
  });
  it("works without Web Audio and resolves all 1,071 tokenized dialogue lines through the fallback", async () => {
    const all = new Map<string, SpokenLine>();
    for (const tree of ALL_DIALOGUE_TREES) for (const node of Object.values(tree.nodes)) {
      for (const spoken of node.lines) all.set(spoken.lineId, spoken);
      for (const choice of node.choices ?? []) if (choice.playerLine) all.set(choice.playerLine.lineId, choice.playerLine);
    }
    for (const bark of ALL_INSPECTION_BARKS) all.set(bark.line.lineId, bark.line);
    for (const doc of IN_WORLD_DOCUMENTS) all.set(doc.spokenExcerpt.lineId, doc.spokenExcerpt);
    expect(all.size).toBe(1071);
    const frames: SubtitleFrame[] = [];
    const p = new VoiceLinePlayer({ context: () => undefined, destination: () => undefined, reverbBank: () => undefined, onSubtitle: f => frames.push(f) }); players.push(p);
    for (const spoken of all.values()) {
      const done = p.play(spoken), frame = frames.at(-1)!;
      expect(frame.text).not.toContain("{{"); expect(frame.durationMs).toBeGreaterThan(100);
      const timeline = subtitleTimeline(frame.text, spoken.voiceMeta.speakingRate);
      expect(timeline.filter(f => f.word).map(f => f.word).join(" ")).toBe(frame.text.trim().split(/\s+/).join(" "));
      p.stop(); await done;
    }
  });
  it("emits all timed words, expression envelopes and a final REST frame in dev mode", async () => {
    const frames: SubtitleFrame[] = [], lips: { mouthShape: string; envelope: number }[] = [];
    const e = engine(new Context(), { onSubtitle: f => frames.push(f), onLipSync: f => lips.push(f) });
    await e.unlock(); const done = e.playVoiceLine(line);
    const duration = frames[0]!.durationMs; await vi.advanceTimersByTimeAsync(duration + 40); await done;
    expect(frames.filter(f => f.word).map(f => f.word).join(" ")).toBe(frames[0]!.text);
    expect(lips.some(f => f.envelope > 0)).toBe(true); expect(lips.at(-1)).toMatchObject({ mouthShape: "REST", envelope: 0 });
    expect(e.getBusState("ambient3d").duckGain).toBe(1); expect(frames.at(-1)!.finished).toBe(true);
  });
  it("tries MP3 when Opus decoding fails, consumes generator sidecars, and uses active-room convolution and analyser", async () => {
    const c = new Context(), frames: SubtitleFrame[] = [], fetcher = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith(".visemes.json")) return new Response(JSON.stringify({ lineId: line.lineId, frames: subtitleTimeline(line.text, 1) }));
      return new Response(new Uint8Array([1, 2, 3]));
    });
    c.decodeAudioData.mockRejectedValueOnce(new Error("Opus unsupported"));
    const e = engine(c, { mode: "auto", fetch: fetcher, onSubtitle: f => frames.push(f) });
    await e.unlock(); e.setZone("zone_4b_powder_magazine", "day"); const done = e.playVoiceLine(line); await flush();
    expect(fetcher.mock.calls.map(args => String(args[0]))).toContain(`/assets/audio/voices/${line.speakerId}/${line.lineId}.mp3`);
    expect(frames[0]!.mode).toBe("recorded"); expect(frames[0]!.durationMs).toBe(2000);
    const analyser = c.nodes.find(n => n.kind === "analyser")!; expect(analyser.connections.size).toBe(1);
    expect(c.nodes.some(n => n.kind === "convolver" && n.buffer?.duration === Math.ceil((2.65 + .028) * c.sampleRate) / c.sampleRate)).toBe(true);
    c.advance(2); await done; expect(frames.at(-1)!.finished).toBe(true);
    expect(e.getBusState("music").duckGain).toBe(1);
  });
  it("plays the batch generator's default speaker-folder output and matching sidecar", async () => {
    const c = new Context(), frames: SubtitleFrame[] = [];
    const generatedBase = `/assets/audio/voices/${line.speakerId}/${line.lineId}`;
    const fetcher = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === `${generatedBase}.visemes.json`) return new Response(JSON.stringify({ lineId: line.lineId, frames: subtitleTimeline(line.text, 1) }));
      if (url === `${generatedBase}.opus`) return new Response(new Uint8Array([1]));
      return new Response("missing", { status: 404 });
    });
    const e = engine(c, { mode: "auto", fetch: fetcher, onSubtitle: f => frames.push(f) });
    await e.unlock(); const done = e.playVoiceLine(line); await flush();
    expect(fetcher.mock.calls.map(args => String(args[0]))).toContain(`${generatedBase}.opus`);
    expect(fetcher.mock.calls.map(args => String(args[0]))).toContain(`${generatedBase}.visemes.json`);
    expect(frames[0]!.mode).toBe("recorded");
    c.advance(2); await done;
  });
  it("starts only the surviving recording on a dialogue remount and never reports unstarted subtitles", async () => {
    const c = new Context(), frames: SubtitleFrame[] = [];
    const fetcher = vi.fn(async (url: RequestInfo | URL) => String(url).endsWith(".opus")
      ? new Response(new Uint8Array([1])) : new Response("missing", { status: 404 }));
    const e = engine(c, { mode: "auto", fetch: fetcher, onSubtitle: f => frames.push(f) });
    await e.unlock();
    const cancelled = e.playVoiceLine(line);
    e.stopVoiceLine();
    const playing = e.playVoiceLine(line);
    await cancelled;
    await flush();
    const path = `/assets/audio/voices/${line.speakerId}/${line.lineId}`;
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([`${path}.opus`, `${path}.visemes.json`]);
    expect(frames[0]).toMatchObject({ lineId: line.lineId, mode: "recorded", finished: false });
    c.advance(2);
    await playing;
    expect(frames.every(f => f.mode === "recorded" && f.durationMs > 0)).toBe(true);
  });
  it("plays a prefetched line without downloading its Opus recording again", async () => {
    const c = new Context(), frames: SubtitleFrame[] = [];
    const fetcher = vi.fn(async (url: RequestInfo | URL) => String(url).endsWith(".opus")
      ? new Response(new Uint8Array([1])) : new Response("missing", { status: 404 }));
    const e = engine(c, { mode: "auto", fetch: fetcher, onSubtitle: f => frames.push(f) });
    await e.unlock();
    e.prefetchVoiceLine(line);
    e.prefetchVoiceLine(line);
    await flush();
    const path = `/assets/audio/voices/${line.speakerId}/${line.lineId}`;
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([`${path}.opus`]);
    const playing = e.playVoiceLine(line);
    await flush();
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([`${path}.opus`, `${path}.visemes.json`]);
    expect(frames[0]).toMatchObject({ lineId: line.lineId, mode: "recorded" });
    c.advance(2);
    await playing;
  });
  it("falls back after 404s, malformed audio/visemes, and hung loads; stop aborts pending work", async () => {
    const c = new Context(), frames: SubtitleFrame[] = [];
    const fetcher = vi.fn(async () => new Response("missing", { status: 404 }));
    const e = engine(c, { mode: "auto", fetch: fetcher, onSubtitle: f => frames.push(f) }); await e.unlock();
    let done = e.playVoiceLine(line); await flush(); expect(frames.at(-1)!.mode).toBe("subtitles"); e.stopVoiceLine(); await done;
    let resolveFetch!: (value: Response) => void;
    const hung = vi.fn(() => new Promise<Response>(resolve => { resolveFetch = resolve; }));
    const e2 = engine(c, { mode: "auto", fetch: hung, loadTimeoutMs: 200, onSubtitle: f => frames.push(f) }); await e2.unlock();
    done = e2.playVoiceLine(line); await vi.advanceTimersByTimeAsync(201);
    expect(frames.at(-1)!.mode).toBe("subtitles"); e2.stopVoiceLine(); await done;
    done = e2.playVoiceLine(line); e2.stopVoiceLine(); await done; resolveFetch(new Response(new Uint8Array([1]))); await flush();
    expect(e2.getBusState("music").duckGain).toBe(1);
  });
  it("rejects malformed sidecar timing and keeps recorded subtitles on the suspended audio clock", async () => {
    const c = new Context(), frames: SubtitleFrame[] = [];
    const fetcher = vi.fn(async (url: RequestInfo | URL) => String(url).endsWith(".json")
      ? new Response(JSON.stringify({ lineId: line.lineId, frames: [{ offsetMs: "bad", mouthShape: "AI" }] }))
      : new Response(new Uint8Array([1])));
    const e = engine(c, { mode: "auto", fetch: fetcher, onSubtitle: f => frames.push(f) }); await e.unlock();
    const done = e.playVoiceLine(line); await flush();
    expect(frames.at(-1)!.mode).toBe("recorded");
    c.advance(.5); vi.advanceTimersByTime(40); const count = frames.length;
    c.state = "suspended"; vi.advanceTimersByTime(5000);
    expect(frames).toHaveLength(count); expect(frames.at(-1)!.finished).toBe(false);
    c.state = "running"; c.advance(1.5); await done; expect(frames.at(-1)!.finished).toBe(true);
  });
  it("retains decoded speech if only the optional timing sidecar stalls", async () => {
    const c = new Context(), frames: SubtitleFrame[] = [];
    const fetcher = vi.fn((url: RequestInfo | URL): Promise<Response> => String(url).endsWith(".json")
      ? new Promise(() => {}) : Promise.resolve(new Response(new Uint8Array([1]))));
    const e = engine(c, { mode: "auto", fetch: fetcher, loadTimeoutMs: 100, onSubtitle: f => frames.push(f) }); await e.unlock();
    const done = e.playVoiceLine(line); await flush(); await vi.advanceTimersByTimeAsync(101);
    expect(frames.at(-1)!.mode).toBe("recorded");
    e.stopVoiceLine(); await done;
  });
  it("does not leak a timer when the subtitle consumer synchronously skips a line", async () => {
    let p: VoiceLinePlayer;
    p = new VoiceLinePlayer({ context: () => undefined, destination: () => undefined, reverbBank: () => undefined,
      onSubtitle: f => { if (!f.finished) p.stop(); } }); players.push(p);
    await p.play(line); expect(vi.getTimerCount()).toBe(0);
  });
  it("honors before/during/after cue offsets and cancels delayed hooks on the next line", async () => {
    const events: { cue: string; at: number }[] = [], frames: SubtitleFrame[] = [];
    const speaking = vi.fn();
    const p = new VoiceLinePlayer({ context: () => undefined, destination: () => undefined, reverbBank: () => undefined,
      mode: "subtitles", cueDurationMs: () => 200, onSubtitle: f => frames.push(f), onSpeakingChange: speaking,
      playCue: cue => events.push({ cue, at: performance.now() }) }); players.push(p);
    const hooked: SpokenLine = { ...line, voiceMeta: { ...line.voiceMeta, sfxCueBefore: "sfx_safe_tumbler_click", sfxCueAfter: undefined, sfxCueDuring: undefined },
      sfxHooks: [{ cueId: "sfx_radar_crt_ping", timing: "during_line", offsetMs: 100 },
        { cueId: "sfx_brass_key_unlock", timing: "after_line", offsetMs: 500 }] };
    const done = p.play(hooked), duration = frames[0]!.durationMs;
    expect(events[0]).toEqual({ cue: "sfx_safe_tumbler_click", at: 0 });
    expect(speaking).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(350);
    expect(speaking).toHaveBeenCalledWith(true);
    expect(events.find(e => e.cue === "sfx_radar_crt_ping")!.at).toBeGreaterThanOrEqual(300);
    await vi.advanceTimersByTimeAsync(duration - 350 + 250); await done;
    expect(events.some(e => e.cue === "sfx_brass_key_unlock")).toBe(false);
    await vi.advanceTimersByTimeAsync(550);
    expect(events.at(-1)!.cue).toBe("sfx_brass_key_unlock");
    const next = p.play(hooked); await vi.advanceTimersByTimeAsync(duration + 250); await next;
    const count = events.filter(e => e.cue === "sfx_brass_key_unlock").length;
    const replacement = p.play(line); p.stop(); await replacement; await vi.advanceTimersByTimeAsync(550);
    expect(events.filter(e => e.cue === "sfx_brass_key_unlock")).toHaveLength(count);
  });
  it("resumes only on unlock, does not accumulate pre-unlock effects, and closes only owned contexts", async () => {
    const c = new Context(); c.state = "suspended";
    const e = new SoundEngine({ createContext: () => c.asAudio() }); engines.push(e);
    expect(e.playCue("sfx_locked_latch_rattle")).toBeUndefined(); expect(c.nodes).toHaveLength(0);
    await e.unlock(); expect(c.resume).toHaveBeenCalledOnce();
    e.dispose(); e.dispose(); expect(c.close).toHaveBeenCalledOnce();
    await e.unlock(); expect(e.playCue("sfx_safe_tumbler_click")).toBeUndefined();
  });
});

describe("Puzzle presentation cues (docs/12 section 7)", () => {
  const specs = PUZZLE_PRESENTATION_CUE_IDS.map(id => cues.foleySfx.find(s => s.cueId === id)!);
  const peak = (data: Float32Array) => data.reduce((m, n) => Math.max(m, Math.abs(n)), 0);
  // Quietest existing interface cue, the bar these must stay at or below.
  const interfacePeak = Math.min(...["sfx_notebook_pencil_jot", "sfx_safe_tumbler_click", "sfx_wigwag_disc_click"]
    .map(id => peak(synthesizeFoley(new Context().asAudio(), cues.foleySfx.find(s => s.cueId === id)!).getChannelData(0))));
  const limits = { sfx_puzzle_push_in_whoosh: [250, 450], sfx_puzzle_panel_settle: [100, 200],
    sfx_puzzle_panel_release: [80, 200], sfx_puzzle_camera_return_whoosh: [150, 350] } as const;

  it("are in the manifest on the Foley bus, non-positional and within their duration limits", () => {
    expect(specs.every(Boolean)).toBe(true);
    for (const spec of specs) {
      expect(spec.bus).toBe("foley_sfx"); expect(spec.isPositional3d).toBe(false);
      const [low, high] = limits[spec.cueId as keyof typeof limits]; expect(spec.durationMs).toBeGreaterThanOrEqual(low); expect(spec.durationMs).toBeLessThanOrEqual(high);
    }
    expect(cues.foleySfx.find(s => s.cueId === "sfx_puzzle_camera_return_whoosh")!.durationMs)
      .toBeLessThan(cues.foleySfx.find(s => s.cueId === "sfx_puzzle_push_in_whoosh")!.durationMs);
  });
  it("render finite, quiet, click-free PCM no louder than existing interface cues", () => {
    for (const spec of specs) for (let variant = 0; variant < 12; variant++) {
      const buffer = synthesizeFoley(new Context().asAudio(), spec, variant), data = buffer.getChannelData(0);
      expect(buffer.duration, spec.cueId).toBeCloseTo(spec.durationMs / 1000, 2);
      expect(data.every(Number.isFinite), spec.cueId).toBe(true);
      expect(rms(data), spec.cueId).toBeGreaterThan(.004);
      expect(peak(data), spec.cueId).toBeLessThanOrEqual(PUZZLE_PRESENTATION_PEAKS[spec.cueId as keyof typeof PUZZLE_PRESENTATION_PEAKS] + 1e-6);
      expect(peak(data), spec.cueId).toBeLessThanOrEqual(interfacePeak);
      expect(peak(data), spec.cueId).toBeLessThanOrEqual(.25);
      expect(Math.abs(data[0]!)).toBeLessThan(.001); expect(Math.abs(data.at(-1)!)).toBeLessThan(.001);
      // No sharp transient: the first 2 ms (8 kHz mock context) are far below the cue's own peak.
      expect(peak(data.subarray(0, 16)), spec.cueId).toBeLessThan(peak(data) * .4);
    }
  });
  it("differ between seeds and repeat exactly for the same seed", () => {
    for (const spec of specs) {
      const render = (variant: number) => Array.from(synthesizePuzzlePresentation(new Context().asAudio(), spec.cueId as never, spec.durationMs / 1000, variant).getChannelData(0));
      expect(render(1)).not.toEqual(render(2)); expect(render(7)).toEqual(render(7));
    }
  });
  it("the engine re-renders them per play instead of replaying one cached buffer", async () => {
    const context = new Context(), e = engine(context); await e.unlock();
    for (const spec of specs) {
      const before = context.sources.length;
      e.playCue(spec.cueId)!; e.playCue(spec.cueId)!;
      const [first, second] = context.sources.slice(before).map(s => s.buffer!.getChannelData(0));
      expect(first, spec.cueId).not.toEqual(second);
    }
  });
});
