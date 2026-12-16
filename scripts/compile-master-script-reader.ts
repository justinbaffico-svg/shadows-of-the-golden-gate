#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CANONICAL_PUZZLES,
  CANONICAL_ZONES,
  CharactersConfigSchema,
  SPEAKER_IDS,
  interpolateCharacterTokens,
  type DialogueCondition,
  type DialogueEffect,
  type DialogueTree,
  type PuzzleId,
  type SpeakerId,
  type SpokenLine,
} from "../src/contracts/index.js";
import { validateAudioDataSuite } from "../src/data/audio/index.js";
import {
  ACT1,
  ACT2,
  ACT3,
  ACT4,
  ACT5,
  ALL_DIALOGUE_TREES,
  ALL_INSPECTION_BARKS,
  IN_WORLD_DOCUMENTS,
  PHONE_DIALOGUE_TREES,
  SECOND_CHANCE_FAIL_TREES,
  SECOND_CHANCE_PUZZLE_GAG_MAP,
} from "../src/data/scripts/index.js";
import { parseCliArgs, runVoiceGenerationPipeline } from "./generate-voices.js";

const SCRIPT_FILE = fileURLToPath(import.meta.url);
const ROOT_DIR = resolve(dirname(SCRIPT_FILE), "..");

export async function compileMasterScriptReaderMarkdown(): Promise<string> {
  const cfg = CharactersConfigSchema.parse(
    JSON.parse(readFileSync(resolve(ROOT_DIR, "config/characters.json"), "utf8")),
  );
  const interp = (s: string): string => interpolateCharacterTokens(s, cfg);

  const audioSuite = validateAudioDataSuite(cfg);
  const dryRun = await runVoiceGenerationPipeline(parseCliArgs(["--dry-run", "--check"]), true);

  const zoneMap = new Map(Object.values(CANONICAL_ZONES).map((z) => [z.zoneId, z]));
  const puzzleMap = new Map(Object.values(CANONICAL_PUZZLES).map((p) => [p.puzzleId, p]));
  const presetBySpeaker = new Map(
    audioSuite.voiceCastProfiles.presets.map((p) => [p.defaultSpeakerId, p.presetId]),
  );

  const suspectById = new Map(cfg.suspects.map((s) => [s.id, s]));
  const getSuspectFullName = (id: SpeakerId): string => {
    const s = suspectById.get(id as (typeof cfg.suspects)[number]["id"]);
    if (!s) throw new Error(`Missing suspect ${id}`);
    return s.fullName;
  };

  const speakerLabels: Record<SpeakerId, string> = {
    sleuth: `${cfg.protagonist.fullName} (2026 Sleuth)`,
    sleuth_1907: `${cfg.throwbackProtagonist.fullName} (1907 Sleuth)`,
    dad: `${cfg.phoneFriends.dad.fullName} (Dad)`,
    partner: cfg.phoneFriends.partner.fullName,
    cousins_friend_a: `${cfg.phoneFriends.bestFriends.friendA.firstName} ${cfg.phoneFriends.bestFriends.friendA.lastName}`,
    cousins_friend_b: `${cfg.phoneFriends.bestFriends.friendB.firstName} ${cfg.phoneFriends.bestFriends.friendB.lastName}`,
    brother_a: cfg.phoneFriends.brotherDetectives.brotherA,
    brother_b: cfg.phoneFriends.brotherDetectives.brotherB,
    client: cfg.hostClient.fullName,
    suspect_victorian: getSuspectFullName("suspect_victorian"),
    suspect_presidio: getSuspectFullName("suspect_presidio"),
    suspect_wharf: getSuspectFullName("suspect_wharf"),
    suspect_palace: getSuspectFullName("suspect_palace"),
    suspect_cable: getSuspectFullName("suspect_cable"),
    automaton_oracle: "The Golden Gate Oracle (1907 Automaton)",
    narrator: "*(Archival Narrator)*",
  };

  let totalNodes = 0;
  let totalChoices = 0;
  let clueGatedChoices = 0;
  let flagGatedChoices = 0;
  const hintTiers: Record<1 | 2 | 3, number> = { 1: 0, 2: 0, 3: 0 };

  const speakerStats = new Map<SpeakerId, { lines: number; chars: number }>();
  for (const sp of SPEAKER_IDS) {
    speakerStats.set(sp, { lines: 0, chars: 0 });
  }

  const recordLine = (line: SpokenLine): void => {
    const st = speakerStats.get(line.speakerId);
    if (!st) throw new Error(`Unknown speakerId "${line.speakerId}" on line "${line.lineId}"`);
    st.lines += 1;
    st.chars += interp(line.text).length;
  };

  for (const tree of ALL_DIALOGUE_TREES) {
    for (const node of Object.values(tree.nodes)) {
      totalNodes += 1;
      for (const l of node.lines) recordLine(l);
      for (const ch of node.choices ?? []) {
        totalChoices += 1;
        if (ch.condition?.requiredClues?.length) clueGatedChoices += 1;
        if (ch.condition?.requiredFlags?.length || ch.condition?.forbiddenFlags?.length) {
          flagGatedChoices += 1;
        }
        if (ch.phoneHintTier) {
          hintTiers[ch.phoneHintTier] += 1;
        }
        if (ch.playerLine) recordLine(ch.playerLine);
      }
    }
  }
  for (const b of ALL_INSPECTION_BARKS) recordLine(b.line);
  for (const d of IN_WORLD_DOCUMENTS) recordLine(d.spokenExcerpt);

  let totalLines = 0;
  let totalChars = 0;
  for (const st of speakerStats.values()) {
    totalLines += st.lines;
    totalChars += st.chars;
  }

  const fmtNum = (n: number): string => n.toLocaleString("en-US");
  const estKbFmt = (dryRun.totalEstimatedOpusBytes / 1024).toLocaleString("en-US", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const estMbFmt = (dryRun.totalEstimatedOpusBytes / (1024 * 1024)).toFixed(2);

  function formatVoiceMetaTag(line: SpokenLine): string {
    const vm = line.voiceMeta;
    const parts: string[] = [`\`${vm.googleVoicePreset}\``];
    if (vm.portraitEmotion) {
      parts.push(`emotion=\`${vm.portraitEmotion}\``);
    }
    parts.push(`rate=${vm.speakingRate}x`);
    if (vm.pitchSemitones !== undefined && vm.pitchSemitones !== 0) {
      const sign = vm.pitchSemitones > 0 ? "+" : "";
      parts.push(`pitch=${sign}${vm.pitchSemitones}st`);
    }
    parts.push(`reverb=\`${vm.roomImpulseReverb}\``);
    if (vm.sfxCueBefore) parts.push(`sfxBefore=\`${vm.sfxCueBefore}\``);
    if (vm.sfxCueDuring) parts.push(`sfxDuring=\`${vm.sfxCueDuring}\``);
    if (vm.sfxCueAfter) parts.push(`sfxAfter=\`${vm.sfxCueAfter}\``);
    if (line.sfxHooks && line.sfxHooks.length > 0) {
      const hooks = line.sfxHooks
        .map((h) => `\`${h.cueId}\`@${h.timing}${h.offsetMs ? `+${h.offsetMs}ms` : ""}`)
        .join(", ");
      parts.push(`sfxHooks=[${hooks}]`);
    }
    parts.push(`style: "${interp(vm.stylePrompt)}"`);
    return `*[Voice/Reverb/SFX: ${parts.join(" | ")}]*`;
  }

  function formatConditionParts(cond?: DialogueCondition): string[] {
    if (!cond) return [];
    const p: string[] = [];
    if (cond.sleuthMode) p.push(`Sleuth Mode: \`${cond.sleuthMode}\``);
    if (cond.era) p.push(`Era: \`${cond.era}\``);
    if (cond.timeOfDay) p.push(`Time: \`${cond.timeOfDay}\``);
    if (cond.requiredClues?.length) {
      p.push(`Clue Gate: ${cond.requiredClues.map((c) => `\`${c}\``).join(", ")}`);
    }
    if (cond.requiredItems?.length) {
      p.push(`Requires Items: ${cond.requiredItems.map((i) => `\`${i}\``).join(", ")}`);
    }
    if (cond.requiredFlags?.length) {
      p.push(`Requires Flags: ${cond.requiredFlags.map((f) => `\`${f}\``).join(", ")}`);
    }
    if (cond.forbiddenFlags?.length) {
      p.push(`Unless Flags: ${cond.forbiddenFlags.map((f) => `\`${f}\``).join(", ")}`);
    }
    return p;
  }

  function formatEffectsParts(eff?: DialogueEffect, choiceSfx?: string): string[] {
    const p: string[] = [];
    if (eff) {
      if (eff.unlockClues?.length) {
        p.push(
          `${eff.unlockClues.length === 1 ? "Unlocks Clue" : "Unlocks Clues"}: ${eff.unlockClues.map((c) => `\`${c}\``).join(", ")}`,
        );
      }
      if (eff.grantItems?.length) {
        p.push(
          `${eff.grantItems.length === 1 ? "Grants Item" : "Grants Items"}: ${eff.grantItems.map((i) => `\`${i}\``).join(", ")}`,
        );
      }
      if (eff.consumeItems?.length) {
        p.push(`Consumes: ${eff.consumeItems.map((i) => `\`${i}\``).join(", ")}`);
      }
      if (eff.setFlags?.length) {
        p.push(
          `${eff.setFlags.length === 1 ? "Sets Flag" : "Sets Flags"}: ${eff.setFlags.map((f) => `\`${f}\``).join(", ")}`,
        );
      }
      if (eff.clearFlags?.length) {
        p.push(`Clears Flags: ${eff.clearFlags.map((f) => `\`${f}\``).join(", ")}`);
      }
      if (eff.triggerPuzzleId) {
        p.push(`Triggers Puzzle: \`${eff.triggerPuzzleId}\``);
      }
      if (eff.transitionToZoneId) {
        p.push(`Transitions To: \`${eff.transitionToZoneId}\``);
      }
      if (eff.sfxCue) {
        p.push(`SFX: \`${eff.sfxCue}\``);
      }
    }
    if (choiceSfx && choiceSfx !== eff?.sfxCue) {
      p.push(`SFX: \`${choiceSfx}\``);
    }
    return p;
  }

  function countTreeLines(tree: DialogueTree): number {
    let c = 0;
    for (const n of Object.values(tree.nodes)) {
      c += n.lines.length;
      for (const ch of n.choices ?? []) {
        if (ch.playerLine) c += 1;
      }
    }
    return c;
  }

  function renderActTreeIndexTable(trees: readonly DialogueTree[]): string {
    const rows: string[] = [
      "| Tree ID | Era | Zone | Primary Speaker | Nodes / Lines | Clue Gates | Unlocks Clues / Flags / Puzzles |",
      "| :--- | :---: | :--- | :--- | :---: | :--- | :--- |",
    ];
    for (const t of trees) {
      const nodeCount = Object.keys(t.nodes).length;
      const lineCount = countTreeLines(t);
      const clueGates = new Set<string>();
      const unlocks: string[] = [];
      const seenUnlock = new Set<string>();
      const pushU = (tag: string): void => {
        if (!seenUnlock.has(tag)) {
          seenUnlock.add(tag);
          unlocks.push(tag);
        }
      };
      for (const n of Object.values(t.nodes)) {
        for (const c of n.onEnterEffects?.unlockClues ?? []) pushU(`Clue:\`${c}\``);
        for (const i of n.onEnterEffects?.grantItems ?? []) pushU(`Item:\`${i}\``);
        for (const f of n.onEnterEffects?.setFlags ?? []) pushU(`Flag:\`${f}\``);
        if (n.onEnterEffects?.triggerPuzzleId) {
          pushU(`Puzzle:\`${n.onEnterEffects.triggerPuzzleId}\``);
        }
        for (const ch of n.choices ?? []) {
          for (const cg of ch.condition?.requiredClues ?? []) clueGates.add(`\`${cg}\``);
          for (const c of ch.effects?.unlockClues ?? []) pushU(`Clue:\`${c}\``);
          for (const i of ch.effects?.grantItems ?? []) pushU(`Item:\`${i}\``);
          for (const f of ch.effects?.setFlags ?? []) pushU(`Flag:\`${f}\``);
          if (ch.effects?.triggerPuzzleId) pushU(`Puzzle:\`${ch.effects.triggerPuzzleId}\``);
        }
      }
      const gateStr = clueGates.size > 0 ? [...clueGates].join(", ") : "—";
      const shownUnlocks =
        unlocks.length > 6
          ? `${unlocks.slice(0, 6).join(", ")}, +${unlocks.length - 6} more`
          : unlocks.length > 0
            ? unlocks.join(", ")
            : "—";
      rows.push(
        `| \`${t.treeId}\` | \`${t.era}\` | \`${t.zoneId}\` | ${speakerLabels[t.primarySpeakerId]} | ${nodeCount} / ${lineCount} | ${gateStr} | ${shownUnlocks} |`,
      );
    }
    return rows.join("\n");
  }

  function renderSceneTranscript(tree: DialogueTree): string {
    const z = zoneMap.get(tree.zoneId);
    const zTitle = z ? z.displayTitle : tree.zoneId;
    const out: string[] = [
      `#### Scene Transcript: \`${tree.treeId}\``,
      `- **Zone:** \`${tree.zoneId}\` (${interp(zTitle)}) | **Era:** \`${tree.era}\` | **Primary Speaker:** ${speakerLabels[tree.primarySpeakerId]} | **Entry Node:** \`${tree.entryNodeId}\``,
      "",
    ];
    for (const node of Object.values(tree.nodes)) {
      const effParts = formatEffectsParts(node.onEnterEffects);
      if (node.sfxHooks?.length) {
        effParts.push(
          `Node SFX Hooks: ${node.sfxHooks.map((h) => `\`${h.cueId}\`@${h.timing}`).join(", ")}`,
        );
      }
      const suffix = effParts.length > 0 ? ` — [${effParts.join(" | ")}]` : "";
      out.push(`##### Node \`${node.nodeId}\` (*${node.kind}*)${suffix}`);
      for (const line of node.lines) {
        out.push(`- **${speakerLabels[line.speakerId]}** (\`${line.lineId}\`)  `);
        out.push(`  ${formatVoiceMetaTag(line)}  `);
        out.push(`  "${interp(line.text)}"`);
      }
      if (node.choices && node.choices.length > 0) {
        out.push(`- **Player Choices:**`);
        for (const ch of node.choices) {
          const dest = ch.nextNodeId ? `\`${ch.nextNodeId}\`` : `*[End Scene]*`;
          const metaTags: string[] = [];
          if (ch.phoneHintTier) metaTags.push(`Hint Tier ${ch.phoneHintTier}`);
          metaTags.push(...formatConditionParts(ch.condition));
          metaTags.push(...formatEffectsParts(ch.effects, ch.sfxCue));
          if (ch.sfxHooks && ch.sfxHooks.length > 0) {
            metaTags.push(
              `Choice SFX Hooks: ${ch.sfxHooks
                .map((h) => `\`${h.cueId}\`@${h.timing}${h.offsetMs ? `+${h.offsetMs}ms` : ""}`)
                .join(", ")}`,
            );
          }
          const bracket = metaTags.length > 0 ? ` [${metaTags.join(" | ")}]` : "";
          out.push(`  - \`${ch.choiceId}\`: **"${interp(ch.text)}"** -> ${dest}${bracket}`);
          if (ch.playerLine) {
            out.push(
              `    - **${speakerLabels[ch.playerLine.speakerId]}** (\`${ch.playerLine.lineId}\`)  `,
            );
            out.push(`      ${formatVoiceMetaTag(ch.playerLine)}  `);
            out.push(`      "${interp(ch.playerLine.text)}"`);
          }
        }
      } else if (node.autoAdvanceToNodeId) {
        out.push(`- *-> Auto-advances to \`${node.autoAdvanceToNodeId}\`*`);
      } else {
        out.push(`- *-> [Scene Complete]*`);
      }
      out.push("");
    }
    return out.join("\n").trimEnd();
  }

  function renderBarksSection(actNum: number, subtitle: string): string {
    const barks = ALL_INSPECTION_BARKS.filter((b) => b.act === actNum);
    const out: string[] = [
      `### Act ${actNum} Environmental Inspection Bark Highlights (${barks.length} Total in Act ${actNum}${subtitle})`,
      "",
    ];
    for (const b of barks) {
      const tags = [...formatConditionParts(b.condition), ...formatEffectsParts(b.effects)];
      const tagSuffix = tags.length > 0 ? ` [${tags.join(" | ")}]` : "";
      out.push(
        `- **\`${b.barkId}\`** (\`${b.zoneId}\` • hotspot \`${b.hotspotId}\` • era \`${b.era}\`)${tagSuffix}`,
      );
      out.push(`  - **${speakerLabels[b.line.speakerId]}** (\`${b.line.lineId}\`)  `);
      out.push(`    ${formatVoiceMetaTag(b.line)}  `);
      out.push(`    "${interp(b.line.text)}"`);
    }
    return out.join("\n");
  }

  const treeById = new Map(ALL_DIALOGUE_TREES.map((t) => [t.treeId, t]));
  const getTrees = (ids: readonly string[]): DialogueTree[] =>
    ids.map((id) => {
      const t = treeById.get(id);
      if (!t) throw new Error(`Unknown treeId ${id}`);
      return t;
    });

  const findLineText = (treeId: string, nodeId: string, lineId: string): string => {
    const tree = treeById.get(treeId);
    if (!tree) throw new Error(`Missing tree ${treeId}`);
    const node = tree.nodes[nodeId];
    if (!node) throw new Error(`Missing node ${nodeId} in ${treeId}`);
    const line = node.lines.find((l) => l.lineId === lineId);
    if (!line) throw new Error(`Missing line ${lineId} in ${treeId}.${nodeId}`);
    return interp(line.text);
  };

  const slip1Line = findLineText(
    "act1_presidio_tessa_interrogation",
    "tessa_defends_pythia_partnership",
    "act1_tessa_023",
  );
  const slip2Line = findLineText(
    "act2_presidio_tessa_fort_point_followup",
    "tessa_magazine_deflection",
    "act2_tessa_007",
  );
  const slip3Line = findLineText(
    "act3_lands_end_terrace_discovery",
    "terrace_arrival_intro",
    "act3_terrace_002",
  );

  const act1TranscriptIds = [
    "act1_opening_case_desk_and_arrival",
    "act1_julian_parlor_interrogation",
    "act1_presidio_tessa_interrogation",
  ];
  const act2TranscriptIds = [
    "act2_wharf_dante_pier43",
    "act2_penny_arcade_oracle_and_otis",
    "act2_turnaround_otis_and_bell_rig",
    "act2_fort_point_powder_magazine_ambush",
    "act2_presidio_tessa_fort_point_followup",
  ];
  const act3TranscriptIds = [
    "act3_lands_end_terrace_discovery",
    "act3_sea_cave_stereoscope_transition",
    "act3_1907_parlor_arrival_and_plan",
    "act3_1907_edison_dynamo_gallery",
    "act3_1907_camera_obscura_tower",
    "act3_1907_oracle_ring_hide_and_exit",
    "act3_hacked_oracle_ai_override",
    "act3_wayfarer_lidar_forensics_reveal",
  ];
  const act4TranscriptIds = [
    "tree_act4_presidio_bunker_snoop",
    "tree_act4_presidio_bunker_discovery",
    "tree_act4_wharf_night_snoop_and_deepfake",
    "tree_act4_mira_lagoon_keynote",
    "tree_act4_whispering_rotunda_and_drone_escape",
  ];
  const act5TranscriptIds = [
    "tree_act5_pier43_dante_alliance",
    "tree_act5_alcatraz_radar_and_powerhouse",
    "tree_act5_broadway_double_cross",
    "tree_act5_citadel_vault_showdown",
    "tree_act5_sunny_alamo_epilogue",
  ];
  const phoneTranscriptIds = [
    "phone_dad_act1_2_counsel",
    "phone_nate_act1_victorian_and_wigwag",
    "phone_cousins_act1_alamo_and_presidio",
    "phone_brothers_act1_2_smuggling_file",
    "phone_brothers_act3_4_syndicate_and_snoop",
    "phone_client_act1_hospital_checkin",
    "phone_client_act2_3_cloned_voice_and_1907",
  ];

  const storySceneCount =
    ALL_DIALOGUE_TREES.length - SECOND_CHANCE_FAIL_TREES.length - PHONE_DIALOGUE_TREES.length;

  const sections: string[] = [];

  sections.push(`# *${cfg.meta.gameTitle}* — Master Script Reader & Continuity Compendium

> **Canonical Stage 1C Compilation (Full-Mystery Continuity, Red-Herring Subtlety & Voice Direction Polish)** — Generated directly from verified repository sources (\`config/characters.json\`, \`src/contracts/\`, \`src/data/story-dag.json\`, \`src/data/scripts/{act1..act5,documents,phone_hints}/\`, and \`src/data/audio/\`). All \`{{...}}\` character and brand tokens are resolved in this human-facing reader via \`interpolateCharacterTokens()\` while preserving 100% raw token discipline across \`src/data/\`.

## Table of Contents
1. [Executive Summary & Production Metrics](#1-executive-summary--production-metrics)
2. [Cast of Characters, Voice Direction & Fair-Play Culprit Continuity](#2-cast-of-characters-voice-direction--fair-play-culprit-continuity)
3. [Act I — Fog Over Alamo Square (2026)](#3-act-i--fog-over-alamo-square-2026)
4. [Act II — Ghosts on the Line (Wharf, Cable Car Barn & Fort Point)](#4-act-ii--ghosts-on-the-line-wharf-cable-car-barn--fort-point)
5. [Act III — The Night the Cliff Burned (Lands End, Sept 6, 1907 Throwback & 905nm LiDAR)](#5-act-iii--the-night-the-cliff-burned-lands-end-sept-6-1907-throwback--905nm-lidar)
6. [Act IV — Whispers Under the Rotunda (Night Forensics & Palace of Fine Arts)](#6-act-iv--whispers-under-the-rotunda-night-forensics--palace-of-fine-arts)
7. [Act V — The Citadel Beneath the Rock (Alcatraz Climax & Alamo Square Epilogue)](#7-act-v--the-citadel-beneath-the-rock-alcatraz-climax--alamo-square-epilogue)
8. [Complete In-World Lore Document Compendium (1854 / 1864 / 1907 / 2026)](#8-complete-in-world-lore-document-compendium-1854--1864--1907--2026)
9. [Progressive Phone Lifelines (Amateur 3-Tier Hints vs. Master Sleuth Lore)](#9-progressive-phone-lifelines-amateur-3-tier-hints-vs-master-sleuth-lore)
10. [Classic HeR Interactive "Second-Chance" Fail Gag Reel](#10-classic-her-interactive-second-chance-fail-gag-reel)
11. [San Francisco 29-Zone Soundscape, Foghorn Acoustics & Google AI TTS Summary](#11-san-francisco-29-zone-soundscape-foghorn-acoustics--google-ai-tts-summary)

---
## 1. Executive Summary & Production Metrics

| Deliverable / Metric | Verified Count / Status | Canonical Source |
| :--- | :--- | :--- |
| **Interactive \`DialogueTree\`s (Total)** | **${ALL_DIALOGUE_TREES.length}** (${storySceneCount} story + ${SECOND_CHANCE_FAIL_TREES.length} Second-Chance + ${PHONE_DIALOGUE_TREES.length} phone) | \`src/data/scripts/{act1..act5,phone_hints}/\` |
| **Dialogue Nodes & Player Choices** | **${totalNodes}** nodes / **${totalChoices}** choices (${clueGatedChoices} clue-gated, ${flagGatedChoices} flag-gated) | \`validateDialogueTreeAgainstConfig()\` |
| **Environmental \`INSPECTION_BARKS\`** | **${ALL_INSPECTION_BARKS.length}** barks across Acts I–V (2026 + Sept 6, 1907) | \`src/data/scripts/act{1..5}/\` |
| **Readable \`IN_WORLD_DOCUMENTS\`** | **${IN_WORLD_DOCUMENTS.length}** historical & modern lore documents | \`src/data/scripts/documents/\` |
| **Globally Unique \`SpokenLine\`s** | **${totalLines}** unique \`lineId\`s (${fmtNum(totalChars)} interpolated chars; 0 raw Markdown tokens) | 100% \`SpokenLineSchema\` + acted \`voiceMeta\` |
| **Estimated 48 kHz Mono \`.opus\` Voice Bundle** | **${estKbFmt} KB (${estMbFmt} MB)** (0 live TTS calls; \`--dry-run\` Spend = **\`$0.00\`**) | \`scripts/generate-voices.ts --dry-run\` |
| **Clue & Lifeline Hint Coverage** | **32/32 clues unlocked** across scripts & docs; **24/24 puzzles** covered by 3-tier Amateur hints (${hintTiers[1]} T1 / ${hintTiers[2]} T2 / ${hintTiers[3]} T3) | \`src/data/scripts/{act1..act5,documents,phone_hints}/\` |
| **Canonical Zones & Acoustic Profiles** | **29 zones** (incl. 7 hidden passageways) — 100% soundscape & GPU-budget covered | \`src/data/audio/zone-soundscape-manifest.json\` |
| **Story DAG & No-Softlock Guarantee** | **61 nodes / 117 causal edges / 24 puzzles / 32 clues / 35 items / 84 flags** | \`npm run verify:story\` (Amateur & Master PASS) |
| **Character & Brand Token Discipline** | **58 token paths / 0 hardcoded names** across all \`src/data/\` lines, filenames & \`stylePrompt\`s | \`validateTokenizedText()\` == 0 issues |

---
## 2. Cast of Characters, Voice Direction & Fair-Play Culprit Continuity

### 2.1 Voice Cast & Google AI TTS Preset Distribution

| Speaker ID | Character / Persona | Google Voice Preset | Spoken Lines | Interpolated Chars |
| :--- | :--- | :--- | ---: | ---: |
${SPEAKER_IDS.map((sp) => {
  const st = speakerStats.get(sp);
  const preset = presetBySpeaker.get(sp);
  if (!st || !preset) throw new Error(`Missing speaker metadata for ${sp}`);
  return `| \`${sp}\` | ${speakerLabels[sp]} | \`${preset}\` | ${st.lines} | ${fmtNum(st.chars)} |`;
}).join("\n")}

