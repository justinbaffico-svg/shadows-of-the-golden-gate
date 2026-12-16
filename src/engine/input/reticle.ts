import { createStore } from "zustand/vanilla";

/**
 * Free-Roam centre reticle state, written by the engine runtime (only when it changes) and read
 * by the HUD. Kept out of the game store because it is presentation-only and changes with
 * aim, not with story state.
 */
export interface ReticleState {
  /** Free-Roam with mouse & keyboard, nothing covering the view. */
  readonly visible: boolean;
  /** The viewport holds the pointer lock (mouse-look; interaction aims at the centre). */
  readonly locked: boolean;
  /** An interactable sits under the reticle. */
  readonly targeted: boolean;
  /** Viewport centre in client CSS pixels. */
  readonly x: number;
  readonly y: number;
  /**
   * A character is under the aim but cannot be spoken to yet (story gate, no stand-in hotspot):
   * their id, so the HUD can say why instead of showing nothing.
   */
  readonly blockedCharacterId?: string | null;
  /** That character's gated talk hotspot (the HUD looks up the reason by it). */
  readonly blockedHotspotId?: string | null;
}

export const reticleStore = createStore<ReticleState>(() => ({
  visible: false,
  locked: false,
  targeted: false,
  x: 0,
  y: 0,
  blockedCharacterId: null,
  blockedHotspotId: null,
}));

/** Applies a patch only if a field actually changed, so subscribers re-render on edges. */
export function publishReticle(next: ReticleState): void {
  const current = reticleStore.getState();
  if (
    current.visible === next.visible &&
    current.locked === next.locked &&
    current.targeted === next.targeted &&
    (current.blockedCharacterId ?? null) === (next.blockedCharacterId ?? null) &&
    (current.blockedHotspotId ?? null) === (next.blockedHotspotId ?? null) &&
    Math.abs(current.x - next.x) < 0.5 &&
    Math.abs(current.y - next.y) < 0.5
  ) {
    return;
  }
  reticleStore.setState({
    ...next,
    blockedCharacterId: next.blockedCharacterId ?? null,
    blockedHotspotId: next.blockedHotspotId ?? null,
  });
}
