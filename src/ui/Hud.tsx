import { SF_TRANSIT_LANDMARK_PINS } from "../art/plates/sf-transit-coordinates.js";
import { CinematicDirector } from "./CinematicDirector.js";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CANONICAL_PUZZLES, type InputModality } from "../contracts/puzzles.js";
import { CANONICAL_ZONES } from "../contracts/zones.js";
import { PuzzleHost } from "../puzzles/index.js";
import { ZONE_SCENES } from "../scenes/index.js";
import { reticleStore } from "../engine/input/reticle.js";
import { doorPromptStore } from "../levels/runtime/session.js";
import {
  computeHudVisibility,
  deriveObjectives,
  leadDestination,
  getDialogueTree,
  hotspotVerb,
  hudVisibilityStore,
  useGameStore,
  useHudVisibility,
  useSettings,
  useStoreSelector,
  useTokenResolver,
  visibleInventory,
  type HotspotVerb,
  type HudElementVisibility,
} from "../state/index.js";
import { AlarmClockDialog } from "./AlarmClockDialog.js";
import { unlockAudio, useAudioSync } from "./audio.js";
import {
  Glyph,
  Prompt,
  SPEAKER_NAME_TOKENS,
  timeOfDayLabel,
  sendAction,
  useInputContext,
} from "./common.js";
import { DetectiveNotebook } from "./DetectiveNotebook.js";
import { ExamineOverlay } from "./examine/ExamineOverlay.js";
import { LevelLoadingVignette } from "./LevelLoadingVignette.js";
import { BarkCaption, DialoguePanel } from "./DialoguePanel.js";
import { sleuthCursorStore } from "./focus-nav.js";
import { InventoryTray } from "./InventoryTray.js";
import { blockedTalkPrompt, interactionHint } from "./interaction-hints.js";
import { SecondChanceScreen } from "./SecondChanceScreen.js";
import { PauseMenu } from "./PauseMenu.js";
import { SleuthPhone } from "./SleuthPhone.js";
import { Toasts } from "./Toasts.js";
import { TouchControls } from "./TouchControls.js";
import { TransitMapPanel } from "./TransitMapPanel.js";
import { WorldTransitionOverlay } from "./Transitions.js";
import "./hud.css";

const VERB_LABELS: Readonly<Record<HotspotVerb, string>> = {
  examine: "Examine",
  take: "Take",
  talk: "Talk",
  operate: "Operate",
  go: "Go to",
  locked: "Locked",
};

interface MoveHint {
  readonly glyph: string;
  readonly label: string;
}

/** Free-Roam movement legend for the live device (touch draws its own stick hint). */
function moveHints(modality: InputModality, locked: boolean, captureEnabled: boolean): readonly MoveHint[] {
  switch (modality) {
    case "mouse_keyboard":
      return [
        { glyph: "WASD", label: "Walk" },
        { glyph: "Shift", label: "Run" },
        ...(locked
          ? [
              { glyph: "Mouse", label: "Look" },
              { glyph: "Esc", label: "Pause" },
            ]
          : captureEnabled
            ? [
                { glyph: "Click", label: "Mouse-Look" },
                { glyph: "Drag", label: "Look" },
              ]
            : [{ glyph: "Drag", label: "Look" }]),
      ];
    case "ps5_dualsense":
      return [
        { glyph: "L", label: "Walk" },
        { glyph: "L2 / R2", label: "Run" },
        { glyph: "R", label: "Look" },
      ];
    case "mobile_touch":
      return [];
  }
}

/** Free-Roam aim reticle (mouse & keyboard), published by the engine runtime. */
function useReticle() {
  return useStoreSelector(reticleStore, (state) => state);
}

/** The prompt sits under the reticle when aiming decides what Interact acts on. */
function useAnchoredPrompt(): boolean {
  const reticle = useReticle();
  return reticle.visible && (reticle.locked || reticle.targeted || !!reticle.blockedCharacterId);
}

