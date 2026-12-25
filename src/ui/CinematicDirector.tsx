import { shieldCinematicRelease } from "../cinematics/input-release.js";
import { resolvePortraitForSpeaker } from '../art/portraits-manifest.js';
import type { SpeakerId, PhoneFriendContactId } from '../contracts/characters.js';
import { useCharacters } from '../state/characters.js';
import { getStoryboardAsset } from "../art/storyboards-manifest.js";
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { activeShot, cinematicBeats, overlayFollowsClock, shotForFraction, SKIP_HOLD_MS } from '../cinematics/timeline.js';
import { gameStore, getDialogueTree, getDocument, theoryVerdict, useGameStore, useSettings, useTokenResolver } from '../state/index.js';
import { getSoundEngine, useVoiceState, voiceStore } from './audio.js';
import { SPEAKER_NAME_TOKENS } from './common.js';
import { useEraTheme } from './theme/index.js';
import './cinematics.css';

export function useReducedCinematicMotion(): boolean {
  const setting = useSettings(s => s.reduceMotion);
  const [system, setSystem] = useState(() => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const changed = () => setSystem(media.matches);
    media.addEventListener('change', changed);
    return () => media.removeEventListener('change', changed);
  }, []);
  return setting || system;
}

function Panel({panelId, style, variant}: {panelId:string; style?:CSSProperties; variant?:string}) {
  const asset = getStoryboardAsset(panelId, variant);
  const [failed, setFailed] = useState(!asset?.available);
  useEffect(() => setFailed(!asset?.available), [panelId, asset?.src, asset?.available]);
  return <div className="nd-cinema__fog" data-panel-id={panelId} data-art-fallback={failed}>
    {!failed && <img className="nd-cinema__image" src={asset?.src ?? `/assets/art/storyboards/${panelId}.webp`} onError={() => setFailed(true)} alt="" style={style} />}
    {failed && import.meta.env.DEV && <small className="nd-cinema__placeholder">{panelId}</small>}
  </div>;
}

/** Closing card: how the prime suspect named in the Notebook held up. */
function TheoryCard() {
  const resolve = useTokenResolver();
  const progress = useGameStore(s => s.progress);
  const { kind, headline, detail } = theoryVerdict(progress);
  return <div className="nd-cinema__theory" data-verdict={kind}>
    <h1>{resolve(headline)}</h1>
    <p>{resolve(detail)}</p>
  </div>;
}

