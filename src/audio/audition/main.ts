import type { TimeOfDay } from "../../contracts/zones.js";
import { audibleFoghorns, gullsActive } from "../ambientEvents.js";
import { DEFAULT_AUDIO_MANIFESTS } from "../manifests.js";
import { SoundEngine, type AmbientEventInfo } from "../SoundEngine.js";

/** Dev-only audition page (`/audition.html`). Plain DOM, no framework. It is not an input of the
 * production build (vite builds index.html only) and also refuses to run outside `vite dev`. */
const root = document.getElementById("root")!;
if (!import.meta.env.DEV) {
  root.textContent = "The audio audition page is only available from the development server.";
} else {
  const zones = DEFAULT_AUDIO_MANIFESTS.zoneSoundscapes.zones;
  const logEl = document.createElement("pre"), statusEl = document.createElement("p");
  const started = performance.now(), stamp = () => `${((performance.now() - started) / 1000).toFixed(1).padStart(7)} s`;
  const log = (line: string) => { logEl.textContent = `${stamp()}  ${line}\n${logEl.textContent ?? ""}`.split("\n").slice(0, 60).join("\n"); };
  const engine = new SoundEngine({ mode: "subtitles",
    onAmbientEvent: (event: AmbientEventInfo) => log(event.kind === "foghorn" ? `horn   ${event.detail}` : `gull   ${event.detail}`) });
  let musicOn = false, active: { zoneId: string; time: TimeOfDay } | undefined;
  engine.setBusMuted("music", true);
  const setStatus = () => { statusEl.textContent = active ? `Playing ${active.zoneId} (${active.time})` : "Stopped"; };
  const button = (label: string, onClick: () => void | Promise<void>) => {
    const b = document.createElement("button"); b.type = "button"; b.textContent = label;
    b.addEventListener("click", () => { void Promise.resolve(onClick()).catch(error => log(`error ${String(error)}`)); });
    return b;
  };
  const play = async (zoneId: (typeof zones)[number]["zoneId"], time: TimeOfDay) => {
    await engine.unlock(); engine.stopZone(); engine.setWeatherAudition(undefined); engine.setZone(zoneId, time); active = { zoneId, time }; setStatus();
    log(`play   ${zoneId} ${time}`);
  };
  /** A/B the parlor weather: same zone, same bed, indoor (walls and windows) or outdoor (open air). Switching while playing crossfades in 600 ms. */
  const playParlor = async (mode: "indoor" | "outdoor") => {
    await engine.unlock();
    if (active?.zoneId !== "zone_1a_parlor") { engine.stopZone(); engine.setWeatherAudition(mode); engine.setZone("zone_1a_parlor", "day"); active = { zoneId: "zone_1a_parlor", time: "day" }; }
    else engine.setWeatherAudition(mode);
    setStatus(); log(`parlor ambience (amb_victorian_parlor_clock_rain) weather heard ${mode === "indoor" ? "INDOORS (shipped)" : "OUTDOORS (open air, comparison only)"}`);
  };
  const stop = () => { engine.stopZone(); active = undefined; setStatus(); log("stop"); };

  const style = document.createElement("style");
  style.textContent = `body{margin:0;background:#121920;color:#eee4cd;font:14px system-ui}main{max-width:980px;margin:0 auto;padding:16px}
    table{border-collapse:collapse;width:100%}td,th{padding:4px 8px;border-bottom:1px solid #2a3642;text-align:left;vertical-align:top}
    button{margin:2px;padding:4px 10px;background:#243342;color:#eee4cd;border:1px solid #3d566b;border-radius:4px;cursor:pointer}
    button:hover{background:#2f4357}pre{background:#0b1015;padding:8px;min-height:6em;max-height:16em;overflow:auto}
    .bar{position:sticky;top:0;background:#121920;padding:8px 0;border-bottom:1px solid #2a3642}small{color:#9fb0bd}`;
  document.head.append(style);

  const main = document.createElement("main"), title = document.createElement("h1"), bar = document.createElement("div");
  title.textContent = "Ambient audio audition (development only)"; bar.className = "bar";
  const musicLabel = document.createElement("label"), musicBox = document.createElement("input");
  musicBox.type = "checkbox"; musicBox.addEventListener("change", () => { musicOn = musicBox.checked; engine.setBusMuted("music", !musicOn); });
  musicLabel.append(musicBox, " music on");
  bar.append(button("Parlor ambience: indoor", () => playParlor("indoor")), button("Parlor ambience: outdoor", () => playParlor("outdoor")), button("Stop", stop), button("Trigger one foghorn", async () => {
    await engine.unlock(); const cue = engine.triggerFoghorn();
    const zone = zones.find(z => z.zoneId === active?.zoneId);
    if (cue && zone && audibleFoghorns(zone).length === 0) log(`horn   ${cue} (this zone has none; sounded from a default bearing for audition)`);
  }), button("Trigger one gull call", async () => { await engine.unlock(); engine.triggerGull(); }), musicLabel, statusEl);
  // Puzzle push-in cues (docs/12 section 7). Each play is re-rendered from a fresh seed, so repeat clicks differ.
  const puzzleBar = document.createElement("div"); puzzleBar.style.padding = "8px 0";
  const puzzleCues = [["Push-in whoosh", "sfx_puzzle_push_in_whoosh"], ["Panel settle", "sfx_puzzle_panel_settle"],
    ["Panel release", "sfx_puzzle_panel_release"], ["Return whoosh", "sfx_puzzle_camera_return_whoosh"]] as const;
  const playPuzzleCue = async (cueId: (typeof puzzleCues)[number][1]) => { await engine.unlock(); engine.playCue(cueId); log(`puzzle ${cueId}`); };
  puzzleBar.append("Puzzle cues: ");
  for (const [label, cueId] of puzzleCues) puzzleBar.append(button(label, () => playPuzzleCue(cueId)));
  puzzleBar.append(button("Full open and close", async () => {
    for (const [index, [, cueId]] of puzzleCues.entries()) {
      await playPuzzleCue(cueId); await new Promise(resolve => setTimeout(resolve, [450, 1200, 250, 0][index]!));
    }
  }));
  const hint = document.createElement("p");
  hint.innerHTML = "<small>Play starts a zone's full soundscape. Horns and gulls arrive on their real schedule (a horn every 35 to 110 s, a gull call every 25 to 90 s, much rarer at night); use the trigger buttons to hear one now. Events are logged below.</small>";

  const table = document.createElement("table");
  table.innerHTML = "<thead><tr><th>Zone</th><th>Layers</th><th>Horns</th><th>Gulls</th><th>Play</th></tr></thead>";
  const body = document.createElement("tbody");
  for (const zone of zones) {
    const row = document.createElement("tr"), actions = document.createElement("td");
    const times = (["day", "night", "storm_1907"] as const).filter(t => zone.environmentCurves[t]);
    for (const time of times) actions.append(button(`Play ${time === "storm_1907" ? "1907 storm" : time}`, () => play(zone.zoneId, time)));
    actions.append(button("Stop", stop));
    const horns = audibleFoghorns(zone), gulls = zone.seagulls;
    const cells = [`${zone.zoneId} (${zone.isOutdoor ? "outdoor" : "indoor"}, ${zone.era})`,
      [zone.ambientLayers.primary.cueId, zone.ambientLayers.secondary?.cueId].filter(Boolean).join(" + "),
      horns.length ? `${horns.length}${zone.isOutdoor ? "" : " (muffled)"}` : "none",
      gulls && gullsActive(zone, "day") ? "yes" : "no"];
    for (const text of cells) { const td = document.createElement("td"); td.textContent = text; row.append(td); }
    row.append(actions); body.append(row);
  }
  table.append(body);
  main.append(title, bar, puzzleBar, hint, logEl, table); root.append(main); setStatus();
  window.addEventListener("pagehide", () => engine.dispose());
}
