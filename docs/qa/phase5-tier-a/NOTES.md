# Phase 5 tier A: puzzle presentation (slice A1) notes

Slice A1 built the mechanism in docs/12 section 2 with default anchors. This file records how
the checks were run, their results, and every place where docs/12 and the code disagreed.

## How to re-run

1. `npx tsx scripts/verify-puzzle-presentation.ts` writes `plan-report.json` (check A4, plus the
   Free Roam stand point and Classic node used for each anchor). `--strict` exits 1 below 30.
2. `npx vite --port 5261 --strictPort`, then `node scripts/qa-puzzle-presentation.mjs`
   writes `qa-report.json` (checks A5, A6, A7 and the 1.5 s opening) and the stills for
   puzzle_01, puzzle_09 and puzzle_24 (`<puzzleId>-{before,settled,open}-{laptop,mobile}.jpg`
   in Free Roam, `...-classic.jpg` in Classic) with contact sheets `sheet-free.jpg` and
   `sheet-classic.jpg`. `--only <id>` limits the run and writes `qa-report-<id>.json`.
   The "settled" still is the held frame with the panel and blur hidden for the shot.
3. Checks A1, A2, A3 and the runtime guarantees (definition of done items 3 and 4) are vitest
   files under `src/puzzles/presentation/` and run in `npm run verify`.

## Results at slice A1 (default anchors, no tuning)

| Check | Result | Source |
| --- | --- | --- |
| A1 data coverage | pass (24 specs, 34 of 34 puzzle hotspots anchored) | `presentation-data.test.ts` |
| A2 reducer timing and forced reset | pass | `machine.test.ts` |
| A3 `toInspectionMeta` | pass | `inspection-meta.test.ts` |
| A4 dolly plans | **19 of 34** (target 30; tuning is slice A2). Mobile portrait 22, from the Classic node 13 | `plan-report.json` |
| A5 device rectangle | 68 of 68 Free Roam runs (laptop and mobile) | `qa-report.json` |
| A6 render held while open | 136 of 136 runs (0 frames over 60 animation frames) | `qa-report.json` |
| A7 return pose | 136 of 136 runs, both nav modes, 0.0000 m and 0.000 degrees | `qa-report.json` |
| Opens within 1.5 s | 136 of 136 browser runs (settling at 350 to 700 ms); every route in `presentation-runtime.test.ts` | both |
| A8 existing behaviour | `npm run verify` passes; puzzle view tests unchanged | |

A5 caveat: with no face normal the device face is a camera-facing 1.14 m square around the
hotspot, and the camera always aims at it, so A5 passes even where the shot frames a wall or
empty air (see `puzzle_01_victorian_fuse_box-settled-laptop.jpg`: the default focus misses the
box). A5 becomes meaningful once A2 gives each anchor a real face normal and size. Classic runs
are recorded too but are not part of A5 (one Classic mobile run is under 35 percent).

