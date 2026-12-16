import type { FoghornCueId, MusicStemSpec, SoundCueId } from "../contracts/audio.js";
import type { SpokenLine } from "../contracts/dialogue.js";
import type { TimeOfDay, ZoneId } from "../contracts/zones.js";
import type { AdaptiveMusicStateKey, ZoneSoundscapeEntry } from "../data/audio/index.js";
import { DEFAULT_AUDIO_MANIFESTS } from "./manifests.js";
import { SOUND_ENGINE_BUS_ROUTES, type SoundEngineBus, type SoundEngineController, type SoundEngineManifests } from "./types.js";
import { dbToGain, filterCutoff, playBuffer, positionPanner, ramp, SoundHandle, type Position3D } from "./dsp.js";
import { PLAYER_STEP_VARIANTS, isPuzzlePresentationCue, synthesizeFoley, synthesizeFootstep, synthesizePlayerStep, type FootstepSurface } from "./foley.js";
import { audibleFoghorns, FoghornPlanner, GullPlanner, gullsActive, INDOOR_WEATHER, weatherShelter, type AudibleFoghorn, type FoghornPick, type Random, type WeatherShelter } from "./ambientEvents.js";
import { musicBeatSeconds, musicBeatsPerBar, startAmbient, startFoghorn, startMusic } from "./generators.js";
import { startGullCall } from "./gulls.js";
import { ReverbBank } from "./reverb.js";
import { VoiceLinePlayer, type VoiceLinePlayerOptions, type VoicePosition } from "./VoiceLinePlayer.js";

export interface SoundEngineOptions extends Omit<VoiceLinePlayerOptions, "context" | "destination" | "reverbBank" | "playCue"> {
  manifests?: SoundEngineManifests;
  /** Injection supports hosts sharing an AudioContext, and offline graph tests. */
  context?: AudioContext;
  createContext?: () => AudioContext;
  /** Random source for all ambient scheduling (horn gaps and picks, gulls, drips). Defaults to Math.random; tests inject a seeded one. */
  random?: Random;
  /** Called whenever the world ambience starts a foghorn or a gull call. */
  onAmbientEvent?: (event: AmbientEventInfo) => void;
}
export interface CuePlaybackOptions { position?: Position3D; gainDb?: number; shelter?: WeatherShelter }
interface Bus { input: GainNode; volume: GainNode; duck: GainNode; defaultGainDb: number }
interface MusicLayer { handle: SoundHandle; spec: MusicStemSpec; epoch: number }

/** Observable ambient events, for the dev audition page and tests. */
export interface AmbientEventInfo { kind: "foghorn" | "gull"; cueId?: FoghornCueId; atSec: number; detail: string }

/** Gesture-unlocked, manifest-driven Web Audio engine. No context, network fetch,
 * decoded VO, or impulse buffer is allocated just by importing this module. */
export class SoundEngine implements SoundEngineController {
  readonly manifests: SoundEngineManifests;
  readonly voicePlayer: VoiceLinePlayer;
  private context?: AudioContext;
  private bank?: ReverbBank;
  private readonly buses = new Map<SoundEngineBus, Bus>();
  private readonly settings = new Map<SoundEngineBus, { volume: number; muted: boolean }>();
  private readonly handles = new Set<SoundHandle>();
  private readonly environment = new Set<SoundHandle>();
  private readonly foleyCache = new Map<SoundCueId, AudioBuffer>();
  private readonly playerStepCache = new Map<number, AudioBuffer>();
  private master?: DynamicsCompressorNode;
  private musicFilter?: BiquadFilterNode;
  private musicGain?: GainNode;
  private music?: MusicLayer;
  private zone?: ZoneSoundscapeEntry;
  /** Whether the ambience now playing is sheltered (indoor weather); a flip crossfades over 600 ms. */
  private sheltered: boolean | undefined;
  /** Audition only: force indoor or outdoor weather for the current zone. */
  private weatherOverride: "indoor" | "outdoor" | undefined;
  private timeOfDay?: TimeOfDay;
  private musicState: AdaptiveMusicStateKey = "exploration";
  private disposed = false;
  private speaking = false;
  private readonly random: Random;
  private readonly foghornPlanner: FoghornPlanner;
  /** Context time of the next world horn. Persists across zones so hopping rooms neither replays nor starves horns. */
  private nextFoghornAt: number | undefined;
  private listenerPosition: Position3D = [0, 0, 0];
  private listenerForward: Position3D = [0, 0, -1];
  private listenerUp: Position3D = [0, 1, 0];

