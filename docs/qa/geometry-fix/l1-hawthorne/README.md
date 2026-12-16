# L1 Hawthorne House look slice (docs/11 B8 items 2 to 7)

| Folder | Content |
| --- | --- |
| `before/level_1_hawthorne_house/` | 40 audit-camera stills of the five zones on `main` (kit v5 rebuild). `1a-01-wide` and `1b-01-wide` failed there (dev server was still optimising); use `docs/qa/geometry-audit/level_1_hawthorne_house/` for those two |
| `after/level_1_hawthorne_house/` | the same 40 cameras after the slice, plus a contact sheet per zone |
| `after-extra/` | `capture.mjs` street views; only `x01-far-houses-day` finished (the machine was saturated), re-run the script for the rest |

Night dark fraction, before to after (D1 targets: <= 0.25 enclosed, <= 0.40 outdoors; zone 1a is both street and parlor, held to 0.25):

| Zone | 07-wide-night | 08-sight-a-night |
| --- | --- | --- |
| 1a parlor | 0.28 to 0.10 | 0.30 to 0.22 |
| 1b library | 0.23 to 0.07 | 0.20 to 0.09 |
| 1c bedroom | 0.14 to 0.04 | 0.18 to 0.06 |
| 1d cellar | 0.07 to 0.04 | 0.26 to 0.25 |
| 1e hidden stair | 0.22 to 0.17 | 0.14 to 0.08 |

Cost notes: `zone_1c` stays at 64 Mobile draws in `verify:levels`; Mobile triangles in `check_level.py` are 61,996 of 62,000 (the lamp bake coarsens to fit). Everything added indoors is Laptop and Ultra only.
