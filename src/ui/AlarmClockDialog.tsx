import type { CSSProperties } from "react";
import { canUseAlarmClock, useGameStore } from "../state/index.js";
import { PanelFrame, timeOfDayLabel } from "./common.js";

/**
 * The Zone 1C brass alarm clock: the reversible Day/Night switch the sleuth winds. Only shown
 * once the clock is wound, in 2026, and outside every isolation region. Once wound, the phone
 * offers the same shift away from the bedroom (`DayNightControl` in `SleuthPhone`).
 */
export function AlarmClockDialog() {
  const open = useGameStore((state) => state.alarmClockOpen);
  const progress = useGameStore((state) => state.progress);
  const shiftDayNight = useGameStore((state) => state.shiftDayNight);
  const close = useGameStore((state) => state.closeAlarmClock);
  if (!open || !canUseAlarmClock(progress)) return null;

  const isDay = progress.timeOfDay === "day";
  const face = { "--nd-clock-hour": isDay ? "300deg" : "60deg" } as CSSProperties;

  return (
    <PanelFrame title="Brass Alarm Clock" narrow onClose={close}>
      <div className="nd-list" style={{ textAlign: "center" }}>
        <div className="nd-clock-face" style={face} aria-hidden="true" />
        <p>
          It is {isDay ? "a " : ""}{timeOfDayLabel(progress).toLowerCase()}. Set the alarm to rest until{" "}
          {isDay ? "nightfall" : "morning"}?
        </p>
        <p className="nd-muted">Away from the house, your phone can do the same.</p>
        <div className="nd-second-chance__actions">
          <button
            type="button"
            className="nd-btn nd-btn--primary nd-hud-interactive"
            onClick={() => shiftDayNight(isDay ? "night" : "day")}
          >
            {isDay ? "Sleep until night" : "Sleep until day"}
          </button>
          <button type="button" className="nd-btn nd-btn--quiet nd-hud-interactive" onClick={close}>
            Leave it
          </button>
        </div>
      </div>
    </PanelFrame>
  );
}
