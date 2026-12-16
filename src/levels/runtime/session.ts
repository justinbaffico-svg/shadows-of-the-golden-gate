import { createStore, type StoreApi } from "zustand/vanilla";

/**
 * Live per-level state shared between the (non-React) level driver and `LevelScene`.
 * One store per level id, created on demand; the driver writes, the scene reads.
 */

export interface LevelSessionState {
  /** Zone the player is in (drives chunk visibility, lights and Mobile prop mounting). */
  readonly zoneId: string | null;
  /** Door id -> open amount in [0, 1] (0 shut, 1 fully open). */
  readonly doorOpen: Readonly<Record<string, number>>;
  /** glb node names pulsed by the targeted hotspot. */
  readonly highlightNodes: readonly string[];
  /** True while the glb is being fetched (drives the loading vignette). */
  readonly loading: boolean;
  /** True while the glb is mounted with its materials and visibility applied. */
  readonly geometryReady: boolean;
  /** Chunks to draw (bands, door peeks and budget applied by the driver); null = not computed. */
  readonly visibleChunks: readonly string[] | null;
  /** Zones whose reactive Props are mounted; null = not computed. */
  readonly propsZones: readonly string[] | null;
}

const INITIAL: LevelSessionState = {
  zoneId: null, doorOpen: {}, highlightNodes: [], loading: false, geometryReady: false, visibleChunks: null, propsZones: null,
};

const sessions = new Map<string, StoreApi<LevelSessionState>>();

export function levelSession(levelId: string): StoreApi<LevelSessionState> {
  let session = sessions.get(levelId);
  if (!session) {
    session = createStore<LevelSessionState>(() => INITIAL);
    sessions.set(levelId, session);
  }
  return session;
}

/**
 * Any level currently loading its glb, and whether the viewport is still pre-warming the zone it
 * entered (src/engine/graphics/prewarm.ts). Both keep the zone covered.
 */
export const levelLoadingStore = createStore<{ readonly loadingLevelId: string | null; readonly warming: boolean }>(
  () => ({ loadingLevelId: null, warming: false }),
);

export function setZoneWarming(warming: boolean): void {
  if (levelLoadingStore.getState().warming !== warming) levelLoadingStore.setState({ warming });
}

export function setLevelLoading(levelId: string, loading: boolean): void {
  levelSession(levelId).setState({ loading });
  const current = levelLoadingStore.getState().loadingLevelId;
  if (loading && current !== levelId) levelLoadingStore.setState({ loadingLevelId: levelId });
  else if (!loading && current === levelId) levelLoadingStore.setState({ loadingLevelId: null });
}

/** Tests only: forget every session. */
export function resetLevelSessions(): void {
  sessions.clear();
  levelLoadingStore.setState({ loadingLevelId: null, warming: false });
}

/**
 * Door prompt labels for the HUD: hotspot id -> verb label ("Open") for transition hotspots
 * currently driven by a shut door. Written by the level driver, read by the focus prompt.
 */
export const doorPromptStore = createStore<{ readonly labels: Readonly<Record<string, string>> }>(() => ({ labels: {} }));
