# Prepared case files for chapter testing

Added November 14, 2026. These are reproducible progression checkpoints, not recordings of earlier player sessions. They follow available objectives through the existing progression reducers; they do not grant every flag or bypass future puzzle gates. Dialogue transcripts are not fabricated for skipped chapters.

## Try a chapter

1. Open the game and select **Load Case File → Test case files**. From gameplay, use **Menu → Save & Return to Title** first.
2. Choose difficulty and navigation. New test sessions default to **Amateur Sleuth / 3D Free-Roam**.
3. Select a chapter. The Wharf and present-day Cliff House provide outdoor exploration; 1907 starts inside the ocean parlor.
4. Use **Menu → Save & Return to Title**, then **Load Case File → Resume last test session** to continue testing. Choosing a chapter card always starts that checkpoint fresh.
5. **Your saved case** and the main menu's **Continue** return to ordinary case saves.

| Prepared case | Starting zone | Next unfinished objective |
| --- | --- | --- |
| Act I · Parlor investigation | Parlor center rug | Inspect the broken display case |
| Act I · The Presidio | Archive entry vestibule | Meet the archive curator |
| Act II · Fisherman’s Wharf | Pier 43 boardwalk | Confront the wharf suspect |
| Act II · Fort Point | Sally port entry | Search the casemate for the elevation quoins |
| Act III · Cliff House & Sutro Baths | Lands End terrace | Survey the terrace and find the sluice wheel |
| 1907 · The Cliff House | Grand ocean parlor | Balance the Edison dynamos |
| Act IV · Palace of Fine Arts | Lagoon pavilion | Meet the keynote host |
| Act V · Alcatraz landing | Dock landing | Restore powerhouse power |

The world is a set of landmarks joined by the transit map; Free-Roam does not create a continuous San Francisco map. Since Phases 3 and 4, a landmark is one continuous level: its zones can be walked without fades, the zone label changes as you cross a door or threshold, and story-gated doors stay shut until their passage flag is set.

| Landmark | Level | Zones walked as one | How to reach it for testing |
| --- | --- | --- | --- |
| Hawthorne House | `level_1_hawthorne_house` | 1a–1e, plus porch, garden and street block | **Act I · Parlor investigation** |
| Presidio | `level_2_presidio` | 2a–2c: archive, trail, battery, plotting bunker | **Act I · The Presidio** |
| Fisherman's Wharf | `level_3_wharf` | 3a–3e: plaza, street, pier, arcade, chandlery, sheave vault | **Act II · Fisherman's Wharf** |
| Fort Point | `level_4_fort_point` | 4a–4d: courtyard, magazine, roof, sea-wall gallery | **Act II · Fort Point** |
| Lands End and Sutro Baths | `level_5a_lands_end` | 5a1–5a3: terrace, cliff descent, baths, sea cave | **Act III · Cliff House & Sutro Baths** |
| Cliff House, 1907 | `level_5b_cliff_house_1907` | 5b1–5b3: ocean parlor, arcade, bar, veranda, turret camera obscura, dynamo cellar | **1907 · The Cliff House** |
| Palace of Fine Arts | `level_6_palace` | 6a–6c: lagoon promenade and stage, rotunda and colonnade, chamber under the plinth | **Act IV · Palace of Fine Arts** |
| Alcatraz | `level_7_alcatraz` | 7a–7c: dock, powerhouse and island road, Broadway cellhouse, citadel vault | **Act V · Alcatraz landing** |

Every landmark is now a continuous level (Phase 4 complete, November 15, 2026). The 1907 level has no walkable link to the 2026 levels. The test case files add checkpoint access and save separation.

## Save separation

Ordinary case saves retain `sotgg.save.v1.*`. Test autosaves and all three manual test slots use `sotgg.playtest.v1.*`. The HUD and in-game save panel identify test sessions. Returning to title autosaves into the active collection before restoring the ordinary title-menu save collection. Browser refresh returns to title; the test resume button reads the test collection. Local storage remains specific to the browser and server origin, including its port.

## Verification

- `npm run verify`: 999 tests across 50 files (after the Alcatraz merge, November 15, 2026, at the default time limits), cinematic/voice contracts, level checks for 8 canonical levels, and both-difficulty story reachability passed. When other heavy jobs share the machine, engine tests can exceed the default 5 s limit; `npx vitest run --testTimeout 180000` separates load from real failures.
- `npm run verify:gpu`: all 29 scene declarations passed. `npm run verify:levels` checks each level's per-zone budgets with props.
- `npm run build`: passed.
- Twenty-one checkpoint tests cover all eight files (the Presidio and Fort Point files were added November 15, 2026) in both difficulties, onward reachability to the ending, intended unfinished objectives, 1907 isolation, valid Classic/Free-Roam camera saves, browser storage namespace separation, and byte-for-byte preservation of every ordinary save slot through test loading/saving/return/resume.
- Independent native review checked actual entry dialogue and next-puzzle prerequisites, plus save separation. No blocking findings.
- Browser procedure: `scripts/qa-playtest-cases.mjs`. Captures and machine-readable results live in `playtest-case-files-captures/`. Uses an external Playwright installation via `PLAYWRIGHT_MODULE`; optional `CHROMIUM_PATH` and `QA_URL` select the installed browser and local server.
- Chromium 156 at 1440×900 desktop and 844×390 emulated touch landscape: all six files loaded, accepted walking input, switched Free-Roam → Classic → Free-Roam, and resumed the same test zone after saving and reloading. All 12 runs kept ordinary autosave untouched and emitted no page errors. Actual captures were visually reviewed; the short landscape picker was corrected to use its full width.

The automated progression walk simulates completed earlier objectives; it is not a manual full-campaign playthrough. Touch testing is browser emulation, and no physical DualSense or phone was used for this change. Existing missing later cinematic art and reused standee poses are unchanged; see `step3-5-art-status.md`.
