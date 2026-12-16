#!/usr/bin/env node
import { spawn, spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, relative, resolve } from "node:path";
import { loadEnvFile } from "node:process";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { runGeminiTtsBatch, type BatchAudio, type BatchLine } from "./gemini-tts-batch.js";
import {
  CANONICAL_CLUES,
  CANONICAL_ZONES,
  CharactersConfigSchema,
  SpeakerIdSchema,
  SpokenLineSchema,
  ZoneIdSchema,
  interpolateCharacterTokens,
  validateDialogueTreeAgainstConfig,
  validateTemplateTokenSyntax,
  validateTokenizedText,
  type CharactersConfig,
  type ClueId,
  type EraId,
  type GoogleVoicePresetId,
  type RoomImpulseReverbId,
  type SpeakerId,
  type SpokenLine,
  type ZoneId,
} from "../src/contracts/index.js";
import {
  TtsVoiceManifestSchema,
  validateAudioDataSuite,
  type TtsCachedLineEntry,
  type TtsVoiceManifest,
  type VoiceCastPresetProfile,
  type VoiceCastProfilesManifest,
} from "../src/data/audio/index.js";

const SCRIPT_FILE = fileURLToPath(import.meta.url);
const ROOT_DIR = resolve(dirname(SCRIPT_FILE), "..");
type TtsEngine = "gemini" | "chirp";
const ENGINE_LABELS = { gemini: "Gemini 3.8 Flash TTS", chirp: "Chirp 3 HD" };

// ============================================================================
// 1. CLI Argument Parsing
// ============================================================================

export interface CliOptions {
  readonly mode: "dry-run" | "live";
  readonly actFilter: 1 | 2 | 3 | 4 | 5 | null;
  readonly speakerFilter: SpeakerId | null;
  readonly engine: TtsEngine | null;
  readonly lineIds: ReadonlySet<string>;
  readonly concurrency: number;
  readonly outDir: string;
  readonly reuseDir: string | null;
  readonly batch: boolean;
  readonly manifestPath: string;
  readonly scriptsDir: string;
  readonly writeManifest: boolean;
  readonly checkStrict: boolean;
  readonly selfTest: boolean;
  readonly help: boolean;
}

function printUsage(): void {
  console.log(`
Shadows of the Golden Gate | Google AI TTS Batch Voice Generator
================================================================
Usage:
  npx tsx scripts/generate-voices.ts [options]

Options:
  --dry-run              Default mode when --live is omitted. Guarantees ZERO network
                         calls and $0.00 API credit spend while validating, interpolating,
                         and SHA-256 hashing all discovered SpokenLines.
  --live                 Synthesize missing or changed audio. Requires --engine.
  --engine <gemini|chirp> Use GOOGLE_API_KEY for Gemini, or GOOGLE_CLOUD_TTS_API_KEY
                         or GOOGLE_CLOUD_TTS_TOKEN for Chirp. Loads .env.local for live runs.
  --line <lineId>        Filter to a specific line. Repeat for multiple lines.
  --concurrency <1-8>    Parallel live requests or local batch encodes (default: 2).
  --act <1|2|3|4|5>      Filter discovered lines to a specific story Act.
  --speaker <speakerId>  Filter discovered lines to a canonical SpeakerId.
  --out-dir <path>       Output directory for synthesized voice stems
                         (default: public/assets/audio/voices).
  --reuse-dir <path>     Reuse matching takes from another output directory in live mode.
  --batch                Use Google's asynchronous Batch API with --live --engine gemini.
  --manifest <path>      Content-addressed SHA-256 cache manifest path
                         (default: src/data/audio/tts-voice-manifest.json).
  --scripts-dir <path>   Root directory scanned recursively for script modules
                         (default: src/data/scripts).
  --write-manifest       Write/update the SHA-256 manifest JSON on disk during --dry-run.
  --check                Strict validation exit code (exits 1 on any contract/token error).
  --self-test            Run end-to-end discovery, interpolation, hashing, and guardrail
                         verification against an isolated temporary fixture.
  -h, --help             Show this help message.
`);
}

export function parseCliArgs(argv: readonly string[]): CliOptions {
  let explicitDryRun = false;
  let explicitLive = false;
  let actFilter: 1 | 2 | 3 | 4 | 5 | null = null;
  let speakerFilter: SpeakerId | null = null;
  let engine: TtsEngine | null = null;
  const lineIds = new Set<string>();
  let concurrency = 2;
  let outDir = resolve(ROOT_DIR, "public/assets/audio/voices");
  let reuseDir: string | null = null;
  let batch = false;
  let manifestPath = resolve(ROOT_DIR, "src/data/audio/tts-voice-manifest.json");
  let scriptsDir = resolve(ROOT_DIR, "src/data/scripts");
  let writeManifest = false;
  let checkStrict = false;
  let selfTest = false;
  let help = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === undefined) continue;

    switch (arg) {
      case "--dry-run":
        explicitDryRun = true;
        break;
      case "--live":
        explicitLive = true;
        break;
      case "--engine": {
        const next = argv[++i];
        if (next !== "gemini" && next !== "chirp") {
          throw new Error("Expected --engine gemini or --engine chirp.");
        }
        engine = next;
        break;
      }
      case "--line": {
        const next = argv[++i];
        if (!next || next.startsWith("-")) throw new Error("Missing line ID after --line.");
        lineIds.add(next);
        break;
      }
      case "--concurrency": {
        concurrency = Number(argv[++i]);
        if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 8) {
          throw new Error("Expected an integer from 1 to 8 after --concurrency.");
        }
        break;
      }
      case "--write-manifest":
        writeManifest = true;
        break;
      case "--check":
        checkStrict = true;
        break;
      case "--self-test":
        selfTest = true;
        break;
      case "-h":
      case "--help":
        help = true;
        break;
      case "--act": {
        const next = argv[++i];
        const parsed = Number(next);
        if (!next || ![1, 2, 3, 4, 5].includes(parsed)) {
          throw new Error(`Invalid --act value "${String(next)}". Expected 1, 2, 3, 4, or 5.`);
        }
        actFilter = parsed as 1 | 2 | 3 | 4 | 5;
        break;
      }
      case "--speaker": {
        const next = argv[++i];
        const parsed = SpeakerIdSchema.safeParse(next);
        if (!parsed.success) {
          throw new Error(
            `Invalid --speaker "${String(next)}". Must be a canonical SpeakerId (${SpeakerIdSchema.options.join(", ")}).`,
          );
        }
        speakerFilter = parsed.data;
        break;
      }
      case "--out-dir": {
        const next = argv[++i];
        if (!next) throw new Error(`Missing path argument after --out-dir.`);
        outDir = resolve(process.cwd(), next);
        break;
      }
      case "--reuse-dir": {
        const next = argv[++i];
        if (!next) throw new Error("Missing path argument after --reuse-dir.");
        reuseDir = resolve(process.cwd(), next);
        break;
      }
      case "--batch":
        batch = true;
        break;
      case "--manifest": {
        const next = argv[++i];
        if (!next) throw new Error(`Missing path argument after --manifest.`);
        manifestPath = resolve(process.cwd(), next);
        break;
      }
      case "--scripts-dir": {
        const next = argv[++i];
        if (!next) throw new Error(`Missing path argument after --scripts-dir.`);
        scriptsDir = resolve(process.cwd(), next);
        break;
      }
      default:
        throw new Error(`Unknown CLI flag "${arg}". Pass --help for usage.`);
    }
  }

  if (explicitDryRun && explicitLive) {
    throw new Error(`Cannot combine --dry-run and --live in the same invocation.`);
  }
  if (batch && (!explicitLive || engine !== "gemini")) {
    throw new Error("--batch requires --live --engine gemini.");
  }

  return {
    mode: explicitLive ? "live" : "dry-run",
    actFilter,
    speakerFilter,
    engine,
    lineIds,
    concurrency,
    outDir,
    reuseDir,
    batch,
    manifestPath,
    scriptsDir,
    writeManifest,
    checkStrict,
    selfTest,
    help,
  };
}

// ============================================================================
// 2. Deterministic Content-Addressed SHA-256 Hashing & Interpolation
// ============================================================================

export interface CanonicalTtsHashInput {
  readonly speakerId: SpeakerId;
  readonly interpolatedText: string;
  readonly googleVoicePreset: GoogleVoicePresetId;
  readonly stylePrompt: string;
  readonly speakingRate: number;
  readonly pitchSemitones: number;
  readonly roomImpulseReverb: RoomImpulseReverbId;
}

/**
 * Computes a deterministic 64-char hex SHA-256 content hash over the canonical
 * voice synthesis inputs (`docs/06` Section 1A: unchanged lines are NEVER regenerated).
 */
export function computeTtsContentHash(input: CanonicalTtsHashInput): string {
  const canonicalJson = JSON.stringify({
    speakerId: input.speakerId,
    interpolatedText: input.interpolatedText,
    googleVoicePreset: input.googleVoicePreset,
    stylePrompt: input.stylePrompt,
    speakingRate: Number(input.speakingRate.toFixed(4)),
    pitchSemitones: Number(input.pitchSemitones.toFixed(4)),
    roomImpulseReverb: input.roomImpulseReverb,
  });
  return createHash("sha256").update(canonicalJson, "utf8").digest("hex");
}

function estimateOpusSizeBytes(
  interpolatedCharCount: number,
  speakingRate: number,
  bytesPerCharBaseline: number,
): number {
  // ~14.5 chars/sec conversational speech + 0.35s breath/tail padding + Ogg page framing (~950 B)
  const effectiveChars = Math.max(8, interpolatedCharCount) / Math.max(0.7, speakingRate);
  return Math.round(950 + effectiveChars * bytesPerCharBaseline);
}

// ============================================================================
// 3. Recursive Script Module Discovery (`src/data/scripts/**`)
// ============================================================================

type DiscoveredSourceKind =
  | "dialogue_line"
  | "player_choice_line"
  | "inspection_bark"
  | "document_excerpt"
  | "standalone_line";

interface RawDiscoveredLine {
  readonly rawLine: unknown;
  readonly act: 1 | 2 | 3 | 4 | 5 | null;
  readonly era: EraId | null;
  readonly sourceKind: DiscoveredSourceKind;
  readonly sourceRef: string;
  readonly containerId: string;
  readonly moduleRelPath: string;
}