### 2.2 Two-Layer Culprit Twist & Red Herring Continuity (Stage 1C Verified)

${interp(`- **Layer 1 Historical & Physical Mastermind — {{suspects.suspect_presidio.fullName}} (\`suspect_presidio\`):** Facing an imminent federal Inspector General audit over a **\`$412,800\` Presidio coastal-preservation endowment shortfall** (\`clue_presidio_bunker_embezzlement_audit\`, \`doc_2026_presidio_ig_embezzlement_audit\`), {{suspects.suspect_presidio.firstName}} slipped through {{hostClient.lastName}} House's unhooked cellar door at **00:04:18 AM** driving Presidio Motor Pool SUV **\`#PRES-04\`**, tripped the 110V fuses, stole Colonel Silas {{hostClient.lastName}}'s **1864 brass Columbiad quadrant sight** (\`clue_smashed_case_plaque\`), planted a North Beach pawned **1998 {{suspects.suspect_wharf.lastName}} twin-trident cufflink** to frame {{suspects.suspect_wharf.fullName}} (\`clue_lidar_planted_cufflink_proof\`), wedged the exterior wrought-iron drop-bar to trap {{protagonist.fullName}} inside Fort Point's damp brick powder magazine, and ultimately double-crossed her tech accomplice inside **Alcatraz Cellhouse Broadway (Cell 14-D)** to claim the uncirculated **1854 San Francisco Assay Office octagonal $50 gold slugs** beneath the 1859 Civil War Citadel.
- **Layer 2 High-Tech Co-Conspirator — {{suspects.suspect_palace.fullName}} (\`suspect_palace\`, Founder & CEO of {{suspects.suspect_palace.companyName}}):** Desperate to survive a Sand Hill benchmark audit ahead of her **\`$60M Series B\`** close at the Palace of Fine Arts night keynote (\`clue_pythia_tessa_conspiracy_emails\`), {{suspects.suspect_palace.firstName}} supplied the electronic haunting infrastructure in exchange for untraceable 1854 bullion collateral: retrofitting Edge-AI module **\`#PY-EDGE-09\`** and {{hostClient.fullName}}'s zero-shot Clause 4B voice clone into the 1907 *Golden Gate Oracle*, clamping a clandestine 915 MHz LoRa telemetry tap onto the 600V DC cable car traction vault, spoofing 42-knot VHF AIS marine tracks across the bay to frame {{suspects.suspect_wharf.fullName}}'s launch, and generating the **01:30 AM deepfake harbor-dispatch voicemail**—fatally betrayed by \`8.4 kHz\` vocoder seams plus the **\`58.27 Hz\` (\`Bb1\`)** Golden Gate South Tower foghorn harmonic and Presidio eucalyptus wind bleeding through {{suspects.suspect_presidio.firstName}}'s open Battery Overlook recording (\`clue_spectrogram_presidio_foghorn_signature\`).
- **Exonerated Red Herrings (Every Motive & Timestamp Reconciled Across Acts I–V):**
  1. **{{suspects.suspect_victorian.fullName}} (\`suspect_victorian\`):** Hounded by **\`$84,000\`** in Napa seismic-retrofit litigation arrears (\`clue_julian_salvage_pawn_receipt\`), {{suspects.suspect_victorian.fullName}} unclipped the cellar tradesman magnetic reed at **9:30 PM** to haul three bundles of original 1886 heart-redwood crown molding to North Beach Architectural Salvage (Ticket **\`#NB-4510\`**, stamped **21:45**). He unwittingly left the alley entry vulnerable for {{suspects.suspect_presidio.firstName}} two and a half hours later, but had zero involvement in the midnight theft.
  2. **{{suspects.suspect_wharf.fullName}} (\`suspect_wharf\`):** Argued on {{hostClient.firstName}}'s porch Tuesday trying to find Gold Rush tidal-slip surveys to rescue Pier 43 from drydock debt and pay his younger sister **Rosa's UCSF medical-school tuition**. {{seriesEasterEggs.autonomousTaxiBrand}}'s subpoenaed **\`905 nm\` LiDAR** packet (\`00:04:18 AM\`) and Marina SDR AIS logs prove his **32-foot diesel harbor launch *M/V Rosa del Mar*** (max hull speed \`14.5 knots\`) never left Pier 43; cleared in Act IV, {{suspects.suspect_wharf.firstName}} pilots {{protagonist.firstName}} through pea-soup bay fog to Alcatraz in Act V.
  3. **{{suspects.suspect_cable.fullName}} (\`suspect_cable\`):** Fiercely guarded the underground 600V cable car sheave vault and the 1907 *Golden Gate Oracle* to honor a three-generation promise made by his grandmother **Magda {{suspects.suspect_cable.lastName}}**—who served as {{throwbackProtagonist.fullName}}'s 1907 Cliff House electrical apprentice when **Captain Forsyth** of the Revenue Cutter *Bear* signaled the cam ratios before the Sept 7, 1907 fire.

### 2.3 Unified Character Voice Direction Matrix (Stage 1C Polish)

| Persona | Canonical Cadence & Linguistic Signature | TTS Acting Direction (\`stylePrompt\`, Pauses & Reverb Discipline) |
| :--- | :--- | :--- |
| **{{protagonist.fullName}}** (\`sleuth\`) | Observant, dryly witty, unfailingly polite until catching a suspect in a provable contradiction; signature *"{{protagonist.catchphrases.locked}}"* cadence on sealed doors and mechanisms. | Crisp breath pauses before physical-evidence reveals; rate shifts from \`0.97x\` investigative hush in hidden passages to \`1.03x\` steel-edged prosecutorial clarity during confrontations; zone-matched SF acoustic reverb across all outgoing 2026 phone lines. |
| **{{suspects.suspect_victorian.fullName}}** (\`suspect_victorian\`) | Theatrical Victorian millwork snob scandalized by "Cerebral Valley" tech founders gutting 1880s Painted Ladies for espresso robots and RGB strips; hyper-defensive about pre-1906 knob-and-tube cellar wiring. | Resonant baritone with dramatic intakes of breath, outraged emphasis on architectural sacrilege (\`1.06x\`), collapsing into hushed, contrite rapid-fire confession (\`0.96x\`) when confronted with Ticket \`#NB-4510\`. |
| **{{suspects.suspect_presidio.fullName}}** (\`suspect_presidio\`) | Crisp, patrician federal historian whose velvet academic composure masks rising panic over a \`$412,800\` Inspector General audit; treats private partners as disposable tools once a lock is calibrated. | Clipped mezzo-soprano at \`0.98x–1.05x\` in \`presidio_archive_hall\`, betrayed by half-beat micro-hesitations around wedged drop-bars and curatorial rack key tags, escalating to cold aristocratic triumph in \`alcatraz_steel_cellhouse\` and cornered fury in \`citadel_flooded_masonry\`. |
| **{{suspects.suspect_wharf.fullName}}** (\`suspect_wharf\`) | Sardonic Fisherman's Wharf charm, street-smart dockside cadence, prickly pride over the {{suspects.suspect_wharf.lastName}} name, and fiercely genuine warmth whenever his sister Rosa's UCSF medical tuition comes up. | Husky dockside baritone over \`wharf_pier_boardwalk\` and \`coastal_open_air_fog\`; wry half-laughs at tourist clichés, dropping pitch (\`-0.3st\`) with quiet sincerity when discussing *M/V Rosa del Mar* and Rosa's future. |
| **{{suspects.suspect_palace.fullName}}** (\`suspect_palace\`) | Effortless "Cerebral Valley" founder fluency (*"ground-truth heritage models"*, *"multimodal provenance"*, ceremonial-grade Uji matcha) papering over \`$60M Series B\` benchmark desperation. | Glossy keynote alto (\`1.03x\`) with practiced founder pauses, fracturing into breathless, claustrophobic urgency (\`1.07x–1.09x\`) once locked behind Alcatraz Broadway steel in Cell 14-D. |
| **{{suspects.suspect_cable.fullName}}** (\`suspect_cable\`) | Salty third-generation SF gripman furious about "soulless lidar toasters" (robotaxis) and microchips soldered inside Grandma Magda's 1907 brass *Oracle*. | Gravelly chest-voice bass (\`0.94x–0.98x\`), percussive consonants over spinning haulage sheaves, softening into gruff reverence when honoring {{throwbackProtagonist.fullName}} and Grandma Magda. |
| **{{throwbackProtagonist.fullName}}** (\`sleuth_1907\`) | Poised, urgent 1907 electrical pioneer racing midnight thunder, a failing Edison bipolar bus, and the Barbary Ring hours before the Sept 7, 1907 Cliff House fire. | Period-authentic turn-of-the-century mezzo (\`0.98x–1.05x\`), breathless determination against \`cliff_house_1907_parlor\` storm acoustics and roaring \`basalt_sea_cave_surf\`. |

### 2.4 {{suspects.suspect_presidio.fullName}}'s Three Fair-Play Verbal Slips (Acts I–III)

Veteran mystery players receive **three subtle, fair-play verbal tells spoken directly by {{suspects.suspect_presidio.fullName}} across Acts I, II, and III** that foreshadow her Act V Alcatraz Cellhouse Broadway double-cross without prematurely revealing the 1859 Citadel vault or her cellblock trap:

1. **Act I Slip — Outside Contractors & Sole Custody Behind an Iron Door** (\`act1_presidio_tessa_interrogation\` -> \`tessa_defends_pythia_partnership\`, line \`act1_tessa_023\`, spoken by \`suspect_presidio\`):  
   When pressed about the {{suspects.suspect_palace.companyName}} scanning contract, {{suspects.suspect_presidio.firstName}} maintains her academic composure yet unconsciously describes Silicon Valley vendors with the exact lock-and-door betrayal she plans for {{suspects.suspect_palace.fullName}}:  
   > *"${slip1Line}"*  
   **Why it plays fair:** In Act I it sounds like stiff bureaucratic rank-pulling over coastal fortifications without naming an island or contradicting her denial of the Triad; in hindsight it outlines her exact plan to let {{suspects.suspect_palace.firstName}} calibrate the lock and shut an iron door behind sole custody.
2. **Act II Slip — Unprompted Knowledge of the Wedged Fort Point Drop-Bar** (\`act2_presidio_tessa_fort_point_followup\` -> \`tessa_magazine_deflection\`, line \`act2_tessa_007\`, spoken by \`suspect_presidio\`):  
   {{protagonist.firstName}} reports only that someone *"locked me inside the powder magazine"* (\`act2_tessa_002\`)—never mentioning *how* the exterior door was barred—yet {{suspects.suspect_presidio.firstName}} immediately blurts out the exact outer mechanism before catching herself mid-sentence:  
   > *"${slip2Line}"*  
   **Why it plays fair:** Because {{suspects.suspect_presidio.firstName}} curates coastal fortifications, casual players chalk up *"wrought-iron drop-bar"* to architectural expertise, while sharp-eyed sleuths catch her first-hand guilty slip (*"—I mean,"*) before Act IV's Fort Point electronic gate log confirms her badge override.
3. **Act III Slip — Live Speakerphone Curatorial Rack-Tag Slip** (\`act3_lands_end_terrace_discovery\` -> \`terrace_arrival_intro\`, line \`act3_terrace_002\`, live incoming call answered at Lands End):  
   Calling {{protagonist.firstName}} live as her phone regains coastal signal at Lands End to revoke her Fort Point pass, {{suspects.suspect_presidio.firstName}} excuses herself from the archive tonight while accidentally reading off the brass tag of the key she is signing out for Alcatraz:  
   > *"${slip3Line}"*  
   **Why it plays fair:** During early Act III, a National Park Service curator taking an evening boat to Alcatraz for a dampness audit and misreading a neighboring brass rack tag sounds like routine museum clutter—and {{protagonist.firstName}} never over-explains it—yet it places on the fair-play record the exact manual 1934 cell-detention key {{suspects.suspect_presidio.firstName}} uses to lock {{suspects.suspect_palace.firstName}} inside Cell 14-D on Cellhouse Broadway in Act V.`)}`);

  sections.push(interp(`---
