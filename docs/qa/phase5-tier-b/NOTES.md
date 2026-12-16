# Phase 5 tier B: shared host (slice B0) notes

Slice B0 built the shared mechanism of docs/12 section 3.1 and proved it with a throwaway
fixture (one knife switch, one handwheel, one gauge) instead of a real puzzle. Builders start
from `src/puzzles/world/README.md`; the contract is `src/puzzles/world/types.ts`.

## How to re-run

1. `npx vitest run --testTimeout 180000 src/puzzles/world src/engine/graphics/post`: checks B1,
   B4 and B5 on the fixture, the input, mount and part math, and the depth of field gating and
   pressure order.
2. `npx tsx scripts/verify-puzzle-models.ts`: checks B2 and B3 for the fixture model and every
   row in `src/puzzles/world/registry.ts` (`--write-fixture` rebuilds the fixture model first).
3. Browser: `npx vite --port 5281 --strictPort`, then
   `node docs/qa/phase5-tier-b/qa-world-fixture.mjs --base http://localhost:5281`. The page URL
   carries `?worldFixture=puzzle_01_victorian_fuse_box`, a dev-only hook that mounts the fixture
   in place of the fuse box. Writes `fixture/*.jpg` and `fixture/qa-report.json`.

## Results

| Check | Result | Source |
| --- | --- | --- |
| B1 replay through the view | pass, Amateur and Master; no action type outside the logic's for any input on any control | `__fixtures__/fixture.test.ts` |
| B2 control nodes | pass (and fails as expected for a missing control, an undeclared `PART_`) | same, and the script |
| B3 budget and lights | pass: 348 triangles, 10 draw calls (ceiling 2000 / 12), no lights | same |
| B4 44 px at 390 x 844 | pass for both controls at the tier A straight-on framing; sub-frame judging tested | same |
| B5 panel route unchanged | pass: with a world view registered, PuzzleHost markup is byte-identical when the viewport is not driving, for all three settings; browser: `puzzleView: "panel"` and Mobile `auto` open the tier A panel with the held, blurred still | `host.test.tsx`, `qa-report.json` |
| DoD 2 no view registered | registry ships empty; no tier A test changed | `npm run verify` |
| DoD 3 depth of field | on only in `open`, only Laptop and Ultra, only with a live world view; under a sustained 38 fps load it sheds at 0.5 s, before the governor's first tier or DPR change | `post-config.test.ts` |
| Browser, Laptop auto | strip instead of panel; render live (frames advance while open, no CSS blur); a mouse drag of a third of a turn on the wheel gave exactly 4 detents (40 psi); a tap on the blade's lower half threw it to B; solved; back to `idle` 1.4 s after the tap and the stage cleared | `qa-report.json`, `fixture-{before,open,mid,solved}-laptop.jpg` |
| Browser, Mobile world | strip, live render, edge vignette | `fixture-open-mobile.jpg` |

## Differences between docs/12 section 3 and the code

1. **Reducer hook.** The kit hook is `usePuzzleMachine(logic, props, options)` returning
   `{ state, dispatch, stateRef, caption, say }`; it performs each `Fx` (cue, rumble, caption),
   rebuilds on Reset and a sleuth-mode switch, and reports `onSolved` / `onFailed` once after a
   delay. `PuzzleLogic` is `{ puzzleId, create(mode), reduce(state, action), solution(mode) }`,
   as docs/12 assumes. A world view calls the hook unchanged, inside the R3F canvas.
2. **Puzzle 21.** `model.ts` exports `initialSafe()`, `rotateSafe(s, direction)` and
   `seatSafe(s)`; `SafeState` is `{ dial, stage, direction, travel, message }` with no status
   field (solved is `stage === 3`; a bad seat returns `initialSafe()` with a slip message). The
   DOM view keeps state with `useMechanism` / `useOutcome` from `catC_tech2/shared.tsx`, which
   also binds window keys. Added `useModelMachine(props, { create, solved })` in
   `world/hooks.tsx`, the model counterpart of the kit hook, so the world view calls the same
   two functions with no window listeners. `PART_pin_1..3` and `PART_door` are display parts;
   only the dial and lever are controls.
