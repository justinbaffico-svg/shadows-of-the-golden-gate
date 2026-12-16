import { getDialogueTree, useGameStore, useTokenResolver } from "../state/index.js";
import { SPEAKER_NAME_TOKENS } from "./common.js";

/**
 * The classic "Second Chance" rewind screen. Shown after a fatal mistake; it plays the gag
 * written for that hazard (when there is one) and puts the sleuth back at the automatic
 * snapshot taken just before the hazard began.
 */
export function SecondChanceScreen() {
  const failure = useGameStore((state) => state.secondChanceFailure);
  const rewind = useGameStore((state) => state.rewindSecondChance);
  const returnToTitle = useGameStore((state) => state.returnToTitle);
  const resolve = useTokenResolver();

  const gagTree = failure?.gagTreeId ? getDialogueTree(failure.gagTreeId) : undefined;
  const gagLines = gagTree ? (gagTree.nodes[gagTree.entryNodeId]?.lines ?? []) : [];
  if (!failure) return null;

  return (
    <div className="nd-second-chance" role="alertdialog" aria-modal="true" aria-labelledby="nd-sc-title">
      <section className="nd-hud-frame nd-second-chance__card">
        <h2 id="nd-sc-title" className="nd-hud-heading nd-second-chance__title">
          Second Chance
        </h2>
        <p>{resolve(failure.reason)}</p>
        {gagLines.length > 0 && (
          <blockquote className="nd-card" style={{ margin: 0, textAlign: "left" }}>
            {gagLines.map((line) => (
              <p key={line.lineId}>
                <strong>{resolve(SPEAKER_NAME_TOKENS[line.speakerId])}:</strong> {resolve(line.text)}
              </p>
            ))}
          </blockquote>
        )}
        <p className="nd-muted">
          You will be put back a moment before it went wrong, with everything you had.
        </p>
        <div className="nd-second-chance__actions">
          <button
            type="button"
            className="nd-btn nd-btn--primary nd-hud-interactive"
            autoFocus
            data-hud-default
            onClick={() => rewind()}
          >
            Second Chance
          </button>
          <button type="button" className="nd-btn nd-btn--quiet nd-hud-interactive" onClick={returnToTitle}>
            Main Menu
          </button>
        </div>
      </section>
    </div>
  );
}
