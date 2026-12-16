import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { CANONICAL_PUZZLES, PUZZLE_IDS, type PuzzleId, type SleuthMode } from "../../contracts/puzzles.js";
import { HudInputLoop } from "../../engine/runtime/index.js";
import { gameStore, useGameStore, useTokenResolver } from "../../state/index.js";
import { createMemorySaveStorage } from "../../state/save.js";
import { EraThemeProvider } from "../../ui/theme/index.js";
import { unlockAudio, useAudioSync } from "../../ui/audio.js";
import { PuzzleHost } from "../PuzzleHost.js";
import "../../ui/hud.css";
import "./preview.css";

// Development-only harness. Production host, registry and input loop; local
// outcomes do not advance or save a real story.
const params = new URLSearchParams(location.search);
const initialId = PUZZLE_IDS.find(id => id === params.get("puzzle") || String(CANONICAL_PUZZLES[id].puzzleNumber) === params.get("puzzle")) ?? PUZZLE_IDS[0];
const initialMode = params.get("mode") === "master" ? "master" : "amateur";
// newCase normally autosaves. Keep every preview write in its own in-memory store.
gameStore.services.storage = createMemorySaveStorage();
gameStore.getState().newCase(initialMode);
let session = 0;

function Preview() {
  useAudioSync();
  const [id, setId] = useState<PuzzleId>(initialId);
  const [mode, setMode] = useState<SleuthMode>(initialMode);
  const [outcome, setOutcome] = useState("Choose a puzzle and open the mechanism.");
  const active = useGameStore(state => state.activePuzzle);
  const era = useGameStore(state => state.progress.era);
  const resolve = useTokenResolver();
  const open = (puzzleId = id, difficulty = mode) => {
    unlockAudio();
    setOutcome("Playing");
    const result = (text: string) => { setOutcome(text); gameStore.setState({activePuzzle:null}); };
    gameStore.setState(state => ({
      phase: "playing", panel: null, dialogue: null, transition: null,
      secondChanceFailure: null,
      progress: {...state.progress, era: CANONICAL_PUZZLES[puzzleId].era, zoneId: CANONICAL_PUZZLES[puzzleId].primaryZoneId, sleuthMode: difficulty},
      activePuzzle: {puzzleId, sessionId: ++session, replay:false},
      completeActivePuzzle: () => result("Solved — the mechanism reported completion."),
      failActivePuzzle: () => result("Second Chance — the mechanism reported a hazard. Reopen to retry."),
      closeActivePuzzle: () => result("Stepped back — reopen when ready."),
    }));
  };
  return <EraThemeProvider className="nd-game-root puzzle-preview" era={era} syncDocumentRoot>
    <header className="preview-toolbar">
      <strong>All 24 puzzles</strong>
      <label>Puzzle <select aria-label="Puzzle" value={id} onChange={e => {
        const next=e.target.value as PuzzleId; setId(next); if(active) open(next,mode);
      }}>{PUZZLE_IDS.map(p => <option key={p} value={p}>{CANONICAL_PUZZLES[p].puzzleNumber}. {resolve(CANONICAL_PUZZLES[p].displayTitle)}</option>)}</select></label>
      <label>Difficulty <select aria-label="Difficulty" value={mode} onChange={e => {
        const next=e.target.value as SleuthMode; setMode(next); if(active) open(id,next);
      }}><option value="amateur">Amateur</option><option value="master">Master</option></select></label>
      <button onClick={()=>open()}>Open / restart</button>
      <span role="status" className="preview-outcome">{outcome}</span>
    </header>
    <div className="preview-host"><PuzzleHost />{!active && <article className="preview-welcome">
      <h1>{resolve(CANONICAL_PUZZLES[id].displayTitle)}</h1>
      <p>{resolve(CANONICAL_PUZZLES[id].narrativeHook)}</p>
      <button onClick={()=>open()}>Open mechanism</button>
      <p>Mouse, touch, or DualSense. The production host supplies hints, reset and exit. This preview reports outcomes without changing a saved case.</p>
    </article>}</div>
    <HudInputLoop />
  </EraThemeProvider>;
}
const root=createRoot(document.getElementById("root")!);
root.render(<StrictMode><Preview/></StrictMode>);
if(import.meta.hot) import.meta.hot.dispose(()=>root.unmount());
