# Puzzle design on a landscape phone

At 844 × 390, the most important difference between the puzzles is whether the player can see the object and operate it at the same time. The glass transom loses part of its arch above the scroll origin. The ship safe shows its instrument before its direction controls. The routing terminal separates each player's action from the resulting trace. The prototype addresses those three distinct problems while retaining the game's glass, brass and phosphor artwork. [Open the interactive comparison](prototype.html)

| Study | Current opening at 844 × 390 | Revised opening at 844 × 390 | Interaction result |
|---|---|---|---|
| P15 stained-glass transom | 20 of 40 mechanism controls visible. Even at the top of the scroll area the center arch cannot be tapped. | 40 of 40. The tray sits alongside the window and the upper arch fits within the working surface. | The previously inaccessible arch accepted a touch. In the isolated panel its top moved from 69 px above the scroll origin to 17 px below it. |
| P21 clipper ship safe | 0 of 4 mechanism controls fully visible. The art establishes the instrument, but the first turn requires scrolling. | 4 of 4. The brass dial, direction controls and seating lever share the first screen. The watch log is available below. | The existing panel remains playable with the prototype applied. This layout study covers the panel. The world view's missing log has its own finding. |
| P23 tensor routing terminal | 0 of 8 controls fully visible. The player sees the display before finding how to change a packet. | 7 of 8. All five packet controls share the first screen with the trace. The lower reboot action still requires scrolling. | Each packet has an adjacent control. The maintenance card remains available below the work surface. |

## Orientation behavior

Landscape is the primary mobile play orientation. The game already displays a rotate hint in a portrait HUD up to 640 px wide. The prototype uses the actual viewport ratio, so a tall split-screen window and a vertical phone receive the same **“Please rotate your device for the full puzzle view”** message. The player can dismiss it and continue. Turning horizontal clears it automatically. Rotating back makes the suggestion available again. Desktop and phone portrait captures accompany the landscape measurements. The device checks use Chromium touch emulation. [Baseline measurements](baseline-layout.json) · [Revised measurements](revised-layout.json) · [Existing HUD observations](campaign.json)

## Review of all 24 openings

The counts below are mechanism buttons completely inside the first landscape work surface before scrolling. Decorative artwork and standard HUD buttons are excluded. Counts measure reach on entry. They do not measure legibility, physical target size or the ability to solve. [Landscape contact sheet](baseline-landscape.jpg) · [Desktop contact sheet](baseline-desktop.jpg) · [Portrait contact sheet](baseline-phone.jpg)

| Puzzle | Visible | Design observation |
|---|---:|---|
| 01 Victorian fuse box | 8/11 | The switch bank reads as a single instrument. Keep the top sockets inside the scrollable work surface. |
| 02 Substation tensioner | 6/11 | The electrical board gives the switches a physical context. Keep the main relay and its current state together. |
| 03 Cable car bell | 1/2 | The cord is identifiable. Both listening and striking should remain in view for a rhythm task. |
| 04 Dynamo balancer | 8/8 | The full control set fits. Preserve the relationship between readings and adjustments. |
| 05 RGB searchlight | 4/4 | Color and lamp controls fit the first screen together. |
| 06 Powerhouse manifold | 10/10 | The instrument bank keeps the available adjustments in view. |
| 07 Wigwag cipher | 0/6 | Place the first signal control beside its readout so the player can consult both. |
| 08 Acoustic rangefinder | 0/5 | Keep a listening control beside the range display. |
| 09 Columbiad sight | 0/4 | Give the sight picture and the first adjustment priority over a full-width instruction block. |
| 10 Magazine escape | 0/7 | Surface the first physical control with the escape apparatus, especially under time pressure. |
| 11 Camera obscura | 0/9 | Put the plotted image and coordinate choices in one view to support reading the flashes. |
| 12 Rotunda resonance | 0/13 | Group the acoustic controls with their instruments so feedback stays visible. |
| 13 Assay balance | 0/16 | Present the weighing controls alongside the balance to preserve the visual comparison. |
| 14 Pier 43 rush | 15/18 | Most actions fit. Preserve the order, tray and service relationship when compacting the remaining controls. |
| 15 Stained-glass transom | 20/40 | The stained glass gives the object a strong identity. The side-by-side tray study recovers the missing arch. |
| 16 Gas sconce passage | 8/10 | The physical sconce reads clearly. Keep its two lowest controls close to the device. |
| 17 Tide sluice wheel | 4/4 | All four wheels fit. The visual design can emphasize what each turn did to the cave threshold. |
| 18 Golden Gate oracle | 2/2 | Both actions fit. Keep the response text near the input as it changes. |
| 19 Transponder trace | 0/22 | The trace should share its opening view with the first channel-selection control. |
| 20 LiDAR forensics | 0/16 | Pair point-cloud evidence with the control that changes its interpretation. |
| 21 Clipper ship safe | 0/4 | The original dial establishes scale and direction. The study keeps it large and moves its lever alongside it. |
| 22 Foghorn spectrogram | 0/18 | Fit the first matching control adjacent to the visible trace. |
| 23 Tensor firewall | 0/8 | The study brings packet switches alongside the trace so each action has a visible result. |
| 24 Bay radar | 0/7 | Keep heading controls with the radar sweep before showing the longer reference material. |

## Opening the studies

Open [prototype.html](prototype.html) directly to compare all six landscape and portrait before/after pairs offline. Select an instrument and an orientation. For a playable study, run `npx vite --port 5192 --strictPort` in this worktree, open the [local comparison](http://localhost:5192/docs/qa/anticheese/prototype.html), and choose **Play prototype**. Those studies attach QA styles to the regular mechanism preview. The game's production UI has not been edited.
