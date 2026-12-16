import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ZoneSoundscapeManifestSchema } from "../src/data/audio/index.js";
import {
  AMBIENT_CLOCK, AMBIENT_DRIFT_GAP, AMBIENT_EVENT_GAPS, ENCLOSED_FOGHORN, FOGHORN_BASE_DB, FOGHORN_FIRST_DELAY_SEC,
  FOGHORN_GAP_SEC, FOGHORN_LEVEL_JITTER_DB, FOGHORN_PITCH_JITTER, GULL_CRIES, GULL_DISTANCE_M, GULL_GAP_SEC,
  FoghornPlanner, GullPlanner, audibleFoghorns, gullsActive, planAmbientEvents, planGullCall,
  type AmbientTexture, type AudibleFoghorn,
} from "../src/audio/ambientEvents.js";
import { AMBIENT_PRESETS, startAmbient } from "../src/audio/ambient.js";
import { startGullCall } from "../src/audio/gulls.js";
import { randomFor } from "../src/audio/dsp.js";
import { DEFAULT_AUDIO_MANIFESTS, SoundEngine } from "../src/audio/index.js";
import type { AmbientEventInfo } from "../src/audio/SoundEngine.js";

// A light Web Audio double: it records source starts and automation, and (unlike the Stage 2B
// double) forgets finished sources so a simulated hour of audio stays cheap.
class Param {
  value = 1; events: { kind: string; value: number; time: number }[] = []; log: number[] = [];
  setValueAtTime(value: number, time: number) { this.value = value; this.events.push({ kind: "set", value, time }); return this; }
  linearRampToValueAtTime(value: number, time: number) { this.log.push(time); this.events.push({ kind: "linear", value, time }); return this; }
  exponentialRampToValueAtTime(value: number, time: number) { this.events.push({ kind: "exponential", value, time }); return this; }
  cancelScheduledValues(time: number) { this.events = this.events.filter(e => e.time < time); return this; }
  cancelAndHoldAtTime(time: number) { return this.cancelScheduledValues(time); }
}
class Node {
  connections = new Set<Node | Param>();
  gain = new Param(); frequency = new Param(); Q = new Param(); delayTime = new Param();
  positionX = new Param(); positionY = new Param(); positionZ = new Param();
  threshold = new Param(); knee = new Param(); ratio = new Param(); attack = new Param(); release = new Param();
  type = "sine"; panningModel = "equalpower"; rolloffFactor = 1; maxDistance = 10000; refDistance = 1;
  buffer: AudioBuffer | null = null; fftSize = 256;
  constructor(readonly kind: string) {}
  connect(node: Node | Param) { this.connections.add(node); return node; }
  disconnect(node?: Node) { if (node) this.connections.delete(node); else this.connections.clear(); }
  getByteTimeDomainData(data: Uint8Array) { data.fill(140); }
}
class Source extends Node {
  starts: number[] = []; stops: number[] = []; loop = false; onended: ((event: Event) => void) | null = null;
  constructor(kind: string, private readonly context: Context) { super(kind); }
  start(time = this.context.currentTime) { this.starts.push(time); this.context.live.add(this); }
  stop(time = this.context.currentTime) { this.stops.push(time); if (time <= this.context.currentTime) this.end(); }
  end() { this.context.live.delete(this); const callback = this.onended; this.onended = null; callback?.(new Event("ended")); }
}
class Context {
  sampleRate = 8000; currentTime = 0; state = "running";
  nodes: Node[] = []; allSources: Source[] = []; live = new Set<Source>(); destination = new Node("destination");
  starts: { time: number; hz: number; type: string }[] = [];
  listener = Object.fromEntries(["positionX", "positionY", "positionZ", "forwardX", "forwardY", "forwardZ", "upX", "upY", "upZ"].map(k => [k, new Param()]));
  constructor(private readonly retain = false) {}
  create(kind: string) { const node = new Node(kind); if (this.retain) this.nodes.push(node); return node; }
  createGain() { return this.create("gain"); }
  createPanner() { return this.create("panner"); }
  createBiquadFilter() { return this.create("filter"); }
  createDelay() { return this.create("delay"); }
  createConvolver() { return this.create("convolver"); }
  createAnalyser() { return this.create("analyser"); }
  createDynamicsCompressor() { return this.create("compressor"); }
  createOscillator() { const n = new Source("oscillator", this); if (this.retain) { this.nodes.push(n); this.allSources.push(n); } return n; }
  createBufferSource() { const n = new Source("buffer", this); if (this.retain) { this.nodes.push(n); this.allSources.push(n); } return n; }
  createBuffer(channels: number, length: number, sampleRate: number): AudioBuffer {
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    return { numberOfChannels: channels, length, sampleRate, duration: length / sampleRate, getChannelData: (c: number) => data[c]! } as AudioBuffer;
  }
  resume = vi.fn(async () => { this.state = "running"; });
  close = vi.fn(async () => { this.state = "closed"; });
  asAudio() { return this as unknown as AudioContext; }
  advance(seconds: number) {
    this.currentTime += seconds;
    for (const source of this.live) { const stop = source.stops.at(-1); if (stop !== undefined && stop <= this.currentTime) source.end(); }
  }
}