  constructor(private readonly options: SoundEngineOptions = {}) {
    this.manifests = options.manifests ?? DEFAULT_AUDIO_MANIFESTS;
    this.random = options.random ?? Math.random; this.foghornPlanner = new FoghornPlanner(this.random);
    for (const bus of Object.keys(SOUND_ENGINE_BUS_ROUTES) as SoundEngineBus[]) this.settings.set(bus, { volume: 1, muted: false });
    this.voicePlayer = new VoiceLinePlayer({ ...options, context: () => this.context,
      destination: () => this.buses.get("voice")?.input, reverbBank: () => this.bank,
      cueDurationMs: id => this.manifests.soundCues.foleySfx.find(s => s.cueId === id)?.durationMs ?? 0,
      playCue: (id, gainDb) => { this.playCue(id, { gainDb }); },
      onSpeakingChange: speaking => { this.duck(speaking); options.onSpeakingChange?.(speaking); },
    });
  }
  async unlock(): Promise<void> {
    if (this.disposed) return;
    if (!this.context) {
      const Constructor = globalThis.AudioContext ?? (globalThis as typeof globalThis & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!this.options.context && !this.options.createContext && !Constructor) return; // Subtitle-only host.
      this.context = this.options.context ?? this.options.createContext?.() ?? new Constructor!({ latencyHint: "interactive" });
      this.initialize();
    }
    if (this.context.state === "suspended") await this.context.resume();
    if (this.disposed) return;
    if (this.zone && this.environment.size === 0) this.applyZone();
  }
  private initialize(): void {
    const context = this.context!;
    this.bank = new ReverbBank(context, this.manifests.soundCues.reverbImpulses);
    this.master = context.createDynamicsCompressor();
    this.master.threshold.value = -3; this.master.knee.value = 0; this.master.ratio.value = 16;
    this.master.attack.value = .003; this.master.release.value = .18; this.master.connect(context.destination);
    for (const [name, route] of Object.entries(SOUND_ENGINE_BUS_ROUTES) as [SoundEngineBus, string][]) {
      const policy = this.manifests.soundCues.buses.find(b => b.busId === route)!;
      const bus: Bus = { input: context.createGain(), volume: context.createGain(), duck: context.createGain(), defaultGainDb: policy.defaultGainDb };
      bus.input.gain.value = dbToGain(policy.defaultGainDb);
      const setting = this.settings.get(name)!;
      bus.volume.gain.value = setting.muted ? 0 : setting.volume;
      bus.input.connect(bus.volume); bus.volume.connect(bus.duck); bus.duck.connect(this.master);
      this.buses.set(name, bus);
    }
    this.musicFilter = context.createBiquadFilter(); this.musicFilter.type = "lowpass"; this.musicFilter.frequency.value = filterCutoff(context, 20000);
    this.musicGain = context.createGain(); this.musicFilter.connect(this.musicGain); this.musicGain.connect(this.buses.get("music")!.input);
    this.setListenerPose(this.listenerPosition, this.listenerForward, this.listenerUp);
    this.duck(this.speaking);
  }
  setBusVolume(bus: SoundEngineBus, volume: number): void {
    if (!Number.isFinite(volume)) throw new RangeError("Bus volume must be finite");
    this.settings.get(bus)!.volume = Math.max(0, Math.min(1, volume)); this.updateBus(bus);
  }
  setBusMuted(bus: SoundEngineBus, muted: boolean): void { this.settings.get(bus)!.muted = muted; this.updateBus(bus); }
  getBusState(bus: SoundEngineBus): Readonly<{ volume: number; muted: boolean; duckGain: number }> {
    const policy = this.manifests.soundCues.buses.find(b => b.busId === SOUND_ENGINE_BUS_ROUTES[bus])!;
    return { ...this.settings.get(bus)!, duckGain: this.speaking ? dbToGain(policy.duckedByVoiceDb) : 1 };
  }
  private updateBus(name: SoundEngineBus): void {
    const bus = this.buses.get(name), setting = this.settings.get(name)!;
    if (bus) ramp(bus.volume.gain, setting.muted ? 0 : setting.volume, this.context!.currentTime);
  }
  private duck(speaking: boolean): void {
    this.speaking = speaking;
    for (const [name, bus] of this.buses) {
      const policy = this.manifests.soundCues.buses.find(b => b.busId === SOUND_ENGINE_BUS_ROUTES[name])!;
      ramp(bus.duck.gain, speaking ? dbToGain(policy.duckedByVoiceDb) : 1, this.context!.currentTime, speaking ? .05 : .3);
    }
  }
  setZone(zoneId: ZoneId, timeOfDay: TimeOfDay): void {
    if (this.disposed) return;
    const zone = this.manifests.zoneSoundscapes.zones.find(z => z.zoneId === zoneId);
    if (!zone || !zone.environmentCurves[timeOfDay]) throw new RangeError(`Unsupported zone/time: ${zoneId}/${timeOfDay}`);
    if (this.zone === zone && this.timeOfDay === timeOfDay) return;
    const portal = this.zone?.reverbTransitions.portals.find(p => p.targetZoneId === zoneId);
    this.zone = zone; this.timeOfDay = timeOfDay;
    this.voicePlayer.setRoom(zone.reverbTransitions.defaultReverbId, (portal?.crossfadeMs ?? 400) / 1000,
      zone.reverbTransitions.wetLevel, zone.reverbTransitions.dryLevel);
    if (this.context?.state === "running") this.applyZone();
    else { for (const handle of this.environment) handle.stop(); this.environment.clear(); this.music?.handle.stop(); this.music = undefined; }
  }
  /** Audition helper: hear the current zone with indoor or outdoor weather (undefined: as the zone data says). Crossfades in 600 ms. */
  setWeatherAudition(mode: "indoor" | "outdoor" | undefined): void {
    this.weatherOverride = mode;
    if (!this.disposed && this.zone && this.context?.state === "running") this.applyZone();
  }
  private track(handle: SoundHandle): SoundHandle {
    for (const old of this.handles) if (old.stopped) this.handles.delete(old);
    this.handles.add(handle);
    // Bound overlapping player clicks without evicting the ongoing soundscape.
    if (this.handles.size > 48) for (const old of this.handles) {
      if (!this.environment.has(old) && old !== this.music?.handle && old !== handle) { old.stop(); this.handles.delete(old); break; }
    }
    return handle;
  }
  private applyZone(): void {
    const zone = this.zone!, context = this.context!, curve = zone.environmentCurves[this.timeOfDay!]!;
    const shelter = weatherShelter(zone, this.weatherOverride ? this.weatherOverride === "outdoor" : undefined);
    const flips = this.sheltered !== undefined && this.sheltered !== !!shelter;
    this.sheltered = !!shelter;
    for (const handle of this.environment) handle.stop(flips ? INDOOR_WEATHER.crossfadeSec : 1);
    this.environment.clear();
    for (const layer of [zone.ambientLayers.primary, zone.ambientLayers.secondary]) {
      if (!layer) continue;
      const spec = this.manifests.soundCues.ambientLoops.find(a => a.cueId === layer.cueId)!;
      const gain = dbToGain(layer.baseGainDb + curve.ambientGainOffsetDb);
      const handle = this.track(startAmbient(context, this.buses.get("ambient3d")!.input, spec, {
        lowPassHz: Math.min(layer.lowPassHz, curve.fogLowPassHz), highPassHz: layer.highPassHz,
        stereoWidth: "stereoWidth" in layer ? layer.stereoWidth : .35,
        modulationDepth: "windGustModulationDepth" in curve ? curve.windGustModulationDepth : curve.stormSurgeModulationDepth,
        random: this.random, shelter,
      }));
      handle.fadeIn(context.currentTime, flips ? INDOOR_WEATHER.crossfadeSec : spec.crossfadeSec, gain); this.environment.add(handle);
    }
    this.scheduleSky(zone);
    this.updateMusic(true);
  }
  /** Random, sparse world events for the current zone: distant horns from its own bearings (none
   * where it has none), and gull calls where the zone data enables them. One scheduler handle owns
   * both; each horn or call is its own short-lived handle that disposes every node when it ends. */
  private scheduleSky(zone: ZoneSoundscapeEntry): void {
    const context = this.context!, ambient = this.buses.get("ambient3d")!.input;
    const candidates = audibleFoghorns(zone), gulls = gullsActive(zone, this.timeOfDay!);
    if (candidates.length === 0 && !gulls) return;
    const scheduler = this.track(new SoundHandle(context, ambient)); this.environment.add(scheduler);
    if (candidates.length > 0) {
      if (this.nextFoghornAt === undefined || this.nextFoghornAt < context.currentTime) this.nextFoghornAt = context.currentTime + this.foghornPlanner.firstDelaySec();
      scheduler.schedule(this.nextFoghornAt, time => {
        const pick = this.foghornPlanner.pick(candidates);
        if (pick) this.sounding(this.playWorldFoghorn(pick, time));
        const gap = this.foghornPlanner.gapSec(); this.nextFoghornAt = time + gap;
        return gap;
      });
    }
    if (gulls) {
      const planner = new GullPlanner(this.random, gulls, this.timeOfDay === "night");
      scheduler.schedule(context.currentTime + planner.firstDelaySec(), time => {
        this.sounding(this.playGull(planner, time));
        return planner.gapSec();
      });
    }
  }
  private sounding(handle: SoundHandle | undefined): void {
    if (!handle) return;
    for (const old of this.environment) if (old.stopped) this.environment.delete(old);
    this.environment.add(handle);
  }
  private playWorldFoghorn(pick: FoghornPick, time: number): SoundHandle | undefined {
    const context = this.context!, spec = this.manifests.soundCues.foghorns.find(f => f.cueId === pick.cueId);
    if (!spec) return;
    const handle = this.track(startFoghorn(context, this.buses.get("ambient3d")!.input, spec, pick.bearing,
      { loop: false, start: time, pitchRatio: pick.pitchRatio, lowPassHz: pick.lowPassHz }));
    handle.output.gain.value = dbToGain(pick.gainDb);
    this.options.onAmbientEvent?.({ kind: "foghorn", cueId: pick.cueId, atSec: time,
      detail: `${pick.cueId} ${pick.gainDb.toFixed(1)} dB, pitch x${pick.pitchRatio.toFixed(3)}, lowpass ${Math.round(pick.lowPassHz)} Hz` });
    return handle;
  }
  private playGull(planner: GullPlanner, time: number): SoundHandle {
    const plan = planner.call();
    const handle = this.track(startGullCall(this.context!, this.buses.get("ambient3d")!.input, plan, time));
    this.options.onAmbientEvent?.({ kind: "gull", atSec: time,
      detail: `${plan.cries.length} cries, ${Math.round(plan.distanceM)} m at ${Math.round(plan.azimuthDeg)} deg, ${plan.gainDb.toFixed(1)} dB` });
    return handle;
  }
  /** Audition helper: sound one horn now, from the current zone's own bearings when it has any. */
  triggerFoghorn(): FoghornCueId | undefined {
    if (this.disposed || this.context?.state !== "running") return;
    const audible = this.zone ? audibleFoghorns(this.zone) : [];
    const pool: AudibleFoghorn[] = audible.length ? audible : this.manifests.soundCues.foghorns.map(f => ({
      cueId: f.cueId, extraGainDb: 0, lowPassHz: 2500,
      bearing: { cueId: f.cueId, azimuthDeg: 300, elevationDeg: 4, distanceMeters: 2500, attenuationGainDb: -14, fogLowPassCutoffHz: 2500, echoDelayMs: 900 } }));
    const pick = this.foghornPlanner.pick(pool);
    if (!pick) return;
    this.sounding(this.playWorldFoghorn(pick, this.context.currentTime + .05));
    return pick.cueId;
  }
  /** Audition helper: sound one gull call now, with the zone's own level when it has gulls. */
  triggerGull(): void {
    if (this.disposed || this.context?.state !== "running") return;
    const config = (this.zone && this.timeOfDay ? gullsActive(this.zone, this.timeOfDay) : undefined) ?? { gainDb: -14, nightProbability: 1 };
    this.sounding(this.playGull(new GullPlanner(this.random, config, false), this.context.currentTime + .05));
  }
  /** Silence the ambient layer and music (audition Stop). The next setZone starts them again. */
  stopZone(): void {
    for (const handle of this.environment) handle.stop(.4);
    this.environment.clear(); this.music?.handle.stop(.4); this.music = undefined;
    this.zone = undefined; this.timeOfDay = undefined; this.nextFoghornAt = undefined; this.sheltered = undefined;
  }
  setMusicState(state: AdaptiveMusicStateKey): void {
    if (this.disposed) return;
    this.musicState = state;
    if (this.context?.state === "running" && this.zone) this.updateMusic(false);
  }
  private updateMusic(zoneEntry: boolean): void {
    const context = this.context!, zone = this.zone!, sync = zone.adaptiveMusic.barSync;
    const cueId = zone.adaptiveMusic.states[this.musicState];
    const spec = this.manifests.soundCues.musicStems.find(s => s.cueId === cueId)!;
    ramp(this.musicGain!.gain, dbToGain(this.musicState === "puzzle_closeup" ? sync.closeupGainOffsetDb : 0), context.currentTime, .25);
    ramp(this.musicFilter!.frequency, filterCutoff(context, this.musicState === "puzzle_closeup" ? sync.closeupLowPassHz : 20000), context.currentTime, .25);
    if (this.music?.spec.cueId === cueId) return;
    const old = this.music;
    let start = context.currentTime;
    if (old) {
      const beat = musicBeatSeconds(old.spec), bar = musicBeatsPerBar(old.spec);
      const quantum = beat * (sync.quantizeTo === "bar" ? bar : sync.quantizeTo === "half_bar" ? bar / 2 : 1);
      start = old.epoch + Math.ceil(Math.max(0, context.currentTime - old.epoch) / quantum) * quantum;
    }
    const fade = musicBeatSeconds(spec) * (zoneEntry ? sync.entryCrossfadeBars * musicBeatsPerBar(spec) : sync.stateSwitchCrossfadeBeats);
    const handle = this.track(startMusic(context, this.musicFilter!, spec, start));
    handle.fadeIn(start, fade); old?.handle.fadeOutAt(start, fade);
    this.music = { handle, spec, epoch: start };
  }
  /** Controller-compatible one-shot; returned handle additionally permits puzzle
   * cancellation and optional world positions without changing the locked contract. */
  playCue(cueId: SoundCueId, options: CuePlaybackOptions = {}): SoundHandle | undefined {
    const context = this.context;
    if (this.disposed || !context || context.state !== "running") return;
    const manifest = this.manifests.soundCues;
    const foley = manifest.foleySfx.find(s => s.cueId === cueId);
    if (foley) {
      if (isPuzzlePresentationCue(cueId)) {
        // Re-rendered per play from a fresh seed (a few hundred samples of work), plus a small
        // level jitter, so repeated puzzle opens never sound identical. Never cached.
        const variant = Math.floor(this.random() * 0x7fffffff);
        const jitterDb = (this.random() - .5) * 2;
        return this.playEffect(synthesizeFoley(context, foley, variant), foley.isPositional3d, { ...options, gainDb: (options.gainDb ?? 0) + jitterDb });
      }
      let buffer = this.foleyCache.get(cueId);
      if (!buffer) {
        buffer = synthesizeFoley(context, foley); this.foleyCache.set(cueId, buffer);
        if (this.foleyCache.size > 12) this.foleyCache.delete(this.foleyCache.keys().next().value!);
      }
      return this.playEffect(buffer, foley.isPositional3d, options);
    }
    const foghorn = manifest.foghorns.find(s => s.cueId === cueId);
    if (foghorn) {
      const handle = this.track(startFoghorn(context, this.buses.get("ambient3d")!.input, foghorn,
        this.zone?.positionalFoghorns.find(b => b.cueId === cueId), { loop: false, position: options.position }));
      handle.output.gain.value = dbToGain(options.gainDb ?? 0); return handle;
    }
    const ambient = manifest.ambientLoops.find(s => s.cueId === cueId);
    if (ambient) { const handle = this.track(startAmbient(context, this.buses.get("ambient3d")!.input, ambient, options)); handle.finishAt(context.currentTime + ambient.loopDurationSec); return handle; }
    const music = manifest.musicStems.find(s => s.cueId === cueId);
    if (music) { const handle = this.track(startMusic(context, this.musicFilter!, music)); handle.output.gain.value = dbToGain(options.gainDb ?? 0); handle.finishAt(context.currentTime + musicBeatSeconds(music) * musicBeatsPerBar(music) * 4); return handle; }
    throw new RangeError(`Unknown sound cue: ${cueId}`);
  }
  private playEffect(buffer: AudioBuffer, positional: boolean, options: CuePlaybackOptions): SoundHandle {
    const context = this.context!, handle = this.track(new SoundHandle(context, this.buses.get("sfx")!.input));
    handle.output.gain.value = dbToGain(options.gainDb ?? 0);
    let destination: AudioNode = handle.output;
    if (positional) {
      const panner = handle.node(context.createPanner()); panner.panningModel = "HRTF"; panner.refDistance = 2;
      positionPanner(panner, options.position ?? this.listenerPosition, context.currentTime); panner.connect(destination); destination = panner;
    }
    playBuffer(handle, buffer, destination, context.currentTime); handle.finishAt(context.currentTime + buffer.duration + .02);
    return handle;
  }
  playFootstep(surface: FootstepSurface, position?: Position3D, variant = 0): SoundHandle | undefined {
    if (this.disposed || this.context?.state !== "running") return;
    return this.playEffect(synthesizeFootstep(this.context, surface, variant), true, { position });
  }
  /** The sleuth's own Free-Roam step: non-positional (it is at the listener), on the Foley bus,
   * so it follows the Foley volume / mute settings and voice ducking. `variant` rotates through
   * a few pre-rendered takes; a small level jitter keeps repeats from sounding identical. */
  playPlayerStep(variant = 0, gainDb = -18): SoundHandle | undefined {
    if (this.disposed || this.context?.state !== "running") return;
    const index = ((Math.floor(variant) % PLAYER_STEP_VARIANTS) + PLAYER_STEP_VARIANTS) % PLAYER_STEP_VARIANTS;
    let buffer = this.playerStepCache.get(index);
    if (!buffer) { buffer = synthesizePlayerStep(this.context, index); this.playerStepCache.set(index, buffer); }
    return this.playEffect(buffer, false, { gainDb: gainDb + (Math.random() - .5) * 2.5 });
  }
  setListenerPose(position: Position3D, forward: Position3D = [0, 0, -1], up: Position3D = [0, 1, 0]): void {
    this.listenerPosition = position; this.listenerForward = forward; this.listenerUp = up;
    if (!this.context) return;
    const l = this.context.listener, now = this.context.currentTime;
    [l.positionX, l.positionY, l.positionZ, l.forwardX, l.forwardY, l.forwardZ, l.upX, l.upY, l.upZ]
      .forEach((param, i) => param.setValueAtTime([...position, ...forward, ...up][i]!, now));
  }
  playVoiceLine(line: SpokenLine): Promise<void> { return this.voicePlayer.play(line); }
  prefetchVoiceLine(line: SpokenLine): void { this.voicePlayer.prefetch(line); }
  stopVoiceLine(): void { this.voicePlayer.stop(); }
  /** Live position of the spoken line (see `VoiceLinePlayer.position`). */
  voicePosition(): VoicePosition | undefined { return this.voicePlayer.position(); }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true; this.voicePlayer.dispose();
    for (const handle of this.handles) handle.stop(); this.handles.clear(); this.environment.clear();
    for (const bus of this.buses.values()) { bus.input.disconnect(); bus.volume.disconnect(); bus.duck.disconnect(); }
    this.buses.clear(); this.musicFilter?.disconnect(); this.musicGain?.disconnect(); this.master?.disconnect();
    this.bank?.clear(); this.foleyCache.clear(); this.playerStepCache.clear();
    // A context supplied by the host remains the host's property.
    if (this.context && !this.options.context && this.context.state !== "closed") void this.context.close().catch(() => undefined);
  }
}
