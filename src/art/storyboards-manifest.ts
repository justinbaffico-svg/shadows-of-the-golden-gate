/** Staging bible §5. Missing files deliberately use the Director fog fallback. */
export interface StoryboardAsset {
  readonly src: string;
  readonly alt: string;
  readonly available: boolean;
  readonly variants?: Readonly<Record<string, string>>;
}
export const STORYBOARD_MANIFEST: Readonly<Record<string, StoryboardAsset>> = {
  "P01_case_desk_riverview": {
    "src": "/assets/art/storyboards/P01_case_desk_riverview.webp",
    "alt": "A detective's case desk on a rainy evening: notebook, magnifier, a cream envelope with an Alamo Square postmark",
    "available": true
  },
  "P02_aerial_fog_painted_ladies": {
    "src": "/assets/art/storyboards/P02_aerial_fog_painted_ladies.webp",
    "alt": "Aerial at twilight, fog rolling over the Alamo Square Painted Ladies, downtown skyline and Golden Gate silhouette beyond",
    "available": true
  },
  "P03_wayfarer_cresting_steiner": {
    "src": "/assets/art/storyboards/P03_wayfarer_cresting_steiner.webp",
    "alt": "A white autonomous robotaxi with a spinning roof LiDAR dome cresting steep Steiner Street in mist, Victorians on both sides",
    "available": true
  },
  "P04_714_gate_twilight": {
    "src": "/assets/art/storyboards/P04_714_gate_twilight.webp",
    "alt": "The wrought-iron gate of a Queen Anne Victorian marked #714, police tape, gaslit porch; a robotaxi passes behind",
    "available": true
  },
  "P05_cable_car_hyde_descent": {
    "src": "/assets/art/storyboards/P05_cable_car_hyde_descent.webp",
    "alt": "A Powell-Hyde cable car descending toward the bay and Alcatraz in fog, bell rope swinging",
    "available": true
  },
  "P06_wayfarer_backseat_fog": {
    "src": "/assets/art/storyboards/P06_wayfarer_backseat_fog.webp",
    "alt": "The view from the back seat of a robotaxi: tablet glow, fog-smeared windshield, Victorian streets",
    "available": true
  },
  "P07_coastal_trail_eucalyptus": {
    "src": "/assets/art/storyboards/P07_coastal_trail_eucalyptus.webp",
    "alt": "A coastal trail through dripping eucalyptus toward Fort Point under the bridge",
    "available": true
  },
  "P08_alamo_dusk_or_dawn": {
    "src": "/assets/art/storyboards/P08_alamo_dusk_or_dawn.webp",
    "alt": "The Painted Ladies at dusk (night) and at dawn (day): two variants",
    "available": true,
    "variants": {
      "day": "/assets/art/storyboards/P08_alamo_dusk_or_dawn__day.webp",
      "night": "/assets/art/storyboards/P08_alamo_dusk_or_dawn__night.webp"
    }
  },
  "P09_diary_inside_cover_otis_note": {
    "src": "/assets/art/storyboards/P09_diary_inside_cover_otis_note.webp",
    "alt": "Close-up of an inside cover of Morocco leather stamped A. VANCE; a modern pencil note in block letters",
    "available": true
  },
  "P10_1907_cliff_house_storm_plate": {
    "src": "/assets/art/storyboards/P10_1907_cliff_house_storm_plate.webp",
    "alt": "The 8-story Victorian Gingerbread Cliff House on its cliff in a thunderstorm, gaslit windows, surf below. Deliver a monochrome variant and a color variant",
    "available": true,
    "variants": {
      "monochrome": "/assets/art/storyboards/P10_1907_cliff_house_storm_plate__monochrome.webp",
      "color": "/assets/art/storyboards/P10_1907_cliff_house_storm_plate__color.webp"
    }
  },
  "P11_dray_wagons_predawn": {
    "src": "/assets/art/storyboards/P11_dray_wagons_predawn.webp",
    "alt": "1907 teamsters' dray wagons on Point Lobos Avenue in predawn mist, crated arcade cabinets",
    "available": true
  },
  "P12_ada_seals_copper_chest": {
    "src": "/assets/art/storyboards/P12_ada_seals_copper_chest.webp",
    "alt": "{{throwbackProtagonist.fullName}}, seen from behind by lantern light, sealing a copper chest in a basalt sea tunnel",
    "available": true
  },
  "P13_cliff_house_ablaze_dawn": {
    "src": "/assets/art/storyboards/P13_cliff_house_ablaze_dawn.webp",
    "alt": "The Cliff House burning at dawn, seen from Ocean Beach, Sept 7, 1907",
    "available": true
  },
  "P14_lidar_frame_041818": {
    "src": "/assets/art/storyboards/P14_lidar_frame_041818.webp",
    "alt": "A neon-cyan LiDAR point-cloud street scene: a figure leaving an alley with an octagonal case, a small object dropped at the curb, fog as sparse noise",
    "available": true
  },
  "P15_lidar_suv_roof_rack": {
    "src": "/assets/art/storyboards/P15_lidar_suv_roof_rack.webp",
    "alt": "A point-cloud SUV with a distinctive government roof rack",
    "available": true
  },
  "P16_mel_spectrogram_seams": {
    "src": "/assets/art/storyboards/P16_mel_spectrogram_seams.webp",
    "alt": "A scientific mel-spectrogram with three bright vertical seams above 8 kHz and a faint low harmonic band",
    "available": true
  },
  "P17_speedboat_wakes_to_alcatraz": {
    "src": "/assets/art/storyboards/P17_speedboat_wakes_to_alcatraz.webp",
    "alt": "Night, twin speedboat wakes from the Marina into a fog bank, the Alcatraz searchlight sweeping",
    "available": true
  },
  "P18_sf_layers_triptych": {
    "src": "/assets/art/storyboards/P18_sf_layers_triptych.webp",
    "alt": "A vertical triptych: 1854 brick vault, 1907 brass clockwork, 2026 glowing code over fog",
    "available": true
  },
  "P19_cleared_cast_morning": {
    "src": "/assets/art/storyboards/P19_cleared_cast_morning.webp",
    "alt": "The sunlit Victorian parlor with the cleared cast gathered around a restored display case",
    "available": true
  },
  "P20_lighthouse_postscript": {
    "src": "/assets/art/storyboards/P20_lighthouse_postscript.webp",
    "alt": "A weathered envelope from a Pacific-coast lighthouse, sealing wax, fog at the window",
    "available": true
  },
  "P21_launch_into_fog": {
    "src": "/assets/art/storyboards/P21_launch_into_fog.webp",
    "alt": "A small harbor launch leaving Pier 43 into fog, Alcatraz searchlight ahead, a figure at the helm",
    "available": true
  }
};
export function getStoryboardAsset(panelId: string, variant?: string): StoryboardAsset | undefined {
  const asset = STORYBOARD_MANIFEST[panelId];
  return asset && variant && asset.variants?.[variant] ? { ...asset, src: asset.variants[variant] } : asset;
}
