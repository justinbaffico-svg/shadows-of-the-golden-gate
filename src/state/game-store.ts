import { CINEMATICS, STORYBOARD_IDS, STORYBOARD_TRIGGERS, getCinematic, getCinematicForNode } from "../data/cinematics/index.js";
import type { CinematicDefinition } from "../contracts/cinematics.js";
import { cinematicBeats, type CinematicPlayback } from "../cinematics/timeline.js";
import { settingsStore } from "./settings.js";
import { hudVisibilityStore } from "./hud-visibility.js";
import { PLAYTEST_CASES, buildPlaytestProgress } from "./playtest-cases.js";
import { createStore, type StoreApi } from "zustand/vanilla";
import type { SoundCueId } from "../contracts/audio.js";
import type { PhoneFriendContactId } from "../contracts/characters.js";
import { CANONICAL_CLUES } from "../contracts/clues.js";
import type { SpokenLine } from "../contracts/dialogue.js";
import type { GraphicsQualityId, GraphicsTierId } from "../contracts/graphics.js";
import { CANONICAL_ITEMS, type ItemId } from "../contracts/items.js";
import {
  CANONICAL_PUZZLES,
  type InputModality,
  type PuzzleId,
  type SleuthMode,
} from "../contracts/puzzles.js";
import { CANONICAL_ZONES, type EraId, type ZoneId } from "../contracts/zones.js";
import type { HotspotAnchor3D } from "../scenes/types.js";
import {
  getDialogueTree,
  getDocument,
  getInspectionBark,
  secondChanceGagTree,
  selectPhoneTree,
} from "./catalog.js";
import {
  abortDialogue,
  advanceDialogue,
  chooseDialogueOption,
  resumeDialogueAfterPuzzle,
  startDialogue,
  startDialogueAtNode,
  type DialogueSession,
  type DialogueSource,
  type DialogueStep,
} from "./dialogue-runner.js";
import { WAYFARER_CURB_HOTSPOT_ID, isHotspotEligible, isRereadableClue } from "./hotspots.js";
import { combineItems, visibleInventory, type CombineResult } from "./items.js";
import {
  addPlaySeconds,
  applyEffect,
  canAttemptPuzzle,
  canEnterZone,
  canGrantItemFromWorld,
  canUnlockClueFromWorld,
  canUseAlarmClock,
  createInitialProgress,
  enterZone,
  enterZoneAcrossEra,
  grantItem,
  isCaseClosed,
  learnClueFromDocument,
  markDocumentRead,
  reconcileProgress,
  revealHintTier,
  setDayNight,
  conditionMet,
  streetExitLock,
  setFlags,
  solvePuzzle,
  unlockClue,
  activeIsolationRegion,
  type ProgressEvent,
  type ProgressState,
  type ProgressUpdate,
} from "./progression.js";
import {
  latestSave,
  listSaves,
  parseSave,
  SAVE_SLOT_IDS,
  type SavePayload,
  writeSave,
  type SaveSlotId,
  type SaveStorage,
  type SaveSummary,
} from "./save.js";
import { createDefaultCheckpointSource, readCheckpoints, type Checkpoint, type CheckpointSource } from "./checkpoints.js";
import { chooseSaveConflict, copyDestinations } from "./save-conflict.js";
import { createDefaultSaveStorage } from "./save-disk-storage.js";
import { exportSaves, importSaves, SaveImportError, type ImportResult } from "./save-transfer.js";
import {
  createSecondChanceSnapshot,
  hazardFromEvents,
  isHazardousPuzzle,
  rewindToSnapshot,
  type HazardSource,
  type SecondChanceSnapshot,
} from "./second-chance.js";
import { ALARM_CLOCK_READY_BARK_ID, STORY_INDEX, type StoryDagIndex } from "./story-data.js";
import { streetExitTransitMode, TRANSIT_LOCK_TEXT } from "./transit.js";
import { useStoreSelector } from "./use-store.js";
import { nodeRefusal, puzzleRefusal } from "./refusals.js";
import { namePrimeSuspect, shouldInviteTheory } from "./theory.js";
import type { SuspectId } from "../contracts/characters.js";
import { evidenceFor, type EvidenceId } from "../data/examine/evidence.js";
import { FORT_STORY_DOORS, MAGAZINE_TRAP_CAMERA_NODE, MAGAZINE_TRAPPED } from "../data/finds/fort-point.js";
import { storyShutDoorStore } from "../levels/runtime/level-driver.js";
import type { ExamineSubject } from "../data/examine/types.js";

/**
 * The Zustand detective store: one serializable source of truth for story progress plus the
 * transient HUD state layered on top of it. All story rules live in the pure modules beside
 * this file; the store only sequences them and talks to the registered services.
 */

export type GamePhase = "title" | "playing";
export type HudPanel = "inventory" | "notebook" | "phone" | "map" | "settings";
/** `objective` is a lead just finished; `lead` is one the player should go and follow. */
export type ToastTone = "item" | "clue" | "objective" | "lead" | "info" | "locked";

export interface Toast {
  readonly id: number;
  readonly tone: ToastTone;
  /** Token-bearing text; resolved against `config/characters.json` when rendered. */
  readonly text: string;
  /** Optional dedupe key: a new toast with the same key replaces any active one. */
  readonly key?: string;
}

export interface WorldTransition {
  readonly id: number;
  /** `stereoscope` is the 1907 flashback dissolve; `transit` a cross-city ride; `walk` a door. */
  readonly kind: "walk" | "transit" | "stereoscope";
  readonly fromZoneId: ZoneId;
  readonly toZoneId: ZoneId;
  readonly toEra: EraId;
}

export interface ActivePuzzle {
  readonly puzzleId: PuzzleId;
  readonly sessionId: number;
  /** Re-playing an already solved repeatable chore: no story effects on completion. */
  readonly replay: boolean;
}

export interface ActiveBark {
  readonly token: number;
  readonly barkId: string;
  readonly line: SpokenLine;
}

export interface SecondChanceFailure {
  readonly hazard: HazardSource;
  readonly reason: string;
  readonly gagTreeId?: string;
}

/** Live engine status mirrored into the store by the R3F glue so the HUD never imports it. */
export interface EngineStatus {
  readonly navMode: "classic" | "free";
  readonly rigState: "classic" | "free" | "transition" | "inspect";
  readonly inputModality: InputModality;
  readonly focusedHotspotId: string | null;
  readonly freeRoamAvailable: boolean;
  readonly graphicsTier: GraphicsTierId;
  readonly graphicsQuality?: GraphicsQualityId;
  readonly fps: number;
  readonly trianglesPerSecond: number;
  /** Monotonic counter; the glue pulses eligible hotspots whenever it changes. */
  readonly shimmerPulse: number;
  /** Classic mode: which facing-relative steps the current camera node offers. */
  readonly availableSteps: readonly EngineStepDirection[];
  /** Mobile free-roam: the floating left walk stick, in CSS px, while a thumb is down. */
  readonly touchStick: EngineTouchStick | null;
  /** Human-readable reason free-roam / a glide was refused, for the settings diagnostics. */
  readonly navDiagnostics: readonly string[];
}

export type EngineStepDirection = "forward" | "back" | "left" | "right";

export interface EngineTouchStick {
  readonly originX: number;
  readonly originY: number;
  readonly x: number;
  readonly y: number;
}

export interface NavBridge {
  snapshot(): unknown;
  restore(snapshot: unknown): void;
  handoff?(zoneId: ZoneId, cameraNode: string, mode: "classic" | "free"): void;
}

export interface GameServices {
  storage: SaveStorage;
  playtestStorage: SaveStorage;
  /** Read-only save files to jump into (desktop `saves/checkpoints/`). */
  checkpoints?: CheckpointSource;
  nav?: NavBridge;
  chooseSaveConflict?: typeof chooseSaveConflict;
  playCue?: (cueId: SoundCueId) => void;
  rumble?: (pattern: string) => void;
  /** Feeds a HUD button press into the engine's input layer as a `GameAction`. */
  sendAction?: (action: string) => void;
  now?: () => Date;
}