function LocationPlaque({
  visibility,
  cleanScreen,
}: {
  readonly visibility: "visible" | "hidden";
  readonly cleanScreen: boolean;
}) {
  const saveProfile = useGameStore((state) => state.saveProfile);
  const zoneId = useGameStore((state) => state.progress.zoneId);
  const timeLabel = useGameStore((state) => timeOfDayLabel(state.progress));
  const sleuthMode = useGameStore((state) => state.progress.sleuthMode);
  const resolve = useTokenResolver();
  return (
    <header
      className="nd-hud-frame nd-hud-beveled-glass nd-location"
      data-hud-vis={visibility}
      aria-hidden={cleanScreen ? "true" : undefined}
    >
      <h1 key={zoneId} className="nd-hud-heading nd-location__title">
        {resolve(CANONICAL_ZONES[zoneId].displayTitle)}
      </h1>
      <p className="nd-location__meta">
        {resolve(timeLabel)} · {sleuthMode === "master" ? "Master" : "Amateur"} Sleuth
        {saveProfile === "playtest" && " · Test case"}
      </p>
    </header>
  );
}

/** Amateur Sleuth only: the lead currently worth chasing. Master keeps the screen clean. */
function ObjectiveTicker({
  visibility,
  cleanScreen,
}: {
  readonly visibility: HudElementVisibility;
  readonly cleanScreen: boolean;
}) {
  const progress = useGameStore((state) => state.progress);
  const resolve = useTokenResolver();
  const objective = useMemo(() => deriveObjectives(progress)[0], [progress]);
  if (progress.sleuthMode !== "amateur" || !objective) return <span />;
  // Across town the lead alone does not say where to go, so name the place as the map does.
  const destination = leadDestination(progress, objective.zoneId);
  const elsewhere = destination && SF_TRANSIT_LANDMARK_PINS[destination].label;
  return (
    <p
      key={objective.nodeId}
      className="nd-hud-frame nd-hud-beveled-glass nd-objective"
      data-hud-vis={visibility}
      aria-hidden={cleanScreen ? "true" : undefined}
      role="status"
    >
      <strong>Current lead</strong>
      {resolve(objective.checklistLabel ?? objective.title)}
      {elsewhere && <small className="nd-objective__place">{resolve(elsewhere)}</small>}
    </p>
  );
}

function Toolbar({
  visibility,
  cleanScreen,
  objectivePulse,
}: {
  readonly visibility: HudElementVisibility;
  readonly cleanScreen: boolean;
  readonly objectivePulse: boolean;
}) {
  const navMode = useGameStore((state) => state.engine.navMode);
  const freeRoamAvailable = useGameStore((state) => state.engine.freeRoamAvailable);
  const context = useInputContext();
  const era = useGameStore((state) => state.progress.era);
  const panel = useGameStore((state) => state.panel);
  const togglePanel = useGameStore((state) => state.togglePanel);
  const hidden = visibility === "hidden";
  return (
    <nav
      className="nd-toolbar"
      aria-label="Detective tools"
      data-hud-vis={visibility}
      aria-hidden={cleanScreen ? "true" : undefined}
      inert={hidden ? true : undefined}
    >
      <button
        type="button"
        className="nd-btn nd-hud-interactive"
        aria-pressed={navMode === "free"}
        disabled={context === "closeup" || context === "menu" || (navMode === "classic" && !freeRoamAvailable)}
        title={
          navMode === "classic" && !freeRoamAvailable
            ? "This room can only be explored in Classic mode"
            : undefined
        }
        onClick={() => sendAction("toggle_nav")}
      >
        <span aria-hidden="true">{navMode === "free" ? "◎" : "⌖"}</span>
        {navMode === "free" ? "3D Roam" : "Classic"}
      </button>
      <button
        type="button"
        className="nd-btn nd-hud-interactive nd-toolbar__btn"
        aria-pressed={panel === "notebook"}
        aria-label={objectivePulse ? "Notebook (new lead)" : undefined}
        data-pulse={objectivePulse ? "true" : undefined}
        onClick={() => togglePanel("notebook")}
      >
        <span aria-hidden="true">✎</span>
        Notebook
        {objectivePulse && (
          <span className="nd-toolbar__badge" aria-hidden="true">
            ✦
          </span>
        )}
      </button>
      {era === "2026" && (
        <button
          type="button"
          className="nd-btn nd-hud-interactive"
          aria-pressed={panel === "phone"}
          onClick={() => togglePanel("phone")}
        >
          <span aria-hidden="true">☎</span>
          Phone
        </button>
      )}
      <button
        type="button"
        className="nd-btn nd-hud-interactive"
        aria-pressed={panel === "map"}
        onClick={() => togglePanel("map")}
      >
        <span aria-hidden="true">⚑</span>
        Map
      </button>
      <button
        type="button"
        className="nd-btn nd-hud-interactive"
        aria-pressed={panel === "settings"}
        onClick={() => togglePanel("settings")}
      >
        <span aria-hidden="true">⚙</span>
        Menu
      </button>
    </nav>
  );
}