const zones = DEFAULT_AUDIO_MANIFESTS.zoneSoundscapes.zones, cues = DEFAULT_AUDIO_MANIFESTS.soundCues;
const engines: SoundEngine[] = [];
beforeEach(() => vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "performance"] }));
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
  expect(vi.getTimerCount()).toBe(0); vi.useRealTimers();
});

const gaps = (times: readonly number[]) => times.slice(1).map((t, i) => t - times[i]!);
const spread = (values: readonly number[]) => {
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length);
};
/** Largest share of events that have a partner exactly one (consecutive-gap) period later; 1 = metronome. */
function periodicShare(times: readonly number[]): number {
  const key = (t: number) => Math.round(t * 200), present = new Set(times.map(key));
  let best = 0;
  for (const period of new Set(gaps(times).map(g => Math.round(g * 200) / 200))) {
    let matches = 0;
    for (const t of times) if (present.has(key(t + period)) || present.has(key(t + period) + 1) || present.has(key(t + period) - 1)) matches++;
    best = Math.max(best, matches / times.length);
  }
  return best;
}
function startEngine(context: Context, seed: string, onAmbientEvent?: (e: AmbientEventInfo) => void) {
  const e = new SoundEngine({ context: context.asAudio(), mode: "subtitles", random: randomFor(seed), onAmbientEvent }); engines.push(e); return e;
}
function runEngine(context: Context, seconds: number, step = .1) {
  for (let t = 0; t < seconds; t += step) { context.advance(step); vi.advanceTimersByTime(40); }
}
async function collectEvents(zoneId: Parameters<SoundEngine["setZone"]>[0], time: Parameters<SoundEngine["setZone"]>[1], seconds: number, seed: string) {
  const context = new Context(), events: AmbientEventInfo[] = [], e = startEngine(context, seed, ev => events.push(ev));
  e.setBusMuted("music", true); await e.unlock(); e.setZone(zoneId, time); runEngine(context, seconds);
  e.dispose(); return events;
}

