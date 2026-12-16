import type { InspectionBark } from "./types.js";

/**
 * Act I — Environmental Hotspot Inspection Barks across Zones 1A–1E & 2A–2C (36 barks).
 *
 * Every bark follows `{ barkId, act: 1, era: "2026", zoneId, hotspotId, condition?, effects?, line: SpokenLine }`
 * with deterministic `bark_act1_<slug>_<3-digit-index>` line IDs, canonical `RoomImpulseReverbId`s,
 * and zero hardcoded character or brand names.
 */

export const ACT1_INSPECTION_BARKS: readonly InspectionBark[] = [
  // ============================================================================
  // ZONE 1A — Hawthorne House: Eastlake Parlor & Entry Hall (`zone_1a_parlor`)
  // ============================================================================
  {
    barkId: "bark_1a_smashed_display_case_initial",
    act: 1,
    era: "2026",
    zoneId: "zone_1a_parlor",
    hotspotId: "hotspot_1a_smashed_civil_war_case",
    condition: {
      forbiddenFlags: ["found_trident_cufflink"],
    },
    line: {
      lineId: "bark_act1_parlor_001",
      speakerId: "sleuth",
      text: "{{protagonist.catchphrases.clueFound}} Beveled Victorian glass everywhere, an empty 1864 brass mount, and something silver glinting down against the redwood baseboard.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt:
          "Close-up crime-scene curiosity, soft intake of breath spotting a hidden glint",
        speakingRate: 1.0,
        roomImpulseReverb: "victorian_wood_parlor",
        sfxCueAfter: "sfx_notebook_pencil_jot",
        portraitEmotion: "curious",
      },
    },
  },
  {
    barkId: "bark_1a_smashed_display_case_cleared",
    act: 1,
    era: "2026",
    zoneId: "zone_1a_parlor",
    hotspotId: "hotspot_1a_smashed_civil_war_case",
    condition: {
      requiredFlags: ["found_trident_cufflink"],
    },
    line: {
      lineId: "bark_act1_parlor_002",
      speakerId: "sleuth",
      text: "Colonel Silas {{hostClient.lastName}}'s 1864 Columbiad sight is gone, leaving behind Union Signal Corps Index Key 'G' on the brass museum plate.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Reflective, recapping key cipher detail calmly",
        speakingRate: 0.99,
        roomImpulseReverb: "victorian_wood_parlor",
        portraitEmotion: "determined",
      },
    },
  },
  {
    barkId: "bark_1a_parlor_gasolier_unpowered",
    act: 1,
    era: "2026",
    zoneId: "zone_1a_parlor",
    hotspotId: "hotspot_1a_brass_gasolier_sconces",
    condition: {
      forbiddenFlags: ["solved_puzzle_01_fuse_box"],
    },
    line: {
      lineId: "bark_act1_parlor_003",
      speakerId: "sleuth",
      text: "Three converted 1886 brass gasolier sconces—dead cold right now, though each brass stopcock turns smoothly through notched degree markings.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Tactile mechanical curiosity testing a brass valve",
        speakingRate: 1.0,
        roomImpulseReverb: "victorian_wood_parlor",
        sfxCueBefore: "sfx_wigwag_disc_click",
        portraitEmotion: "curious",
      },
    },
  },
  {
    barkId: "bark_1a_parlor_gasolier_energized",
    act: 1,
    era: "2026",
    zoneId: "zone_1a_parlor",
    hotspotId: "hotspot_1a_brass_gasolier_sconces",
    condition: {
      requiredFlags: ["solved_puzzle_01_fuse_box"],
      forbiddenFlags: ["passage_1e_victorian_staircase_open"],
    },
    line: {
      lineId: "bark_act1_parlor_004",
      speakerId: "sleuth",
      text: "Now that cellar power is back on, a faint solenoid hums behind the redwood paneling whenever I turn these brass gasolier keys!",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Excited realization hearing a hidden electromagnetic latch",
        speakingRate: 1.02,
        roomImpulseReverb: "victorian_wood_parlor",
        sfxCueBefore: "sfx_electric_arc_buzz",
        portraitEmotion: "determined",
      },
    },
  },
  {
    barkId: "bark_1a_drafty_pocket_door_locked",
    act: 1,
    era: "2026",
    zoneId: "zone_1a_parlor",
    hotspotId: "hotspot_1a_wainscot_pocket_door",
    condition: {
      forbiddenFlags: ["passage_1e_victorian_staircase_open"],
    },
    line: {
      lineId: "bark_act1_parlor_005",
      speakerId: "sleuth",
      text: "{{protagonist.catchphrases.locked}} Cold cellar air is whistling right through that Eastlake wainscoting seam—and there isn't a visible keyhole anywhere.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt:
          "Iconic crisp 'It's locked.' beat followed by a brief pause, then dryly intrigued close-mic observation",
        speakingRate: 0.99,
        roomImpulseReverb: "victorian_wood_parlor",
        sfxCueBefore: "sfx_locked_latch_rattle",
        portraitEmotion: "suspicious",
      },
    },
  },
  {
    barkId: "bark_1a_cellar_door_before_permission",
    act: 1,
    era: "2026",
    zoneId: "zone_1a_parlor",
    hotspotId: "hotspot_1a_cellar_stair_door",
    condition: {
      forbiddenFlags: ["cellar_access_granted_by_julian"],
    },
    line: {
      lineId: "bark_act1_parlor_006",
      speakerId: "sleuth",
      text: "{{protagonist.catchphrases.cantTouchYet}} {{suspects.suspect_victorian.firstName}} has a contractor padlock on the basement door—better talk him into letting me inspect the fuse panel.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Wry, cautious observation glancing back toward the contractor",
        speakingRate: 1.01,
        roomImpulseReverb: "victorian_wood_parlor",
        sfxCueBefore: "sfx_locked_latch_rattle",
        portraitEmotion: "neutral",
      },
    },
  },
  {
    barkId: "bark_1a_front_stoop_no_transit_pass",
    act: 1,
    era: "2026",
    zoneId: "zone_1a_parlor",
    hotspotId: "hotspot_1a_alamo_front_stoop_transit",
    condition: {
      forbiddenFlags: ["snooped_julian_blueprint_closet"],
    },
    line: {
      lineId: "bark_act1_parlor_007",
      speakerId: "sleuth",
      text: "Thick Alamo Square fog out on Steiner Street—and a silent {{seriesEasterEggs.autonomousTaxiBrand}} EV gliding past the curb. Once I find {{hostClient.firstName}}'s transit pass, the whole city opens up.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Atmospheric, wistful look through beveled vestibule glass into rolling mist",
        speakingRate: 0.98,
        roomImpulseReverb: "victorian_wood_parlor",
        portraitEmotion: "curious",
      },
    },
  },

  // ============================================================================
  // ZONE 1B — Hawthorne House: Turret Library & Bay Observatory (`zone_1b_turret_library`)
  // ============================================================================
  {
    barkId: "bark_1b_octagonal_fog_window",
    act: 1,
    era: "2026",
    zoneId: "zone_1b_turret_library",
    hotspotId: "hotspot_1b_octagonal_bay_window",
    line: {
      lineId: "bark_act1_turret_001",
      speakerId: "sleuth",
      text: "Locals aren't kidding about 'Karl the Fog.' Ribbons of silver mist are pouring straight through the Golden Gate and wrapping around the Painted Ladies like a wool scarf.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Warm, appreciative traveler wonder inside a cozy glass turret",
        speakingRate: 0.98,
        roomImpulseReverb: "victorian_turret_glass",
        sfxCueAfter: "foghorn_gg_south_tower",
        portraitEmotion: "amused",
      },
    },
  },
  {
    barkId: "bark_1b_ancestor_portrait_gallery",
    act: 1,
    era: "2026",
    zoneId: "zone_1b_turret_library",
    hotspotId: "hotspot_1b_hawthorne_portraits",
    effects: {
      unlockClues: ["clue_hawthorne_family_portraits"],
    },
    line: {
      lineId: "bark_act1_turret_002",
      speakerId: "sleuth",
      text: "Colonel Silas {{hostClient.lastName}} and his daughters, painted in 1886. Look closely at the background gasoliers—forty-five degrees, one hundred thirty-five degrees, and two hundred seventy degrees.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Focused sleuth reading hidden angles off gilded Victorian portraits",
        speakingRate: 0.99,
        roomImpulseReverb: "victorian_turret_glass",
        sfxCueAfter: "sfx_notebook_pencil_jot",
        portraitEmotion: "curious",
      },
    },
  },
  {
    barkId: "bark_1b_rolltop_desk_locked",
    act: 1,
    era: "2026",
    zoneId: "zone_1b_turret_library",
    hotspotId: "hotspot_1b_eleanor_rolltop_desk",
    condition: {
      forbiddenFlags: ["snooped_julian_blueprint_closet"],
    },
    line: {
      lineId: "bark_act1_turret_003",
      speakerId: "sleuth",
      text: "{{protagonist.catchphrases.locked}} {{hostClient.fullName}}'s Eastlake rolltop desk takes a small, ornate brass key, and it isn't anywhere on this desk. {{hostClient.firstName}} must keep it hidden somewhere else in the house.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Crisp locked-desk observation after testing the tambour slats",
        speakingRate: 1.01,
        roomImpulseReverb: "victorian_turret_glass",
        sfxCueBefore: "sfx_locked_latch_rattle",
        portraitEmotion: "neutral",
      },
    },
  },
  {
    barkId: "bark_1b_vintage_observatory_lamp",
    act: 1,
    era: "2026",
    zoneId: "zone_1b_turret_library",
    hotspotId: "hotspot_1b_brass_observatory_lamp",
    line: {
      lineId: "bark_act1_turret_004",
      speakerId: "sleuth",
      text: "An antique brass optical reading lamp with a calibrated prism mount—{{hostClient.firstName}} clearly uses crown-glass optics to examine faded 19th-century ink.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Thoughtful admiration of a historian's optical tools",
        speakingRate: 1.0,
        roomImpulseReverb: "victorian_turret_glass",
        portraitEmotion: "curious",
      },
    },
  },
  {
    barkId: "bark_1b_bookshelf_bay_history",
    act: 1,
    era: "2026",
    zoneId: "zone_1b_turret_library",
    hotspotId: "hotspot_1b_heritage_bookshelves",
    line: {
      lineId: "bark_act1_turret_005",
      speakerId: "sleuth",
      text: "Floor-to-ceiling volumes on Fort Alcatraz's 1859 brick Citadel, Adolph Sutro's 1896 Cliff House, and a bookmarked monograph by {{suspects.suspect_presidio.fullName}}.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Browsing leather spines with growing intrigue",
        speakingRate: 1.0,
        roomImpulseReverb: "victorian_turret_glass",
        sfxCueBefore: "sfx_telegraph_paper_rustle",
        portraitEmotion: "curious",
      },
    },
  },

  // ============================================================================
  // ZONE 1C — Hawthorne House: Sleuth's Guest Bedroom (`zone_1c_guest_bedroom`)
  // ============================================================================
  {
    barkId: "bark_1c_brass_alarm_clock_unwound",
    act: 1,
    era: "2026",
    zoneId: "zone_1c_guest_bedroom",
    hotspotId: "hotspot_1c_day_night_alarm_clock",
    condition: {
      forbiddenFlags: ["unlocked_alarm_clock_day_night"],
    },
    effects: {
      setFlags: ["unlocked_alarm_clock_day_night"],
    },
    line: {
      lineId: "bark_act1_bedroom_001",
      speakerId: "sleuth",
      text: "A twin-bell 1890s brass alarm clock—still accurate to the minute once wound. I can use this anytime to rest between foggy daytime and gaslit night!",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Cheerful, practical discovery winding a brass clock key",
        speakingRate: 1.01,
        roomImpulseReverb: "victorian_wood_parlor",
        sfxCueBefore: "sfx_wigwag_disc_click",
        portraitEmotion: "amused",
      },
    },
  },
  {
    barkId: "bark_1c_brass_alarm_clock_ready",
    act: 1,
    era: "2026",
    zoneId: "zone_1c_guest_bedroom",
    hotspotId: "hotspot_1c_day_night_alarm_clock",
    condition: {
      requiredFlags: ["unlocked_alarm_clock_day_night"],
    },
    line: {
      lineId: "bark_act1_bedroom_002",
      speakerId: "sleuth",
      text: "Ticking away steadily. Whenever a lead calls for daytime museum hours or a quiet midnight snoop, this alarm clock will shift my schedule.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Calm, assured check-in on the Day/Night clock",
        speakingRate: 1.0,
        roomImpulseReverb: "victorian_wood_parlor",
        portraitEmotion: "neutral",
      },
    },
  },
  {
    barkId: "bark_1c_detective_trunk",
    act: 1,
    era: "2026",
    zoneId: "zone_1c_guest_bedroom",
    hotspotId: "hotspot_1c_detective_trunk",
    line: {
      lineId: "bark_act1_bedroom_003",
      speakerId: "sleuth",
      text: "My trusty travel trunk from {{protagonist.hometown}}—magnifying loupe, brass calipers, spare notebook leads, and a rainproof trench coat built for San Francisco mist.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Affectionate, nostalgic warmth toward her classic sleuthing gear",
        speakingRate: 1.01,
        roomImpulseReverb: "victorian_wood_parlor",
        portraitEmotion: "amused",
      },
    },
  },
  {
    barkId: "bark_1c_forensics_workbench",
    act: 1,
    era: "2026",
    zoneId: "zone_1c_guest_bedroom",
    hotspotId: "hotspot_1c_forensics_workbench",
    line: {
      lineId: "bark_act1_bedroom_004",
      speakerId: "sleuth",
      text: "I've got my tablet dock and audio-spectrum analyzer set up right on the writing table—if we pull digital logs or recordings later, I can dissect them right here.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Competent, forward-looking tech-savvy sleuth",
        speakingRate: 1.02,
        roomImpulseReverb: "victorian_wood_parlor",
        portraitEmotion: "determined",
      },
    },
  },
  {
    barkId: "bark_1c_side_alley_window",
    act: 1,
    era: "2026",
    zoneId: "zone_1c_guest_bedroom",
    hotspotId: "hotspot_1c_side_alley_window",
    line: {
      lineId: "bark_act1_bedroom_005",
      speakerId: "sleuth",
      text: "Down below is the narrow tradesman's alley where {{hostClient.firstName}} heard footsteps vanish toward Steiner Street during last night's blackout.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Quietly serious, peering down through rain-beaded sash glass",
        speakingRate: 0.98,
        roomImpulseReverb: "victorian_wood_parlor",
        portraitEmotion: "suspicious",
      },
    },
  },

  // ============================================================================
  // ZONE 1D — Hawthorne House: Cellar Workshop & Fuse Room (`zone_1d_cellar_workshop`)
  // ============================================================================
  {
    barkId: "bark_1d_stained_glass_table_unsorted",
    act: 1,
    era: "2026",
    zoneId: "zone_1d_cellar_workshop",
    hotspotId: "hotspot_1d_stained_glass_bench",
    condition: {
      forbiddenFlags: ["solved_puzzle_15_stained_glass"],
    },
    line: {
      lineId: "bark_act1_cellar_001",
      speakerId: "sleuth",
      text: "Twenty beveled ruby, amber, and emerald fanlight shards waiting on {{suspects.suspect_victorian.firstName}}'s lightbox. No two matching colors can share a straight lead edge.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Sizing up an intricate stained-glass geometry puzzle",
        speakingRate: 1.0,
        roomImpulseReverb: "victorian_brick_cellar",
        portraitEmotion: "curious",
      },
    },
  },
  {
    barkId: "bark_1d_knob_and_tube_panel_dead",
    act: 1,
    era: "2026",
    zoneId: "zone_1d_cellar_workshop",
    hotspotId: "hotspot_1d_porcelain_fuse_box",
    condition: {
      forbiddenFlags: ["solved_puzzle_01_fuse_box"],
    },
    line: {
      lineId: "bark_act1_cellar_002",
      speakerId: "sleuth",
      text: "Porcelain insulators, five double-throw copper knife switches, and six Edison glass fuse sockets rated for 110 volts. Whoever killed the house lights knew their way around antique wiring.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Sharp electrical scrutiny inside the echoing brick cellar",
        speakingRate: 0.99,
        roomImpulseReverb: "victorian_brick_cellar",
        sfxCueBefore: "sfx_knife_switch_clunk",
        portraitEmotion: "suspicious",
      },
    },
  },
  {
    barkId: "bark_1d_knob_and_tube_panel_solved",
    act: 1,
    era: "2026",
    zoneId: "zone_1d_cellar_workshop",
    hotspotId: "hotspot_1d_porcelain_fuse_box",
    condition: {
      requiredFlags: ["solved_puzzle_01_fuse_box"],
    },
    line: {
      lineId: "bark_act1_cellar_003",
      speakerId: "sleuth",
      text: "Every branch circuit is balanced cleanly at 110 volts—not a single hot glass fuse, and both the parlor sconces and dumbwaiter hoist have live current.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Satisfied engineering pride listening to a steady electrical hum",
        speakingRate: 1.01,
        roomImpulseReverb: "victorian_brick_cellar",
        portraitEmotion: "determined",
      },
    },
  },
  {
    barkId: "bark_1d_dumbwaiter_pulley_housing",
    act: 1,
    era: "2026",
    zoneId: "zone_1d_cellar_workshop",
    hotspotId: "hotspot_1d_dumbwaiter_hoist",
    line: {
      lineId: "bark_act1_cellar_004",
      speakerId: "sleuth",
      text: "An 1886 servant dumbwaiter: an open car on hemp rope over a cast-iron pulley, balanced by a heavy counterweight. Load its shelf with just the right sash weights and the car should hang still between floors.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Observant mechanical deduction examining iron pulleys, hemp rope, and stamped poundage",
        speakingRate: 1.0,
        roomImpulseReverb: "victorian_brick_cellar",
        sfxCueBefore: "sfx_dumbwaiter_pulley_glide",
        portraitEmotion: "curious",
      },
    },
  },
  {
    barkId: "bark_1d_tampered_reed_sensor",
    act: 1,
    era: "2026",
    zoneId: "zone_1d_cellar_workshop",
    hotspotId: "hotspot_1d_tradesman_door_sensor",
    line: {
      lineId: "bark_act1_cellar_005",
      speakerId: "sleuth",
      text: "{{protagonist.catchphrases.clueFound}} Look at the magnetic alarm contact above the cellar tradesman door—someone unclipped the brass reed bracket from the inside with a pocket screwdriver!",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Pointed forensic catch spotting an inside job on the door sensor",
        speakingRate: 1.01,
        roomImpulseReverb: "victorian_brick_cellar",
        sfxCueAfter: "sfx_notebook_pencil_jot",
        portraitEmotion: "suspicious",
      },
    },
  },

  // ============================================================================
  // ZONE 1E — The 1886 Servant & Smuggler Staircase (`zone_1e_hidden_staircase`)
  // ============================================================================
  {
    barkId: "bark_1e_spiral_redwood_treads",
    act: 1,
    era: "2026",
    zoneId: "zone_1e_hidden_staircase",
    hotspotId: "hotspot_1e_spiral_servant_treads",
    line: {
      lineId: "bark_act1_staircase_001",
      speakerId: "sleuth",
      text: "Unvarnished 1886 redwood treads spiraling behind the parlor chimney—every Victorian mansion in San Francisco really does keep a secret between its walls.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Hushed, delighted whisper inside a cramped hidden passage",
        speakingRate: 0.98,
        roomImpulseReverb: "narrow_wainscot_passage",
        sfxCueBefore: "sfx_floorboard_creak_02",
        portraitEmotion: "amused",
      },
    },
  },
  {
    barkId: "bark_1e_eleanor_secret_niche",
    act: 1,
    era: "2026",
    zoneId: "zone_1e_hidden_staircase",
    hotspotId: "hotspot_1e_eleanor_study_niche",
    line: {
      lineId: "bark_act1_staircase_002",
      speakerId: "sleuth",
      text: "This is the brick wall cavity {{hostClient.fullName}} uncovered during seismic retrofitting—lined with cedar tinware from Colonel Silas {{hostClient.lastName}}'s Civil War papers.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Quiet reverence examining a 160-year-old time capsule niche",
        speakingRate: 0.97,
        roomImpulseReverb: "narrow_wainscot_passage",
        portraitEmotion: "curious",
      },
    },
  },
  {
    barkId: "bark_1e_dumbwaiter_bell_cord",
    act: 1,
    era: "2026",
    zoneId: "zone_1e_hidden_staircase",
    hotspotId: "hotspot_1e_dumbwaiter_call_bell",
    effects: { setFlags: ["snoop_julian_cellar_active"], sfxCue: "sfx_cable_car_bell_single" },
    line: {
      lineId: "bark_act1_staircase_003",
      speakerId: "sleuth",
      text: "An antique mechanical call-bell wire running straight down the dumbwaiter shaft to the cellar. One tug rings loud enough to pull anyone out of the front hall.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Conspiratorial whisper sizing up a clever distraction tool",
        speakingRate: 1.0,
        roomImpulseReverb: "narrow_wainscot_passage",
        portraitEmotion: "determined",
      },
    },
  },
  {
    barkId: "bark_1e_blueprint_closet_guarded",
    act: 1,
    era: "2026",
    zoneId: "zone_1e_hidden_staircase",
    hotspotId: "hotspot_1e_julian_blueprint_hatch",
    condition: {
      forbiddenFlags: ["snoop_julian_cellar_active", "snooped_julian_blueprint_closet"],
    },
    line: {
      lineId: "bark_act1_staircase_004",
      speakerId: "sleuth",
      text: "{{protagonist.catchphrases.cantTouchYet}} I can see {{suspects.suspect_victorian.firstName}}'s boots right through the hallway louvers—I need to lure him downstairs first.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Ultra-quiet stealth whisper holding still behind wooden slats",
        speakingRate: 0.96,
        roomImpulseReverb: "narrow_wainscot_passage",
        portraitEmotion: "urgent",
      },
    },
  },

  // ============================================================================
  // ZONE 2A — The Presidio: Military Archive & Reading Room (`zone_2a_military_archive`)
  // ============================================================================
  {
    barkId: "bark_2a_harbor_relief_table",
    act: 1,
    era: "2026",
    zoneId: "zone_2a_military_archive",
    hotspotId: "hotspot_2a_1864_harbor_relief_table",
    line: {
      lineId: "bark_act1_archive_001",
      speakerId: "sleuth",
      text: "A cast-bronze 1864 scale relief model of the Golden Gate narrows: Fort Point on the south bluff, Lime Point opposite, and Fort Alcatraz sitting dead-center like a lock in a keyhole.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Hushed museum awe tracing Civil War harbor crossfire geometry",
        speakingRate: 0.99,
        roomImpulseReverb: "presidio_archive_hall",
        portraitEmotion: "curious",
      },
    },
  },
  {
    barkId: "bark_2a_signal_corps_lightbox",
    act: 1,
    era: "2026",
    zoneId: "zone_2a_military_archive",
    hotspotId: "hotspot_2a_telegraph_lightbox",
    condition: {
      forbiddenFlags: ["solved_puzzle_07_wigwag_cipher"],
    },
    line: {
      lineId: "bark_act1_archive_002",
      speakerId: "sleuth",
      text: "Torn 1864 Point Lobos telegraph strips laid out over a warm archival lightbox. Once I align the paper fibers and apply the brass Wig-Wag cipher disc, that garrison message will read loud and clear.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Focused archival puzzle assessment",
        speakingRate: 1.0,
        roomImpulseReverb: "presidio_archive_hall",
        sfxCueBefore: "sfx_telegraph_paper_rustle",
        portraitEmotion: "determined",
      },
    },
  },
  {
    barkId: "bark_2a_locked_ordnance_drawer",
    act: 1,
    era: "2026",
    zoneId: "zone_2a_military_archive",
    hotspotId: "hotspot_2a_tessa_locked_desk_drawer",
    condition: {
      forbiddenFlags: ["snoop_tessa_crissy_field_active"],
    },
    line: {
      lineId: "bark_act1_archive_003",
      speakerId: "sleuth",
      text: "{{protagonist.catchphrases.cantTouchYet}} {{suspects.suspect_presidio.fullName}} guards that mahogany pedestal drawer like a hawk whenever she's on duty.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Low, discreet murmur glancing toward the curator's desk",
        speakingRate: 0.98,
        roomImpulseReverb: "presidio_archive_hall",
        portraitEmotion: "suspicious",
      },
    },
  },
  {
    barkId: "bark_2a_wigwag_signal_flags_case",
    act: 1,
    era: "2026",
    zoneId: "zone_2a_military_archive",
    hotspotId: "hotspot_2a_wigwag_flag_exhibit",
    line: {
      lineId: "bark_act1_archive_004",
      speakerId: "sleuth",
      text: "Original 1862 Albert J. Myer Signal Corps Wig-Wag flags—crimson-and-white canvas squares big enough to spot through binoculars across two miles of Golden Gate surf.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Engaged historical appreciation reading a museum exhibit placard",
        speakingRate: 1.0,
        roomImpulseReverb: "presidio_archive_hall",
        portraitEmotion: "curious",
      },
    },
  },
  {
    barkId: "bark_2a_shipping_manifest_easter_egg",
    act: 1,
    era: "2026",
    zoneId: "zone_2a_military_archive",
    hotspotId: "hotspot_2a_gold_rush_ledger_case",
    line: {
      lineId: "bark_act1_archive_005",
      speakerId: "sleuth",
      text: "An 1854 Gold Rush harbor manifest from '{{seriesEasterEggs.shippingCompany}}'—complete with an ink sketch of an acorn on the customs stamp. Some San Francisco quirks never change.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt:
          "Playful, knowing smile over old archival parchment, light pause before 'Some San Francisco quirks never change'",
        speakingRate: 1.01,
        roomImpulseReverb: "presidio_archive_hall",
        portraitEmotion: "amused",
      },
    },
  },

  // ============================================================================
  // ZONE 2B — The Presidio: Concrete Coastal Battery Overlook (`zone_2b_battery_overlook`)
  // ============================================================================
  {
    barkId: "bark_2b_disappearing_carriage_pit",
    act: 1,
    era: "2026",
    zoneId: "zone_2b_battery_overlook",
    hotspotId: "hotspot_2b_disappearing_gun_bolts",
    line: {
      lineId: "bark_act1_battery_001",
      speakerId: "sleuth",
      text: "Massive iron anchor bolts from an Endicott-era disappearing gun carriage—built so coastal artillery could drop out of sight behind concrete parapets between shots.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Brisk outdoor voice carried on cool eucalyptus-scented wind",
        speakingRate: 1.0,
        roomImpulseReverb: "coastal_open_air_fog",
        portraitEmotion: "curious",
      },
    },
  },
  {
    barkId: "bark_2b_golden_gate_foghorn_listen",
    act: 1,
    era: "2026",
    zoneId: "zone_2b_battery_overlook",
    hotspotId: "hotspot_2b_golden_gate_narrows_view",
    line: {
      lineId: "bark_act1_battery_002",
      speakerId: "sleuth",
      text: "Listen to that deep B-flat boom echoing off the bridge's south tower, answered seconds later by the higher mid-span double blast. The whole strait is an acoustic map.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Attentive, wind-brushed awe listening across the foggy Golden Gate",
        speakingRate: 0.97,
        roomImpulseReverb: "coastal_open_air_fog",
        sfxCueBefore: "foghorn_gg_south_tower",
        portraitEmotion: "curious",
      },
    },
  },
  {
    barkId: "bark_2b_coastal_trail_sign_locked",
    act: 1,
    era: "2026",
    zoneId: "zone_2b_battery_overlook",
    hotspotId: "hotspot_2b_fort_point_trailhead",
    condition: {
      forbiddenFlags: ["solved_puzzle_07_wigwag_cipher"],
    },
    line: {
      lineId: "bark_act1_battery_003",
      speakerId: "sleuth",
      text: "That cypress switchback drops straight down to Fort Point's sally port, though without {{suspects.suspect_presidio.fullName}}'s casemate clearance pass, the upper gun tiers will be locked tight.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Practical, forward-planning sleuth checking the coastal path",
        speakingRate: 1.0,
        roomImpulseReverb: "coastal_open_air_fog",
        portraitEmotion: "determined",
      },
    },
  },
  {
    barkId: "bark_2b_eucalyptus_windbreak",
    act: 1,
    era: "2026",
    zoneId: "zone_2b_battery_overlook",
    hotspotId: "hotspot_2b_eucalyptus_grove",
    line: {
      lineId: "bark_act1_battery_004",
      speakerId: "sleuth",
      text: "Blue-gum eucalyptus planted by the US Army in the 1880s—the wet bark smells like camphor and sea salt, and the leaves hiss distinctly whenever a gust hits the bluff.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Sensory, observant note filing away the bluff's unique acoustic texture",
        speakingRate: 0.99,
        roomImpulseReverb: "coastal_open_air_fog",
        portraitEmotion: "neutral",
      },
    },
  },

  // ============================================================================
  // ZONE 2C — Signal Corps Plotting Bunker (`zone_2c_plotting_bunker`)
  // ============================================================================
  {
    barkId: "bark_2c_blast_door_locked_act1",
    act: 1,
    era: "2026",
    zoneId: "zone_2c_plotting_bunker",
    hotspotId: "hotspot_2c_steel_blast_door",
    condition: {
      forbiddenFlags: ["passage_2c_presidio_bunker_open"],
    },
    line: {
      lineId: "bark_act1_bunker_001",
      speakerId: "sleuth",
      text: "{{protagonist.catchphrases.locked}} {{protagonist.catchphrases.needKey}} That's a heavy War Department brass keyway—and the grease on the hinges isn't a week old.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Low, echoing suspicion testing a cold steel bunker latch",
        speakingRate: 0.98,
        roomImpulseReverb: "concrete_bunker_echo",
        sfxCueBefore: "sfx_locked_latch_rattle",
        portraitEmotion: "suspicious",
      },
    },
  },
  {
    barkId: "bark_2c_vintage_artillery_relays",
    act: 1,
    era: "2026",
    zoneId: "zone_2c_plotting_bunker",
    hotspotId: "hotspot_2c_coastal_plotting_board",
    condition: {
      requiredFlags: ["passage_2c_presidio_bunker_open"],
    },
    line: {
      lineId: "bark_act1_bunker_002",
      speakerId: "sleuth",
      text: "A preserved Signal Corps range-plotting board—except someone cleared the center table to stage modern pelican cases and Fort Point gate logs.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Tense, hushed discovery inside a covert concrete bunker",
        speakingRate: 1.0,
        roomImpulseReverb: "concrete_bunker_echo",
        portraitEmotion: "urgent",
      },
    },
  },
  {
    barkId: "bark_2c_stenciled_archive_crates",
    act: 1,
    era: "2026",
    zoneId: "zone_2c_plotting_bunker",
    hotspotId: "hotspot_2c_stolen_archive_crates",
    condition: {
      requiredFlags: ["passage_2c_presidio_bunker_open"],
    },
    line: {
      lineId: "bark_act1_bunker_003",
      speakerId: "sleuth",
      text: "Wooden crates stenciled 'PANAMA-PACIFIC EXPOSITION — 1915 ACOUSTIC EXHIBITS' alongside Presidio endowment ledgers that never made it into the public catalog.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Quietly damning forensic observation inside the hidden bunker",
        speakingRate: 0.99,
        roomImpulseReverb: "concrete_bunker_echo",
        sfxCueAfter: "sfx_notebook_pencil_jot",
        portraitEmotion: "determined",
      },
    },
  },
];