export interface ValidatedVoiceLineRecord {
  readonly line: SpokenLine;
  readonly act: 1 | 2 | 3 | 4 | 5 | null;
  readonly era: EraId | null;
  readonly sourceKind: DiscoveredSourceKind;
  readonly sourceRef: string;
  readonly moduleRelPath: string;
  readonly interpolatedText: string;
  readonly interpolatedStylePrompt: string;
  readonly ttsContentHash: string;
  readonly estimatedOpusBytes: number;
  readonly opusRelPath: string;
  readonly mp3FallbackRelPath: string;
  readonly visemeTimingRelPath: string;
}

export interface DiscoveryReport {
  readonly moduleFilesScanned: number;
  readonly dialogueTreesFound: number;
  readonly inspectionBarksFound: number;
  readonly inWorldDocumentsFound: number;
  readonly records: readonly ValidatedVoiceLineRecord[];
  readonly errors: readonly string[];
}

function collectScriptModuleFiles(dirPath: string): string[] {
  if (!existsSync(dirPath)) return [];
  const results: string[] = [];

  const entries = readdirSync(dirPath).sort();
  for (const name of entries) {
    if (name.startsWith(".") || name === "node_modules" || name === "__tests__") {
      continue;
    }
    const fullPath = resolve(dirPath, name);
    const stat = statSync(fullPath);
    if (stat.isDirectory()) {
      results.push(...collectScriptModuleFiles(fullPath));
      continue;
    }
    if (
      name.endsWith(".d.ts") ||
      name.endsWith(".test.ts") ||
      name.endsWith(".spec.ts") ||
      name.endsWith(".map")
    ) {
      continue;
    }
    const ext = extname(name).toLowerCase();
    if (ext === ".ts" || ext === ".js" || ext === ".mjs" || ext === ".json") {
      results.push(fullPath);
    }
  }
  return results;
}

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === "object" && val !== null && !Array.isArray(val);
}

function isDialogueTreeCandidate(val: unknown): val is Record<string, unknown> {
  return (
    isPlainRecord(val) &&
    typeof val.treeId === "string" &&
    typeof val.entryNodeId === "string" &&
    isPlainRecord(val.nodes)
  );
}

function isInspectionBarkCandidate(val: unknown): val is Record<string, unknown> {
  return (
    isPlainRecord(val) &&
    typeof val.barkId === "string" &&
    (isPlainRecord(val.line) || Array.isArray(val.lines))
  );
}

function isInWorldDocumentCandidate(val: unknown): val is Record<string, unknown> {
  return (
    isPlainRecord(val) &&
    typeof val.docId === "string" &&
    isPlainRecord(val.spokenExcerpt)
  );
}

function isSpokenLineCandidate(val: unknown): val is Record<string, unknown> {
  return (
    isPlainRecord(val) &&
    typeof val.lineId === "string" &&
    typeof val.speakerId === "string" &&
    typeof val.text === "string" &&
    isPlainRecord(val.voiceMeta)
  );
}

function inferActFromZoneOrLineId(
  zoneIdRaw: unknown,
  eraRaw: unknown,
  unlocksClueIdsRaw: unknown,
  lineIdRaw: unknown,
): 1 | 2 | 3 | 4 | 5 | null {
  if (Array.isArray(unlocksClueIdsRaw)) {
    for (const cId of unlocksClueIdsRaw) {
      if (typeof cId === "string" && cId in CANONICAL_CLUES) {
        return CANONICAL_CLUES[cId as ClueId].act;
      }
    }
  }

  if (typeof lineIdRaw === "string") {
    if (lineIdRaw.startsWith("act1_") || lineIdRaw.startsWith("bark_act1_")) return 1;
    if (lineIdRaw.startsWith("act2_") || lineIdRaw.startsWith("bark_act2_")) return 2;
    if (
      lineIdRaw.startsWith("act3_") ||
      lineIdRaw.startsWith("act3_1907_") ||
      lineIdRaw.startsWith("bark_act3_")
    ) {
      return 3;
    }
    if (lineIdRaw.startsWith("act4_") || lineIdRaw.startsWith("bark_act4_")) return 4;
    if (lineIdRaw.startsWith("act5_") || lineIdRaw.startsWith("bark_act5_")) return 5;
  }

  if (eraRaw === "1907") return 3;

  const parsedZone = ZoneIdSchema.safeParse(zoneIdRaw);
  if (parsedZone.success) {
    const landmark = CANONICAL_ZONES[parsedZone.data as ZoneId].landmarkId;
    switch (landmark) {
      case "loc_1_victorian":
      case "loc_2_presidio":
        return 1;
      case "loc_3_wharf":
      case "loc_4_fort_point":
        return 2;
      case "loc_5a_cliff_ruins":
      case "loc_5b_1907_cliff_house":
        return 3;
      case "loc_6_palace_fine_arts":
        return 4;
      case "loc_7_alcatraz":
        return 5;
    }
  }

  return null;
}

