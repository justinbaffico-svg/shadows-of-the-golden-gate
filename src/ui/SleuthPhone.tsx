import { useMemo } from "react";
import { resolvePortraitForSpeaker, SF_TRANSIT_LANDMARK_PINS } from "../art/index.js";
import { PHONE_FRIEND_CONTACT_IDS, type PhoneFriendContactId } from "../contracts/characters.js";
import { CANONICAL_ZONES } from "../contracts/zones.js";
import {
  dayNightBlock,
  deriveObjectives,
  selectPhoneTree,
  useCharacters,
  useGameStore,
  useTokenResolver,
  type DayNightBlock,
} from "../state/index.js";
import { unlockAudio } from "./audio.js";
import { Glyph, PHONE_CONTACT_LABEL_TOKENS, timeOfDayLabel } from "./common.js";

/**
 * The phone's copy of the brass alarm clock: appears once the clock is wound, and shifts day and
 * night wherever the story allows it, with the reason when it does not.
 */
export function DayNightControl() {
  const progress = useGameStore((state) => state.progress);
  const shiftDayNight = useGameStore((state) => state.shiftDayNight);
  const resolve = useTokenResolver();
  const target = progress.timeOfDay === "night" ? "day" : "night";
  const block = dayNightBlock(progress, target);
  if (block === "unwound") return null;

  const place = SF_TRANSIT_LANDMARK_PINS[CANONICAL_ZONES[progress.zoneId].landmarkId].label;
  const reasons: Readonly<Record<Exclude<DayNightBlock, "unwound">, string>> = {
    away_from_clock: "Only the bedroom alarm clock can do that.",
    era: "There is no skipping ahead in {{throwbackProtagonist.era}}.",
    isolation: "Not now. Finish what is in front of you first.",
    zone_time: `${place} is ${target === "day" ? "night" : "day"}-only. Try again somewhere else.`,
  };

  return (
    <div className="nd-card nd-daynight">
      <p>
        <strong>Case clock</strong>{" "}
        <span className="nd-muted">It is {resolve(timeOfDayLabel(progress))}.</span>
      </p>
      <button
        type="button"
        className="nd-btn nd-hud-interactive"
        data-shift-to={target}
        disabled={block !== null}
        onClick={() => {
          unlockAudio();
          shiftDayNight(target);
        }}
      >
        Switch to {target}
      </button>
      {block && <p className="nd-muted" role="status">{resolve(reasons[block])}</p>}
    </div>
  );
}

/**
 * Sleuth Cell Phone: call Dad, the partner, the best friends, the brother detectives or the
 * client (voiced trees in `src/data/scripts/phone_hints/`), plus the story DAG's progressive
 * text hints. Amateur Sleuth reveals three tiers one tap at a time; Master Sleuth only ever
 * gets in-character banter.
 */
export function SleuthPhone() {
  const progress = useGameStore((state) => state.progress);
  const closePanel = useGameStore((state) => state.closePanel);
  const callContact = useGameStore((state) => state.callContact);
  const requestHint = useGameStore((state) => state.requestHint);
  const characters = useCharacters();
  const resolve = useTokenResolver();
  const objectives = useMemo(() => deriveObjectives(progress), [progress]);
  const amateur = progress.sleuthMode === "amateur";

  const threadsFor = (contactId: PhoneFriendContactId) =>
    objectives.filter((objective) => objective.hintChain?.amateur.phoneContactId === contactId);

  return (
    <div
      className="nd-scrim"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) closePanel();
      }}
    >
      <section
        className="nd-hud-frame nd-phone"
        role="dialog"
        aria-modal="true"
        aria-label="Sleuth cell phone"
      >
        <header className="nd-panel__header">
          <h2 className="nd-hud-heading nd-panel__title">Contacts</h2>
          <button type="button" className="nd-btn nd-hud-interactive" onClick={closePanel}>
            <Glyph action="cancel" context="menu" />
            Hang up
          </button>
        </header>
        <div className="nd-panel__body">
          <DayNightControl />
          <ul className="nd-list">
            {PHONE_FRIEND_CONTACT_IDS.map((contactId) => {
              const badge = resolvePortraitForSpeaker(contactId, "neutral", characters);
              const reachable = selectPhoneTree(progress, contactId) !== undefined;
              const threads = threadsFor(contactId);
              return (
                <li key={contactId} className="nd-card">
                  <button
                    type="button"
                    className="nd-btn nd-contact nd-hud-interactive"
                    disabled={!reachable}
                    onClick={() => {
                      unlockAudio();
                      callContact(contactId);
                    }}
                  >
                    {badge ? <img src={badge.src} alt={badge.alt} /> : <span aria-hidden="true">☎</span>}
                    <span>
                      <strong>{resolve(PHONE_CONTACT_LABEL_TOKENS[contactId])}</strong>
                    </span>
                    <span aria-hidden="true">Call ›</span>
                  </button>

                  {threads.map((objective) => {
                    const chain = objective.hintChain;
                    if (!chain) return null;
                    if (!amateur) {
                      return (
                        <p key={chain.chainId} className="nd-sms">
                          {resolve(chain.master.loreOnlyPhoneBanter)}
                        </p>
                      );
                    }
                    const revealed = progress.revealedHintTiers[chain.chainId] ?? 0;
                    return (
                      <div key={chain.chainId}>
                        <p className="nd-muted">{resolve(chain.amateur.notebookChecklistLabel)}</p>
                        {chain.amateur.progressiveHints.slice(0, revealed).map((hint, tier) => (
                          <p key={tier} className="nd-sms">
                            {resolve(hint)}
                          </p>
                        ))}
                        {revealed < 3 && (
                          <button
                            type="button"
                            className="nd-btn nd-btn--quiet nd-hud-interactive"
                            onClick={() => requestHint(chain.chainId)}
                          >
                            {revealed === 0 ? "Text for a hint" : `Ask for more (${revealed}/3)`}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    </div>
  );
}