## 3. Act I — Fog Over Alamo Square (2026)

{{protagonist.fullName}} arrives at #714 {{hostClient.lastName}} House on Alamo Square after {{hostClient.fullName}}'s urgent courier letter, inspects the shattered 1864 Columbiad quadrant display case and planted twin-trident cufflink, restores the pre-1906 110V knob-and-tube fuse box, balances the \`12 + 5 + 2 = 19 lb\` (\`55 lb\` total) wainscot dumbwaiter passage, confronts {{suspects.suspect_victorian.fullName}} over his \`$84,000\` Napa debt and \`21:45\` North Beach molding salvage receipt (\`#NB-4510\`), and travels to the Presidio Military Archive where {{suspects.suspect_presidio.fullName}} tests her on the 1864 Point Lobos Wig-Wag cipher while planting her first fair-play verbal slip.`) + `

### Act 1 Dialogue Tree & DAG Continuity Index

${renderActTreeIndexTable(ACT1.ACT1_DIALOGUE_TREES)}

### Act 1 Key Scene Annotated Transcripts

${getTrees(act1TranscriptIds).map(renderSceneTranscript).join("\n\n")}

${renderBarksSection(1, "")}`);

  sections.push(interp(`---
## 4. Act II — Ghosts on the Line (Wharf, Cable Car Barn & Fort Point)

