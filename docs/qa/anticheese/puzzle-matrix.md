# Puzzle cheese matrix

Each row covers Amateur and Master. “Tries A/M” counts candidate submissions in the varied-input sweep, separately for each difficulty. A pass means the named probe produced no unintended solve or loss. The limits of each probe are given below. The campaign and isolated panel results are identified separately.

| Puzzle | Tries A/M | Bounded guessing | Wrong initial state | Rapid repeat | Alternate input | Mid-solve reset | Close and reopen | DOM answer | Network helper | 3D and panel parity |
|---|---:|---|---|---|---|---|---|---|---|---|
| 01 Victorian fuse box | 12/12 | pass | pass | pass | fail | pass | pass | pass | fail | fail |
| 02 Substation sheave tensioner | 9/0 | pass | pass | pass | not applicable | pass | pass | pass | fail | not applicable |
| 03 Cable car bell rhythm | 12/12 | pass | pass | pass | pass | pass | pass | pass | fail | not applicable |
| 04 1907 dynamo balancer | 12/12 | pass | pass | pass | pass | pass | pass | pass | fail | not applicable |
| 05 Keynote RGB searchlight | 12/12 | pass | pass | pass | pass | pass | pass | pass | fail | not applicable |
| 06 Powerhouse manifold | 12/12 | pass | pass | pass | pass | pass | pass | pass | fail | not applicable |
| 07 Presidio wigwag cipher | 12/12 | pass | pass | pass | pass | pass | pass | pass | pass | not applicable |
| 08 Acoustic rangefinder | 12/12 | pass | pass | pass | pass | pass | pass | pass | pass | not applicable |
| 09 Columbiad sight | 12/12 | pass | pass | pass | pass | pass | pass | pass | pass | not applicable |
| 10 Powder magazine escape | 11/11 | pass | pass | pass | pass | pass | pass | pass | pass | not applicable |
| 11 Camera obscura | 12/12 | fail | pass | pass | pass | pass | pass | pass | pass | not applicable |
| 12 Rotunda resonance | 12/12 | pass | pass | pass | pass | pass | pass | pass | pass | not applicable |
| 13 Assay balance | 12/12 | pass | pass | pass | pass | pass | pass | pass | pass | not applicable |
| 14 Pier 43 rush | 12/12 | pass | pass | pass | pass | pass | pass | pass | fail | not applicable |
| 15 Stained-glass transom | 12/12 | pass | pass | pass | fail | fail | pass | pass | fail | not applicable |
| 16 Gas sconce passage | 12/12 | pass | pass | pass | pass | pass | pass | pass | fail | not applicable |
| 17 Tide sluice wheel | 12/12 | fail | pass | pass | pass | pass | pass | pass | fail | not applicable |
| 18 Golden Gate oracle | 12/12 | pass | pass | pass | pass | pass | pass | pass | fail | not applicable |
| 19 AIS transponder trace | 12/12 | pass | pass | pass | pass | pass | pass | pass | pass | not applicable |
| 20 LiDAR forensics | 12/12 | pass | pass | pass | pass | pass | pass | pass | pass | not applicable |
| 21 Clipper ship safe | 12/12 | pass | pass | pass | pass | pass | pass | pass | pass | fail |
| 22 Foghorn spectrogram | 12/12 | pass | pass | pass | pass | pass | pass | pass | pass | not applicable |
| 23 Tensor firewall | 12/9 | pass | pass | pass | pass | pass | pass | pass | pass | not applicable |
| 24 Bay radar navigation | 12/12 | pass | pass | pass | pass | pass | pass | pass | pass | not applicable |

## How to read the results

- **Guessing.** Up to 12 successive candidates used a different visible control followed by the selected submit or operate control where enabled. Disabled actions, unchanged states and hazards reduce the number of distinct attempts. P02 Master reached Second Chance before the selected clutch accepted a submission. P10 triggered Second Chance in both modes. The raw ledger includes attempt counts, distinct UI states, stopping outcomes and all 48 control names. No exhaustive minimum or finite limit was established for unsolved boards. Separately, P11 awarded a campaign solve in 14 chart guesses after calibration (AC-03), and P17 reported Solved after 23 wheel presses from a fresh board (AC-07). [Panel ledger](panels.json) · [Campaign P11](campaign-puzzles.json) · [P17 counters](sluice.json)
- **Wrong initial state and rapid repeat.** A submit or operate control was tried from the untouched board, then clicked, activated with Enter and tapped up to eight times. None of those single-control loops awarded a solve. P02's clutch was disabled at the start in both modes. Its initial-state and repeat passes mean the guard held. Stepping back during a separately triggered failure is AC-04. Pre-story-prerequisite checks are separately documented, including the P04 era limitation. [Gate results](gates.json) · [Failure timing](mechanisms.json)
- **Alternate input.** Mouse, touch and keyboard are supported ways to operate these puzzles. This column tests whether changing input accidentally earns progress or makes a sampled target unusable. P02's selected clutch allowed no initial activation. P15's required arch was unreachable by touch in landscape (AC-01). P01's panel socket was clipped to a sliver and its center tap timed out (AC-11). No claim is made about physical DualSense handling or every control in a puzzle. [Touch measurements](mechanisms.json)
- **Reset and reopen.** Make a partial input that changes the control fingerprint. Double-click Reset and compare against the starting state. Make another partial input, step back, reopen and compare again. P15 retained its selected shard across reset (AC-09). All 48 reopened with their original control fingerprints. A fingerprint covers observable settings and excludes independent timers and captions. [Fingerprints](panels.json)
- **DOM answer.** In both modes the live panel was checked for explicit answer/solution attributes, nonempty hidden inputs and hidden text labeled as an answer key. Visible narrative clues, Amateur hints and legitimate interactive feedback were excluded. The check does not detect every conceivable encoding. [48 DOM inspections](dom.json)
- **Network helper.** Open each puzzle in a fresh browser page and inspect its normal logic/model response. The named test-solution signature appeared in eleven development responses and a corresponding helper property remained in their built chunks (AC-06). The same modules serve both modes. A pass applies to this signature on the panel path. Release chunks were inspected on disk, and alternate world bundles were outside this network probe. [Response and bundle observations](mechanisms.json)
- **3D and panel parity.** Only P01 and P21 ship world mechanisms. Both were opened, backed out of, reopened and solved through real controls in both views and both modes. All eight earned solves reached the campaign store. P01 reverses the same bracket input (AC-08). P21 omits the log and Amateur conversion table in world view (AC-05). [Campaign comparisons](world.json)

Find reproducible steps, severity and source locations in the [findings](findings.md).
