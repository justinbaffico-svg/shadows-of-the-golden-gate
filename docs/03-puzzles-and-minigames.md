# 03 — Master Puzzle & Mini-Game Design Specifications

True to classic HeR Interactive design (and *Mystery of the Seven Keys*), every puzzle in *Shadows of the Golden Gate* is **diegetic**—embedded directly into antique brass mechanisms, high-voltage electrical panels, kitchen counters, and Civil War armaments.

Every mini-game is engineered from day one for **Tri-Modal Input**:
- **Laptop (Mouse / Keyboard):** Direct click, drag-and-drop, scroll-wheel dial rotation, keyboard shortcuts.
- **Mobile Phone (Touch):** Large touch targets (minimum 44px equivalent), drag-sliders, tap-to-swap tiles, pinch/two-finger inspect.
- **PS5 DualSense Controller:** D-Pad / Left-Stick node snapping (zero pixel-hunting!), `L1/R1` dial rotation, `Cross (X)` grab/toggle, `Circle (O)` back out, plus **Web Gamepad haptic rumble** when tumblers click into place or live wires arc!

---

## Category A: Electrical, Cable Car & Fog Engineering Puzzles (6 Puzzles)

### Puzzle 01 — Victorian Knob-and-Tube Fuse & Knife-Switch Box *(Act I, Hawthorne Cellar)*
* **Narrative Hook:** Power to the servant dumbwaiter and back hall was deliberately cut during the break-in.
* **Mechanic:** A porcelain-and-copper 1890s electrical panel with 6 glass screw-in fuses (10A, 15A, 20A, 30A) and 5 double-throw copper knife switches. Each room's load (printed on a faded cloth wiring tag) draws specific amperage. Routing too much current through a branch blows the fuse; routing the exact balanced load powers both the **Parlor Sconces** and **Dumbwaiter Motor** simultaneously.
* **Amateur vs. Master:** *Amateur* displays live amp-meter readouts on each branch; *Master* requires calculating parallel loads using Ohm's Law notes on Julian's workbench (`I = P / V` at 110V).
* **Controller/Touch UX:** Tap or D-pad between fuse sockets to swap fuses; flick knife switches up/down with a satisfying heavy brass clunk.

### Puzzle 02 — 600V DC Cable Car Substation & Spinning Sheave Tensioner *(Act II, Underground Vault)*
* **Narrative Hook:** A sabotaged substation stalls the Powell-Hyde cable car. Nancy climbs down to restore traction power and spots an illegal wiretap spliced into the conduit.
* **Mechanic:** Two-stage electro-mechanical puzzle:
  1. **Electrical Isolation:** De-energize the live 600V busbar by sequencing 4 interlocked breaker relays in safe order (*Second Chance Hazard: pulling the main disconnect under load triggers a dramatic blue electric arc and "Second Chance" rewind!*).
  2. **Mechanical Cable Tension:** Route the 1.25-inch steel haulage rope across 5 grooved idler pulleys and hydraulic counterweights so tension hits exactly `14,500 lbs` without slipping.
* **Amateur vs. Master:** *Amateur* color-codes safe vs. live busbars; *Master* requires tracing schematic wire numbers (`#402-DC`, `#118-GND`).

### Puzzle 03 — Authentic San Francisco Cable Car Bell Rhythm Challenge *(Act II, Turnaround Kiosk)*
* **Narrative Hook:** Retired mechanic Otis Kowalski won't hand over his substation wrench until he sees if Nancy has "real Gripman rhythm in her wrist."
* **Mechanic:** Acoustic/rhythm memory & call-and-response mini-game modeled on the real San Francisco Cable Car Bell Ringing Contest! Pull the overhead cotton bell cord (quick tap = crisp *ding*, hold-release = double *clang-clang*) to match 4 historic Gripman passing signals (including the famous *"Shave and a Haircut"* harbor signal).
* **Accessibility Option:** Visual brass pendulum waveform ring alongside audio so deaf/hard-of-hearing or muted mobile players can nail every beat visually.

### Puzzle 04 — 1907 Cliff House Edison Bipolar Dynamo Balancer *(Act III Throwback, 1907 Dynamo Room)*
* **Narrative Hook:** Playing as Ada Vance in 1907, storm surges threaten to burn out the Cliff House's early Edison DC generators before she can power the Camera Obscura hoist.
* **Mechanic:** Manage two spinning brass dynamos feeding a marble switchboard. Adjust **field rheostat dials**, **carbon brush commutator angles**, and **steam governor valves** in real time so both analog Weston voltmeters hold steady at `115 Volts` in parallel before throwing the paralleling switch.
* **Amateur vs. Master:** *Amateur* gives wider green target zones on the analog needles; *Master* adds periodic storm load spikes from the arcade lights upstairs.