/** "✕ Examine …" for whichever hotspot the rig says is in reach / under the cursor. */
function FocusPrompt({ anchored = false }: { readonly anchored?: boolean }) {
  const focusedId = useGameStore((state) => state.engine.focusedHotspotId);
  const progress = useGameStore((state) => state.progress);
  const resolve = useTokenResolver();
  // Phase 2 level doors: a shut door the sleuth may pass reads "Open" instead of "Go to".
  const doorLabel = useStoreSelector(doorPromptStore, (state) => (focusedId ? state.labels[focusedId] : undefined));
  const blockedCharacterId = useStoreSelector(reticleStore, (state) => state.blockedCharacterId ?? null);
  const blockedHotspotId = useStoreSelector(reticleStore, (state) => state.blockedHotspotId ?? null);
  const hotspot = focusedId
    ? ZONE_SCENES[progress.zoneId]?.hotspots.find((candidate) => candidate.hotspotId === focusedId)
    : undefined;
  if (!hotspot) {
    // A character under the aim who cannot be spoken to yet says so, rather than nothing.
    return blockedCharacterId && blockedHotspotId ? (
      <FocusPromptFrame
        anchored={anchored}
        label={resolve(blockedTalkPrompt(progress, blockedCharacterId, blockedHotspotId))}
      />
    ) : (
      <span />
    );
  }
  if (doorLabel) return <FocusPromptFrame anchored={anchored} label={doorLabel} />;
  const hint = interactionHint(progress, hotspot);
  if (hint?.prompt) return <FocusPromptFrame anchored={anchored} label={resolve(hint.prompt)} />;

  const verb = hotspotVerb(progress, hotspot);
  const { target } = hotspot;
  let detail = "";
  if (target.kind === "transition") {
    detail = resolve(CANONICAL_ZONES[target.targetZoneId].displayTitle);
  } else if (target.kind === "puzzle") {
    detail = resolve(CANONICAL_PUZZLES[target.puzzleId].displayTitle);
  } else if (target.kind === "dialogue") {
    const speaker = getDialogueTree(target.treeId)?.primarySpeakerId;
    if (speaker && speaker !== "sleuth" && speaker !== "sleuth_1907") {
      detail = resolve(SPEAKER_NAME_TOKENS[speaker]);
    }
  }
  return (
    <FocusPromptFrame
      anchored={anchored}
      label={`${verb === "talk" && !detail ? "Investigate" : VERB_LABELS[verb]}${detail ? ` ${verb === "talk" ? "to " : ""}${detail}` : ""}`}
    />
  );
}

/** The "✕ <verb>" focus prompt frame (shared with the Phase 2 level dev entry). */
export function FocusPromptFrame({ anchored = false, label }: { readonly anchored?: boolean; readonly label: string }) {
  return (
    <p
      className={`nd-hud-frame nd-hud-beveled-glass nd-focus-prompt${anchored ? " nd-focus-prompt--reticle" : ""}`}
      role="status"
    >
      <Glyph action="interact" />
      <span>{label}</span>
    </p>
  );
}

function PromptBar({ visibility }: { readonly visibility: "visible" | "hidden" }) {
  const context = useInputContext();
  const modality = useGameStore((state) => state.engine.inputModality);
  const locked = useStoreSelector(reticleStore, (state) => state.locked);
  const captureEnabled = useSettings((state) => state.pointerLockLook);
  if (context === "menu" || context === "closeup") return <span />;
  const hints = context === "free" ? moveHints(modality, locked, captureEnabled) : [];
  return (
    <div
      className="nd-hud-frame nd-hud-beveled-glass nd-prompts"
      data-hud-vis={visibility}
      aria-hidden={visibility === "hidden" ? "true" : undefined}
      aria-label="Controls"
    >
      {hints.map((hint) => (
        <span key={hint.label} className="nd-prompt">
          <span className="nd-glyph" aria-hidden="true">
            {hint.glyph}
          </span>
          {hint.label}
        </span>
      ))}
      {context === "free" && modality === "mouse_keyboard" && <Prompt action="interact" label="Interact" />}
      {context === "classic" && modality !== "mobile_touch" && (
        <>
          <Prompt action="step_forward" />
          <Prompt action="turn_left" label="Turn" />
        </>
      )}
      <Prompt action="toggle_nav" />
      <Prompt action="notebook" />
    </div>
  );
}

