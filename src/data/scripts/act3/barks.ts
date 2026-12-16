import type { InspectionBark } from "./types.js";

/**
 * Act III Environmental Hotspot Inspection Barks (`36` barks total):
 * - `ACT3_2026_INSPECTION_BARKS` (`18` barks, `era: "2026"`, `speakerId: "sleuth"`)
 *   spanning `zone_5a1_lands_end_terrace`, `zone_5a2_sutro_baths_ruins`,
 *   `zone_5a3_basalt_sea_cave`, `zone_3c_penny_arcade`, and `zone_1c_guest_bedroom`.
 * - `ACT3_1907_INSPECTION_BARKS` (`18` barks, `era: "1907"`, `speakerId: "sleuth_1907"`)
 *   spanning `zone_5b1_1907_ocean_parlor`, `zone_5b2_1907_camera_obscura`, and
 *   `zone_5b3_1907_edison_dynamo` in `{{throwbackProtagonist.fullName}}`'s poised 1907
 *   electrical drafter & Sutro Estate archivist voice.
 */

export const ACT3_2026_INSPECTION_BARKS: readonly InspectionBark[] = [
  // --- Zone 5A-1: Lands End Observation Terrace & Cliffside Facade ---
  {
    barkId: "bark_act3_2026_terrace_seal_rocks",
    act: 3,
    era: "2026",
    zoneId: "zone_5a1_lands_end_terrace",
    hotspotId: "hotspot_lands_end_seal_rocks_overlook",
    line: {
      lineId: "bark_act3_sutro_001",
      speakerId: "sleuth",
      text: "Seal Rocks right out in the whitewater—no wonder 19th-century ships needed Point Lobos semaphore lookouts in this fog.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Breezy coastal observation over distant crashing surf",
        speakingRate: 1.0,
        roomImpulseReverb: "coastal_open_air_fog",
        portraitEmotion: "curious",
      },
    },
  },
  {
    barkId: "bark_act3_2026_terrace_binoculars_unpaid",
    act: 3,
    era: "2026",
    zoneId: "zone_5a1_lands_end_terrace",
    hotspotId: "hotspot_lands_end_coin_binoculars",
    condition: {
      forbiddenFlags: ["used_lands_end_coin_binoculars"],
    },
    line: {
      lineId: "bark_act3_sutro_002",
      speakerId: "sleuth",
      text: "Heavy brass coastal binoculars—and the shutter's down until I feed it a twenty-five-cent piece.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Lightly wry observation tapping a coin-operated viewer",
        speakingRate: 1.02,
        roomImpulseReverb: "coastal_open_air_fog",
        sfxCueBefore: "sfx_locked_latch_rattle",
        portraitEmotion: "amused",
      },
    },
  },
  {
    barkId: "bark_act3_2026_terrace_cliff_house_history",
    act: 3,
    era: "2026",
    zoneId: "zone_5a1_lands_end_terrace",
    hotspotId: "hotspot_cliff_house_timeline_plaque",
    line: {
      lineId: "bark_act3_sutro_003",
      speakerId: "sleuth",
      text: "Adolph Sutro's eight-story Victorian chateau survived the 1906 earthquake intact—only to burn down during electrical renovations on September 7th, 1907.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Absorbed historical interest, connecting archive clues",
        speakingRate: 0.99,
        roomImpulseReverb: "coastal_open_air_fog",
        portraitEmotion: "curious",
      },
    },
  },
  {
    barkId: "bark_act3_2026_terrace_wayfarer_dropoff",
    act: 3,
    era: "2026",
    zoneId: "zone_5a1_lands_end_terrace",
    hotspotId: "hotspot_lands_end_wayfarer_curb",
    line: {
      lineId: "bark_act3_sutro_004",
      speakerId: "sleuth",
      text: "Even out here at the edge of the Pacific, {{seriesEasterEggs.autonomousTaxiBrand}} cruisers glide through the mist with those roof LiDAR domes spinning nonstop.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Observant, noting the spinning roof sensor in the fog",
        speakingRate: 1.01,
        roomImpulseReverb: "coastal_open_air_fog",
        portraitEmotion: "curious",
      },
    },
  },

  // --- Zone 5A-2: Sutro Baths Ruins & Tidal Sluice Pools ---
  {
    barkId: "bark_act3_2026_sutro_gate4_missing_wheel",
    act: 3,
    era: "2026",
    zoneId: "zone_5a2_sutro_baths_ruins",
    hotspotId: "hotspot_sutro_sluice_gate_4_stem",
    condition: {
      forbiddenFlags: ["solved_puzzle_17_sutro_sluice"],
    },
    line: {
      lineId: "bark_act3_sutro_005",
      speakerId: "sleuth",
      text: "{{protagonist.catchphrases.needKey}} Gate Four's square valve stem is stripped bare—I can't turn that rusted worm-screw by hand.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Practical sleuth tugging a stubborn iron valve stem",
        speakingRate: 1.01,
        roomImpulseReverb: "coastal_open_air_fog",
        sfxCueBefore: "sfx_locked_latch_rattle",
        portraitEmotion: "determined",
      },
    },
  },
  {
    barkId: "bark_act3_2026_sutro_west_seawall",
    act: 3,
    era: "2026",
    zoneId: "zone_5a2_sutro_baths_ruins",
    hotspotId: "hotspot_sutro_west_seawall_weir",
    line: {
      lineId: "bark_act3_sutro_006",
      speakerId: "sleuth",
      text: "The west concrete seawall is notched at five feet—if I transfer too much water into this basin at once, the ocean swell will wash right back over it.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Careful hydraulic deduction studying mossy concrete watermarks",
        speakingRate: 1.0,
        roomImpulseReverb: "coastal_open_air_fog",
        portraitEmotion: "curious",
      },
    },
  },
  {
    barkId: "bark_act3_2026_sutro_roman_tide_marks",
    act: 3,
    era: "2026",
    zoneId: "zone_5a2_sutro_baths_ruins",
    hotspotId: "hotspot_sutro_roman_tide_gauge",
    line: {
      lineId: "bark_act3_sutro_007",
      speakerId: "sleuth",
      text: "Carved Roman numerals in the 1896 masonry—mark 'I' sits just below the iron grate of the Point Lobos intake tunnel.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Crisp, observant tone reading barnacle-rimmed depth carvings",
        speakingRate: 1.0,
        roomImpulseReverb: "coastal_open_air_fog",
        portraitEmotion: "curious",
      },
    },
  },
  {
    barkId: "bark_act3_2026_sutro_flooded_cave_mouth",
    act: 3,
    era: "2026",
    zoneId: "zone_5a2_sutro_baths_ruins",
    hotspotId: "hotspot_sutro_sea_cave_arch",
    condition: {
      forbiddenFlags: ["passage_5a3_point_lobos_cave_open"],
    },
    line: {
      lineId: "bark_act3_sutro_008",
      speakerId: "sleuth",
      text: "Cold Pacific surge is still chest-deep across that basalt tunnel entrance. I have to drop the threshold pool below a foot and a half first.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Cautious respect for icy Northern California surf",
        speakingRate: 1.0,
        roomImpulseReverb: "coastal_open_air_fog",
        portraitEmotion: "neutral",
      },
    },
  },
  {
    barkId: "bark_act3_2026_sutro_glass_roof_ironwork",
    act: 3,
    era: "2026",
    zoneId: "zone_5a2_sutro_baths_ruins",
    hotspotId: "hotspot_sutro_rusted_truss_stumps",
    line: {
      lineId: "bark_act3_sutro_009",
      speakerId: "sleuth",
      text: "Hard to believe three acres of stained glass and ten thousand bathers once echoed right above these mossy foundations.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Reflective, atmospheric wonder amid coastal ruins",
        speakingRate: 0.97,
        roomImpulseReverb: "coastal_open_air_fog",
        portraitEmotion: "neutral",
      },
    },
  },

  // --- Zone 5A-3: Point Lobos Basalt Sea-Cave ---
  {
    barkId: "bark_act3_2026_seacave_survey_benchmark",
    act: 3,
    era: "2026",
    zoneId: "zone_5a3_basalt_sea_cave",
    hotspotId: "hotspot_seacave_1896_benchmark",
    line: {
      lineId: "bark_act3_sutro_010",
      speakerId: "sleuth",
      text: "{{protagonist.catchphrases.clueFound}} Chiseled straight into the black basalt: 'SUTRO TUNNEL DATUM 1896 — A. {{throwbackProtagonist.lastName}}, ELEC. ENG. 1907.'",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Hushed, echoing discovery tracing carved stone letters",
        speakingRate: 0.98,
        roomImpulseReverb: "basalt_sea_cave_surf",
        portraitEmotion: "curious",
      },
    },
  },
  {
    barkId: "bark_act3_2026_seacave_locked_copper_box",
    act: 3,
    era: "2026",
    zoneId: "zone_5a3_basalt_sea_cave",
    hotspotId: "hotspot_seacave_copper_chest_latch",
    condition: {
      forbiddenFlags: ["act3_1907_started"],
    },
    line: {
      lineId: "bark_act3_sutro_011",
      speakerId: "sleuth",
      text: "{{protagonist.catchphrases.locked}} Green verdigris outside, fresh cable-car axle grease on the hinges—someone checked on this dispatch chest recently.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Intrigued low voice inside a resonant sea tunnel",
        speakingRate: 0.99,
        roomImpulseReverb: "basalt_sea_cave_surf",
        sfxCueBefore: "sfx_locked_latch_rattle",
        portraitEmotion: "suspicious",
      },
    },
  },
  {
    barkId: "bark_act3_2026_seacave_collapsed_cliff_stair",
    act: 3,
    era: "2026",
    zoneId: "zone_5a3_basalt_sea_cave",
    hotspotId: "hotspot_seacave_collapsed_1907_stair",
    line: {
      lineId: "bark_act3_sutro_012",
      speakerId: "sleuth",
      text: "Charred iron stair brackets leading straight up into collapsed rubble—that used to be the emergency service stair into the 1907 Cliff House dynamo room!",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Keen architectural observation shining her flashlight upward",
        speakingRate: 1.01,
        roomImpulseReverb: "basalt_sea_cave_surf",
        portraitEmotion: "curious",
      },
    },
  },
  {
    barkId: "bark_act3_2026_seacave_ocean_blowhole",
    act: 3,
    era: "2026",
    zoneId: "zone_5a3_basalt_sea_cave",
    hotspotId: "hotspot_seacave_west_surf_window",
    line: {
      lineId: "bark_act3_sutro_013",
      speakerId: "sleuth",
      text: "Every seventh swell turns the west opening of this tunnel into a natural pipe organ. Better finish my work before high tide returns.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Respectful urgency listening to booming ocean acoustics",
        speakingRate: 1.0,
        roomImpulseReverb: "basalt_sea_cave_surf",
        portraitEmotion: "urgent",
      },
    },
  },

  // --- Zone 3C: Wharf Penny Arcade (Act III Return) ---
  {
    barkId: "bark_act3_2026_arcade_pinhole_ir_glint",
    act: 3,
    era: "2026",
    zoneId: "zone_3c_penny_arcade",
    hotspotId: "hotspot_oracle_left_eye_pinhole",
    condition: {
      requiredFlags: ["finished_1907_throwback"],
      forbiddenFlags: ["solved_puzzle_18_hacked_oracle"],
    },
    line: {
      lineId: "bark_act3_sutro_014",
      speakerId: "sleuth",
      text: "Right behind the fortune-teller's painted porcelain iris is a faint ruby glint—an 850-nanometer infrared emitter wired to an edge-AI camera.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Sharp close-up tech inspection over arcade calliope hum",
        speakingRate: 1.01,
        roomImpulseReverb: "penny_arcade_wooden_hall",
        sfxCueBefore: "sfx_oracle_servo_whir",
        portraitEmotion: "suspicious",
      },
    },
  },
  {
    barkId: "bark_act3_2026_arcade_1907_cam_spindles",
    act: 3,
    era: "2026",
    zoneId: "zone_3c_penny_arcade",
    hotspotId: "hotspot_oracle_brass_cam_housing",
    condition: {
      requiredFlags: ["finished_1907_throwback"],
    },
    line: {
      lineId: "bark_act3_sutro_015",
      speakerId: "sleuth",
      text: "Look at the tiny 'A.V. 1907' punch mark on the fifth cam spindle—the exact brass escapement I set as {{throwbackProtagonist.fullName}}!",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Thrilled recognition bridging 1907 memory and 2026 reality",
        speakingRate: 1.02,
        roomImpulseReverb: "penny_arcade_wooden_hall",
        portraitEmotion: "curious",
      },
    },
  },
  {
    barkId: "bark_act3_2026_arcade_restored_oracle",
    act: 3,
    era: "2026",
    zoneId: "zone_3c_penny_arcade",
    hotspotId: "hotspot_oracle_restored_fortune_slot",
    condition: {
      requiredFlags: ["solved_puzzle_18_hacked_oracle"],
    },
    line: {
      lineId: "bark_act3_sutro_016",
      speakerId: "sleuth",
      text: "With {{suspects.suspect_palace.companyName}}'s spy board unplugged, she's back to dealing honest paper fortunes on pure 1907 clockwork.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Warm, satisfied smile admiring restored antique machinery",
        speakingRate: 1.0,
        roomImpulseReverb: "penny_arcade_wooden_hall",
        sfxCueBefore: "sfx_coin_slot_clink",
        portraitEmotion: "amused",
      },
    },
  },

  // --- Zone 1C: Sleuth's Guest Bedroom (Act III LiDAR Forensics) ---
  {
    barkId: "bark_act3_2026_bedroom_steiner_alley_sightline",
    act: 3,
    era: "2026",
    zoneId: "zone_1c_guest_bedroom",
    hotspotId: "hotspot_bedroom_alley_window_angle",
    condition: {
      requiredFlags: ["subpoena_wayfarer_received"],
    },
    line: {
      lineId: "bark_act3_sutro_017",
      speakerId: "sleuth",
      text: "Looking down at Steiner Street from here, a {{seriesEasterEggs.autonomousTaxiBrand}} EV turning at the corner had an unobstructed laser line-of-sight straight into that alley mouth.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Analytical geometry check out the Victorian bay window",
        speakingRate: 1.0,
        roomImpulseReverb: "victorian_wood_parlor",
        portraitEmotion: "curious",
      },
    },
  },
  {
    barkId: "bark_act3_2026_bedroom_lidar_drive_status",
    act: 3,
    era: "2026",
    zoneId: "zone_1c_guest_bedroom",
    hotspotId: "hotspot_forensic_lidar_tablet",
    condition: {
      requiredFlags: ["solved_puzzle_20_wayfarer_lidar"],
    },
    line: {
      lineId: "bark_act3_sutro_018",
      speakerId: "sleuth",
      text: "Signed SHA-256 fleet telemetry doesn't lie: planted {{suspects.suspect_wharf.lastName}} cufflink at the curb, federal Presidio roof rack on the getaway SUV.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Crisp, ironclad forensic certainty",
        speakingRate: 1.01,
        roomImpulseReverb: "victorian_wood_parlor",
        portraitEmotion: "determined",
      },
    },
  },
];