describe("foghorns: sparse, irregular, zone-appropriate", () => {
  const candidates = (n: number): AudibleFoghorn[] => cues.foghorns.slice(0, n).map(f => ({
    cueId: f.cueId, extraGainDb: 0, lowPassHz: 1500,
    bearing: { cueId: f.cueId, azimuthDeg: 0, elevationDeg: 0, distanceMeters: 1000, attenuationGainDb: -10, fogLowPassCutoffHz: 1500, echoDelayMs: 500 } }));

  it("draws gaps between 35 and 110 s that are never a fixed interval", () => {
    const planner = new FoghornPlanner(randomFor("gaps")), drawn = Array.from({ length: 400 }, () => planner.gapSec());
    expect(FOGHORN_GAP_SEC).toEqual({ minSec: 35, maxSec: 110 });
    expect(Math.min(...drawn)).toBeGreaterThanOrEqual(35); expect(Math.max(...drawn)).toBeLessThanOrEqual(110);
    expect(new Set(drawn.map(g => g.toFixed(3))).size).toBeGreaterThan(390);
    expect(spread(drawn)).toBeGreaterThan(15);
    for (let i = 0; i < 50; i++) {
      const first = planner.firstDelaySec();
      expect(first).toBeGreaterThanOrEqual(FOGHORN_FIRST_DELAY_SEC.minSec); expect(first).toBeLessThanOrEqual(FOGHORN_FIRST_DELAY_SEC.maxSec);
    }
  });
  it("never repeats a horn immediately when more than one is available, and varies level and pitch a little", () => {
    const planner = new FoghornPlanner(randomFor("picks")), pool = candidates(3), seen = new Set<string>();
    let previous: string | undefined;
    for (let i = 0; i < 600; i++) {
      const pick = planner.pick(pool)!;
      expect(pick.cueId).not.toBe(previous); previous = pick.cueId; seen.add(pick.cueId);
      const base = pick.cueId === "foghorn_pier43_harbor_bell" ? FOGHORN_BASE_DB.bell : FOGHORN_BASE_DB.horn;
      expect(Math.abs(pick.gainDb - base)).toBeLessThanOrEqual(FOGHORN_LEVEL_JITTER_DB);
      expect(Math.abs(pick.pitchRatio - 1)).toBeLessThanOrEqual(FOGHORN_PITCH_JITTER);
    }
    expect(seen.size).toBe(3);
    const gains = Array.from({ length: 200 }, () => planner.pick(pool)!.gainDb);
    expect(new Set(gains.map(g => g.toFixed(2))).size).toBeGreaterThan(150);
    const single = new FoghornPlanner(randomFor("single")); // Only one horn exists: a repeat is unavoidable, and allowed.
    expect(single.pick(candidates(1))!.cueId).toBe(single.pick(candidates(1))!.cueId);
    expect(single.pick([])).toBeUndefined();
  });
  it("hears only the zone's own bearings: none without bearings, quieter and dulled indoors, none when buried", () => {
    for (const zone of zones) {
      const audible = audibleFoghorns(zone);
      if (zone.positionalFoghorns.length === 0) expect(audible, zone.zoneId).toEqual([]);
      for (const horn of audible) {
        expect(zone.positionalFoghorns.some(b => b.cueId === horn.cueId), zone.zoneId).toBe(true);
        if (zone.isOutdoor) expect(horn.extraGainDb).toBe(0);
        else {
          expect(horn.extraGainDb).toBe(ENCLOSED_FOGHORN.extraGainDb);
          expect(horn.lowPassHz).toBeLessThanOrEqual(ENCLOSED_FOGHORN.lowPassHz);
          expect(horn.bearing.attenuationGainDb).toBeGreaterThan(ENCLOSED_FOGHORN.inaudibleBelowDb);
        }
      }
    }
    const library = zones.find(z => z.zoneId === "zone_1b_turret_library")!;
    expect(library.positionalFoghorns).toHaveLength(1); expect(audibleFoghorns(library)).toEqual([]);
    expect(zones.some(z => z.positionalFoghorns.length === 0)).toBe(true);
  });
  it("in the running engine: no horn in zones without bearings, irregular 35 to 110 s gaps elsewhere", async () => {
    expect(await collectEvents("zone_1a_parlor", "day", 1500, "parlor")).toEqual([]);
    expect(await collectEvents("zone_5a3_basalt_sea_cave", "night", 1500, "cave")).toEqual([]);
    const events = (await collectEvents("zone_4c_barbette_roof", "night", 6000, "roof")).filter(ev => ev.kind === "foghorn");
    expect(events.length).toBeGreaterThan(40);
    const between = gaps(events.map(ev => ev.atSec));
    expect(Math.min(...between)).toBeGreaterThanOrEqual(35 - .11); expect(Math.max(...between)).toBeLessThanOrEqual(110 + .11);
    expect(spread(between)).toBeGreaterThan(15); expect(periodicShare(events.map(ev => ev.atSec))).toBeLessThan(.2);
    for (let i = 1; i < events.length; i++) expect(events[i]!.cueId).not.toBe(events[i - 1]!.cueId);
    expect(new Set(events.map(ev => ev.cueId)).size).toBe(3); // The roof hears all three bridge horns.
  });
  it("keeps the horn clock across zone changes, and each horn is a one-shot that frees every node", async () => {
    const context = new Context(true), events: AmbientEventInfo[] = [], e = startEngine(context, "hop", ev => events.push(ev));
    e.setBusMuted("music", true); await e.unlock();
    for (let i = 0; i < 20; i++) { e.setZone(i % 2 ? "zone_4a_fort_courtyard" : "zone_4c_barbette_roof", "day"); runEngine(context, 4); }
    // A restart on each hop (every 4 s) would never reach the 15 s minimum first delay.
    expect(events.length).toBeGreaterThan(0);
    expect(events[0]!.atSec).toBeGreaterThanOrEqual(FOGHORN_FIRST_DELAY_SEC.minSec); expect(events[0]!.atSec).toBeLessThanOrEqual(FOGHORN_FIRST_DELAY_SEC.maxSec);
    runEngine(context, 80);
    e.stopZone(); runEngine(context, 30);
    const horn = context.allSources.filter(s => s.stops.length && s.starts.length && s.type === "sine" && s.starts[0]! > 0);
    expect(horn.length).toBeGreaterThan(0);
    for (const s of horn) expect(s.connections.size).toBe(0);
  });
});

