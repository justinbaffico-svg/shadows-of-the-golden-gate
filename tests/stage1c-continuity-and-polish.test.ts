import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  CharactersConfigSchema,
  PUZZLE_IDS,
  ROOM_IMPULSE_REVERB_IDS,
  interpolateCharacterTokens,
  type DialogueNode,
  type DialogueTree,
  type SpokenLine,
} from "../src/contracts/index.js";
import {
  ACT1_INSPECTION_BARKS,
  ACT3_DIALOGUE_TREES,
  ALL_DIALOGUE_TREES,
  ALL_INSPECTION_BARKS,
  IN_WORLD_DOCUMENTS,
  PHONE_DIALOGUE_TREES,
} from "../src/data/scripts/index.js";
import { compileMasterScriptReaderMarkdown } from "../scripts/compile-master-script-reader.js";

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const charactersConfig = CharactersConfigSchema.parse(
  JSON.parse(readFileSync(resolve(ROOT_DIR, "config/characters.json"), "utf8")),
);
const masterReaderMd = readFileSync(resolve(ROOT_DIR, "docs/master-script-reader.md"), "utf8");

function collectAllInterpolatedScriptStrings(): string[] {
  const bucket: string[] = [];
  for (const tree of ALL_DIALOGUE_TREES) {
    for (const node of Object.values(tree.nodes)) {
      for (const line of node.lines) {
        bucket.push(interpolateCharacterTokens(line.text, charactersConfig));
      }
      for (const choice of node.choices ?? []) {
        bucket.push(interpolateCharacterTokens(choice.text, charactersConfig));
        if (choice.playerLine) {
          bucket.push(interpolateCharacterTokens(choice.playerLine.text, charactersConfig));
        }
      }
    }
  }
  for (const bark of ALL_INSPECTION_BARKS) {
    bucket.push(interpolateCharacterTokens(bark.line.text, charactersConfig));
  }
  for (const doc of IN_WORLD_DOCUMENTS) {
    bucket.push(interpolateCharacterTokens(doc.title, charactersConfig));
    bucket.push(interpolateCharacterTokens(doc.authorLabel, charactersConfig));
    bucket.push(interpolateCharacterTokens(doc.dateLabel, charactersConfig));
    bucket.push(interpolateCharacterTokens(doc.bodyMarkdown, charactersConfig));
    bucket.push(interpolateCharacterTokens(doc.spokenExcerpt.text, charactersConfig));
  }
  return bucket;
}

function getTree(treeId: string): DialogueTree {
  const found = ALL_DIALOGUE_TREES.find((t) => t.treeId === treeId);
  expect(found, `Expected DialogueTree "${treeId}" to exist`).toBeDefined();
  return found!;
}

function findLineById(lineId: string): SpokenLine {
  for (const tree of ALL_DIALOGUE_TREES) {
    for (const node of Object.values(tree.nodes)) {
      for (const l of node.lines) {
        if (l.lineId === lineId) return l;
      }
      for (const ch of node.choices ?? []) {
        if (ch.playerLine?.lineId === lineId) return ch.playerLine;
      }
    }
  }
  for (const b of ALL_INSPECTION_BARKS) {
    if (b.line.lineId === lineId) return b.line;
  }
  for (const d of IN_WORLD_DOCUMENTS) {
    if (d.spokenExcerpt.lineId === lineId) return d.spokenExcerpt;
  }
  throw new Error(`SpokenLine "${lineId}" not found`);
}