export const ACT3_1907_INSPECTION_BARKS: readonly InspectionBark[] = [
  // --- Zone 5B-1: 1907 Grand Ocean Parlor & Arcade Promenade ---
  {
    barkId: "bark_act3_1907_parlor_storm_shutters",
    act: 3,
    era: "1907",
    zoneId: "zone_5b1_1907_ocean_parlor",
    hotspotId: "hotspot_1907_west_veranda_shutters",
    line: {
      lineId: "bark_act3_1907_cliff_001",
      speakerId: "sleuth_1907",
      text: "Iron jimmy-bars scraping at the redwood casement—the Barbary Ring's men think an empty resort after midnight means an unguarded prize.",
      voiceMeta: {
        googleVoicePreset: "ada_1907_victorian_mezzo",
        stylePrompt: "Poised, steel-spined 1907 electrical drafter whispering near rattling shutters",
        speakingRate: 0.99,
        roomImpulseReverb: "cliff_house_1907_parlor",
        sfxCueBefore: "sfx_locked_latch_rattle",
        portraitEmotion: "urgent",
      },
    },
  },
  {
    barkId: "bark_act3_1907_parlor_gas_and_arc_clash",
    act: 3,
    era: "1907",
    zoneId: "zone_5b1_1907_ocean_parlor",
    hotspotId: "hotspot_1907_hybrid_gasolier",
    line: {
      lineId: "bark_act3_1907_cliff_002",
      speakerId: "sleuth_1907",
      text: "Amber Welsbach gas mantles side by side with my new 115-volt Edison incandescent loops—two centuries sharing one brass chandelier.",
      voiceMeta: {
        googleVoicePreset: "ada_1907_victorian_mezzo",
        stylePrompt: "Affectionate professional pride in early electrical engineering",
        speakingRate: 0.98,
        roomImpulseReverb: "cliff_house_1907_parlor",
        portraitEmotion: "amused",
      },
    },
  },
  {
    barkId: "bark_act3_1907_parlor_renovation_blueprints",
    act: 3,
    era: "1907",
    zoneId: "zone_5b1_1907_ocean_parlor",
    hotspotId: "hotspot_1907_drafting_trestle",
    line: {
      lineId: "bark_act3_1907_cliff_003",
      speakerId: "sleuth_1907",
      text: "My linen feeder schematics for the Sutro estate—every conduit neatly sleeved in porcelain tubes, though the chimney masons left tar buckets far too close to the flue.",
      voiceMeta: {
        googleVoicePreset: "ada_1907_victorian_mezzo",
        stylePrompt: "Fastidious Victorian drafter noting a real historical fire hazard",
        speakingRate: 1.0,
        roomImpulseReverb: "cliff_house_1907_parlor",
        sfxCueBefore: "sfx_telegraph_paper_rustle",
        portraitEmotion: "suspicious",
      },
    },
  },
  {
    barkId: "bark_act3_1907_parlor_cash_register",
    act: 3,
    era: "1907",
    zoneId: "zone_5b1_1907_ocean_parlor",
    hotspotId: "hotspot_1907_brass_ncr_register",
    line: {
      lineId: "bark_act3_1907_cliff_004",
      speakerId: "sleuth_1907",
      text: "Empty till drawers set open for the renovation closure. Let those waterfront thieves waste ten minutes prying at the dining-room safe.",
      voiceMeta: {
        googleVoicePreset: "ada_1907_victorian_mezzo",
        stylePrompt: "Dry, clever composure amidst rising coastal storm tension",
        speakingRate: 0.99,
        roomImpulseReverb: "cliff_house_1907_parlor",
        portraitEmotion: "amused",
      },
    },
  },
  {
    barkId: "bark_act3_1907_arcade_dray_manifest",
    act: 3,
    era: "1907",
    zoneId: "zone_5b1_1907_ocean_parlor",
    hotspotId: "hotspot_1907_dray_wagon_tags",
    line: {
      lineId: "bark_act3_1907_cliff_005",
      speakerId: "sleuth_1907",
      text: "Shipping tag signed for six o'clock tomorrow morning: 'Lot 4 — Sutro Mechanical Arcade Automatons to Market Street Storage.' Right out from under the syndicate's noses.",
      voiceMeta: {
        googleVoicePreset: "ada_1907_victorian_mezzo",
        stylePrompt: "Quietly triumphant planner checking her escape logistics",
        speakingRate: 1.0,
        roomImpulseReverb: "cliff_house_1907_parlor",
        portraitEmotion: "determined",
      },
    },
  },
  {
    barkId: "bark_act3_1907_arcade_oracle_cabinet_unsealed",
    act: 3,
    era: "1907",
    zoneId: "zone_5b1_1907_ocean_parlor",
    hotspotId: "hotspot_1907_golden_gate_oracle",
    condition: {
      forbiddenFlags: ["solved_puzzle_11_1907_camera_obscura"],
    },
    line: {
      lineId: "bark_act3_1907_cliff_006",
      speakerId: "sleuth_1907",
      text: "'The Golden Gate Oracle'—her five brass cam spindles are oiled and waiting, but I cannot lock the escapement until I read the cutter's prime-tooth code from the turret.",
      voiceMeta: {
        googleVoicePreset: "ada_1907_victorian_mezzo",
        stylePrompt: "Thoughtful precision inspecting gleaming beveled glass and mahogany",
        speakingRate: 0.98,
        roomImpulseReverb: "cliff_house_1907_parlor",
        sfxCueBefore: "sfx_oracle_servo_whir",
        portraitEmotion: "curious",
      },
    },
  },

  // --- Zone 5B-3: 1907 Cliffside Edison Dynamo & Pneumatics Room ---
  {
    barkId: "bark_act3_1907_dynamo_sparking_commutator",
    act: 3,
    era: "1907",
    zoneId: "zone_5b3_1907_edison_dynamo",
    hotspotId: "hotspot_1907_dynamo_b_commutator",
    condition: {
      forbiddenFlags: ["solved_puzzle_04_1907_edison_dynamo"],
    },
    line: {
      lineId: "bark_act3_1907_cliff_007",
      speakerId: "sleuth_1907",
      text: "Worn carbon brushes chattering against the copper commutator bars—if I throw the paralleling switch like that, the reverse current will weld the knife blades shut!",
      voiceMeta: {
        googleVoicePreset: "ada_1907_victorian_mezzo",
        stylePrompt: "Sharp electrical diagnosis over humming bipolar generators",
        speakingRate: 1.02,
        roomImpulseReverb: "victorian_brick_cellar",
        sfxCueBefore: "sfx_electric_arc_buzz",
        portraitEmotion: "urgent",
      },
    },
  },
  {
    barkId: "bark_act3_1907_dynamo_weston_voltmeters",
    act: 3,
    era: "1907",
    zoneId: "zone_5b3_1907_edison_dynamo",
    hotspotId: "hotspot_1907_marble_weston_gauges",
    line: {
      lineId: "bark_act3_1907_cliff_008",
      speakerId: "sleuth_1907",
      text: "Twin Weston illuminated-dial DC voltmeters mounted on Vermont marble. Both needles must settle squarely on 115 volts before the turret hoist circuit can close.",
      voiceMeta: {
        googleVoicePreset: "ada_1907_victorian_mezzo",
        stylePrompt: "Clear, authoritative technical precision",
        speakingRate: 0.99,
        roomImpulseReverb: "victorian_brick_cellar",
        portraitEmotion: "curious",
      },
    },
  },
  {
    barkId: "bark_act3_1907_dynamo_pneumatic_hoist_unpowered",
    act: 3,
    era: "1907",
    zoneId: "zone_5b3_1907_edison_dynamo",
    hotspotId: "hotspot_1907_pneumatic_lens_hoist",
    condition: {
      forbiddenFlags: ["solved_puzzle_04_1907_edison_dynamo"],
    },
    line: {
      lineId: "bark_act3_1907_cliff_009",
      speakerId: "sleuth_1907",
      text: "The brass carrier holding the Camera Obscura meniscus lens is stalled halfway up the tube—no blower pressure until the parallel DC bus is live.",
      voiceMeta: {
        googleVoicePreset: "ada_1907_victorian_mezzo",
        stylePrompt: "Focused problem-solving tapping a silent brass pneumatic tube",
        speakingRate: 1.0,
        roomImpulseReverb: "victorian_brick_cellar",
        sfxCueBefore: "sfx_locked_latch_rattle",
        portraitEmotion: "determined",
      },
    },
  },
  {
    barkId: "bark_act3_1907_dynamo_magda_chalk_slate",
    act: 3,
    era: "1907",
    zoneId: "zone_5b3_1907_edison_dynamo",
    hotspotId: "hotspot_1907_apprentice_chalk_slate",
    line: {
      lineId: "bark_act3_1907_cliff_010",
      speakerId: "sleuth_1907",
      text: "Young Magda {{suspects.suspect_cable.lastName}}'s neat chalk log: 'Blower packed with whale-oil tallow, 5:30 PM.' Best apprentice on the Pacific coast.",
      voiceMeta: {
        googleVoicePreset: "ada_1907_victorian_mezzo",
        stylePrompt: "Warm mentor pride reading a neat slate board",
        speakingRate: 0.98,
        roomImpulseReverb: "victorian_brick_cellar",
        portraitEmotion: "amused",
      },
    },
  },
  {
    barkId: "bark_act3_1907_dynamo_steam_governor",
    act: 3,
    era: "1907",
    zoneId: "zone_5b3_1907_edison_dynamo",
    hotspotId: "hotspot_1907_centrifugal_governor",
    line: {
      lineId: "bark_act3_1907_cliff_011",
      speakerId: "sleuth_1907",
      text: "Spinning brass flyball governor—every ocean gust down the boiler stack nudges the RPM unless the field rheostat compensates.",
      voiceMeta: {
        googleVoicePreset: "ada_1907_victorian_mezzo",
        stylePrompt: "Attentive mechanical ear listening to smooth brass rotation",
        speakingRate: 1.0,
        roomImpulseReverb: "victorian_brick_cellar",
        portraitEmotion: "curious",
      },
    },
  },
  {
    barkId: "bark_act3_1907_dynamo_seacave_escape_door",
    act: 3,
    era: "1907",
    zoneId: "zone_5b3_1907_edison_dynamo",
    hotspotId: "hotspot_1907_emergency_seacave_stair",
    condition: {
      forbiddenFlags: ["solved_puzzle_11_1907_camera_obscura"],
    },
    line: {
      lineId: "bark_act3_1907_cliff_012",
      speakerId: "sleuth_1907",
      text: "My escape stair down into Mr. Sutro's basalt sea-cave. I dare not bolt that iron door behind me until the Sea-Cliff Ring is safely hidden upstairs!",
      voiceMeta: {
        googleVoicePreset: "ada_1907_victorian_mezzo",
        stylePrompt: "Resolute discipline refusing to flee before her duty is finished",
        speakingRate: 1.01,
        roomImpulseReverb: "victorian_brick_cellar",
        portraitEmotion: "determined",
      },
    },
  },

  // --- Zone 5B-2: Eighth-Story Turret Camera Obscura ---
  {
    barkId: "bark_act3_1907_obscura_concave_table",
    act: 3,
    era: "1907",
    zoneId: "zone_5b2_1907_camera_obscura",
    hotspotId: "hotspot_1907_concave_projection_table",
    condition: {
      forbiddenFlags: ["solved_puzzle_11_1907_camera_obscura"],
    },
    line: {
      lineId: "bark_act3_1907_cliff_013",
      speakerId: "sleuth_1907",
      text: "Without the secondary meniscus lens seated overhead, the storm breakers and lantern flashes are just blurred ribbons of silver across the plaster.",
      voiceMeta: {
        googleVoicePreset: "ada_1907_victorian_mezzo",
        stylePrompt: "Hushed optical assessment in the darkened circular turret",
        speakingRate: 0.97,
        roomImpulseReverb: "turret_camera_obscura_1907",
        portraitEmotion: "curious",
      },
    },
  },
  {
    barkId: "bark_act3_1907_obscura_periscope_wheel",
    act: 3,
    era: "1907",
    zoneId: "zone_5b2_1907_camera_obscura",
    hotspotId: "hotspot_1907_turret_mirror_crank",
    line: {
      lineId: "bark_act3_1907_cliff_014",
      speakerId: "sleuth_1907",
      text: "Turning this brass bevel wheel sweeps the rooftop mirror three hundred and sixty degrees from Mile Rock Lighthouse to the Golden Gate narrows.",
      voiceMeta: {
        googleVoicePreset: "ada_1907_victorian_mezzo",
        stylePrompt: "Quiet admiration for precision Victorian optics",
        speakingRate: 0.98,
        roomImpulseReverb: "turret_camera_obscura_1907",
        sfxCueBefore: "sfx_camera_obscura_lens_slide",
        portraitEmotion: "curious",
      },
    },
  },
  {
    barkId: "bark_act3_1907_obscura_seal_rocks_projection",
    act: 3,
    era: "1907",
    zoneId: "zone_5b2_1907_camera_obscura",
    hotspotId: "hotspot_1907_projected_cutter_horizon",
    condition: {
      requiredFlags: ["solved_puzzle_11_1907_camera_obscura"],
    },
    line: {
      lineId: "bark_act3_1907_cliff_015",
      speakerId: "sleuth_1907",
      text: "Crystal clear even through driving rain—Captain Forsyth's cutter just dipped her bow lantern twice to confirm receipt!",
      voiceMeta: {
        googleVoicePreset: "ada_1907_victorian_mezzo",
        stylePrompt: "Warm relief watching the live projected ship turn safely seaward",
        speakingRate: 1.0,
        roomImpulseReverb: "turret_camera_obscura_1907",
        portraitEmotion: "determined",
      },
    },
  },
  {
    barkId: "bark_act3_1907_obscura_azimuth_niche_locked",
    act: 3,
    era: "1907",
    zoneId: "zone_5b2_1907_camera_obscura",
    hotspotId: "hotspot_1907_periscope_ring_niche",
    condition: {
      forbiddenFlags: ["solved_puzzle_11_1907_camera_obscura"],
    },
    line: {
      lineId: "bark_act3_1907_cliff_016",
      speakerId: "sleuth_1907",
      text: "The azimuth collar hiding the Sea-Cliff Ring only unlatches when the turret mirror locks onto the true offshore semaphore bearing.",
      voiceMeta: {
        googleVoicePreset: "ada_1907_victorian_mezzo",
        stylePrompt: "Poised, secretive whisper checking the brass collar",
        speakingRate: 0.98,
        roomImpulseReverb: "turret_camera_obscura_1907",
        sfxCueBefore: "sfx_locked_latch_rattle",
        portraitEmotion: "suspicious",
      },
    },
  },
  {
    barkId: "bark_act3_1907_obscura_stained_glass_gale",
    act: 3,
    era: "1907",
    zoneId: "zone_5b2_1907_camera_obscura",
    hotspotId: "hotspot_1907_turret_blackout_shutter",
    line: {
      lineId: "bark_act3_1907_cliff_017",
      speakerId: "sleuth_1907",
      text: "Listen to that gale howling past the eighth-story spire—two hundred feet straight down into foaming surf if a shingle lets go.",
      voiceMeta: {
        googleVoicePreset: "ada_1907_victorian_mezzo",
        stylePrompt: "Evocative, atmospheric hush high in the storm-swept tower",
        speakingRate: 0.96,
        roomImpulseReverb: "turret_camera_obscura_1907",
        portraitEmotion: "eerie",
      },
    },
  },
  {
    barkId: "bark_act3_1907_obscura_sketchbook_notes",
    act: 3,
    era: "1907",
    zoneId: "zone_5b2_1907_camera_obscura",
    hotspotId: "hotspot_1907_ada_engineering_ledger",
    line: {
      lineId: "bark_act3_1907_cliff_018",
      speakerId: "sleuth_1907",
      text: "Every wire gauge and prime gear ratio logged in waterproof India ink—so even if this chateau falls tomorrow, a sharp mind can follow my trail.",
      voiceMeta: {
        googleVoicePreset: "ada_1907_victorian_mezzo",
        stylePrompt: "Foresighted, quietly resolute archivist",
        speakingRate: 0.98,
        roomImpulseReverb: "turret_camera_obscura_1907",
        sfxCueAfter: "sfx_notebook_pencil_jot",
        portraitEmotion: "determined",
      },
    },
  },
];

export const ACT3_INSPECTION_BARKS: readonly InspectionBark[] = [
  ...ACT3_2026_INSPECTION_BARKS,
  ...ACT3_1907_INSPECTION_BARKS,
];