describe("seagulls: data driven, sparse, daytime, open air only", () => {
  const FLAGGED = ["zone_2b_battery_overlook", "zone_3a_cable_turnaround", "zone_3b_pier43_boardwalk", "zone_4a_fort_courtyard",
    "zone_4c_barbette_roof", "zone_5a1_lands_end_terrace", "zone_5a2_sutro_baths_ruins"];
  it("flags only the open-air waterfront zones, and the schema rejects gulls indoors or in 1907", () => {
    expect(zones.filter(z => z.seagulls).map(z => z.zoneId).sort()).toEqual(FLAGGED);
    for (const zone of zones) if (zone.seagulls) { expect(zone.isOutdoor).toBe(true); expect(zone.era).toBe("2026"); }
    expect(() => ZoneSoundscapeManifestSchema.parse(DEFAULT_AUDIO_MANIFESTS.zoneSoundscapes)).not.toThrow();
    const withGull = (zoneId: string, seagulls: unknown) => ({ ...DEFAULT_AUDIO_MANIFESTS.zoneSoundscapes,
      zones: zones.map(z => z.zoneId === zoneId ? { ...z, seagulls } : z) });
    const gull = { gainDb: -14, nightProbability: .1 };
    for (const indoor of ["zone_1a_parlor", "zone_5a3_basalt_sea_cave", "zone_5b1_1907_ocean_parlor", "zone_7b_cellhouse_broadway"]) {
      expect(ZoneSoundscapeManifestSchema.safeParse(withGull(indoor, gull)).success, indoor).toBe(false);
    }
    expect(ZoneSoundscapeManifestSchema.safeParse(withGull("zone_4a_fort_courtyard", { gainDb: 3, nightProbability: .1 })).success).toBe(false);
    expect(ZoneSoundscapeManifestSchema.safeParse(withGull("zone_4a_fort_courtyard", { gainDb: -14, nightProbability: 2 })).success).toBe(false);
  });
  it("gullsActive is off for unflagged zones, indoors and the storm", () => {
    for (const zone of zones) {
      expect(!!gullsActive(zone, "day")).toBe(FLAGGED.includes(zone.zoneId));
      expect(gullsActive(zone, "storm_1907")).toBeUndefined();
    }
    expect(gullsActive({ isOutdoor: false, era: "2026", seagulls: { gainDb: -14, nightProbability: .1 } }, "day")).toBeUndefined();
  });
  it("plans 2 to 5 cries per call, each call different, mostly distant and quiet", () => {
    const random = randomFor("calls"), plans = Array.from({ length: 400 }, () => planGullCall(random, { gainDb: -14 }));
    for (const plan of plans) {
      expect(plan.cries.length).toBeGreaterThanOrEqual(GULL_CRIES.min); expect(plan.cries.length).toBeLessThanOrEqual(GULL_CRIES.max);
      expect(plan.distanceM).toBeGreaterThanOrEqual(GULL_DISTANCE_M.near); expect(plan.distanceM).toBeLessThanOrEqual(GULL_DISTANCE_M.far);
      expect(plan.azimuthDeg).toBeGreaterThanOrEqual(0); expect(plan.azimuthDeg).toBeLessThan(360);
      for (const cry of plan.cries) { expect(cry.durationSec).toBeGreaterThan(.15); expect(cry.startHz).toBeGreaterThan(900); expect(cry.peakHz).toBeLessThan(5200); }
    }
    expect(new Set(plans.map(p => p.cries.length)).size).toBe(4);
    expect(new Set(plans.map(p => p.cries[0]!.startHz.toFixed(1))).size).toBeGreaterThan(390);
    expect(new Set(plans.map(p => p.cries[0]!.durationSec.toFixed(6))).size).toBeGreaterThan(390);
    const far = plans.filter(p => p.distanceM > (GULL_DISTANCE_M.near + GULL_DISTANCE_M.far) / 2).length;
    expect(far).toBeGreaterThan(plans.length * .6);
    expect(plans.filter(p => p.gainDb < -20).length).toBeGreaterThan(plans.length * .5);
    expect(Math.max(...plans.map(p => p.azimuthDeg)) - Math.min(...plans.map(p => p.azimuthDeg))).toBeGreaterThan(300);
  });
  it("waits 25 to 90 s by day, irregularly, and several times longer at night", () => {
    const config = { gainDb: -14, nightProbability: .1 };
    const day = new GullPlanner(randomFor("day"), config, false), night = new GullPlanner(randomFor("night"), config, true);
    const dayGaps = Array.from({ length: 300 }, () => day.gapSec()), nightGaps = Array.from({ length: 300 }, () => night.gapSec());
    expect(GULL_GAP_SEC).toEqual({ minSec: 25, maxSec: 90 });
    expect(Math.min(...dayGaps)).toBeGreaterThanOrEqual(25); expect(Math.max(...dayGaps)).toBeLessThanOrEqual(90);
    expect(spread(dayGaps)).toBeGreaterThan(10); expect(new Set(dayGaps.map(g => g.toFixed(3))).size).toBeGreaterThan(290);
    const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
    expect(mean(nightGaps)).toBeGreaterThan(mean(dayGaps) * 4);
  });
  it("in the running engine: calls only in flagged zones by day, almost none at night, never in the storm", async () => {
    let day = 0, night = 0;
    for (const zone of zones) {
      for (const time of ["day", "night", "storm_1907"] as const) {
        if (!zone.environmentCurves[time]) continue;
        const gulls = (await collectEvents(zone.zoneId, time, 900, `gull:${zone.zoneId}:${time}`)).filter(ev => ev.kind === "gull");
        if (!FLAGGED.includes(zone.zoneId) || time === "storm_1907") expect(gulls, `${zone.zoneId}/${time}`).toEqual([]);
        else if (time === "day") { day += gulls.length; expect(gulls.length, zone.zoneId).toBeGreaterThan(3); }
        else night += gulls.length;
      }
    }
    expect(day).toBeGreaterThan(40); expect(night).toBeLessThan(day / 4);
  });
  it("day calls in the engine follow the 25 to 90 s gap and each call frees its nodes", async () => {
    const context = new Context(true), events: AmbientEventInfo[] = [], e = startEngine(context, "waterfront", ev => events.push(ev));
    e.setBusMuted("music", true); await e.unlock(); e.setZone("zone_3b_pier43_boardwalk", "day"); runEngine(context, 2500);
    const calls = events.filter(ev => ev.kind === "gull"), between = gaps(calls.map(c => c.atSec));
    expect(calls.length).toBeGreaterThan(20);
    expect(Math.min(...between)).toBeGreaterThanOrEqual(25 - .11); expect(Math.max(...between)).toBeLessThanOrEqual(90 + .11);
    expect(periodicShare(calls.map(c => c.atSec))).toBeLessThan(.2);
    e.stopZone(); runEngine(context, 30);
    const sawtooth = context.allSources.filter(s => s.type === "sawtooth");
    expect(sawtooth.length).toBeGreaterThan(40);
    for (const s of sawtooth) expect(s.connections.size).toBe(0);
  });
  it("builds a call from swept oscillators and disposes everything when it ends", () => {
    const context = new Context(true), plan = planGullCall(randomFor("one"), { gainDb: -14 });
    const handle = startGullCall(context.asAudio(), context.destination as unknown as AudioNode, plan, 1);
    const cries = context.allSources.filter(s => s.type === "sawtooth");
    expect(cries).toHaveLength(plan.cries.length);
    for (const [i, cry] of cries.entries()) {
      expect(cry.starts[0]).toBeCloseTo(1 + plan.cries[i]!.offsetSec, 6);
      expect(cry.frequency.events.filter(ev => ev.kind === "linear")).toHaveLength(2);
    }
    context.advance(plan.totalSec + 2); handle.tick();
    expect(handle.stopped).toBe(true); expect(context.live.size).toBe(0);
    expect(context.nodes.every(n => n.connections.size === 0)).toBe(true);
  });
});

