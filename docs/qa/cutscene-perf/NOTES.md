# Opening cutscene performance (C1 parlor shots)

Owner report: when the opening cutscene cuts into the engine (Hawthorne parlor, drift on the threshold, then a push on the smashed case), the motion looks like the game is glitching at a low frame rate, and the machine runs hot.

## How it was measured

- Script: `measure-cutscene.mjs` (headless Chromium, ANGLE Metal on the M4 Max, 1440x900 at DPR 2, preset `laptop` unless stated).
- Run it: start `npx vite --port 5302 --strictPort`, then `node docs/qa/cutscene-perf/measure-cutscene.mjs --label after`. Compare runs with `node docs/qa/cutscene-perf/compare.mjs before after`.
- Options: `--natural` plays the whole two-minute opening instead of stepping to the house-gate panel. `--preset auto` runs at the owner's default. `--trace` writes a Chrome trace around the cut. `--walk` names every React component that rendered.
- What it records: frame intervals, camera travel per frame (stall frames under 25 % of the shot's median speed, jump frames over 2x), React commits from a devtools hook, long tasks and long animation frames, `renderer.info` draw calls, programs and geometries, tier and DPR changes, heap growth, and a CPU profile summarised per shot.
- "Before" ran on commit `0519bfb` (a clean export of main), "after" on this branch, with the same script.
- Headless GPU timing is not the owner's GPU. Read main-thread time, commits, camera smoothness and draw calls, not fps.

## Causes confirmed

1. **The camera stepped at 2 to 3 Hz (the glitch).** The voice player only reports a subtitle frame when the word or viseme changes. For `act1_opening_006` that is every 300 to 600 ms, not 30 Hz. The carried clock moved the camera for at most 120 ms after each report and then froze it until the next one. Measured: on the drift shot 360 of 473 frames had the camera stopped, with 11 jumps (speed CV 12.5). On the push shot 293 of 420 were stopped, with 15 jumps.
   - The same reports also triggered the shot change at the halfway point. The drift sat finished for about 500 ms before the cut to the smashed case.
   - Before the line loaded, the camera also started on a 6 s timer and then snapped back when the voice began.
   - Fix: `VoiceLinePlayer.position()` (and `SoundEngine.voicePosition()`) reads the live, monotonic position from the clock that plays the line. `GameViewport` reads it every frame through `LineClock`, holds the first frame while the line loads, and switches the split shot on the frame its range ends.
2. **The cutscene overlay re-rendered about 44 times a second during in-engine shots.** The 50 ms tick, every subtitle report, and the skip ring each called `setState` on every animation frame. Fix: the overlay follows the clock only for panel Ken Burns moves, fades and reduced motion (`overlayFollowsClock`). Split-shot switching moved to a per-frame check. The skip ring sets state only when its value changes.
3. **The 3D parlor was drawn at full rate under opaque panels for the whole two-minute opening.** That cost 124 draw calls and about 180k triangles per frame behind the paintings (heat). Fix: under a full-screen PANEL, CARD or INSERT shot, the scene is drawn twice a second, outside the governor. Each of those draws uses the pose of the in-engine shot that follows. The governor window resets when the view is uncovered.

## Ruled out

- **Shader compile or upload at the cut.** The parlor is the start zone, so it builds during the first cards. Programs (32), geometries and textures do not change across the cut. The first in-engine frame is 16.8 ms both before and after, including the full `--natural` run. A 150 to 180 ms gap seen in early runs was the profiler starting (a DevTools mojo message), not the game.
- **Tier or DPR changes mid-shot.** None under `laptop` or `auto`.
- **Per-frame allocation or traversal in `camera.ts` or `props.settle`.** App self time is about 10 ms/s in the shots against about 12 ms/s in free-roam. Heap growth is lower in the shots than in free-roam.
- **Navigation controller fighting the pose.** The cinematic pose is applied after the rig pose in the same frame.
- **Letterbox and fade CSS repaint.** No long animation frames, and the frame interval stays flat.
- **Push easing stepping at 0.4 m.** Once the clock is continuous the speed profile is a clean smoothstep (CV 0.43). The remaining "stall" frames are the ease-in and ease-out ends.

## Before and after (laptop preset, same script)

| Segment | Camera stalled / jumps | React commits/s | Main thread ms/s | Draw calls |
|---|---|---|---|---|
| house-gate panel | static | 42.2 → 21.9 | 111 → 47 | 124 → 1 |
| parlor-threshold (drift) | 360/473, 11 → 42/463, 0 | 43.9 → 0.7 | 107 → 81 | 125 → 125 |
| smashed-case (push) | 293/420, 15 → 49/469, 0 | 44.4 → 0.7 | 101 → 74 | 110 → 110 |
| free-roam, same zone | n/a | 1.5 → 1.5 | 70 → 74 | 106 → 106 |

`results-after-auto.json` (auto preset) and `results-after-natural.json` (full opening in real time) match the `after` row.

## Still open, needs the owner's eye

- Check on the real 120 Hz display. Between audio-clock steps the position is carried on `performance.now()` and capped at 50 ms. That should be smooth at 120 Hz, but it was only measured at 60 Hz.
- The hand-off at the end of the cutscene has one 65 to 70 ms task (nav hand-off placement lattice plus focus). It lands on a static shot. It was not changed.
- Free-roam in the parlor at the laptop tier is the "normal" load (about 106 draw calls, about 180k triangles, about 70 ms/s main thread in dev). Heat afterwards is that steady load, not the cutscene.
- Other cinematics that cut into an engine zone different from the current one still mount that zone at the cut. C1 does not.
- `tests/stage2b-audio.test.ts` fails on main already (retired `sfx_telegraph_paper_rustle`). That file belongs to other work in flight.
