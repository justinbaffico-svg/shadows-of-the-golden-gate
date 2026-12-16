import type {
  DialogueChoice,
  DialogueCondition,
  DialogueNode,
  GoogleVoicePresetId,
  PortraitEmotion,
  RoomImpulseReverbId,
  SoundCueId,
  SpeakerId,
  SpokenLine,
  StateFlagId,
} from "../../../contracts/index.js";

const DEFAULT_PRESET_BY_SPEAKER: Readonly<Record<SpeakerId, GoogleVoicePresetId>> = {
  sleuth: "nancy_sleuth_confident_alto",
  sleuth_1907: "ada_1907_victorian_mezzo",
  dad: "carson_dad_warm_baritone",
  partner: "nate_partner_easygoing_tenor",
  cousins_friend_a: "bea_friend_bright_soprano",
  cousins_friend_b: "frankie_friend_crisp_contralto",
  brother_a: "grant_brother_earnest_tenor",
  brother_b: "leo_brother_wry_baritone",
  client: "eleanor_client_patrician_alto",
  suspect_victorian: "julian_baritone_theatrical",
  suspect_presidio: "tessa_curator_clipped_mezzo",
  suspect_wharf: "dante_wharf_husky_baritone",
  suspect_palace: "mira_founder_polished_alto",
  suspect_cable: "otis_gripman_gravelly_bass",
  automaton_oracle: "oracle_automaton_cloned_eleanor",
  narrator: "narrator_archival_neutral",
};

export interface LineAllocator {
  next: (
    speakerId: SpeakerId,
    text: string,
    opts: {
      stylePrompt: string;
      speakingRate?: number;
      pitchSemitones?: number;
      reverb?: RoomImpulseReverbId;
      emotion: PortraitEmotion;
      sfxBefore?: SoundCueId;
      sfxAfter?: SoundCueId;
    },
  ) => SpokenLine;
}

export function createPhoneLineAllocator(
  slug: string,
  sleuthReverb: RoomImpulseReverbId = "victorian_wood_parlor",
): LineAllocator {
  let counter = 0;
  return {
    next(speakerId, text, opts) {
      counter += 1;
      if (counter > 999) {
        throw new Error(`Exceeded 999 lines for phone allocator slug "${slug}".`);
      }
      const lineId = `phone_${slug}_${String(counter).padStart(3, "0")}`;
      const defaultReverb: RoomImpulseReverbId =
        speakerId === "sleuth" ? sleuthReverb : "phone_speaker_filter";
      return {
        lineId,
        speakerId,
        text,
        voiceMeta: {
          googleVoicePreset: DEFAULT_PRESET_BY_SPEAKER[speakerId],
          stylePrompt: opts.stylePrompt,
          speakingRate: opts.speakingRate ?? 1.0,
          ...(opts.pitchSemitones !== undefined ? { pitchSemitones: opts.pitchSemitones } : {}),
          roomImpulseReverb: opts.reverb ?? defaultReverb,
          ...(opts.sfxBefore ? { sfxCueBefore: opts.sfxBefore } : {}),
          ...(opts.sfxAfter ? { sfxCueAfter: opts.sfxAfter } : {}),
          portraitEmotion: opts.emotion,
        },
      };
    },
  };
}

export interface ThreeTierHintSpec {
  readonly chainKey: string;
  readonly hubNodeId: string;
  readonly activeCondition: Omit<DialogueCondition, "sleuthMode">;
  readonly solvedForbiddenFlags?: readonly StateFlagId[];
  readonly sleuthReverb?: RoomImpulseReverbId;
  readonly tier1ChoiceText: string;
  readonly tier1PlayerPrompt: string;
  readonly tier1Lines: readonly SpokenLine[];
  readonly tier2ChoiceText?: string;
  readonly tier2PlayerPrompt?: string;
  readonly tier2Lines: readonly SpokenLine[];
  readonly tier3ChoiceText?: string;
  readonly tier3PlayerPrompt?: string;
  readonly tier3Lines: readonly SpokenLine[];
  readonly alloc: LineAllocator;
}