describe("ambient textures: no fixed accent period, no repeating bed", () => {
  const tonal = (hz: number) => hz === AMBIENT_CLOCK.tickHz || hz === AMBIENT_CLOCK.tockHz;
  function run(cueId: keyof typeof AMBIENT_PRESETS, seconds: number, seed: string) {
    const context = new Context(true), spec = cues.ambientLoops.find(a => a.cueId === cueId)!;
    const handle = startAmbient(context.asAudio(), context.destination as unknown as AudioNode, spec, { random: randomFor(seed), lowPassHz: 9000 });
    for (let t = 0; t < seconds; t += .05) { context.advance(.05); handle.tick(); }
    return { context, handle };
  }

  it("every accent is drawn from a gap range at least 3 times wide, and the clock is the only steady beat", () => {
    for (const [texture, range] of Object.entries(AMBIENT_EVENT_GAPS) as [AmbientTexture, (typeof AMBIENT_EVENT_GAPS)[AmbientTexture]][]) {
      if (!range) continue;
      expect(range.maxSec / range.minSec, texture).toBeGreaterThanOrEqual(3);
      const times = planAmbientEvents(range, randomFor(`plan:${texture}`), 1800);
      expect(times.length, texture).toBeGreaterThan(5);
      expect(periodicShare(times), texture).toBeLessThan(.2);
      expect(spread(gaps(times)), texture).toBeGreaterThan(range.minSec * .4);
    }
    expect(AMBIENT_DRIFT_GAP.maxSec / AMBIENT_DRIFT_GAP.minSec).toBeGreaterThanOrEqual(3);
    expect(periodicShare([...Array(60).keys()])).toBeGreaterThan(.9); // The detector does flag a metronome.
    expect(AMBIENT_CLOCK.cueId).toBe("amb_victorian_parlor_clock_rain");
    expect(Object.entries(AMBIENT_PRESETS).filter(([, texture]) => texture === "rain")).toEqual([[AMBIENT_CLOCK.cueId, "rain"]]);
  });
  it("renders each of the 16 cues for ten minutes with irregular events and no metronome", () => {
    for (const cueId of Object.keys(AMBIENT_PRESETS) as (keyof typeof AMBIENT_PRESETS)[]) {
      const { context, handle } = run(cueId, 600, `graph:${cueId}`);
      const starts = context.allSources.filter(s => s.type !== "sine" || !tonal(s.frequency.events[0]?.value ?? s.frequency.value))
        .flatMap(s => s.starts.slice(0, 1).map(time => ({ time, hz: s.frequency.events[0]?.value ?? s.frequency.value })));
      const clock = context.allSources.filter(s => tonal(s.frequency.events[0]?.value ?? s.frequency.value));
      const texture = AMBIENT_PRESETS[cueId];
      // Removed: the old rain tick alternated 860 and 1040 Hz on a one second period.
      expect(starts.some(s => s.hz === 860 || s.hz === 1040), cueId).toBe(false);
      if (cueId === AMBIENT_CLOCK.cueId) {
        const ticks = clock.map(s => s.starts[0]!);
        expect(ticks.length).toBeGreaterThan(500);
        for (const g of gaps(ticks)) expect(g).toBeCloseTo(AMBIENT_CLOCK.periodSec, 6);
      } else expect(clock, cueId).toHaveLength(0);
      const events = starts.map(s => s.time).filter(t => t > .1).sort((a, b) => a - b);
      if (AMBIENT_EVENT_GAPS[texture] && ["rain", "wharf", "calliope", "cave", "cistern", "lagoon", "quiet"].includes(texture)) {
        expect(events.length, cueId).toBeGreaterThan(8);
        // Cluster onsets (a bark run or phrase is one event) and check those for a period.
        const onsets = events.filter((t, i) => i === 0 || t - events[i - 1]! > 1.8);
        if (onsets.length > 8) expect(periodicShare(onsets), cueId).toBeLessThan(.25);
        if (texture === "rain") expect(spread(gaps(events)), cueId).toBeGreaterThan(.2);
      }
      handle.stop();
      expect(context.nodes.every(n => n.connections.size === 0), cueId).toBe(true);
    }
  });
  it("keeps live node counts bounded and below the old per-cue footprint, and drifts level and tone", () => {
    for (const cueId of Object.keys(AMBIENT_PRESETS) as (keyof typeof AMBIENT_PRESETS)[]) {
      const { context, handle } = run(cueId, 120, `nodes:${cueId}`);
      const liveNodes = context.nodes.filter(n => n.connections.size > 0).length;
      expect(liveNodes, cueId).toBeLessThan(40);
      expect(context.live.size, cueId).toBeLessThan(25);
      const filters = context.nodes.filter(n => n.kind === "filter");
      const drifted = filters[0]!.frequency.log;
      expect(drifted.length, cueId).toBeGreaterThan(10);
      expect(spread(gaps(drifted)), cueId).toBeGreaterThan(.5);
      handle.stop();
    }
  });
  it("loops a long noise bed whose seam has no dip or jump", () => {
    for (const cueId of ["amb_victorian_parlor_clock_rain", "amb_sutro_ruins_pacific_swells", "amb_1907_cliff_house_thunder_gaslight"] as const) {
      const context = new Context(true), spec = cues.ambientLoops.find(a => a.cueId === cueId)!;
      context.sampleRate = 8000;
      const handle = startAmbient(context.asAudio(), context.destination as unknown as AudioNode, spec, { random: randomFor("seam") });
      const bed = context.allSources.find(s => s.loop)!.buffer!;
      expect(bed.duration).toBeGreaterThanOrEqual(8);
      for (let channel = 0; channel < 2; channel++) {
        const data = bed.getChannelData(channel), rms = (a: number, b: number) => Math.sqrt(data.slice(a, b).reduce((s, v) => s + v * v, 0) / (b - a));
        const typicalStep = rms(1000, 9000) * 1.5 + 1e-6;
        expect(Math.abs(data[0]! - data[data.length - 1]!)).toBeLessThan(typicalStep * 3 + .01);
        const edge = Math.floor(bed.sampleRate * .05), middle = rms(Math.floor(data.length / 2), Math.floor(data.length / 2) + edge);
        expect(rms(0, edge)).toBeGreaterThan(middle * .5); expect(rms(data.length - edge, data.length)).toBeGreaterThan(middle * .5);
      }
      handle.stop();
    }
  });
});
