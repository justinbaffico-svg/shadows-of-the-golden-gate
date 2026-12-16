# History slice integration

This directory owns puzzles 07–13. Each `puzzle_*/index.tsx` default-exports a `PuzzleComponentProps` component. `historyPuzzleLoaders` in `index.ts` supplies seven lazy loaders for the shared registry owner. No module self-registers or changes story progression; only the host callbacks report solve, hazard, and exit outcomes.

## Mechanisms

- **07:** Three torn Morse strips, two concentric brass cipher rings and live decoding. The canonical six-letter offset works at any shared ring orientation. Amateur includes edge guides and Morse reference; Master uses grain, plaque rubbing and relative offsets.
- **08:** Three timed beacon/echo recordings with canonical horn pitch/cadence and the 1.38 s South Tower echo. Echo playback, visual pulse and controller rumble share the measured timeline. Three reflection ranges intersect in the instrument's engraved local survey coordinate frame; Master computes ranges and the resulting bearing. The Mid-Span/Lime Point delays are authored to produce the canonical 312° bearing; this is puzzle calibration, not a geographic/acoustic survey of the real bridge.
- **09:** Graduated iron traverse and independently seated 5°/2.5° oak quoins. Amateur adds sight readout; Master reads the mechanism's verniers.
- **10:** Wire/ramrod/hook/canister leverage assembly, then six controlled lift detents. Timers are 180 s Amateur and 90 s Master. Unsecured counterweight, dropped suspended canister, hurried cord jerks, excessive analog R2 tension, and deadline expiry fail cleanly.
- **11:** Canonical 258° mirror and +380/−190 mm lens settings; five canonical coastal coordinates in sequence. Amateur continuously replays the signal; Master plots only in each live shutter window. Left/right sticks operate the two focal verniers when a lens has focus.
- **12:** Four unique chimes move among eight sculptural plinths. Inward focal partners receive the ascending chord; Amateur strike tests show acoustic arcs.
- **13:** Eight physically indistinguishable slugs must be measured; seven native electrum slugs weigh 83.5 g and displace 4.8 mL, the lead-core forgery displaces 7.5 mL. Amateur shows displacement delta. Master reads initial/final cylinder levels and calculates density. Bastion turns 30° to Sea-Cliff's 15°; Sentinel remains locked until both outer horizon lines align. Timers are 480 s Amateur / 300 s Master. Counterfeit seating or deadline expiry fails.

## Input and lifecycle

Buttons have 56 px minimum hit boxes and `.nd-hud-interactive` hooks. Existing EngineRuntime owns D-Pad spatial focus, Cross activation, Circle/Escape exit, Hint and Reset. Slice-local polling consumes only shoulders, P10 analog R2 and P11 lens sticks. P11 temporarily suppresses the presentation-only magnetic cursor and restores the user's preference at unmount, avoiding competing analog ownership. Keyboard Q/E and captured pointer drags turn instruments. No shared input engine or story store was modified.

Timed mechanisms begin explicitly on engaging the apparatus. Timers pause while the document is hidden. Terminal reducers ignore further actions. Host outcomes fire once per reset generation; reset restores mechanism, timer, measurements and callback eligibility. Echo playback is dispatched at the echo, never at beacon emission.

## Verification

`npx vitest run src/puzzles/catB_history/history.test.ts` exercises both difficulty modes, genuine solving sequences, incorrect answers, echo tolerances, timed shutter plotting, canonical 2:1 coupling, terminal states, safe/unsafe analog pulls, failure causes, registry loaders and server-rendered input hooks. `npm run typecheck` passes. Parent browser review checked all seven at a 390 px viewport for overflow and minimum hit boxes and confirmed counterfeit failure/reset behavior. Physical DualSense and real-phone testing remains a device acceptance step.

All art is SVG/CSS; this slice adds no WebGL lights, triangles or draw calls. Source references are `docs/03-puzzles-and-minigames.md`, `src/contracts/puzzles.ts`, historical document tables under `src/data/scripts/documents/`, and `src/data/audio/sound-cue-manifest.json`.
