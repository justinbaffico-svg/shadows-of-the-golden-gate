# 04 — Interactive Script Architecture & Playable Sample Scenes

A full 3.5–5+ hour *Nancy Drew* game contains roughly **500–700 interactive dialogue nodes**, **25+ readable in-world documents** (Victorian letters, 1864 ordnance logs, 1907 engineering diaries, modern syndicate emails), **80+ environmental inspection barks**, and **context-aware Phone Lifeline scripts**.

To keep a script of this scale clean, sharable, and dynamically tied to `config/characters.json`, we organize scripts into modular scene files (`src/data/scripts/act1/`, `act2/`, etc.) using template tokens like `{{protagonist.firstName}}` and state flags (`has_cufflink`, `saw_wiretap`, `finished_1907_throwback`).

---

## 1. Script Engine Rules (Authentic HeR Interactive Feel)

1. **Clue-Gated Confrontations:** You never accuse a suspect out of nowhere. Finding a physical clue (e.g., Julian's pawn receipt or Dante's harbor log) unlocks a new pointed dialogue branch next time you talk to them.
2. **No Dead-End Conversations:** Suspects always have a polite sign-off line (*"I'll let you get back to your blueprints."* / *"Stay out of the fog, detective."*) so the player can leave anytime.
3. **Smart Phone Hints (Amateur vs. Master):**
   - On **Amateur Sleuth**, calling `{{phoneFriends.bestFriends.duoLabel}}` checks your active bottleneck flag and offers a 3-tier progressive nudge (1st call = subtle reminder, 2nd call = clearer pointer).
   - On **Master Sleuth**, phone friends still share full story banter, legal/historical lore lookups, and character comedy—just without spoiling puzzle mechanics!
4. **Signature Sleuth Monologues:** Clicking objects triggers short spoken observations (*"It's locked."*, *"Wait—someone filed the serial number off this brass mount..."*, *"Smells like salt water and machine oil."*).

---

## 2. Sample Script Scene 1 — Opening Desk Intro & Arrival at Hawthorne House (Act I)

### [CINEMATIC OPENING — SLEUTH'S CASE DESK -> FOGGY SAN FRANCISCO MONTAGE]

> **{{protagonist.firstName}} (V.O.):**
> *"Dear {{protagonist.firstName}},*
> *If you're reading this on the flight west, thank goodness you came. For forty years I thought my great-grandfather Silas Hawthorne's 'Triad of the Gate' was nothing more than family folklore—until we opened the parlor wall during seismic retrofitting last Tuesday.*
> *Keep your wits about you at Hawthorne House. San Francisco's fog hides a lot more than the Golden Gate."*

