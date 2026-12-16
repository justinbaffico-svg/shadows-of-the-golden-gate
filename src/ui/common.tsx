import type { ReactNode } from "react";
import type { PhoneFriendContactId, SpeakerId, SuspectId } from "../contracts/characters.js";
import type { StateFlagId } from "../contracts/flags.js";
import { clearMorning } from "../state/bay-weather.js";
import type { ProgressState } from "../state/progression.js";
import type { TimeOfDay } from "../contracts/zones.js";
import { getActionPrompt, type GameAction, type InputContext } from "../engine/input/index.js";
import { gameStore, useGameStore } from "../state/index.js";

/** Small shared HUD pieces. Every name shown to the player comes from a `{{...}}` token. */

export const SPEAKER_NAME_TOKENS: Readonly<Record<SpeakerId, string>> = {
  sleuth: "{{protagonist.firstName}}",
  sleuth_1907: "{{throwbackProtagonist.firstName}}",
  dad: "{{phoneFriends.dad.firstName}}",
  partner: "{{phoneFriends.partner.firstName}}",
  cousins_friend_a: "{{phoneFriends.bestFriends.friendA.firstName}}",
  cousins_friend_b: "{{phoneFriends.bestFriends.friendB.firstName}}",
  brother_a: "{{phoneFriends.brotherDetectives.brotherA}}",
  brother_b: "{{phoneFriends.brotherDetectives.brotherB}}",
  client: "{{hostClient.fullName}}",
  suspect_victorian: "{{suspects.suspect_victorian.fullName}}",
  suspect_presidio: "{{suspects.suspect_presidio.fullName}}",
  suspect_wharf: "{{suspects.suspect_wharf.fullName}}",
  suspect_palace: "{{suspects.suspect_palace.fullName}}",
  suspect_cable: "{{suspects.suspect_cable.fullName}}",
  automaton_oracle: "The Golden Gate Oracle",
  narrator: "Narrator",
};

export const PHONE_CONTACT_LABEL_TOKENS: Readonly<Record<PhoneFriendContactId, string>> = {
  dad: "{{phoneFriends.dad.label}}",
  partner: "{{phoneFriends.partner.label}}",
  cousins: "{{phoneFriends.bestFriends.duoLabel}}",
  brothers: "{{phoneFriends.brotherDetectives.duoLabel}}",
  client: "{{hostClient.fullName}}",
};

export const SUSPECT_MET_FLAGS: Readonly<Record<SuspectId, StateFlagId>> = {
  suspect_victorian: "met_julian_croft",
  suspect_presidio: "met_tessa_sterling",
  suspect_wharf: "met_dante_castellano",
  suspect_palace: "met_mira_bellamy",
  suspect_cable: "met_otis_kowalski",
};

export const TIME_OF_DAY_LABELS: Readonly<Record<TimeOfDay, string>> = {
  day: "Foggy Day",
  night: "Gaslit Night",
  storm_1907: "Storm · {{throwbackProtagonist.era}}",
};

export function timeOfDayLabel({ timeOfDay, flags }: Pick<ProgressState, "timeOfDay" | "flags">): string {
  return clearMorning(timeOfDay, flags) ? "Clear Morning" : TIME_OF_DAY_LABELS[timeOfDay];
}

/** Feeds a HUD button into the engine's input layer, exactly as if the device had sent it. */
export function sendAction(action: GameAction): void {
  gameStore.services.sendAction?.(action);
}

export function formatPlayTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  return hours > 0 ? `${hours}h ${String(minutes).padStart(2, "0")}m` : `${minutes}m`;
}

/** Which input context the HUD is in, for picking the right button prompts. */
export function useInputContext(): InputContext {
  return useGameStore((state) => {
    if (state.phase !== "playing" || state.panel || state.examineSubject || state.secondChanceFailure) return "menu";
    if (state.activePuzzle || state.dialogue || state.alarmClockOpen || state.bark) return "closeup";
    return state.engine.navMode === "free" ? "free" : "classic";
  });
}

export interface PromptProps {
  readonly action: GameAction;
  /** Overrides the default label for this action. */
  readonly label?: string;
  readonly context?: InputContext;
}

/** A button prompt that swaps `E / Click`, `Tap` and PlayStation glyphs with the live device. */
export function Prompt({ action, label, context }: PromptProps) {
  const modality = useGameStore((state) => state.engine.inputModality);
  const liveContext = useInputContext();
  const prompt = getActionPrompt(action, modality, context ?? liveContext);
  return (
    <span className="nd-prompt">
      <span className="nd-glyph" aria-hidden="true">
        {prompt.glyph}
      </span>
      <span>{label ?? prompt.label}</span>
    </span>
  );
}

/** Just the glyph, for use inside a button that already has a visible label. */
export function Glyph({ action, context }: { readonly action: GameAction; readonly context?: InputContext }) {
  const modality = useGameStore((state) => state.engine.inputModality);
  const liveContext = useInputContext();
  return (
    <span className="nd-glyph" aria-hidden="true">
      {getActionPrompt(action, modality, context ?? liveContext).glyph}
    </span>
  );
}

export interface PanelFrameProps {
  readonly title: string;
  readonly onClose: () => void;
  readonly narrow?: boolean;
  readonly className?: string;
  readonly tabs?: ReactNode;
  readonly children: ReactNode;
}

/** Modal HUD frame. Clicking the scrim, the close button, or Esc / ○ dismisses it. */
export function PanelFrame({ title, onClose, narrow, className, tabs, children }: PanelFrameProps) {
  return (
    <div
      className="nd-scrim"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className={`nd-hud-frame nd-panel${narrow ? " nd-panel--narrow" : ""}${className ? ` ${className}` : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <header className="nd-panel__header">
          <h2 className="nd-hud-heading nd-panel__title">{title}</h2>
          <button type="button" className="nd-btn nd-hud-interactive" onClick={onClose}>
            <Glyph action="cancel" context="menu" />
            Close
          </button>
        </header>
        {tabs}
        <div className="nd-panel__body">{children}</div>
      </section>
    </div>
  );
}