### Puzzle 05 — 1915-Meets-2026 Keynote RGB Searchlight & Lagoon Sequencer *(Act IV, Palace of Fine Arts)*
* **Narrative Hook:** AI founder Mira Bellamy demands someone calibrate the historic 1915 "Scintillator" color-beam tribute alongside her holographic stage rig on the fog banks behind the Rotunda before keynote rehearsal begins.
* **Mechanic:** Additive light-mixing logic puzzle! Combine overlapping Red, Amber, Emerald, and Cobalt carbon-arc & laser searchlights through rotating glass gobos across 6 columns so each Greco-Roman frieze matches Bernard Maybeck's original 1915 color notes (e.g., *Terra Cotta Dawn*, *Lagoon Violet*, *Gilded Ivory*).

### Puzzle 06 — Alcatraz Three-Phase Powerhouse & Steam Manifold *(Act V, Alcatraz Powerhouse)*
* **Narrative Hook:** The subterranean Citadel lift hasn't had electricity since the penitentiary closed in 1963.
* **Mechanic:** Hybrid pipe-pressure + 3-phase electrical phase-sync puzzle. Route auxiliary diesel-generator current through corroded knife-switches and press the **Synchroscope** button at the exact split-second the rotating phase needle passes `12 o'clock` to energize the buried 1859 Citadel circuit.

---

## Category B: Gold Rush, Civil War Armaments & Historical Ciphers (7 Puzzles)

### Puzzle 07 — 1864 Presidio Signal Corps Wig-Wag & Telegraph Cipher *(Act I, Presidio Archive)*
* **Narrative Hook:** Dr. Tessa Sterling tests Nancy's research chops with damaged Civil War paper telegraph tapes recovered from Point Lobos.
* **Mechanic:** Reassemble torn paper Morse dots/dashes over a lightbox, then translate the letters through a **Union Army Myer Wig-Wag Cipher Disc** (two concentric rotating brass rings). Aligning the key letter found on Eleanor's stolen display plaque reveals the codeword `BASTION-SOUTH-TIER`.

### Puzzle 08 — Golden Gate Foghorn Acoustic Rangefinder *(Act II, Fort Point Roof Tier)*
* **Narrative Hook:** San Francisco's famous foghorns actually each sound a distinct musical pitch and timing interval so ships know where they are in zero-visibility fog!
* **Mechanic:** Standing in swirling fog under the Golden Gate Bridge, listen to (and watch on an antique brass Helmholtz resonator gauge) three distinct foghorn blasts—*South Tower (2s low boom)*, *Mid-Span (double blast)*, and *Lime Point*. Time the delay between seeing the bridge beacon flash and hearing the echo off the masonry fort to triangulate the exact compass bearing on the **10-inch Columbiad Cannon**.

### Puzzle 09 — Civil War Columbiad Cannon Traverse & Elevation Sight *(Act II, Fort Point)*
* **Narrative Hook:** Col. Hawthorne rigged a decommissioned 1861 Columbiad cannon mount as a mechanical pointer to identify which of 200 identical granite stones hides the counterscarp release.
* **Mechanic:** Crank the heavy iron **eccentric wheel gears** along the curved iron traverse track and insert graded wooden **elevation quoins (wedges)** beneath the cannon breech until azimuth (`312° NW`) and elevation (`+7.5°`) match the 1864 ordnance table. Peering through the brass bore-sight highlights one specific carved mason's mark on the courtyard wall!

### Puzzle 10 — Fort Point Powder Magazine Lock-In Escape *(Act II Climax Trap)*
* **Narrative Hook:** Moments after claiming the **Bastion Ring**, an unseen pursuer slams the iron munition grate and wedges the outer bar!
* **Mechanic:** Classic *Nancy Drew* room-escape under pressure! Combine Civil War percussion-cap wire, an iron ramrod, a pulley hook, and counterweight shot canisters through the ventilation embrasure to lift the outer iron drop-bar from the inside.

### Puzzle 11 — 1907 Camera Obscura Seal Rocks Alignment *(Act III Throwback, Cliff House Turret)*
* **Narrative Hook:** In 1907, Ada Vance uses the Cliff House's famous darkened Camera Obscura table to read semaphore lantern flashes sent from a friendly revenue cutter offshore in the storm.
* **Mechanic:** Rotate the overhead turret mirror wheel and focus two brass meniscus lenses until the live projected ocean image sharpens onto a coastal grid stenciled on the round table, plotting 5 coordinates along the Sutro Baths sea-cave wall.

