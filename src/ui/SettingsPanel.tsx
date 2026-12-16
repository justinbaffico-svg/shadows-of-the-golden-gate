import { useState } from "react";
import {
  AUDIO_BUS_KEYS,
  GRAPHICS_PRESET_SETTINGS,
  HUD_DENSITY_SETTINGS,
  MANUAL_SAVE_SLOT_IDS,
  MOUSE_SENSITIVITY_RANGE,
  saveSlotLabel,
  PUZZLE_VIEW_SETTINGS,
  SAVE_LABEL_MAX_LENGTH,
  UI_SCALE_LABELS,
  UI_SCALE_STEPS,
  useGameStore,
  useSettings,
  useTokenResolver,
  type AudioBusKey,
  type GraphicsPresetSetting,
  type HudDensitySetting,
  type PuzzleViewSetting,
} from "../state/index.js";
import { CANONICAL_ZONES } from "../contracts/zones.js";
import { GRAPHICS_QUALITY_HARD_CAPS } from "../contracts/graphics.js";
import { PanelFrame, formatPlayTime } from "./common.js";
import { useFullscreen } from "./fullscreen.js";
import { devToolsEnabled } from "./devTools.js";
import { SaveBackup } from "./SaveBackup.js";

/** What the player is about to lose: `"Before the safe", Act II, Fisherman's Wharf, 1h 5m played`. */
export function overwriteDetail(
  summary: { readonly act: number; readonly playSeconds: number; readonly label?: string },
  zoneTitle: string,
): string {
  const where = `Act ${["", "I", "II", "III", "IV", "V"][summary.act]}, ${zoneTitle}, ${formatPlayTime(summary.playSeconds)} played`;
  return summary.label ? `"${summary.label}", ${where}` : where;
}

const BUS_LABELS: Readonly<Record<AudioBusKey, string>> = {
  voice: "Voices",
  ambient3d: "Fog, Surf & City",
  sfx: "Foley & Puzzles",
  music: "Mystery Score",
};

const PUZZLE_VIEW_LABELS: Readonly<Record<PuzzleViewSetting, string>> = {
  auto: "Auto",
  world: "3D device",
  panel: "Flat panel",
};

const HUD_DENSITY_LABELS: Readonly<Record<HudDensitySetting, string>> = {
  standard: "Standard",
  minimal: "Minimal",
};

const PRESET_LABELS: Readonly<Record<GraphicsPresetSetting, string>> = {
  auto: "Auto",
  mobile: "Mobile / Low",
  laptop: "Laptop / Balanced",
  high: "Desktop / High",
  ultra: "Desktop / Ultra",
};

export interface SettingsPanelProps {
  readonly onClose: () => void;
  /** In-game shows save slots and "Return to Title"; the title screen hides them. */
  readonly inGame: boolean;
}

