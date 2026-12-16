# C4 integration

- `after/<levelId>/`: the 231 stills (29 zones x 8, 7 for 7c) and a contact sheet per zone, Laptop tier, shot with `node scripts/qa-geometry-captures.mjs --url http://localhost:5231 --out docs/qa/geometry-fix/c4/after --jobs 3` after the C4 rebuild (Hawthorne and Cliff House 1907 re-shot once more after their last fixes).
- `json/`: per-level check output (`check_level.py --warnings-json`) and `d1-after.json` (`qa-still-metrics.mjs --json`).
- `warnings-after.md`: before and after warning counts, the checks switched to errors, and what still warns.