export type InteractionOutcome =
  | "clue"
  | "exhibit"
  | "item"
  | "puzzle"
  | "dialogue"
  | "bark"
  | "travel"
  | "blocked"
  | "ignored";

export interface GameState {
  readonly phase: GamePhase;
  readonly saveProfile: "case" | "playtest";
  readonly playtestSaves: readonly SaveSummary[];
  readonly checkpoints: readonly Checkpoint[];
  readonly cinematic: CinematicPlayback | null;
  readonly seenCinematics: readonly string[];
  startCinematic(definition: CinematicDefinition): void;
  advanceCinematicBeat(token: number, beatIndex: number): void;
  setCinematicShot(token: number, shotIndex: number): void;
  skipCinematic(expectedToken?: number): void;
  finishCinematic(): void;
  readonly progress: ProgressState;
  readonly dialogue: DialogueSession | null;
  readonly bark: ActiveBark | null;
  readonly activePuzzle: ActivePuzzle | null;
  readonly secondChance: SecondChanceSnapshot | null;
  readonly secondChanceFailure: SecondChanceFailure | null;
  readonly panel: HudPanel | null;
  readonly activeDocumentId: string | null;
  /** The item or document on the Examine overlay (docs/12 section 1.6). Never saved. */
  readonly examineSubject: ExamineSubject | { readonly kind: "evidence"; readonly id: EvidenceId } | null;
  readonly selectedItemId: ItemId | null;
  readonly alarmClockOpen: boolean;
  readonly transition: WorldTransition | null;
  readonly toasts: readonly Toast[];
  readonly saves: readonly SaveSummary[];
  readonly engine: EngineStatus;

  // Case lifecycle
  /** `navMode` is the movement choice from the new-case step; it also becomes the saved preference. */
  newCase(sleuthMode: SleuthMode, navMode?: "classic" | "free"): void;
  continueCase(): boolean;
  loadSlot(slotId: SaveSlotId): boolean;
  loadPlaytest(caseId: string, mode: SleuthMode, navMode?: "classic" | "free"): boolean;
  continuePlaytest(): boolean;
  /** Re-read the checkpoints folder (files may be installed while the game is open). */
  refreshCheckpoints(): void;
  /** Start a test session (playtest profile) from a checkpoint file. */
  loadCheckpoint(fileName: string): boolean;
  /** `label` is the case note; omit it to keep the slot's current note, "" clears it. */
  saveSlot(slotId: SaveSlotId, label?: string): void;
  deleteSlot(slotId: SaveSlotId): void;
  /** JSON backup of every filled slot in the active profile. */
  exportSaves(): string;
  /** Restore slots from a backup made by `exportSaves`; nothing is written if any part is invalid. */
  importSaves(json: string): ImportResult;
  refreshSaves(): void;
  returnToTitle(): void;

  // World
  interactHotspot(hotspot: HotspotAnchor3D): InteractionOutcome;
  /**
   * `seamless` (Phase 2 levels): a zone change inside one continuous level. No fade overlay,
   * no transit vignette and no blocked toast on refusal; story rules and autosave still apply.
   */
  travelTo(zoneId: ZoneId, transitMode?: string, options?: { readonly seamless?: boolean }): boolean;
  /** The existing locked-latch feedback for a refused transition (level doors). */
  reportBlockedTransition(zoneId: ZoneId): void;
  finishTransition(): void;
  /** Day/night shift from the Zone 1C alarm clock or the phone; lighting changes in place. */
  shiftDayNight(timeOfDay: "day" | "night"): void;
  closeAlarmClock(): void;

  // Dialogue & barks
  startDialogueTree(treeId: string, source: DialogueSource): boolean;
  callContact(contactId: PhoneFriendContactId): boolean;
  advanceDialogueLine(): void;
  chooseDialogue(choiceId: string): void;
  /** Fast-forward to the next choice point (or the end) without losing scripted effects. */
  skipDialogue(): void;
  leaveDialogue(): void;
  playBark(barkId: string): boolean;
  dismissBark(): void;

  // Puzzles & Second Chance
  openPuzzle(puzzleId: PuzzleId): boolean;
  completeActivePuzzle(): void;
  failActivePuzzle(): void;
  closeActivePuzzle(): void;
  triggerSecondChance(gagTreeId?: string): boolean;
  rewindSecondChance(): boolean;

  // HUD
  openPanel(panel: HudPanel): void;
  closePanel(): void;
  togglePanel(panel: HudPanel): void;
  selectItem(itemId: ItemId | null): void;
  cycleSelectedItem(direction: -1 | 1): void;
  combineInventoryItems(first: ItemId, second: ItemId): CombineResult;
  openDocument(docId: string): boolean;
  closeDocument(): void;
  openExamine(subject: NonNullable<GameState["examineSubject"]>): void;
  closeExamine(): void;
  requestHint(chainId: string): 0 | 1 | 2 | 3;
  /** Write a prime suspect in the Notebook; ignored once the story has proved who did it. */
  namePrimeSuspect(suspectId: SuspectId): void;
  pushToast(tone: ToastTone, text: string, options?: { readonly key?: string }): void;
  dismissToast(id: number): void;
  requestShimmer(): void;

  // Engine bridge
  reportEngine(patch: Partial<EngineStatus>): void;
  tickPlayTime(seconds: number): void;
}

export interface GameStoreOptions {
  readonly services?: Partial<GameServices>;
  readonly index?: StoryDagIndex;
}

export interface GameStore extends StoreApi<GameState> {
  readonly services: GameServices;
}

const OPENING_TREE_ID = "act1_opening_case_desk_and_arrival";
const ASSAY_PUZZLE = "puzzle_13_assay_balance_triad_vault";
const TREASURY_REVEAL = { treeId: "tree_act5_citadel_vault_showdown", nodeId: "treasury_opened_and_culprits_arrested" };
/**
 * A first solve at a world fixture plays the same node its conversation would resume into.
 */
const SOLVE_FOLLOW_UPS: Readonly<Partial<Record<PuzzleId, { readonly treeId: string; readonly nodeId: string }>>> = {
  puzzle_05_keynote_rgb_searchlight: { treeId: "tree_act4_vip_pavilion_terminal_snoop", nodeId: "searchlight_rehearsal_trigger" },
  puzzle_12_whispering_rotunda_resonance: { treeId: "tree_act4_whispering_rotunda_and_drone_escape", nodeId: "sub_plinth_urn_reveal" },
  [ASSAY_PUZZLE]: TREASURY_REVEAL,
};
/** `${treeId}/${nodeId}` of a saved conversation node that now lives in another tree (same node id). */
const MOVED_DIALOGUE_NODES: Readonly<Record<string, string>> = {
  "tree_act4_presidio_bunker_snoop/bunker_discovery_reveal": "tree_act4_presidio_bunker_discovery",
  "act2_fort_point_powder_magazine_ambush/magazine_escaped_deduction": "act2_fort_point_magazine_dropbar_scuffs",
};

/** The Fort Point powder magazine: the zone the trap holds the sleuth in. */
const MAGAZINE_ZONE: ZoneId = "zone_4b_powder_magazine";

/** Level doors the story holds shut for this progress (the magazine grate while the trap holds). */
export function storyShutDoors(progress: ProgressState): readonly string[] {
  return Object.entries(FORT_STORY_DOORS)
    .filter(([, condition]) => conditionMet(progress, condition))
    .map(([doorId]) => doorId);
}

/** Tell the level drivers which doors the story holds shut (only when the set changes). */
function publishStoryDoors(progress: ProgressState): void {
  const doorIds = storyShutDoors(progress);
  const current = storyShutDoorStore.getState().doorIds;
  if (current.length === doorIds.length && current.every((id, i) => id === doorIds[i])) return;
  storyShutDoorStore.setState({ doorIds });
}
const MAX_TOASTS = 4;

const INITIAL_ENGINE: EngineStatus = {
  navMode: "classic",
  rigState: "classic",
  inputModality: "mouse_keyboard",
  focusedHotspotId: null,
  freeRoamAvailable: true,
  graphicsTier: "laptop",
  graphicsQuality: "laptop",
  fps: 0,
  trianglesPerSecond: 0,
  shimmerPulse: 0,
  availableSteps: [],
  touchStick: null,
  navDiagnostics: [],
};

