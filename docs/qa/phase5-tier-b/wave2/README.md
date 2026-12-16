# Wave 2 in-world puzzle QA

All four devices completed on Amateur and Master in Chromium through canvas mouse clicks, 390 × 844 touch taps, and the game's standard-gamepad polling path with D-pad, Cross, L1 and R1. All eight flat-panel solves also completed. The controller and touchscreen were emulated. The harness supplies each room's story prerequisites, opens the device through its hotspot and runs the live reducer on its real clock. After each solve it checks the completed story node, flags, item grants and consumption.

| Device | Visible GLB triangles on Mobile / Laptop / Ultra | Visible GLB draw calls | Smallest phone target |
|---|---:|---:|---:|
| 02 Sheave tensioner | 4,342 on each | 15 | 51.7 px |
| 04 Dynamo balancer | 5,708 on each | 13 | 51.5 px |
| 06 Powerhouse manifold | 5,510 on each | 18 | 51.3 px |
| 17 Tide sluice | 1,972 on each | 10 | 63.5 px |

| Device | Laptop sequence | Mobile sequence |
|---|---|---|
| Sheave | [Room](p02-laptop-room.jpg) · [Push](p02-laptop-push.jpg) · [Idle](p02-laptop-idle.jpg) · [Mid](p02-laptop-mid.jpg) · [Solved](p02-laptop-solved.jpg) | [Room](p02-mobile-room.jpg) · [Push](p02-mobile-push.jpg) · [Idle](p02-mobile-idle.jpg) · [Mid](p02-mobile-mid.jpg) · [Solved](p02-mobile-solved.jpg) |
| Dynamo | [Room](p04-laptop-room.jpg) · [Push](p04-laptop-push.jpg) · [Idle](p04-laptop-idle.jpg) · [Mid](p04-laptop-mid.jpg) · [Solved](p04-laptop-solved.jpg) | [Room](p04-mobile-room.jpg) · [Push](p04-mobile-push.jpg) · [Idle](p04-mobile-idle.jpg) · [Mid](p04-mobile-mid.jpg) · [Solved](p04-mobile-solved.jpg) |
| Powerhouse | [Room](p06-laptop-room.jpg) · [Push](p06-laptop-push.jpg) · [Idle](p06-laptop-idle.jpg) · [Mid](p06-laptop-mid.jpg) · [Solved](p06-laptop-solved.jpg) | [Room](p06-mobile-room.jpg) · [Push](p06-mobile-push.jpg) · [Idle](p06-mobile-idle.jpg) · [Mid](p06-mobile-mid.jpg) · [Solved](p06-mobile-solved.jpg) |
| Sluice | [Room](p17-laptop-room.jpg) · [Push](p17-laptop-push.jpg) · [Idle](p17-laptop-idle.jpg) · [Mid](p17-laptop-mid.jpg) · [Solved](p17-laptop-solved.jpg) | [Room](p17-mobile-room.jpg) · [Push](p17-mobile-push.jpg) · [Idle](p17-mobile-idle.jpg) · [Mid](p17-mobile-mid.jpg) · [Solved](p17-mobile-solved.jpg) |

The triangle counts include all visible model parts, even lamps that switch off. Including hidden pick boxes, the four complete files respectively contain 4,474, 5,804, 5,630 and 2,020 triangles. The sheave also builds its rope at runtime. The four Sutro pool surfaces use the existing water material at heights set by the reducer. A fifth, noninteractive basin stays flooded.

## In-room measurements

The two draw columns show the **additional visible draw calls at the idle puzzle framing**. The comparison uses two adjacent frames at the same camera position, first with the mechanism mounted, then with its stand-in restored and the hero geometry hidden. The total triangles include the visible room. Culling, sparks, switches, focus rings and camera direction affect actual draws.

| Room | Mobile draws added | Laptop draws added | Mobile total triangles | Laptop total triangles |
|---|---:|---:|---:|---:|
| Cable sheave vault | +15 | +15 | 61,621 | 101,043 |
| 1907 dynamo cellar | +14 | +12 | 39,002 | 64,386 |
| 1907 camera obscura receiver | +13 | +13 | 53,448 | 100,826 |
| Alcatraz powerhouse | +15 | +15 | 66,037 | 101,411 |
| Cellhouse utility relay | +14 | +14 | 61,716 | 100,160 |
| Sutro Baths | +10 | +10 | 62,369 | 151,037 |
| Basalt sea cave | +10 | +12 | 8,020 | 14,504 |

## Rules and captures

- The reducer resolves two input distinctions. A tap on a bare Gate IV fits the wheel. A directional crank tries to turn the gate. The sheave main can still arc under load, including in its different position on Master.
- The dynamo and powerhouse use the panel clock. The powerhouse needle snaps to its true phase so animation easing cannot misrepresent the timing window.
- The alternate hotspots operate the same devices from a pneumatic receiver, utility relay and drain crank. Each has a separate hideable stand-in. The remote sluice and baths share a bank of float gauges. The existing full-size basins provide the changing water in the level.
- The room, push, idle, mid and solved JPEGs use the filenames `pNN-TIER-STAGE.jpg`. The game retains its default Mobile panel and Laptop world settings. The touch runs explicitly select world view.

With Vite running on port 5193, run `node scripts/qa-wave2.mjs all all amateur` and then `node scripts/qa-wave2.mjs all all master`. Set `MEASURE=1` to print the same-camera comparison or `MEASURE=only NO_STILLS=1` to measure without solving or replacing the images. Set `ANCHOR` to a secondary hotspot ID and pass its puzzle number to check the alternate room.