### Puzzle 12 — Whispering Rotunda Acoustic Resonance *(Act IV, Palace of Fine Arts)*
* **Narrative Hook:** The Palace of Fine Arts dome acts as a parabolic acoustic mirror—a sound made at one diagonal pillar focuses cleanly onto its opposite twin 120 feet away.
* **Mechanic:** Place four tuned **1915 brass exposition chimes** onto the eight weeping-maiden colonnade plinths based on sculptural clues (which figures face inward vs. outward). Striking the master chime bounces a harmonic chord across four parabolic paths in sequence, vibrating open the hidden travertine vault latch!

### Puzzle 13 — 1854 Gold Rush Assay Balance & Triad Vault Finale *(Act V Climax, Buried Alcatraz Citadel)*
* **Narrative Hook:** Inside the 1859 brick Citadel, the **Triad of the Gate** rings unlock the outer dial—but opening the inner vault while disarming Hawthorne's tidal flood-trap requires authenticating eight **1854 San Francisco Assay Office octagonal $50 gold slugs** (one of which is a lead-core syndicate counterfeit!).
* **Mechanic:** Two-part grand finale while bay tidewater creeps across the brick floor (*Second Chance timed tension!*):
  1. **Archimedes Specific-Gravity & Balance Scale Puzzle:** Weigh octagonal gold slugs on a precision brass balance beam and measure water displacement in a glass cylinder (pure California electrum/gold vs. tungsten/lead forgery) to slot only the genuine 1854 ingots into the counterweight slots.
  2. **Triad Ring Interlock:** Rotate the **Bastion**, **Sea-Cliff**, and **Sentinel** brass rings simultaneously (turning Ring A turns Ring B at a `2:1` gear ratio!) until the Golden Gate harbor relief forms a continuous unbroken line.

---

## Category C: Bustling City Chores, Silicon Valley AI Tech & Hidden Passages (11 Puzzles)

### Puzzle 14 — Pier 43 Sourdough Chowder & Startup Matcha Rush *(Repeatable Chore — Fisherman's Wharf)*
* **Narrative Hook:** Earn silver quarters (needed for the Penny Arcade & binoculars!) and win Dante's goodwill by covering lunch rush at the Wharf counter—where crusty crab fishermen and hoodie-wearing SF AI founders stand shoulder to shoulder!
* **Mechanic:** Fast-paced, hilarious SF culinary assembly mini-game (in the spirit of *Seven Keys*'s café and *Waverly*'s snack shop!):
  - Hollow & toast sourdough boules, ladle Clam Chowder vs. Cioppino, crack Dungeness crab for old-school dockworkers—while simultaneously whisking *oat-milk ceremonial matcha & nitro cold-brews* per hyper-specific tech-founder tickets (*"Half-sweet single-origin cold brew, sourdough boule extra dark, hold the chives!"*).

### Puzzle 15 — Victorian Stained-Glass Transom Restoration *(Chore — Hawthorne Mansion)*
* **Narrative Hook:** Help Julian Croft reassemble shattered 1886 stained-glass Victorian fanlights to get him out of the parlor.
* **Mechanic:** Tactile copper-foil tangram puzzle over an illuminated glass table. Rotate and snap beveled ruby, amber, and emerald glass shards into lead came channels without two identical colors touching along any border (Four-Color Theorem twist!).

### Puzzle 16 — Wainscoting Gas-Sconce & Dumbwaiter Secret Passage *(Act I/II, Hawthorne Mansion)*
* **Narrative Hook:** Unlock the hidden 19th-century staircase behind Hawthorne House's parlor woodwork.
* **Mechanic:** Set three Victorian brass wall gasoliers to specific valve angles clued by family portraits in the Turret Library, then load exact iron sash-weights into the cellar **dumbwaiter** so it stops halfway between floors—aligning its open pass-through hatch with a secret latch behind the wainscoting!

### Puzzle 17 — Sutro Baths Tide-Table & Sluice Wheel Puzzle *(Act III, Cliff House Ruins)*
* **Narrative Hook:** The basalt sea-cave entrance is submerged unless the ruined tidal basins are drained in the right sequence during ebb tide.
* **Mechanic:** Water-level transfer logic puzzle (classic container-pouring variant!). Turn 4 rusted iron sluice gates connecting upper, middle, and wave-break pools so the cave threshold drops below `1.5 ft` without overflowing the crumbling west seawall.

### Puzzle 18 — Hacked 1907 Cliff House Automaton: *"The Golden Gate Oracle"* *(Act II & III, Wharf Penny Arcade)*
* **Narrative Hook:** The 1907 Cliff House fortune-teller machine eerily follows Nancy with its glass eyes and speaks in Prof. Hawthorne's cloned voice! Inside its mahogany cabinet, Mira Bellamy wired a modern **edge-AI vision & neural riddle lock** *on top of* Ada Vance's 1907 brass clockwork!
* **Mechanic:** Two-era hybrid puzzle:
  1. **2026 Edge-AI Logic Override:** Blind the hidden pinhole camera's facial-recognition trigger using an infrared prism/mirror angle, then defeat the onboard LLM voice-gatekeeper's guardrail riddle by selecting contradictory historical ground-truth tokens that force the microcontroller into `MAINTENANCE BYPASS`.
  2. **1907 Mechanical Cam-Gear Unlock:** Once the modern solenoid releases the cabinet apron, arrange 5 antique brass cam-gears using the exact tooth ratios you set yourself during the **1907 Cliff House Throwback Chapter**—causing the mechanical gypsy to deal out **Artifact #2: The Sea-Cliff Ring**!

