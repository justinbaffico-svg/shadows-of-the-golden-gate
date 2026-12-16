import type { CinematicDefinition, CinematicShot } from '../contracts/cinematics.js';
import type { ZoneId } from '../contracts/zones.js';

export interface CinematicBeat { readonly lineId?: string; readonly shotIndices: readonly number[] }
export interface CinematicPlayback {
  readonly definition: CinematicDefinition;
  readonly token: number;
  readonly beatIndex: number;
  readonly shotIndex: number;
  readonly visualZoneId: ZoneId;
  readonly shotStartedAt: number;
  readonly returnMode: 'classic' | 'free';
}
const beatsByDefinition = new WeakMap<CinematicDefinition, readonly CinematicBeat[]>();
/** Split shots share one voice promise. A document covering several lines gets one beat per line.
 * Cached per definition: the shot clock asks for the beats every frame. */
export function cinematicBeats(definition: CinematicDefinition): readonly CinematicBeat[] {
  const cached = beatsByDefinition.get(definition);
  if (cached) return cached;
  const beats: {lineId?: string; shotIndices: number[]}[] = [];
  definition.shots.forEach((shot, index) => {
    if (!shot.syncLineIds.length) beats.push({shotIndices: [index]});
    for (const lineId of shot.syncLineIds) {
      const previous = beats.at(-1);
      if (previous?.lineId === lineId) previous.shotIndices.push(index);
      else beats.push({lineId, shotIndices: [index]});
    }
  });
  beatsByDefinition.set(definition, beats);
  return beats;
}
export function activeShot(playback: CinematicPlayback | null): CinematicShot | undefined {
  return playback?.definition.shots[playback.shotIndex];
}
export function shotForFraction(playback: CinematicPlayback, fraction: number): number {
  const beat = cinematicBeats(playback.definition)[playback.beatIndex];
  return beat?.shotIndices.find(index => {
    const range = playback.definition.shots[index]?.lineRange;
    return !range || fraction < range[1];
  }) ?? beat?.shotIndices.at(-1) ?? playback.shotIndex;
}
/**
 * The voice-line clock behind an in-engine camera move. It is fed the live voice position every
 * frame and never runs backwards within one line of one playback, so a late or coarse report can
 * hold the camera for a frame but never pull it back.
 */
export class LineClock {
  private token = -1;
  private lineId = '';
  private elapsed = 0;
  private duration = 0;
  /** Fraction 0..1 of the line, clamped and monotonic per `token` and line. Without a position
   * (the line is still loading, or has been let go) it holds where it was, 0 for a new line. */
  advance(token: number, lineId: string, position?: {readonly elapsedMs: number; readonly durationMs: number}): number {
    if (token !== this.token || lineId !== this.lineId) { this.token = token; this.lineId = lineId; this.elapsed = 0; this.duration = 0; }
    if (position && position.durationMs > 0) {
      this.duration = position.durationMs;
      this.elapsed = Math.max(this.elapsed, Math.min(position.durationMs, Math.max(0, position.elapsedMs)));
    }
    return this.duration > 0 ? this.elapsed / this.duration : 0;
  }
}
/** A split shot's own 0..1 fraction from its line's fraction and the shot's `lineRange`. */
export function fractionInRange(lineFraction: number, range: readonly [number, number] = [0, 1]): number {
  return Math.max(0, Math.min(1, (lineFraction - range[0]) / (range[1] - range[0])));
}
/**
 * Whether the cutscene overlay draws anything from the shot clock: a painted panel's Ken Burns move,
 * a fade, or the reduced-motion cross-fade. An in-engine shot moves in the 3D view, which reads the
 * voice clock itself, so the overlay need not re-render for every tick or subtitle report there.
 */
export function overlayFollowsClock(shot: CinematicShot | undefined, reduced: boolean): boolean {
  return !!shot && (shot.kind === 'PANEL' || !!shot.fadeIn || !!shot.fadeOut || reduced);
}
/** Long enough that an ordinary click or a slow press never skips a cutscene. */
export const SKIP_HOLD_MS = 1500;
