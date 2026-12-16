# Step 3.5 browser QA — 2026-11-12

C1 is playable from New Case through the case desk, summons letter, foggy arrival panels, live parlor reveal, both original threshold responses, and the original exit line into gameplay at `parlor_center_rug`. The two normal playback runs observed `act1_opening_001` through `006` in order, once each. The split camera coverage of `006` did not replay its voice. Both runs kept cinematic subtitles visible with the ordinary subtitles preference disabled.

## Environment and scope

- Chromium 149.0.7827.55, local Vite at `127.0.0.1:5186`, HMR disabled to isolate playback from development changes.
- Desktop: 1440 × 900, mouse/keyboard, Classic return.
- Touch: 844 × 390, Chromium touch/mobile emulation, Free-Roam return; natural playback also enabled OS Reduce Motion.
- These are screenshot-reviewed browser tests, **not physical phone or DualSense tests**. Circle was tested by supplying a standard Gamepad API button array with button 1 held. No physical controller, haptics, or device-specific browser behavior was tested.
- Existing voice recordings are absent locally. Normal C1 exercised the existing timed subtitle fallback and canonical line metadata; this is not an auditory review of generated TTS.
- C2–C11 and all eight stingers additionally have independent store-level traversal/skip parity tests. They were not all played through a complete campaign in the browser. The representative stinger used a pre-hazard snapshot fixture, then the actual `triggerSecondChance`/rewind path.

## Observed checks

| Check | Result |
| --- | --- |
| Desktop C1 natural playback | Passed; 91.4 s, six original lines observed in order |
| Touch C1 natural playback | Passed; 89.4 s, six original lines observed in order |
| Desktop Space hold-to-skip | Passed; short hold cancels, sustained hold reaches original threshold choices |
| Touch hold-to-skip | Passed; sustained hold reaches choices, release does not choose a response |
| Simulated Circle hold-to-skip | Passed; same threshold and final story state |
| Normal vs skip | Equal normalized story progress at threshold and final handoff on both viewports; equal handoff camera/mode and saved dialogue state |
| Original response branches | Both retained; `007` or `008` followed by `009` in store tests; browser used first response |
| Autosave/load | Threshold choices persist in save; final gameplay save contains no active dialogue; store test reloads threshold and completes original exit |
| Classic return | `parlor_center_rug`; turn input works; switching to Free-Roam works |
| Free-Roam return | `parlor_center_rug`; touch walking changes capsule feet; switching to Classic works |
| Missing panel/standee requests | Deliberately blocked; fog fallback appears and skip/choices/gameplay remain functional |
| Reduce Motion | Enabled during touch natural run; attribute and final INSERT layout checked; no Ken Burns traversal needed to read captions |
| Second Chance | S2 visible without letterbox, screen inserted after **5,937 ms**, then existing rewind returned to gameplay |
| Browser errors | No uncaught page errors or unexpected console errors; two expected failed image requests in deliberate missing-art test |

The input checks caught and resolved two timing issues: delayed event delivery incorrectly turned a short hold into a skip, and a touch release could activate a choice beneath the departing overlay. Final checks use input event timestamps and verify the release shield. The stinger's nominal deadline reserves rendering time so its observed screen insertion remains under six seconds.

## Final visual evidence

The original short document layout captures were removed after the document fixes; the final captures below are authoritative for the INSERT. They use focused beat fixtures for layout inspection, while complete natural playback is separately recorded in the result data.

- [Desktop case desk](step3-5-captures/desktop-normal-case-desk.png)
- [Desktop summons: chimney paragraph](step3-5-captures/desktop-insert-chimney-final.png)
- [Touch summons: fog paragraph](step3-5-captures/touch-insert-fog-final.png)
- [Foggy gate arrival](step3-5-captures/desktop-normal-house-gate.png)
- [Smashed display case](step3-5-captures/desktop-normal-smashed-case.png)
- [Opened chimney and retrofit bracing](step3-5-captures/desktop-normal-opened-chimney-and-contractor.png)
- [Julian visibly kneeling at the existing dialogue anchor](step3-5-captures/desktop-normal-contractor-at-dialogue-anchor.png)
- [Touch original threshold choices](step3-5-captures/touch-skip-choices.png)
- [Desktop gameplay handoff](step3-5-captures/desktop-skip-gameplay.png)
- [Touch Free-Roam gameplay handoff](step3-5-captures/touch-skip-gameplay.png)
- [Missing-art fallback](step3-5-captures/missing-art-fallback.png)
- [Second Chance screen](step3-5-captures/stinger-second-chance.png)

The live parlor remains the existing stylized, low-polygon environment. C1's painted panels and kneeling character are supplied; later storyboard placeholders and same-character pose reuse are listed in [art status](step3-5-art-status.md). No scene or art quality claim here implies Stage 4 work.

## Reproduction and test coverage

Run `scripts/qa-step3-5-browser.mjs` against a local Vite server. Set `QA_URL` when using a different port, and `PLAYWRIGHT_MODULE` to an installed Playwright module if it is outside this repository. `QA_SCENARIO` accepts `all` or a comma-separated subset: `desktop-normal,desktop-skip,touch-normal,touch-skip,missing-art,simulated-circle,stinger`. Timed input checks allow initial WebGL shader compilation to settle; separate cold-start probes verified cancellation despite delayed input delivery.

The probe imports the exact Vite-loaded module URL (including any cache timestamp) for read-only state assertions, while start, responses, skip, movement, and mode switches use UI input. The stinger is explicitly a state fixture. It does not accelerate cinematic timers or replace voice playback.

- [Browser results and state snapshots](step3-5-captures/results.json)
- [Final INSERT highlight/scroll observations](step3-5-captures/insert-layout-results.json)
- `tests/step3-5-director.test.ts`: 27 tests passed. C1 normal/skip is independently compared with the original pure dialogue runner for Amateur/Master and Classic/Free; later definitions cover original line order, effects, history, handoffs and autosave parity. Stale callbacks, choice preservation, threshold reload, input lock, and split-line voice sharing are also covered.
