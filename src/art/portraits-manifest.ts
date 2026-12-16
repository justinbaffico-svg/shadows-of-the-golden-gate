import type { PortraitAssetManifest } from "./types.js";
import {
  interpolateCharacterTokens,
  type CharactersConfig,
  type PhoneFriendContactId,
  type SpeakerId,
  type SuspectId,
} from "../contracts/characters.js";
import type { PortraitEmotion } from "../contracts/dialogue.js";
import { HERO_DIEGETIC_PLATES } from "./plates/documents-manifest.js";

export interface ResolvedPortraitAsset {
  readonly src: string;
  readonly alt: string;
}

/**
 * Canonical Illustrated Character Portrait & Caller Badge Registry (`PortraitAssetManifest`).
 *
 * All `alt` descriptions use `{{...}}` template tokens from `config/characters.json`
 * (zero hardcoded character or brand names).
 */
export const PORTRAIT_ASSET_MANIFEST: PortraitAssetManifest = {
  suspects: {
    suspect_victorian: {
      neutral: {
        src: "/assets/art/portraits/julian-croft-neutral.webp",
        alt: "Portrait of {{suspects.suspect_victorian.fullName}}, Victorian architectural preservationist in the Eastlake parlor.",
      },
      curious: {
        src: "/assets/art/portraits/julian-croft-neutral.webp",
        alt: "Observant portrait of {{suspects.suspect_victorian.fullName}} inspecting historic millwork details.",
      },
      amused: {
        src: "/assets/art/portraits/julian-croft-amused.webp",
        alt: "Portrait of {{suspects.suspect_victorian.fullName}} offering a proud connoisseur half-smile.",
      },
      determined: {
        src: "/assets/art/portraits/julian-croft-suspicious.webp",
        alt: "Focused portrait of {{suspects.suspect_victorian.fullName}} standing firm in the restoration study.",
      },
      suspicious: {
        src: "/assets/art/portraits/julian-croft-suspicious.webp",
        alt: "Guarded, squinting portrait of {{suspects.suspect_victorian.fullName}} eyeing a clue.",
      },
      defensive: {
        src: "/assets/art/portraits/julian-croft-suspicious.webp",
        alt: "Defensive portrait of {{suspects.suspect_victorian.fullName}} deflecting questions about his salvage bids.",
      },
      flustered: {
        src: "/assets/art/portraits/julian-croft-flustered.webp",
        alt: "Flustered, protective portrait of {{suspects.suspect_victorian.fullName}} fretting over 1886 redwood trim.",
      },
      urgent: {
        src: "/assets/art/portraits/julian-croft-flustered.webp",
        alt: "Urgent, alarmed portrait of {{suspects.suspect_victorian.fullName}} in the Alamo Square parlor.",
      },
      eerie: {
        src: "/assets/art/portraits/julian-croft-suspicious.webp",
        alt: "Hushed, shadowed portrait of {{suspects.suspect_victorian.fullName}} speaking in confidence.",
      },
    },

    suspect_presidio: {
      neutral: {
        src: "/assets/art/portraits/tessa-sterling-neutral.webp",
        alt: "Portrait of {{suspects.suspect_presidio.fullName}}, Chief Curator at the Presidio military archive.",
      },
      curious: {
        src: "/assets/art/portraits/tessa-sterling-neutral.webp",
        alt: "Analytical portrait of {{suspects.suspect_presidio.fullName}} appraising a Civil War archival record.",
      },
      amused: {
        src: "/assets/art/portraits/tessa-sterling-neutral.webp",
        alt: "Dryly composed academic portrait of {{suspects.suspect_presidio.fullName}} at her archive desk.",
      },
      determined: {
        src: "/assets/art/portraits/tessa-sterling-suspicious.webp",
        alt: "Steely portrait of {{suspects.suspect_presidio.fullName}} guarding Presidio collection clearance.",
      },
      suspicious: {
        src: "/assets/art/portraits/tessa-sterling-suspicious.webp",
        alt: "Calculating, narrowed-eye portrait of {{suspects.suspect_presidio.fullName}} behind her glasses.",
      },
      defensive: {
        src: "/assets/art/portraits/tessa-sterling-defensive.webp",
        alt: "Cornered, defensive portrait of {{suspects.suspect_presidio.fullName}} under endowment scrutiny.",
      },
      flustered: {
        src: "/assets/art/portraits/tessa-sterling-defensive.webp",
        alt: "Strained portrait of {{suspects.suspect_presidio.fullName}} caught off-balance by forensic evidence.",
      },
      urgent: {
        src: "/assets/art/portraits/tessa-sterling-urgent.webp",
        alt: "Intense, urgent portrait of {{suspects.suspect_presidio.fullName}} issuing a sharp warning.",
      },
      eerie: {
        src: "/assets/art/portraits/tessa-sterling-suspicious.webp",
        alt: "Chilling, stone-faced portrait of {{suspects.suspect_presidio.fullName}} in cold shadow.",
      },
    },

    suspect_wharf: {
      neutral: {
        src: "/assets/art/portraits/dante-castellano-neutral.webp",
        alt: "Portrait of {{suspects.suspect_wharf.fullName}} in a weathered peacoat on foggy Pier 43.",
      },
      curious: {
        src: "/assets/art/portraits/dante-castellano-neutral.webp",
        alt: "Attentive portrait of {{suspects.suspect_wharf.fullName}} listening over Fisherman's Wharf harbor mist.",
      },
      amused: {
        src: "/assets/art/portraits/dante-castellano-amused.webp",
        alt: "Charming, wry half-smile portrait of {{suspects.suspect_wharf.fullName}} at Pier 43.",
      },
      determined: {
        src: "/assets/art/portraits/dante-castellano-determined.webp",
        alt: "Resolute portrait of {{suspects.suspect_wharf.fullName}} before the foggy midnight run to Alcatraz.",
      },
      suspicious: {
        src: "/assets/art/portraits/dante-castellano-defensive.webp",
        alt: "Wary, street-smart portrait of {{suspects.suspect_wharf.fullName}} sizing up a harbor frame-up.",
      },
      defensive: {
        src: "/assets/art/portraits/dante-castellano-defensive.webp",
        alt: "Hardened, defensive portrait of {{suspects.suspect_wharf.fullName}} pushing back on smuggling rumors.",
      },
      flustered: {
        src: "/assets/art/portraits/dante-castellano-defensive.webp",
        alt: "Tense portrait of {{suspects.suspect_wharf.fullName}} reacting to the spoofed AIS tracks.",
      },
      urgent: {
        src: "/assets/art/portraits/dante-castellano-determined.webp",
        alt: "Urgent dockside portrait of {{suspects.suspect_wharf.fullName}} warning about bay currents.",
      },
      eerie: {
        src: "/assets/art/portraits/dante-castellano-defensive.webp",
        alt: "Shadowed waterfront portrait of {{suspects.suspect_wharf.fullName}} in thick dusk fog.",
      },
    },

    suspect_palace: {
      neutral: {
        src: "/assets/art/portraits/mira-bellamy-neutral.webp",
        alt: "Portrait of {{suspects.suspect_palace.fullName}}, founder of {{suspects.suspect_palace.companyName}}, before the illuminated Palace of Fine Arts.",
      },
      curious: {
        src: "/assets/art/portraits/mira-bellamy-neutral.webp",
        alt: "Poised, inquisitive portrait of {{suspects.suspect_palace.fullName}} by the Marina lagoon.",
      },
      amused: {
        src: "/assets/art/portraits/mira-bellamy-amused.webp",
        alt: "Charismatic keynote-smile portrait of {{suspects.suspect_palace.fullName}} pitching {{suspects.suspect_palace.companyName}}.",
      },
      determined: {
        src: "/assets/art/portraits/mira-bellamy-suspicious.webp",
        alt: "Focused, unyielding executive portrait of {{suspects.suspect_palace.fullName}} under cyan LiDAR rim-light.",
      },
      suspicious: {
        src: "/assets/art/portraits/mira-bellamy-suspicious.webp",
        alt: "Cool, calculating portrait of {{suspects.suspect_palace.fullName}} weighing how much the sleuth knows.",
      },
      defensive: {
        src: "/assets/art/portraits/mira-bellamy-suspicious.webp",
        alt: "Guarded portrait of {{suspects.suspect_palace.fullName}} defending {{suspects.suspect_palace.companyName}}'s benchmarks.",
      },
      flustered: {
        src: "/assets/art/portraits/mira-bellamy-flustered.webp",
        alt: "Rattled portrait of {{suspects.suspect_palace.fullName}} as her polished founder facade cracks.",
      },
      urgent: {
        src: "/assets/art/portraits/mira-bellamy-flustered.webp",
        alt: "Panicked, urgent portrait of {{suspects.suspect_palace.fullName}} during the midnight climax.",
      },
      eerie: {
        src: "/assets/art/portraits/mira-bellamy-suspicious.webp",
        alt: "Uncanny cyan-lit portrait of {{suspects.suspect_palace.fullName}} beside the lagoon colonnade.",
      },
    },

    suspect_cable: {
      neutral: {
        src: "/assets/art/portraits/otis-kowalski-neutral.webp",
        alt: "Portrait of {{suspects.suspect_cable.fullName}}, retired master cable-car mechanic at the wooden turnaround.",
      },
      curious: {
        src: "/assets/art/portraits/otis-kowalski-neutral.webp",
        alt: "Observant portrait of {{suspects.suspect_cable.fullName}} sizing up a rookie gripman's wrist rhythm.",
      },
      amused: {
        src: "/assets/art/portraits/otis-kowalski-amused.webp",
        alt: "Warm, hearty grin portrait of {{suspects.suspect_cable.fullName}} beneath his silver mustache.",
      },
      determined: {
        src: "/assets/art/portraits/otis-kowalski-urgent.webp",
        alt: "Resolute portrait of {{suspects.suspect_cable.fullName}} protecting historic 1907 Cliff House clockwork.",
      },
      suspicious: {
        src: "/assets/art/portraits/otis-kowalski-defensive.webp",
        alt: "Bristling, skeptical portrait of {{suspects.suspect_cable.fullName}} grumbling about sneaky Marina circuit boards.",
      },
      defensive: {
        src: "/assets/art/portraits/otis-kowalski-defensive.webp",
        alt: "Gruff, scowling portrait of {{suspects.suspect_cable.fullName}} guarding his substation tools.",
      },
      flustered: {
        src: "/assets/art/portraits/otis-kowalski-defensive.webp",
        alt: "Indignant portrait of {{suspects.suspect_cable.fullName}} fuming over a tampered penny-arcade cabinet.",
      },
      urgent: {
        src: "/assets/art/portraits/otis-kowalski-urgent.webp",
        alt: "Serious, urgent portrait of {{suspects.suspect_cable.fullName}} warning of live 600-volt traction busbars.",
      },
      eerie: {
        src: "/assets/art/portraits/otis-kowalski-urgent.webp",
        alt: "Somber, fog-lit portrait of {{suspects.suspect_cable.fullName}} recounting the 1907 Cliff House fire.",
      },
    },
  },

  phoneFriends: {
    dad: {
      neutral: {
        src: "/assets/art/portraits/caller-dad-neutral.webp",
        alt: "Caller badge of {{phoneFriends.dad.fullName}} ({{phoneFriends.dad.label}}) in his mahogany law study.",
      },
      amused: {
        src: "/assets/art/portraits/caller-dad-neutral.webp",
        alt: "Warm fatherly smile caller badge of {{phoneFriends.dad.fullName}}.",
      },
      curious: {
        src: "/assets/art/portraits/caller-dad-neutral.webp",
        alt: "Thoughtful caller badge of {{phoneFriends.dad.fullName}} reviewing 19th-century California land grants.",
      },
      determined: {
        src: "/assets/art/portraits/caller-dad-urgent.webp",
        alt: "Focused legal caller badge of {{phoneFriends.dad.fullName}} filing the {{seriesEasterEggs.autonomousTaxiBrand}} telemetry subpoena.",
      },
      suspicious: {
        src: "/assets/art/portraits/caller-dad-urgent.webp",
        alt: "Serious caller badge of {{phoneFriends.dad.fullName}} tracing Delaware shell companies.",
      },
      urgent: {
        src: "/assets/art/portraits/caller-dad-urgent.webp",
        alt: "Urgent caller badge of {{phoneFriends.dad.fullName}} cautioning {{protagonist.firstName}} to stay safe.",
      },
    },

    partner: {
      neutral: {
        src: "/assets/art/portraits/caller-nate-neutral.webp",
        alt: "Caller badge of {{phoneFriends.partner.fullName}} in his engineering history workshop.",
      },
      amused: {
        src: "/assets/art/portraits/caller-nate-neutral.webp",
        alt: "Affectionate, encouraging grin caller badge of {{phoneFriends.partner.fullName}}.",
      },
      curious: {
        src: "/assets/art/portraits/caller-nate-neutral.webp",
        alt: "Curious caller badge of {{phoneFriends.partner.fullName}} nerding out over Civil War Columbiad artillery.",
      },
      determined: {
        src: "/assets/art/portraits/caller-nate-urgent.webp",
        alt: "Supportive, determined caller badge of {{phoneFriends.partner.fullName}}.",
      },
      urgent: {
        src: "/assets/art/portraits/caller-nate-urgent.webp",
        alt: "Concerned, urgent caller badge of {{phoneFriends.partner.fullName}} on the phone line.",
      },
    },

    cousins: {
      neutral: {
        src: "/assets/art/portraits/caller-bea-frankie-neutral.webp",
        alt: "Duo caller badge of {{phoneFriends.bestFriends.duoLabel}} beside an oscilloscope and port schematic.",
      },
      amused: {
        src: "/assets/art/portraits/caller-bea-frankie-neutral.webp",
        alt: "Warm, upbeat caller badge of {{phoneFriends.bestFriends.friendA.firstName}} and {{phoneFriends.bestFriends.friendB.firstName}}.",
      },
      curious: {
        src: "/assets/art/portraits/caller-bea-frankie-neutral.webp",
        alt: "Inquisitive caller badge of {{phoneFriends.bestFriends.duoLabel}} comparing Marina gala gossip and RF traces.",
      },
      determined: {
        src: "/assets/art/portraits/caller-bea-frankie-urgent.webp",
        alt: "Focused caller badge of {{phoneFriends.bestFriends.duoLabel}} analyzing 915 MHz LoRa and vocoder seams.",
      },
      flustered: {
        src: "/assets/art/portraits/caller-bea-frankie-urgent.webp",
        alt: "Surprised caller badge of {{phoneFriends.bestFriends.duoLabel}} reacting to the Wharf discovery.",
      },
      suspicious: {
        src: "/assets/art/portraits/caller-bea-frankie-urgent.webp",
        alt: "Skeptical caller badge of {{phoneFriends.bestFriends.duoLabel}} dissecting {{suspects.suspect_palace.companyName}}'s claims.",
      },
      urgent: {
        src: "/assets/art/portraits/caller-bea-frankie-urgent.webp",
        alt: "Alert, urgent caller badge of {{phoneFriends.bestFriends.duoLabel}}.",
      },
    },

    brothers: {
      neutral: {
        src: "/assets/art/portraits/caller-grant-leo-neutral.webp",
        alt: "Duo caller badge of {{phoneFriends.brotherDetectives.duoLabel}} with West Coast maritime case files.",
      },
      amused: {
        src: "/assets/art/portraits/caller-grant-leo-neutral.webp",
        alt: "Wry banter caller badge of {{phoneFriends.brotherDetectives.brotherA}} and {{phoneFriends.brotherDetectives.brotherB}}.",
      },
      curious: {
        src: "/assets/art/portraits/caller-grant-leo-neutral.webp",
        alt: "Investigative caller badge of {{phoneFriends.brotherDetectives.duoLabel}} comparing antiquities leads.",
      },
      determined: {
        src: "/assets/art/portraits/caller-grant-leo-urgent.webp",
        alt: "Resolute caller badge of {{phoneFriends.brotherDetectives.duoLabel}} tracking the Geneva syndicate.",
      },
      suspicious: {
        src: "/assets/art/portraits/caller-grant-leo-urgent.webp",
        alt: "Suspicious caller badge of {{phoneFriends.brotherDetectives.duoLabel}} connecting Barbary Ring histories.",
      },
      urgent: {
        src: "/assets/art/portraits/caller-grant-leo-urgent.webp",
        alt: "Urgent warning caller badge of {{phoneFriends.brotherDetectives.duoLabel}}.",
      },
    },

    client: {
      neutral: {
        src: "/assets/art/portraits/caller-eleanor-neutral.webp",
        alt: "Caller badge of {{hostClient.fullName}}, Bay Heritage Historian and owner of {{hostClient.lastName}} House.",
      },
      amused: {
        src: "/assets/art/portraits/caller-eleanor-neutral.webp",
        alt: "Warm, cultured smile caller badge of {{hostClient.fullName}}.",
      },
      curious: {
        src: "/assets/art/portraits/caller-eleanor-neutral.webp",
        alt: "Attentive historical caller badge of {{hostClient.fullName}}.",
      },
      determined: {
        src: "/assets/art/portraits/caller-eleanor-urgent.webp",
        alt: "Steadfast caller badge of {{hostClient.fullName}} entrusting the Triad mystery to {{protagonist.firstName}}.",
      },
      defensive: {
        src: "/assets/art/portraits/caller-eleanor-urgent.webp",
        alt: "Guarded caller badge of {{hostClient.fullName}} recalling the midnight break-in.",
      },
      flustered: {
        src: "/assets/art/portraits/caller-eleanor-urgent.webp",
        alt: "Distressed caller badge of {{hostClient.fullName}} learning her voice was cloned.",
      },
      suspicious: {
        src: "/assets/art/portraits/caller-eleanor-urgent.webp",
        alt: "Suspicious caller badge of {{hostClient.fullName}} questioning the archive embargo.",
      },
      urgent: {
        src: "/assets/art/portraits/caller-eleanor-urgent.webp",
        alt: "Urgent warning caller badge of {{hostClient.fullName}}.",
      },
      eerie: {
        src: "/assets/art/portraits/caller-eleanor-urgent.webp",
        alt: "Grave, hushed caller badge of {{hostClient.fullName}}.",
      },
    },
  },

  throwbackProtagonist: {
    neutral: {
      src: "/assets/art/portraits/ada-vance-neutral.webp",
      alt: "Portrait of {{throwbackProtagonist.fullName}} ({{throwbackProtagonist.role}}) inside the {{throwbackProtagonist.era}} Cliff House.",
    },
    curious: {
      src: "/assets/art/portraits/ada-vance-curious.webp",
      alt: "Inquisitive portrait of {{throwbackProtagonist.fullName}} calibrating optical and electrical instruments in 1907.",
    },
    amused: {
      src: "/assets/art/portraits/ada-vance-amused.webp",
      alt: "Clever, quietly proud smile portrait of {{throwbackProtagonist.fullName}} beside her 5-cam clockwork lock.",
    },
    determined: {
      src: "/assets/art/portraits/ada-vance-determined.webp",
      alt: "Steely, fearless portrait of {{throwbackProtagonist.fullName}} outwitting the Barbary Ring during the 1907 storm.",
    },
    suspicious: {
      src: "/assets/art/portraits/ada-vance-curious.webp",
      alt: "Alert, watchful portrait of {{throwbackProtagonist.fullName}} hearing footsteps outside the 1907 Ocean Parlor.",
    },
    urgent: {
      src: "/assets/art/portraits/ada-vance-determined.webp",
      alt: "Urgent storm-lit portrait of {{throwbackProtagonist.fullName}} balancing the 115V Edison dynamos before midnight.",
    },
    eerie: {
      src: "/assets/art/portraits/ada-vance-curious.webp",
      alt: "Gaslit turret portrait of {{throwbackProtagonist.fullName}} reading offshore shutter flashes in the darkened Camera Obscura.",
    },
  },
};