/**
 * Free-Roam centre reticle (mouse & keyboard): a small dot that opens into a ring while an
 * interactable sits under it. While aiming decides the target, the focus prompt hangs just
 * below it instead of in the HUD grid.
 */
export function CentreReticle({ showPrompt, prompt }: { readonly showPrompt: boolean; readonly prompt?: ReactNode }) {
  const reticle = useReticle();
  const uiScale = useSettings((state) => state.uiScale);
  if (!reticle.visible) return null;
  const pos = { left: reticle.x / uiScale, top: reticle.y / uiScale };
  return (
    <>
      <div
        className="nd-reticle"
        data-targeted={reticle.targeted ? "true" : "false"}
        data-locked={reticle.locked ? "true" : "false"}
        aria-hidden="true"
        style={pos}
      >
        <span className="nd-reticle__ring" />
        <span className="nd-reticle__dot" />
      </div>
      {showPrompt && (
        <div className="nd-reticle-prompt" style={pos}>
          {prompt ?? <FocusPrompt anchored />}
        </div>
      )}
    </>
  );
}

/** The Magnetic Sleuth Cursor reticle (DualSense left stick in close-ups and menus). */
export function SleuthCursor() {
  const cursor = useStoreSelector(sleuthCursorStore, (state) => state);
  const uiScale = useSettings((state) => state.uiScale);
  if (!cursor.visible || !cursor.enabled) return null;
  return (
    <div
      className="nd-sleuth-cursor"
      aria-hidden="true"
      style={{
        position: "fixed",
        left: cursor.x / uiScale,
        top: cursor.y / uiScale,
        width: 28,
        height: 28,
        margin: "-14px 0 0 -14px",
        borderRadius: "50%",
        border: `2px solid var(--hud-accent-primary)`,
        boxShadow: cursor.captured ? "0 0 0 6px var(--hud-accent-glow)" : "none",
        transform: `scale(${cursor.captured ? 1.25 : 1})`,
        transition: "transform 90ms ease, box-shadow 90ms ease",
        pointerEvents: "none",
        zIndex: 60,
      }}
    />
  );
}

/**
 * The complete in-game Detective HUD. It is a DOM overlay above the 3D viewport, driven only
 * by the game store, so it is identical in Classic and Free-Roam and across all three input
 * modalities.
 */