/** One transport owns voice, shot timers and skip. All story mutation stays in the dialogue runner. */
export function CinematicDirector() {
  const playback = useGameStore(s => s.cinematic);
  const resolve = useTokenResolver();
  const characters = useCharacters();
  const documentRef = useRef<HTMLElement>(null);
  const [elapsed, setElapsed] = useState(0);
  const reduced = useReducedCinematicMotion();
  const {setThemeOverride} = useEraTheme();
  const [holdFraction, setHoldFractionState] = useState(0);
  // The skip ring is polled every animation frame; only a changed value may schedule a render.
  const shownHold = useRef(0);
  const setHoldFraction = (value: number) => {if (shownHold.current !== value) {shownHold.current = value; setHoldFractionState(value);}};
  const heldAt = useRef<number | null>(null);
  const pointerHeld = useRef(false);
  const keyHeld = useRef(false);
  const handoffStingerVoice = useRef<(() => void) | null>(null);
  const shot = activeShot(playback);
  const beat = playback && cinematicBeats(playback.definition)[playback.beatIndex];
  const session = useGameStore(s => s.dialogue);
  const tree = session ? getDialogueTree(session.treeId) : undefined;
  const current = session && tree ? tree.nodes[session.nodeId]?.lines[session.lineIndex] : undefined;
  const line = beat?.lineId === current?.lineId ? current : undefined;
  const token = playback?.token;
  const beatIndex = playback?.beatIndex;
  // In-engine shots skip the 50 ms tick and the subtitle reports (40+ renders a second while the camera moves).
  const clocked = overlayFollowsClock(shot, reduced);
  const voice = useVoiceState(s => clocked ? s.subtitle : null);

  useEffect(() => {
    setElapsed(0);
    if (!playback || !clocked) return;
    const timer = setInterval(() => setElapsed(Date.now() - playback.shotStartedAt), 50);
    return () => clearInterval(timer);
  }, [token, shot?.id, clocked]);
  useEffect(() => {
    const article = documentRef.current;
    const highlighted = article?.querySelector<HTMLElement>('[data-highlight=true]');
    if (article && highlighted) article.scrollTop = highlighted.offsetTop - article.offsetTop - Math.max(0, (article.clientHeight-highlighted.clientHeight)/2);
  }, [shot?.id, line?.lineId]);

  useEffect(() => {
    if (!playback || !beat) return;
    let cancelled = false;
    const audio = getSoundEngine();
    const finish = () => {if (!cancelled) gameStore.getState().advanceCinematicBeat(playback.token, playback.beatIndex);};
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (line) {
      const stinger = playback.definition.handoff.mode === 'secondChance';
      let continued = false;
      let playRemaining: (() => Promise<void>) | undefined;
      let unsubscribe: (() => void) | undefined;
      if (stinger) handoffStingerVoice.current = () => {
        const failure = gameStore.getState().secondChanceFailure;
        const { subtitle } = voiceStore.getState();
        if (!failure || subtitle?.lineId !== line.lineId || subtitle.mode !== 'recorded') return;
        continued = true;
        unsubscribe = gameStore.subscribe(state => {
          if (state.secondChanceFailure === failure) return;
          unsubscribe?.();
          audio.stopVoiceLine();
        });
        playRemaining = async () => {
          const nextLines = new Map(Object.values(tree?.nodes ?? {}).flatMap(node => node.lines.map(next => [next.lineId, next] as const)));
          for (const tail of cinematicBeats(playback.definition).slice(playback.beatIndex + 1)) {
            if (gameStore.getState().secondChanceFailure !== failure) break;
            const next = tail.lineId ? nextLines.get(tail.lineId) : undefined;
            if (next) await audio.playVoiceLine(next);
          }
        };
        if (subtitle.finished) void playRemaining().catch(finish).finally(() => unsubscribe?.());
      };
      void audio.playVoiceLine(line).then(async () => {
        if (playRemaining) await playRemaining();
        else if (!cancelled) timer = setTimeout(finish, 180 + (shot?.holdAfterMs ?? 0));
      }).catch(finish).finally(() => unsubscribe?.());
      return () => {
        cancelled = true;
        handoffStingerVoice.current = null;
        clearTimeout(timer);
        if (!continued) audio.stopVoiceLine();
      };
    }
    timer = setTimeout(finish, typeof shot?.durationMs === 'number' ? shot.durationMs : 1500);
    return () => {cancelled = true; clearTimeout(timer);};
    // Split shots intentionally do not restart a line or its completion callback.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, beatIndex]);

  useEffect(() => {
    if (!playback) return;
    // Split shots follow the live voice position, checked every frame (the 3D view does the same for
    // in-engine shots, on the frame it draws). Subtitle reports alone arrive per word or viseme.
    let raf = 0;
    const follow = () => {
      raf = requestAnimationFrame(follow);
      const live = gameStore.getState().cinematic;
      if (!live || live.token !== token) return;
      const lineId = cinematicBeats(live.definition)[live.beatIndex]?.lineId;
      if (!lineId) return;
      const position = getSoundEngine().voicePosition();
      const timing = position?.lineId === lineId ? position : voiceStore.getState().subtitle;
      if (timing?.lineId !== lineId || !(timing.durationMs > 0)) return;
      gameStore.getState().setCinematicShot(live.token, shotForFraction(live, timing.elapsedMs / timing.durationMs));
    };
    raf = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(raf);
  }, [token]);

  useEffect(() => {
    const nodeCue = session && tree?.nodes[session.nodeId]?.onEnterEffects?.sfxCue;
    if (shot?.audioCue && shot.audioCue !== nodeCue) gameStore.services.playCue?.(shot.audioCue);
    const theme = shot?.effects?.find(effect => effect.startsWith('theme:'))?.slice(6);
    if (theme === '1907' || theme === '2026' || theme === 'lidar_forensics') setThemeOverride(theme);
  }, [token, shot?.id, setThemeOverride]);
  useEffect(() => () => setThemeOverride(undefined), [token, setThemeOverride]);

  useEffect(() => {
    if (!playback) return;
    const deadline = playback.definition.maxDurationMs;
    if (!deadline) return;
    // Leave one frame budget for the rewind screen to commit before the six-second cap.
    const timer = setTimeout(() => {
      if (gameStore.getState().cinematic?.token !== token) return;
      handoffStingerVoice.current?.();
      gameStore.getState().skipCinematic(token);
    }, Math.max(0, deadline - 100 - (Date.now() - playback.shotStartedAt)));
    return () => clearTimeout(timer);
  }, [token]);

  useEffect(() => {
    if (!playback) return;
    const down = (event: KeyboardEvent) => {if (event.code === 'Space') {event.preventDefault(); event.stopImmediatePropagation(); keyHeld.current = true; heldAt.current ??= event.timeStamp;}};
    const up = (event: KeyboardEvent) => {if (event.code === 'Space') {event.preventDefault(); keyHeld.current = false; const duration=heldAt.current === null ? 0 : event.timeStamp-heldAt.current; heldAt.current=null; setHoldFraction(0); if (duration >= SKIP_HOLD_MS) {shieldCinematicRelease(false,true,true); gameStore.getState().skipCinematic(token);}}};
    const reset = () => {pointerHeld.current = false; keyHeld.current = false; heldAt.current = null; setHoldFraction(0);};
    window.addEventListener('keydown', down, true); window.addEventListener('keyup', up, true);
    window.addEventListener('blur', reset); document.addEventListener('visibilitychange', reset);
    // A release can land outside the cutscene element (pointer lock, a stalled frame, another handler
    // swallowing it). Listen on the window too, and treat any mouse movement with no button down as a release.
    const released = () => {if (pointerHeld.current) {pointerHeld.current = false; if (!keyHeld.current) {heldAt.current = null; setHoldFraction(0);}}};
    const moved = (event: PointerEvent) => {if (event.pointerType === 'mouse' && (event.buttons & 1) === 0) released();};
    window.addEventListener('pointerup', released, true); window.addEventListener('pointercancel', released, true);
    window.addEventListener('mouseup', released, true); window.addEventListener('pointermove', moved, true);
    let raf = 0;
    const tick = (now: number) => {
      const circle = !document.hidden && [...(navigator.getGamepads?.() ?? [])].some(pad => pad?.connected && pad.buttons[1]?.pressed);
      if (pointerHeld.current || keyHeld.current || circle) {
        heldAt.current ??= now;
        const fraction = Math.min(1, (now - heldAt.current) / SKIP_HOLD_MS);
        setHoldFraction(fraction);
        if (fraction >= 1) {
          const since = heldAt.current;
          // Give queued input-up events a chance to cancel after a stalled GPU frame.
          setTimeout(() => {
            if (heldAt.current !== since || gameStore.getState().cinematic?.token !== token) return;
            const gamepadStillHeld = [...(navigator.getGamepads?.() ?? [])].some(pad => pad?.connected && pad.buttons[1]?.pressed);
            if (pointerHeld.current || keyHeld.current || gamepadStillHeld) {
              shieldCinematicRelease(pointerHeld.current,keyHeld.current);
              reset(); getSoundEngine().stopVoiceLine(); gameStore.getState().skipCinematic(token);
            }
          }, 32);
        }
      } else {heldAt.current = null; setHoldFraction(0);}
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {cancelAnimationFrame(raf); reset(); window.removeEventListener('pointerup', released, true); window.removeEventListener('pointercancel', released, true); window.removeEventListener('mouseup', released, true); window.removeEventListener('pointermove', moved, true); window.removeEventListener('keydown', down, true); window.removeEventListener('keyup', up, true); window.removeEventListener('blur', reset); document.removeEventListener('visibilitychange', reset);};
  }, [token]);

  if (!playback || !shot) return null;
  const timing = voice?.lineId === line?.lineId ? voice : undefined;
  const fraction = timing?.durationMs ? timing.elapsedMs / timing.durationMs : Math.min(1, elapsed / (typeof shot.durationMs === 'number' ? shot.durationMs : 6000));
  const remaining = timing ? timing.durationMs-timing.elapsedMs : (typeof shot.durationMs === 'number' ? shot.durationMs : 6000)-elapsed;
  const fadeInOpacity = shot.fadeIn && shot.fadeIn.color !== 'none' ? Math.max(0,1-elapsed/shot.fadeIn.ms) : 0;
  const fadeOutOpacity = shot.fadeOut && shot.fadeOut.color !== 'none' && (!line || shot.syncLineIds.at(-1) === line.lineId) ? Math.max(0,1-remaining/shot.fadeOut.ms) : 0;
  const portrait = shot.portraitCharacterId ? resolvePortraitForSpeaker(shot.portraitCharacterId as SpeakerId | PhoneFriendContactId, 'neutral', characters) : null;
  const range = shot.lineRange ?? [0,1];
  const visualFraction = Math.max(0, Math.min(1, (fraction-range[0])/(range[1]-range[0])));
  const panelStyle: CSSProperties = shot.kind === 'PANEL' ? {
    objectPosition: `${shot.kenBurns.from.x + (shot.kenBurns.to.x-shot.kenBurns.from.x)*(reduced?0:visualFraction)}% ${shot.kenBurns.from.y + (shot.kenBurns.to.y-shot.kenBurns.from.y)*(reduced?0:visualFraction)}%`,
    transform: `scale(${reduced ? 1 : shot.kenBurns.from.scale + (shot.kenBurns.to.scale-shot.kenBurns.from.scale)*visualFraction})`,
    ...(shot.colorBloomMs ? {animation: reduced ? 'none' : `nd-cinema-bloom ${shot.colorBloomMs}ms both`} : {}),
  } : {};
  const doc = shot.kind === 'INSERT' ? getDocument(shot.docId) : undefined;
  const highlight = shot.kind === 'INSERT' ? shot.highlightsByLine?.[line?.lineId ?? ''] ?? shot.highlight : undefined;
  const effects = shot.effects ?? [];
  return <section className="nd-cinema" data-cinematic-id={playback.definition.id} data-shot-id={shot.id} data-shot-kind={shot.kind}
    data-reduced-motion={reduced} data-letterbox={shot.letterbox !== false} role="region" aria-label="Cinematic"
    onPointerDown={event => {if (event.button !== 0) return; pointerHeld.current = true; heldAt.current ??= event.timeStamp; event.currentTarget.setPointerCapture(event.pointerId);}}
    onPointerUp={event => {pointerHeld.current = false; const duration=heldAt.current === null ? 0 : event.timeStamp-heldAt.current; heldAt.current=null; setHoldFraction(0); if (duration >= SKIP_HOLD_MS) {shieldCinematicRelease(true,false,true); gameStore.getState().skipCinematic(token);}}} onPointerCancel={() => {pointerHeld.current = false; heldAt.current=null;}} onLostPointerCapture={() => {pointerHeld.current = false; heldAt.current=null;}}>
    {shot.kind === 'PANEL' && <Panel panelId={shot.panelId} style={panelStyle} variant={shot.colorBloomMs ? 'color' : shot.variant} />}
    {shot.kind === 'CARD' && <div className="nd-cinema__card">
      {shot.panelId && <Panel panelId={shot.panelId} />}
      <div><p className="nd-cinema__eyebrow">{resolve("{{meta.gameTitle}}")}</p>{shot.decoration === 'theory' ? <p className="nd-cinema__eyebrow">{resolve(shot.text)}</p> : <h1>{resolve(shot.text)}</h1>}
        {shot.decoration === 'waveform' && <div className="nd-cinema__waveform" aria-hidden="true">▂▃▁▆▂▇▃▅▁▂▃▁▆▂▇▃▅▁</div>}
        {shot.decoration === 'theory' && <TheoryCard />}
        {shot.decoration === 'credits' && <div className="nd-cinema__credits" data-reduced-motion={reduced}>
          <p>Featuring</p>
          <p>{resolve('{{protagonist.fullName}} · {{throwbackProtagonist.fullName}}')}</p>
          <p>{resolve('{{hostClient.fullName}}')}</p>
          <p>{resolve('{{suspects.suspect_victorian.fullName}} · {{suspects.suspect_presidio.fullName}}')}</p>
          <p>{resolve('{{suspects.suspect_wharf.fullName}} · {{suspects.suspect_palace.fullName}} · {{suspects.suspect_cable.fullName}}')}</p>
          <p>San Francisco — between two centuries</p>
        </div>}
      </div>
    </div>}
    {doc && <div className="nd-cinema__document"><article ref={documentRef}><p className="nd-cinema__eyebrow">Case file · Correspondence</p><h1>{resolve(doc.title)}</h1>
      {resolve(doc.bodyMarkdown).split('\n\n').map((paragraph, index) => <p key={index} data-highlight={!!highlight && paragraph.toLowerCase().includes(highlight.toLowerCase())}>{paragraph.replace(/^#+\s*/,'').replace(/\*\*/g,'')}</p>)}
    </article></div>}
    {portrait && <img className="nd-cinema__portrait" src={portrait.src} alt={resolve(portrait.alt)} />}
    {(fadeInOpacity > 0 || fadeOutOpacity > 0 || (reduced && elapsed < 350)) && <div className="nd-cinema__fade" style={{opacity: Math.max(fadeInOpacity,fadeOutOpacity,reduced?Math.max(0,1-elapsed/350):0), background: (fadeOutOpacity > fadeInOpacity ? shot.fadeOut?.color : shot.fadeIn?.color) === 'white' ? '#eee9df' : '#071017'}} />}
    {effects.includes('stereoscopeMask') && <div className="nd-cinema__stereoscope" />}
    {(effects.includes('lightning') || effects.includes('strobe') || shot.fadeIn?.color === 'flash') && <div key={shot.id} className="nd-cinema__pulse" data-repeat={effects.includes('strobe') && !reduced} />}
    <div className="nd-cinema__bar nd-cinema__bar--top"/><div className="nd-cinema__bar nd-cinema__bar--bottom"/>
    {line && <div className="nd-cinema__subtitle" aria-live="polite" data-line-id={line.lineId}><strong>{resolve(SPEAKER_NAME_TOKENS[line.speakerId])}</strong><p>{resolve(line.text)}</p></div>}
    <button type="button" className="nd-cinema__skip" aria-label="Hold to skip cinematic" style={{'--hold':`${holdFraction*100}%`} as CSSProperties}>Hold to skip <span>Space / ○</span></button>
  </section>;
}
