/** Isolated Vite review entry. Not imported by the game or production registry. */
import { lazy, StrictMode, Suspense, useState } from "react";
import { createRoot } from "react-dom/client";
import { CANONICAL_PUZZLES, PUZZLE_IDS, type PuzzleId, type SleuthMode } from "../../../contracts/puzzles.js";
import type { PuzzleComponent } from "../../types.js";
import { resolveTokens } from "../../../state/characters.js";

const modules = import.meta.glob<{default: PuzzleComponent}>(["../../catB_history/puzzle_*/index.tsx", "../puzzle_*/index.tsx"]);
const components = new Map(Object.entries(modules).map(([path, loader]) => [path.split("/").at(-2), lazy(loader)]));
const ids = PUZZLE_IDS.filter(id => { const n = CANONICAL_PUZZLES[id].puzzleNumber; return n >= 7 && n <= 13 || n >= 19; });
const requested = new URLSearchParams(location.search);
const initial = ids.find(id => String(CANONICAL_PUZZLES[id].puzzleNumber) === requested.get("puzzle")) ?? ids[0]!;

function Review() {
  const [id, setId] = useState<PuzzleId>(initial);
  const [mode, setMode] = useState<SleuthMode>(requested.get("mode") === "master" ? "master" : "amateur");
  const [reset, setReset] = useState(0);
  const [hint, setHint] = useState(0);
  const [result, setResult] = useState("Playing");
  const definition = CANONICAL_PUZZLES[id];
  const Component = components.get(id);
  return <main className="nd-scrim" style={{maxWidth:1100, margin:"auto", padding:16, fontFamily:"system-ui"}}>
    <header><h1 style={{fontSize:20}}>History & tech — isolated puzzle review</h1>
      <label>Puzzle <select aria-label="Puzzle" style={{minHeight:44,maxWidth:"100%"}} value={id} onChange={e => {setId(e.target.value as PuzzleId);setResult("Playing");}}>{ids.map(p => <option key={p} value={p}>{CANONICAL_PUZZLES[p].puzzleNumber} · {resolveTokens(CANONICAL_PUZZLES[p].displayTitle)}</option>)}</select></label>
      <label> Difficulty <select aria-label="Difficulty" style={{minHeight:44}} value={mode} onChange={e=>{setMode(e.target.value as SleuthMode);setResult("Playing");}}><option value="amateur">Amateur</option><option value="master">Master</option></select></label>
      <button style={{minHeight:44}} onClick={()=>{setReset(r=>r+1);setResult("Playing");}}>Reset mechanism</button>
      <button style={{minHeight:44}} onClick={()=>setHint(h=>h+1)}>Hint</button>
      <p role="status">Outcome: {result}</p>
    </header>
    <h2>{resolveTokens(definition.displayTitle)}</h2>
    <p>{mode === "amateur" ? definition.difficultyRules.amateurSummary : definition.difficultyRules.masterSummary}</p>
    <Suspense fallback={<p>Loading mechanism…</p>}>{Component ? <Component key={`${id}-${mode}`} puzzleId={id} definition={definition} sleuthMode={mode} inputModality="mouse_keyboard" era={definition.era} graphicsTier="mobile" inventory={[]} clues={[]} isReplay={false} resetSignal={reset} hintSignal={hint} resolveText={resolveTokens} onSolved={()=>setResult("Solved")} onFailed={()=>setResult("Second Chance")} onExit={()=>setResult("Exited")} playCue={()=>{}} rumble={()=>{}}/> : <p>Module is not written yet.</p>}</Suspense>
  </main>;
}
const previewRoot = createRoot(document.getElementById("root")!);
previewRoot.render(<StrictMode><Review/></StrictMode>);
if (import.meta.hot) import.meta.hot.dispose(() => previewRoot.unmount());