/** Audio & Graphics Settings, shared by the Title Screen and the in-game menu. */
export function SettingsPanel({ onClose, inGame }: SettingsPanelProps) {
  const settings = useSettings((state) => state);
  const engine = useGameStore((state) => state.engine);
  const saves = useGameStore((state) => state.saves);
  const saveProfile = useGameStore((state) => state.saveProfile);
  const saveSlot = useGameStore((state) => state.saveSlot);
  const loadSlot = useGameStore((state) => state.loadSlot);
  const deleteSlot = useGameStore((state) => state.deleteSlot);
  const [notes, setNotes] = useState<Readonly<Record<string, string>>>({});
  const returnToTitle = useGameStore((state) => state.returnToTitle);
  const resolve = useTokenResolver();
  const fullscreen = useFullscreen();
  const quality = engine.graphicsQuality ?? engine.graphicsTier;
  const caps = GRAPHICS_QUALITY_HARD_CAPS[quality];

  return (
    <PanelFrame title="Audio & Graphics Settings" onClose={onClose}>
      <div className="nd-grid-2 nd-settings-grid">
        <section className="nd-card" aria-labelledby="nd-settings-audio">
          <h3 id="nd-settings-audio" className="nd-hud-heading">
            Sound
          </h3>
          {AUDIO_BUS_KEYS.map((bus) => (
            <label key={bus} className="nd-field">
              <span>{BUS_LABELS[bus]}</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.busVolumes[bus]}
                aria-valuetext={`${Math.round(settings.busVolumes[bus] * 100)} percent`}
                onChange={(event) => settings.setBusVolume(bus, Number(event.target.value))}
              />
              <button
                type="button"
                className="nd-btn nd-hud-interactive"
                aria-pressed={settings.busMuted[bus]}
                onClick={() => settings.setBusMuted(bus, !settings.busMuted[bus])}
              >
                {settings.busMuted[bus] ? "Muted" : "Mute"}
              </button>
            </label>
          ))}
          <label className="nd-field">
            <span>Subtitles</span>
            <span className="nd-muted">Word-timed captions for every line</span>
            <input
              type="checkbox"
              checked={settings.subtitles}
              onChange={(event) => settings.update({ subtitles: event.target.checked })}
            />
          </label>
          <label className="nd-setting"><input type="checkbox" checked={settings.reduceMotion} onChange={event => settings.update({reduceMotion: event.target.checked})} /> Reduce Motion <span className="nd-muted">(also stops head bob)</span></label>
          <label className="nd-setting"><input type="checkbox" checked={settings.transitVignettes} onChange={event => settings.update({transitVignettes: event.target.checked})} /> Travel vignettes</label>
        </section>

        <section className="nd-card" aria-labelledby="nd-settings-graphics">
          <h3 id="nd-settings-graphics" className="nd-hud-heading">
            Graphics
          </h3>
          <div className="nd-segmented" role="group" aria-label="Graphics preset">
            {GRAPHICS_PRESET_SETTINGS.map((preset) => (
              <button
                key={preset}
                type="button"
                className="nd-btn nd-hud-interactive"
                aria-pressed={settings.graphicsPreset === preset}
                onClick={() => settings.setGraphicsPreset(preset)}
              >
                {PRESET_LABELS[preset]}
              </button>
            ))}
          </div>
          {fullscreen.supported && (
            <label className="nd-field">
              <span>Full screen</span>
              <span className="nd-muted">{globalThis.window?.sotggDesktop ? "Press F to switch" : "Press F to switch; hold Esc to leave"}</span>
              <input type="checkbox" checked={fullscreen.active} onChange={fullscreen.toggle} />
            </label>
          )}
          <p className="nd-readout" role="status">
            Tier {engine.graphicsTier} · {engine.fps > 0 ? engine.fps.toFixed(0) : "—"} fps ·{" "}
            {(engine.trianglesPerSecond / 1_000_000).toFixed(2)}M of{" "}
            {(caps.maxTrianglesPerSecond / 1_000_000).toFixed(0)}M tris/sec · {caps.maxActivePointLights}{" "}
            lamps · {caps.maxShadowSpotOrDirLights} shadow lights
          </p>
          <p className="nd-muted">
            Auto measures a rolling two-second window and steps the tier down when the frame rate
            or triangle budget is exceeded.
          </p>
        </section>

        <section className="nd-card" aria-labelledby="nd-settings-controls">
          <h3 id="nd-settings-controls" className="nd-hud-heading">
            Navigation & Assists
          </h3>
          <div className="nd-field">
            <span>Start each room in</span>
            <div className="nd-segmented" role="group" aria-label="Preferred navigation mode">
              <button
                type="button"
                className="nd-btn nd-hud-interactive"
                aria-pressed={settings.preferredNavMode === "classic"}
                onClick={() => settings.update({ preferredNavMode: "classic" })}
              >
                Classic Point-and-Click
              </button>
              <button
                type="button"
                className="nd-btn nd-hud-interactive"
                aria-pressed={settings.preferredNavMode === "free"}
                onClick={() => settings.update({ preferredNavMode: "free" })}
              >
                3D Free-Roam
              </button>
            </div>
            <span />
          </div>
          <div className="nd-field">
            <span>Puzzle view</span>
            <div className="nd-segmented" role="group" aria-label="Puzzle view">
              {PUZZLE_VIEW_SETTINGS.map((view) => (
                <button
                  key={view}
                  type="button"
                  className="nd-btn nd-hud-interactive"
                  aria-pressed={settings.puzzleView === view}
                  onClick={() => settings.update({ puzzleView: view })}
                >
                  {PUZZLE_VIEW_LABELS[view]}
                </button>
              ))}
            </div>
            <span className="nd-muted">Auto: 3D device on Laptop and Ultra, flat panel on Mobile.</span>
          </div>
          <div className="nd-field">
            <span>HUD</span>
            <div className="nd-segmented" role="group" aria-label="HUD density">
              {HUD_DENSITY_SETTINGS.map((density) => (
                <button
                  key={density}
                  type="button"
                  className="nd-btn nd-hud-interactive"
                  aria-pressed={settings.hudDensity === density}
                  onClick={() => settings.update({ hudDensity: density })}
                >
                  {HUD_DENSITY_LABELS[density]}
                </button>
              ))}
            </div>
            <span className="nd-muted">
              Minimal fades chrome while exploring. Press U (or L2 + R2) at any time for a clean screen.
            </span>
          </div>
          <div className="nd-field">
            <span>Text &amp; HUD size</span>
            <div className="nd-segmented nd-segmented--wrap" role="group" aria-label="Text & HUD size">
              {UI_SCALE_STEPS.map((scale) => {
                const { percent, label } = UI_SCALE_LABELS[scale];
                return (
                  <button
                    key={scale}
                    type="button"
                    className="nd-btn nd-hud-interactive nd-scale-option"
                    aria-pressed={settings.uiScale === scale}
                    aria-label={`${percent} ${label}`}
                    onClick={() => settings.update({ uiScale: scale })}
                  >
                    <span>{percent}</span>
                    <small>{label}</small>
                  </button>
                );
              })}
            </div>
            <span className="nd-muted">
              Applies immediately across HUD, dialogue, subtitles, menus, and puzzles. Shortcuts: Ctrl/Cmd + = / − to step, Ctrl/Cmd + 0 to reset.
            </span>
          </div>
          <label className="nd-field">
            <span>Mouse sensitivity</span>
            <input
              type="range"
              min={MOUSE_SENSITIVITY_RANGE.min}
              max={MOUSE_SENSITIVITY_RANGE.max}
              step={0.05}
              value={settings.mouseSensitivity}
              aria-valuetext={`${settings.mouseSensitivity.toFixed(2)} times`}
              onChange={(event) => settings.update({ mouseSensitivity: Number(event.target.value) })}
            />
            <span className="nd-readout">{settings.mouseSensitivity.toFixed(2)}×</span>
          </label>
          <label className="nd-field">
            <span>Touch & controller look</span>
            <input
              type="range"
              min={0.5}
              max={2}
              step={0.1}
              value={settings.lookSensitivity}
              onChange={(event) => settings.update({ lookSensitivity: Number(event.target.value) })}
            />
            <span className="nd-readout">{settings.lookSensitivity.toFixed(1)}×</span>
          </label>
          <label className="nd-field">
            <span>Mouse-look in 3D Free-Roam</span>
            <span className="nd-muted">Click the view to capture the mouse; Esc frees it and opens the pause menu</span>
            <input
              type="checkbox"
              checked={settings.pointerLockLook}
              onChange={(event) => settings.update({ pointerLockLook: event.target.checked })}
            />
          </label>
          <label className="nd-field">
            <span>Controller cursor</span>
            <span className="nd-muted">Use the left stick as a pointer in menus and close-ups</span>
            <input
              type="checkbox"
              checked={settings.controllerCursor}
              onChange={(event) => settings.update({ controllerCursor: event.target.checked })}
            />
          </label>
          <label className="nd-field">
            <span>Invert vertical look</span>
            <span />
            <input
              type="checkbox"
              checked={settings.invertLookY}
              onChange={(event) => settings.update({ invertLookY: event.target.checked })}
            />
          </label>
          <label className="nd-field">
            <span>Shimmer Clues button</span>
            <span className="nd-muted">Pulse nearby details on small screens</span>
            <input
              type="checkbox"
              checked={settings.shimmerAssist}
              onChange={(event) => settings.update({ shimmerAssist: event.target.checked })}
            />
          </label>
          {devToolsEnabled() && engine.navDiagnostics.length > 0 && (
            <details>
              <summary className="nd-muted">Navigation diagnostics ({engine.navDiagnostics.length})</summary>
              <ul className="nd-readout">
                {engine.navDiagnostics.slice(0, 12).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </details>
          )}
        </section>

        {inGame && (
          <section className="nd-card" aria-labelledby="nd-settings-saves">
            <h3 id="nd-settings-saves" className="nd-hud-heading">
              {saveProfile === "playtest" ? "Test Case Files" : "Case Files"}
            </h3>
            {saveProfile === "playtest" && <p className="nd-muted">These slots save your test session. Your regular case files are kept separately.</p>}
            <ul className="nd-list">
              {MANUAL_SAVE_SLOT_IDS.map((slotId) => {
                const summary = saves.find((save) => save.slotId === slotId);
                const note = notes[slotId] ?? summary?.label ?? "";
                return (
                  <li key={slotId} className="nd-field">
                    <span>
                      {saveSlotLabel(slotId)}
                      <br />
                      <span className="nd-muted">
                        {summary
                          ? `${resolve(CANONICAL_ZONES[summary.zoneId].displayTitle)} · ${formatPlayTime(summary.playSeconds)} · saved ${new Date(summary.savedAtIso).toLocaleString()}`
                          : "Empty"}
                      </span>
                      <br />
                      <input
                        type="text"
                        aria-label={`Case note for ${saveSlotLabel(slotId)}`}
                        placeholder="Case note"
                        maxLength={SAVE_LABEL_MAX_LENGTH}
                        value={note}
                        onChange={(event) => setNotes({ ...notes, [slotId]: event.target.value })}
                      />
                    </span>
                    <button
                      type="button"
                      className="nd-btn nd-hud-interactive"
                      onClick={() => {
                        if (summary && !window.confirm(`Overwrite ${saveSlotLabel(slotId)} (${overwriteDetail(summary, resolve(CANONICAL_ZONES[summary.zoneId].displayTitle))})?`)) return;
                        saveSlot(slotId, note);
                        setNotes(({ [slotId]: _saved, ...rest }) => rest);
                      }}
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      className="nd-btn nd-hud-interactive"
                      disabled={!summary}
                      onClick={() => {
                        if (loadSlot(slotId)) onClose();
                      }}
                    >
                      Load
                    </button>
                    <button
                      type="button"
                      className="nd-btn nd-btn--quiet nd-hud-interactive"
                      disabled={!summary}
                      aria-label={`Delete ${saveSlotLabel(slotId)}`}
                      onClick={() => {
                        if (window.confirm(`Delete ${saveSlotLabel(slotId)}? This cannot be undone.`)) deleteSlot(slotId);
                      }}
                    >
                      Delete
                    </button>
                  </li>
                );
              })}
            </ul>
            <SaveBackup />
            <button
              type="button"
              className="nd-btn nd-btn--quiet nd-hud-interactive"
              onClick={returnToTitle}
            >
              Save & Return to Title
            </button>
          </section>
        )}
      </div>
    </PanelFrame>
  );
}