*(Camera glides past an iconic row of Alamo Square Painted Ladies shrouded in drifting twilight fog, stopping before the wrought-iron gate of #714 Hawthorne House. Inside the Eastlake Parlor, shattered beveled glass glitters beside an empty velvet mount.)*

### [INTERACTIVE DIALOGUE — MEETING JULIAN CROFT (Zone 1A: Parlor)]

*(Julian Croft kneels beside an ornate redwood pocket door, adjusting a brass spirit level. He startles as floorboards creak.)*

**JULIAN CROFT:**
Whoa—careful where you step! That's 1886 heart-pine parquet, not a bowling alley, and half the threshold nails are still loose. You must be Professor Hawthorne's—"research assistant"?

* **[Choice A] *"I'm {{protagonist.fullName}}. Eleanor asked me to look into last night's break-in."***
  * **JULIAN:** Keep your voice down! If the preservation board hears the word *break-in*, they'll freeze my restoration permit until next decade. Besides, the police already dusted everything, tracked mud across my freshly oiled dado rail, and left.
* **[Choice B] *"Actually, I'm investigating what was stolen from that display case."***
  * **JULIAN:** Then you're twelve hours late. Whoever smashed that case knew exactly which latch to pry—and didn't touch a single Tiffany sconce on the wall.

*(Hub Questions Unlocked:)*

* **[1] *"Walk me through what happened last night."***
  * **JULIAN:** I locked the parlor at ten, went down to my drafting table in the carriage annex, and put headphones on while sanding transom frames. Around midnight, the house power blinked out. Next thing I knew, Eleanor called out from the back landing—she'd tripped in the dark chasing whoever bolted out the tradesman's alley.
  * **{{protagonist.firstName}}:** The power blinked out right before the alarm should have tripped?
  * **JULIAN:** *(shifts uncomfortably)* Have you *seen* the cellar fuse panel? Half this house still runs on cloth-wrapped knob-and-tube wiring installed before the 1906 earthquake. If you sneeze near the toaster, a fuse blows.

* **[2] *(Requires Flag: `found_trident_cufflink`)* *"Did Eleanor have any visitors wearing silver sea-serpent cufflinks?"***
  * **JULIAN:** *(squints at the cufflink)* Hold on. That's not a sea serpent—that's the twin-trident crest of **Castellano Bay Shipping** down at Fisherman's Wharf.
  * **{{protagonist.firstName}}:** You recognize it?
  * **JULIAN:** Everyone in San Francisco recognizes that name. Half the city says the Castellanos ran rum and stolen cargo through Wharf tunnels for seventy years; the other half buys crab chowder from them on Pier 43. Dante Castellano was right here on Eleanor's porch three days ago arguing about an old harbor chart.

* **[3] *"Mind if I check the cellar electrical panel myself?"***
  * **JULIAN:** Normally I'd say over my dead body. *However*—my stained-glass supplier dumped twenty unsorted ruby and amber transom shards on the cellar bench, and if that fanlight isn't leaded by morning, Eleanor's insurance adjuster will have my head. Tell you what: piece that transom frame together without botching the color pattern, and you can poke around the fuse box all night. Deal?
  * *(Unlocks Chore: **Puzzle 15 — Stained-Glass Transom** & Access to **Zone 1D**)*

* **[4] *"I'll let you get back to your woodwork."***
  * **JULIAN:** Don't lean on the pocket doors!

---

## 3. Sample Script Scene 2 — Phone Lifeline Call (Dad & Best Friends)

### [CELL PHONE CALL — {{phoneFriends.bestFriends.duoLabel}}]

**{{phoneFriends.bestFriends.friendA.firstName}}:**
{{protagonist.firstName}}! Tell me you're calling from a cable car right this second with a sourdough bread bowl in one hand and a Ghirardelli chocolate bar in the other!

**{{phoneFriends.bestFriends.friendB.firstName}}:**
Ignore {{phoneFriends.bestFriends.friendA.firstName}}, I have you on speaker while fixing my router. How's Professor Hawthorne?

**{{protagonist.firstName}}:**
Resting at St. Mary's with a sprained wrist—thankfully nothing worse. Someone cut the Victorian's cellar power and stole an 1864 Civil War brass quadrant built by her ancestor, Colonel Silas Hawthorne.

* **[Topic 1] *"Can you look up 'Castellano Bay Shipping' and 'Mira Bellamy's Pythia AI'?"***
  * **{{phoneFriends.bestFriends.friendB.firstName}}:** Typing now... Okay, **Castellano Bay Shipping** operates out of Pier 43 at Fisherman's Wharf. Coast Guard fined them five years ago for unlogged night runs near Angel Island, though Dante Castellano hasn't had a citation since he took over.
  * **{{phoneFriends.bestFriends.friendA.firstName}}:** Wait, *Mira Bellamy*?! Founder of **Pythia AI**?! She's all over Silicon Valley tech blogs! Old Pacific Heights shipping money turned "Cerebral Valley" AI visionary—she's hosting a massive night keynote under the **Palace of Fine Arts** dome tomorrow! Oh, and rumor on TechMeme is her Series B investors are *panicking* over an audit.

* **[Topic 2 — Amateur Sleuth Hint: `stuck_on_victorian_fuse_box`]**
  * **{{phoneFriends.bestFriends.friendB.firstName}}:** Trouble with that antique fuse panel? Check the paper wattage tags hanging under each copper knife switch. At 110 volts, a 1,650-watt dumbwaiter motor pulls 15 amps all by itself—so if you combine it with the parlor chandeliers on a 20-amp glass fuse, *pop*! Put the heavy motor on the 30-amp branch.

---

## 4. Sample Script Scene 3 — Fisherman's Wharf Confrontation (Act II)

### [INTERACTIVE DIALOGUE — DANTE CASTELLANO (Zone 3B: Pier 43)]

*(Fog curls beneath the Golden Gate in the distance while sea lions bark off Pier 39. Dante Castellano leans over a brass dock bollard coiling mooring line.)*

**DANTE CASTELLANO:**
Unless you're booking the 2:15 bay cruise around Alcatraz, Pier 43's loading slip is crew-only. Watch the wet planks—fog makes 'em slicker than seal skin.

* **[Choice A] *"Funny how a Castellano cufflink ended up next to a smashed heirloom case on Alamo Square."***
  * **DANTE:** *(freezes, then laughs dryly)* Look at that. You didn't even order chowder before serving the subpoena. Let me see it.
  * *(He inspects it without touching it.)*
  * **DANTE:** Sterling silver, 1998 harbor jubilee stamp. Yeah, my uncle handed two dozen of those out at a Maritime Museum dinner—half of which ended up in North Beach pawnshops ten years ago. If I broke into Professor Hawthorne's parlor, detective, why not leave my business card and Social Security number too?

* **[Choice B] *"Julian Croft says you were arguing with Professor Hawthorne three days ago."***
  * **DANTE:** Damn right I was! Someone's been spoofing Castellano boat transponders in the Golden Gate shipping channel at two in the morning. Eleanor has 19th-century tidal-tunnel surveys nobody else owns—I asked her which old coastal coves deep enough for a thirty-foot launch don't show up on modern NOAA charts. She promised to check her cellar safe... right before somebody robbed her.

---

## 5. Sample Script Scene 4 — Triggering the 1907 Cliff House Throwback (Act III)

### [ZONE 5A-3 — POINT LOBOS BASALT SEA-CAVE -> 1907 TRANSITION]

*(Waves boom outside the jagged rock tunnel beneath the Sutro Baths ruins. {{protagonist.firstName}} pries open a verdigris-covered copper dispatch box wedged behind basalt masonry. Inside rests a twin-lens brass stereoscope and a leather diary stamped `A. VANCE — SEPT. 6, 1907`.)*

**{{protagonist.firstName}} (V.O.):**
*"September 6th, 1907. Eleven o'clock PM. If the Hawthorne family ever finds this chest, look through the glass—and trace every switch my hands touch tonight. The Barbary Ring's men have bribed the night watchman above..."*

*(Player slides the glass stereopticon plate into the brass viewer and raises it to the camera. As thunder cracks, the monochrome stereoscope photo of the towering 8-story Victorian Gingerbread Cliff House **blooms into full 3D color, warm gaslight, and rattling rain**!)*

### [PLAYABLE CHAPTER TITLE CARD: *SEPTEMBER 6, 1907 — THE CLIFF HOUSE*]

**{{throwbackProtagonist.firstName}} (Playable Internal Monologue):**
The renovation crew left the main Edison dynamos idling in the lower gallery, and those syndicate thugs are already prying at the parlor shutters. Before I slip out through Mr. Sutro's sea-cave tunnel, I have to:
1. Read the revenue cutter's lantern signal through the **Eighth-Story Camera Obscura**, and
2. Hide the **Sea-Cliff Ring** inside the clockwork of *"The Golden Gate Oracle"* before the movers cart the arcade machines downtown at dawn!

*(Player now has full Classic Point-and-Click + 3D Free-Roam control inside the living 1907 Victorian Cliff House, with a sepia-brass Victorian inventory bar and Ada's 1907 leather engineering sketchbook!)*

---

## 6. Sample Script Scene 5 — The Hacked Carnival Automaton & Robotaxi LiDAR Intel (Act II / III)

### [ZONE 3C — WHARF PENNY ARCADE: *"THE GOLDEN GATE ORACLE"*]

*(Calliope music echoes off Pier 45's wooden rafters. {{protagonist.firstName}} approaches an ornate 1907 mahogany-and-beveled-glass fortune-teller booth stamped `SUTRO CLIFF HOUSE ARCADE`. Suddenly, without a quarter inserted, the mannequin's painted porcelain head whirs smoothly—locking onto {{protagonist.firstName}}'s exact position.)*

**AUTOMATON SPEAKER *(speaking in Prof. Eleanor Hawthorne's eerie, crackling voice)*:**
*"Curiosity burned the Cliff House once, {{protagonist.firstName}}... Catch the next Wayfarer back to the airport before the tide comes in."*

**OTIS "GRIP" KOWALSKI *(stomping over with a grease rag)*:**
See?! Did you just hear that?! Thing gave two tourists heart palpitations yesterday! For forty years in the Cliff House basement that lady ran on one brass cam-shaft and a 1904 induction motor. Now some Silicon Valley hoodie rat has gone and hot-glued a blinking circuit board behind her left eyeball!

* **[Choice A] *"That wasn't a ghost, Otis—that was a real-time AI voice clone of Professor Hawthorne."***
  * **OTIS:** Speak English, kid! I know cast iron, 600-volt cable relays, and brass escapements—not whatever haunted toaster code these Marina tech founders are cooking up!
* **[Choice B] *"Let me under the cabinet apron. Whoever wired an AI camera into a 1907 Cliff House machine is guarding something inside it."***
  * **OTIS:** Take my hex key—just don't strip the 1907 worm-gears! And if you find a microchip in there, toss it in the crab boiler for me.

### [FOLLOW-UP PHONE CALL — WAYFARER AUTONOMOUS LIDAR BREAKTHROUGH]

**{{phoneFriends.bestFriends.friendB.firstName}}:**
{{protagonist.firstName}}, your dad's subpoena for **Wayfarer Autonomous** came through! Remember that white driverless EV with the spinning roof dome doing a three-point turn on Steiner Street the night Hawthorne House lost power?

**{{protagonist.firstName}}:**
Please tell me its cameras caught the alley!

**{{phoneFriends.bestFriends.friendB.firstName}}:**
Even better—its regular cameras only saw thick white San Francisco fog, *which is what the thief counted on*. But Wayfarer's spinning **905-nanometer laser LiDAR** slices straight through fog droplets in 3D! I just pushed the raw point-cloud capture to your tablet. Scrub to `12:04 AM`—someone's alibi is about to evaporate!
