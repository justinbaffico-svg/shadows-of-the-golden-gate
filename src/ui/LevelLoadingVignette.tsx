import type { CSSProperties } from "react";
import { levelLoadingStore } from "../levels/runtime/session.js";
import { useGameStore } from "../state/index.js";
import { useStoreSelector } from "../state/use-store.js";

const STYLE: CSSProperties = {
  position: "absolute",
  inset: 0,
  zIndex: 39,
  display: "grid",
  placeItems: "center",
  pointerEvents: "none",
  background:
    "radial-gradient(ellipse at center, rgba(5, 8, 11, 0.55) 0%, var(--hud-transition-bg, #05080b) 78%)",
};

/**
 * Phase 2 level loading vignette: shown while a level's glb streams in (the level scene
 * suspends) and while the entered zone is pre-warming with nothing else covering it (a world
 * transition or cutscene covers it already). Uses the world-transition background so it reads as
 * the same dip to black.
 */
export function LevelLoadingVignette() {
  const loading = useStoreSelector(levelLoadingStore, (state) => state.loadingLevelId !== null);
  const warming = useStoreSelector(levelLoadingStore, (state) => state.warming);
  const covered = useGameStore((state) => state.transition !== null || state.cinematic !== null);
  if (!loading && !(warming && !covered)) return null;
  return (
    <div className="nd-level-loading" style={STYLE} role="status" aria-live="polite">
      <p className="nd-transition__caption">Loading…</p>
    </div>
  );
}