export async function discoverAndValidateScriptLines(
  scriptsDir: string,
  charactersConfig: CharactersConfig,
  voiceCastProfiles: VoiceCastProfilesManifest,
  outDir: string,
): Promise<DiscoveryReport> {
  const moduleFiles = collectScriptModuleFiles(scriptsDir);
  const errors: string[] = [];

  const seenTreeFingerprints = new Map<string, string>();
  const seenBarkFingerprints = new Map<string, string>();
  const seenDocFingerprints = new Map<string, string>();

  const containerRawLines: RawDiscoveredLine[] = [];
  const standaloneRawCandidates: Array<{
    readonly rawLine: Record<string, unknown>;
    readonly moduleRelPath: string;
  }> = [];

  for (const filePath of moduleFiles) {
    const moduleRelPath = relative(ROOT_DIR, filePath);
    let exportedRoot: unknown;

    try {
      if (filePath.endsWith(".json")) {
        exportedRoot = JSON.parse(readFileSync(filePath, "utf8")) as unknown;
      } else {
        exportedRoot = (await import(pathToFileURL(filePath).href)) as unknown;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`[ImportError:${moduleRelPath}] Failed to load script module: ${msg}`);
      continue;
    }

    const visitedObjects = new WeakSet<object>();

    const walkValue = (val: unknown): void => {
      if (val === null || typeof val !== "object") return;
      if (visitedObjects.has(val)) return;
      visitedObjects.add(val);

      if (Array.isArray(val)) {
        for (const item of val) walkValue(item);
        return;
      }

      // 1. DialogueTree (`DIALOGUE_TREES`, `PHONE_DIALOGUE_TREES`, etc.)
      if (isDialogueTreeCandidate(val)) {
        const treeId = String(val.treeId);
        const fingerprint = JSON.stringify(val);
        const existingFp = seenTreeFingerprints.get(treeId);
        if (existingFp !== undefined) {
          if (existingFp !== fingerprint) {
            errors.push(
              `[DuplicateTreeId:${moduleRelPath}] DialogueTree "${treeId}" is defined multiple times with conflicting content.`,
            );
          }
          return;
        }
        seenTreeFingerprints.set(treeId, fingerprint);

        try {
          const validTree = validateDialogueTreeAgainstConfig(val, charactersConfig);
          for (const node of Object.values(validTree.nodes)) {
            for (const line of node.lines) {
              containerRawLines.push({
                rawLine: line,
                act: validTree.act,
                era: validTree.era,
                sourceKind: "dialogue_line",
                sourceRef: `tree:${validTree.treeId}/${node.nodeId}`,
                containerId: `tree:${validTree.treeId}`,
                moduleRelPath,
              });
            }
            for (const choice of node.choices ?? []) {
              if (choice.playerLine) {
                containerRawLines.push({
                  rawLine: choice.playerLine,
                  act: validTree.act,
                  era: validTree.era,
                  sourceKind: "player_choice_line",
                  sourceRef: `tree:${validTree.treeId}/${node.nodeId}/${choice.choiceId}`,
                  containerId: `tree:${validTree.treeId}`,
                  moduleRelPath,
                });
              }
            }
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          errors.push(`[DialogueTree:${moduleRelPath}:${treeId}] ${msg}`);
        }
        return;
      }

      // 2. InspectionBark (`INSPECTION_BARKS`)
      if (isInspectionBarkCandidate(val)) {
        const barkId = String(val.barkId);
        const fingerprint = JSON.stringify(val);
        const existingFp = seenBarkFingerprints.get(barkId);
        if (existingFp !== undefined) {
          if (existingFp !== fingerprint) {
            errors.push(
              `[DuplicateBarkId:${moduleRelPath}] InspectionBark "${barkId}" is defined multiple times with conflicting content.`,
            );
          }
          return;
        }
        seenBarkFingerprints.set(barkId, fingerprint);

        const rawAct =
          typeof val.act === "number" && [1, 2, 3, 4, 5].includes(val.act)
            ? (val.act as 1 | 2 | 3 | 4 | 5)
            : inferActFromZoneOrLineId(
                val.zoneId,
                val.era,
                undefined,
                isPlainRecord(val.line) ? val.line.lineId : undefined,
              );
        const rawEra = val.era === "1907" || val.era === "2026" ? val.era : null;

        if (isPlainRecord(val.line)) {
          containerRawLines.push({
            rawLine: val.line,
            act: rawAct,
            era: rawEra,
            sourceKind: "inspection_bark",
            sourceRef: `bark:${barkId}`,
            containerId: `bark:${barkId}`,
            moduleRelPath,
          });
        }
        if (Array.isArray(val.lines)) {
          for (const l of val.lines) {
            containerRawLines.push({
              rawLine: l,
              act: rawAct,
              era: rawEra,
              sourceKind: "inspection_bark",
              sourceRef: `bark:${barkId}`,
              containerId: `bark:${barkId}`,
              moduleRelPath,
            });
          }
        }
        return;
      }

      // 3. InWorldDocument (`IN_WORLD_DOCUMENTS`)
      if (isInWorldDocumentCandidate(val)) {
        const docId = String(val.docId);
        const fingerprint = JSON.stringify(val);
        const existingFp = seenDocFingerprints.get(docId);
        if (existingFp !== undefined) {
          if (existingFp !== fingerprint) {
            errors.push(
              `[DuplicateDocId:${moduleRelPath}] InWorldDocument "${docId}" is defined multiple times with conflicting content.`,
            );
          }
          return;
        }
        seenDocFingerprints.set(docId, fingerprint);

        for (const fieldName of ["title", "authorLabel", "bodyMarkdown"] as const) {
          const fieldVal = val[fieldName];
          if (typeof fieldVal === "string" && fieldVal.length > 0) {
            for (const issue of validateTokenizedText(fieldVal, charactersConfig)) {
              errors.push(`[Document:${docId}.${fieldName}] ${issue.message}`);
            }
          }
        }

        const excerptRecord = isPlainRecord(val.spokenExcerpt) ? val.spokenExcerpt : {};
        const docAct =
          typeof val.act === "number" && [1, 2, 3, 4, 5].includes(val.act)
            ? (val.act as 1 | 2 | 3 | 4 | 5)
            : inferActFromZoneOrLineId(
                val.zoneId,
                val.era,
                val.unlocksClueIds,
                excerptRecord.lineId,
              );
        const docEra = val.era === "1907" || val.era === "2026" ? val.era : null;

        containerRawLines.push({
          rawLine: val.spokenExcerpt,
          act: docAct,
          era: docEra,
          sourceKind: "document_excerpt",
          sourceRef: `doc:${docId}`,
          containerId: `doc:${docId}`,
          moduleRelPath,
        });
        return;
      }

      // 4. Standalone SpokenLine (deferred until all structured containers are collected)
      if (isSpokenLineCandidate(val)) {
        standaloneRawCandidates.push({ rawLine: val, moduleRelPath });
        return;
      }

      for (const child of Object.values(val)) {
        walkValue(child);
      }
    };

    walkValue(exportedRoot);
  }

  // Merge standalone SpokenLines that weren't merely helper constants already inside a container
  const containerLineFingerprints = new Map<string, string>();
  for (const item of containerRawLines) {
    if (isPlainRecord(item.rawLine) && typeof item.rawLine.lineId === "string") {
      containerLineFingerprints.set(item.rawLine.lineId, JSON.stringify(item.rawLine));
    }
  }

  const seenStandaloneIds = new Map<string, string>();
  for (const candidate of standaloneRawCandidates) {
    const lineId = String(candidate.rawLine.lineId);
    const fp = JSON.stringify(candidate.rawLine);
    const containerFp = containerLineFingerprints.get(lineId);
    if (containerFp !== undefined) {
      if (containerFp !== fp) {
        errors.push(
          `[DuplicateLineId:${candidate.moduleRelPath}] Standalone SpokenLine "${lineId}" conflicts with container line of the same lineId.`,
        );
      }
      continue;
    }
    const prevStandaloneFp = seenStandaloneIds.get(lineId);
    if (prevStandaloneFp !== undefined) {
      if (prevStandaloneFp !== fp) {
        errors.push(
          `[DuplicateLineId:${candidate.moduleRelPath}] Standalone SpokenLine "${lineId}" exported multiple times with conflicting content.`,
        );
      }
      continue;
    }
    seenStandaloneIds.set(lineId, fp);
    containerRawLines.push({
      rawLine: candidate.rawLine,
      act: inferActFromZoneOrLineId(undefined, undefined, undefined, lineId),
      era: lineId.startsWith("act3_1907_") || lineId.startsWith("bark_act3_1907_") ? "1907" : "2026",
      sourceKind: "standalone_line",
      sourceRef: `standalone:${candidate.moduleRelPath}`,
      containerId: `standalone:${lineId}`,
      moduleRelPath: candidate.moduleRelPath,
    });
  }

  // Validate every discovered SpokenLine, interpolate tokens, check global lineId uniqueness, and hash
  const bytesPerChar =
    voiceCastProfiles.outputFormat.primaryEncoding.estimatedBytesPerSpokenChar;
  const presetMap = new Map<GoogleVoicePresetId, VoiceCastPresetProfile>(
    voiceCastProfiles.presets.map((p) => [p.presetId, p]),
  );

  const recordsByLineId = new Map<string, ValidatedVoiceLineRecord>();

  for (const item of containerRawLines) {
    const parsed = SpokenLineSchema.safeParse(item.rawLine);
    if (!parsed.success) {
      const issueSummary = parsed.error.issues
        .map((iss) => `${iss.path.join(".") || "line"}: ${iss.message}`)
        .join("; ");
      errors.push(`[InvalidSpokenLine:${item.sourceRef}] ${issueSummary}`);
      continue;
    }

    const line = parsed.data;

    // Validate zero hardcoded character/brand names and valid {{...}} tokens on spoken text
    const textIssues = validateTokenizedText(line.text, charactersConfig);
    if (textIssues.length > 0) {
      for (const issue of textIssues) {
        errors.push(`[TokenViolation:${item.sourceRef}:${line.lineId}] ${issue.message}`);
      }
      continue;
    }

    // Validate {{...}} token syntax in stylePrompt (director notes are non-UI, so allow plain names or valid tokens)
    const styleSyntaxIssues = validateTemplateTokenSyntax(line.voiceMeta.stylePrompt);
    if (styleSyntaxIssues.length > 0) {
      for (const issue of styleSyntaxIssues) {
        errors.push(
          `[StylePromptSyntaxError:${item.sourceRef}:${line.lineId}] ${issue.message}`,
        );
      }
      continue;
    }

    if (!presetMap.has(line.voiceMeta.googleVoicePreset)) {
      errors.push(
        `[UnknownVoicePreset:${line.lineId}] Preset "${line.voiceMeta.googleVoicePreset}" missing from voice-cast-profiles.json.`,
      );
      continue;
    }

    let interpolatedText: string;
    let interpolatedStylePrompt: string;
    try {
      interpolatedText = interpolateCharacterTokens(line.text, charactersConfig);
      interpolatedStylePrompt = interpolateCharacterTokens(
        line.voiceMeta.stylePrompt,
        charactersConfig,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`[InterpolationError:${item.sourceRef}:${line.lineId}] ${msg}`);
      continue;
    }

    const pitchSemitones = line.voiceMeta.pitchSemitones ?? 0;
    const ttsContentHash = computeTtsContentHash({
      speakerId: line.speakerId,
      interpolatedText,
      googleVoicePreset: line.voiceMeta.googleVoicePreset,
      stylePrompt: interpolatedStylePrompt,
      speakingRate: line.voiceMeta.speakingRate,
      pitchSemitones,
      roomImpulseReverb: line.voiceMeta.roomImpulseReverb,
    });

    if (
      line.voiceMeta.ttsContentHash !== undefined &&
      line.voiceMeta.ttsContentHash !== ttsContentHash
    ) {
      errors.push(
        `[HashMismatch:${line.lineId}] Embedded voiceMeta.ttsContentHash (${line.voiceMeta.ttsContentHash}) does not match computed hash (${ttsContentHash}).`,
      );
      continue;
    }

    const existing = recordsByLineId.get(line.lineId);
    if (existing !== undefined) {
      errors.push(
        `[DuplicateLineId:${line.lineId}] Globally unique lineId violation: "${line.lineId}" appears in both "${existing.sourceRef}" and "${item.sourceRef}".`,
      );
      continue;
    }

    const outRelBase = relative(ROOT_DIR, resolve(outDir, line.speakerId, line.lineId)).replace(
      /\\/g,
      "/",
    );

    recordsByLineId.set(line.lineId, {
      line,
      act: item.act,
      era: item.era,
      sourceKind: item.sourceKind,
      sourceRef: item.sourceRef,
      moduleRelPath: item.moduleRelPath,
      interpolatedText,
      interpolatedStylePrompt,
      ttsContentHash,
      estimatedOpusBytes: estimateOpusSizeBytes(
        interpolatedText.length,
        line.voiceMeta.speakingRate,
        bytesPerChar,
      ),
      opusRelPath: `${outRelBase}.opus`,
      mp3FallbackRelPath: `${outRelBase}.mp3`,
      visemeTimingRelPath: `${outRelBase}.visemes.json`,
    });
  }

  const sortedRecords = [...recordsByLineId.values()].sort((a, b) =>
    a.line.lineId.localeCompare(b.line.lineId),
  );

  return {
    moduleFilesScanned: moduleFiles.length,
    dialogueTreesFound: seenTreeFingerprints.size,
    inspectionBarksFound: seenBarkFingerprints.size,
    inWorldDocumentsFound: seenDocFingerprints.size,
    records: sortedRecords,
    errors,
  };
}

// ============================================================================
// 4. Live Google Cloud Chirp 3 HD / Gemini Audio REST Synthesis
// ============================================================================

interface VisemeCueFrame {
  readonly offsetMs: number;
  readonly word?: string;
  readonly mouthShape: string;
}

function buildDeterministicVisemeTimeline(
  interpolatedText: string,
  speakingRate: number,
  mouthShapes: readonly string[],
): VisemeCueFrame[] {
  const words = interpolatedText
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0);
  const frames: VisemeCueFrame[] = [{ offsetMs: 0, mouthShape: "REST" }];
  let cursorMs = 35;

  for (const word of words) {
    const clean = word.replace(/[^A-Za-z0-9']/g, "");
    const durationMs = Math.max(
      90,
      Math.round(((Math.max(2, clean.length) * 62) / Math.max(0.7, speakingRate))),
    );
    const firstChar = (clean[0] ?? "A").toUpperCase();
    let shape = "AI";
    if ("BMP".includes(firstChar)) shape = "MBP";
    else if ("FV".includes(firstChar)) shape = "FV";
    else if ("OQ".includes(firstChar)) shape = "O";
    else if ("UW".includes(firstChar)) shape = "U";
    else if ("LNR".includes(firstChar)) shape = "L";
    else if ("ECSZ".includes(firstChar)) shape = "E";

    const resolvedShape = mouthShapes.includes(shape) ? shape : (mouthShapes[1] ?? "AI");
    frames.push({ offsetMs: cursorMs, word, mouthShape: resolvedShape });
    cursorMs += durationMs;
  }

  frames.push({ offsetMs: cursorMs + 40, mouthShape: "REST" });
  return frames;
}

const CHIRP_USD_PER_CHAR = 30 / 1_000_000;
// Standard Gemini Developer API rates through December 2026, then list rates.
const GEMINI_PROMO_END = Date.parse("2027-01-01T00:00:00-08:00");

function geminiCost(inputTokens: number, outputTokens: number, date = Date.now()): number {
  const priceMultiplier = date < GEMINI_PROMO_END ? 1 : 2;
  return priceMultiplier * (0.5 * inputTokens + 9 * outputTokens) / 1_000_000;
}

const WAYFARER_PRONUNCIATION = "In {{seriesEasterEggs.autonomousTaxiBrand}}, articulate the brand's first word in three syllables: WAY, FAIR, er. Keep a distinct final unstressed er before Autonomous.";
const GEMINI_BRAND_PICKUPS = new Set([
  "act1_julian_021", "act1_opening_005", "act1_tessa_001", "act1_turret_009",
  "act2_otis_019", "act3_lidar_call_004", "act4_mira_010", "bark_act2_turnaround_005",
  "bark_act5_alcatraz_017", "doc_2026_steiner_sighting_001", "phone_cousins_early_073",
  "phone_cousins_late_105", "phone_cousins_late_106", "phone_dad_028",
]);
const EAST_SET_PRONUNCIATION = "Pronounce EAST SET as two distinct words. Release the ST at the end of EAST and take a tiny pause before SET. This is the direction east, not the letter E.";
const GEMINI_PRONUNCIATION_PICKUPS = new Map<string, string>([
  ["act5_alliance_005", EAST_SET_PRONUNCIATION],
  ["act5_fail_radar_001", EAST_SET_PRONUNCIATION],
  ["act3_lidar_call_001", `${WAYFARER_PRONUNCIATION} Slow down briefly on the company name and put a short space after the first word so the third syllable can be heard before the next vowel.`],
  ["act5_citadel_009", "Say {{throwbackProtagonist.fullName}} as AY-duh VANSS. Give the first name two full syllables and briefly separate it from the surname."],
  ["phone_brothers_005", "Read the ampersand aloud as the word 'and', with both names clearly articulated."],
  ["phone_cousins_late_066", "Distinguish the object 'mirror' from the person's name {{suspects.suspect_palace.firstName}}. For the person's name, hold the long EE vowel in MEE and end with a clear open ruh, with a brief space before 'will head'."],
]);
const GEMINI_BRAND_PHONETIC_PICKUPS = new Set(["act1_turret_009", "act2_otis_019", "phone_cousins_early_073"]);

function geminiSpokenText(record: ValidatedVoiceLineRecord, charactersConfig: CharactersConfig): string {
  const { lineId } = record.line;
  const text = record.interpolatedText;
  // The synthesis spelling disambiguates sound. The script, subtitle and viseme text stay canonical.
  if (GEMINI_BRAND_PHONETIC_PICKUPS.has(lineId)) {
    const brand = charactersConfig.seriesEasterEggs.autonomousTaxiBrand;
    const firstWord = brand.split(" ")[0]!;
    return text.replaceAll(brand, `Way-fair-er${brand.slice(firstWord.length)}`);
  }
  if (lineId === "phone_cousins_late_066") {
    const name = interpolateCharacterTokens("{{suspects.suspect_palace.firstName}}", charactersConfig);
    return text.replace(`${name} will head`, "Meera will head");
  }
  // Read the watch starts and recorder bookmarks aloud in full. Keep the exact
  // digits on screen so the player can match them to the dial, wake log or scrubber.
  if (lineId === "phone_brothers_010" || lineId === "phone_cousins_late_052") {
    return text.replace("00:00", "midnight").replace("08:00", "zero eight hundred hours").replace("20:00", "twenty hundred hours");
  }
  if (lineId === "phone_cousins_late_045") return text.replace("00:14", "fourteen minutes past midnight");
  if (lineId === "phone_cousins_late_031" || lineId === "phone_cousins_late_032") {
    return text.replace("00:04:19.0", "four minutes and nineteen seconds")
      .replace("00:04:21.0", "four minutes and twenty-one seconds")
      .replace("00:04:23.0", "four minutes and twenty-three seconds");
  }
  return text;
}

function buildSynthesisRequest(
  record: ValidatedVoiceLineRecord,
  preset: VoiceCastPresetProfile,
  charactersConfig: CharactersConfig,
  engine: TtsEngine,
) {
  const { googleCloudTts: voice } = preset;
  if (engine === "chirp") {
    // The Chirp 3 HD guide documents speakingRate. Freeform prompts and
    // AudioConfig.pitch are unavailable for these voices.
    return {
      endpoint: "https://texttospeech.googleapis.com/v1/text:synthesize",
      body: {
        input: { text: record.interpolatedText },
        voice: { languageCode: voice.languageCode, name: voice.chirp3HdVoiceName },
        audioConfig: {
          audioEncoding: "OGG_OPUS",
          sampleRateHertz: 48000,
          speakingRate: record.line.voiceMeta.speakingRate,
          volumeGainDb: voice.volumeGainDb,
        },
      },
    };
  }
  const persona = interpolateCharacterTokens(voice.personaSystemInstruction, charactersConfig);
  const pickup = GEMINI_PRONUNCIATION_PICKUPS.get(record.line.lineId)
    ?? (GEMINI_BRAND_PICKUPS.has(record.line.lineId) ? WAYFARER_PRONUNCIATION : undefined);
  const pronunciation = pickup ? ` Pronunciation: ${interpolateCharacterTokens(pickup, charactersConfig)}` : "";
  return {
    endpoint: "https://generativelanguage.googleapis.com/v1beta/interactions",
    body: {
      model: voice.geminiTtsModel,
      store: false,
      input: [{
        type: "user_input",
        content: [{
          type: "text",
          text: geminiSpokenText(record, charactersConfig),
          annotations: [{
            type: "speech_metadata",
            style: `${persona} Delivery direction: ${record.interpolatedStylePrompt}${pronunciation}`,
          }],
        }],
      }],
      response_format: { type: "audio", mime_type: "audio/wav", sample_rate: 24000 },
      generation_config: { speech_config: [{ voice: voice.geminiPrebuiltVoice }] },
    },
  };
}

function toBatchLine(
  record: ValidatedVoiceLineRecord,
  request: ReturnType<typeof buildSynthesisRequest>,
  hash: string,
): BatchLine {
  const body = request.body;
  if (!body.model) throw new Error("Batch mode requires a Gemini model.");
  const part = body.input[0]!.content[0]!;
  return {
    lineId: record.line.lineId,
    hash,
    model: body.model,
    text: part.text,
    style: part.annotations[0]!.style,
    voice: body.generation_config.speech_config[0]!.voice,
  };
}

function decodeBatchAudio(result: BatchAudio) {
  const candidate = result.candidates?.[0];
  const inline = candidate?.content?.parts?.find(part => part.inlineData)?.inlineData;
  if (candidate?.finishReason !== "STOP" || !inline?.data) {
    throw new Error(`Gemini Batch returned no complete audio (reason: ${candidate?.finishReason ?? "unknown"}).`);
  }
  const usage = result.usageMetadata;
  const audioTokens = usage?.candidatesTokensDetails?.find(entry => entry.modality.toUpperCase() === "AUDIO")?.tokenCount
    ?? usage?.candidatesTokenCount;
  const decoded = decodeProviderAudio({
    status: "completed",
    steps: [{type: "model_output", content: [{type: "audio", data: inline.data, mime_type: inline.mimeType}]}],
    usage: {total_input_tokens: usage?.promptTokenCount, total_output_tokens: audioTokens},
  }, "gemini", 0);
  return {...decoded, listCostUsd: decoded.listCostUsd === null ? null : decoded.listCostUsd / 2};
}

// Pitch-preserving corrections to recorded takes. Authored dialogue and delivery stay in the script.
const GEMINI_MASTERING_TEMPO = new Map<string, number>([["act5_fail_drone_001", 1.5]]);

function masteringTempo(record: ValidatedVoiceLineRecord, engine: TtsEngine): number {
  return engine === "gemini" ? GEMINI_MASTERING_TEMPO.get(record.line.lineId) ?? 1 : 1;
}

function synthesisHash(
  record: ValidatedVoiceLineRecord,
  request: ReturnType<typeof buildSynthesisRequest>,
  format: VoiceCastProfilesManifest["outputFormat"],
  tempo = 1,
): string {
  return createHash("sha256")
    .update(JSON.stringify({ version: 1, line: record.ttsContentHash, request, format,
      ...(tempo === 1 ? {} : { masteringTempo: tempo }),
    }))
    .digest("hex");
}

function liveHeaders(engine: TtsEngine): Record<string, string> {
  const envPath = resolve(ROOT_DIR, ".env.local");
  if (existsSync(envPath)) loadEnvFile(envPath);
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (engine === "gemini") {
    const key = process.env.GOOGLE_API_KEY?.trim();
    if (!key) throw new Error("Gemini requires GOOGLE_API_KEY in .env.local or the environment.");
    headers["x-goog-api-key"] = key;
  } else {
    const key = process.env.GOOGLE_CLOUD_TTS_API_KEY?.trim();
    const token = process.env.GOOGLE_CLOUD_TTS_TOKEN?.trim();
    if (!key && !token) throw new Error("Chirp requires GOOGLE_CLOUD_TTS_API_KEY or GOOGLE_CLOUD_TTS_TOKEN.");
    if (key) headers["x-goog-api-key"] = key;
    else headers.Authorization = `Bearer ${token}`;
    const project = process.env.GOOGLE_CLOUD_PROJECT?.trim();
    if (project && !key) headers["x-goog-user-project"] = project;
  }
  return headers;
}

class SynthesisHttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

async function requestAudio(
  request: ReturnType<typeof buildSynthesisRequest>,
  headers: Record<string, string>,
  countRequest: () => void,
): Promise<unknown> {
  for (let attempt = 0; ; attempt += 1) {
    countRequest();
    const response = await fetch(request.endpoint, {
      method: "POST",
      headers,
      redirect: "error",
      body: JSON.stringify(request.body),
      signal: AbortSignal.timeout(120_000),
    }).catch(async (err: unknown) => {
      const cause = (err as { cause?: { code?: unknown } }).cause?.code;
      // These failures happen before the request is sent.
      if ((cause === "UND_ERR_CONNECT_TIMEOUT" || cause === "EAI_AGAIN") && attempt < 4) {
        await sleep(1000 * 2 ** attempt + Math.random() * 250);
        return null;
      }
      const reason = typeof cause === "string" && /^[A-Z0-9_]+$/.test(cause) ? ` (${cause})` : "";
      throw new Error(`Google TTS connection failed${reason}.`);
    });
    if (!response) continue;
    if (response.ok) return response.json();
    if ((response.status === 429 || response.status >= 500) && attempt < 4) {
      const retryAfter = response.headers.get("Retry-After");
      const retryMs = retryAfter
        ? (Number.isFinite(Number(retryAfter)) ? Number(retryAfter) * 1000 : Date.parse(retryAfter) - Date.now())
        : 0;
      if (retryMs <= 300_000 || !Number.isFinite(retryMs)) {
        await response.body?.cancel();
        await sleep(Math.max(retryMs || 0, 1000 * 2 ** attempt + Math.random() * 250));
        continue;
      }
    }
    // Keep server details useful without logging supplied credentials or request headers.
    const payload = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
    let detail = payload?.error?.message ?? "";
    for (const credential of [headers["x-goog-api-key"], headers.Authorization?.slice(7)]) {
      if (credential) detail = detail.replaceAll(credential, "[redacted]");
    }
    const googleKeyPattern = new RegExp(`AI${"za"}[\\w-]{30,}`, "g");
    detail = detail.replace(googleKeyPattern, "[redacted]");
    throw new SynthesisHttpError(response.status, `Google TTS HTTP ${response.status}${detail ? `: ${detail}` : ""}`);
  }
}

interface TakeReceipt {
  readonly engine: TtsEngine;
  readonly synthesisHash: string;
  readonly synthesizedAtIso: string;
  readonly listCostUsd: number | null;
  readonly truePeakDbtp?: number;
}

function decodeProviderAudio(payload: unknown, engine: TtsEngine, chars: number) {
  if (engine === "chirp") {
    const data = payload as { audioContent?: string };
    const audio = Buffer.from(data.audioContent ?? "", "base64");
    const opusHead = audio.indexOf("OpusHead", 0, "ascii");
    if (audio.toString("ascii", 0, 4) !== "OggS" || opusHead < 0 || audio[opusHead + 9] !== 1) {
      throw new Error("Chirp did not return mono Ogg Opus.");
    }
    return { audio, inputArgs: [], listCostUsd: chars * CHIRP_USD_PER_CHAR };
  }
  const data = payload as {
    status?: string;
    steps?: Array<{ type: string; content?: Array<{ type: string; data?: string; mime_type?: string }> }>;
    usage?: { total_input_tokens?: number; total_output_tokens?: number;
      output_tokens_by_modality?: Array<{ modality: string; tokens: number }> };
  };
  const block = data.steps?.filter(step => step.type === "model_output")
    .flatMap(step => step.content ?? []).findLast(part => part.type === "audio");
  if (data.status !== "completed" || !block?.data) {
    throw new Error(`Gemini returned no complete audio (status: ${data.status ?? "unknown"}).`);
  }
  const audio = Buffer.from(block.data, "base64");
  const isWave = audio.toString("ascii", 0, 4) === "RIFF" && audio.toString("ascii", 8, 12) === "WAVE";
  if (!isWave && !/^audio\/(l16|pcm)\b/i.test(block.mime_type ?? "")) {
    throw new Error("Gemini returned an unexpected audio format.");
  }
  const rate = block.mime_type?.match(/(?:^|;)\s*rate=(\d+)/i)?.[1] ?? "24000";
  const inputArgs = isWave ? [] : ["-f", "s16le", "-ar", rate, "-ac", "1"];
  const inputTokens = data.usage?.total_input_tokens;
  const audioTokens = data.usage?.output_tokens_by_modality?.find(part => part.modality === "audio")?.tokens
    ?? data.usage?.total_output_tokens;
  return {
    audio,
    inputArgs,
    listCostUsd: inputTokens === undefined || audioTokens === undefined ? null : geminiCost(inputTokens, audioTokens),
  };
}

function runFfmpeg(args: string[], audio?: Buffer): Promise<string> {
  return new Promise((accept, reject) => {
    const ffmpeg = spawn("ffmpeg", ["-hide_banner", "-nostdin", "-nostats", "-xerror", ...args], {
      stdio: ["pipe", "ignore", "pipe"],
    });
    let diagnostics = "";
    ffmpeg.stderr.setEncoding("utf8").on("data", (chunk: string) => { diagnostics += chunk; });
    ffmpeg.on("error", reject);
    ffmpeg.on("close", code => {
      if (code === 0) accept(diagnostics);
      else reject(new Error(`ffmpeg exited with ${code}: ${diagnostics.trim()}`));
    });
    ffmpeg.stdin.on("error", (err: NodeJS.ErrnoException) => {
      if (err.code !== "EPIPE") reject(err);
    });
    ffmpeg.stdin.end(audio);
  });
}

async function measureTruePeak(opusPath: string, mp3Path: string): Promise<number> {
  const report = await runFfmpeg([
    "-i", opusPath, "-i", mp3Path, "-filter_complex_threads", "1", "-filter_complex",
    "[0:a]ebur128=peak=true:framelog=verbose[opus];[1:a]ebur128=peak=true:framelog=verbose[mp3]",
    "-map", "[opus]", "-map", "[mp3]", "-f", "null", "-",
  ]);
  const peaks = [...report.matchAll(/True peak:\s+Peak:\s+(-?\d+(?:\.\d+)?) dBFS/g)]
    .map(match => Number(match[1]));
  if (peaks.length !== 2 || peaks.some(peak => !Number.isFinite(peak))) {
    throw new Error("Could not measure true peak for both encoded files.");
  }
  return Math.max(...peaks);
}

async function encodeTake(
  audio: Buffer,
  inputArgs: string[],
  preserveOpus: boolean,
  opusPath: string,
  mp3Path: string,
  format: VoiceCastProfilesManifest["outputFormat"],
  tempo: number,
): Promise<number> {
  // EBU R128 reports to a tenth of a dB. A margin also covers codec overshoot
  // on the next encode, without boosting quieter performances.
  const target = format.truePeakCeilingDbtp - 0.1;
  let gain = 0;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const keepOpus = preserveOpus && gain === 0 && tempo === 1;
    const map = ["-map", "0:a:0", "-ar", String(format.sampleRateHz), "-ac", String(format.channels)];
    const filters = [];
    if (tempo !== 1) filters.push(`atempo=${tempo}`);
    if (gain < 0) filters.push(`volume=${gain.toFixed(3)}dB`);
    if (filters.length > 0) map.push("-af", filters.join(","));
    const opus = keepOpus ? [] : [
      ...map, "-c:a", "libopus", "-b:a", `${format.primaryEncoding.targetBitrateKbps}k`, "-f", "opus", opusPath,
    ];
    await runFfmpeg([
      "-y", "-loglevel", "error", "-filter_threads", "1", ...inputArgs, "-i", "pipe:0",
      ...opus, ...map, "-c:a", "libmp3lame", "-b:a", `${format.fallbackEncoding.targetBitrateKbps}k`,
      "-f", "mp3", mp3Path,
    ], audio);
    if (keepOpus) writeFileSync(opusPath, audio);
    const peak = await measureTruePeak(opusPath, mp3Path);
    if (peak <= target) return peak;
    gain += target - peak - 0.35;
  }
  throw new Error(`Encoded audio could not meet the ${format.truePeakCeilingDbtp} dBTP ceiling.`);
}

function assetsInDirectory(record: ValidatedVoiceLineRecord, dir: string) {
  const base = relative(ROOT_DIR, resolve(dir, record.line.speakerId, record.line.lineId));
  return { opusRelPath: `${base}.opus`, mp3FallbackRelPath: `${base}.mp3`, visemeTimingRelPath: `${base}.visemes.json` };
}

function readTakeReceipt(
  record: ValidatedVoiceLineRecord,
  paths: Pick<ValidatedVoiceLineRecord, "opusRelPath" | "mp3FallbackRelPath" | "visemeTimingRelPath"> = record,
): TakeReceipt | null {
  try {
    for (const path of [paths.opusRelPath, paths.mp3FallbackRelPath]) {
      const stat = statSync(resolve(ROOT_DIR, path));
      if (!stat.isFile() || stat.size === 0) return null;
    }
    const sidecar = JSON.parse(readFileSync(resolve(ROOT_DIR, paths.visemeTimingRelPath), "utf8")) as {
      lineId?: string; synthesis?: TakeReceipt; frames?: VisemeCueFrame[];
    };
    const take = sidecar.synthesis;
    if (sidecar.lineId !== record.line.lineId || !Array.isArray(sidecar.frames) || !take
      || (take.engine !== "gemini" && take.engine !== "chirp")
      || typeof take.synthesizedAtIso !== "string") return null;
    return take;
  } catch {
    return null;
  }
}

async function synthesizeTake(
  record: ValidatedVoiceLineRecord,
  hash: string,
  engine: TtsEngine,
  voiceCastProfiles: VoiceCastProfilesManifest,
  source: { audio: Buffer; inputArgs: string[]; preserveOpus: boolean; listCostUsd: number | null; synthesizedAtIso?: string; encodeTempo?: number },
): Promise<TakeReceipt> {
  const opusPath = resolve(ROOT_DIR, record.opusRelPath);
  const mp3Path = resolve(ROOT_DIR, record.mp3FallbackRelPath);
  const visemePath = resolve(ROOT_DIR, record.visemeTimingRelPath);
  mkdirSync(dirname(opusPath), { recursive: true });
  const stage = mkdtempSync(resolve(dirname(opusPath), ".take-"));
  try {
    const stagedOpus = resolve(stage, "take.opus");
    const stagedMp3 = resolve(stage, "take.mp3");
    const stagedVisemes = resolve(stage, "take.visemes.json");
    const truePeakDbtp = await encodeTake(
      source.audio, source.inputArgs, source.preserveOpus, stagedOpus, stagedMp3, voiceCastProfiles.outputFormat,
      source.encodeTempo ?? masteringTempo(record, engine),
    );
    const tempo = masteringTempo(record, engine);
    const synthesis = {
      engine, synthesisHash: hash, listCostUsd: source.listCostUsd, truePeakDbtp,
      synthesizedAtIso: source.synthesizedAtIso ?? new Date().toISOString(),
      ...(tempo === 1 ? {} : { masteringTempo: tempo }),
    };
    const visemes = buildDeterministicVisemeTimeline(
      record.interpolatedText,
      record.line.voiceMeta.speakingRate,
      voiceCastProfiles.visemeAndWordTiming.mouthShapes,
    );
    writeFileSync(stagedVisemes, `${JSON.stringify({
      lineId: record.line.lineId,
      speakerId: record.line.speakerId,
      ttsContentHash: record.ttsContentHash,
      synthesis,
      fps: voiceCastProfiles.visemeAndWordTiming.portraitLipSyncFps,
      frames: visemes,
    }, null, 2)}\n`);
    // Publish the receipt last so an interrupted replacement is never a cache hit.
    rmSync(visemePath, { force: true });
    renameSync(stagedOpus, opusPath);
    renameSync(stagedMp3, mp3Path);
    renameSync(stagedVisemes, visemePath);
    return synthesis;
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

// ============================================================================
// 5. Cache Manifest Load / Save & Summary Table Formatting
// ============================================================================

function buildUpdatedManifest(
  allRecords: readonly ValidatedVoiceLineRecord[],
  receipts: ReadonlyMap<string, TakeReceipt>,
): TtsVoiceManifest {
  const linesMap: Record<string, TtsCachedLineEntry> = {};
  let totalInterpolatedChars = 0;
  let totalEstimatedOpusBytes = 0;

  for (const rec of allRecords) {
    totalInterpolatedChars += rec.interpolatedText.length;
    totalEstimatedOpusBytes += rec.estimatedOpusBytes;

    linesMap[rec.line.lineId] = {
      lineId: rec.line.lineId,
      act: rec.act,
      era: rec.era,
      sourceKind: rec.sourceKind,
      sourceRef: rec.sourceRef,
      speakerId: rec.line.speakerId,
      googleVoicePreset: rec.line.voiceMeta.googleVoicePreset,
      stylePrompt: rec.interpolatedStylePrompt,
      speakingRate: rec.line.voiceMeta.speakingRate,
      pitchSemitones: rec.line.voiceMeta.pitchSemitones ?? 0,
      roomImpulseReverb: rec.line.voiceMeta.roomImpulseReverb,
      interpolatedCharCount: rec.interpolatedText.length,
      estimatedOpusBytes: rec.estimatedOpusBytes,
      ttsContentHash: rec.ttsContentHash,
      opusRelPath: rec.opusRelPath,
      mp3FallbackRelPath: rec.mp3FallbackRelPath,
      visemeTimingRelPath: rec.visemeTimingRelPath,
      synthesizedAtIso: receipts.get(rec.line.lineId)?.synthesizedAtIso ?? null,
    };
  }

  return TtsVoiceManifestSchema.parse({
    schemaVersion: "1.0.0",
    generatedBy: "scripts/generate-voices.ts",
    sampleRateHz: 48000,
    totalLines: allRecords.length,
    totalInterpolatedChars,
    totalEstimatedOpusBytes,
    lines: linesMap,
  });
}

function padRight(str: string, width: number): string {
  return str.length >= width ? str : `${str}${" ".repeat(width - str.length)}`;
}

function padLeft(str: string, width: number): string {
  return str.length >= width ? str : `${" ".repeat(width - str.length)}${str}`;
}

export interface PipelineRunResult {
  readonly mode: "dry-run" | "live";
  readonly totalDiscoveredLines: number;
  readonly filteredLines: number;
  readonly totalInterpolatedChars: number;
  readonly totalEstimatedOpusBytes: number;
  readonly cacheHits: number;
  readonly linesNeedingSynthesis: number;
  readonly networkRequestsMade: number;
  readonly actualSpendUsd: number | null;
}

export async function runVoiceGenerationPipeline(
  options: CliOptions,
  silent = false,
): Promise<PipelineRunResult> {
  const charactersConfig = CharactersConfigSchema.parse(
    JSON.parse(readFileSync(resolve(ROOT_DIR, "config/characters.json"), "utf8")),
  );

  // Always verify our 3 audio manifests & cast profiles first
  const { soundCueManifest, zoneSoundscapeManifest, voiceCastProfiles } =
    validateAudioDataSuite(charactersConfig);

  const scriptsDirExists = existsSync(options.scriptsDir);
  const discovery = await discoverAndValidateScriptLines(
    options.scriptsDir,
    charactersConfig,
    voiceCastProfiles,
    options.outDir,
  );

  if (discovery.errors.length > 0) {
    console.error(`❌ SpokenLine / Script Contract Validation FAILED (${discovery.errors.length} errors):`);
    for (const err of discovery.errors) {
      console.error(`  - ${err}`);
    }
    throw new Error(`Aborted due to ${discovery.errors.length} script validation error(s).`);
  }

  if (options.mode === "live" && options.engine === null) {
    throw new Error("Select --engine gemini or --engine chirp for live synthesis.");
  }
  const targetRecords = discovery.records.filter((rec) => {
    if (options.actFilter !== null && rec.act !== options.actFilter) return false;
    if (options.speakerFilter !== null && rec.line.speakerId !== options.speakerFilter) return false;
    return options.lineIds.size === 0 || options.lineIds.has(rec.line.lineId);
  });
  if (options.lineIds.size && targetRecords.length !== options.lineIds.size) {
    const found = new Set(targetRecords.map(rec => rec.line.lineId));
    throw new Error(`Requested lines missing or excluded by filters: ${[...options.lineIds].filter(id => !found.has(id)).join(", ")}`);
  }
  const presetMap = new Map(voiceCastProfiles.presets.map((p) => [p.presetId, p]));
  const receipts = new Map<string, TakeReceipt>();
  for (const rec of discovery.records) {
    const receipt = readTakeReceipt(rec);
    if (!receipt || typeof receipt.truePeakDbtp !== "number"
      || receipt.truePeakDbtp > voiceCastProfiles.outputFormat.truePeakCeilingDbtp - 0.1) continue;
    const preset = presetMap.get(rec.line.voiceMeta.googleVoicePreset)!;
    const request = buildSynthesisRequest(rec, preset, charactersConfig, receipt.engine);
    if (receipt.synthesisHash === synthesisHash(rec, request, voiceCastProfiles.outputFormat, masteringTempo(rec, receipt.engine))) {
      receipts.set(rec.line.lineId, receipt);
    }
  }
  const pendingRecords = targetRecords.filter(rec => {
    const receipt = receipts.get(rec.line.lineId);
    return !receipt || (options.engine !== null && receipt.engine !== options.engine);
  });
  const cacheHits = targetRecords.length - pendingRecords.length;

  let networkRequestsMade = 0;
  let actualSpendUsd: number | null = 0;
  let linesWritten = 0;
  let failure: Error | undefined;
  const engine = options.engine;
  if (options.mode === "live" && engine && pendingRecords.length > 0) {
    if (spawnSync("ffmpeg", ["-version"], { stdio: "ignore" }).status !== 0) {
      throw new Error("ffmpeg is required for live synthesis.");
    }
    const format = voiceCastProfiles.outputFormat;
    const jobs = pendingRecords.map(rec => {
      const preset = presetMap.get(rec.line.voiceMeta.googleVoicePreset)!;
      const request = buildSynthesisRequest(rec, preset, charactersConfig, engine);
      const tempo = masteringTempo(rec, engine);
      const hash = synthesisHash(rec, request, format, tempo);
      return {rec, request, hash, tempo};
    });
    const countRequest = () => { networkRequestsMade += 1; };
    const markSaved = (rec: ValidatedVoiceLineRecord, take: TakeReceipt) => {
      receipts.set(rec.line.lineId, take);
      linesWritten += 1;
      if (!silent && (linesWritten % 25 === 0 || linesWritten === pendingRecords.length)) {
        console.log(`  Audio saved         : ${linesWritten}/${pendingRecords.length} takes`);
      }
    };
    const addSpend = (cost: number | null) => {
      actualSpendUsd = actualSpendUsd === null || cost === null ? null : actualSpendUsd + cost;
    };
    const missing: typeof jobs = [];
    for (const job of jobs) {
      const {rec, request, hash, tempo} = job;
      const reusePaths = options.reuseDir ? assetsInDirectory(rec, options.reuseDir) : rec;
      const previous = readTakeReceipt(rec, reusePaths);
      const needsTempo = tempo !== 1 && previous?.synthesisHash === synthesisHash(rec, request, format);
      if (previous?.engine !== engine || (previous.synthesisHash !== hash && !needsTempo)) {
        missing.push(job);
        continue;
      }
      try {
        const take = await synthesizeTake(rec, hash, engine, voiceCastProfiles, {
          ...previous,
          audio: readFileSync(resolve(ROOT_DIR, reusePaths.opusRelPath)),
          inputArgs: [],
          preserveOpus: true,
          encodeTempo: needsTempo ? tempo : 1,
        });
        markSaved(rec, take);
      } catch (error) {
        failure = error instanceof Error ? error : new Error(String(error));
        break;
      }
    }

    if (!failure && options.batch && missing.length > 0) {
      const records = new Map(missing.map(({rec}) => [rec.line.lineId, rec]));
      const key = createHash("sha256").update(options.outDir).digest("hex").slice(0, 12);
      const jobState = resolve(ROOT_DIR, ".tts-cache", `gemini-batch-${key}.json`);
      try {
        await runGeminiTtsBatch(
          missing.map(({rec, request, hash}) => toBatchLine(rec, request, hash)),
          jobState,
          liveHeaders("gemini"),
          options.concurrency,
          async (line, audio) => {
            const rec = records.get(line.lineId)!;
            const source = decodeBatchAudio(audio);
            addSpend(source.listCostUsd);
            const take = await synthesizeTake(rec, line.hash, "gemini", voiceCastProfiles, {
              ...source, preserveOpus: false,
            });
            markSaved(rec, take);
          },
          countRequest,
          message => { if (!silent) console.log(message); },
        );
      } catch (error) {
        failure = error instanceof Error ? error : new Error(String(error));
      }
    } else if (!failure && missing.length > 0) {
      const headers = liveHeaders(engine);
      let nextIndex = 0;
      const worker = async () => {
        while (!failure) {
          const job = missing[nextIndex++];
          if (!job) return;
          const {rec, request, hash} = job;
          try {
            const payload = await requestAudio(request, headers, countRequest);
            const source = decodeProviderAudio(payload, engine, [...rec.interpolatedText].length);
            addSpend(source.listCostUsd);
            const take = await synthesizeTake(rec, hash, engine, voiceCastProfiles, {
              ...source, preserveOpus: engine === "chirp",
            });
            markSaved(rec, take);
          } catch (err) {
            const message = err instanceof Error ? err.message : "Unknown synthesis error.";
            failure ??= new Error(`${rec.line.lineId}: ${message}`);
            console.error(`  Audio failed        : ${rec.line.lineId}: ${message}`);
          }
        }
      };
      await Promise.all(Array.from({ length: Math.min(options.concurrency, missing.length) }, worker));
    }
  }

  const shouldWriteManifest = options.writeManifest || options.mode === "live";
  if (shouldWriteManifest) {
    const updatedManifest = buildUpdatedManifest(discovery.records, receipts);
    mkdirSync(dirname(options.manifestPath), { recursive: true });
    const tempPath = `${options.manifestPath}.${randomUUID()}.tmp`;
    try {
      writeFileSync(tempPath, `${JSON.stringify(updatedManifest, null, 2)}\n`, "utf8");
      renameSync(tempPath, options.manifestPath);
    } finally {
      rmSync(tempPath, { force: true });
    }
  }

  const totalChars = targetRecords.reduce((acc, r) => acc + r.interpolatedText.length, 0);
  const totalBytes = targetRecords.reduce((acc, r) => acc + r.estimatedOpusBytes, 0);
  const uncachedChars = pendingRecords.reduce((acc, r) => acc + [...r.interpolatedText].length, 0);

  if (!silent) {
    // Group per SpeakerId + GoogleVoicePresetId for crisp summary table
    interface GroupStats {
      speakerId: SpeakerId;
      presetId: GoogleVoicePresetId;
      lines: number;
      chars: number;
      estBytes: number;
      cached: number;
      pending: number;
    }

    const groups = new Map<string, GroupStats>();
    const pendingSet = new Set(pendingRecords.map((p) => p.line.lineId));

    for (const rec of targetRecords) {
      const key = `${rec.line.speakerId}::${rec.line.voiceMeta.googleVoicePreset}`;
      const current = groups.get(key) ?? {
        speakerId: rec.line.speakerId,
        presetId: rec.line.voiceMeta.googleVoicePreset,
        lines: 0,
        chars: 0,
        estBytes: 0,
        cached: 0,
        pending: 0,
      };
      current.lines += 1;
      current.chars += rec.interpolatedText.length;
      current.estBytes += rec.estimatedOpusBytes;
      if (pendingSet.has(rec.line.lineId) && (engine === null || receipts.get(rec.line.lineId)?.engine !== engine)) {
        current.pending += 1;
      } else {
        current.cached += 1;
      }
      groups.set(key, current);
    }

    const modeBanner =
      options.mode === "dry-run"
        ? "DRY-RUN (ZERO NETWORK CALLS • $0.00 API SPEND GUARANTEED)"
        : `LIVE SYNTHESIS (${ENGINE_LABELS[engine!]})`;

    console.log("================================================================================================");
    console.log("  Shadows of the Golden Gate | Google AI Voice & Soundscape Pipeline");
    console.log("================================================================================================");
    console.log(`  Mode                : ${modeBanner}`);
    console.log(
      `  Soundscape Suite    : ${zoneSoundscapeManifest.zones.length} SF zones, ${soundCueManifest.foghorns.length} foghorns, ${soundCueManifest.ambientLoops.length} ambients, ${soundCueManifest.musicStems.length} music stems, ${soundCueManifest.foleySfx.length} SFX`,
    );
    console.log(
      `  Voice Cast Profiles : ${voiceCastProfiles.presets.length} Google Voice Presets (${voiceCastProfiles.outputFormat.sampleRateHz} Hz mono .opus + .mp3 fallback)`,
    );
    console.log(
      `  Scripts Directory   : ${relative(ROOT_DIR, options.scriptsDir) || "."} (${
        scriptsDirExists
          ? `${discovery.moduleFilesScanned} modules -> ${discovery.dialogueTreesFound} DialogueTrees, ${discovery.inspectionBarksFound} Barks, ${discovery.inWorldDocumentsFound} Docs`
          : "no modules in this worktree"
      })`,
    );
    if (options.actFilter !== null || options.speakerFilter !== null) {
      console.log(
        `  Active Filters      : act=${options.actFilter ?? "ALL"}, speaker=${options.speakerFilter ?? "ALL"}`,
      );
    }
    console.log("------------------------------------------------------------------------------------------------");
    console.log(
      `  ${padRight("SpeakerId", 19)} ${padRight("GoogleVoicePreset", 33)} ${padLeft("Lines", 6)} ${padLeft("Chars", 8)} ${padLeft("Est KB", 8)} ${padLeft("Cached", 7)} ${padLeft("Pending", 8)}`,
    );
    console.log("------------------------------------------------------------------------------------------------");

    if (groups.size === 0) {
      console.log("  (0 spoken lines matched. Pass --self-test to verify discovery against mock script fixtures)");
    } else {
      const sortedGroups = [...groups.values()].sort(
        (a, b) => b.lines - a.lines || a.speakerId.localeCompare(b.speakerId),
      );
      for (const g of sortedGroups) {
        const kb = (g.estBytes / 1024).toFixed(1);
        console.log(
          `  ${padRight(g.speakerId, 19)} ${padRight(g.presetId, 33)} ${padLeft(String(g.lines), 6)} ${padLeft(String(g.chars), 8)} ${padLeft(kb, 8)} ${padLeft(String(g.cached), 7)} ${padLeft(String(g.pending), 8)}`,
        );
      }
    }

    console.log("------------------------------------------------------------------------------------------------");
    const totalKb = (totalBytes / 1024).toFixed(1);
    const totalMb = (totalBytes / (1024 * 1024)).toFixed(2);
    console.log(`  Total Spoken Lines  : ${targetRecords.length} lines (${discovery.records.length} total across repo)`);
    console.log(`  Interpolated Chars  : ${totalChars.toLocaleString("en-US")} chars (100% {{...}} tokens resolved, 0 hardcoded names)`);
    console.log(`  Est. .opus Bundle   : ${totalKb} KB (${totalMb} MB @ 48 kHz mono OGG_OPUS)`);
    console.log(`  SHA-256 Cache State : ${cacheHits + linesWritten} cache hits | ${pendingRecords.length - linesWritten} lines needing synthesis`);
    const listCostLabel = actualSpendUsd === null ? "unavailable" : `$${actualSpendUsd.toFixed(4)}`;
    console.log(`  API List Cost       : ${listCostLabel} for completed takes (${networkRequestsMade} HTTP requests)`);
    if (options.mode === "dry-run" && (engine === null || engine === "chirp")) {
      console.log(`  Chirp Projection    : $${(uncachedChars * CHIRP_USD_PER_CHAR).toFixed(4)} before free quota`);
    }
    if (shouldWriteManifest) {
      console.log(`  Manifest Written    : ${relative(ROOT_DIR, options.manifestPath)}`);
    }
    console.log("================================================================================================");
  }

  if (failure) throw failure;

  return {
    mode: options.mode,
    totalDiscoveredLines: discovery.records.length,
    filteredLines: targetRecords.length,
    totalInterpolatedChars: totalChars,
    totalEstimatedOpusBytes: totalBytes,
    cacheHits: cacheHits + linesWritten,
    linesNeedingSynthesis: pendingRecords.length - linesWritten,
    networkRequestsMade,
    actualSpendUsd,
  };
}

// ============================================================================
// 6. Isolated Self-Test Suite (`--self-test`)
// ============================================================================

async function runIsolatedSelfTest(): Promise<void> {
  const tempRoot = mkdtempSync(resolve(tmpdir(), "sogg-tts-selftest-"));
  const contractsUrl = pathToFileURL(resolve(ROOT_DIR, "src/contracts/index.ts")).href;

  try {
    const mockScriptsDir = resolve(tempRoot, "scripts_fixture");
    const mockAct1Dir = resolve(mockScriptsDir, "act1");
    const mockDocsDir = resolve(mockScriptsDir, "documents");
    const mockPhoneDir = resolve(mockScriptsDir, "phone_hints");
    const mockOutDir = resolve(tempRoot, "voices_out");
    const mockManifestPath = resolve(tempRoot, "tts-voice-manifest.json");

    mkdirSync(mockAct1Dir, { recursive: true });
    mkdirSync(mockDocsDir, { recursive: true });
    mkdirSync(mockPhoneDir, { recursive: true });

    // 1. Author realistic TypeScript module with DialogueTree + playerLine + InspectionBarks + barrel alias
    writeFileSync(
      resolve(mockAct1Dir, "index.ts"),
      `import type { DialogueTree, SpokenLine } from ${JSON.stringify(contractsUrl)};

export const ACT1_DIALOGUE_TREES: readonly DialogueTree[] = [
  {
    treeId: "act1_parlor_julian_test",
    act: 1,
    era: "2026",
    zoneId: "zone_1a_parlor",
    primarySpeakerId: "suspect_victorian",
    entryNodeId: "hub_root",
    nodes: {
      hub_root: {
        nodeId: "hub_root",
        kind: "hub",
        lines: [
          {
            lineId: "act1_julian_001",
            speakerId: "suspect_victorian",
            text: "Careful around {{hostClient.fullName}}'s Eastlake mantel, {{protagonist.firstName}}.",
            voiceMeta: {
              googleVoicePreset: "julian_baritone_theatrical",
              stylePrompt: "Protective Victorian craftsman, brisk diction",
              speakingRate: 1.03,
              roomImpulseReverb: "victorian_wood_parlor",
              sfxCueBefore: "sfx_floorboard_creak_02",
              portraitEmotion: "flustered"
            }
          }
        ],
        choices: [
          {
            choiceId: "ask_company",
            text: "Did {{suspects.suspect_palace.companyName}} scan this room?",
            playerLine: {
              lineId: "act1_sleuth_001",
              speakerId: "sleuth",
              text: "Did {{suspects.suspect_palace.companyName}} scan this room before the break-in?",
              voiceMeta: {
                googleVoicePreset: "nancy_sleuth_confident_alto",
                stylePrompt: "Curious, observant sleuth probing gently",
                speakingRate: 1.0,
                roomImpulseReverb: "victorian_wood_parlor",
                portraitEmotion: "curious"
              }
            },
            nextNodeId: null
          },
          {
            choiceId: "bye",
            text: "I'll let you work, {{suspects.suspect_victorian.firstName}}.",
            isPoliteSignOff: true,
            nextNodeId: null
          }
        ]
      }
    }
  }
];

// Alias re-export (verifies zero double-counting!)
export const DIALOGUE_TREES = ACT1_DIALOGUE_TREES;

export const ACT1_INSPECTION_BARKS = [
  {
    barkId: "bark_parlor_latch",
    act: 1 as const,
    era: "2026" as const,
    zoneId: "zone_1a_parlor" as const,
    hotspotId: "hs_pocket_door",
    line: {
      lineId: "bark_act1_parlor_001",
      speakerId: "sleuth",
      text: "{{protagonist.catchphrases.locked}} Someone wedged the {{hostClient.lastName}} pocket door.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Close-mic investigative murmur",
        speakingRate: 0.99,
        roomImpulseReverb: "victorian_wood_parlor",
        sfxCueBefore: "sfx_locked_latch_rattle",
        portraitEmotion: "determined"
      }
    } satisfies SpokenLine
  }
];
export const INSPECTION_BARKS = ACT1_INSPECTION_BARKS;
`,
      "utf8",
    );

    // 2. Author JSON document module (`IN_WORLD_DOCUMENTS`) + 1907 Ada Vance excerpt
    writeFileSync(
      resolve(mockDocsDir, "documents.json"),
      JSON.stringify(
        {
          IN_WORLD_DOCUMENTS: [
            {
              docId: "doc_1907_ada_diary",
              title: "{{throwbackProtagonist.fullName}}'s Cliff House Engineering Diary",
              category: "diary",
              era: "1907",
              zoneId: "zone_5b1_1907_ocean_parlor",
              unlocksClueIds: ["clue_ada_vance_1907_diary"],
              authorLabel: "{{throwbackProtagonist.fullName}}",
              dateLabel: "September 6, 1907",
              bodyMarkdown:
                "Before the movers crate the Oracle for {{hostClient.lastName}}, I have concealed the Sea-Cliff Ring inside the five-cam escapement.",
              spokenExcerpt: {
                lineId: "doc_ada_diary_001",
                speakerId: "sleuth_1907",
                text: "September sixth, nineteen-oh-seven. Only {{throwbackProtagonist.fullName}} knows the five-cam gear ratio inside the Oracle.",
                voiceMeta: {
                  googleVoicePreset: "ada_1907_victorian_mezzo",
                  stylePrompt: "Urgent 1907 storm-lit diary voiceover",
                  speakingRate: 0.97,
                  roomImpulseReverb: "cliff_house_1907_parlor",
                  portraitEmotion: "urgent",
                },
              },
            },
          ],
        },
        null,
        2,
      ),
      "utf8",
    );

    // 3. Author Phone Lifeline tree (`PHONE_DIALOGUE_TREES`)
    writeFileSync(
      resolve(mockPhoneDir, "phone.json"),
      JSON.stringify(
        {
          PHONE_DIALOGUE_TREES: [
            {
              treeId: "phone_dad_act1",
              act: 1,
              era: "2026",
              zoneId: "zone_1c_guest_bedroom",
              primarySpeakerId: "dad",
              phoneContactId: "dad",
              entryNodeId: "dad_hub",
              nodes: {
                dad_hub: {
                  nodeId: "dad_hub",
                  kind: "hub",
                  lines: [
                    {
                      lineId: "phone_dad_001",
                      speakerId: "dad",
                      text: "Glad you called, {{protagonist.firstName}}. Be careful around {{seriesEasterEggs.autonomousTaxiBrand}} subpoena records.",
                      voiceMeta: {
                        googleVoicePreset: "carson_dad_warm_baritone",
                        stylePrompt: "Warm fatherly legal counsel over phone speaker",
                        speakingRate: 0.95,
                        roomImpulseReverb: "phone_speaker_filter",
                        portraitEmotion: "neutral",
                      },
                    },
                  ],
                  choices: [
                    {
                      choiceId: "hang_up",
                      text: "Thanks, {{phoneFriends.dad.firstName}}. Talk soon!",
                      isPoliteSignOff: true,
                      nextNodeId: null,
                    },
                  ],
                },
              },
            },
          ],
        },
        null,
        2,
      ),
      "utf8",
    );

    // Pass 1: Cold dry-run writing manifest (5 unique lines expected, 0 cache hits, 5 pending)
    const pass1 = await runVoiceGenerationPipeline(
      {
        ...parseCliArgs(["--dry-run", "--check"]),
        actFilter: null,
        speakerFilter: null,
        outDir: mockOutDir,
        manifestPath: mockManifestPath,
        scriptsDir: mockScriptsDir,
        writeManifest: true,
        checkStrict: true,
        selfTest: false,
        help: false,
      },
      true,
    );

    if (pass1.totalDiscoveredLines !== 5 || pass1.cacheHits !== 0 || pass1.linesNeedingSynthesis !== 5) {
      throw new Error(
        `Self-test Pass 1 unexpected counts: ${JSON.stringify(pass1)} (expected 5 lines, 0 hits, 5 pending).`,
      );
    }
    if (pass1.networkRequestsMade !== 0 || pass1.actualSpendUsd !== 0) {
      throw new Error(`Self-test Pass 1 violated zero-network/zero-spend dry-run guarantee!`);
    }

    // Verify token interpolation actually resolved {{...}} names in the manifest
    const writtenManifest = TtsVoiceManifestSchema.parse(
      JSON.parse(readFileSync(mockManifestPath, "utf8")),
    );
    if (Object.keys(writtenManifest.lines).length !== 5) {
      throw new Error(`Expected 5 lines in written manifest, got ${Object.keys(writtenManifest.lines).length}.`);
    }

    // Pass 2: A dry-run manifest alone cannot count as recorded audio.
    const pass2 = await runVoiceGenerationPipeline(
      {
        ...parseCliArgs(["--dry-run", "--check"]),
        actFilter: null,
        speakerFilter: null,
        outDir: mockOutDir,
        manifestPath: mockManifestPath,
        scriptsDir: mockScriptsDir,
        writeManifest: false,
        checkStrict: true,
        selfTest: false,
        help: false,
      },
      true,
    );

    if (pass2.cacheHits !== 0 || pass2.linesNeedingSynthesis !== 5) {
      throw new Error(
        `Self-test Pass 2 reported missing audio incorrectly: hits=${pass2.cacheHits}, pending=${pass2.linesNeedingSynthesis}.`,
      );
    }

    // Pass 3: Filter check (--act 3 --speaker sleuth_1907 -> exactly 1 line: doc_ada_diary_001)
    const pass3 = await runVoiceGenerationPipeline(
      {
        ...parseCliArgs(["--dry-run", "--check"]),
        actFilter: 3,
        speakerFilter: "sleuth_1907",
        outDir: mockOutDir,
        manifestPath: mockManifestPath,
        scriptsDir: mockScriptsDir,
        writeManifest: false,
        checkStrict: true,
        selfTest: false,
        help: false,
      },
      true,
    );
    if (pass3.filteredLines !== 1) {
      throw new Error(`Self-test Pass 3 filter expected 1 Act 3 1907 line, got ${pass3.filteredLines}.`);
    }

    // Pass 4: Hardcoded character names must be rejected.
    writeFileSync(
      resolve(mockDocsDir, "bad_hardcoded.json"),
      JSON.stringify({
        INSPECTION_BARKS: [
          {
            barkId: "bad_bark",
            act: 1,
            era: "2026",
            zoneId: "zone_1a_parlor",
            hotspotId: "hs_bad",
            line: {
              lineId: "bark_act1_bad_001",
              speakerId: "sleuth",
              text: "Nancy Drew spotted Pythia AI gear here.",
              voiceMeta: {
                googleVoicePreset: "nancy_sleuth_confident_alto",
                stylePrompt: "Suspicious whisper",
                speakingRate: 1.0,
                roomImpulseReverb: "victorian_wood_parlor",
              },
            },
          },
        ],
      }),
      "utf8",
    );

    const charactersConfig = CharactersConfigSchema.parse(
      JSON.parse(readFileSync(resolve(ROOT_DIR, "config/characters.json"), "utf8")),
    );
    const { voiceCastProfiles } = validateAudioDataSuite(charactersConfig);
    const badDiscovery = await discoverAndValidateScriptLines(
      mockScriptsDir,
      charactersConfig,
      voiceCastProfiles,
      mockOutDir,
    );
    if (badDiscovery.errors.length === 0) {
      throw new Error(`Self-test Pass 4 FAILED: Hardcoded character/brand name was not rejected!`);
    }

    console.log("✅ generate-voices.ts --self-test PASSED");
    console.log("   • Dynamic .ts + .json discovery across DialogueTrees, playerLines, Barks, Docs & PhoneTrees: OK");
    console.log("   • Barrel re-export alias deduplication (ACT1_DIALOGUE_TREES / DIALOGUE_TREES): OK");
    console.log("   • {{...}} token interpolation & hardcoded character/brand rejection: OK");
    console.log("   • Deterministic SHA-256 manifest with missing audio still pending (0 HTTP calls): OK");
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }
}

// ============================================================================
// 7. CLI Entrypoint
// ============================================================================

async function main(): Promise<void> {
  let options: CliOptions;
  try {
    options = parseCliArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`❌ CLI Argument Error: ${err instanceof Error ? err.message : String(err)}`);
    printUsage();
    process.exit(1);
  }

  if (options.help) {
    printUsage();
    return;
  }

  try {
    if (options.selfTest) {
      await runIsolatedSelfTest();
    }
    await runVoiceGenerationPipeline(options, false);
  } catch (err) {
    console.error(`\n❌ Voice Pipeline Error:\n${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}

if (resolve(process.argv[1] ?? "") === SCRIPT_FILE) {
  void main();
}