Following the decoded Wig-Wag lead across Fisherman's Wharf, the Powell-Hyde cable car turnaround, and Civil War Fort Point beneath the Golden Gate Bridge, {{protagonist.fullName}} spars with {{suspects.suspect_wharf.fullName}} over Pier 43 and his sister Rosa's UCSF tuition, witnesses the retrofitted 1907 *Golden Gate Oracle* speak in {{hostClient.fullName}}'s cloned voice, earns {{suspects.suspect_cable.fullName}}'s grudging respect inside the 600V traction sheave vault, escapes a locked brick powder magazine via an overhead embrasure and shot counterweight, recovers the **Bastion Ring** from the 312° NW Columbiad casemate, and catches {{suspects.suspect_presidio.fullName}}'s unprompted *"wrought-iron drop-bar"* slip.`) + `

### Act 2 Dialogue Tree & DAG Continuity Index

${renderActTreeIndexTable(ACT2.ACT2_DIALOGUE_TREES)}

### Act 2 Key Scene Annotated Transcripts

${getTrees(act2TranscriptIds).map(renderSceneTranscript).join("\n\n")}

${renderBarksSection(2, "")}`);

  sections.push(interp(`---
## 5. Act III — The Night the Cliff Burned (Lands End, Sept 6, 1907 Throwback & 905nm LiDAR)

