import characters from "../../config/characters.json";
import { interpolateCharacterTokens, type CharactersConfig } from "../contracts/characters.js";
import type { SpokenLine } from "../contracts/dialogue.js";
import type { RoomImpulseReverbId, SoundCueId } from "../contracts/audio.js";
import { SoundHandle, playBuffer, tone } from "./dsp.js";
import { ReverbBank, RoomReverb } from "./reverb.js";

/** Generic handling Foley the script put in front of spoken lines before the game had recorded voices
 * (a latch rattle, paper rustle, pencil jot or floorboard creak). With real voices they read as a
 * click before every other line and delay the voice, so they no longer play as lead-ins. Story
 * sounds (phone ring, foghorns, bells, the Oracle's servo, music stems) still do. */
const SILENT_LEAD_INS: ReadonlySet<SoundCueId> = new Set<SoundCueId>([
  "sfx_locked_latch_rattle", "sfx_telegraph_paper_rustle", "sfx_notebook_pencil_jot", "sfx_floorboard_creak_02",
]);

export interface VisemeFrame { offsetMs: number; word?: string; mouthShape: string }
export interface SubtitleFrame {
  lineId: string; text: string; wordIndex: number; word: string | null;
  elapsedMs: number; durationMs: number; mode: "recorded" | "subtitles"; finished: boolean;
}
export interface LipSyncFrame { lineId: string; mouthShape: string; envelope: number }
/** Where the line being spoken is right now, read from the clock that plays it. */
export interface VoicePosition { readonly lineId: string; readonly elapsedMs: number; readonly durationMs: number }
export interface VoiceLinePlayerOptions {
  context: () => AudioContext | undefined;
  destination: () => AudioNode | undefined;
  reverbBank: () => ReverbBank | undefined;
  fetch?: typeof globalThis.fetch;
  assetBaseUrl?: string;
  /** Explicit subtitle mode skips network requests, useful before generating VO. */
  mode?: "auto" | "subtitles";
  cadenceTicks?: boolean;
  loadTimeoutMs?: number;
  characters?: CharactersConfig;
  onSubtitle?: (frame: SubtitleFrame) => void;
  onLipSync?: (frame: LipSyncFrame) => void;
  onSpeakingChange?: (speaking: boolean) => void;
  playCue?: (cue: SoundCueId, gainDb?: number) => void;
  cueDurationMs?: (cue: SoundCueId) => number;
}

