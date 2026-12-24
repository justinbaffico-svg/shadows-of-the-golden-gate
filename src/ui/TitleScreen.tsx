import { useEffect, useState } from "react";
import { useFullscreen } from "./fullscreen.js";
import { CANONICAL_ZONES } from "../contracts/zones.js";
import type { SleuthMode } from "../contracts/puzzles.js";
import {
  MANUAL_SAVE_SLOT_IDS,
  useGameStore,
  useSettings,
  useTokenResolver,
  type NavModeSetting,
  saveSlotLabel,
} from "../state/index.js";
import { currentAct } from "../state/progression.js";
import { unlockAudio } from "./audio.js";
import { formatPlayTime, timeOfDayLabel } from "./common.js";
import { SaveBackup } from "./SaveBackup.js";
import { SettingsPanel } from "./SettingsPanel.js";
import { Toasts } from "./Toasts.js";
import { devToolsEnabled } from "./devTools.js";
import { PLAYTEST_CASES } from "../state/playtest-cases.js";

type TitleView = "menu" | "new_case" | "load" | "settings";

const SLEUTH_MODE_CARDS: readonly {
  readonly mode: SleuthMode;
  readonly title: string;
  readonly blurb: string;
}[] = [
  {
    mode: "amateur",
    title: "Amateur Sleuth",
    blurb:
      "A task checklist in the notebook, shimmering hotspots, on-puzzle readouts, and friends who give three-step hints over the phone.",
  },
  {
    mode: "master",
    title: "Master Sleuth",
    blurb:
      "Open notes only. No checklist, no highlighted clues, harder mechanisms, and phone calls that stay strictly in character.",
  },
];

export const NAV_MODE_CARDS: readonly {
  readonly mode: NavModeSetting;
  readonly title: string;
  readonly blurb: string;
  readonly controls: string;
}[] = [
  {
    mode: "free",
    title: "3D Free Roam",
    blurb: "Walk each room in first person and look wherever you like.",
    controls:
      "Keyboard: WASD to walk, mouse to look. Controller: left stick walks, right stick looks. Touch: on-screen stick and drag to look.",
  },
  {
    mode: "classic",
    title: "Classic Point and Click",
    blurb: "Move between fixed camera spots and turn to look around, one view at a time.",
    controls:
      "Mouse or touch: click a spot or the screen edges. Keyboard: WASD to step, arrow keys to turn. Controller: D-pad steps, L1 and R1 turn.",
  },
];

/**
 * New-case step 2: how to move. Starts on the saved setting; the pick is written back to that same
 * setting (the in-game toggle and Settings change it later). Step 1 is the difficulty choice.
 */
export function NewCaseMovementStep({
  sleuthMode,
  initialMode,
  onBegin,
  onBack,
}: {
  readonly sleuthMode: SleuthMode;
  readonly initialMode: NavModeSetting;
  readonly onBegin: (navMode: NavModeSetting) => void;
  readonly onBack: () => void;
}) {
  const [navMode, setNavMode] = useState<NavModeSetting>(initialMode);
  const difficulty = SLEUTH_MODE_CARDS.find((card) => card.mode === sleuthMode)?.title ?? "";
  return (
    <section aria-label="Choose how to move">
      <p className="nd-muted">{difficulty}. How would you like to move? You can switch any time in play or in Settings.</p>
      <div className="nd-mode-pick" role="group" aria-label="Movement style">
        {NAV_MODE_CARDS.map((card) => (
          <button
            key={card.mode}
            type="button"
            className="nd-btn nd-hud-interactive"
            aria-pressed={navMode === card.mode}
            onClick={() => setNavMode(card.mode)}
          >
            <strong className="nd-hud-heading">{card.title}</strong>
            <small>{card.blurb}</small>
            <small className="nd-mode-pick__controls">{card.controls}</small>
          </button>
        ))}
      </div>
      <div className="nd-title__actions">
        <button
          type="button"
          className="nd-btn nd-btn--primary nd-hud-interactive"
          onClick={() => onBegin(navMode)}
        >
          Begin Case <span aria-hidden="true">›</span>
        </button>
        <button type="button" className="nd-btn nd-btn--quiet nd-hud-interactive" onClick={onBack}>
          ‹ Back
        </button>
      </div>
    </section>
  );
}

const ACT_NUMERALS = ["", "I", "II", "III", "IV", "V"] as const;

/**
 * Load Case File panel. Opens on the player's saved games. The built-in QA case files are dev-only;
 * the Checkpoints tab appears whenever the checkpoints save folder holds a usable file.
 */