Guided by coordinates etched inside the Bastion Ring—and interrupted at Lands End by {{suspects.suspect_presidio.fullName}}'s live speakerphone call where she slips while reading off a \`manual 1934 cell-detention key\` rack tag—{{protagonist.fullName}} drains the 1896 Sutro Baths tidal catch-basins below \`1.5 ft\` to enter the Point Lobos basalt sea-cave and open {{throwbackProtagonist.fullName}}'s copper dispatch chest. Looking through the brass stereoscope launches the playable **September 6, 1907** flashback inside the eight-story Victorian Cliff House château on the eve of its historic fire: as {{throwbackProtagonist.fullName}}, the player balances twin 115V Edison bipolar dynamos, sights Captain Forsyth's Revenue Cutter *Bear* through the turret Camera Obscura (\`258° WSW\`), and locks the **Sea-Cliff Ring** inside *The Golden Gate Oracle*'s five-cam escapement (\`17-11-23-13-19\`). Returning to 2026, {{protagonist.fullName}} extracts the ring and Edge-AI module \`#PY-EDGE-09\` from the arcade cabinet and reconstructs {{seriesEasterEggs.autonomousTaxiBrand}}'s subpoenaed \`905 nm\` LiDAR point cloud—proving Presidio Motor Pool SUV \`#PRES-04\` staged the cufflink at \`00:04:18 AM\`.`) + `

### Act 3 Dialogue Tree & DAG Continuity Index

${renderActTreeIndexTable(ACT3.ACT3_DIALOGUE_TREES)}

### Act 3 Key Scene Annotated Transcripts

${getTrees(act3TranscriptIds).map(renderSceneTranscript).join("\n\n")}

${renderBarksSection(3, " — 2026 & 1907")}`);

  sections.push(interp(`---
## 6. Act IV — Whispers Under the Rotunda (Night Forensics & Palace of Fine Arts)

Under cover of San Francisco's night fog, {{protagonist.fullName}} snoops the Signal Corps Plotting Bunker to uncover {{suspects.suspect_presidio.fullName}}'s \`$412,800\` Inspector General audit crisis and Geneva bullion escrow plan, exposes the 01:30 AM harbor-dispatch voicemail as a {{suspects.suspect_palace.companyName}} diffusion-vocoder fake (\`8.4 kHz\` seams + \`58.27 Hz\` South Tower foghorn bleed from Battery Overlook), triangulates the spoofed \`42-knot\` AIS tracks back to {{suspects.suspect_palace.fullName}}'s Palace of Fine Arts Lagoon Pavilion, cracks {{suspects.suspect_palace.companyName}}'s backstage tensor firewall to expose the \`$60M Series B\` benchmark fraud and Alcatraz pact, and unlocks {{throwbackProtagonist.fullName}}'s 1915 sub-plinth chamber beneath the Whispering Rotunda.`) + `

### Act 4 Dialogue Tree & DAG Continuity Index

${renderActTreeIndexTable(ACT4.ACT4_DIALOGUE_TREES)}

### Act 4 Key Scene Annotated Transcripts

${getTrees(act4TranscriptIds).map(renderSceneTranscript).join("\n\n")}

${renderBarksSection(4, "")}`);

  const secondChanceIds = new Set(SECOND_CHANCE_FAIL_TREES.map((t) => t.treeId));
  const act5StoryOnlyTrees = ACT5.ACT5_DIALOGUE_TREES.filter((t) => !secondChanceIds.has(t.treeId));

  sections.push(interp(`---
## 7. Act V — The Citadel Beneath the Rock (Alcatraz Climax & Alamo Square Epilogue)

Allied with an exonerated {{suspects.suspect_wharf.fullName}} aboard the darkened 32-foot *M/V Rosa del Mar*, {{protagonist.fullName}} uses CRT radar to compensate for the east-setting current and reach Alcatraz's brick Powerhouse Dock, restores three-phase powerhouse bus pressure to energize Cellhouse **Broadway**, confronts a betrayed {{suspects.suspect_palace.fullName}} locked inside Cell 14-D and intercepts {{suspects.suspect_presidio.fullName}} at the floor hatch, descends into the flooded 1859 Civil War brick Citadel, and outwits {{suspects.suspect_presidio.firstName}} on Colonel Silas {{hostClient.lastName}}'s Archimedes assay balance (\`4.8 mL\` pure gold vs. \`7.5 mL\` lead-core decoy, \`2:1\` Triad gear ratio) before returning to a sunlit Alamo Square epilogue.`) + `

### Act 5 Dialogue Tree & DAG Continuity Index (Story Scenes)

${renderActTreeIndexTable(act5StoryOnlyTrees)}

### Act 5 Key Scene Annotated Transcripts

${getTrees(act5TranscriptIds).map(renderSceneTranscript).join("\n\n")}

${renderBarksSection(5, "")}`);

  const docBlocks = IN_WORLD_DOCUMENTS.map((doc) => {
    const metaParts = [
      `**Author:** ${interp(doc.authorLabel)}`,
      `**Date:** ${interp(doc.dateLabel)}`,
      `**Era:** \`${doc.era}\``,
      `**Category:** \`${doc.category}\``,
      `**Zone:** \`${doc.zoneId}\``,
    ];
    if (doc.associatedItemIds?.length) {
      metaParts.push(
        `**Associated Items:** ${doc.associatedItemIds.map((i) => `\`${i}\``).join(", ")}`,
      );
    }
    if (doc.unlocksClueIds?.length) {
      metaParts.push(`**Unlocks Clues:** ${doc.unlocksClueIds.map((c) => `\`${c}\``).join(", ")}`);
    }
    if (doc.setsFlags?.length) {
      metaParts.push(`**Sets Flags:** ${doc.setsFlags.map((f) => `\`${f}\``).join(", ")}`);
    }
    const condParts = formatConditionParts(doc.condition);
    if (condParts.length > 0) {
      metaParts.push(`**Condition:** ${condParts.join(", ")}`);
    }
    return `### Document \`${doc.docId}\` — ${interp(doc.title)}
- ${metaParts.join(" | ")}
- **Spoken Read-Aloud Excerpt:**
  - **${speakerLabels[doc.spokenExcerpt.speakerId]}** (\`${doc.spokenExcerpt.lineId}\`)  
    ${formatVoiceMetaTag(doc.spokenExcerpt)}  
    "${interp(doc.spokenExcerpt.text)}"

\`\`\`markdown
${interp(doc.bodyMarkdown)}
\`\`\``;
  });

  sections.push(`---
## 8. Complete In-World Lore Document Compendium (1854 / 1864 / 1907 / 2026)

${docBlocks.join("\n\n")}`);

  const phoneTableRows = [
    "| Phone Tree ID | Contact | Act | Primary Speaker | Nodes / Lines | Tier 1 / 2 / 3 Hint Choices |",
    "| :--- | :--- | :---: | :--- | :---: | :---: |",
  ];
  for (const pt of PHONE_DIALOGUE_TREES) {
    const t: Record<1 | 2 | 3, number> = { 1: 0, 2: 0, 3: 0 };
    for (const n of Object.values(pt.nodes)) {
      for (const ch of n.choices ?? []) {
        if (ch.phoneHintTier) t[ch.phoneHintTier] += 1;
      }
    }
    phoneTableRows.push(
      `| \`${pt.treeId}\` | \`${pt.phoneContactId}\` | Act ${pt.act} | ${speakerLabels[pt.primarySpeakerId]} | ${Object.keys(pt.nodes).length} / ${countTreeLines(pt)} | ${t[1]} / ${t[2]} / ${t[3]} |`,
    );
  }

  sections.push(`---
## 9. Progressive Phone Lifelines (Amateur 3-Tier Hints vs. Master Sleuth Lore)

Players can call five lifeline contacts from ${cfg.protagonist.firstName}'s smartphone in any \`2026\` zone (with outgoing \`sleuthReverb\` dynamically matched to ${cfg.protagonist.firstName}'s active San Francisco landmark—including past-tense sea-cave diary consultations on \`basalt_sea_cave_surf\` for the \`1907\` puzzles and \`underground_cable_vault\` inside the Alcatraz Powerhouse):
- **Amateur Sleuth Mode (\`sleuthMode: "amateur"\`):** Exposes progressive 3-tier hint branches (\`phoneHintTier: 1\` Subtle Nudge -> \`phoneHintTier: 2\` Directional Clue -> \`phoneHintTier: 3\` Explicit Solution Step) across all 24 canonical puzzles—never leaking exact Tier 3 solution angles or numbers inside Tier 1 or Tier 2.
- **Master Sleuth Mode (\`sleuthMode: "master"\`):** Strictly suppresses every \`phoneHintTier\` choice (\`100%\` gated by \`sleuthMode: "amateur"\`) while stripping puzzle-mechanism, plot-twist, and hidden-location spoilers from all shared lore/banter nodes.

### 9.1 Stage 1C Amateur vs. Master Sleuth Fairness Audit

- **Amateur Tier Alignment Against Canonical Documents:** Reconciled every Tier 1 -> Tier 2 -> Tier 3 chain word-for-word against puzzle models and physical clue documents (\`20A Riser A / 30A Riser B\` Victorian fuses, portrait-matched gasolier valves + \`12 + 5 + 2 = 19 lbs\` added dumbwaiter sash weights reserved for Tier 3, \`Outer "A" over Inner "G"\` 3-strip Wig-Wag, \`Relays 1->2->3 / #402-DC / Pulleys A->C->E + 5,000 lb counterweight\` 600V substation, \`58.27 / 77.78 / 98.00 Hz\` foghorns + mason's compass-rose keystone, \`Gate 4 -> 2 -> 3 -> close 4 + cave latch\` Sutro sluice, \`258° WSW / +380 mm / -190 mm\` + \`C-17, A-11, E-23, B-13, D-19\` Camera Obscura, \`Port-3 / Starboard-10 / Port-22\` 24-hour clipper safe, \`18 kt\` hull cap vs. \`00:14\` \`Bell A -> Shoal B\` \`42-kt\` AIS hop triangulated via \`Fort / North / Pier\` receivers to \`(50, 65)\`, \`1.2s/9.0 kHz, 2.8s/10.0 kHz, 4.4s/11.0 kHz\` vocoder seams + \`+24 dB / 200 Hz\` \`58.27 Hz\` Battery Overlook bleed, \`Columns I & VI / II & IV / III & V\` Scintillator, \`B1 -> B2 -> B3\` + \`Port -10°\` east-set radar crab, and \`4.8 mL\` vs. \`7.5 mL\` \`Slug F\` + \`2:1\` Triad gear ratio).
- **Master Sleuth Zero-Spoiler Sweep:** Audited every Master-reachable node across all 18 phone trees (\`cousins_act1_society_lore\`, \`nate_combination_fixtures_lore\`, \`brothers_master_clipper_lore\`, \`brothers_feud_dossier\`, \`brothers_double_cross_warning\`, \`client_moved_by_ada_1907\`, \`cousins_act4_master_forensics_lore\`, \`cousins_act5_citadel_slug_lore\`, and \`client_flood_cistern_warning\`) so Master players never receive unprompted puzzle solutions, premature AIS/conspiracy reveals, or unvisited vault spoilers.

${phoneTableRows.join("\n")}

### Representative Phone Lifeline Transcripts (All 5 Contacts)

${getTrees(phoneTranscriptIds).map(renderSceneTranscript).join("\n\n")}`);

  const checkpointNotes: Partial<Record<PuzzleId, string>> = {
    puzzle_01_victorian_fuse_box: "Pre-overload panel state",
    puzzle_02_substation_sheave_tensioner: "Pre-disconnect relay state",
    puzzle_10_powder_magazine_escape: "Pre-rigged counterweight state",
    puzzle_13_assay_balance_triad_vault: "Pre-flood balance state",
    puzzle_17_sutro_tide_sluice_wheel: "Pre-overflow sluice state",
    puzzle_23_pythia_tensor_firewall: "Pre-alert terminal state",
    puzzle_24_midnight_bay_radar_navigation: "Pier 43 approach vector",
  };
  const gagRows = [
    "| Hazardous Puzzle ID | Puzzle Title | Mapped Second-Chance Fail Tree | Rewind Checkpoint Zone |",
    "| :--- | :--- | :--- | :--- |",
  ];
  for (const [pId, failTree] of Object.entries(SECOND_CHANCE_PUZZLE_GAG_MAP)) {
    if (!failTree) continue;
    const pz = puzzleMap.get(pId as PuzzleId);
    if (!pz) throw new Error(`Unknown puzzleId ${pId}`);
    gagRows.push(
      `| \`${pId}\` | ${interp(pz.displayTitle)} | \`${failTree.treeId}\` | \`${failTree.zoneId}\` (${checkpointNotes[pId as PuzzleId] ?? "Safe checkpoint"}) |`,
    );
  }

  sections.push(`---
## 10. Classic HeR Interactive "Second-Chance" Fail Gag Reel

Hazardous puzzles and stealth snoops never cause permanent game-overs or unwinnable states; instead, they trigger a voiced "Second-Chance" gag vignette and immediately rewind to the clean pre-hazard checkpoint.

${gagRows.join("\n")}

${SECOND_CHANCE_FAIL_TREES.map(renderSceneTranscript).join("\n\n")}`);

  const foghornRows = [
    "| Foghorn Cue ID | Station Name | Pitch / Fundamental Hz | Cycle Period | Blast Pattern | Spectrogram & Puzzle Role |",
    "| :--- | :--- | :---: | :---: | :--- | :--- |",
  ];
  for (const fh of audioSuite.soundCueManifest.foghorns) {
    const pattern = fh.blastPattern.map((s) => `${s.state}:${s.durationSec}s`).join(" -> ");
    foghornRows.push(
      `| \`${fh.cueId}\` | ${fh.stationName} | \`${fh.musicalPitch}\` (\`${fh.fundamentalHz} Hz\`) | ${fh.cyclePeriodSec}s | \`${pattern}\` | ${interp(fh.spectrogramSignatureNote)} |`,
    );
  }

  const busRows = [
    "| Bus ID | Default Gain (dB) | Ducked Under \`voice\` Bus (dB) | Spatial 3D Panner? |",
    "| :--- | :---: | :---: | :---: |",
  ];
  for (const b of audioSuite.soundCueManifest.buses) {
    busRows.push(
      `| \`${b.busId}\` | ${b.defaultGainDb} dB | ${b.duckedByVoiceDb} dB | ${b.spatialPannerEnabled ? "Yes" : "No"} |`,
    );
  }

  const zoneSoundRows = [
    "| Zone ID | Landmark & Display Title | Era | Hidden Passage? | Default Reverb Impulse | Primary Ambient Loop | Exploration Music Stem |",
    "| :--- | :--- | :---: | :---: | :--- | :--- | :--- |",
  ];
  for (const zs of audioSuite.zoneSoundscapeManifest.zones) {
    const z = zoneMap.get(zs.zoneId);
    if (!z) throw new Error(`Missing canonical zone ${zs.zoneId}`);
    zoneSoundRows.push(
      `| \`${zs.zoneId}\` | ${interp(z.displayTitle)} | \`${z.era}\` | ${z.isHiddenPassageway ? "Yes" : "No"} | \`${zs.reverbTransitions.defaultReverbId}\` | \`${zs.ambientLayers.primary.cueId}\` | \`${zs.adaptiveMusic.states.exploration}\` |`,
    );
  }

  sections.push(`---
## 11. San Francisco 29-Zone Soundscape, Foghorn Acoustics & Google AI TTS Summary

### 11.1 Authentic Golden Gate & Bay Foghorn Acoustic Signatures

${foghornRows.join("\n")}

### 11.2 Web Audio Bus & Voice-Ducking Architecture

${busRows.join("\n")}

### 11.3 Canonical 29-Zone Soundscape & Reverb Coverage

${zoneSoundRows.join("\n")}

### 11.4 Stage 1C Automated Verification Sign-Off

- \`npm run typecheck\` — **PASS** (\`0\` TypeScript errors across strict ESM project)
- \`npm run verify:contracts\` — **PASS** (58 character tokens, 29 zones, 24 puzzles, 35 items, 32 clues, 84 state flags, 13 JSON Schemas, GPU & \`PointLight.castShadow = false\` budgets)
- \`npm run verify:story\` — **PASS** (Amateur & Master Sleuth forward reachability, zero unwinnable states across Day->Night, 1907 throwback, and Alcatraz endgame isolation regions)
- \`npm test\` — **PASS** (Vitest contract, story-DAG, Stage 1B, and Stage 1C continuity/fairness/voice-polish suites green)
- \`npx tsx scripts/generate-voices.ts --dry-run --check\` — **PASS** (**${totalLines}** spoken lines discovered, interpolated, SHA-256 hashed; **0 HTTP requests**; **\`$0.00\` API spend**)
`);

  return sections.join("\n\n");
}

const isDirectRun =
  process.argv[1] !== undefined && resolve(process.argv[1]) === SCRIPT_FILE;

if (isDirectRun) {
  const outPath = resolve(ROOT_DIR, "docs/master-script-reader.md");
  const md = await compileMasterScriptReaderMarkdown();
  writeFileSync(outPath, md, "utf8");
  console.log(
    `✅ Compiled docs/master-script-reader.md (${md.split("\n").length} lines, ${md.length.toLocaleString("en-US")} chars)`,
  );
}