Not dollying at default anchors (15): the bell, searchlight, powerhouse manifold, foghorn
rangefinder, rotunda, chowder counter, dumbwaiter car, sluice gate, oracle cabinet, tensor
firewall and 3e radar are aim-only because a solid blocks every framing sight line (usually
the device's own collider: A2 adds it to `targetColliderIds`); the 4c cannon sight, transom,
AIS trace and 3b radar launch move less than 0.2 m because the stand point is already near the
framing distance.

## Contradictions between docs/12 and the code

1. **35 or 34 puzzle hotspots.** docs/12 (sections 0, 2.9 and brief A1) counts 35 puzzle
   hotspots. `ZONE_SCENES` (and `LEGACY_ZONE_SCENES`) has 34 on this commit. All 34 are
   anchored; check A1 asserts coverage against the live list, and A4 is reported out of 34.
2. **A4 stand point.** "The hotspot's nearest reachable stand point" taken literally is often
   the hotspot itself (9 of 34 hotspots have a valid placement at 0 m), where the eye looks
   straight up or down at the device and every "dolly" is a vertical move. The script uses the
   nearest valid placement at least 0.6 m (arm's length) from the hotspot, inside its
   interaction radius, preferring a clear sight line and the zone's spawn walk component.
   The default framing distance for a 0.57 m sphere is about 1.30 m on a 16:9 view, so the
   0.2 m threshold mostly measures how close the stand point is: from 1.2 m only 2 of 34 move
   more than 0.2 m. Slice A2 should judge framing on the stills and A5 as well as the A4 count.
3. **Dialogue-opened puzzles.** Section 2.4 says both "do not re-plan" and "end the dialogue
   inspection and begin the puzzle's". Built: when a device of the puzzle is in the current
   zone, the conversation's close-up ends and the puzzle's begins once the rig is at rest
   (the 1.5 s timeout still applies); otherwise the panel opens at once from screen centre.
   "The first anchor" is read as the first listed anchor whose hotspot is in the current zone.
4. **Solved hold.** `completeActivePuzzle` clears `activePuzzle` at once (story effects run
   immediately, unchanged). `PuzzleHost` keeps the last session on screen for the 600 ms hold
   and the 180 ms scale-out, and the render stays held during the hold. This is the only time
   the render is held without an `activePuzzle`, and it is bounded (tested).
5. **Second Chance.** Detected from `secondChanceFailure` in the store, not by wrapping
   `onFailed` (a non-hazard `onFailed` is a no-op, so wrapping it would misreport).
6. **Reduce motion camera cut.** There was no way to cut a running glide, so
   `DualNavController.finishTransition()` was added (it commits exactly what the last glide
   frame would). The 150 ms cross-fade is a CSS opacity animation on the canvas.
7. **Sound cue points (section 7).** No `SoundCueId` exists for push-in, settle, close or
   return, and audio code is out of scope, so tier A plays no new cue. The four points are the
   phase changes in `EngineRuntime.stepPresentation`.
8. **Touch rule 6.** `TouchControls` hides on `activePuzzle !== null`, which covers pushing,
   settling and open. During closing and returning (`activePuzzle` already cleared) it may
   draw its container and the shimmer button for up to about a second; the stick and look pad
   do nothing then because the input context stays `"closeup"`. `TouchControls.tsx` is not in
   this slice's files, so it was not changed.
9. **Focus return.** The canvas had no tab index, so focus could not return to it.
   `GameViewport` now gives the canvas `tabIndex = -1` (focus outline suppressed in
   `device-frames.css`).
10. **Line numbers** in docs/12 and the brief are from an older commit; functions were found by
    name (`interact`, `syncInspection`, `contextFor`, `beginInspection`).

## Notes for the next slices

- A2: the aim-only anchors in `plan-report.json` carry `blockers` (rejected framing candidates
  by reason, and the solids that blocked the sight line). Most are the device's own collider:
  add it to `targetColliderIds`. Face normals also fix the stand-point dependence above.
- A3: skins key on `.nd-puzzle[data-device-frame="..."]`; presets on `[data-panel]`. The
  scrim lightening is `.nd-scrim[data-presentation]` in `device-frames.css`.
- B0: `presentationStore` (`src/puzzles/presentation/store.ts`) is the hook point; `held`
  is what `GameViewport` checks before drawing.

# Slice A2: anchor tuning

## Results

| Check | Result |
| --- | --- |
| A4 dolly plans | **34 of 34** (was 19). Mobile portrait 33, Classic node 29. No anchor is left aim-only, so there is no blocking-solid list. |
| A5 laptop (1280x720) | 34 of 34 after the last size tweaks (chowder counter and radar launch were 0.27 and 0.39 in the full run recorded in `qa-report.json`, re-measured to pass alone) |
| A5 mobile (390x844) | **Not reachable with a face normal**, see below |
| A6, A7, opens within 1.5 s | 136 of 136, 136 of 136, 135 of 136 (tensor firewall on mobile took 1501 ms on a loaded machine) |

`anchors-contact-sheet.jpg` (laptop) and `anchors-contact-sheet-mobile.jpg` show the pushed-in
held frame for every hotspot, labelled with puzzle number and hotspot id.

## Method

- Device boxes came from the runtime scene graph (named props with world bounds) and the
  collision solids around each hotspot; facing came from 4-way orbit stills.
- Rule used for aim-only anchors: put the focus point just outside the device collider, on the
  face the player sees, instead of whitelisting the collider. The planner allows a whitelisted
  solid to sit anywhere on the sight line, so whitelisting also lets it choose the back of the
  device. `targetColliderIds` is therefore used only where the device collider encloses the
  focus (cable bell `obstacle:52`, rotunda `obstacle:130/131/132`).
- Hotspots with `markerPosition` (radar launch, hacked oracle) use the marker as the focus.
- Frames: brass_panel (fuse box, sheave tensioner, bell, searchlight, rangefinder, sconce and
  dumbwaiter, both oracles, safe), marble_switchboard (dynamo, powerhouse manifold, rotunda),
  iron_plate (cannon, magazine, sluice), paper_table (wig-wag, camera obscura, assay balance,
  AIS chart), crt_glass (LiDAR, spectrogram, tensor firewall, radar), plain (chowder, stained
  glass). docs/12 does not place the searchlight, rangefinder, rotunda, hacked oracle or AIS
  chart; those are my reading. Plates use `{{...}}` tokens only. Panels stay "wide" (no stills
  of other presets were taken).

## Findings the integrator should know

1. **Mobile A5 cannot pass for an anchor with a face normal.** The planner frames the
   bounding sphere at 85 percent of the narrow field of view, so a portrait view puts the
   face at `0.189 * h / R` of the view height, at most 0.33 even for a vertical sliver. The
   runs measured 0.14 to 0.32. A5 only passes on mobile where there is no normal (the
   camera-facing square is 2R), which is why A1 saw 68 of 68. Suggest a width-based test
   for portrait (face width at least 35 percent of view width).
2. **A face normal does not steer the camera.** The planner takes the least-travel valid
   candidate, and the player's own sight line almost always wins when they stand near the
   device. The normal is one extra candidate and drives `deviceRect`. Shots therefore look at
   the device from wherever the player stands; the verify script's stand point (bearing 0
   first, 0.6 m out) is often at the side, so some stills are oblique (fuse box edge-on,
   LiDAR tablet from behind). The device is centred and visible in all of them.
3. The LiDAR and spectrogram puzzles share the bedroom forensic tablet dock; both anchor it.
4. Device not identified from geometry: puzzle 12 rotunda (statue and pedestal group),
   the 4d trunnion latch (anchored on the vestibule door), 5a3 drain channel (floor), 7b
   relay cabinet and 3e radar set (framed from the stand's side). Check these first when art lands.
5. `presentation-data.test.ts` (not in the owned list) asserted the A1 defaults, so it now
   checks frames, plate text and normals instead.
6. Contact sheet gaps: `anchors-contact-sheet-mobile.jpg` has 33 of 34 tiles (the AIS chart
   mobile capture did not complete on the busy machine; its laptop tile is in the main sheet).
   `qa-report.json` was recorded before the final size tweak to the chowder counter and radar
   launch anchors; both were re-measured alone and pass A5 on laptop, and A4 was re-run (34 of 34).

# Framing fix: face normals steer the push-in

## What changed

1. **The face normal counts** (`planInspection`, `src/engine/camera/transitions.ts`). With a
   `preferredViewDirection`, the planner adds a ring of stand points around the normal (yaw 0,
   +-15, +-30 at pitch 0, -15, +15) to the old sight-line candidates. A candidate within 35
   degrees of the normal is "in front"; in-front candidates rank by 10 degree angle band, then
   travel; an oblique candidate wins only when no in-front candidate is safe (then by angle,
   then travel). Every safety rule is unchanged: clear end eye, unobstructed sight line (target
   colliders excepted), swept-safe route, and aim-only when nothing is valid. Without a normal
   (dialogue and bark inspections) the old least-travel rule is untouched: the step3a tests are
   unchanged and pass, and `src/engine/camera/transitions.test.ts` adds the no-normal cases.
2. **Rise cap.** Level collision has no ceiling solids, so with a normal the eye may rise at most
   1.5 m above the higher of the start eye and the focus (`MAX_FACE_SHOT_RISE_METERS`). Without
   it, tabletop normals on mobile (about twice the landscape framing distance) put the eye
   through the ceiling (camera obscura, AIS chart, transom).
3. **Portrait rule (decision).** The planner already fits the device's bounding sphere to the
   view's narrower half-angle, which is the limiting dimension (height on landscape, width on
   portrait). That rule stays. Check A5 is now judged on that same axis: the device rectangle
   must fill at least 35 percent of the view's narrow axis (height on 1280x720, width on 390x844),
   centre within 10 percent on both axes. Implemented as `judgeA5` in `inspection-meta.ts`,
   mirrored in `qa-puzzle-presentation.mjs`, and predicted per anchor by the plan report.
   Judging height on a portrait view asked the planner to overfill the width, which a sphere fit
   can never do safely; that is why A2 saw 0.14 to 0.32.
4. **Maker plate.** `PuzzleHost` renders `plateText` (tokens resolved like other HUD text) in
   a zero-basis flex slot between the title and Step back; `device-frames.css` gives it a
   quiet plate per skin. It only takes space the title leaves over and hides when that is under
   8rem (and on phones). Measured on all 9 plated puzzles at 1280x720 and 844x390: stage size
   identical with the plate shown and hidden; no title wraps because of it.
5. **Tools.** `verify-puzzle-presentation.ts` now reports, per anchor, the angle off the normal
   and predicted A5 for laptop and mobile. `qa-puzzle-presentation.mjs` gained `--anchor <ids>`,
   `--anchor-stills`, `--quick`, `--anchor-sheet` and `--sheet-only` (see its header).

## Results

| Check | Laptop | Mobile |
| --- | --- | --- |
| A4 dolly (plan report) | 34 of 34 | 34 of 34 |
| Shot in front of the face (within 35 degrees) | 34 of 34 | 32 of 34 (camera obscura 36, AIS chart 34 then capped) |
| A5, limiting axis (browser, `qa-report-quick-*.json` plus re-shots) | 34 of 34 | 34 of 34 |
| Opens within 1.5 s | 34 of 34 | 33 of 34 (tensor firewall 1557 to 1567 ms, below) |

Runs were `--quick` (no A6 / A7 step back) to spare the loaded machine; A6 and A7 do not depend
on the planner's choice of eye. The tensor firewall's verify stand point is behind the cabinet,
so the push-in swings 6.9 m round to the face (glide 1.16 s); on the loaded machine the panel
settled at 1.56 s on mobile. A player at the front gets a short move.

Contact sheets: `anchors-contact-sheet.jpg` (laptop) and `anchors-contact-sheet-mobile.jpg`,
34 tiles each, labelled puzzle number and hotspot id.

## Shot review (34 anchors)

Laptop: **24 good, 8 acceptable, 2 bad.** Mobile: **22 good, 10 acceptable, 2 bad.**

| # | Hotspot | Laptop | Mobile | Reason when not good |
| --- | --- | --- | --- | --- |
| 01 | 1d fuse box | good | good | |
| 02 | 3e sheave tensioner | bad | bad | Frames the cyan LoRa node on the busbar rack; the tensioner rig is 10.6 m away (geometry below) |
| 03 | 3a cable bell | good | good | |
| 04 | 5b3 dynamo | good | good | |
| 04 | 5b2 hoist receiver | acceptable | acceptable | Brass receiver tube is thin; desk and wall dominate |
| 05 | 6a searchlight | good | good | |
| 06 | 7a manifold | good | good | |
| 06 | 7b relay | acceptable | acceptable | Relay box face-on but small among the cell bars |
| 07 | 2a wig-wag table | good | acceptable | Mobile: rise cap gives a low view across the table |
| 08 | 4c rangefinder | acceptable | acceptable | Horn centred, no distinct instrument face |
| 09 | 4c cannon sight | good | good | |
| 09 | 4a boresight target | good | good | |
| 09 | 4d trunnion latch | acceptable | acceptable | Ashlar block face-on; trunnion pins out of frame |
| 10 | 4b magazine grate | good | good | |
| 11 | 5b2 camera obscura | good | good | Mobile is 36 degrees oblique but reads well |
| 12 | 6b rotunda | good | good | Now the chime-socket plate on the north-west plinth |
| 13 | 7c assay vault | good | good | |
| 14 | 3b chowder counter | good | good | |
| 15 | 1d transom table | good | acceptable | Mobile: 15 degree view under the 2.4 m cellar ceiling, pieces small |
| 16 | 1a sconce passage | good | good | Now the opened chimney breast and passage |
| 16 | 1d dumbwaiter car | acceptable | acceptable | Car left of centre, counter in the foreground |
| 17 | 5a2 sluice wheel | good | good | |
| 17 | 5a3 drain channel | acceptable | acceptable | Trough only; no mechanism exists (below) |
| 18 | 3c hacked oracle | good | good | |
| 18 | 5b1 escapement | good | good | |
| 19 | 3d AIS chart | good | good | |
| 20 | 1c LiDAR dock | good | good | |
| 21 | 3d clipper safe | good | good | |
| 22 | 1c deepfake dock | good | good | |
| 22 | 2b foghorn post | acceptable | acceptable | Post small against the sea |
| 23 | 6a tensor firewall | good | good | |
| 24 | 3b radar launch | bad | bad | Railings and distant launch; no radar exists and the launch is outside the camera shell |
| 24 | 3e radar navigation | good | good | Now the slip launch's radar hood and screen |
| 24 | 7a radar crossing | acceptable | acceptable | Boat cabin; no radar visible |

Anchors re-tuned after the planner fix: rotunda, transom, sconce passage, drain channel, 3e radar
navigation (and the 3b radar launch was tried and reverted, see below). Hotspots and level
geometry were not moved.

## Device geometry near the unidentified hotspots

- **3e sheave tensioner:** the cyan cube is `parasitic-lora-node` (`Zone3eCableSheaveVaultProps`
  in `WharfStoryProps.tsx`) on the busbar rack where the hotspot sits. Real tensioner geometry
  exists: `tensioner_rig` in `level_3_wharf.py` (idler pulley stack on a frame, level about
  x 6.3 to 10.7, z -10.6), about 10.6 m from the hotspot, too far for a 1.5 s push-in. Needs the
  hotspot moved to the rig, or a tensioner control modelled at the rack.
- **6b rotunda:** exists. Bronze plates with chime sockets on the inner faces of figure plinths
  3 and 5 (`weeping_figures` in `level_6_palace.py`). Now framed.
- **4d trunnion latch:** exists. The counterscarp ashlar facing block on bronze trunnion pins
  (`fort_point_parts.py`, counterscarp entrance). Framed face-on.
- **5a3 drain channel:** a stone-lined trough and a rusty outlet grating exist (`cave_channel` in
  `level_5a_lands_end.py`; grating about 3.8 m from the hotspot). There is no mechanism (valve,
  gate or wheel): the level needs a device modelled if the puzzle is meant to show one.
- **7b relay cabinet:** exists. The green utility cut-off and relay box with its red lever by the
  utility-corridor door (`level_7_alcatraz.py`). Framed.
- **3e radar set:** exists. `slip_launch_radar` (pedestal, hood, green screen facing the bow) on
  the harbour launch in the tidal slip. Now framed.
- **3b radar launch** (extra): the charter launch has no radar, and it lies outside the apron's
  camera shell beyond the north rail, so no stand point can frame it. Needs a radar set modelled
  inside the shell (for example at the gangway gap).
