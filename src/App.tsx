import { useEffect } from "react";
import { GameViewport, HudInputLoop } from "./engine/runtime/index.js";
import { useGameStore, useSettings } from "./state/index.js";
import { EraThemeProvider, GameHud, TitleScreen } from "./ui/index.js";
import { useFullscreenHotkey } from "./ui/fullscreen.js";
import { useUiLayoutMetrics, useUiScaleHotkey } from "./ui/ui-scale.js";
import { SleuthCursor } from "./ui/Hud.js";
import "./ui/hud.css";

/** Puzzles whose close-up is a forensic workstation rather than a brass mechanism. */
const FORENSIC_PUZZLE_IDS: ReadonlySet<string> = new Set([
  "puzzle_20_wayfarer_lidar_forensics",
  "puzzle_22_deepfake_foghorn_spectrogram",
]);

export function App() {
  useFullscreenHotkey();
  useUiScaleHotkey();
  const modality = useGameStore((state) => state.engine.inputModality);
  useEffect(() => {
    document.documentElement.dataset.inputModality = modality === "ps5_dualsense" ? "gamepad" : modality;
    return () => { delete document.documentElement.dataset.inputModality; };
  }, [modality]);
  const phase = useGameStore((state) => state.phase);
  const era = useGameStore((state) => state.progress.era);
  const zoneId = useGameStore((state) => state.progress.zoneId);
  const forensic = useGameStore(
    (state) => state.activePuzzle !== null && FORENSIC_PUZZLE_IDS.has(state.activePuzzle.puzzleId),
  );
  const uiScale = useSettings((state) => state.uiScale);
  const layout = useUiLayoutMetrics(uiScale);

  if (phase === "title") {
    return (
      <EraThemeProvider
        className="nd-game-root"
        theme="2026"
        uiScale={uiScale}
        layoutAttrs={layout.dataAttributes}
        syncDocumentRoot
      >
        <TitleScreen />
        <SleuthCursor />
        <HudInputLoop />
      </EraThemeProvider>
    );
  }

  return (
    <EraThemeProvider
      className="nd-game-root"
      era={era}
      zoneId={zoneId}
      forensicOverlayActive={forensic}
      uiScale={uiScale}
      layoutAttrs={layout.dataAttributes}
      syncDocumentRoot
    >
      <GameViewport />
      <GameHud />
    </EraThemeProvider>
  );
}