3. **Depth of field.** No DoF pass existed. `postprocessing` 6.39.6's `DepthOfFieldEffect` takes
   `focusRange` in world units and a `target` vector for auto focus (`worldFocusDistance` and
   friends are deprecated). It is its own `EffectPass`, built on Laptop and Ultra, disabled
   (skipped, no cost) except while `closeUpDepthOfField` says so.
4. **Governor.** The governor has no shedding hook; AO is shed by a separate hysteresis
   (`updateAoPressure`) in `GameViewport`'s loop. DoF uses the same hysteresis
   (`updateDofPressure`): 0.5 s of low FPS sheds it, while the governor needs a full 2 s window
   plus 1 s of overload. On Laptop and Ultra the governor's first action is a tier drop, not a
   resolution drop (DPR only drops on the lowest tier); the test covers both.
5. **Hold and blur (owner decision D1).** D1 says the room behind an open puzzle is a held,
   blurred still; section 3.1 says tier B is not held and not blurred. Followed 3.1 (the
   mechanism is in the scene, so it must render). The panel route keeps D1 exactly.
   `presentationStore.held` still reports the tier A value; `GameViewport` skips the hold and
   the blur attribute while `worldStageLive()`. Nothing under `src/puzzles/presentation/` changed.
6. **Setting.** docs/12 names `puzzleView: "auto" | "panel"`. With only those, Mobile could never
   choose the world view, so the panel would be forced, not a default (D4). Added `"world"`.
   No Settings screen control was added (`src/ui/` is not in this slice).
7. **Mount axes.** docs/12 says the level's `PZL_` empty has local -Z out toward the player.
   The runtime contract here is glTF: model face toward +Z (Blender -Y, the Front view), and the
   mount rotates model +Z onto the tier A `faceNormal`. When levels export `PZL_` empties, the
   resolver must convert that empty's axes; nothing reads `puzzleMounts[]` yet. `PZLSTAND_<id>`
   is already hidden while a model is mounted, if a level has it.
8. **Shared parts.** docs/12 names components (`KnifeSwitch`, `NeedleGauge`, `Handwheel`,
   `GlassFuse`, `SparkSprite`, `FocusRing`). Geometry comes from each puzzle's `.glb`, so the
   mechanical parts are pure pose functions (`knifeSwitchPose`, `needleGaugePose`,
   `handwheelPose`, `glassFusePose`, `dialDetentPose`) applied to `PART_` nodes; `SparkSprite`
   and `FocusRing` are components (no light).
9. **Focus order input.** "D-pad moves the focus ring between controls" is built on the
   engine's existing HUD path: the strip has one real button per control in focus order, so
   D-pad snap, Tab, Cross and Enter already work, and the list doubles as the screen-reader
   text. The 3D ring follows the focused button. D-pad snap can also reach Hint, Reset and Step
   back, which sit in the same strip.
10. **SpotLight.** docs/12 allows one `SpotLight` per mechanism; the Phase 5 rules say add no
    scene lights. The host adds none and strips any light from a loaded model; B3 still
    rejects any `PointLight` and more than one `SpotLight` in a file. A mechanism spot needs an
    explicit go-ahead, then a host change.
11. **Zone shadows frozen while open.** Already true: `freezeBackgroundShadows` runs for every
    inspection. Nothing added.

## Known limits

- (Fixed in the polish pass below: the host now frames the device itself above the strip.)
  Mobile Classic framing (tier A finding A5) left the device off-centre on a portrait screen.
- Sub-frames (camera poses for small controls) are implemented in `GameViewport` and
  unit-tested, but the fixture has none, so they were not seen in a browser.
- `scripts/verify-puzzle-models.ts` is not wired into `npm run verify` (package.json is not in
  this slice); the fixture's B2 and B3 run inside the vitest suite. (Since wired in.)

