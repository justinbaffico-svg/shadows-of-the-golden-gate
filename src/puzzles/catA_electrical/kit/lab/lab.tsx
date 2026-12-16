import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { CANONICAL_PUZZLES, type InputModality, type PuzzleId, type SleuthMode } from "../../../../contracts/puzzles.js";
import { HudInputLoop } from "../../../../engine/runtime/index.js";
import { gameStore, useGameStore } from "../../../../state/index.js";
import { EraThemeProvider } from "../../../../ui/theme/index.js";
import "../../../../ui/hud.css";
import { CAT_C_CITY1_LOADERS } from "../../../catC_city1/index.js";
import { PuzzleHost } from "../../../PuzzleHost.js";
import { registerPuzzle, type PuzzleLoader } from "../../../PuzzleRegistry.js";
import { CAT_A_ELECTRICAL_LOADERS } from "../../index.js";

/**
 * Puzzle Lab — a development-only bench for the slice 1 + 3 mini-games.
 *
 * Open `/src/puzzles/catA_electrical/kit/lab/lab.html` on the Vite dev server. It mounts the
 * real `<PuzzleHost>` and the engine's HUD input loop around one mechanism, so focus snapping,
 * hint / reset and the Step Back button behave exactly as in the game, without needing the
 * story to reach that puzzle. It is not referenced by `index.html` and never ships in a build.
 *
 *   ?puzzle=<puzzleId>&mode=amateur|master&input=mouse_keyboard|mobile_touch|ps5_dualsense
 */

const LOADERS: Readonly<Record<string, PuzzleLoader>> = { ...CAT_A_ELECTRICAL_LOADERS, ...CAT_C_CITY1_LOADERS };
const IDS = Object.keys(LOADERS) as PuzzleId[];
for (const id of IDS) registerPuzzle(id, LOADERS[id] as PuzzleLoader);

const params = new URLSearchParams(window.location.search);
const first = (params.get("puzzle") as PuzzleId | null) ?? IDS[0];
const firstMode: SleuthMode = params.get("mode") === "master" ? "master" : "amateur";
const forcedInput = params.get("input") as InputModality | null;

let session = 0;
const log: string[] = [];
const listeners = new Set<() => void>();
const note = (line: string) => {
  log.unshift(line);
  log.length = Math.min(log.length, 8);
  listeners.forEach((listener) => listener());
};

function open(puzzleId: PuzzleId, mode: SleuthMode): void {
  session += 1;
  const state = gameStore.getState();
  gameStore.setState({
    phase: "playing",
    panel: null,
    dialogue: null,
    progress: { ...state.progress, sleuthMode: mode, era: CANONICAL_PUZZLES[puzzleId].era },
    activePuzzle: { puzzleId, sessionId: session, replay: false },
  });
}

gameStore.getState().newCase(firstMode);
gameStore.setState({
  completeActivePuzzle: () => {
    note("SOLVED → onSolved()");
    gameStore.setState({ activePuzzle: null });
  },
  failActivePuzzle: () => {
    note("HAZARD → onFailed() (Second Chance)");
    gameStore.setState({ activePuzzle: null });
  },
  closeActivePuzzle: () => {
    note("Stepped back → onExit()");
    gameStore.setState({ activePuzzle: null });
  },
});
/**
 * The sound engine and the engine runtime install `playCue` / `rumble` when they start, so the
 * lab taps them afterwards: every cue and haptic a mechanism fires is logged, then passed on.
 */
type Tapped = ((value: string) => void) & { labTap?: true };
function tapServices(): void {
  const services = gameStore.services as { playCue?: Tapped; rumble?: Tapped };
  for (const key of ["playCue", "rumble"] as const) {
    const original = services[key];
    if (original?.labTap) continue;
    const tapped: Tapped = (value) => {
      note(`${key === "playCue" ? "cue" : "rumble"} ${value}`);
      original?.(value);
    };
    tapped.labTap = true;
    services[key] = tapped;
  }
}
if (first) open(first, firstMode);

function Lab() {
  const active = useGameStore((state) => state.activePuzzle);
  const mode = useGameStore((state) => state.progress.sleuthMode);
  const era = useGameStore((state) => state.progress.era);
  const modality = useGameStore((state) => state.engine.inputModality);
  const [current, setCurrent] = useState<PuzzleId | undefined>(first);
  const [, bump] = useState(0);

  useEffect(() => {
    const listener = () => bump((value) => value + 1);
    listeners.add(listener);
    return () => void listeners.delete(listener);
  }, []);

  useEffect(() => {
    const id = setInterval(tapServices, 500);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (forcedInput && modality !== forcedInput) gameStore.getState().reportEngine({ inputModality: forcedInput });
  }, [modality]);

  return (
    <EraThemeProvider className="nd-game-root" era={era} syncDocumentRoot>
      <div
        style={{
          position: "absolute",
          inset: 0,
          padding: 16,
          display: "grid",
          alignContent: "start",
          gap: 10,
          font: "13px/1.4 ui-monospace, Menlo, monospace",
          color: "#c9d2d6",
        }}
      >
        <strong>Puzzle Lab — slices 1 + 3</strong>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {IDS.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setCurrent(id);
                open(id, mode);
              }}
            >
              {CANONICAL_PUZZLES[id].puzzleNumber}. {id.replace(/^puzzle_\d+_/, "")}
            </button>
          ))}
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          {(["amateur", "master"] as const).map((value) => (
            <button key={value} type="button" disabled={!current} onClick={() => current && open(current, value)}>
              open as {value}
            </button>
          ))}
          <span>
            mode={mode} input={modality} active={active?.puzzleId ?? "none"}
          </span>
        </div>
        <pre id="lab-log" style={{ margin: 0 }}>
          {log.join("\n")}
        </pre>
      </div>
      <PuzzleHost />
      <HudInputLoop />
    </EraThemeProvider>
  );
}

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <Lab />
    </StrictMode>,
  );
}