export function subtitleTimeline(text: string, speakingRate: number): VisemeFrame[] {
  const frames: VisemeFrame[] = [{ offsetMs: 0, mouthShape: "REST" }];
  let cursor = 35;
  for (const word of text.trim().split(/\s+/).filter(Boolean)) {
    const clean = word.replace(/[^A-Za-z0-9']/g, ""), first = (clean[0] ?? "A").toUpperCase();
    const shape = "BMP".includes(first) ? "MBP" : "FV".includes(first) ? "FV" : "OQ".includes(first) ? "O"
      : "UW".includes(first) ? "U" : "LNR".includes(first) ? "L" : "ECSZ".includes(first) ? "E" : "AI";
    frames.push({ offsetMs: cursor, word, mouthShape: shape });
    cursor += Math.max(90, Math.round(Math.max(2, clean.length) * 62 / speakingRate));
    if (/[.!?—,;:]$/.test(word)) cursor += /[.!?]$/.test(word) ? 160 : 85;
  }
  frames.push({ offsetMs: cursor + 40, mouthShape: "REST" });
  return frames;
}

function readVisemes(value: unknown, lineId: string): VisemeFrame[] | undefined {
  if (!value || typeof value !== "object" || !("lineId" in value) || value.lineId !== lineId || !("frames" in value) || !Array.isArray(value.frames)) return;
  let previous = -1;
  const valid = value.frames.length > 1 && value.frames.every((f: unknown) => {
    if (!f || typeof f !== "object" || !("offsetMs" in f) || typeof f.offsetMs !== "number" || !Number.isFinite(f.offsetMs)
      || f.offsetMs < previous || f.offsetMs > 3600000 || !("mouthShape" in f) || typeof f.mouthShape !== "string"
      || ("word" in f && typeof f.word !== "string")) return false;
    previous = f.offsetMs; return true;
  });
  return valid && previous > 0 ? value.frames as VisemeFrame[] : undefined;
}

interface Playback {
  line: SpokenLine; text: string; resolve: () => void; abort: AbortController;
  interval?: ReturnType<typeof setInterval>; timeout?: ReturnType<typeof setTimeout>;
  handle?: SoundHandle; room?: RoomReverb; analyser?: AnalyserNode;
  data?: Uint8Array<ArrayBuffer>; frames: VisemeFrame[]; duration: number; start: number;
  mode: "recorded" | "subtitles"; lastIndex: number; lastWord: number; speaking: boolean;
  hooks: { at: number; cue: SoundCueId; gainDb?: number; fired: boolean; after?: boolean }[];
  /** Last distinct AudioContext time seen by `position()` and when it was seen (both ms). */
  clockAudio?: number; clockSeenAt?: number; reported?: number;
}

/** SPA hosts can answer an absent optional voice file with the HTML app shell. */
function isAudio(response: Response): boolean {
  return response.ok && !response.headers.get("content-type")?.startsWith("text/html");
}

/** One line at a time. Cancellation settles the caller immediately, aborts loads,
 * restores ducking and prevents late network/decode results resurrecting speech. */
export class VoiceLinePlayer {
  private active?: Playback;
  private disposed = false;
  private readonly postTimers = new Set<ReturnType<typeof setInterval>>();
  private roomId?: RoomImpulseReverbId;
  private roomWet?: number;
  private roomDry?: number;
  private readonly cache = new Map<string, { buffer: AudioBuffer; frames?: VisemeFrame[] }>();
  /** The coming line's Opus bytes, fetched early. One slot, used at most once. */
  private ahead?: { url: string; bytes: Promise<ArrayBuffer | undefined> };
  constructor(private readonly options: VoiceLinePlayerOptions) {}

  setRoom(id: RoomImpulseReverbId, fadeSec = .2, wet?: number, dry?: number): void {
    this.roomId = id; this.roomWet = wet; this.roomDry = dry;
    if (this.active?.line.voiceMeta.roomImpulseReverb !== "phone_speaker_filter") this.active?.room?.setRoom(id, fadeSec, wet, dry);
  }
  /** Start downloading a coming line, so a slow network does not eat into its load timeout. */
  prefetch(line: SpokenLine): void {
    const fetcher = this.options.fetch ?? globalThis.fetch;
    if (this.disposed || this.options.mode === "subtitles" || !fetcher || this.cache.has(line.lineId)) return;
    const url = `${this.paths(line)[0]}.opus`;
    if (this.ahead?.url === url) return;
    const bytes = Promise.resolve()
      .then(() => fetcher(url))
      .then((response) => (isAudio(response) ? response.arrayBuffer() : undefined))
      .catch(() => undefined);
    this.ahead = { url, bytes };
  }
  private paths(line: SpokenLine): string[] {
    const lineId = encodeURIComponent(line.lineId);
    return this.options.assetBaseUrl === undefined
      ? [`/assets/audio/voices/${encodeURIComponent(line.speakerId)}/${lineId}`, `/audio/vo/${lineId}`]
      : [`${this.options.assetBaseUrl.replace(/\/$/, "")}/${lineId}`];
  }
  play(line: SpokenLine): Promise<void> {
    this.stop();
    if (this.disposed) return Promise.resolve();
    return new Promise<void>(resolve => {
      const text = interpolateCharacterTokens(line.text, this.options.characters ?? characters as CharactersConfig);
      const state: Playback = { line, text, resolve, abort: new AbortController(), frames: [], duration: 0,
        start: 0, mode: "subtitles", lastIndex: -1, lastWord: -1, speaking: false, hooks: [] };
      this.active = state;
      void this.prepare(state).catch(() => { if (this.active === state) this.finish(state, false); });
    });
  }
  private async load(state: Playback, context: AudioContext): Promise<{ buffer: AudioBuffer; frames?: VisemeFrame[] } | undefined> {
    // A dialogue handoff can mount, clean up and remount in one turn. Only the
    // surviving playback should start a request for the recording.
    await Promise.resolve();
    if (this.active !== state) return;
    const cached = this.cache.get(state.line.lineId);
    if (cached) { this.cache.delete(state.line.lineId); this.cache.set(state.line.lineId, cached); return cached; }
    const fetcher = this.options.fetch ?? globalThis.fetch;
    if (!fetcher) return;
    const bases = this.paths(state.line);
    const signal = state.abort.signal;
    const getFrames = async (path: string) => {
      try { const response = await fetcher(`${path}.visemes.json`, { signal }); return response.ok ? readVisemes(await response.json(), state.line.lineId) : undefined; }
      catch { return undefined; }
    };
    let decoded: { buffer: AudioBuffer; frames?: VisemeFrame[] } | undefined;
    const request = async () => {
      for (const path of bases) {
        for (const extension of ["opus", "mp3"]) {
          if (signal.aborted) return;
          try {
            const url = `${path}.${extension}`;
            let data: ArrayBuffer | undefined;
            if (this.ahead?.url === url) {
              const early = this.ahead.bytes;
              this.ahead = undefined;
              data = await early;
            }
            if (!data) {
              const response = await fetcher(url, { signal });
              if (!isAudio(response)) continue;
              data = await response.arrayBuffer();
            }
            const buffer = await context.decodeAudioData(data);
            if (signal.aborted || this.active !== state || !Number.isFinite(buffer.duration) || buffer.duration <= 0) return;
            decoded = { buffer };
            const result = { buffer, frames: await getFrames(path) };
            if (signal.aborted || this.active !== state) return;
            this.cache.set(state.line.lineId, result);
            // Cap by both line count and PCM bytes (long narration can be large).
            const bytes = () => [...this.cache.values()].reduce((n, v) => n + v.buffer.length * v.buffer.numberOfChannels * 4, 0);
            while (this.cache.size > 8 || bytes() > 16 * 1024 * 1024) this.cache.delete(this.cache.keys().next().value!);
            return result;
          } catch { /* Unsupported Opus, missing asset, or decode error: try MP3. */ }
        }
      }
      return undefined;
    };
    // Bound the whole fetch + decode sequence, including servers returning HTML
    // for missing files and fetch implementations that don't honor abort.
    const timedOut = new Promise<typeof decoded>(resolve => {
      state.timeout = setTimeout(() => { state.abort.abort(); resolve(decoded); }, this.options.loadTimeoutMs ?? 1800);
      signal.addEventListener("abort", () => resolve(decoded), { once: true });
    });
    try { return await Promise.race([request(), timedOut]); }
    finally { clearTimeout(state.timeout); }
  }
  private async prepare(state: Playback): Promise<void> {
    const context = this.options.context();
    const recorded = this.options.mode !== "subtitles" && context?.state === "running" ? await this.load(state, context) : undefined;
    if (this.active !== state) return;
    const usable = context?.state === "running";
    state.mode = recorded && usable ? "recorded" : "subtitles";
    state.frames = recorded?.frames ?? subtitleTimeline(state.text, state.line.voiceMeta.speakingRate);
    const estimated = state.frames.at(-1)!.offsetMs;
    state.duration = state.mode === "recorded" ? recorded!.buffer.duration * 1000 : estimated;
    // Generator sidecars are estimated word timings; scale to decoded duration.
    // If a sidecar lacks all the subtitle words, rebuild it rather than drop text.
    if (state.frames.filter(f => f.word).map(f => f.word).join(" ") !== state.text.trim().split(/\s+/).join(" ")) state.frames = subtitleTimeline(state.text, state.line.voiceMeta.speakingRate);
    const scale = state.duration / state.frames.at(-1)!.offsetMs;
    state.frames = state.frames.map(frame => ({ ...frame, offsetMs: frame.offsetMs * scale }));
    const meta = state.line.voiceMeta;
    const before = (state.line.sfxHooks ?? []).filter(h => h.timing === "before_line" && !SILENT_LEAD_INS.has(h.cueId))
      .map(h => ({ cue: h.cueId, offset: h.offsetMs ?? 0, gainDb: h.gainDb }));
    if (meta.sfxCueBefore && !SILENT_LEAD_INS.has(meta.sfxCueBefore)) before.unshift({ cue: meta.sfxCueBefore, offset: 0, gainDb: undefined });
    const leadIn = Math.max(0, ...before.map(h => h.offset + (this.options.cueDurationMs?.(h.cue) ?? 0)));
    for (const hook of before) state.hooks.push({ at: hook.offset - leadIn, cue: hook.cue, gainDb: hook.gainDb, fired: false });
    if (meta.sfxCueDuring) state.hooks.push({ at: 0, cue: meta.sfxCueDuring, fired: false });
    for (const hook of state.line.sfxHooks ?? []) {
      if (hook.timing === "before_line" || hook.timing === "on_choice_select") continue;
      const after = hook.timing === "after_line";
      state.hooks.push({ at: (after ? state.duration : 0) + (hook.offsetMs ?? 0), cue: hook.cueId, gainDb: hook.gainDb, fired: false, after });
    }
    const destination = this.options.destination(), bank = this.options.reverbBank();
    if (usable && destination && bank) {
      state.handle = new SoundHandle(context, destination);
      state.room = new RoomReverb(context, bank, state.handle.output);
      const phone = state.line.voiceMeta.roomImpulseReverb === "phone_speaker_filter";
      state.room.setRoom(phone ? "phone_speaker_filter" : this.roomId ?? state.line.voiceMeta.roomImpulseReverb, .02,
        phone ? undefined : this.roomWet, phone ? undefined : this.roomDry);
      state.analyser = state.handle.node(context.createAnalyser()); state.analyser.fftSize = 256;
      state.data = new Uint8Array(state.analyser.fftSize);
      state.analyser.connect(state.room.input);
      if (state.mode === "recorded") {
        const source = playBuffer(state.handle, recorded!.buffer, state.analyser, context.currentTime + leadIn / 1000);
        // Preserve source cleanup installed by SoundHandle.
        const ended = source.onended;
        source.onended = event => { ended?.call(source, event); if (this.active === state) this.finish(state, true); };
      }
    }
    state.start = (state.mode === "recorded" ? context!.currentTime * 1000 : performance.now()) + leadIn;
    this.options.onSubtitle?.({ lineId: state.line.lineId, text: state.text, wordIndex: -1, word: null,
      elapsedMs: 0, durationMs: state.duration, mode: state.mode, finished: false });
    this.update(state);
    if (this.active === state) state.interval = setInterval(() => this.update(state), 1000 / 30);
  }
  /**
   * The live position of the line being spoken, for motion that must follow the voice smoothly
   * (an in-engine camera move). Subtitle reports only arrive when the viseme or word changes,
   * often several hundred milliseconds apart, so they are too coarse to animate from. The audio
   * clock itself advances in device-buffer steps, so between steps it is carried forward on the
   * performance clock (capped, so a stalled device never runs ahead of the sound). Monotonic.
   */
  position(): VoicePosition | undefined {
    const state = this.active;
    if (!state || !(state.duration > 0)) return undefined;
    let now = performance.now();
    if (state.mode === "recorded") {
      const audio = (this.options.context()?.currentTime ?? 0) * 1000;
      if (audio !== state.clockAudio) { state.clockAudio = audio; state.clockSeenAt = now; }
      now = audio + Math.min(50, now - (state.clockSeenAt ?? now));
    }
    // Never report less than before: the carried estimate can run a little ahead of the next step.
    state.reported = Math.max(state.reported ?? 0, Math.min(state.duration, now - state.start));
    return { lineId: state.line.lineId, elapsedMs: state.reported, durationMs: state.duration };
  }
  private update(state: Playback): void {
    if (this.active !== state) return;
    const elapsed = (state.mode === "recorded" ? this.options.context()!.currentTime * 1000 : performance.now()) - state.start;
    if (elapsed >= state.duration) { this.finish(state, true); return; }
    for (const hook of state.hooks) if (!hook.fired && hook.at <= elapsed) { hook.fired = true; this.options.playCue?.(hook.cue, hook.gainDb); }
    if (elapsed < 0) return;
    if (!state.speaking) { state.speaking = true; this.options.onSpeakingChange?.(true); }
    if (this.active !== state) return;
    let index = 0;
    while (index + 1 < state.frames.length && state.frames[index + 1]!.offsetMs <= elapsed) index++;
    const frame = state.frames[index]!;
    const wordIndex = state.frames.slice(0, index + 1).filter(f => f.word).length - 1;
    if (index !== state.lastIndex) {
      state.lastIndex = index; state.lastWord = wordIndex;
      this.options.onSubtitle?.({ lineId: state.line.lineId, text: state.text, wordIndex, word: frame.word ?? null,
        elapsedMs: elapsed, durationMs: state.duration, mode: state.mode, finished: false });
      if (this.active !== state) return;
      if (state.mode === "subtitles" && frame.word && this.options.cadenceTicks !== false && state.handle && state.analyser
        && state.handle.context.state === "running") {
        const pitch = 240 * 2 ** ((state.line.voiceMeta.pitchSemitones ?? 0) / 12);
        tone(state.handle, state.analyser, state.handle.context.currentTime, .035, pitch + frame.word.length * 13, .012, "sine", .004);
      }
    }
    let envelope = 0;
    if (state.analyser && state.data) {
      state.analyser.getByteTimeDomainData(state.data);
      envelope = Math.min(1, Math.sqrt(state.data.reduce((sum, value) => sum + ((value - 128) / 128) ** 2, 0) / state.data.length) * 4);
    }
    if (state.mode === "subtitles" && frame.word) envelope = .25 * Math.max(0, Math.sin(Math.min(1, (elapsed - frame.offsetMs) / 130) * Math.PI));
    this.options.onLipSync?.({ lineId: state.line.lineId, mouthShape: frame.mouthShape, envelope });
  }
  private finish(state: Playback, natural: boolean): void {
    if (this.active !== state) return;
    this.active = undefined; state.abort.abort(); clearTimeout(state.timeout); clearInterval(state.interval);
    state.handle?.stop(); state.room?.dispose();
    if (state.speaking) this.options.onSpeakingChange?.(false);
    this.options.onLipSync?.({ lineId: state.line.lineId, mouthShape: "REST", envelope: 0 });
    if (natural && !this.active) {
      if (state.line.voiceMeta.sfxCueAfter) this.options.playCue?.(state.line.voiceMeta.sfxCueAfter);
      for (const hook of state.hooks) if (!hook.fired && hook.after) {
        const delay = hook.at - state.duration;
        if (delay <= 0) { this.options.playCue?.(hook.cue, hook.gainDb); continue; }
        const clock = () => state.mode === "recorded" ? this.options.context()!.currentTime * 1000 : performance.now();
        const target = clock() + delay;
        const timer = setInterval(() => {
          if (clock() < target) return;
          clearInterval(timer); this.postTimers.delete(timer); this.options.playCue?.(hook.cue, hook.gainDb);
        }, 1000 / 30);
        this.postTimers.add(timer);
      }
    }
    if (state.duration > 0) {
      this.options.onSubtitle?.({ lineId: state.line.lineId, text: state.text, wordIndex: state.lastWord, word: null,
        elapsedMs: natural ? state.duration : 0, durationMs: state.duration, mode: state.mode, finished: true });
    }
    state.resolve();
  }
  stop(): void {
    for (const timer of this.postTimers) clearInterval(timer); this.postTimers.clear();
    if (this.active) this.finish(this.active, false);
  }
  dispose(): void { this.disposed = true; this.stop(); this.cache.clear(); this.ahead = undefined; }
}
