# History and tech slices — Stage 3B integration

**Superseded handoff:** Step 5 is now complete for all 24 puzzles. See [the current verification report](../../../docs/STAGE3B-PUZZLE-VERIFICATION.md). Run `npm run dev:puzzles` and open `http://127.0.0.1:5177/puzzles.html`; the old slice preview redirects there. The notes below record the earlier pre-integration slice handoff, not current registry status.

Codex owns `catB_history/` (07–13) and `catC_tech2/` (19–24). Claude owns the electrical/city slices and the shared registry/all-24 verification. These slices do not modify contracts, story state, `PuzzleHost`, `PuzzleRegistry`, or root tests. All work is local and uncommitted.

## Register the modules

Each canonical puzzle directory default-exports a component implementing `PuzzleComponentProps`. The two slice manifests export dynamic import loaders without registration side effects:

```ts
import { historyPuzzleLoaders } from "./catB_history/index.js";
import { TECH_PUZZLE_LOADERS } from "./catC_tech2/index.js";

const suppliedLoaders = { ...historyPuzzleLoaders, ...TECH_PUZZLE_LOADERS };
for (const puzzleId of PUZZLE_IDS) {
  const loader = suppliedLoaders[puzzleId];
  if (loader) registerPuzzle(puzzleId, loader);
}
```

The existing `PuzzleHost` owns outcomes and Second Chance. History 10/13 and tech 24 call `onFailed`; modules do not award inventory or story flags. Canonical 24 includes shoal/patrol/searchlight hazards even though the task's shorter hazard list mentions only 02/10/13.

## Tests and review entry

```sh
npx vitest run src/puzzles/catB_history/history.test.ts src/puzzles/catC_tech2/tech-solvability.test.ts
npm run verify
npm run build
```

`history.test.ts` covers all seven history reducers in both modes, timers, unsafe actions, ring coupling, and module loading. `tech-solvability.test.ts` covers all six tech mechanisms in both modes, invalid evidence, safe dial direction, the 9-move firewall minimum, LiDAR geometry/filtering and successful/failed radar routes. These are meaningful model/load tests, not a substitute for physical-device acceptance.

Validation passed on November 12, 2026: 40 slice tests (23 history + 17 tech); `npm run verify` passed 403 total tests plus type, contract and both-mode story reachability checks; `npm run build` passed. A separate Vite production build of the isolated preview also passed, explicitly bundling all 13 modules before registry registration. These results do not certify the unfinished all-24 registry integration owned by Claude.

Start Vite and open `/src/puzzles/catC_tech2/preview/index.html`. Optional query parameters: `?puzzle=20&mode=master`. This isolated review entry includes all 13 modules before registry integration. Its small review toolbar uses ordinary form controls; the puzzle mechanisms use their own diegetic controls. The review entry is not imported by the game. Audio and rumble callbacks are silent in this harness, and it does not run the engine's controller focus loop.

## Browser checks performed

- All 13 modules rendered at a 390 × 844 viewport. Measured puzzle buttons were at least 44 × 44 CSS pixels, with no horizontal overflow. Rotunda plinth targets did not overlap.
- LiDAR: an insufficient intensity filter rejected evidence, then all three observations solved the puzzle using its visible controls.
- Vault: inserting the measured counterfeit reported Second Chance. Reset restored the initial assay and returned to Playing without another failure callback.
- Master firewall: nine visible gate operations solved the route at exactly zero tokens remaining. Reset restored the mechanism without another completion callback.
- Master radar: port compensation of −10° with full throttle cleared all three buoys and reached the service dock; the harness reported Solved.
- Desktop instrument faces inspected at 1280 × 900.

## Integration and acceptance limits

The engine owns D-pad, Cross and Circle through focusable HUD controls. Slice hooks supply shoulders and the puzzle-specific analog controls; do not add a second global confirm/back poller. Tech instruments temporarily turn off the UI magnetic cursor while mounted so analog input cannot also steer an invisible HUD cursor, restoring the prior preference on exit.

Physical DualSense rumble, touch/pinch on an actual phone, audible mix, and in-game host/registry integration still require acceptance testing. Procedural point-cloud and spectral samples are authored game evidence. They are not recordings or validated forensic analysis of real-world data. The existing canonical sound cue IDs provide production audio hooks.
