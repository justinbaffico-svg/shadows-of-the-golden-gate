# 02 — Iconic San Francisco Locations, Room Breakdown & Hidden Passageways

To deliver a true 3.5–5+ hour *Nancy Drew* adventure, the game uses an **Illustrated Vintage Cable Car & Bay Transit Map** linking **7 Iconic San Francisco Landmarks** plus **1 Playable 1907 Throwback Landmark**—totaling **28 interconnected 3D rooms and outdoor courtyards**.

---

## 1. Transit, Day/Night Cycle & "Karl the Fog" Atmosphere

### Cable Car, Autonomous Robotaxi & Ferry Map
- Stepping out the front stoop of **Hawthorne House** (or clicking the **Transit Pass** in the HUD) opens an illustrated map of San Francisco blending 19th-century charm with modern "Cerebral Valley" tech.
- **Dual SF Transit Vibe:**
  - **1873 Powell-Hyde Cable Car:** Clanging brass bells, wooden benches, and humming underground haulage ropes down to Fisherman's Wharf.
  - **"Wayfarer" Autonomous Robotaxi (Waymo Homage):** Silent white driverless EVs with spinning roof LiDAR domes gliding through foggy Alamo Square, Lands End, and the Marina—complete with an interactive backseat passenger tablet where Nancy eventually accesses **3D LiDAR fleet incident point-clouds**!
