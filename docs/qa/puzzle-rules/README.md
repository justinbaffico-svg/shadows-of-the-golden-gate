# Puzzle rules verification

The baseline was local main at `93d2c40`. Both runs used Chromium against the game on port 5198. Campaign runs loaded earned checkpoints immediately before each mechanism, then used the player controls. Each result below covers Amateur and Master.

| Finding | Before | After |
| --- | --- | --- |
| AC-03, camera obscura | Repeating the five chart cells earned the campaign award on press 14. Wrong cells preserved accepted pins. | Each live flash takes one coordinate. A miss clears the chart and replays from the first flash. The same sweep made 25 presses without an award. Reading and plotting five live signals solved it. Amateur keeps its focus lamp and continuous replay. |
| AC-04, substation | Step back could unmount the board before its 1.5-second failure callback. Waiting triggered Second Chance. | Throwing the loaded main reports failure during the input. Both views reached S1 and could retry. The in-room check also issued Step back in the same browser task and verified the committed failure immediately. |
| AC-05, clipper safe references | Only the panel supplied the watch log, with the conversion table on Amateur. | The in-room **Watch log** button opens the same three entries and counting rule. Amateur gets the table and Master gets the standing orders. |
| AC-08, fuse box | From open, right bracket sent the panel blade to A and the room blade to B. | Left bracket or L1 moves one notch up toward A. Right bracket or R1 moves one notch down toward B. The same bracket sequence solved both presentations. |
| AC-09, stained glass | Reset left the shard selected. Only reopening restored the initial control fingerprint. | Reset disposes the old work surface, including its hand and pointer listeners. Both reset fingerprints match a fresh board. A component test resets during a live drag, releases the pointer and picks up a fresh shard. |
| QA-12, clipper safe materials | At night the brass engravings, lever and pins disappeared against the door. | Baked vertex colours preserve contrast. The door material displays the current detent in a larger fixed window. It changes when the dial turns and returns to 00 on reset. Removing the old lettering from the lower plaque brought the model from 5,404 to 5,323 visible triangles. It still uses seven draws and zero lights. |

## Night close-up

Both pairs show the initial whole-device framing at the same night checkpoint and dial setting. Mobile used the explicit world-view setting at 844 × 390. Laptop used 1280 × 800.

| Tier | Before | After |
| --- | --- | --- |
| Mobile | [Before still](before/mobile.png) | [After still](after/mobile.png) |
| Laptop | [Before still](before/laptop.png) | [After still](after/laptop.png) |

Median 8-bit Rec. 709 luma increased in the same screen regions in each pair. Coordinates are inclusive, measured from the top left.

| Tier | Dial region | Dial before / after | Lever region | Lever before / after |
| --- | --- | --- | --- | --- |
| Mobile | (397, 121) to (420, 146) | 7 / 178 | (445, 142) to (462, 143) | 0 / 96 |
| Laptop | (572, 306) to (623, 359) | 3 / 164 | (716, 358) to (762, 363) | 0 / 95 |

## Browser evidence

| Probe | Baseline | Fixed branch |
| --- | --- | --- |
| Isolated mechanisms, including 25 chart presses and early exit | [Mechanisms](before/mechanisms.json) | [Mechanisms](after/mechanisms.json) |
| All 24 panels in both modes, including reset and reopen fingerprints | [48 sessions](before/panels.json) | [48 sessions](after/panels.json) |
| Fuse box and safe, including real campaign awards in both views | [Eight sessions](before/world.json) | [Eight sessions](after/world.json) |
| Campaign chart guessing, substation hazard and held-shard reset | [Six sessions](before/campaign-puzzles.json) | [Six sessions](after/campaign-puzzles.json) |

The supplemental room checks cover substation failure, retry and safe operation, both controller shoulders, the safe references and the live number window. [Room checks](after/room-checks.json)

A separate parity check submitted the three valid tumbler pulls within the old 420 ms lever delay. The room silently dropped a fresh pull before the fix. It now accepts distinct presses and newly dialled numbers while filtering repeat detents from one pull. Both difficulties awarded the solve. [Rapid safe seating](after/rapid-safe-seating.json)

The solve ledger records 48 successful runs across both difficulties and all three input methods. All five puzzles were solved in the panel. The fuse box, substation and clipper safe were also solved in the room. Mouse and emulated touch used the panel controls and the projected positions of the actual 3D parts at a large viewport. The campaign controller checks assigned focus to each control and sent standard Gamepad API button edges. These runs cover activation and shoulder handling. Physical devices and end-to-end D-pad traversal remain untested. In the isolated preview, the opening cinematic C1 was still active and intercepted controller confirmation. The controller solve checks therefore used campaign checkpoints. [Solve ledger](after/solves.json)

## Regression tests and checks

The one existing history test that submitted every coordinate immediately after a wrong guess now advances the clock to each new flash. The existing full-game solution with 300 ms between pins still passes without edits. New tests exercise a missed flash, synchronous failure, bracket and shoulder direction, held and dragged shard resets, mode-specific references and the shipped GLB materials.

- `npm run verify` passed with 1,351 tests. Two unrelated suites timed out under default concurrency on one run. The requested `npx vitest run --testTimeout 180000` rerun passed. The full verify command also passed with six workers.
- `npm run verify:puzzle-models` passed for all six shipped models and the fixture.
- `npm run verify:gpu` passed for all 29 zones.
- `npm run build` passed.

## Replaying the historical probes

The scripts came from `codex/qa-anticheese` at `90cff1c`. Scratch copies used port 5198 for both runs. The fixed run opened the new log, used the same blade direction in both presentations and sent Escape immediately after the substation trip. The original runner waited for a failed board that the host now unmounts immediately. The exact probe changes accompany the report. [Runner patch](after-probes.patch)

With the target revision checked out and its dependencies installed, start `npx vite --port 5198 --strictPort` in a separate terminal. From the worktree root, these commands run the fixed probes into a fresh temporary directory. Chromium must be installed for the repository's Playwright version.

```sh
npm run build
repo_dir="$PWD"
run_dir="$(mktemp -d)"
mkdir -p "$run_dir/scripts" "$run_dir/docs/qa/anticheese"
ln -s "$repo_dir/node_modules" "$run_dir/node_modules"
ln -s "$repo_dir/dist" "$run_dir/dist"
ln -s "$repo_dir/docs/qa/phase5-tier-a" "$run_dir/docs/qa/phase5-tier-a"
git show 90cff1c:docs/qa/anticheese/prototype.css > "$run_dir/docs/qa/anticheese/prototype.css"
for probe in mechanisms puzzles world; do
  git show "90cff1c:scripts/qa-anticheese-$probe.mjs" |
    sed 's/localhost:5192/localhost:5198/g' > "$run_dir/scripts/qa-anticheese-$probe.mjs"
done
cd "$run_dir"
patch -p1 < "$repo_dir/docs/qa/puzzle-rules/after-probes.patch"
node scripts/qa-anticheese-mechanisms.mjs
node scripts/qa-anticheese-puzzles.mjs
node scripts/qa-anticheese-world.mjs
node scripts/qa-anticheese-world.mjs --campaign
```

For the baseline, serve `93d2c40` and omit the patch command. Stop the server on port 5198 when finished.
