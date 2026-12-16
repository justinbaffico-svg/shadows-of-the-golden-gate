/** Full-body, alpha-tested standees: staging bible §6. */
export interface StandeeAsset { readonly src: string; readonly available: boolean; readonly heightMeters?: number; readonly widthMeters?: number; /** Temporary same-character pose reuse, reported in QA. */ readonly sourcePose?: string }
export interface StandeeCharacter { readonly heightMeters: number; readonly poses: Readonly<Record<string, StandeeAsset>> }
export const STANDEE_CAPS = { mobile: 3, laptop: 5, ultra: 6 } as const;
export const STANDEE_MANIFEST: Readonly<Record<string, StandeeCharacter>> = {
  "suspect_victorian": {
    "heightMeters": 1.8,
    "poses": {
      "julian_kneel_spirit_level": {
        "src": "/assets/art/standees/suspect_victorian__julian_kneel_spirit_level.webp",
        "available": true,
        "heightMeters": 1.3,
        "widthMeters": 0.96
      },
      "julian_workbench_standing": {
        "src": "/assets/art/standees/suspect_victorian__julian_workbench_standing.webp",
        "available": true,
        "widthMeters": 1.2
      },
      "julian_cellar_dumbwaiter": {
        "src": "/assets/art/standees/suspect_victorian__julian_cellar_dumbwaiter.webp",
        "available": true,
        "widthMeters": 1.2
      },
      "julian_epilogue_mahogany_case": {
        "src": "/assets/art/standees/suspect_victorian__julian_epilogue_mahogany_case.webp",
        "available": true,
        "widthMeters": 1.2
      }
    }
  },
  "suspect_presidio": {
    "heightMeters": 1.72,
    "poses": {
      "tessa_desk_reading": {
        "src": "/assets/art/standees/suspect_presidio__tessa_desk_reading.webp",
        "available": true,
        "widthMeters": 1.1467
      },
      "tessa_broadway_confront": {
        "src": "/assets/art/standees/suspect_presidio__tessa_broadway_confront.webp",
        "available": true,
        "widthMeters": 1.1467
      },
      "tessa_citadel_soaked": {
        "src": "/assets/art/standees/suspect_presidio__tessa_citadel_soaked.webp",
        "available": true,
        "widthMeters": 1.1467
      }
    }
  },
  "suspect_wharf": {
    "heightMeters": 1.88,
    "poses": {
      "dante_coiling_rope": {
        "src": "/assets/art/standees/suspect_wharf__dante_coiling_rope.webp",
        "available": true,
        "widthMeters": 1.2533
      },
      "dante_launch_ready": {
        "src": "/assets/art/standees/suspect_wharf__dante_launch_ready.webp",
        "available": true,
        "widthMeters": 1.2533
      },
      "dante_soaked_grin": {
        "src": "/assets/art/standees/suspect_wharf__dante_soaked_grin.webp",
        "available": true,
        "widthMeters": 1.2533
      },
      "dante_epilogue_sourdough": {
        "src": "/assets/art/standees/suspect_wharf__dante_epilogue_sourdough.webp",
        "available": true,
        "widthMeters": 1.2533
      }
    }
  },
  "suspect_palace": {
    "heightMeters": 1.75,
    "poses": {
      "mira_keynote_blazer": {
        "src": "/assets/art/standees/suspect_palace__mira_keynote_blazer.webp",
        "available": true,
        "widthMeters": 1.1667
      },
      "mira_podium_spotlit": {
        "src": "/assets/art/standees/suspect_palace__mira_podium_spotlit.webp",
        "available": true,
        "widthMeters": 1.1667
      },
      "mira_locked_casemate": {
        "src": "/assets/art/standees/suspect_palace__mira_locked_casemate.webp",
        "available": true,
        "widthMeters": 1.1667
      }
    }
  },
  "suspect_cable": {
    "heightMeters": 1.79,
    "poses": {
      "otis_grease_rag_agitated": {
        "src": "/assets/art/standees/suspect_cable__otis_grease_rag_agitated.webp",
        "available": true,
        "widthMeters": 1.1933
      },
      "otis_kiosk_gripman": {
        "src": "/assets/art/standees/suspect_cable__otis_kiosk_gripman.webp",
        "available": true,
        "widthMeters": 1.1933
      },
      "otis_epilogue_cheerful": {
        "src": "/assets/art/standees/suspect_cable__otis_epilogue_cheerful.webp",
        "available": true,
        "widthMeters": 1.1933
      }
    }
  },
  "client": {
    "heightMeters": 1.68,
    "poses": {
      "eleanor_epilogue_sling": {
        "src": "/assets/art/standees/client__eleanor_epilogue_sling.webp",
        "available": true,
        "widthMeters": 1.12
      }
    }
  },
  "hooded_slicker": {
    "heightMeters": 1.83,
    "poses": {
      "slicker_slam_grate": {
        "src": "/assets/art/standees/hooded_slicker__slicker_slam_grate.webp",
        "available": true,
        "widthMeters": 1.22
      },
      "slicker_snatch": {
        "src": "/assets/art/standees/hooded_slicker__slicker_snatch.webp",
        "available": true,
        "widthMeters": 1.22
      }
    }
  },
  "prowler_silhouette": {
    "heightMeters": 1.82,
    "poses": {
      "prowler_window": {
        "src": "/assets/art/standees/prowler_silhouette__prowler_window.webp",
        "available": true,
        "widthMeters": 1.2133
      }
    }
  }
};
export function resolveStandee(characterId: string, pose: string) {
  const character = STANDEE_MANIFEST[characterId];
  const asset = character?.poses[pose];
  return asset ? { ...asset, heightMeters: asset.heightMeters ?? character!.heightMeters, widthMeters: asset.widthMeters ?? character!.heightMeters * 0.48 } : undefined;
}