export function GameHud() {
  useAudioSync();
  const cinematic = useGameStore((state) => state.cinematic);
  const panel = useGameStore((state) => state.panel);
  const closePanel = useGameStore((state) => state.closePanel);
  const inConversation = useGameStore((state) => state.dialogue !== null);
  const progress = useGameStore((state) => state.progress);
  const zoneId = progress.zoneId;
  const playSeconds = progress.playSeconds;
  const inventory = useMemo(() => visibleInventory(progress), [progress]);
  const hudDensity = useSettings((state) => state.hudDensity);
  const reduceMotion = useSettings((state) => state.reduceMotion);
  const hudVis = useHudVisibility((state) => state);
  const reticleLocked = useStoreSelector(reticleStore, (state) => state.locked);
  const anchoredPrompt = useAnchoredPrompt();
  const objectiveNodeId = useMemo(() => deriveObjectives(progress)[0]?.nodeId ?? null, [progress]);

  const previousCinematic = useRef<string | undefined>(undefined);
  const [retracting, setRetracting] = useState(false);
  useEffect(() => {
    const previous = previousCinematic.current;
    previousCinematic.current = cinematic?.definition.id;
    if (previous && !cinematic) {
      setRetracting(true);
      const timer = setTimeout(() => setRetracting(false), 500);
      return () => clearTimeout(timer);
    }
  }, [cinematic?.token]);

  // Show the location plaque for ~4 s on every zone entry in minimal mode, then fade it out.
  const cinematicActive = cinematic !== null;
  useEffect(() => {
    if (cinematicActive || hudDensity !== "minimal") return;
    hudVisibilityStore.getState().noteZoneEntry();
  }, [zoneId, hudDensity, cinematicActive]);

  // Hide the controls legend once a player has played past onboarding (including loaded saves).
  useEffect(() => {
    if (!hudVis.controlsOnboarded && playSeconds > 0) {
      hudVisibilityStore.getState().recordExploration({ playSeconds });
    }
  }, [hudVis.controlsOnboarded, playSeconds]);

  // Wake minimal chrome and badge the Notebook when the active lead changes.
  const previousObjective = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const prev = previousObjective.current;
    previousObjective.current = objectiveNodeId;
    if (prev !== undefined && objectiveNodeId && objectiveNodeId !== prev) {
      hudVisibilityStore.getState().noteObjectiveChange();
    }
  }, [objectiveNodeId]);
  useEffect(() => {
    if (panel === "notebook") hudVisibilityStore.getState().clearObjectivePulse();
  }, [panel]);

  // Wake minimal chrome briefly when the player picks up a new item.
  const previousInventory = useRef<readonly string[] | undefined>(undefined);
  useEffect(() => {
    const prev = previousInventory.current;
    previousInventory.current = inventory;
    if (prev && inventory.some((id) => !prev.includes(id))) {
      hudVisibilityStore.getState().noteItemGained();
    }
  }, [inventory]);

  // Wake minimal chrome briefly when mouse-look pointer lock is released.
  const wasLocked = useRef(reticleLocked);
  useEffect(() => {
    if (wasLocked.current && !reticleLocked) hudVisibilityStore.getState().wakeChrome();
    wasLocked.current = reticleLocked;
  }, [reticleLocked]);

  if (cinematic) {
    return (
      <div className="nd-ui-scale" onPointerDownCapture={unlockAudio} onKeyDownCapture={unlockAudio}>
        <CinematicDirector />
        <Toasts floating />
      </div>
    );
  }

  const visibility = computeHudVisibility({
    hudDensity,
    cleanScreen: hudVis.cleanScreen,
    inConversation,
    hasItems: inventory.length > 0,
    controlsOnboarded: hudVis.controlsOnboarded,
    plaqueVisible: hudVis.plaqueVisible,
    chromeAwake: hudVis.chromeAwake,
    panelOpen: panel !== null,
    reduceMotion,
  });

  return (
    <div className="nd-ui-scale" onPointerDownCapture={unlockAudio} onKeyDownCapture={unlockAudio}>
      <div
        className="nd-hud-layer"
        data-hud-density={hudDensity}
        data-clean-screen={hudVis.cleanScreen ? "true" : "false"}
        data-reduce-motion={reduceMotion ? "true" : "false"}
      >
        <LocationPlaque visibility={visibility.plaque} cleanScreen={hudVis.cleanScreen} />
        <ObjectiveTicker visibility={visibility.objective} cleanScreen={hudVis.cleanScreen} />
        <Toolbar
          visibility={visibility.toolbar}
          cleanScreen={hudVis.cleanScreen}
          objectivePulse={hudDensity === "minimal" && hudVis.objectivePulse}
        />
        <Toasts />
        {!inConversation && !anchoredPrompt && <FocusPrompt />}
        {!inConversation && <InventoryTray visibility={visibility.inventoryTray} />}
        {!inConversation && <PromptBar visibility={visibility.promptBar} />}
      </div>

      {retracting && <div className="nd-cinema-handoff"><div className="nd-cinema__bar nd-cinema__bar--top"/><div className="nd-cinema__bar nd-cinema__bar--bottom"/></div>}
      <TouchControls />
      <BarkCaption />
      <DialoguePanel />

      {panel === "notebook" && <DetectiveNotebook />}
      {panel === "phone" && <SleuthPhone />}
      {panel === "map" && <TransitMapPanel />}
      {panel === "settings" && <PauseMenu onClose={closePanel} />}
      <ExamineOverlay />

      <AlarmClockDialog />
      <PuzzleHost />
      <WorldTransitionOverlay />
      <SecondChanceScreen />
      <SleuthCursor />
      {!inConversation && <CentreReticle showPrompt={anchoredPrompt} />}

      <LevelLoadingVignette />
      <p className="nd-hud-frame nd-rotate-hint">Rotate your phone to landscape for the full view.</p>
    </div>
  );
}