### Puzzle 19 — Pier 43 AIS Transponder Spoofing & Bay Chart Trace *(Act III Night Snoop, Wharf Office)*
* **Narrative Hook:** Snoop Dante Castellano's locked chandlery office above the Gold Rush boat-slip trapdoor to test his claim that Castellano boats are being digitally framed.
* **Mechanic:** Cross-reference physical Coast Guard bell-buoy wake logs against GPS/AIS satellite tracks on a backlit San Francisco Bay chart—proving a Castellano boat couldn't physically travel 42 knots across Golden Gate shoals and pinpointing the **rogue SDR radio spoofer** broadcasting from the Marina!

### Puzzle 20 — "Wayfarer" Autonomous Robotaxi 3D LiDAR Point-Cloud Forensics *(Act III Alibi-Breaker)*
* **Narrative Hook:** Because Hawthorne House's electricity was cut at midnight, traditional street security cameras captured nothing but pitch-black San Francisco fog. *However*, a driverless **Wayfarer Autonomous EV** was executing a 3-point turn at the corner of Alamo Square at `00:04:18`—scanning the entire block in **360° 905nm laser LiDAR**!
* **Mechanic:** Interactive 3D point-cloud detective viewer! Rotate, scrub timestamps, filter out fog-droplet scatter noise (`Intensity Threshold` slider), and toggle between blurry RGB dashcam and crisp neon-cyan **3D LiDAR depth geometry** to:
  1. Spot the intruder emerging from Hawthorne House's tradesman alley carrying an octagonal brass case,
  2. Watch them *deliberately drop* the Castellano cufflink by the curb, and
  3. Match the parked getaway SUV's unique rooftop LiDAR silhouette & federal Presidio parking transponder!

### Puzzle 21 — Gold Rush Clipper Ship Safe Combination *(Act III, Wharf Chandlery)*
* **Narrative Hook:** Hidden behind a painting of the 1851 clipper *Flying Cloud* in Dante's office.
* **Mechanic:** Nautical semaphore flag & bell-watch safe lock: convert ship's watch bells (*"Six Bells of the Middle Watch"*, *"Four Bells of the Forenoon"*) into dial rotations (`L-R-L`).

### Puzzle 22 — Pythia AI Deepfake Voice-Clone & Foghorn Spectrogram Analysis *(Act IV Forensics)*
* **Narrative Hook:** Dante's sister swears Prof. Eleanor Hawthorne phoned Pier 43 at 1:30 AM ordering an emergency pickup—at the exact hour Eleanor was unconscious in an ambulance!
* **Mechanic:** Audio forensics workbench! Scrub the voicemail waveform through a **Mel-Spectrogram Analyzer**:
  1. Isolate 3 telltale neural-vocoder phase seams above `8 kHz` proving the voice was generated by **Pythia AI's** acoustic model, and
  2. Boost the background noise floor (`+24 dB` notch filter) to reveal a faint **two-tone Golden Gate foghorn & eucalyptus wind signature** that could *only* have been recorded from **The Presidio Battery Overlook**!

### Puzzle 23 — Pythia AI Compute Terminal & Tensor Routing Firewall *(Act IV Snoop, Palace of Fine Arts)*
* **Narrative Hook:** Crack Mira Bellamy's backstage keynote terminal before she returns from the lagoon stage.
* **Mechanic:** Sleek modern logic-gate & tensor-routing puzzle: route encrypted archive packets through `AND`, `OR`, `XOR`, and `NOT` silicon gates within a move budget to uncover Mira's secret correspondence with **Dr. Tessa Sterling** and the burned 1907 cipher reconstruction.

### Puzzle 24 — Midnight Bay Fog Radar & Buoy Navigation *(Act V Opening, Wharf to Alcatraz)*
* **Narrative Hook:** Pilot a small harbor launch from Pier 43 across treacherous currents to Alcatraz in pea-soup midnight fog without crossing Coast Guard searchlights or autonomous security drones.
* **Mechanic:** Real-time green CRT marine radar screen + brass wheel/throttle helm! Steer between bell buoys using radar sweep pings and tidal drift vectors to slip silently onto Alcatraz's darkened service dock.
