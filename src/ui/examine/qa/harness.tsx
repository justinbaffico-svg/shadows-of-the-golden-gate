import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import type { InputModality } from "../../../contracts/puzzles.js";
import { gameStore } from "../../../state/index.js";
import { EraThemeProvider } from "../../theme/index.js";
import "../../hud.css";
import { ExamineView } from "../ExamineOverlay.js";
import { FIXTURE_CUTOUT_SPEC, FIXTURE_SHEET_SPEC } from "../examine-fixtures.js";

/**
 * Dev-only QA harness for `scripts/qa-examine.mjs` (served by Vite at
 * `/src/ui/examine/qa/index.html`, never part of the build). Mounts the real overlay over a
 * plain backdrop with the test fixtures, since shipped data has no hidden details yet.
 *
 * `?spec=sheet|cutout&modality=mouse_keyboard|mobile_touch|ps5_dualsense&mode=amateur|master`
 */
const params = new URLSearchParams(window.location.search);
const spec = params.get("spec") === "cutout" ? FIXTURE_CUTOUT_SPEC : FIXTURE_SHEET_SPEC;
const modality = (params.get("modality") ?? "mouse_keyboard") as InputModality;
const mode = params.get("mode") === "master" ? "master" : "amateur";

gameStore.setState({
  phase: "playing",
  progress: { ...gameStore.getState().progress, sleuthMode: mode },
  engine: { ...gameStore.getState().engine, inputModality: modality },
});

function Harness() {
  useEffect(() => {
    const images = [...document.querySelectorAll("img")];
    void Promise.all(images.map((image) => image.decode().catch(() => undefined))).then(() => {
      (window as unknown as { __sotggCapture?: unknown }).__sotggCapture = { ready: true };
    });
  }, []);
  return (
    <EraThemeProvider className="nd-game-root" theme="2026" syncDocumentRoot>
      <div style={{ position: "fixed", inset: 0, background: "linear-gradient(160deg, #26313a, #0d1114)" }} />
      <ExamineView spec={spec} onClose={() => document.body.setAttribute("data-closed", "true")} />
    </EraThemeProvider>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Harness />
  </StrictMode>,
);
