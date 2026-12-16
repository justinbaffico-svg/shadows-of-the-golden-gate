import type { SleuthMode } from "../../../contracts/puzzles.js";
import { WATCH_ENTRIES, watchHour } from "./model.js";

export const WATCH_RULE = "Three semaphore pennants read PORT · STARBOARD · PORT. Shipboard bells mark half-hours within each four-hour watch.";

export function WorldWatchLog({ mode }: { mode: SleuthMode }) {
  return (
    <>
      <p>{WATCH_RULE}</p>
      <WatchLog mode={mode} />
    </>
  );
}

export function WatchLog({ mode }: { mode: SleuthMode }) {
  return (
    <>
      <b>1851 watch log</b>
      {WATCH_ENTRIES.map((e, i) => (
        <p key={e.watch}>
          {i + 1}. {e.bells} bells of the {e.watch} ·{" "}
          {e.direction < 0 ? "PORT" : "STARBOARD"} pennant
        </p>
      ))}
      {mode === "amateur" ? (
        <table>
          <thead>
            <tr>
              <th>Watch</th>
              <th>Begins</th>
              <th>Bells → dial</th>
            </tr>
          </thead>
          <tbody>
            {WATCH_ENTRIES.map((e) => (
              <tr key={e.watch}>
                <td>{e.watch}</td>
                <td>{e.start}:00</td>
                <td>
                  {e.bells} bells → {watchHour(e)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p>
          Standing orders: Middle 00:00–04:00; Morning 04:00–08:00; Forenoon
          08:00–12:00; Afternoon 12:00–16:00; Dog watches 16:00–20:00; First
          20:00–24:00. The brass dial records the twenty-four-hour clock.
        </p>
      )}
    </>
  );
}
