import { useCallback, useEffect, useMemo, useRef, type KeyboardEvent, type MouseEvent } from "react";
import { resolvePortraitForSpeaker } from "../art/index.js";
import type { SpokenLine } from "../contracts/dialogue.js";
import {
  availableChoices,
  currentLine,
  getDialogueTree,
  useCharacters,
  useGameStore,
  useSettings,
  useTokenResolver,
} from "../state/index.js";
import { getSoundEngine, useVoiceState } from "./audio.js";
import { Glyph, SPEAKER_NAME_TOKENS } from "./common.js";

/** Pause after a line finishes before the next one starts, so speech does not run together. */
const LINE_GAP_MS = 380;

/**
 * Plays one spoken line through the `SoundEngine` (recorded VO, or its timed subtitle
 * fallback) and calls `onDone` exactly once: when playback ends, or when `finish()` is
 * invoked to skip.
 */
function useSpokenLine(
  line: SpokenLine | null,
  onDone: () => void,
  /** Changes whenever the same line must be spoken again (a hub looping back to itself). */
  playKey: unknown,
): () => void {
  const finishRef = useRef<() => void>(() => undefined);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    if (!line) {
      finishRef.current = () => undefined;
      return;
    }
    let settled = false;
    let gapTimer: ReturnType<typeof setTimeout> | undefined;
    const settle = () => {
      if (settled) return;
      settled = true;
      onDoneRef.current();
    };
    finishRef.current = () => {
      clearTimeout(gapTimer);
      getSoundEngine().stopVoiceLine();
      settle();
    };
    void getSoundEngine()
      .playVoiceLine(line)
      .then(() => {
        if (!settled) gapTimer = setTimeout(settle, LINE_GAP_MS);
      });
    return () => {
      // The line changed or the panel closed: silence it without advancing anything.
      settled = true;
      clearTimeout(gapTimer);
      getSoundEngine().stopVoiceLine();
    };
  }, [line, playKey]);

  return useCallback(() => finishRef.current(), []);
}

/** Keys that confirm / advance; held down, the browser would repeat them onto focused buttons. */
const CONFIRM_KEYS = new Set(["Enter", "NumpadEnter", "Space"]);

/** `Digit1`..`Digit9` / `Numpad1`..`Numpad9` -> 0-based choice index, else -1. */
export function choiceIndexForKey(code: string): number {
  const match = /^(?:Digit|Numpad)([1-9])$/.exec(code);
  return match ? Number(match[1]) - 1 : -1;
}

/**
 * Window-level keys while a conversation is on screen (capture phase, before buttons and the
 * engine see them): an auto-repeated Enter / Space never skips further lines or picks a choice
 * that just appeared, and 1-9 pick a response wherever focus is.
 */