/** Where the sleuth ends up if the era / clock / isolation rules no longer allow the zone. */
function fallbackZone(progress: ProgressState, index: StoryDagIndex): ZoneId {
  const check = canEnterZone(progress, progress.zoneId, index);
  if (check.ok) return progress.zoneId;
  if (check.reason === "isolation") {
    const regionId = activeIsolationRegion(progress, index);
    const region = index.dag.isolationRegions.find((r) => r.regionId === regionId);
    return region?.allowedZoneIds[0] ?? progress.zoneId;
  }
  if (check.reason === "era") {
    // The stereoscope links the sea cave (2026) and the Cliff House ocean parlor (1907).
    const here = CANONICAL_ZONES[progress.zoneId];
    for (const zone of Object.values(CANONICAL_ZONES)) {
      if (zone.landmarkId !== here.landmarkId) continue;
      for (const link of zone.transitLinks) {
        const target = CANONICAL_ZONES[link.targetZoneId];
        if (link.mode === "stereoscope_1907_flashback" && target.era === progress.era) {
          return target.zoneId;
        }
      }
    }
    return progress.era === "1907" ? "zone_5b1_1907_ocean_parlor" : "zone_5a3_basalt_sea_cave";
  }
  return index.dag.initialState.startZoneId;
}

export function createGameStore(options: GameStoreOptions = {}): GameStore {
  const index = options.index ?? STORY_INDEX;
  const services: GameServices = {
    storage: options.services?.storage ?? createDefaultSaveStorage(),
    playtestStorage: options.services?.playtestStorage ?? createDefaultSaveStorage("playtest"),
    checkpoints: createDefaultCheckpointSource(),
    ...options.services,
  };
  let counter = 0;
  let settlingDialogue = false;
  let pendingBridges: CinematicDefinition[] = [];
  /** Authored follow-up nodes a real puzzle solve plays once (see `SOLVE_FOLLOW_UPS`). */
  let pendingFollowUps: { readonly treeId: string; readonly nodeId: string }[] = [];
  /** Set for the duration of a seamless (same-level) zone commit: no fade transition. */
  let seamlessCommit = false;
  const nextId = () => (counter += 1);

  const store = createStore<GameState>((set, get) => {
    const storageFor = (profile = get().saveProfile) => profile === "playtest" ? services.playtestStorage : services.storage;
    const addToasts = (toasts: readonly Toast[], additions: readonly Omit<Toast, "id">[]) => {
      const keys = new Set(additions.map((toast) => toast.key).filter((key): key is string => Boolean(key)));
      const kept = keys.size > 0 ? toasts.filter((toast) => !toast.key || !keys.has(toast.key)) : toasts;
      return [...kept, ...additions.map((toast) => ({ ...toast, id: nextId() }))].slice(-MAX_TOASTS);
    };

    const toastsFor = (events: readonly ProgressEvent[]): Omit<Toast, "id">[] => {
      const out: Omit<Toast, "id">[] = [];
      for (const event of events) {
        if (event.kind === "item_granted") {
          out.push({ tone: "item", text: CANONICAL_ITEMS[event.itemId].displayName });
        } else if (event.kind === "clue_unlocked") {
          out.push({ tone: "clue", text: CANONICAL_CLUES[event.clueId].title });
        } else if (event.kind === "node_completed") {
          const node = index.nodesById.get(event.nodeId);
          if (node?.isMandatoryForCompletion) out.push({ tone: "objective", text: node.title });
        }
      }
      return out;
    };

    // Each tab remembers exactly what it loaded or wrote. Refreshing a slot
    // list must never authorize replacement of another tab's newer progress.
    const observed = new WeakMap<SaveStorage, Map<SaveSlotId, string | null>>();
    const versionsFor = (storage: SaveStorage) => {
      let slots = observed.get(storage);
      if (!slots) {
        slots = new Map(SAVE_SLOT_IDS.map(slot => [slot, storage.read(slot)]));
        observed.set(storage, slots);
      }
      return slots;
    };
    versionsFor(services.storage);
    versionsFor(services.playtestStorage);
    let session = 0;
    let autoSlot: SaveSlotId = "autosave";
    let conflictOpen = false;
    let leaving = false;

    const switchSession = (slot: SaveSlotId = "autosave") => {
      session++;
      autoSlot = slot;
      conflictOpen = false;
      leaving = false;
      hudVisibilityStore.getState().resetSession();
    };

    let warnedVolatile = false;
    const saveFailed = (owner: number) => {
      if (owner !== session) return;
      leaving = false;
      conflictOpen = false;
      get().pushToast("info", (typeof window !== "undefined" && window.sotggDesktop?.isDesktop === true)
        ? "Could not save this case. Check that the disk is not full, then try again."
        : "Could not save this case. Keep this tab open and try again.");
    };

    const resolveConflict = async (source: SaveSlotId) => {
      const owner = session;
      const { saveProfile: profile, panel } = get();
      conflictOpen = true;
      // Route the controller to menu focus while the native modal is open.
      if (!panel) set({ panel: "settings" });
      try {
        const offered = copyDestinations(storageFor(profile), source);
        const choose = services.chooseSaveConflict ?? chooseSaveConflict;
        const choice = await choose(source, offered);
        if (owner !== session) return;
        conflictOpen = false;
        if (!panel) set({ panel: null });
        if (choice === "reload") {
          if (!restoreSave(source, profile)) saveFailed(owner);
        } else if (choice === "cancel") {
          leaving = false;
        } else {
          const target = offered.find(candidate => candidate.slot === choice);
          if (target) saveCurrent(target.slot, true, { source, expected: target.expected });
        }
      } catch {
        if (owner === session && !panel) set({ panel: null });
        saveFailed(owner);
      }
    };

    const saveCurrent = (slot: SaveSlotId, manual = false, copyTo?: { source: SaveSlotId; expected: string | null }, label?: string) => {
      const state = get();
      if (state.phase !== "playing" || conflictOpen) return;
      const profile = state.saveProfile;
      const storage = storageFor(profile);
      const known = versionsFor(storage);
      const owner = session;
      const payload: SavePayload = {
        progress: state.progress,
        nav: services.nav?.snapshot() ?? null,
        secondChance: state.secondChance,
        seenCinematics: state.seenCinematics,
        secondChanceFailure: state.secondChanceFailure,
        dialogue: state.dialogue,
        ...(label !== undefined ? { label } : {}),
        ...(copyTo || autoSlot !== "autosave" ? { separateCopy: true } : {}),
      };
      // An exit may be queued behind earlier saves. Only this request has the
      // final snapshot and may complete the return to title.
      const exitAfterSave = leaving;
      const write = () => {
        if (owner !== session || conflictOpen) return;
        const record = writeSave(storage, slot, payload, services.now?.(), copyTo ? copyTo.expected : known.get(slot) ?? null);
        if (!record) {
          void resolveConflict(copyTo?.source ?? slot);
          return;
        }
        known.set(slot, JSON.stringify(record));
        if (copyTo) switchSession(slot);
        if (exitAfterSave) {
          finishReturnToTitle();
        } else if (manual) {
          get().refreshSaves();
          if (storage.durable?.(slot) === false) {
            get().pushToast("info", "Saved for this session only. Browser storage is blocked, so this case file will be lost when you close the game. Use Export backup to keep it.");
          } else get().pushToast("info", "Case file saved.");
        } else if (storage.durable?.(slot) === false && !warnedVolatile) {
          warnedVolatile = true;
          get().pushToast("info", "Browser storage is blocked, so autosaves will not persist after you close the game. Use Export backup to keep your progress.");
        }
      };
      try {
        if (storage.exclusive) void storage.exclusive(write).catch(() => saveFailed(owner));
        else write();
      } catch { saveFailed(owner); }
    };

    const autosave = () => {
      if (!get().cinematic) saveCurrent(autoSlot);
    };

    /**
     * Apply a progression update: arm / disarm Second Chance, keep the sleuth in a legal zone,
     * surface toasts and world transitions, and autosave on story beats.
     */
    const commit = (before: ProgressState, update: ProgressUpdate): void => {
      let progress = update.progress;
      const events = [...update.events];
      const state = get();

      const legalZone = fallbackZone(progress, index);
      if (legalZone !== progress.zoneId) {
        events.push({ kind: "zone_changed", from: progress.zoneId, to: legalZone });
        progress = { ...progress, zoneId: legalZone };
      }

      let secondChance = state.secondChance;
      const hazard = hazardFromEvents(events);
      if (hazard) {
        secondChance = createSecondChanceSnapshot(
          nextId(),
          hazard,
          before,
          services.nav?.snapshot() ?? null,
        );
      } else if (secondChance) {
        const armed = secondChance.hazard;
        const resolved = events.some(
          (event) =>
            (armed.kind === "puzzle" &&
              event.kind === "puzzle_solved" &&
              event.puzzleId === armed.puzzleId) ||
            (armed.kind !== "puzzle" &&
              event.kind === "flag_cleared" &&
              event.flagId === armed.flagId),
        );
        if (resolved) secondChance = null;
      }

      let transition = state.transition;
      if (progress.zoneId !== before.zoneId && !seamlessCommit) {
        const from = CANONICAL_ZONES[before.zoneId];
        const to = CANONICAL_ZONES[progress.zoneId];
        transition = {
          id: nextId(),
          kind:
            progress.era !== before.era
              ? "stereoscope"
              : from.landmarkId !== to.landmarkId
                ? "transit"
                : "walk",
          fromZoneId: before.zoneId,
          toZoneId: progress.zoneId,
          toEra: progress.era,
        };
        if (transition.kind === "stereoscope") {
          services.playCue?.("sfx_stereoscope_thunder_transition");
        }
      }

      const additions = toastsFor(events);
      if (shouldInviteTheory(before, progress)) {
        additions.push({ tone: "info", text: "Two suspects so far. Name your prime suspect in the Notebook, and change your mind any time." });
      }
      if (additions.some((toast) => toast.tone === "clue")) {
        services.playCue?.("sfx_notebook_pencil_jot");
      }
      set({
        progress,
        secondChance,
        transition,
        toasts: addToasts(state.toasts, additions),
        ...(progress.zoneId !== before.zoneId
          ? { bark: null, alarmClockOpen: false, engine: { ...state.engine, focusedHotspotId: null } }
          : {}),
      });
      // The grate slams with the sleuth inside: stand the sleuth in the magazine chamber, under the
      // vent, as its solid shuts (a click from the hall side must never trap anyone outside it).
      if (events.some((event) => event.kind === "flag_set" && event.flagId === "trapped_in_fort_point_magazine")
        && conditionMet(progress, MAGAZINE_TRAPPED) && progress.zoneId === MAGAZINE_ZONE) {
        services.nav?.handoff?.(MAGAZINE_ZONE, MAGAZINE_TRAP_CAMERA_NODE, get().engine.navMode);
      }

      for (const definition of CINEMATICS) {
        const trigger = definition.trigger;
        if (!trigger || get().seenCinematics.includes(definition.id) || pendingBridges.some(d => d.id === definition.id)) continue;
        const fired = trigger.kind === 'flag' ? events.some(e => e.kind === 'flag_set' && e.flagId === trigger.id)
          : trigger.kind === 'dag' ? events.some(e => e.kind === 'node_completed' && e.nodeId === trigger.id)
          : trigger.kind === 'act' ? events.some(e => e.kind === 'zone_changed') && progress.flags.some(flag => flag === trigger.id) : false;
        if (fired) pendingBridges.push(definition);
      }
      // C4-C8 also fire from the world hotspot that causes the same beat; the dialogue path
      // drops the queued copy when it reaches the node, and `seenCinematics` stops any repeat.
      for (const trigger of STORYBOARD_TRIGGERS) {
        if (get().seenCinematics.includes(trigger.id) || pendingBridges.some(d => d.id === trigger.id)) continue;
        const fired = events.some(e => trigger.kind === "puzzle_solved"
          ? e.kind === "puzzle_solved" && e.puzzleId === trigger.puzzleId
          : e.kind === "zone_changed" && e.to === trigger.zoneId && CANONICAL_ZONES[e.from].era === trigger.fromEra);
        const definition = fired ? getCinematic(trigger.id) : undefined;
        if (definition) pendingBridges.push(definition);
      }
      // A waiting conversation already owns the follow-up.
      for (const event of events) {
        if (event.kind !== "puzzle_solved") continue;
        const followUp = SOLVE_FOLLOW_UPS[event.puzzleId];
        const waiting = get().dialogue;
        if (!followUp || (waiting?.phase === "awaiting_puzzle" && waiting.awaitingPuzzleId === event.puzzleId)) continue;
        // C10 suppresses autosaves until the handoff. Keep the table solve if the game exits during it.
        if (event.puzzleId === ASSAY_PUZZLE) autosave();
        pendingFollowUps.push(followUp);
      }
      if (!settlingDialogue) {
        playPendingBridge();
        if (events.some(e => e.kind === 'node_completed' || e.kind === 'zone_changed')) autosave();
      }
    };

    const playPendingBridge = () => {
      if (get().cinematic || get().dialogue || get().activePuzzle) return;
      const next = pendingBridges.shift();
      if (!next) {
        const followUp = pendingFollowUps.shift();
        const tree = followUp ? getDialogueTree(followUp.treeId) : undefined;
        if (!followUp || !tree?.nodes[followUp.nodeId]) return;
        set({ bark: null, panel: null, activeDocumentId: null, examineSubject: null });
        settleDialogue(get().progress, startDialogueAtNode(get().progress, tree, followUp.nodeId, "world", index));
        return;
      }
      // A beat-triggered scene that is an authored dialogue node (C9 from the ring claim) runs
      // that node, so its voice, effects and handoff match the conversation.
      const authored = STORYBOARD_IDS.has(next.id) || (next.trigger?.kind === "dag" && !!next.treeId && !!next.startNodeId);
      if (!authored) { get().startCinematic(next); return; }
      if (get().seenCinematics.includes(next.id)) { playPendingBridge(); return; }
      // Reached from a hotspot: run the authored node so voice, effects and handoff match dialogue.
      const tree = next.treeId && next.startNodeId ? getDialogueTree(next.treeId) : undefined;
      if (!tree || !next.startNodeId) return;
      set({ bark: null, panel: null, activeDocumentId: null, examineSubject: null });
      settleDialogue(get().progress, startDialogueAtNode(get().progress, tree, next.startNodeId, "cinematic", index));
    };

    const blocked = (text: string): void => {
      services.playCue?.("sfx_locked_latch_rattle");
      services.rumble?.("brass_lock_click");
      set({ toasts: addToasts(get().toasts, [{ tone: "locked", text }]) });
    };

    /** Settle a dialogue step: commit progress, fire cues, then act on where the script went. */
    const settleDialogue = (before: ProgressState, step: DialogueStep): void => {
      for (const cue of step.cues) services.playCue?.(cue);
      settlingDialogue = true;
      commit(before, { progress: step.progress, events: step.events });
      settlingDialogue = false;
      const { session } = step;

      if (session.phase === "ended") {
        set({ dialogue: null });
        if (session.pendingZoneId) get().travelTo(session.pendingZoneId);
        if (session.treeId === OPENING_TREE_ID && session.completed && !get().cinematic) {
          services.nav?.handoff?.('zone_1a_parlor', 'parlor_center_rug', get().engine.navMode);
          get().pushToast('lead', 'Inspect the smashed display case.');
        }
        playPendingBridge();
        autosave();
        return;
      }
      if (session.phase === "awaiting_puzzle" && session.awaitingPuzzleId) {
        set({ dialogue: session });
        // A zone the puzzle itself opens stays closed until it is solved.
        if (session.pendingZoneId && get().progress.zoneId === session.pendingZoneId) get().travelTo(session.pendingZoneId);
        const bridgeIndex = pendingBridges.findIndex(definition => definition.id === 'B3');
        if (bridgeIndex >= 0 && !get().cinematic) {
          const bridge = pendingBridges.splice(bridgeIndex, 1)[0]!;
          get().startCinematic(bridge);
        } else if (!get().cinematic && !get().openPuzzle(session.awaitingPuzzleId)) set({ dialogue: null });
        return;
      }
      set({ dialogue: session });
      if (!get().cinematic && session.phase === 'lines') {
        const definition = getCinematicForNode(session.treeId, session.nodeId);
        if (definition && !(STORYBOARD_IDS.has(definition.id) && get().seenCinematics.includes(definition.id))) {
          pendingBridges = pendingBridges.filter(d => d.id !== definition.id);
          get().startCinematic(definition);
        }
      }
    };

    const restoreSave = (slotId: SaveSlotId, profile = get().saveProfile): boolean => {
      const raw = storageFor(profile).read(slotId);
      const record = parseSave(raw);
      if (!record) return false;
      versionsFor(storageFor(profile)).set(slotId, raw);
      switchSession(record.separateCopy ? slotId : "autosave");
      enterCase(profile, record);
      return true;
    };

    // A conversation saved mid-way resumes when its node still exists (or moved to another tree).
    const restoredDialogue = (saved: SavePayload["dialogue"]): DialogueSession | null => {
      if (!saved) return null;
      const session = { ...saved, treeId: MOVED_DIALOGUE_NODES[`${saved.treeId}/${saved.nodeId}`] ?? saved.treeId };
      const node = getDialogueTree(session.treeId)?.nodes[session.nodeId];
      if (!node) return null;
      // A node that has since lost its choices (a retired hub) cannot resume at them.
      if (session.phase === "choices" && !node.choices?.length) return null;
      if (session.pendingChoiceId && !node.choices?.some((choice) => choice.choiceId === session.pendingChoiceId)) return null;
      return session;
    };

    const enterCase = (profile: GameState["saveProfile"], record: SavePayload) => {
      pendingBridges = [];
      pendingFollowUps = [];
      // Re-reconcile so a save written by an older build still satisfies the current DAG.
      const { progress } = reconcileProgress(record.progress, index);
      set({
        phase: "playing",
        saveProfile: profile,
        saves: listSaves(storageFor(profile)),
        progress: { ...progress, zoneId: fallbackZone(progress, index) },
        secondChance: record.secondChance,
        secondChanceFailure: record.secondChanceFailure ?? null,
        dialogue: restoredDialogue(record.dialogue),
        cinematic: null,
        seenCinematics: record.seenCinematics ?? [],
        bark: null,
        activePuzzle: null,
        panel: null,
        activeDocumentId: null,
        examineSubject: null,
        selectedItemId: null,
        alarmClockOpen: false,
        transition: null,
        toasts: [],
      });
      const loaded = get().progress;
      if (conditionMet(loaded, MAGAZINE_TRAPPED) && loaded.zoneId === MAGAZINE_ZONE) {
        // Inside the barred magazine, whatever pose an older build saved (it may be on the hall side).
        const saved = record.nav as { readonly mode?: unknown } | null | undefined;
        const mode = saved?.mode === "free" || saved?.mode === "classic" ? saved.mode : get().engine.navMode;
        services.nav?.handoff?.(MAGAZINE_ZONE, MAGAZINE_TRAP_CAMERA_NODE, mode);
      } else if (record.nav !== null && record.nav !== undefined) services.nav?.restore(record.nav);
      const waiting = get().dialogue;
      // A solved vault save can predate the table follow-up or interrupt either route before C10
      // finishes. Resume the reveal without reopening the spent puzzle or applying its rewards again.
      if (loaded.solvedPuzzleIds.includes(ASSAY_PUZZLE) && !isCaseClosed(loaded, index)
        && !get().seenCinematics.includes("C10") && (!waiting || waiting.awaitingPuzzleId === ASSAY_PUZZLE)
        && !loaded.dialogueHistory.some(entry => entry.nodeId === TREASURY_REVEAL.nodeId)) {
        set({ dialogue: null });
        pendingFollowUps.push(TREASURY_REVEAL);
        playPendingBridge();
        return;
      }
      if (waiting?.phase === 'awaiting_puzzle' && waiting.awaitingPuzzleId) get().openPuzzle(waiting.awaitingPuzzleId);
    };

    const finishReturnToTitle = () => {
      switchSession();
      set({
        phase: "title",
        saveProfile: "case",
        playtestSaves: listSaves(services.playtestStorage),
        cinematic: null,
        dialogue: null,
        bark: null,
        activePuzzle: null,
        secondChanceFailure: null,
        panel: null,
        activeDocumentId: null,
        examineSubject: null,
        alarmClockOpen: false,
        transition: null,
        toasts: [],
        saves: listSaves(services.storage),
      });
    };

    return {
      phase: "title",
      saveProfile: "case",
      playtestSaves: listSaves(services.playtestStorage),
      checkpoints: readCheckpoints(services.checkpoints),
      cinematic: null,
      seenCinematics: [],
      progress: createInitialProgress("amateur", index),
      dialogue: null,
      bark: null,
      activePuzzle: null,
      secondChance: null,
      secondChanceFailure: null,
      panel: null,
      activeDocumentId: null,
      examineSubject: null,
      selectedItemId: null,
      alarmClockOpen: false,
      transition: null,
      toasts: [],
      saves: listSaves(services.storage),
      engine: INITIAL_ENGINE,

      startCinematic(definition) {
        if (get().cinematic || !definition.shots.length) return;
        const state = get();
        const shot = definition.shots[0]!;
        set({ cinematic: {definition, token: nextId(), beatIndex: 0, shotIndex: 0,
          visualZoneId: shot.kind === 'ENGINE' ? shot.zoneId : state.progress.zoneId,
          shotStartedAt: Date.now(), returnMode: state.engine.navMode}, panel: null, bark: null, transition: null, examineSubject: null });
      },
      setCinematicShot(token, shotIndex) {
        const current = get().cinematic;
        if (!current || current.token !== token || current.shotIndex === shotIndex) return;
        const shot = current.definition.shots[shotIndex];
        if (!shot) return;
        set({cinematic: {...current, shotIndex, shotStartedAt: Date.now(),
          visualZoneId: shot.kind === 'ENGINE' ? shot.zoneId : current.visualZoneId}});
      },
      advanceCinematicBeat(token, beatIndex) {
        const current = get().cinematic;
        if (!current || current.token !== token || current.beatIndex !== beatIndex) return;
        const beats = cinematicBeats(current.definition);
        const beat = beats[beatIndex];
        const session = get().dialogue;
        if (beat?.lineId && session) {
          const tree = getDialogueTree(session.treeId);
          const line = tree?.nodes[session.nodeId]?.lines[session.lineIndex];
          if (line?.lineId === beat.lineId) get().advanceDialogueLine();
        }
        const next = beats[beatIndex + 1];
        if (!next) { get().finishCinematic(); return; }
        const shotIndex = next.shotIndices[0]!;
        const shot = current.definition.shots[shotIndex]!;
        set({cinematic: {...current, beatIndex: beatIndex + 1, shotIndex,
          shotStartedAt: Date.now(), visualZoneId: shot.kind === 'ENGINE' ? shot.zoneId : current.visualZoneId}});
      },
      skipCinematic(expectedToken) {
        if (expectedToken !== undefined && get().cinematic?.token !== expectedToken) return;
        const token = get().cinematic?.token;
        for (let guard = 0; guard < 500; guard++) {
          const current = get().cinematic;
          if (!current || current.token !== token) break;
          get().advanceCinematicBeat(current.token, current.beatIndex);
        }
      },
      finishCinematic() {
        const current = get().cinematic;
        if (!current) return;
        const {definition} = current;
        const handoff = definition.handoff;
        set({cinematic: null, transition: null,
          seenCinematics: [...new Set([...get().seenCinematics, definition.id])]});
        if (handoff.zoneId && handoff.cameraNode) services.nav?.handoff?.(handoff.zoneId, handoff.cameraNode, current.returnMode);
        // The original runner has already committed all effects and followed its own next pointer.
        // An explicit next-tree handoff starts that tree normally, never duplicating node effects.
        if (!get().dialogue && handoff.mode === 'dialogue') {
          const tree = getDialogueTree(handoff.treeId ?? definition.treeId ?? '');
          if (tree && handoff.nodeId && tree.nodes[handoff.nodeId]) {
            settleDialogue(get().progress, startDialogue(get().progress, {...tree, entryNodeId:handoff.nodeId}, 'world', index));
          }
        }
        if (handoff.objective) get().pushToast('lead', handoff.objective);
        autosave();
        if (handoff.mode === 'title') get().returnToTitle();
        else {
          const waiting = get().dialogue;
          if (waiting?.phase === 'awaiting_puzzle' && waiting.awaitingPuzzleId) get().openPuzzle(waiting.awaitingPuzzleId);
          else playPendingBridge();
        }
      },
      newCase(sleuthMode, navMode) {
        switchSession();
        pendingBridges = [];
        pendingFollowUps = [];
        if (navMode) settingsStore.getState().update({ preferredNavMode: navMode });
        set({
          phase: "playing",
          saveProfile: "case",
          saves: listSaves(services.storage),
          cinematic: null,
          seenCinematics: [],
          progress: createInitialProgress(sleuthMode, index),
          dialogue: null,
          bark: null,
          activePuzzle: null,
          secondChance: null,
          secondChanceFailure: null,
          panel: null,
          activeDocumentId: null,
          examineSubject: null,
          selectedItemId: null,
          alarmClockOpen: false,
          transition: null,
          toasts: [],
        });
        // The opening cutscene remembers this as the mode to hand the player over in.
        if (navMode) get().reportEngine({ navMode });
        get().startDialogueTree(OPENING_TREE_ID, "cinematic");
        autosave();
      },

      continueCase() {
        const record = latestSave(services.storage);
        return record ? restoreSave(record.slotId, "case") : false;
      },

      loadSlot: (slotId) => restoreSave(slotId),

      loadPlaytest(caseId, mode, navMode = "free") {
        const checkpoint = PLAYTEST_CASES.find((candidate) => candidate.id === caseId);
        if (!checkpoint) return false;
        let progress: ProgressState;
        try {
          progress = buildPlaytestProgress(checkpoint, mode);
        } catch {
          get().pushToast("info", "This test case is unavailable in this build.");
          return false;
        }
        switchSession();
        enterCase("playtest", {
          progress, nav: null, secondChance: null, dialogue: null,
          seenCinematics: checkpoint.seenCinematics,
        });
        services.nav?.handoff?.(checkpoint.zoneId, checkpoint.cameraNode, navMode);
        autosave();
        get().refreshSaves();
        return true;
      },

      continuePlaytest() {
        const record = latestSave(services.playtestStorage);
        // Keep the shared test autosave accessible from the title. Separate
        // copies remain available in the in-game manual slot picker.
        if (record?.separateCopy && restoreSave("autosave", "playtest")) return true;
        return record ? restoreSave(record.slotId, "playtest") : false;
      },

      refreshCheckpoints: () => set({ checkpoints: readCheckpoints(services.checkpoints) }),

      loadCheckpoint(fileName) {
        get().refreshCheckpoints();
        const checkpoint = get().checkpoints.find((candidate) => candidate.fileName === fileName);
        if (!checkpoint) {
          get().pushToast("info", "That checkpoint file is missing or unreadable.");
          return false;
        }
        switchSession();
        enterCase("playtest", checkpoint.record);
        // A case with nothing done yet has not seen the opening, so play it as a new case would.
        if (!get().progress.completedNodeIds.length && !get().dialogue) {
          get().startDialogueTree(OPENING_TREE_ID, "cinematic");
        }
        autosave();
        get().refreshSaves();
        return true;
      },

      saveSlot: (slotId, label) => saveCurrent(slotId, true, undefined, label),

      deleteSlot(slotId) {
        const storage = storageFor();
        try {
          storage.remove(slotId);
        } catch {
          get().pushToast("info", "Could not delete that case file. Close any program using it and try again.");
          get().refreshSaves();
          return;
        }
        versionsFor(storage).set(slotId, null);
        get().refreshSaves();
      },

      exportSaves: () => exportSaves(storageFor(), services.now?.()),

      importSaves(json) {
        const storage = storageFor();
        const known = versionsFor(storage);
        let result: ImportResult;
        try {
          result = importSaves(storage, json, (slotId, raw) => known.set(slotId, raw));
        } catch (error) {
          // Re-read either way so the list shows what is really stored.
          get().refreshSaves();
          const rolledBack = !(error instanceof SaveImportError) || error.rolledBack;
          return {
            ok: false,
            error: rolledBack
              ? "Could not store the imported case files. Your existing case files were not changed."
              : "Could not store the imported case files, and some existing case files could not be put back. Check your slots before saving again.",
          };
        }
        get().refreshSaves();
        if (result.ok && result.slots.some(slotId => storage.durable?.(slotId) === false)) {
          return {
            ...result,
            warning: "Browser storage is blocked, so these case files will be lost when you close the game. Keep this backup file.",
          };
        }
        return result;
      },

      refreshSaves: () => set({ saves: listSaves(storageFor()), playtestSaves: listSaves(services.playtestStorage) }),

      returnToTitle() {
        if (get().cinematic) get().skipCinematic();
        if (get().phase === "playing") {
          leaving = true;
          autosave();
        } else finishReturnToTitle();
      },

      interactHotspot(hotspot) {
        const state = get();
        if (state.phase !== "playing" || state.cinematic || state.dialogue || state.activePuzzle || state.examineSubject) return "ignored";
        const { progress } = state;
        if (!isHotspotEligible(progress, hotspot)) return "ignored";
        if (hotspot.hotspotId === WAYFARER_CURB_HOTSPOT_ID && progress.inventory.includes("item_sf_clipper_transit_pass")) {
          get().openPanel("map");
          return "travel";
        }
        const { target } = hotspot;
        switch (target.kind) {
          case "exhibit":
            if (target.recordsFlag) commit(progress, applyEffect(progress, { setFlags: [target.recordsFlag] }, index));
            get().openExamine({ kind: "evidence", id: target.id });
            return "exhibit";
          case "clue": {
            const reread = isRereadableClue(progress, target.clueId, index) ? evidenceFor(target.clueId) : undefined;
            if (reread) {
              get().openExamine({ kind: "evidence", id: reread });
              return "exhibit";
            }
            const allowed = canUnlockClueFromWorld(progress, target.clueId, index);
            if (!allowed.allowed) {
              blocked(nodeRefusal(progress, allowed.blockingNode, index));
              return "blocked";
            }
            commit(progress, unlockClue(progress, target.clueId, index));
            const plate = evidenceFor(target.clueId);
            if (plate) get().openExamine({ kind: "evidence", id: plate });
            return "clue";
          }
          case "item": {
            const allowed = canGrantItemFromWorld(progress, target.itemId, index);
            if (!allowed.allowed) {
              blocked(nodeRefusal(progress, allowed.blockingNode, index));
              return "blocked";
            }
            commit(progress, grantItem(progress, target.itemId, index));
            const plate = evidenceFor(target.itemId);
            if (plate) get().openExamine({ kind: "evidence", id: plate });
            return "item";
          }
          case "puzzle":
            return get().openPuzzle(target.puzzleId) ? "puzzle" : "blocked";
          case "dialogue":
            return get().startDialogueTree(target.treeId, "world") ? "dialogue" : "ignored";
          case "bark":
            return get().playBark(target.barkId) ? "bark" : "ignored";
          case "transition": {
            // Travel is linear: a way out to a place with nothing to do stays shut, and says why.
            const lock = streetExitLock(progress, target.targetZoneId, index);
            if (lock) {
              blocked(TRANSIT_LOCK_TEXT[lock]);
              return "blocked";
            }
            // Walking out to another landmark is a ride: it gets the same travel beat as the map.
            return get().travelTo(target.targetZoneId, streetExitTransitMode(progress.zoneId, target.targetZoneId))
              ? "travel" : "blocked";
          }
        }
      },

      travelTo(zoneId, transitMode, options) {
        const { progress, phase } = get();
        if (phase !== "playing") return false;
        if (progress.zoneId === zoneId) return true;
        const seamless = options?.seamless === true;
        if (
          CANONICAL_ZONES[zoneId].landmarkId === "loc_7_alcatraz" &&
          CANONICAL_ZONES[progress.zoneId].landmarkId !== "loc_7_alcatraz" &&
          !progress.solvedPuzzleIds.includes("puzzle_24_midnight_bay_radar_navigation")
        ) {
          if (!seamless) blocked("{{protagonist.catchphrases.locked}}");
          return false;
        }
        const check = canEnterZone(progress, zoneId, index);
        // Crossing eras is the stereoscope flashback, which only its story beat can start.
        const update = check.ok
          ? enterZone(progress, zoneId, index)
          : check.reason === "era" && !seamless
            ? enterZoneAcrossEra(progress, zoneId, index)
            : null;
        if (!update) {
          if (!seamless) blocked("{{protagonist.catchphrases.locked}}");
          return false;
        }
        if (seamless) {
          set({ examineSubject: null });
          seamlessCommit = true;
          try {
            commit(progress, update);
          } finally {
            seamlessCommit = false;
          }
          return get().progress.zoneId === zoneId;
        }
        set({ panel: null, activeDocumentId: null, examineSubject: null });
        commit(progress, update);
        const vignette = getCinematic('B1');
        // Modes without a variant (walking, the hatch, the stereoscope) have no vignette: better
        // none than another ride's picture and sound.
        const panelId = transitMode ? vignette?.variants?.[transitMode] : undefined;
        const crossed = CANONICAL_ZONES[progress.zoneId].landmarkId !== CANONICAL_ZONES[zoneId].landmarkId;
        if (transitMode && vignette && panelId && crossed && settingsStore.getState().transitVignettes) {
          const key = `B1:${transitMode}`;
          const audioCue = vignette.variantAudioCues?.[transitMode];
          const durationMs = get().seenCinematics.includes(key) ? 1500 : 4000;
          pendingBridges.push({...vignette, id:key, shots:vignette.shots.map(shot => shot.kind === 'PANEL' ? {...shot, panelId, durationMs, ...(audioCue ? {audioCue} : {})} : shot), handoff:{...vignette.handoff, zoneId}});
          playPendingBridge();
        }
        return true;
      },

      reportBlockedTransition: () => blocked("{{protagonist.catchphrases.locked}}"),

      finishTransition: () => set({ transition: null }),

      shiftDayNight(timeOfDay) {
        const { progress, phase, cinematic, dialogue, activePuzzle } = get();
        if (phase !== "playing" || cinematic || dialogue || activePuzzle) return;
        const update = setDayNight(progress, timeOfDay, index);
        if (update.progress === progress) return;
        set({ panel: null, bark: null });
        commit(progress, update);
        set({ alarmClockOpen: false });
        const bridge = getCinematic('B4');
        if (bridge) {pendingBridges.push({...bridge, shots:bridge.shots.map(shot => shot.kind === 'PANEL' ? {...shot, variant:timeOfDay} : shot)}); playPendingBridge();}
      },

      closeAlarmClock: () => set({ alarmClockOpen: false }),

      startDialogueTree(treeId, source) {
        const tree = getDialogueTree(treeId);
        const state = get();
        if (!tree || state.phase !== "playing" || state.dialogue || state.cinematic) return false;
        // The conversation takes over the screen; a phone call puts the contact list away.
        set({ bark: null, panel: null, activeDocumentId: null, examineSubject: null });
        settleDialogue(state.progress, startDialogue(state.progress, tree, source, index));
        // Explicit cinematic callers still get a safe Director presentation if new authoring
        // has not acquired a bespoke shot list yet. Subsequent ordinary nodes stay ordinary.
        const session = get().dialogue;
        if (source === 'cinematic' && !get().cinematic && session?.phase === 'lines') {
          const node = tree.nodes[session.nodeId]!;
          get().startCinematic({id:`fallback:${treeId}:${node.nodeId}`, treeId, startNodeId:node.nodeId,
            nodeIds:[node.nodeId], shots:[{id:'voice-fallback',kind:'CARD',text:'',style:'chapter',
              nodeId:node.nodeId,durationMs:'line',syncLineIds:node.lines.map(line=>line.lineId)}],
            handoff:{mode:'dialogue'}});
        }
        return true;
      },

      callContact(contactId) {
        const { progress } = get();
        // No cell service on September 6, 1907.
        if (progress.era !== "2026") return false;
        const tree = selectPhoneTree(progress, contactId);
        if (!tree) return false;
        services.playCue?.("sfx_phone_ring_vintage");
        return get().startDialogueTree(tree.treeId, "phone");
      },

      advanceDialogueLine() {
        const { dialogue, progress } = get();
        const tree = dialogue && getDialogueTree(dialogue.treeId);
        if (!dialogue || !tree) return;
        if (dialogue.phase !== "lines" && dialogue.phase !== "player_line") return;
        settleDialogue(progress, advanceDialogue(progress, tree, dialogue, index));
      },

      chooseDialogue(choiceId) {
        const { dialogue, progress } = get();
        const tree = dialogue && getDialogueTree(dialogue.treeId);
        if (!dialogue || !tree || dialogue.phase !== "choices") return;
        settleDialogue(progress, chooseDialogueOption(progress, tree, dialogue, choiceId, index));
      },

      skipDialogue() {
        if (get().cinematic) { get().skipCinematic(); return; }
        // Bounded so a malformed tree can never spin; real trees are far shorter than this.
        for (let guard = 0; guard < 500; guard += 1) {
          const { dialogue } = get();
          if (!dialogue) return;
          if (dialogue.phase !== "lines" && dialogue.phase !== "player_line") return;
          get().advanceDialogueLine();
        }
      },

      leaveDialogue() {
        const { dialogue } = get();
        if (!dialogue) return;
        // A cinematic carries story effects, so it is fast-forwarded rather than abandoned.
        if (dialogue.source === "cinematic" && dialogue.phase !== "choices") {
          get().skipDialogue();
          return;
        }
        const ended = abortDialogue(dialogue);
        set({ dialogue: null, activePuzzle: null });
        if (ended.pendingZoneId) get().travelTo(ended.pendingZoneId);
      },

      playBark(barkId) {
        const bark = getInspectionBark(barkId);
        const state = get();
        if (!bark || state.phase !== "playing" || state.dialogue) return false;
        const { progress } = state;
        commit(progress, applyEffect(progress, bark.effects, index));
        const after = get().progress;
        set({
          bark: { token: nextId(), barkId, line: bark.line },
          alarmClockOpen: barkId === ALARM_CLOCK_READY_BARK_ID && canUseAlarmClock(after, index),
        });
        return true;
      },

      dismissBark: () => set({ bark: null }),

      openPuzzle(puzzleId) {
        const state = get();
        if (state.phase !== "playing" || state.activePuzzle) return false;
        const { progress } = state;
        const check = canAttemptPuzzle(progress, puzzleId, index);
        if (!check.allowed) {
          const refusal = puzzleRefusal(progress, puzzleId, index);
          // Already solved and not a repeatable chore: nothing left to do here.
          if (refusal.solved) get().pushToast("info", refusal.text);
          else blocked(refusal.text);
          return false;
        }
        // Automatic pre-hazard snapshot: taken before the first move can go wrong.
        const secondChance =
          !check.replay && isHazardousPuzzle(puzzleId)
            ? createSecondChanceSnapshot(
                nextId(),
                { kind: "puzzle", puzzleId },
                progress,
                services.nav?.snapshot() ?? null,
              )
            : state.secondChance;
        set({
          activePuzzle: { puzzleId, sessionId: nextId(), replay: check.replay },
          secondChance,
          panel: null,
          bark: null,
          examineSubject: null,
        });
        return true;
      },

      completeActivePuzzle() {
        const { activePuzzle, progress, dialogue } = get();
        if (!activePuzzle) return;
        set({ activePuzzle: null });
        services.rumble?.(CANONICAL_PUZZLES[activePuzzle.puzzleId].triInputSpec.hapticFeedbackPattern);
        if (!activePuzzle.replay) {
          commit(progress, solvePuzzle(progress, activePuzzle.puzzleId, index));
        }
        if (dialogue?.phase === "awaiting_puzzle" && dialogue.awaitingPuzzleId === activePuzzle.puzzleId) {
          const tree = getDialogueTree(dialogue.treeId);
          const now = get().progress;
          if (tree) settleDialogue(now, resumeDialogueAfterPuzzle(now, tree, dialogue, index));
          else set({ dialogue: null });
        } else if (
          !activePuzzle.replay &&
          activePuzzle.puzzleId === "puzzle_24_midnight_bay_radar_navigation" &&
          CANONICAL_ZONES[get().progress.zoneId].landmarkId !== "loc_7_alcatraz"
        ) {
          get().travelTo("zone_7a_alcatraz_powerhouse", "midnight_harbor_launch");
        }
      },

      failActivePuzzle() {
        const { activePuzzle } = get();
        if (!activePuzzle) return;
        if (!isHazardousPuzzle(activePuzzle.puzzleId)) return;
        get().triggerSecondChance(secondChanceGagTree(activePuzzle.puzzleId)?.treeId);
      },

      closeActivePuzzle() {
        const { activePuzzle, dialogue } = get();
        if (!activePuzzle) return;
        set({
          activePuzzle: null,
          dialogue: dialogue?.phase === "awaiting_puzzle" ? null : dialogue,
        });
      },

      triggerSecondChance(gagTreeId) {
        const { secondChance } = get();
        if (!secondChance) return false;
        services.rumble?.("second_chance_thud");
        set({
          secondChanceFailure: {
            hazard: secondChance.hazard,
            reason: secondChance.reason,
            ...(gagTreeId ? { gagTreeId } : {}),
          },
          activePuzzle: null,
          dialogue: null,
          bark: null,
          panel: null,
          examineSubject: null,
          alarmClockOpen: false,
        });
        if (gagTreeId) get().startDialogueTree(gagTreeId, 'second_chance');
        return true;
      },

      rewindSecondChance() {
        const { secondChance, progress } = get();
        if (!secondChance) return false;
        set({
          progress: rewindToSnapshot(secondChance, progress),
          cinematic: null,
          secondChanceFailure: null,
          activePuzzle: null,
          dialogue: null,
          bark: null,
          panel: null,
          activeDocumentId: null,
          examineSubject: null,
          alarmClockOpen: false,
          transition: null,
          toasts: [],
        });
        if (secondChance.nav !== null && secondChance.nav !== undefined) {
          services.nav?.restore(secondChance.nav);
        }
        autosave();
        return true;
      },

      // An open Examine view is the top layer: these close it first and do nothing else, so the
      // existing cancel routing (Esc, Circle) backs out of exactly one layer.
      openPanel: (panel) => {
        if (get().examineSubject) { get().closeExamine(); return; }
        if (!get().cinematic) set({ panel, activeDocumentId: null });
      },
      closePanel: () => {
        if (conflictOpen) return;
        if (get().examineSubject) { get().closeExamine(); return; }
        set({ panel: null, activeDocumentId: null });
      },
      togglePanel(panel) {
        if (conflictOpen) return;
        const state = get();
        // The menu-context pad and panel keys (Triangle, Square, J, P) must not swap panels
        // underneath the Examine view; Triangle and Square are Flip and Reset there.
        if (state.examineSubject) return;
        if (state.phase !== "playing" || state.cinematic) return;
        set({ panel: state.panel === panel ? null : panel, activeDocumentId: null });
      },

      selectItem: (selectedItemId) => set({ selectedItemId }),

      cycleSelectedItem(direction) {
        const { progress, selectedItemId } = get();
        const inventory = visibleInventory(progress);
        if (inventory.length === 0) return;
        const at = selectedItemId ? inventory.indexOf(selectedItemId) : -1;
        const next =
          at === -1
            ? direction === 1
              ? 0
              : inventory.length - 1
            : (at + direction + inventory.length) % inventory.length;
        set({ selectedItemId: inventory[next] ?? null });
      },

      combineInventoryItems(first, second) {
        const result = combineItems(get().progress, first, second, index);
        if (result.kind === "document") get().openDocument(result.document.docId);
        return result;
      },

      openDocument(docId) {
        const doc = getDocument(docId);
        const { progress } = get();
        if (!doc) return false;
        // Handle the page when it opens, independently of optional excerpt narration.
        const handlingCue = doc.spokenExcerpt.voiceMeta.sfxCueBefore;
        if (get().activeDocumentId !== docId && handlingCue === "sfx_telegraph_paper_rustle") {
          services.playCue?.(handlingCue);
        }
        let next = markDocumentRead(progress, docId);
        const events: ProgressEvent[] = [];
        // Reading a document teaches what it says, but only clues the story already allows, and
        // never as evidence for a beat that grants an item or sets a flag: the cufflink stays
        // under the case and the ring behind the ashlar until the player goes there (QA-03/15).
        for (const clueId of doc.unlocksClueIds ?? []) {
          if (!canUnlockClueFromWorld(next, clueId, index).allowed) continue;
          const update = learnClueFromDocument(next, clueId, index);
          next = update.progress;
          events.push(...update.events);
        }
        if (doc.setsFlags?.length) {
          const update = setFlags(next, doc.setsFlags, index);
          next = update.progress;
          events.push(...update.events);
        }
        commit(progress, { progress: next, events });
        set({ activeDocumentId: docId, panel: "notebook" });
        return true;
      },

      closeDocument: () => {
        if (get().examineSubject) { get().closeExamine(); return; }
        set({ activeDocumentId: null });
      },

      openExamine(subject) {
        const state = get();
        if (state.phase !== "playing" || state.cinematic || state.activePuzzle || state.dialogue) return;
        set({ examineSubject: subject });
      },

      closeExamine: () => { if (get().examineSubject) set({ examineSubject: null }); },

      namePrimeSuspect(suspectId) {
        const { progress, phase } = get();
        if (phase !== "playing") return;
        const next = namePrimeSuspect(progress, suspectId);
        if (next === progress) return;
        services.playCue?.("sfx_notebook_pencil_jot");
        set({ progress: next });
        autosave();
      },

      requestHint(chainId) {
        const { progress } = get();
        if (progress.sleuthMode !== "amateur") return 0;
        const current = progress.revealedHintTiers[chainId] ?? 0;
        const tier = Math.min(3, current + 1) as 1 | 2 | 3;
        set({ progress: revealHintTier(progress, chainId, tier) });
        return tier;
      },

      pushToast: (tone, text, options) =>
        set({
          toasts: addToasts(get().toasts, [{ tone, text, ...(options?.key ? { key: options.key } : {}) }]),
        }),
      dismissToast: (id) => set({ toasts: get().toasts.filter((toast) => toast.id !== id) }),

      requestShimmer() {
        const { engine } = get();
        set({ engine: { ...engine, shimmerPulse: engine.shimmerPulse + 1 } });
      },

      reportEngine(patch) {
        const { engine } = get();
        const keys = Object.keys(patch) as (keyof EngineStatus)[];
        if (keys.every((key) => engine[key] === patch[key])) return;
        set({ engine: { ...engine, ...patch } });
      },

      tickPlayTime(seconds) {
        const state = get();
        if (state.phase !== "playing") return;
        set({ progress: addPlaySeconds(state.progress, seconds) });
      },
    };
  });

  // Story-held level doors follow progress wherever it changes (a beat, a load, a rewind).
  store.subscribe((state, previous) => {
    if (state.progress !== previous.progress) publishStoryDoors(state.progress);
  });

  return Object.assign(store, { services });
}

/** The app-wide store instance. Tests build their own with `createGameStore`. */
export const gameStore: GameStore = createGameStore();

export function useGameStore<T>(selector: (state: GameState) => T): T {
  return useStoreSelector(gameStore, selector);
}