export function LoadCasePanel({ onBack, devTools = devToolsEnabled() }: { readonly onBack: () => void; readonly devTools?: boolean }) {
  const [pickedView, setLoadView] = useState<"saves" | "playtest" | "checkpoints">("saves");
  const [testMode, setTestMode] = useState<SleuthMode>("amateur");
  const [testNav, setTestNav] = useState<"classic" | "free">("free");
  const [testError, setTestError] = useState("");
  const saves = useGameStore((state) => state.saves);
  const loadSlot = useGameStore((state) => state.loadSlot);
  const deleteSlot = useGameStore((state) => state.deleteSlot);
  const loadPlaytest = useGameStore((state) => state.loadPlaytest);
  const continuePlaytest = useGameStore((state) => state.continuePlaytest);
  const playtestSaves = useGameStore((state) => state.playtestSaves);
  const checkpoints = useGameStore((state) => state.checkpoints);
  const refreshCheckpoints = useGameStore((state) => state.refreshCheckpoints);
  const loadCheckpoint = useGameStore((state) => state.loadCheckpoint);
  const resolve = useTokenResolver();
  useEffect(() => refreshCheckpoints(), [refreshCheckpoints]);
  const hasCheckpoints = checkpoints.length > 0;
  const loadView = pickedView === "checkpoints" && !hasCheckpoints ? "saves" : pickedView;
  const resumeTest = playtestSaves.length > 0 &&
    <button type="button" className="nd-btn nd-hud-interactive" onClick={() => continuePlaytest()}>Resume last test session</button>;

  return (
    <section aria-label="Load a case file">
      {(devTools || hasCheckpoints) && <div className="nd-case-tabs" aria-label="Case file collection">
        <button type="button" className="nd-btn nd-hud-interactive" aria-pressed={loadView === "saves"} onClick={() => setLoadView("saves")}>Your saved case</button>
        {devTools && <button type="button" className="nd-btn nd-hud-interactive" aria-pressed={loadView === "playtest"} onClick={() => setLoadView("playtest")}>Test case files</button>}
        {hasCheckpoints && <button type="button" className="nd-btn nd-hud-interactive" aria-pressed={loadView === "checkpoints"} onClick={() => setLoadView("checkpoints")}>Checkpoints</button>}
      </div>}
      {loadView === "checkpoints" && <>
        <p className="nd-muted">Jump to a point in the story. Later files contain spoilers. A checkpoint opens as a test session and saves to the Test Case slots, never your regular case.</p>
        {resumeTest}
        <ul className="nd-list">
          {checkpoints.map(({ fileName, label, record }) => <li key={fileName}>
            <button type="button" className="nd-btn nd-hud-interactive nd-checkpoint" onClick={() => loadCheckpoint(fileName)}>
              <span>{label}</span>
              <span className="nd-muted">
                {`Act ${ACT_NUMERALS[currentAct(record.progress)]} · ${resolve(CANONICAL_ZONES[record.progress.zoneId].displayTitle)} · ${resolve(timeOfDayLabel(record.progress))}`}
              </span>
            </button>
          </li>)}
        </ul>
      </>}
      {devTools && loadView === "playtest" && <>
        <p className="nd-muted">Jump into a chapter with earlier clues and puzzles completed. Later files contain story spoilers. Test saves are separate from your regular case.</p>
        <div className="nd-case-options">
          <label>Difficulty
            <select value={testMode} onChange={(event) => setTestMode(event.target.value as SleuthMode)}>
              <option value="amateur">Amateur Sleuth</option><option value="master">Master Sleuth</option>
            </select>
          </label>
          <label>Navigation
            <select value={testNav} onChange={(event) => setTestNav(event.target.value as "classic" | "free")}>
              <option value="free">3D Free-Roam</option><option value="classic">Classic</option>
            </select>
          </label>
        </div>
        {resumeTest}
        <div className="nd-mode-pick nd-case-files">
          {PLAYTEST_CASES.map((checkpoint) => <button key={checkpoint.id} type="button" className="nd-btn nd-hud-interactive" onClick={() => {
            setTestError(loadPlaytest(checkpoint.id, testMode, testNav) ? "" : "This checkpoint is unavailable in this build. Choose another case file.");
          }}>
            <strong className="nd-hud-heading">{checkpoint.title}</strong>
            <small>{checkpoint.description}</small>
          </button>)}
        </div>
        {testError && <p role="alert">{testError}</p>}
        <p className="nd-muted">Each file starts fresh. Use Menu → Save &amp; Return to Title to keep a test session, then resume it here.</p>
      </>}
      {loadView === "saves" && <ul className="nd-list">
        {(["autosave", ...MANUAL_SAVE_SLOT_IDS] as const).map((slotId) => {
          const summary = saves.find((save) => save.slotId === slotId);
          return (
            <li key={slotId} style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                className="nd-btn nd-hud-interactive"
                style={{ flex: 1, justifyContent: "space-between", minHeight: 56 }}
                disabled={!summary}
                onClick={() => loadSlot(slotId)}
              >
                <span>{saveSlotLabel(slotId)}{summary?.label ? ` · ${summary.label}` : ""}</span>
                <span className="nd-muted">
                  {summary
                    ? `${resolve(CANONICAL_ZONES[summary.zoneId].displayTitle)} · ${
                        summary.sleuthMode === "master" ? "Master" : "Amateur"
                      } · ${formatPlayTime(summary.playSeconds)}`
                    : "Empty"}
                </span>
              </button>
              {summary && slotId !== "autosave" && (
                <button
                  type="button"
                  className="nd-btn nd-btn--quiet nd-hud-interactive"
                  aria-label={`Delete ${saveSlotLabel(slotId)}`}
                  onClick={() => {
                    if (window.confirm(`Delete ${saveSlotLabel(slotId)}? This cannot be undone.`)) deleteSlot(slotId);
                  }}
                >
                  Delete
                </button>
              )}
            </li>
          );
        })}
      </ul>}
      {loadView === "saves" && <SaveBackup />}
      <button
        type="button"
        className="nd-btn nd-btn--quiet nd-hud-interactive"
        onClick={onBack}
      >
        ‹ Back
      </button>
    </section>
  );
}