/**
 * Resolves a portrait or caller badge for any suspect, phone contact, or spoken-line `SpeakerId`,
 * falling back gracefully to `.neutral` when a mood is omitted and interpolating `{{...}}` tokens
 * when `config` is supplied.
 */
export function resolvePortraitForSpeaker(
  speakerId: SpeakerId | PhoneFriendContactId,
  emotion: PortraitEmotion = "neutral",
  config?: CharactersConfig,
): ResolvedPortraitAsset | null {
  const format = (asset: ResolvedPortraitAsset): ResolvedPortraitAsset => ({
    src: asset.src,
    alt: config ? interpolateCharacterTokens(asset.alt, config) : asset.alt,
  });

  if (speakerId in PORTRAIT_ASSET_MANIFEST.suspects) {
    const set = PORTRAIT_ASSET_MANIFEST.suspects[speakerId as SuspectId];
    return format(set[emotion] ?? set.neutral);
  }

  if (speakerId in PORTRAIT_ASSET_MANIFEST.phoneFriends) {
    const set = PORTRAIT_ASSET_MANIFEST.phoneFriends[speakerId as PhoneFriendContactId];
    return format(set[emotion] ?? set.neutral);
  }

  switch (speakerId) {
    case "sleuth_1907": {
      const set = PORTRAIT_ASSET_MANIFEST.throwbackProtagonist;
      return format(set[emotion] ?? set.neutral);
    }
    case "cousins_friend_a":
    case "cousins_friend_b": {
      const set = PORTRAIT_ASSET_MANIFEST.phoneFriends.cousins;
      return format(set[emotion] ?? set.neutral);
    }
    case "brother_a":
    case "brother_b": {
      const set = PORTRAIT_ASSET_MANIFEST.phoneFriends.brothers;
      return format(set[emotion] ?? set.neutral);
    }
    case "automaton_oracle":
      return format(HERO_DIEGETIC_PLATES.goldenGateOracleMarquee);
    case "sleuth":
    case "narrator":
    default:
      return null;
  }
}
