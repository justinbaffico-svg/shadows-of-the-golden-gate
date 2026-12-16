# Persistent game playtesting and repair

Use this for a playable build with permission to change the source. Start with the prompt below. The second half shows how a mystery adventure exposed failures that a passing test suite missed.

## Copy into a new game project

```text
Run an autonomous playtest and repair session for [GAME] on [PLATFORM].
Work in [REPO] on [BRANCH]. Follow the project's build and safety instructions.
Start from [NEW GAME]. Aim to reach [END CONDITION] through player controls.
Prioritize [MODES, INPUTS, DIFFICULTIES]. Use the design and script as references.
You can edit the game and tests. Keep commits local unless I authorize a push.
Protect personal saves, unrelated edits, credentials and original assets.

Limits for this run
- Up to 8 hours. Target +4 weekly usage percentage points. Stop at +7.
- Record time, revision, starting usage and an absolute deadline before play.
  Check usage between sections and before expensive work. Include agents.
  At target, stop expanding scope and finish verification and handoff.
  At either hard limit, stop work and report the last good checkpoint.
  If usage is unavailable, stale or resets unexpectedly, save progress and
  stop unattended model work. Never guess remaining quota.
- No paid services, external uploads, publishing or additional providers
  unless specifically authorized. Use local automation for repetitive sweeps.
  If delegation is authorized, give one agent a bounded reproducible issue.
  Keep one integrator responsible for shared code and final verification.

Play, fix and replay continuously. Do not wait for a full audit to start repairs.
1. Build from the current source. Use a disposable profile. Verify starting,
   saving, quitting and reloading. Map required objectives and optional paths.
2. Play a real route with normal controls. Keep a checkpoint before risky
   events. Capture short evidence at decisions, failures and transitions.
3. On failure, preserve the original save. Reproduce on a copy, verify
   intended behavior, write a failing check where practical, then make the
   smallest durable fix. Rebuild and retry the same input from the old save.
4. Try a neighboring path and one interruption. Check exact rewards,
   animation, audio, camera, next objective and return of control. Resume play
   from the verified route. If the fix changes an earlier decision, replay
   from before that decision. Add each new defect to this same loop.
5. If stuck after two different attempts, distinguish game failure from
   automation failure. Try another legitimate route or input. If still
   blocked, retain a reproduction and continue independent checks. Label
   any injected state or bypass as diagnostic. Never count it as a clean win.
6. Before finishing, replay high-risk changes together, run the project's
   verification suite, and smoke-test the actual packaged build if available.
   End early when the goal is verified. Do not consume time to fill the limit.

Return the tested revision, launch path, results by route, changes with evidence,
remaining issues, untested areas, usage delta and a resume checkpoint. Separate
real player runs, restored runs, fixture tests and automated reachability checks.
```

Replace the bracketed fields and adjust the budget before starting. A weekly meter at 3% gives a 7% target and a 10% stop in this example. The meter can be rounded and include other sessions. Leave room for reporting and stop early if the next step could cross the limit. A time limit and account meter are separate from any paid API allowance.

## How to choose the next repair

| What the player experiences | What to do immediately | Evidence to close it |
|---|---|---|
| Lost progress, crash or impossible objective | Freeze the failing save and fix first. Inspect the last successful action and the event that should follow. | Old save recovers, a fresh route works, and a restart preserves progress. |
| Alternate route skips a required event | Trace all entry points to the same outcome. Make completion safe to resume. | Each path grants the reward and plays the event exactly once, even after interruption. |
| Object is visible but hard to use | Test actual camera angles, movement, reach, focus and every supported interaction. | A player can find and activate it without developer controls. |
| Confusing cutscene or missing feedback | Read the intended action, watch the whole beat, then check the first frame, change and final state. | The action reads at normal speed, after skip and with reduced motion. |
| Visual or audio mismatch | Match location, time, story progress and camera. Check foreground clues against the background and listen through the game engine. | Matched captures or playback results, plus a check on the lowest supported graphics setting. |

After a fix, return to the last unresolved objective. If two issues share a trigger, solve the common cause once and replay both. Keep speculative redesigns separate from reproducible defects.

## What happened in Shadows of the Golden Gate

The first run established the failures. The next run integrated fixes and replayed both fresh and previously blocked cases. The prompt above combines those steps into a continuous loop for future projects.

| Observation | Change and proof |
|---|---|
| Classic on Amateur and Free Roam on Master both stalled at Cellhouse Broadway after 86 of 90 story beats and 23 of 24 puzzles. | Either suspect now starts the shared confrontation. Both mouse and keyboard worked. Two new games and both previously blocked saves reached credits and returned to the title. |
| A player could solve the assay table directly, earn the clue and reach the ending without seeing the arrests. | Both the dialogue and table routes now play the reveal once. Quitting during the reveal preserves the solve and resumes the sequence. Counting credits alone would have missed this. |
| The theft, Oracle entrance, tray, safe and reunion were hard to follow. | Reframed cameras and timed props and entrances. Added held views for reduced motion. Separate fixture checks covered 73 shots in 26 sequences, 73 skips and all eight recovery scenes. |
| Resetting the Sutro sluice produced a rendering warning. | Repaired list identity and checked water levels on reset and reopen. Checked all 24 puzzles on both difficulties and loaded five older saves. |
| Dialogue changes left 95 entries without recordings. | With separate approval, added 88 phone lines, four Act V lines and three readings, including fallback audio and lip timing. Verified all 95 in the sound engine. The earlier campaign runs predated these recordings. |
| The parlor glass looked detached. Distant views lost the fog described in dialogue. | Inset three transoms into the bay window. Reworked bridge, skyline, sky and water. Used the gauge and rangefinder as artistic cues for fog changes, preserved the midnight bank and cleared the reunion morning. Compared the same views across 12 desktop saves and checked 46 graphics samples. |

The campaign runs used known solutions and read-only guidance. They demonstrate reachability, not how readily a new player discovers a solution. The later visual pass had 1,890 passing tests and targeted desktop checks. It did not repeat both full campaigns after every art change. Physical phone and controller coverage remained open.

## Adapt it to another genre

- **Platformer** — Save before a difficult jump. Check approach speed, landing, death, respawn and whether the next checkpoint persists after relaunch.
- **RPG** — Accept a quest before and after acquiring its item. Turn it in by each supported route. Exit mid-reward and confirm the inventory and journal agree.
- **Strategy or simulation** — Record the seed and starting resources. Replay a build, cancel, refund and reload. Compare the ledger and confirm the next objective still unlocks.
- **Action game** — Enter an encounter from different approaches. Test death during the transition, an early victory, pause, skip and restored control.

## Keep a small, reusable evidence folder

Keep one folder per run outside the source tree. Store the baseline revision, build command, isolated profiles, immutable failing saves, short clips, test logs and a running ledger. Keep private saves and keys out of Git. Use a row like this for every defect.

```text
ID | revision | route and save | player input | expected | observed | severity
root cause | change | original-save retry | alternate route | restart | evidence | status
```

For the next session, leave the exact launch command, last safe save, next player action, remaining budget and any fixes that still need a fresh run. Mark a finding verified only after playing the repaired path. Keep an honest distinction between a passing code check and a player-visible result.
