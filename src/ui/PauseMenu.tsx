import { useState } from "react";
import { useGameStore } from "../state/index.js";
import { PanelFrame } from "./common.js";
import { useFullscreen } from "./fullscreen.js";
import { SettingsPanel } from "./SettingsPanel.js";

export type PauseView = "main" | "options";

/** What each pause-menu entry does; kept apart from the markup so the transitions are testable. */
export function nextPauseView(view: PauseView, choice: "resume" | "options" | "back"): PauseView | "closed" {
  if (choice === "resume") return "closed";
  if (choice === "options") return "options";
  return view === "options" ? "main" : "closed";
}

/**
 * The in-game pause menu: Resume, Settings / Save & Load, Full Screen and Quit to Title. Esc (or
 * the browser freeing the mouse) opens it; Resume (a click) closes it and the engine re-captures
 * mouse-look. Settings and Save / Load share the existing options panel.
 */
export function PauseMenu({ onClose }: { readonly onClose: () => void }) {
  const [view, setView] = useState<PauseView>("main");
  const returnToTitle = useGameStore((state) => state.returnToTitle);
  const fullscreen = useFullscreen();

  const go = (choice: "resume" | "options" | "back") => {
    const next = nextPauseView(view, choice);
    if (next === "closed") onClose();
    else setView(next);
  };

  if (view === "options") return <SettingsPanel inGame onClose={() => go("back")} />;

  return (
    <PanelFrame title="Paused" narrow onClose={() => go("resume")}>
      <div className="nd-list" role="menu" aria-label="Pause menu">
        <button type="button" role="menuitem" autoFocus className="nd-btn nd-hud-interactive" onClick={() => go("resume")}>
          Resume
        </button>
        <button type="button" role="menuitem" className="nd-btn nd-hud-interactive" onClick={() => go("options")}>
          Settings, Save &amp; Load
        </button>
        {fullscreen.supported && (
          <button
            type="button"
            role="menuitem"
            className="nd-btn nd-hud-interactive"
            aria-pressed={fullscreen.active}
            onClick={fullscreen.toggle}
          >
            {fullscreen.active ? "Leave Full Screen (F)" : "Full Screen (F)"}
          </button>
        )}
        <button type="button" role="menuitem" className="nd-btn nd-btn--quiet nd-hud-interactive" onClick={returnToTitle}>
          Save &amp; Quit to Title
        </button>
      </div>
    </PanelFrame>
  );
}