export function buildThreeTierHintChain(spec: ThreeTierHintSpec): {
  hubChoice: DialogueChoice;
  nodes: Record<string, DialogueNode>;
} {
  const {
    chainKey,
    hubNodeId,
    activeCondition,
    solvedForbiddenFlags,
    sleuthReverb,
    alloc,
  } = spec;

  const n1 = `${chainKey}_tier1`;
  const n2 = `${chainKey}_tier2`;
  const n3 = `${chainKey}_tier3`;

  const followUpCondition: DialogueCondition = {
    sleuthMode: "amateur",
    ...(solvedForbiddenFlags && solvedForbiddenFlags.length > 0
      ? { forbiddenFlags: [...solvedForbiddenFlags] }
      : {}),
  };

  const reverbOverride = sleuthReverb ? { reverb: sleuthReverb } : {};

  const hubChoice: DialogueChoice = {
    choiceId: `ask_${chainKey}_t1`,
    text: spec.tier1ChoiceText,
    playerLine: alloc.next("sleuth", spec.tier1PlayerPrompt, {
      stylePrompt: "Thoughtful detective asking a phone lifeline for an initial nudge",
      speakingRate: 1.01,
      emotion: "curious",
      ...reverbOverride,
    }),
    condition: {
      ...activeCondition,
      sleuthMode: "amateur",
    },
    phoneHintTier: 1,
    nextNodeId: n1,
  };

  const nodes: Record<string, DialogueNode> = {
    [n1]: {
      nodeId: n1,
      kind: "phone_call",
      lines: [...spec.tier1Lines],
      choices: [
        {
          choiceId: `ask_${chainKey}_t2`,
          text: spec.tier2ChoiceText ?? "Can you give me a slightly clearer pointer on that?",
          playerLine: alloc.next(
            "sleuth",
            spec.tier2PlayerPrompt ??
              "Okay, I see the general idea—can you narrow down the next step just a little more?",
            {
              stylePrompt: "Curious follow-up over the phone, piecing mechanics together",
              speakingRate: 1.02,
              emotion: "curious",
              ...reverbOverride,
            },
          ),
          condition: followUpCondition,
          phoneHintTier: 2,
          nextNodeId: n2,
        },
        {
          choiceId: `back_hub_from_${chainKey}_t1`,
          text: "Got it—let me try working it out from that clue first.",
          nextNodeId: hubNodeId,
        },
      ],
    },
    [n2]: {
      nodeId: n2,
      kind: "phone_call",
      lines: [...spec.tier2Lines],
      choices: [
        {
          choiceId: `ask_${chainKey}_t3`,
          text: spec.tier3ChoiceText ?? "Walk me through the exact sequence so I don't miss a detail.",
          playerLine: alloc.next(
            "sleuth",
            spec.tier3PlayerPrompt ??
              "Give me the exact step-by-step—I want to nail this cleanly on the next try.",
            {
              stylePrompt: "Determined sleuth ready for concrete step-by-step confirmation",
              speakingRate: 1.02,
              emotion: "determined",
              ...reverbOverride,
            },
          ),
          condition: followUpCondition,
          phoneHintTier: 3,
          nextNodeId: n3,
        },
        {
          choiceId: `back_hub_from_${chainKey}_t2`,
          text: "That's the missing piece—let me go test it right now.",
          nextNodeId: hubNodeId,
        },
      ],
    },
    [n3]: {
      nodeId: n3,
      kind: "phone_call",
      lines: [...spec.tier3Lines],
      choices: [
        {
          choiceId: `back_hub_from_${chainKey}_t3`,
          text: "Crystal clear—let me ask you about one more thing before I go.",
          nextNodeId: hubNodeId,
        },
        {
          choiceId: `hangup_after_${chainKey}_t3`,
          text: "Lifesaver! I'm heading right back to crack it now.",
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },
  };

  return { hubChoice, nodes };
}