describe("Stage 1C — Full-Mystery Continuity, Fair-Play Subtlety, Hint Fairness & Voice Direction Polish", () => {
  it("eliminates all cross-Swarm continuity drift and synchronizes puzzle numbers across scripts, documents, phone hints, and docs/master-script-reader.md", () => {
    const corpus = [...collectAllInterpolatedScriptStrings(), masterReaderMd];

    const forbiddenDriftPatterns: readonly RegExp[] = [
      /\bKlara\b/i,
      /\bCaptain Hollis\b/i,
      /\bLazarus Ledger\b/i,
      /\bSea Wraith\b/i,
      /\bMist-Runner\b/i,
      /\btwenty-eight-footer\b/i,
      /\bhotel (?:developer|lease) option\b/i,
      /\$1\.4M/i,
      /\btwo hundred eighty(?:\s+thousand)?\b/i,
      /\bquarter of a million\b/i,
      /\bforty-million\b/i,
      /\$80M\b/i,
      /\bLeft to 24\b/i,
      /\bRight to 16\b/i,
      /\b295 degrees WNW\b/i,
      /\b35 pounds total\b/i,
      /\beleven PM\b/i,
      /#PF-09\b/i,
      /crossed-trident-and-castle/i,
      /52\.5\s*Knots/i,
      /46\.0\s*Knots/i,
      /Alcatraz Bell Buoy #4/i,
      /\bfour-hundred-thousand-dollar\b/i,
      /locked in an 1859 Alcatraz casemate/i,
      /quadcopter drone snatched the Sentinel Ring/i,
      /\bProfessor Prof\./i,
      /\bDr\.\s+Dr\./i,
      /\bPythia AI AI\b/i,
      /\bWayfarer Autonomous Autonomous\b/i,
      /\(Law Office\)/i,
      /\bundefined\b/i,
      /\bNaN\b/,
      /\[object\b/i,
      /\{\{[a-zA-Z0-9_.]+\}\}/,
    ];

    for (const text of corpus) {
      for (const forbidden of forbiddenDriftPatterns) {
        if (text === masterReaderMd && forbidden.source.includes("\\{\\{")) {
          // Allow only literal `{{...}}` explanation, never unresolved `{{protagonist...}}` tokens
          expect(masterReaderMd).not.toMatch(/\{\{[a-zA-Z][a-zA-Z0-9_.]*\}\}/);
          continue;
        }
        expect(text).not.toMatch(forbidden);
      }
    }

    // Assert canonical reconciled facts appear across both scripts/docs and master-script-reader.md
    const joinedScripts = collectAllInterpolatedScriptStrings().join("\n");
    for (const canonicalFact of [
      "$412,800",
      "four hundred twelve thousand",
      "$60M",
      "sixty-million-dollar Series B",
      "Rosa del Mar",
      "Magda Kowalski",
      "Captain Forsyth",
      "NB-4510",
      "#PRES-04",
      "compass-rose keystone",
      "42",
    ]) {
      expect(joinedScripts).toContain(canonicalFact);
      expect(masterReaderMd).toContain(canonicalFact);
    }

    // Verify Puzzle 09, Puzzle 19, and Puzzle 22 exact numerical alignment between clues/docs and hints
    expect(interpolateCharacterTokens(findLineById("act2_fort_010").text, charactersConfig)).toMatch(
      /mason's compass-rose keystone/i,
    );

    const aisTier2 = interpolateCharacterTokens(findLineById("phone_cousins_late_044").text, charactersConfig);
    const aisTier3a = interpolateCharacterTokens(findLineById("phone_cousins_late_045").text, charactersConfig);
    const aisTier3b = interpolateCharacterTokens(findLineById("phone_cousins_late_046").text, charactersConfig);
    expect(aisTier2).toMatch(/18 knots/i);
    expect(aisTier2).toMatch(/42(?:-|\s+)knots?/i);
    expect(aisTier3a).toMatch(/00:14.*Bell A to Shoal B.*1\.4 nautical miles in 2 minutes/i);
    expect(aisTier3b).toMatch(/Fort Receiver to radius 30.*North Receiver to radius 40.*Pier Receiver to radius 30.*\(50,\s*65\)/i);

    const specTier3a = interpolateCharacterTokens(findLineById("phone_cousins_late_058").text, charactersConfig);
    const specTier3b = interpolateCharacterTokens(findLineById("phone_cousins_late_059").text, charactersConfig);
    expect(specTier3a).toMatch(/1\.2s and 9\.0 kHz.*2\.8s and 10\.0 kHz.*4\.4s and 11\.0 kHz/i);
    expect(specTier3b).toMatch(/\+24 dB.*200 Hz.*Presidio Battery Overlook.*58\.27 Hz/i);
    // Verify document spoken-excerpt & collector-memo alignment with Act V Broadway / 1859 Citadel layout
    expect(interpolateCharacterTokens(findLineById("doc_2026_tessa_audit_001").text, charactersConfig)).toMatch(
      /four-hundred-twelve-thousand-eight-hundred-dollar/i,
    );
    const collectorDoc = IN_WORLD_DOCUMENTS.find(
      (d) => d.docId === "doc_2026_tessa_antiquities_collector_correspondence",
    );
    expect(collectorDoc).toBeDefined();
    expect(interpolateCharacterTokens(collectorDoc!.bodyMarkdown, charactersConfig)).toMatch(
      /locked in Cell 14-D on Cellhouse Broadway while I descend into the 1859 Citadel/i,
    );
  });

  it("compiles docs/master-script-reader.md deterministically with zero undefined/NaN tokens and complete portraitEmotion/pitch/SFX tags", async () => {
    const freshlyCompiled = await compileMasterScriptReaderMarkdown();
    expect(masterReaderMd).toBe(freshlyCompiled);
    expect(masterReaderMd).not.toMatch(/\bundefined\b/i);
    expect(masterReaderMd).not.toMatch(/\bNaN\b/);

    const voiceMetaTags = masterReaderMd.match(/\*\[Voice\/Reverb\/SFX:[^\n]+\]\*/g) ?? [];
    // Palace (+1) and Fort Point (-2: act2_fort_020/024 moved into drop-bar scuffs conversation).
    expect(voiceMetaTags.length).toBe(679);
    for (const tag of voiceMetaTags) {
      expect(tag).toMatch(
        /emotion=`(?:neutral|curious|determined|suspicious|flustered|defensive|amused|urgent|eerie)`/,
      );
    }
    expect(masterReaderMd).toMatch(/pitch=[+-][0-9.]+st/);
    expect(masterReaderMd).toMatch(/sfxBefore=`[a-z0-9_]+`/);
    expect(masterReaderMd).toMatch(/sfxAfter=`[a-z0-9_]+`/);
    expect(masterReaderMd).toMatch(/(?:Node|Choice) SFX Hooks:|SFX: `[a-z0-9_]+`/);
    for (const tag of voiceMetaTags) {
      expect(tag).not.toMatch(/\{\{|\}\}/);
    }

    const act5StoryIndexSection =
      masterReaderMd.split("### Act 5 Dialogue Tree & DAG Continuity Index (Story Scenes)")[1]?.split("### ")[0] ?? "";
    expect(act5StoryIndexSection).toContain("`tree_act5_pier43_dante_alliance`");
    expect(act5StoryIndexSection).toContain("`tree_act5_sunny_alamo_epilogue`");
    expect(act5StoryIndexSection).not.toMatch(/tree_act5_fail_/);

    const docHeadings = masterReaderMd.match(/^### Document `doc_[a-z0-9_]+`/gm) ?? [];
    expect(docHeadings).toHaveLength(IN_WORLD_DOCUMENTS.length);
  });

  it("unifies the 7 lead character voices and plants Dr. Tessa Sterling's 3 fair-play verbal slips across Acts I–III", () => {
    // 1. Sleuth iconic "It's locked" token cadence in environmental inspection barks
    const rawLockedTokenBarks = ALL_INSPECTION_BARKS.filter((b) =>
      b.line.text.includes("{{protagonist.catchphrases.locked}}"),
    );
    expect(rawLockedTokenBarks.length).toBeGreaterThanOrEqual(4);
    expect(ACT1_INSPECTION_BARKS.some((b) => b.line.text.includes("{{protagonist.catchphrases.locked}}"))).toBe(
      true,
    );

    // 2. Julian Croft: Victorian millwork snob, knob-and-tube wiring defense, SF hacker-house rant
    const julianBlackout = interpolateCharacterTokens(findLineById("act1_julian_019").text, charactersConfig);
    const julianTechRant = interpolateCharacterTokens(findLineById("act1_julian_020").text, charactersConfig);
    expect(julianBlackout).toMatch(/knob-and-tube 110-volt wiring/i);
    expect(julianTechRant).toMatch(/Cerebral Valley|Stick-Eastlake|mahogany|espresso robot/i);

    // 3. Dr. Tessa Sterling's 3 Subtle Fair-Play Verbal Slips in Acts I–III (all spoken by `suspect_presidio`, cover-consistent)
    // Slip #1 (Act I): 1860s coastal magazine -> outside contractors calibrate the lock -> iron door closes behind sole custody
    const slip1Line = findLineById("act1_tessa_023");
    const slip1 = interpolateCharacterTokens(slip1Line.text, charactersConfig);
    expect(slip1Line.speakerId).toBe("suspect_presidio");
    expect(slip1).toMatch(
      /1860s coastal magazine: outside contractors calibrate the lock, and then the iron door closes behind sole government custody/i,
    );
    expect(slip1).not.toMatch(/sharing the vault|cipher reads clean|Alcatraz|Broadway|Cell 14-D/i);

    // Slip #2 (Act II): Nancy (`act2_tessa_002`) never mentions how the powder magazine was barred, yet Tessa blurts "wrought-iron drop-bar"
    const claireAmbushPrompt = findLineById("act2_tessa_002");
    const slip2aLine = findLineById("act2_tessa_007");
    const slip2bLine = findLineById("act2_tessa_012");
    const claireReport = interpolateCharacterTokens(claireAmbushPrompt.text, charactersConfig);
    const slip2a = interpolateCharacterTokens(slip2aLine.text, charactersConfig);
    const slip2b = interpolateCharacterTokens(slip2bLine.text, charactersConfig);
    expect(claireAmbushPrompt.speakerId).toBe("sleuth");
    expect(claireReport).toMatch(/locked me inside the powder magazine/i);
    expect(claireReport).not.toMatch(/drop-bar/i);
    expect(slip2aLine.speakerId).toBe("suspect_presidio");
    expect(slip2a).toMatch(/Wedged the outer wrought-iron drop-bar\?.*—I mean,/i);
    expect(slip2a).not.toMatch(/\bahem\b/i);
    expect(slip2bLine.speakerId).toBe("suspect_presidio");
    expect(slip2b).not.toMatch(/federal island|solitary steel|vault swings wide/i);

    // Slip #3 (Act III): Live speakerphone call at Lands End (`act3_terrace_001`–`002`) where Tessa misreads a brass rack tag
    // without spoiling Broadway or the 1859 Citadel, while `terrace_survey_hub` (`act3_terrace_003`) stays clean on hub re-entry
    const act3TerraceTree = ACT3_DIALOGUE_TREES.find((t) => t.treeId === "act3_lands_end_terrace_discovery");
    expect(act3TerraceTree).toBeDefined();
    const terraceIntroLine = findLineById("act3_terrace_001");
    const slip3Line = findLineById("act3_terrace_002");
    const hubPromptLine = findLineById("act3_terrace_003");
    const terraceIntro = interpolateCharacterTokens(terraceIntroLine.text, charactersConfig);
    const slip3 = interpolateCharacterTokens(slip3Line.text, charactersConfig);
    const hubPrompt = interpolateCharacterTokens(hubPromptLine.text, charactersConfig);
    expect(terraceIntro).toMatch(/calling live/i);
    expect(terraceIntro).not.toMatch(/voicemail/i);
    expect(slip3Line.speakerId).toBe("suspect_presidio");
    expect(slip3).toMatch(/manual 1934 cell-detention key.*wrong brass tag off the curatorial rack/i);
    expect(slip3).not.toMatch(/\bahem\b|Broadway|1859 Citadel|Cell 14-D/i);

    const surveyHub = act3TerraceTree!.nodes.terrace_survey_hub;
    expect(surveyHub?.kind).toBe("hub");
    expect(act3TerraceTree!.nodes.terrace_binoculars_view?.autoAdvanceToNodeId).toBe("terrace_survey_hub");
    expect(surveyHub?.choices?.flatMap(choice => choice.effects?.unlockClues ?? [])).toEqual([]);
    expect(surveyHub?.choices?.flatMap(choice => choice.effects?.grantItems ?? [])).toEqual([]);
    expect(hubPrompt).not.toMatch(/Sterling|Tessa|curatorial|bar-lock|detention|Alcatraz/i);

    // Ensure Tessa never prematurely names Cellhouse Broadway, the 1859 Citadel, or Cell 14-D anywhere in Acts I–III
    const earlyTessaLines = ALL_DIALOGUE_TREES.filter((t) => t.act <= 3)
      .flatMap((t) => Object.values(t.nodes))
      .flatMap((n) => n.lines)
      .filter((l) => l.speakerId === "suspect_presidio")
      .map((l) => interpolateCharacterTokens(l.text, charactersConfig));
    for (const earlyLine of earlyTessaLines) {
      expect(earlyLine).not.toMatch(/Broadway|1859 Citadel|Cell 14-D/i);
    }
    expect(interpolateCharacterTokens(findLineById("phone_client_021").text, charactersConfig)).not.toMatch(
      /Broadway/i,
    );

    // 4. Dante Castellano: Sardonic Wharf charm + genuine protectiveness of sister Rosa
    const danteLines = ALL_DIALOGUE_TREES.flatMap((t) => Object.values(t.nodes))
      .flatMap((n) => n.lines)
      .filter((l) => l.speakerId === "suspect_wharf")
      .map((l) => interpolateCharacterTokens(l.text, charactersConfig))
      .join("\n");
    expect(danteLines).toMatch(/Rosa/);
    expect(danteLines).toMatch(/UCSF|medical/i);
    expect(danteLines).toMatch(/Rosa del Mar/);

    // 5. Mira Bellamy: Cerebral Valley AI buzzwords ("ground-truth heritage models", ceremonial matcha) + Series B crisis
    const miraLines = ALL_DIALOGUE_TREES.flatMap((t) => Object.values(t.nodes))
      .flatMap((n) => n.lines)
      .filter((l) => l.speakerId === "suspect_palace")
      .map((l) => interpolateCharacterTokens(l.text, charactersConfig))
      .join("\n");
    expect(miraLines).toMatch(/ground-truth heritage models/i);
    expect(miraLines).toMatch(/matcha/i);
    expect(miraLines).toMatch(/Series B/i);

    // 6. Otis Kowalski: Salty SF cable-car gripman furious about robotaxis and microchips in 1907 machines
    const otisLines = ALL_DIALOGUE_TREES.flatMap((t) => Object.values(t.nodes))
      .flatMap((n) => n.lines)
      .filter((l) => l.speakerId === "suspect_cable")
      .map((l) => interpolateCharacterTokens(l.text, charactersConfig))
      .join("\n");
    expect(otisLines).toMatch(/robotaxi|lidar|Wayfarer/i);
    expect(otisLines).toMatch(/microchip|circuit board/i);
    expect(otisLines).toMatch(/Magda/);

    // 7. Ada Vance (1907 Throwback): Urgent electrical pioneer racing the clock on Sept 6, 1907
    const adaLines = ALL_DIALOGUE_TREES.filter((t) => t.era === "1907")
      .flatMap((t) => Object.values(t.nodes))
      .flatMap((n) => n.lines)
      .filter((l) => l.speakerId === "sleuth_1907")
      .map((l) => interpolateCharacterTokens(l.text, charactersConfig))
      .join("\n");
    expect(adaLines).toMatch(/115 volts|bipolar|commutator/i);
    expect(adaLines).toMatch(/Barbary Ring/i);
    expect(adaLines).toMatch(/Forsyth/);
  });

  it("enforces strict Amateur 3-tier progression vs. Master Sleuth zero-spoiler fairness across all 18 phone trees", () => {
    const tierChoices = { 1: 0, 2: 0, 3: 0 };

    // Every single hint choice MUST explicitly require `sleuthMode === "amateur"`
    for (const phoneTree of PHONE_DIALOGUE_TREES) {
      for (const node of Object.values(phoneTree.nodes)) {
        for (const ch of node.choices ?? []) {
          if (ch.phoneHintTier) {
            tierChoices[ch.phoneHintTier] += 1;
            expect(
              ch.condition?.sleuthMode,
              `Choice "${ch.choiceId}" in "${phoneTree.treeId}" has phoneHintTier=${ch.phoneHintTier} and must lock sleuthMode="amateur"`,
            ).toBe("amateur");
          }
        }
      }
    }

    expect(tierChoices[1]).toBeGreaterThanOrEqual(PUZZLE_IDS.length);
    expect(tierChoices[2]).toBeGreaterThanOrEqual(PUZZLE_IDS.length);
    expect(tierChoices[3]).toBeGreaterThanOrEqual(PUZZLE_IDS.length);

    // Verify Amateur Tier 2 gives directional guidance without leaking exact Tier 3 numbers/codes across all lifelines
    const getPhoneNodeText = (treeId: string, nodeId: string): string => {
      const tree = getTree(treeId);
      const node = tree.nodes[nodeId];
      expect(node, `Expected node "${nodeId}" in "${treeId}"`).toBeDefined();
      return node!.lines.map((l) => interpolateCharacterTokens(l.text, charactersConfig)).join(" ");
    };

    const tier2NonLeakCases: ReadonlyArray<{
      treeId: string;
      tier2NodeId: string;
      tier3NodeId: string;
      forbiddenInTier2: RegExp;
      requiredInTier3: RegExp;
    }> = [
      {
        treeId: "phone_cousins_act1_alamo_and_presidio",
        tier2NodeId: "cousins_p16_wainscot_passage_tier2",
        tier3NodeId: "cousins_p16_wainscot_passage_tier3",
        forbiddenInTier2: /\b45\b|\b135\b|\b270\b|\b19\b|\b55\b/,
        requiredInTier3: /45 degrees,\s*135 degrees,\s*and 270 degrees.*19 pounds added/i,
      },
      {
        treeId: "phone_cousins_act2_wharf_and_fort_point",
        tier2NodeId: "cousins_p02_substation_sheave_tier2",
        tier3NodeId: "cousins_p02_substation_sheave_tier3",
        forbiddenInTier2: /#151-F|#402-DC|14,500|5,000/,
        requiredInTier3: /#151-F.*#402-DC.*5,000 lbs.*14,500 lbs/i,
      },
      {
        treeId: "phone_cousins_act2_wharf_and_fort_point",
        tier2NodeId: "cousins_p09_columbiad_sight_tier2",
        tier3NodeId: "cousins_p09_columbiad_sight_tier3",
        forbiddenInTier2: /\b312\b|7\.5/,
        requiredInTier3: /312°\s*NW.*\+7\.5°/i,
      },
      {
        treeId: "phone_nate_act2_fort_point_ordnance",
        tier2NodeId: "nate_p09_columbiad_tier2",
        tier3NodeId: "nate_p09_columbiad_tier3",
        forbiddenInTier2: /\b312\b|7\.5/,
        requiredInTier3: /312 degrees.*7\.5 degrees/i,
      },
      {
        treeId: "phone_cousins_act3_lands_end_and_lidar",
        tier2NodeId: "cousins_p17_sutro_sluice_tier2",
        tier3NodeId: "cousins_p17_sutro_sluice_tier3",
        forbiddenInTier2: /\bGate [1234]\b/i,
        requiredInTier3: /Gate 4.*Gate 2.*Gate 3/i,
      },
      {
        treeId: "phone_cousins_act3_lands_end_and_lidar",
        tier2NodeId: "cousins_p20_wayfarer_lidar_tier2",
        tier3NodeId: "cousins_p20_wayfarer_lidar_tier3",
        forbiddenInTier2: /00:04:19|00:04:21|00:04:23|\b50%\b/,
        requiredInTier3: /50%.*00:04:19\.0.*00:04:21\.0.*00:04:23\.0/,
      },
      {
        treeId: "phone_brothers_act3_4_syndicate_and_snoop",
        tier2NodeId: "brothers_p21_clipper_safe_tier2",
        tier3NodeId: "brothers_p21_clipper_safe_tier3",
        forbiddenInTier2: /\bto 3\b|\bto 10\b|\bto 22\b/i,
        requiredInTier3: /Port-Left to 3.*Starboard-Right to 10.*Port-Left to 22/i,
      },
      {
        treeId: "phone_cousins_act4_marina_gala_and_forensics",
        tier2NodeId: "cousins_p22_deepfake_spectrogram_tier2",
        tier3NodeId: "cousins_p22_deepfake_spectrogram_tier3",
        forbiddenInTier2: /\b200\s*Hz\b|\+24\s*dB/i,
        requiredInTier3: /\+24 dB.*200 Hz.*58\.27 Hz/i,
      },
      {
        treeId: "phone_cousins_act4_marina_gala_and_forensics",
        tier2NodeId: "cousins_p12_whispering_rotunda_resonance_tier2",
        tier3NodeId: "cousins_p12_whispering_rotunda_resonance_tier3",
        forbiddenInTier2: /\bC4\b|\bE4\b|\bG4\b|\bC5\b/,
        requiredInTier3: /C4.*E4.*G4.*C5/,
      },
      {
        treeId: "phone_cousins_act5_alcatraz_midnight_finale",
        tier2NodeId: "cousins_p24_midnight_radar_tier2",
        tier3NodeId: "cousins_p24_midnight_radar_tier3",
        forbiddenInTier2: /\bB[123]\b|-10 degrees|\bThrottle 4\b/i,
        requiredInTier3: /Throttle 4.*Port -10 degrees west.*B1,\s*B2,\s*and B3/i,
      },
      {
        treeId: "phone_brothers_act5_alcatraz_tactics",
        tier2NodeId: "brothers_p24_radar_tier2",
        tier3NodeId: "brothers_p24_radar_tier3",
        forbiddenInTier2: /\bB[123]\b|-10 degrees|\bThrottle 4\b/i,
        requiredInTier3: /Throttle 4.*Port -10 degrees west.*B1,\s*B2,\s*and B3/i,
      },
      {
        treeId: "phone_cousins_act5_alcatraz_midnight_finale",
        tier2NodeId: "cousins_p06_alcatraz_powerhouse_tier2",
        tier3NodeId: "cousins_p06_alcatraz_powerhouse_tier3",
        forbiddenInTier2: /\b100 and 120 PSI\b|\b108 PSI\b|12 o'clock/i,
        requiredInTier3: /100 and 120 PSI.*12 o'clock/i,
      },
      {
        treeId: "phone_cousins_act5_alcatraz_midnight_finale",
        tier2NodeId: "cousins_p13_assay_triad_vault_tier2",
        tier3NodeId: "cousins_p13_assay_triad_vault_tier3",
        forbiddenInTier2: /4\.8|7\.5|2-to-1/,
        requiredInTier3: /7\.5 milliliters.*4\.8-milliliter.*2-to-1/i,
      },
      {
        treeId: "phone_dad_act4_5_shell_and_citadel",
        tier2NodeId: "dad_p13_assay_vault_tier2",
        tier3NodeId: "dad_p13_assay_vault_tier3",
        forbiddenInTier2: /4\.8|7\.5/,
        requiredInTier3: /7\.5 milliliters.*4\.8-milliliter/i,
      },
    ];

    for (const tc of tier2NonLeakCases) {
      const t2 = getPhoneNodeText(tc.treeId, tc.tier2NodeId);
      const t3 = getPhoneNodeText(tc.treeId, tc.tier3NodeId);
      expect(t2, `${tc.tier2NodeId} leaked Tier 3 solution`).not.toMatch(tc.forbiddenInTier2);
      expect(t3, `${tc.tier3NodeId} missing exact walkthrough`).toMatch(tc.requiredInTier3);
    }

    // Verify Act 5 endgame phone topics are properly gated on progression flags/clues
    const findPhoneChoice = (treeId: string, choiceId: string) =>
      Object.values(getTree(treeId).nodes)
        .flatMap((n) => n.choices ?? [])
        .find((c) => c.choiceId === choiceId);
    expect(findPhoneChoice("phone_dad_act4_5_shell_and_citadel", "ask_shell_company_trace")?.condition?.requiredFlags).toContain(
      "arrived_alcatraz_midnight",
    );
    expect(findPhoneChoice("phone_brothers_act5_alcatraz_tactics", "ask_ferryman_double_cross_wire")?.condition?.requiredFlags).toContain(
      "act5_started",
    );
    expect(findPhoneChoice("phone_cousins_act5_alcatraz_midnight_finale", "ask_cousins_act5_backup_status")?.condition?.requiredFlags).toContain(
      "act5_started",
    );
    expect(
      findPhoneChoice("phone_client_act4_5_betrayal_and_citadel", "ask_citadel_trap_warning")?.condition?.requiredClues,
    ).toContain("clue_pythia_tessa_conspiracy_emails");

    // Traverse every phone tree under Master Sleuth mode and verify zero Tier nodes or puzzle/plot/location spoilers leak
    const leakedCombinationPatterns: readonly RegExp[] = [
      /45 degrees,\s*135 degrees,\s*and 270 degrees/i,
      /19 pounds added/i,
      /Port-Left to 3.*Starboard-Right to 10.*Port-Left to 22/i,
      /Gate 4.*Gate 2.*Gate 3/i,
      /\b258 degrees WSW\b/i,
      /\b7\.5 milliliters\b/i,
      /\b4\.8 milliliters\b/i,
      /B1,\s*B2,\s*and B3/i,
      /Columns I and VI/i,
      /#402-DC/i,
      /perfect hiding place for a mechanical cam/i,
      /Whispering Rotunda/i,
      /spoofed boat transponders/i,
      /Broadway's hatch/i,
      /walking straight into a trap/i,
    ];

    for (const phoneTree of PHONE_DIALOGUE_TREES) {
      const visited = new Set<string>();
      const queue: string[] = [phoneTree.entryNodeId];

      while (queue.length > 0) {
        const nodeId = queue.shift()!;
        if (visited.has(nodeId)) continue;
        const node: DialogueNode | undefined = phoneTree.nodes[nodeId];
        if (!node) continue;
        visited.add(nodeId);

        // No Master-reachable node should be a `_tier1` / `_tier2` / `_tier3` hint node
        expect(node.nodeId).not.toMatch(/_tier[123]$/);

        for (const line of node.lines) {
          const text = interpolateCharacterTokens(line.text, charactersConfig);
          for (const leakPattern of leakedCombinationPatterns) {
            expect(
              text,
              `Master-reachable node "${phoneTree.treeId}.${node.nodeId}" leaked spoiler matching ${leakPattern}`,
            ).not.toMatch(leakPattern);
          }
        }

        if (node.autoAdvanceToNodeId && !visited.has(node.autoAdvanceToNodeId)) {
          queue.push(node.autoAdvanceToNodeId);
        }
        for (const ch of node.choices ?? []) {
          if (ch.condition?.sleuthMode === "amateur") continue;
          if (ch.nextNodeId && !visited.has(ch.nextNodeId)) {
            queue.push(ch.nextNodeId);
          }
        }
      }
    }
  });

  it("enforces clean Markdown-free TTS text, token-pure acted voiceMeta, and zone-accurate roomImpulseReverb across all 1,071 SpokenLines", () => {
    const validReverbs = new Set<string>(ROOM_IMPULSE_REVERB_IDS);
    const allLines: SpokenLine[] = [];

    for (const tree of ALL_DIALOGUE_TREES) {
      for (const node of Object.values(tree.nodes)) {
        allLines.push(...node.lines);
        for (const ch of node.choices ?? []) {
          expect(ch.text, `Choice "${ch.choiceId}" contains raw Markdown`).not.toMatch(/[*`]/);
          if (ch.playerLine) allLines.push(ch.playerLine);
        }
      }
    }
    for (const bark of ALL_INSPECTION_BARKS) allLines.push(bark.line);
    for (const doc of IN_WORLD_DOCUMENTS) allLines.push(doc.spokenExcerpt);

    expect(allLines).toHaveLength(1071);

    const forbiddenStyleMetaPattern =
      /\b(?:docs\/0\d|Scene\s+\d|Master Sleuths?|Amateur and Master|puzzle spoilers?|Second[- ]Chance|Act\s+[IVX1-5]+|Act-climax|Easter[- ]egg|snoop window|cameo|Nancy Drew|Ada Vance|Hawthorne|Pythia AI)\b/i;
    const forbiddenUnderscoreCastPattern = /HAWTHORNE|STERLING|CASTELLANO|BELLAMY|WAYFARER|PYTHIA/;

    for (const line of allLines) {
      const interpolatedText = interpolateCharacterTokens(line.text, charactersConfig);
      expect(line.text, `SpokenLine "${line.lineId}" contains raw Markdown`).not.toMatch(/[*`]/);
      expect(
        interpolatedText,
        `SpokenLine "${line.lineId}" contains raw underscores, brackets, ASCII arrows, or stage directions`,
      ).not.toMatch(/[_\[\]]|->|<-|=>|Quietly taps text send|\(Law Office\)/);
      expect(line.text, `SpokenLine "${line.lineId}" embeds hardcoded cast/brand name in identifier`).not.toMatch(
        forbiddenUnderscoreCastPattern,
      );
      expect(line.voiceMeta.stylePrompt.trim().length, `Short stylePrompt on ${line.lineId}`).toBeGreaterThanOrEqual(
        20,
      );
      expect(
        line.voiceMeta.stylePrompt,
        `SpokenLine "${line.lineId}" stylePrompt contains dev meta-note, unresolved token, or hardcoded name`,
      ).not.toMatch(forbiddenStyleMetaPattern);
      expect(line.voiceMeta.stylePrompt).not.toMatch(/\{\{|\}\}/);
      expect(validReverbs.has(line.voiceMeta.roomImpulseReverb)).toBe(true);
      expect(line.voiceMeta.speakingRate).toBeGreaterThanOrEqual(0.8);
      expect(line.voiceMeta.speakingRate).toBeLessThanOrEqual(1.25);
    }

    // Verify re-entered `hub` nodes across all 67 trees stay clean (single prompt line, never re-ringing the vintage telephone)
    for (const tree of ALL_DIALOGUE_TREES) {
      const reenteredNodeIds = new Set<string>();
      for (const node of Object.values(tree.nodes)) {
        if (node.autoAdvanceToNodeId) reenteredNodeIds.add(node.autoAdvanceToNodeId);
        for (const ch of node.choices ?? []) {
          if (ch.nextNodeId) reenteredNodeIds.add(ch.nextNodeId);
        }
      }
      for (const nodeId of reenteredNodeIds) {
        const target = tree.nodes[nodeId];
        if (target?.kind === "hub") {
          expect(target.lines.length, `Hub "${tree.treeId}.${nodeId}" repeats multiple greeting lines on re-entry`).toBeLessThanOrEqual(
            1,
          );
          for (const hubLine of target.lines) {
            expect(
              hubLine.voiceMeta.sfxCueBefore,
              `Hub "${tree.treeId}.${nodeId}" replays phone ring SFX on mid-call hub return`,
            ).not.toBe("sfx_phone_ring_vintage");
          }
        }
      }
    }

    // Verify phone call acoustic asymmetry & landmark-accurate outgoing `sleuthReverb`
    const clairePhoneReverbs = new Set<string>();
    for (const phoneTree of PHONE_DIALOGUE_TREES) {
      for (const node of Object.values(phoneTree.nodes)) {
        for (const line of node.lines) {
          if (line.speakerId !== "sleuth") {
            expect(line.voiceMeta.roomImpulseReverb).toBe("phone_speaker_filter");
          } else {
            clairePhoneReverbs.add(line.voiceMeta.roomImpulseReverb);
          }
        }
        for (const ch of node.choices ?? []) {
          if (ch.playerLine?.speakerId === "sleuth") {
            clairePhoneReverbs.add(ch.playerLine.voiceMeta.roomImpulseReverb);
          }
        }
      }
    }
    expect(clairePhoneReverbs.has("phone_speaker_filter")).toBe(false);
    expect(clairePhoneReverbs.size).toBeGreaterThanOrEqual(7);

    // Spot-check landmark-matched outgoing phone reverbs fixed in Stage 1C review
    const findPhoneChoiceReverb = (choiceId: string): string => {
      for (const pt of PHONE_DIALOGUE_TREES) {
        for (const nd of Object.values(pt.nodes)) {
          for (const ch of nd.choices ?? []) {
            if (ch.choiceId === choiceId && ch.playerLine) {
              return ch.playerLine.voiceMeta.roomImpulseReverb;
            }
          }
        }
      }
      throw new Error(`Choice "${choiceId}" with playerLine not found`);
    };
    expect(findPhoneChoiceReverb("ask_nate_p06_powerhouse_t1")).toBe("underground_cable_vault");
    expect(findPhoneChoiceReverb("ask_cousins_p06_alcatraz_powerhouse_t1")).toBe("underground_cable_vault");
    expect(findPhoneChoiceReverb("ask_nate_p04_dynamo_t1")).toBe("basalt_sea_cave_surf");
    expect(findPhoneChoiceReverb("ask_cousins_p04_1907_edison_dynamo_t1")).toBe("basalt_sea_cave_surf");
    expect(findPhoneChoiceReverb("ask_cousins_p23_pythia_firewall_t1")).toBe("coastal_open_air_fog");
    expect(findPhoneChoiceReverb("ask_brothers_h26_dante_snoop_t1")).toBe("wharf_pier_boardwalk");

    // Spot-check high-drama climax acoustics & acted vocal shifts
    const doubleCrossTree = getTree("tree_act5_broadway_double_cross");
    const doubleCrossReverbs = new Set(
      Object.values(doubleCrossTree.nodes)
        .flatMap((n) => n.lines)
        .map((l) => l.voiceMeta.roomImpulseReverb),
    );
    expect(doubleCrossReverbs.has("alcatraz_steel_cellhouse")).toBe(true);

    const citadelTree = getTree("tree_act5_citadel_vault_showdown");
    const citadelReverbs = new Set(
      Object.values(citadelTree.nodes)
        .flatMap((n) => n.lines)
        .map((l) => l.voiceMeta.roomImpulseReverb),
    );
    expect(citadelReverbs.has("citadel_flooded_masonry")).toBe(true);

    // Verify Pier 43 boat-boarding line uses outdoor dockside reverb (`wharf_pier_boardwalk`) and high-drama lines carry concrete acting direction
    expect(findLineById("act5_alliance_009").voiceMeta.roomImpulseReverb).toBe("wharf_pier_boardwalk");
    for (const highDramaLineId of [
      "act1_julian_023",
      "act2_fort_023",
      "act3_seacave_011",
      "act4_bunker_008",
      "act4_bunker_015",
      "act5_citadel_011",
      "act5_epilogue_002",
      "act5_epilogue_009",
      "act5_epilogue_010",
      "act5_epilogue_016",
      "act5_epilogue_017",
      "act5_epilogue_018",
      "act5_epilogue_019",
      "act5_fail_wharfsnoop_002",
      "act5_fail_drone_002",
    ]) {
      expect(
        findLineById(highDramaLineId).voiceMeta.stylePrompt.length,
        `Expected rich acting direction on ${highDramaLineId}`,
      ).toBeGreaterThanOrEqual(55);
    }
  });
});
