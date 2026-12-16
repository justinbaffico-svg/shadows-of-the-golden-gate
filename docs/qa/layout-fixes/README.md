# Layout and touch verification

Baseline `93d2c40` and updated `codex/fix-layout`. Captures use Chromium at the stated CSS viewport dimensions. Phone runs use touch emulation. Puzzle stills are from the mechanism preview with its dev toolbar and dev-only buttons hidden to match the campaign panel's footprint. HUD stills are from disposable campaign checkpoints.

| Viewport | HUD | P01 to P08 | P09 to P16 | P17 to P24 |
|---|---|---|---|---|
| 390 × 844 | [HUD](phone-hud.webp) | [Panels](phone-puzzles-01-08.webp) | [Panels](phone-puzzles-09-16.webp) | [Panels](phone-puzzles-17-24.webp) |
| 844 × 390 | [HUD](landscape-hud.webp) | [Panels](landscape-puzzles-01-08.webp) | [Panels](landscape-puzzles-09-16.webp) | [Panels](landscape-puzzles-17-24.webp) |
| 1280 × 800 | [HUD](desktop-hud.webp) | [Panels](desktop-puzzles-01-08.webp) | [Panels](desktop-puzzles-09-16.webp) | [Panels](desktop-puzzles-17-24.webp) |

| Finding | Change | Proof |
|---|---|---|
| QA-02 | The five fuse-box switches stay in their grid columns. The drawn blades fill the same vertical space as their tap regions. | All five switch centerline taps, at the upper or lower quarter as appropriate, went to the intended switch. P01 solved in nine mechanism taps at each phone size. |
| QA-04 | The advisory clears while dialogue is open. | At 390 × 844, Continue and Step back were unobstructed. A touch on Step back closed the dialogue. |
| QA-05 | The transom artwork and its clipped polygons scale together. The tray gives each tile a 44 px minimum. | At 390 × 844, sub-44 px control boxes dropped from 18 to zero. All 40 window and tray boxes met the minimum in both orientations. |
| QA-06 | The notebook renders the existing document body as formatted text. | The summons letter rendered two headings, six paragraphs, twelve strong spans, and three italic spans with no raw paired asterisks. |
| QA-07 | The portrait location plaque takes a full row above the tools and can wrap. | At 390 × 844, the parlor title and time each fit within their 332 px text box. All five tools remained visible. |
| QA-08 | The world strip puts the readout hint and maker plate in a wrapping row below the title. | At 1280 × 800 the hint widened from 140 px to its full 372 px, and the plate widened from 256 px to its full 259 px. [Strip detail](desktop-world-strip-detail.webp) |
| QA-09 | Short stages include the top of their work surface and scroll to lower controls. | Rotating the open campaign P01 and P15 panels exposed their upper targets. A staged P16 campaign panel exposed its first weight 40 px below the origin. All five weights were tapped in both orientations in the preview. |
| AC-01 | The landscape glazier's tray sits alongside the window. | P15 exposes 40 of 40 opening controls at 844 × 390, up from 20. In the rotated campaign panel, the crown bevel starts 29 px below the stage origin and accepts its center tap. P15 solved by touch in both orientations. |
| AC-10 | History and technology rigs place instructions and mechanism controls across columns on short screens. | P07 to P13 and P19 to P24 each show 2 to 12 complete controls on entry at 844 × 390 in the Master sweep. All thirteen started at zero. |
| AC-11 | P01's riser sockets stay below the stage origin at the top of the scroll. | In the rotated campaign panel, Riser A starts 28 px below that origin. Its center tap selected the fuse. |

## Checks

- [Measurements](measurements.json) include the opening control counts, touch target audits, rotated campaign probes and HUD comparisons.
- `qa-anticheese-design.mjs` captured and measured all 24 openings in four viewports, using its baseline argument to measure the shipped styles without prototype overrides. Desktop stage scroll dimensions were unchanged across all 24 puzzles in both difficulties at 1280 × 800.
- `qa-anticheese-dom.mjs` checked 48 sessions and found zero concealed answer markers in the rendered DOM.
- `qa-anticheese-puzzles.mjs` completed 48 sessions with zero incomplete runs.
- The branch scripts from `codex/qa-anticheese` were copied to a scratch directory and pointed at port 5197 for these runs.
- The opening target scan covered 24 puzzles in each phone orientation and difficulty. Every measured opening control met 44 × 44 px, and every enabled opening control had a usable point after scrolling.
- Touch solves used Chromium touch events on the full preview and included a touchscreen swipe on each scrollable stage. Physical phones were outside this run.
- `npm run verify`, `npm run build`, and `npm run verify:gpu` passed. After a busy run hit the default timeout, `npx vitest run --testTimeout 180000` passed all 1,339 tests, and a subsequent default verification passed.
