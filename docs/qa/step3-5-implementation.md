# Step 3.5 implementation handoff

Implementation branch: `codex/step3-5-cinematics`, based on local `f6dddf4`. The only later source brought forward was the approved staging bible from `b6a3c7f`. Stage 4 was not started. No server, deployment, authored dialogue, character config, or story DAG changes are included.

## Playable slice and Director

New Case plays the title/Act I cards, four generated exterior/desk panels, the actual summons document, then live parlor views of the smashed case, opened chimney and kneeling contractor. It returns to both original threshold choices. Their original player lines and exit line remain normal dialogue; completion places the player at `parlor_center_rug`, shows the inspection objective, and autosaves.

The presentation registry extends this transport to C1–C11, B1–B4, the three standalone act cards and all eight Second Chance stingers. It resolves original lines from tree/node IDs, including cinematics reached inside ordinary conversations. A split line uses one voice promise across multiple shots. Story transitions are committed through the original gated progression functions at node entry; visual zone presentation can lag until its authored shot.

Normal completion and skip advance the same original dialogue runner. Token/beat guards reject duplicate or stale completion callbacks. Handoff saves include the exact dialogue phase, seen presentation IDs and Second Chance failure state. An awaited puzzle resumes on reload; the midnight crossing runs before Puzzle 24 opens. Act cards and transit vignettes both survive coincident triggers.

Pointer, touch and Space hold duration uses input timestamps rather than delayed frame timestamps. A release guard prevents a held skip from clicking through into the original choices. Circle is polled through the browser Gamepad API. Cinematic subtitles remain visible even when ordinary dialogue subtitles are disabled. Reduce Motion honors both the setting and the system preference; camera motion becomes a faded cut, panel animation stops, shake is omitted and flashes become a soft pulse. Missing raster art falls back without changing progression.

The camera uses authored nodes and clamped pan bounds. Glides use the existing Classic path planner and shortest-arc orientation interpolation, falling back to a cut if no valid glide can be planned. Finished durable prop cues are reconstructed from seen sequences, so play, skip and reload retain the same opened/drained prop appearances. Second Chance effects are excluded from persistent prop reconstruction.

## Art and staging

All character talk placement uses existing hotspot authority. The bible's pocket-door staging conflicts with the contractor's east-workbench dialogue anchor; the standee stays at that anchor and a wordless held reveal frames it. No dialogue hotspot or navigation node moved. A workbench mesh was narrowed within its original collider, and the opened chimney was placed north of the pocket door to avoid occlusion.

Each character is one alpha-tested camera-facing textured quad with no cast shadow. A shared instanced batch supplies contact decals. Tier caps are Mobile 3, Laptop 5, Ultra 6, including cinematic figures; the active epilogue speaker is prioritized on Mobile. The GPU verifier and governor estimate include the maximum staging overhead.

Four C1 panels and nine distinct full-body standee assets are supplied. Twelve additional pose registrations reuse an explicitly identified same-character asset. Seventeen later storyboard IDs and the P08/P10 variants remain neutral fog placeholders. See [art status](step3-5-art-status.md) and [placement reconciliation](step3-5-staging-mismatches.md).

## Verification and limits

- `npm run verify`: passes, including 704 tests, the new cinematic reference gate, contract checks and both-difficulty story DAG proof.
- `npm run verify:gpu`: passes all 29 zones, including maximum standee/decal costs.
- `npm run build`: passes.
- Reference validation covers all 26 sequences and 57 unique original cinematic voice lines, ordered node paths, split coverage, cameras, documents, sounds, panels, poses, props, triggers and handoffs. All 13 required props have named scene-group bindings.
- Automated store tests compare normal/skip progress, original choices, history, navigation, autosaves, reloads, stingers and bridge ordering. No authored script or `voiceMeta` field changed.
- Browser evidence and exact final scenarios are in [browser QA](step3-5-browser.md), with captures in `step3-5-captures/`. Desktop and touch landscape are browser environments, not physical mobile hardware. Circle input is simulated; a real DualSense was not tested.
- The local checkout contains no recorded voice assets. Browser playback exercises the existing voice player's timed-subtitle fallback; voice synthesis was not part of this change. Stingers cap their visual prelude at six seconds and retain complete original gag text on the Second Chance screen.
- Later cinematics are reference/store validated; a full 3.5–5.5-hour manual playthrough and final pose-specific illustration work remain outside this validation pass.
