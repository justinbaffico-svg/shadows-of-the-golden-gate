# Step 3.5 cinematic reference audit

Implementation source: `docs/09-cinematics-and-staging.md`, carried forward unchanged from the approved staging-plan commit onto the `f6dddf4` implementation base. Dialogue scripts remain authoritative for text, voices, effects, gates and choices.

## Authored coverage

The presentation registry contains 26 sequences: C1–C11, B1–B4, S1–S8, and the wordless Act II/III/IV cards A2–A4. These cover all 20 script nodes of kind `cinematic`, plus C1's existing threshold monologue. There are 57 original spoken lines after joining split shots. No dialogue text, `lineId`, `voiceMeta`, node effect, choice or progression condition is copied into or rewritten by the staging data.

Every synchronized shot names its owning node. C1 covers `opening_case_desk_letter`, `opening_alamo_twilight_arrival`, then `opening_parlor_threshold_assessment` in the existing automatic order. It stops at the original threshold choices. Lines 007/008 remain the original mutually exclusive player choices, and 009 remains the original normal dialogue exit; they are not auto-selected or swallowed by the cinematic.

Split lines (C1 006, C5 005, C9 005 and C11 020) use consecutive `[0, 0.5]` and `[0.5, 1]` intervals. The Director must play each original voice once across that interval and advance its dialogue session only after the full line. C9's second view stays up for the following line 006 in an additional same-camera shot.

## Reconciliations against the source

- **C1 letter highlight:** the spoken line and staging bible say “chimney wall”; the existing full document says “opened the Eastlake parlor wall during seismic retrofitting.” The highlight targets that exact existing document phrase; neither document nor spoken line is rewritten.
- **C1 contractor placement:** the bible's wainscot view and pocket-door anchor do not agree with the existing dialogue hotspot to the east. The standee retains the existing dialogue anchor. A 2-second wordless held view from `parlor_center_rug`, yaw −78° / pitch −14°, follows the opened-chimney shot to reveal the character where he can actually be spoken to. The opened-chimney shot also holds a corrected yaw −15° / pitch −3° so its relocated brick opening remains visible for the whole shot. The original choices and handoff node are unchanged. See `step3-5-staging-mismatches.md` for placement details.
- **C2 hub handoff:** `otis_arcade_hub` contains original line 008 before its choices. The handoff retains that ordinary dialogue line rather than jumping directly to choices.
- **C4 bridge:** `act3_1907_bridge_001` belongs to `seacave_thunder_dissolve_1907` in the same tree, immediately after 009. No extra tree or invented transition dialogue is needed.
- **C6 return hub:** the cinematic node ends with `autoAdvanceToNodeId: null`, while the bible explicitly requests returning to `lidar_workbench_hub`. The handoff is declared in presentation data; the hub's existing line and choices must be presented normally. The script itself is unchanged.
- **C10 epilogue:** the vault cinematic ends with `autoAdvanceToNodeId: null`. The bible's explicit handoff names the existing `tree_act5_sunny_alamo_epilogue` entry `epilogue_sunlit_parlor_reunion`, retaining all reunion lines before the hub.
- **Transit keys:** B1 variants use canonical mode IDs `powell_hyde_cable_car`, `wayfarer_autonomous_ev`, `coastal_trail`, and `midnight_harbor_launch`, not display labels.
- **Unregistered sound descriptions:** the bible describes a gate creak, hoofbeats, fog-wind swell and engine roar without corresponding dedicated registered cues. No nonexistent cue IDs were invented. Existing voice hooks and the registered ambient/music cues remain available.
- **Stingers:** all eight fail trees each have one original cinematic node. Their complete one- or two-line arrays are referenced in order; each sequence declares `maxDurationMs: 6000` and no letterbox.

## Automated gate

`npm run verify:cinematics` checks every tree/node, line ownership, complete node-line order, contiguous split-line coverage, camera/zone, document, audio cue, panel registration, portrait character, standee character/pose/anchor, named prop/action/zone, trigger and handoff reference. A static source-binding gate additionally requires every story prop to have a literal named JSX group in its owning landmark source. Registered but absent raster files are legal because the runtime fog fallback is part of the design.

`tests/step3-5-cinematic-references.test.ts` includes positive coverage and corruption tests for wrong line owners, reordered/omitted lines, split-line gaps/overlaps, invalid cameras/assets/poses/prop actions, and automatic paths that would cross a player choice.

Validation at authoring time: TypeScript passed; reference CLI passed; all nine reference regression tests passed. These checks validate data and authored sequencing, not GPU rendering, physical controller input or successful runtime navigation. Those are separate integration/browser gates.

Independent store review found and added regressions for bridge ordering and save durability in `tests/step3-5-bridges.test.ts`: the midnight crossing must precede Puzzle 24, the handoff save must resume that awaited puzzle, an act card and first transit vignette must both play on the same entry, and a stinger autosave must restore the Second Chance screen. All four tests pass against the corresponding store fixes. The reference suite also checks the held chimney and contractor subjects against both 1440×900 and 844×390 camera frustums, including Reduce Motion; this geometric check does not prove occlusion or rendered appearance.