## Polish pass (host presentation)

Stills, contact sheets (new on top, the previous sheet below) and reports:
`docs/qa/phase5-tier-b/polish/`. Re-run with the dev server on any port:

1. `node docs/qa/phase5-tier-b/puzzle_01/qa-puzzle-01.mjs --base <url> --out docs/qa/phase5-tier-b/polish/puzzle_01`
2. `node docs/qa/phase5-tier-b/puzzle_21/capture.mjs --base <url> --out docs/qa/phase5-tier-b/polish/puzzle_21`
3. `python3 docs/qa/phase5-tier-b/polish/contact_sheet.py puzzle_01` (and `puzzle_21`)
4. Add `--reduce-motion` to 1 and 2 for the Reduce Motion run; `node docs/qa/phase5-tier-b/polish/hint-fit.mjs` for hint cards in the flat panel.

| Item | Outcome |
| --- | --- |
| Framing | `framing.ts`: the host frames the model's visible bounds straight on, centred in the area between the top HUD row and the strip, 90% fill; sub-frames are centred there too. `GameViewport` eases in over the settle (0.32 s), out over the close. |
| Strip | One fixed height: title line (rule and maker plate truncated beside it), two caption lines, one control row with Hint, Reset and the view button. Laptop 1280 x 720: panel 141 px (19.6%), 153 px with its bottom inset (21.3%). Phone 390 x 844: panel 201 px (23.8%), 265 px with the inset and the 52 px kept for the rotate hint (31.4%). Mouse and touch on the device collapse the row to the control last touched; keys and the controller show the whole list (one scrolling row). Hint cards and dev buttons float above it. |
| Opening view | The open focus never picks a sub-frame; only Tab / arrows / D-pad focus (`:focus-visible` or the controller) or "Closer view" do. |
| Phone distance | Cause: the world view kept the rig's camera, and the rig keeps the Classic node pose whenever it refuses the inspection (the capture's hotspot is not eligible in a fresh case; a dialogue-opened puzzle has no inspection either), 1.17 m from the safe. The host framing no longer depends on the rig. B4 now also checks every control is on screen above the strip at the opening framing. |
| Rotate bar | Portrait phones keep the hint on the bottom line; the strip and the flat panel (`.nd-scrim[data-puzzle-id]`) stand 52 px above it. |
| Light streak | A lamp cord in the cellar's merged emissive batch (`STATIC_cellar_mobile_emissive_ffc98a`), hanging about 1.2 m in front of the fuse box. `sight.ts` clips level meshes with a vertex inside a box in front of the device face while the model is mounted (no level file touched). It still shows in the tier A view before the puzzle opens, from the Classic node. |
| Helpers | `knifeSwitchPose` (A up) and `dialDetentPose` (clockwise for +1) fixed; both views call them plainly. |
| Focus ring | Drawn only while navigating with keys or a controller, never once the view reports `solved`. |
| Stand-ins | `PZLSTAND_puzzle_01_victorian_fuse_box` (cellar props) and `PZLSTAND_puzzle_21_clipper_ship_safe` (chandlery props) are hidden while mounted. Fuse box seated on its backboard (`mountOffset` z -0.19); safe rebuilt at 0.8 scale (0.784 m square, 5404 triangles) on the wall where the stand-in was (`mountOffset` [0.2, 0, -0.22]), clear of the swung painting. |
| Settings | "Puzzle view: Auto, 3D device, Flat panel" in Navigation & Assists. |
| Hint card | Puzzles 01, 09 and 21 at 1280 x 720 with all three hints: no scroll (`hint-fit-check.json`). No CSS change needed. Phones scroll the stage vertically, as before. |
| Reduce Motion | Camera framing and sub-frames cut; `usePartPoses` snaps every part; the braked lamp holds steady; the strip does not slide. Both puzzles solve on both sizes (`qa-report-reduce-motion.json`). |