export function useConversationKeys(active: boolean, onChoiceKey?: (index: number) => boolean): void {
  const onChoiceRef = useRef(onChoiceKey);
  onChoiceRef.current = onChoiceKey;
  useEffect(() => {
    if (!active || typeof window === "undefined") return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const tag = event.target instanceof HTMLElement ? event.target.tagName : "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (event.repeat && CONFIRM_KEYS.has(event.code)) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      const index = choiceIndexForKey(event.code);
      if (index >= 0 && !event.repeat && onChoiceRef.current?.(index)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [active]);
}

/** Subtitle text with the words spoken so far lit up. */
function SubtitleText({ line, text }: { readonly line: SpokenLine; readonly text: string }) {
  const subtitle = useVoiceState((state) => state.subtitle);
  const live = subtitle && subtitle.lineId === line.lineId && !subtitle.finished ? subtitle : null;
  if (!live) return <>{text}</>;
  const words = text.split(/(\s+)/);
  let wordIndex = -1;
  return (
    <>
      {words.map((chunk, index) => {
        if (/^\s+$/.test(chunk) || chunk === "") return chunk;
        wordIndex += 1;
        return (
          <span
            key={index}
            className={wordIndex <= live.wordIndex ? "nd-word--spoken" : "nd-word--pending"}
          >
            {chunk}
          </span>
        );
      })}
    </>
  );
}

/**
 * Branching Suspect Dialogue Panel (also used for phone calls and cinematics), wired to the
 * `SoundEngine` + `VoiceLinePlayer`. A linear line advances on Continue, a click anywhere (the
 * panel or the 3D view, see `EngineRuntime`), Enter, Space, E or ✕. Choices are buttons, 1-9, or
 * D-Pad / arrow keys plus ✕ / Enter; ○ / Esc steps back.
 */
export function DialoguePanel() {
  const session = useGameStore((state) => state.dialogue);
  const progress = useGameStore((state) => state.progress);
  const advance = useGameStore((state) => state.advanceDialogueLine);
  const choose = useGameStore((state) => state.chooseDialogue);
  const skip = useGameStore((state) => state.skipDialogue);
  const leave = useGameStore((state) => state.leaveDialogue);
  const subtitles = useSettings((state) => state.subtitles);
  const lip = useVoiceState((state) => state.lip);
  const characters = useCharacters();
  const resolve = useTokenResolver();
  const choiceListRef = useRef<HTMLUListElement>(null);

  const tree = session ? getDialogueTree(session.treeId) : undefined;
  const line = session && tree ? currentLine(tree, session) : null;
  const choices = useMemo(
    () => (session && tree ? availableChoices(progress, tree, session) : []),
    [progress, session, tree],
  );
  const finishLine = useSpokenLine(line, advance, session);
  // The next line of the same node is certain to follow, so fetch it while this one plays.
  const upcoming = session?.phase === "lines" && tree ? tree.nodes[session.nodeId]?.lines[session.lineIndex + 1] : undefined;
  useEffect(() => {
    if (upcoming) getSoundEngine().prefetchVoiceLine(upcoming);
  }, [upcoming]);

  const choosing = session?.phase === "choices";
  const visible = !!session && !!tree && session.phase !== "awaiting_puzzle" && session.phase !== "ended";
  useConversationKeys(visible, (index) => {
    if (!choosing) return false;
    const picked = choices[index];
    if (!picked) return false;
    choose(picked.choice.choiceId);
    return true;
  });
  useEffect(() => {
    if (!choosing) return;
    choiceListRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
  }, [choosing, session?.nodeId]);

  if (!session || !tree || session.phase === "awaiting_puzzle" || session.phase === "ended") {
    return null;
  }

  // While choosing, keep the last thing said on screen above the options.
  const node = tree.nodes[session.nodeId];
  const shownLine = line ?? node?.lines[node.lines.length - 1] ?? null;
  const speakerId = shownLine?.speakerId ?? tree.primarySpeakerId;
  const portrait = resolvePortraitForSpeaker(
    session.source === "phone" && tree.phoneContactId && speakerId !== "sleuth"
      ? tree.phoneContactId
      : speakerId,
    shownLine?.voiceMeta.portraitEmotion ?? "neutral",
    characters,
  );
  const speaking = lip && shownLine && lip.lineId === shownLine.lineId ? lip.envelope : 0;

  const onChoiceKey = (event: KeyboardEvent<HTMLUListElement>) => {
    const buttons = [...(choiceListRef.current?.querySelectorAll<HTMLButtonElement>("button") ?? [])];
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      // Handled here (wrapping); `preventDefault` keeps the engine's D-Pad snap from moving twice.
      event.preventDefault();
      const delta = event.key === "ArrowDown" ? 1 : -1;
      buttons[(at + delta + buttons.length) % buttons.length]?.focus();
    }
  };

  // A linear line advances on a click anywhere on the panel too, not only on Continue.
  const onPanelClick = (event: MouseEvent<HTMLElement>) => {
    if (choosing || event.button !== 0) return;
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest("button, a, input, select, textarea")) return;
    finishLine();
  };

  return (
    <section
      className="nd-hud-frame nd-dialogue"
      aria-label={session.source === "phone" ? "Phone call" : "Conversation"}
      data-source={session.source}
      data-linear={choosing ? "false" : "true"}
      onClick={onPanelClick}
    >
      {portrait ? (
        <img
          className="nd-dialogue__portrait"
          src={portrait.src}
          alt={portrait.alt}
          style={{ transform: `scale(${(1 + speaking * 0.035).toFixed(3)})` }}
        />
      ) : (
        <span />
      )}
      <div className="nd-dialogue__main">
        <p className="nd-dialogue__speaker nd-hud-heading">
          {session.source === "phone" ? "☎ " : ""}
          {resolve(SPEAKER_NAME_TOKENS[speakerId])}
        </p>
        {shownLine && (
          <p className="nd-dialogue__line" aria-live="polite">
            {subtitles || choosing || session.source === "cinematic" ? (
              <SubtitleText line={shownLine} text={resolve(shownLine.text)} />
            ) : (
              <span className="nd-muted">…</span>
            )}
          </p>
        )}

        {choosing && (
          <ul
            className="nd-choices"
            ref={choiceListRef}
            role="listbox"
            aria-label="Responses"
            onKeyDown={onChoiceKey}
          >
            {choices.map(({ choice, seen }, index) => (
              <li key={choice.choiceId} role="option" aria-selected="false">
                <button
                  type="button"
                  className="nd-btn nd-choice nd-hud-interactive"
                  data-seen={seen}
                  data-dpad-focus
                  onClick={() => choose(choice.choiceId)}
                >
                  <span className="nd-glyph" aria-hidden="true">
                    {index + 1}
                  </span>
                  {resolve(choice.text)}
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="nd-dialogue__footer">
          {!choosing && (
            <button
              type="button"
              className="nd-btn nd-hud-interactive"
              data-hud-default
              data-hud-action="advance"
              onClick={finishLine}
            >
              <Glyph action="interact" context="closeup" />
              Continue
            </button>
          )}
          {!choosing && session.source === "cinematic" && (
            <button type="button" className="nd-btn nd-btn--quiet nd-hud-interactive" onClick={skip}>
              Skip scene
            </button>
          )}
          {session.source !== "cinematic" && (
            <button type="button" className="nd-btn nd-btn--quiet nd-hud-interactive" onClick={leave}>
              <Glyph action="cancel" context="closeup" />
              {session.source === "phone" ? "Hang up" : "Step back"}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

/** One-line inspection bark ("It's locked.") shown as a captioned subtitle over the world. */
export function BarkCaption() {
  const bark = useGameStore((state) => state.bark);
  const dismiss = useGameStore((state) => state.dismissBark);
  const resolve = useTokenResolver();
  const finish = useSpokenLine(bark?.line ?? null, dismiss, bark?.token);
  if (!bark) return null;
  return (
    <p
      className="nd-hud-frame nd-bark"
      role="status"
      onClick={finish}
      data-bark-id={bark.barkId}
    >
      <strong className="nd-hud-heading">{resolve(SPEAKER_NAME_TOKENS[bark.line.speakerId])}: </strong>
      {resolve(bark.line.text)}
    </p>
  );
}
