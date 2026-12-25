import { evidenceFor, evidenceImage } from "../data/examine/evidence.js";
import { useMemo, useState, type ReactNode } from "react";
import { resolveDocumentPlate, resolvePortraitForSpeaker } from "../art/index.js";
import { SUSPECT_IDS } from "../contracts/characters.js";
import { CANONICAL_CLUES } from "../contracts/clues.js";
import { CANONICAL_ZONES } from "../contracts/zones.js";
import { IN_WORLD_DOCUMENTS } from "../data/scripts/index.js";
import {
  STORY_INDEX,
  currentAct,
  deriveCompletedObjectives,
  deriveObjectives,
  getDocument,
  hasMetSuspect,
  isDocumentUnlocked,
  primeSuspect,
  theoryStage,
  theoryVerdict,
  useCharacters,
  useGameStore,
  useTokenResolver,
} from "../state/index.js";
import { getSoundEngine } from "./audio.js";
import { PanelFrame } from "./common.js";

type NotebookTab = "tasks" | "clues" | "suspects" | "documents";

const TAB_LABELS: Readonly<Record<NotebookTab, string>> = {
  tasks: "Tasks",
  clues: "Clues",
  suspects: "Suspects",
  documents: "Documents",
};

function documentInline(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  let end = 0;
  // The authored documents use asterisks for emphasis and backticks for literal values.
  const formatting = /`([^`\n]+)`|\*\*((?:\*[^*\n]+\*|[^*\n])+?)\*\*|\*((?:\*\*[^*\n]+\*\*|[^*\n])+?)\*/g;
  for (const match of text.matchAll(formatting)) {
    const [source, code, strong, emphasis] = match;
    const at = match.index;
    parts.push(text.slice(end, at));
    if (code !== undefined) parts.push(<code key={at}>{code}</code>);
    else if (strong !== undefined) parts.push(<strong key={at}>{documentInline(strong)}</strong>);
    else parts.push(<em key={at}>{documentInline(emphasis!)}</em>);
    end = at + source.length;
  }
  parts.push(text.slice(end));
  return parts;
}

function documentBlockKind(line: string) {
  if (/^#{1,6} /.test(line)) return "heading";
  if (/^---+$/.test(line)) return "rule";
  if (/^\* /.test(line)) return "bullets";
  if (/^\d+\. /.test(line)) return "numbered";
  if (/^>/.test(line)) return "quote";
  if (/^\|.+\|\s*$/.test(line)) return "table";
  return "paragraph";
}

function DocumentBody({ markdown }: { markdown: string }) {
  const blocks: { kind: ReturnType<typeof documentBlockKind>; lines: string[] }[] = [];
  let block: (typeof blocks)[number] | undefined;
  for (const line of markdown.split(/\r?\n/)) {
    if (!line.trim()) {
      block = undefined;
      continue;
    }
    const kind = documentBlockKind(line);
    if (!block || kind !== block.kind || kind === "heading" || kind === "rule") {
      block = { kind, lines: [] };
      blocks.push(block);
    }
    block.lines.push(line);
  }

  return (
    <div className="nd-document__body">
      {blocks.map(({ kind, lines }, index) => {
        const first = lines[0]!;
        switch (kind) {
          case "heading": {
            const Heading = first.startsWith("####") ? "h5" : "h4";
            return <Heading key={index}>{documentInline(first.replace(/^#+ /, ""))}</Heading>;
          }
          case "rule":
            return <hr key={index} />;
          case "bullets":
          case "numbered": {
            const List = kind === "bullets" ? "ul" : "ol";
            return (
              <List key={index}>
                {lines.map((line, i) => <li key={i}>{documentInline(line.replace(/^(?:\*|\d+\.) /, ""))}</li>)}
              </List>
            );
          }
          case "quote":
            return <blockquote key={index}><p>{documentInline(lines.map((line) => line.replace(/^> ?/, "")).join("\n"))}</p></blockquote>;
          case "table": {
            const cells = (line: string) => line.trim().slice(1, -1).split("|").map((cell) => documentInline(cell.trim()));
            return (
              <div className="nd-document__table" key={index}>
                <table>
                  <thead><tr>{cells(first).map((cell, i) => <th key={i} scope="col">{cell}</th>)}</tr></thead>
                  <tbody>
                    {lines.slice(2).map((line, i) => <tr key={i}>{cells(line).map((cell, j) => <td key={j}>{cell}</td>)}</tr>)}
                  </tbody>
                </table>
              </div>
            );
          }
          default:
            return <p key={index}>{documentInline(lines.join("\n"))}</p>;
        }
      })}
    </div>
  );
}

/** The player's own theory, above the dossiers: how it works, that it is sealed, or how it held up. */
function TheoryNote() {
  const progress = useGameStore((state) => state.progress);
  const resolve = useTokenResolver();
  const prime = primeSuspect(progress);
  const stage = theoryStage(progress);
  const verdict = theoryVerdict(progress);
  const named = prime && resolve(`{{suspects.${prime}.fullName}}`);
  return (
    <section className="nd-card nd-theory" aria-label="My theory">
      <h4 className="nd-hud-heading">
        {stage === "answered" ? resolve(verdict.headline) : named ? `My theory: ${named}` : "Who did it?"}
      </h4>
      <p className="nd-muted">
        {stage === "answered"
          ? resolve(verdict.detail)
          : stage === "sealed"
            ? named
              ? "The proof is in, so this theory is sealed. The last page of the case says how it held up."
              : "The proof is in. It is too late to name a prime suspect in this case."
            : "Name one prime suspect. Change your mind as often as you like until the proof turns up. The last page of the case says how you did."}
      </p>
    </section>
  );
}

/**
 * Detective Notebook: Amateur task checklist vs. Master open notes, gathered clues, suspect
 * dossiers and the 30-document lore viewer.
 */
export function DetectiveNotebook() {
  const progress = useGameStore((state) => state.progress);
  const activeDocumentId = useGameStore((state) => state.activeDocumentId);
  const closePanel = useGameStore((state) => state.closePanel);
  const openDocument = useGameStore((state) => state.openDocument);
  const closeDocument = useGameStore((state) => state.closeDocument);
  const openExamine = useGameStore((state) => state.openExamine);
  const characters = useCharacters();
  const resolve = useTokenResolver();
  const [tab, setTab] = useState<NotebookTab>(activeDocumentId ? "documents" : "tasks");

  const amateur = progress.sleuthMode === "amateur";
  const objectives = useMemo(() => deriveObjectives(progress), [progress]);
  const completed = useMemo(() => deriveCompletedObjectives(progress), [progress]);
  const activeDocument = activeDocumentId ? getDocument(activeDocumentId) : undefined;
  const shownTab: NotebookTab = activeDocument ? "documents" : tab;
  const namePrimeSuspect = useGameStore((state) => state.namePrimeSuspect);
  const prime = primeSuspect(progress);
  const theoryOpen = theoryStage(progress) === "open";

  const tabs = (
    <div className="nd-tabs" role="tablist" aria-label="Notebook sections">
      {(Object.keys(TAB_LABELS) as NotebookTab[]).map((key) => (
        <button
          key={key}
          type="button"
          role="tab"
          className="nd-btn nd-hud-interactive"
          aria-selected={shownTab === key}
          onClick={() => {
            closeDocument();
            setTab(key);
          }}
        >
          {key === "tasks" && !amateur ? "Open Notes" : TAB_LABELS[key]}
        </button>
      ))}
    </div>
  );

  return (
    <PanelFrame
      title={resolve(`{{protagonist.firstName}}'s Notebook — Act ${currentAct(progress)}`)}
      onClose={closePanel}
      tabs={tabs}
    >
      {shownTab === "tasks" && amateur && (
        <ul className="nd-list" aria-label="Task checklist">
          {objectives.map((objective) => (
            <li key={objective.nodeId} className="nd-card nd-check" data-done="false">
              <span className="nd-check__box" aria-hidden="true" />
              <div>
                <h4>{resolve(objective.checklistLabel ?? objective.title)}</h4>
                <p>{resolve(objective.summary)}</p>
                <p className="nd-muted">{resolve(CANONICAL_ZONES[objective.zoneId].displayTitle)}</p>
              </div>
            </li>
          ))}
          {objectives.length === 0 && (
            <li className="nd-card">
              <p>
                Nothing can move forward right now. Some leads only open at a different hour —
                the brass alarm clock in the guest bedroom changes day to night.
              </p>
            </li>
          )}
          {[...completed].reverse().map((node) => (
            <li key={node.nodeId} className="nd-card nd-check" data-done="true">
              <span className="nd-check__box" aria-hidden="true">
                ✓
              </span>
              <div>
                <h4>{resolve(node.title)}</h4>
              </div>
            </li>
          ))}
        </ul>
      )}

      {shownTab === "tasks" && !amateur && (
        <div className="nd-list" aria-label="Open notes">
          <p className="nd-card">
            Master Sleuth keeps no checklist. These are the facts on the page so far; what they
            add up to is yours to work out.
          </p>
          {progress.clues.length === 0 && <p className="nd-muted">No observations recorded yet.</p>}
          {[...progress.clues].reverse().map((clueId) => (
            <article key={clueId} className="nd-card">
              <p>{resolve(CANONICAL_CLUES[clueId].notebookSummary)}</p>
            </article>
          ))}
        </div>
      )}

      {shownTab === "clues" && (
        <div className="nd-grid-2" aria-label="Gathered clues">
          {progress.clues.length === 0 && <p className="nd-muted">No clues gathered yet.</p>}
          {progress.clues.map((clueId) => {
            const clue = CANONICAL_CLUES[clueId];
            const plate = evidenceFor(clueId);
            return (
              <article key={clueId} className="nd-card">
                {plate && <button type="button" className="nd-evidence-thumb" aria-label={`Examine ${resolve(clue.title)}`}
                  onClick={() => openExamine({ kind: "evidence", id: plate })}>
                  <img src={evidenceImage(plate)} alt="" loading="lazy" />
                </button>}
                <h4 className="nd-hud-heading">{resolve(clue.title)}</h4>
                <p>{resolve(clue.notebookSummary)}</p>
                <p className="nd-muted">
                  Act {clue.act} · {resolve(CANONICAL_ZONES[clue.sourceZoneId].displayTitle)}
                </p>
              </article>
            );
          })}
        </div>
      )}

      {shownTab === "suspects" && (
        <TheoryNote />
      )}

      {shownTab === "suspects" && (
        <div className="nd-grid-2" aria-label="Suspect dossiers">
          {SUSPECT_IDS.map((suspectId) => {
            const met = hasMetSuspect(progress, suspectId);
            const entry = characters.suspects.find((suspect) => suspect.id === suspectId);
            if (!entry) return null;
            if (!met) {
              return (
                <article key={suspectId} className="nd-card">
                  <h4 className="nd-hud-heading">Not yet interviewed</h4>
                  <p className="nd-muted">{entry.stationLocation}</p>
                </article>
              );
            }
            const portrait = resolvePortraitForSpeaker(suspectId, "neutral", characters);
            const beats = progress.completedNodeIds
              .map((nodeId) => STORY_INDEX.nodesById.get(nodeId))
              .filter((node) => node?.suspectId === suspectId);
            return (
              <article key={suspectId} className="nd-card nd-dossier" data-prime={prime === suspectId || undefined}>
                {portrait && <img className="nd-portrait" src={portrait.src} alt={portrait.alt} />}
                <div>
                  <h4 className="nd-hud-heading">{entry.fullName}</h4>
                  <p>{entry.role}</p>
                  <p className="nd-muted">{entry.stationLocation}</p>
                  <p>{entry.publicPersona}</p>
                  {(theoryOpen || prime === suspectId) && (
                    <button
                      type="button"
                      className="nd-btn nd-hud-interactive nd-theory__pick"
                      aria-pressed={prime === suspectId}
                      disabled={!theoryOpen}
                      onClick={() => namePrimeSuspect(suspectId)}
                    >
                      {prime === suspectId ? "★ Prime suspect" : "Name as prime suspect"}
                    </button>
                  )}
                  {beats.length > 0 && (
                    <ul className="nd-muted">
                      {beats.map((node) => node && <li key={node.nodeId}>{resolve(node.title)}</li>)}
                    </ul>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {shownTab === "documents" && !activeDocument && (
        <ul className="nd-list" aria-label="Lore documents">
          {IN_WORLD_DOCUMENTS.map((doc) => {
            const unlocked = isDocumentUnlocked(progress, doc);
            return (
              <li key={doc.docId}>
                <button
                  type="button"
                  className="nd-btn nd-hud-interactive"
                  style={{ width: "100%", justifyContent: "space-between", textAlign: "left" }}
                  disabled={!unlocked}
                  onClick={() => openDocument(doc.docId)}
                >
                  <span>{unlocked ? resolve(doc.title) : "Undiscovered document"}</span>
                  <span className="nd-muted">
                    {unlocked
                      ? `${resolve(doc.dateLabel)}${progress.readDocumentIds.includes(doc.docId) ? "" : " · New"}`
                      : `Era ${doc.era}`}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {shownTab === "documents" && activeDocument && (
        <article className="nd-document" aria-label={resolve(activeDocument.title)}>
          <figure style={{ margin: 0 }}>
            <button
              type="button"
              className="nd-examine-plate nd-hud-interactive"
              aria-label="Examine the page"
              title="Examine the page"
              onClick={() => openExamine({ kind: "document", docId: activeDocument.docId })}
            >
              <img
                className="nd-document__plate"
                src={resolveDocumentPlate(activeDocument.docId, characters).src}
                alt={resolveDocumentPlate(activeDocument.docId, characters).alt}
              />
              <span className="nd-examine-plate__label" aria-hidden="true">
                Examine the page
              </span>
            </button>
            <figcaption className="nd-muted">
              {resolve(activeDocument.authorLabel)} · {resolve(activeDocument.dateLabel)}
            </figcaption>
          </figure>
          <div>
            <h3 className="nd-hud-heading">{resolve(activeDocument.title)}</h3>
            <DocumentBody markdown={resolve(activeDocument.bodyMarkdown)} />
            <div className="nd-dialogue__footer">
              <button
                type="button"
                className="nd-btn nd-hud-interactive"
                onClick={() => void getSoundEngine().playVoiceLine(activeDocument.spokenExcerpt)}
              >
                Read aloud
              </button>
              <button type="button" className="nd-btn nd-hud-interactive" onClick={closeDocument}>
                All documents
              </button>
            </div>
          </div>
        </article>
      )}
    </PanelFrame>
  );
}