- **Day vs. Night Shifts:** Using the antique brass alarm clock in the Victorian Guest Bedroom switches between **Foggy Day** (museums/wharf shops open, suspects at their daytime posts) and **Gaslit/Neon Night** (thick rolling fog, Pythia AI's Palace of Fine Arts Keynote lit up, prime snooping & covert boat runs).

```mermaid
flowchart LR
    Vic["1. Hawthorne Victorian (Base)"]
    Pres["2. The Presidio"]
    Wharf["3. Fisherman's Wharf & Hacked Arcade"]
    Sub["3B. Underground Cable Substation"]
    Fort["4. Fort Point (Under Golden Gate)"]
    CliffNow["5A. Cliff House & Sutro Ruins (Present)"]
    Cliff1907["5B. 1907 Victorian Cliff House (Throwback)"]
    Palace["6. Palace of Fine Arts (Pythia AI Dome)"]
    Alc["7. Alcatraz & 1859 Buried Citadel"]

    Vic <-->|"Powell-Hyde Cable Car"| Wharf
    Vic <-->|"Wayfarer Autonomous EV"| Pres
    Wharf <-->|"Hatch"| Sub
    Pres <-->|"Coastal Trail"| Fort
    Vic <-->|"Wayfarer Autonomous EV"| CliffNow
    CliffNow -.->|"1907 Stereoscope Flashback"| Cliff1907
    Pres <-->|"Marina Walk / EV"| Palace
    Wharf ==>|"Act V Midnight Boat"| Alc
```

---

## 2. Detailed Location & Room Catalog (28 Zones)

Each zone is built as a **single unified 3D scene** supporting both **Classic Point-and-Click Camera Nodes** (~5–9 curated viewpoints per zone) and **3D Free-Roam Walkable NavMeshes**.

### Location 1: Hawthorne House — *1886 "Painted Lady" Victorian (Alamo Square)*
*Atmosphere: Warm redwood wainscoting, stained-glass bay windows, ticking grandfather clock, rain/fog tapping against turret glass, creaking floorboards.*
1. **Zone 1A — Eastlake Parlor & Entry Hall:** Ornate fireplace mantel, smashed Civil War display case, grand staircase, Julian Croft's restoration workbench, and a suspiciously drafty pocket door.
2. **Zone 1B — Turret Library & Bay Observatory:** Octagonal window overlooking SF's skyline through the fog, rotary/vintage desk lamp, Prof. Hawthorne's locked rolltop desk, and family portrait gallery.
3. **Zone 1C — Sleuth's Guest Bedroom:** Four-poster bed, **Day/Night Alarm Clock**, Detective Trunk, and window latch overlooking the Victorian side-alley.
4. **Zone 1D — Cellar Workshop & Knob-and-Tube Fuse Room:** Brick seismic foundation, antique porcelain knife-switch electrical panel, stained-glass sorting table, and dumbwaiter pulley housing.
5. **Zone 1E — [HIDDEN PASSAGEWAY] The 1886 Servant & Smuggler Staircase:** Unlocked by aligning three brass gas-sconce valves in the parlor + dumbwaiter counterweight; spirals tightly behind the walls between the Cellar, Eleanor's secret study niche, and Julian's locked blueprint closet!

---

### Location 2: The Presidio — *Military Archives & Coastal Battery*
*Atmosphere: Red-brick 1860s Montgomery Barracks styling, eucalyptus groves dripping with coastal mist, brass military instruments, framed Gold Rush maps.*
6. **Zone 2A — Golden Gate Military Archive & Reading Room:** Dr. Tessa Sterling's mahogany desk, Signal Corps telegraph exhibit, locked ordnance drawers, and 1864 harbor defense relief table.
7. **Zone 2B — Concrete Coastal Battery Overlook (Battery Godfrey/Chamberlin Style):** Windswept concrete gun pit overlooking the Golden Gate narrows, disappeared-carriage mounting bolts, and an encrypted US Army azimuth plaque.
8. **Zone 2C — [HIDDEN PASSAGEWAY] Signal Corps Plotting Bunker:** Steel blast door hidden behind a sliding map rack in the battery tunnel; houses vintage radio/electrical relay equipment and stolen archive crates.

---

### Location 3: Fisherman's Wharf & Cable Car Turnaround
*Atmosphere: Bustling, lively waterfront! Barking sea lions in the distance, steaming sourdough chowder cauldrons, neon wharf signs glowing through dusk fog, clanging cable car bells.*
9. **Zone 3A — Wooden Cable Car Turnaround & Gripman Kiosk:** Iconic wooden turntable above Aquatic Park, Otis Kowalski's tool bench, grip-lever trainer rig, and locked iron manhole hatch.
10. **Zone 3B — Pier 43 Boardwalk, Chowder & Startup Cold-Brew Stand:** Steaming clam chowder bread-bowl & oat-matcha counter (where salty crab fishermen and hoodie-wearing SF startup founders wait side by side!), souvenir rack (*Coco Fog Crisp Bars!*), harbor telescope, and Dante Castellano's charter booth.
11. **Zone 3C — Wharf Penny Arcade (Hacked Cliff House Carnival Collection):** Magical, eerie hall of clanking 1900s coin-operated automatons relocated from the historic Cliff House—except someone has secretly retrofitted several machines (including Ada Vance's 1907 *"Golden Gate Oracle"*) with **pinhole computer-vision cameras, edge-AI neural boards, and voice-cloned speakers** hidden behind painted Victorian glass!
12. **Zone 3D — Castellano Maritime Chandlery Office:** Brass ship telegraphs, nautical charts, VHF marine radio, locked wall safe behind a painting of an 1850s clipper ship.
13. **Zone 3E — [HIDDEN PASSAGEWAY] Underground Cable Sheave Vault & Gold Rush Tidal Slip:** Accessed via the turnaround substation hatch *and* connected to a **hidden "Shanghaiing" trapdoor** beneath a coiled anchor rope in Dante's Pier 43 office! Giant spinning 12-foot cable sheaves, 600V DC busbars, and a secret rowboat mooring under the pier pilings.

---

### Location 4: Fort Point — *Beneath the Golden Gate Bridge*
*Atmosphere: Towering overhead steel girders of the Golden Gate Bridge vibrating in the wind, echoing red-brick Civil War arches, crashing Pacific surf, booming two-tone foghorns.*
14. **Zone 4A — Fort Point Courtyard & Sally Port:** Massive iron-studded oak gates, stacked cannonballs, lighthouse keeper's plaque, and spiral granite stairwells.
15. **Zone 4B — Casemate Tier II & Powder Magazine:** Vaulted brick arches, damp saltpetre walls, Civil War cartridge benches, and a heavy iron-grated munition chamber (site of the Act II lock-in trap!).
16. **Zone 4C — Barbette Roof Tier & Columbiad Cannon Mount:** Directly underneath the belly of the Golden Gate Bridge! Features a restored **10-inch Civil War Columbiad cannon** on rotating iron traverse rails with elevation gears and brass sights.
17. **Zone 4D — [HIDDEN PASSAGEWAY] Sea-Wall Counterscarp Gallery:** Narrow 1858 brick drainage & mining gallery behind a movable granite ashlar block, accessible only when the cannon sight & foghorn acoustic resonance reveal the latch.

---

### Location 5A: The Cliff House & Sutro Baths Ruins *(Present Day)*
*Atmosphere: Dramatic crashing waves on Seal Rocks, salt spray, concrete terraces, flooded rectangular tidal pools of Sutro Baths, dark rock-cut sea tunnels.*
18. **Zone 5A-1 — Lands End Observation Terrace & Cliffside Facade:** Historic plaques showing the multiple Cliff Houses through time, coin binocular post, and staircase descending to the ruins.
19. **Zone 5A-2 — Sutro Baths Ruins & Tidal Sluice Pools:** Mossy concrete walls open to the sky, shifting Pacific swells feeding geometric pools with rusted iron sluice wheels.
20. **Zone 5A-3 — [HIDDEN PASSAGEWAY] Point Lobos Basalt Sea-Cave:** Natural wave-carved tunnel bored straight through the headland in 1896; contains carved Victorian survey marks and Ada Vance's sealed copper stereoscope chest.

---

### Location 5B: **THROWBACK CHAPTER** — *The 1907 Victorian Gingerbread Cliff House*
*Atmosphere: Warm sepia-amber gasoliers clashing with crackling blue-white early Edison arc lamps, velvet draperies, thunderstorms rattling stained glass 200 feet above the foaming Pacific!*
21. **Zone 5B-1 — 1907 Grand Ocean Parlor & Arcade Promenade:** Ornate Victorian woodwork under renovation scaffolding, brass cash registers, and the gleaming original *"Golden Gate Oracle"* fortune-teller automaton before it is crated up.
22. **Zone 5B-2 — Eighth-Story Turret Camera Obscura:** Darkened circular optical chamber where a roof periscope projects a live, moving image of Seal Rocks and passing ships onto a concave white table!
23. **Zone 5B-3 — 1907 Cliffside Edison Dynamo & Pneumatics Room:** Marble switchboard panels with copper knife switches, spinning brass flywheels, analog voltmeters, pneumatic message tubes, and an emergency stone stair down to the Sutro sea-cave!

---

### Location 6: Palace of Fine Arts *(Marina District — Pythia AI Night Keynote)*
*Atmosphere: Breathtaking golden 1915 floodlights clashing with sleek cyan LiDAR projection beams across the mirror-calm lagoon, towering Corinthian columns, classical weeping maidens, ambient synth-meets-cello score.*
24. **Zone 6A — Lagoon Walkway & Pythia AI Innovation Pavilion:** Mira Bellamy's Silicon Valley keynote stage, holographic 3D point-cloud displays of 1906 San Francisco, ceremonial matcha bar, RGB searchlight console, and Mira's encrypted compute terminal.
25. **Zone 6B — The Great Whispering Rotunda:** Soaring octagonal Greco-Roman dome with extraordinary acoustic properties—standing at one pedestal lets you hear whispers from across the diagonal arch!
26. **Zone 6C — [HIDDEN PASSAGEWAY] 1915 Exposition Sub-Plinth Chamber:** Beneath one of the giant monumental urn pedestals slides open a forgotten 1915 World's Fair electrical transformer & time-capsule vault wired by Ada Vance herself.

---

### Location 7: Alcatraz Island — *The Rock & The Buried 1859 Brick Citadel (Act V Finale)*
*Atmosphere: Eerie searchlight sweeping across dense midnight bay fog, clanging steel cell doors, dripping brick dungeons older than the prison itself.*
27. **Zone 7A — Alcatraz Boat Dock & Coastal Powerhouse:** Rusting industrial brick powerhouse, three-phase electrical switchgear, steam pressure gauges, and cliffside guard walk.
28. **Zone 7B — Main Cellhouse ("Broadway") & [HIDDEN PASSAGEWAY] Floor Hatch:** Iconic 3-tier concrete cellblock, deserted at midnight—until Nancy unlocks the historic **iron floor grating directly in the center of Broadway** leading *down* into the older fortress below.
29. **Zone 7C — The 1859 Civil War Brick Citadel & Triad Treasury Vault:** Real-history brick casemate arches, dry moat, iron gunports, flooded tidal cistern, and Col. Silas Hawthorne's monumental **1864 Brass-and-Iron Columbiad Treasury Door**!