/** Title Screen: New Case (Amateur vs. Master Sleuth), Continue, Load Slot, Settings. */
export function TitleScreen() {
  const [view, setView] = useState<TitleView>("menu");
  const [pickedMode, setPickedMode] = useState<SleuthMode | null>(null);
  const preferredNavMode = useSettings((state) => state.preferredNavMode);
  const fullscreen = useFullscreen();
  const saves = useGameStore((state) => state.saves);
  const newCase = useGameStore((state) => state.newCase);
  const continueCase = useGameStore((state) => state.continueCase);
  const resolve = useTokenResolver();
  const hasSave = saves.length > 0;
  // The save Continue will open: the newest, by the same rule as `latestSave`.
  const resume = saves.reduce<(typeof saves)[number] | null>(
    (latest, save) => (!latest || save.savedAtIso > latest.savedAtIso ? save : latest), null);

  return (
    <div className="nd-ui-scale" onPointerDown={unlockAudio} onKeyDown={unlockAudio}>
      <div className="nd-title">
      <main className="nd-hud-frame nd-title__card" data-view={view}>
        <header>
          {view !== "load" && <p className="nd-title__series">{resolve("{{meta.seriesLabel}}")}</p>}
          <h1 className="nd-hud-heading nd-title__name">{view === "load" ? "Case Files" : resolve("{{meta.gameTitle}}")}</h1>
          {view !== "load" && <p className="nd-title__subtitle">
            {resolve("{{meta.gameSubtitle}} — starring {{protagonist.fullName}}")}
          </p>}
        </header>

        {view === "menu" && (
          <nav className="nd-title__menu" aria-label="Main menu">
            <button
              type="button"
              className="nd-btn nd-btn--primary nd-hud-interactive"
              onClick={() => setView("new_case")}
            >
              New Case <span aria-hidden="true">›</span>
            </button>
            <button
              type="button"
              className="nd-btn nd-hud-interactive"
              disabled={!hasSave}
              onClick={() => continueCase()}
            >
              Continue
              {resume && (
                <span className="nd-muted nd-title__resume">
                  {`Act ${ACT_NUMERALS[resume.act]} · ${resolve(CANONICAL_ZONES[resume.zoneId].displayTitle).split(" — ")[0]} · ${formatPlayTime(resume.playSeconds)}`}
                </span>
              )}
              <span aria-hidden="true">›</span>
            </button>
            <button
              type="button"
              className="nd-btn nd-hud-interactive"
              onClick={() => setView("load")}
            >
              Load Case File <span aria-hidden="true">›</span>
            </button>
            <button
              type="button"
              className="nd-btn nd-hud-interactive"
              onClick={() => setView("settings")}
            >
              Audio & Graphics Settings <span aria-hidden="true">›</span>
            </button>
            {fullscreen.supported && (
              <button
                type="button"
                className="nd-btn nd-btn--quiet nd-hud-interactive"
                aria-pressed={fullscreen.active}
                onClick={fullscreen.toggle}
              >
                {fullscreen.active ? "Exit Full Screen" : "Full Screen"} <span aria-hidden="true">⛶</span>
              </button>
            )}
          </nav>
        )}

        {view === "new_case" && pickedMode && (
          <NewCaseMovementStep
            sleuthMode={pickedMode}
            initialMode={preferredNavMode}
            onBegin={(navMode) => newCase(pickedMode, navMode)}
            onBack={() => setPickedMode(null)}
          />
        )}

        {view === "new_case" && !pickedMode && (
          <section aria-label="Choose difficulty">
            <div className="nd-mode-pick">
              {SLEUTH_MODE_CARDS.map((card) => (
                <button
                  key={card.mode}
                  type="button"
                  className="nd-btn nd-hud-interactive"
                  onClick={() => setPickedMode(card.mode)}
                >
                  <strong className="nd-hud-heading">{card.title}</strong>
                  <small>{card.blurb}</small>
                </button>
              ))}
            </div>
            <p className="nd-muted">
              Either way, the game snapshots itself before anything dangerous: a fatal mistake
              offers a Second Chance rather than ending the case.
            </p>
            <button
              type="button"
              className="nd-btn nd-btn--quiet nd-hud-interactive"
              onClick={() => setView("menu")}
            >
              ‹ Back
            </button>
          </section>
        )}

        {view === "load" && <LoadCasePanel onBack={() => setView("menu")} />}
      </main>

      {view === "settings" && <SettingsPanel inGame={false} onClose={() => setView("menu")} />}
      </div>
      <Toasts floating />
    </div>
  );
}
