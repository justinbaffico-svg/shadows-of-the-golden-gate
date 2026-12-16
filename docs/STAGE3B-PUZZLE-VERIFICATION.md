# Stage 3B — all 24 puzzles integrated

Verified November 12, 2026. The user reassigned Step 5 to Codex after Claude completed electrical and city slices. All changes remain in the shared workspace; no deployment or commit was made.

## Registry and input

`src/puzzles/PuzzleRegistry.ts` exports a complete, typed `PUZZLE_LOADERS` map and registers all 24 canonical IDs at initialization. Each mechanism remains a lazy import. Four slice manifests have no overlapping IDs. Existing story effects still belong to `PuzzleHost` and the game store.

Integration fixes:

- Bell puzzle raw Cross/Space hold timing applies only to the bell cord, leaving Replay activation to the HUD.
- Successful D-pad focus movement clears the previous magnetic cursor capture. Cross activates the focused control; a held analog stick must return to neutral before taking over again.
- The old empty-registry Stage 3A test now expects 24 registrations and restores its temporary component override.
- The city chore's existing serve button precedes the host Reset button and carries `data-hud-action="reset"`, preserving its authored Square-to-serve mapping. The host Reset button remains directly clickable.

## Automated verification

`npm run verify && npm run build` passed: **652 tests across 29 files**, type checking, contract validation, and both-mode story DAG verification. The production build includes all 24 puzzle chunks and their CSS.

`tests/stage3b-puzzles.test.ts` contains 77 checks: all 48 puzzle/difficulty solution cases, registry completeness/nonoverlap, hazard latching, controller mappings/focus, touch CSS floors, and each module rendered in both difficulties across all three input modalities. These complement the slice-local negative-path and mechanism tests.

`tests/stage3b-input-regressions.test.ts` contains three runtime regressions: analog capture followed by D-pad/Cross, neutral-stick rearming, and unsuccessful directional movement retaining analog control.

## Working preview

From the repository root:

```sh
npm run dev:puzzles
```

Open **http://127.0.0.1:5177/puzzles.html**. Choose any of the 24 puzzles and a difficulty, then press **Open / restart**. Optional `?puzzle=20&mode=master` selects the initial entry.

This is a Vite development page, not a standalone HTML file. The former `src/puzzles/catC_tech2/preview/index.html` redirects to the served all-24 preview, including when opened as a local file. The root HTML contains launch instructions if its module cannot load. The development server is bound only to localhost.

The preview uses the production `PuzzleHost`, registry, HUD input loop, canonical sound cues, and haptic services. It records solve/failure/exit results without advancing or saving a real case. It does not include the full story's Second Chance rewind screen; game-store rewind behavior is covered separately in the integration tests. The preview is not an entry in the production build.

## Browser verification and limits

All 24 modules loaded through the real host at 390 × 844. Every measured puzzle button met the 44 × 44 CSS-pixel floor. Electrical/city boards preserve 600–640 px minimum widths and scroll horizontally in portrait rather than shrinking targets. No mechanism's origin was clipped outside the scrollable stage.

The live 600 V disconnect produced the arc and then reported the Second Chance callback through the host. Earlier slice browser checks also exercised the counterfeit-vault failure/reset, insufficient LiDAR filtering followed by all three valid observations, the exact-nine-move Master firewall, and Master radar docking. Those earlier checks used the isolated slice harness; the all-24 pass verified production-host loading and target dimensions.

Physical phone gestures, DualSense hardware rumble, subjective audio quality, and a full multi-hour story playthrough remain acceptance work. Browser viewport checks and headless solvability proofs do not certify those experiences.
