import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";

export const dag = JSON.parse(await readFile("src/data/story-dag.json", "utf8"));
const puzzleFiles = await readdir("src/puzzles", { recursive: true });
const zone = suffix => "zone_" + suffix;
const id = suffix => "hotspot_" + suffix;

async function solutions(page, number, sleuth) {
  const path = puzzleFiles.find(path => path.includes("puzzle_" + number) && path.endsWith("/logic.ts"));
  assert(path, "No recorded UI solution for puzzle " + number);
  return page.evaluate(async ({ path, sleuth }) => {
    const exports = await import("/src/puzzles/" + path);
    const logic = Object.values(exports).find(value => typeof value?.solution === "function");
    return logic.solution(sleuth);
  }, { path, sleuth });
}

async function historyActions(page, number) {
  const taps = (...indices) => indices.map(index => ({ index }));
  const turn = (index, amount) => Array.from({ length: Math.abs(amount) }, () => ({ index, direction: Math.sign(amount) }));
  switch (number) {
    case "07": return taps(0, 1, 1, 2, 4, 4, 4, 4, 4, 4, 5);
    case "08": {
      const delays = await page.evaluate(async () => (await import("/src/puzzles/catB_history/model.ts")).HORN_SAMPLES.map(sample => sample.delay));
      return [...turn(2, 12), ...delays.flatMap((wait, i) => [
        ...(i ? taps(0, 1) : []), ...taps(3), { wait }, ...taps(3),
      ]), ...taps(4)];
    }
    case "09": return [...turn(0, 12), ...taps(1, 2, 3)];
    case "10": return [...taps(5, 0, 1, 2, 3), ...Array.from({ length: 6 }, () => [{ wait: 550 }, ...taps(4)]).flat()];
    case "11": return [...turn(0, 8), ...turn(1, 3), ...turn(2, -3), ...taps(3, 6, 4, 8, 5, 7)];
    case "12": return taps(8, 0, 9, 2, 10, 4, 11, 6, 12);
    case "13": return [
      ...taps(15),
      ...Array.from({ length: 8 }, (_, slug) => taps(slug, 8, 9, slug === 5 ? 11 : 10)).flat(),
      ...turn(12, -2), ...turn(13, -2), ...turn(14, -3),
    ];
    default: return null;
  }
}

async function solveTech(q, number, world) {
  const { page, btn, press, delay } = q;
  const dial = async (label, steps) => {
    const control = btn((steps < 0 ? "Decrease " : "Increase ") + label);
    for (let i = 0; i < Math.abs(steps); i++) await press(control);
  };
  const model = async () => {
    const path = puzzleFiles.find(path => path.includes("puzzle_" + number) && path.endsWith("/model.ts"));
    return page.evaluate(async ({ path, number }) => {
      const mod = await import("/src/puzzles/" + path);
      if (number === "20") return mod.LIDAR_EVIDENCE;
      if (number === "21") return mod.WATCH_ENTRIES.map(entry => ({ target: mod.watchHour(entry), direction: entry.direction }));
      if (number === "22") return mod.SEAMS;
      return null;
    }, { path, number });
  };
  switch (number) {
    case "19":
      await dial("AIS timeline", 1);
      await press(btn(/^Pin.*trace$/));
      if (q.name === "free") await dial("Calculated knots", 15);
      await dial("Fort receiver", 2);
      await dial("North receiver", 3);
      await dial("Pier receiver", 2);
      await dial("Divider Y", 3);
      break;
    case "20": {
      await press(btn(/RGB dashcam/));
      await dial("Intensity threshold", 10);
      let current = 0;
      for (const evidence of await model()) {
        await dial("Acquisition frame", (evidence.frame - current) / (q.name === "free" ? 1 : 10));
        await press(btn(evidence.label));
        current = evidence.frame;
      }
      break;
    }
    case "21": {
      let current = 0;
      const dialButton = page.locator('.nd-world-strip [data-ctl="dial"]');
      const lever = page.locator('.nd-world-strip [data-ctl="lever"]');
      for (const { target, direction } of await model()) {
        for (let attempts = 0; current !== target && attempts < 26; attempts++) {
          if (world) {
            await dialButton.press(direction > 0 ? "BracketRight" : "BracketLeft");
            await delay(105);
            const text = await dialButton.innerText();
            current = Number(text.match(/At (\d+)/)?.[1]);
            assert(Number.isFinite(current), "World dial state text missing.");
          } else {
            await press(btn(direction > 0 ? /STARBOARD/ : /PORT \/ Left/));
            current = (current + direction + 24) % 24;
          }
        }
        assert.equal(current, target, "Dial did not reach target detent.");
        if (world) {
          await press(lever);
          await delay(350);
          q.step("world safe lever", { dial: await dialButton.innerText(), lever: await lever.innerText() });
        } else await press(btn(/Seat tumbler/));
      }
      break;
    }
    case "22": {
      let time = 0;
      let hz = 2000;
      for (const seam of await model()) {
        await dial("Tape scrub", Math.round((seam.time - time) / 0.2));
        await dial("Frequency cursor", (seam.hz - hz) / 500);
        await press(btn(/^Tag phase seam/));
        time = seam.time;
        hz = seam.hz;
      }
      await dial("Noise-floor gain", 4);
      await dial("Voice-rejection notch", -8);
      await press(btn(/^Presidio Battery Overlook/));
      await press(btn("Compare archive profile"));
      break;
    }
    case "23":
      for (let packet = 1; packet <= 5; packet++) {
        for (let i = 0; i < (packet === 5 ? 1 : 2); i++) await press(btn(new RegExp("^Packet " + packet + ",")));
      }
      break;
    case "24":
      await press(btn(/^Port/));
      await press(btn(/^Port/));
      await dial("Throttle notch", 4);
      await delay(11800);
      break;
  }
}

async function solve(q, number, isolated = false) {
  const { page, press, btn, delay, step } = q;
  const world = await page.locator(".nd-world-strip").count() > 0;
  const ctl = id => page.locator(`[data-ctl="${id}"]`).filter({ visible: true }).first();
  const history = await historyActions(page, number);
  const tech = Number(number) >= 19;
  const actions = tech ? [] : history ?? await solutions(page, number, q.name === "free" ? "master" : "amateur");
  const input = (control, key) => ctl(control).press(key);
  const piece = async (control) => {
    const loc = ctl(control);
    await press(loc);
  };
  const slot = async control => {
    const loc = ctl(control);
    // A clipped triangle can have an unclickable bounding-box center. Test points in the
    // visible shape and click one hit by the browser, leaving the game's focus logic intact.
    await loc.scrollIntoViewIfNeeded();
    const hit = await loc.evaluate(el => {
      const r = el.getBoundingClientRect();
      for (const y of [0.5, 0.35, 0.65, 0.2, 0.8, 0.1, 0.9]) {
        for (const x of [0.5, 0.35, 0.65, 0.2, 0.8, 0.1, 0.9]) {
          const p = { x: r.left + x * r.width, y: r.top + y * r.height };
          if (el.contains(document.elementFromPoint(p.x, p.y))) return p;
        }
      }
      return null;
    });
    assert(hit, "No clickable area on " + control);
    await q.cursorClick(hit.x, hit.y);
  };
  const tapPart = async (control, x, y) => {
    await control.scrollIntoViewIfNeeded();
    const r = await control.boundingBox();
    assert(r, "Missing control rectangle");
    const p = { x: r.x + r.width * x, y: r.y + r.height * y };
    const hit = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest("button")?.dataset.ctl, p);
    const expected = await control.getAttribute("data-ctl");
    if (hit !== expected) step("control hit intercepted", { puzzle: number, expected, hit, point: p });
    await q.cursorClick(p.x, p.y);
  };
  const turn = (control, direction) => input(control, direction > 0 ? "BracketRight" : "BracketLeft");
  const historyButton = i => page.locator(`button[data-history-index="${i}"]`).first();
  step("solve puzzle " + number, { actions: number === "03" ? actions.filter(a => a.type !== "tick") : actions });
  if (tech) await solveTech(q, number, world);
  let lastBellTime;
  for (const a of actions) {
    if (history) {
      if (a.wait) await delay(a.wait);
      else if (a.direction === -1) {
        await historyButton(a.index).hover();
        await page.mouse.wheel(0, 55);
      } else await press(historyButton(a.index));
      if (!a.wait) await delay(32);
      continue;
    }
    switch (number) {
      case "02":
        if (a.type === "trim") await turn("trim", a.direction);
        else await piece(a.type === "clutch" ? "clutch" : a.type + ":" + a[a.type]);
        break;
      case "03": {
        if (a.type === "tick") break;
        const cord = ctl("cord");
        if (a.type === "press" && (lastBellTime === undefined || a.t - lastBellTime > 2200)) {
          await cord.and(page.locator(".is-live")).waitFor({ timeout: 14000 });
          const r = await cord.boundingBox();
          await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
        } else if (lastBellTime !== undefined) await delay(Math.max(0, a.t - lastBellTime - 10));
        if (a.type === "press") await page.mouse.down();
        else await page.mouse.up();
        lastBellTime = a.t;
        continue;
      }
      case "04":
        if (a.type === "tick") await delay(a.dtMs);
        else if (a.type === "trim") await turn(a.dynamo + ":" + a.part, a.direction);
        else await piece(a.type === "throw" ? "parallel" : "seat");
        break;
      case "05":
        await turn("gobo:" + a.projector, a.direction);
        break;
      case "06":
        if (a.type === "tick") break;
        if (a.type === "turn_valve") await turn("valve:" + a.valve, a.direction);
        else if (a.type === "press_sync") {
          const control = ctl("sync");
          await control.scrollIntoViewIfNeeded();
          const position = await control.boundingBox();
          for (let i = 0; i < 3 && await control.isEnabled(); i++) {
            await page.waitForFunction(() => {
              const style = document.querySelector(".p06-dial__needle")?.style.transform ?? "";
              const angle = Number(style.match(/rotate\(([0-9.]+)deg\)/)?.[1]);
              return angle >= 350 && angle < 357;
            }, null, { timeout: 10000, polling: "raf" });
            await q.cursorClick(position.x + position.width / 2, position.y + position.height / 2);
            await delay(350);
          }
        } else await piece(a.type === "seat_fuse" ? "fuse" : "switch:" + a.id);
        break;
      case "14":
        if (a.type === "tick") await delay(a.dtMs);
        else await piece("station:" + a.station);
        break;
      case "17":
        if (a.type === "fit_wheel") await piece("gate:g4");
        else if (a.type === "release_latch") await piece("latch");
        else await piece("gate:" + a.gate);
        break;
      case "18":
        if (a.type === "turn_prism") await turn("prism", a.direction);
        else if (a.type === "clamp_prism") await piece("clamp");
        else if (a.type === "pick_token") await piece("token:" + a.token);
        else if (a.type === "seat_gear") {
          await piece("gear:" + a.gear);
          await slot("spindle:" + a.spindle);
        } else await piece("crank");
        break;
      case "01": {
        if (world) {
          if (a.type === "tap_socket") await input("socket_" + a.socket, "Enter");
          else await input("blade_" + a.load, a.to === "a" ? "BracketLeft" : "BracketRight");
        } else if (a.type === "tap_socket") await piece("socket:" + a.socket);
        else {
          const edgeWorkaround = q.mobile && process.env.QA_FUSE_EDGE === "1";
          await tapPart(ctl("switch:" + a.load), edgeWorkaround ? 0.29 : 0.5, a.to === "a" ? 0.25 : 0.75);
        }
        break;
      }
      case "15":
        if (a.type === "rotate" && !q.mobile) await input("shard:" + a.shard, a.direction === -1 ? "KeyR" : "KeyE");
        if (a.type === "place") {
          await piece("shard:" + a.shard);
          const channel = "slot:" + a.slot;
          await slot(channel);
          if (q.mobile) {
            for (let i = 0; i < 3 && /rocking loose/.test(await ctl(channel).getAttribute("aria-label") ?? ""); i++) {
              await slot(channel);
              await delay(100);
            }
          }
        }
        break;
      case "16":
        if (a.type === "turn_valve") await tapPart(ctl("valve:" + a.valve), a.direction > 0 ? 0.77 : 0.23, 0.5);
        else if (a.type === "load") {
          await piece("weight:" + a.weight);
          await piece("shelf");
        }
        else await press(btn("Pull the hoist rope"));
        break;
      default:
        throw new Error("No UI input mapping for puzzle " + number);
    }
    await delay(55);
  }
  await delay(number === "18" ? 3600 : 2700);
  if (isolated) {
    assert.match(await page.locator(".preview-outcome").innerText(), /^Solved/);
    await q.still("isolated-solved", number);
  } else {
    const s = await q.read();
    assert(!s.activePuzzle, "Puzzle " + number + " remained open after its solution inputs");
    assert(!await page.locator(".nd-second-chance").count(), "Puzzle " + number + " entered Second Chance");
    await q.drain();
  }
}

export async function playRoute(q) {
  const { page, step, worldClick, still, read, btn, press, delay, drain, geometry } = q;
  const open = async (suffix, ...choices) => {
    step("interact", { hotspot: id(suffix) });
    assert(await worldClick(id(suffix), { choices }), "Could not select " + id(suffix));
  };
  const go = async (suffix, destination) => {
    await open(suffix);
    assert.equal((await read()).progress.zoneId, zone(destination), "Door " + suffix);
    await page.waitForFunction(() => ["classic", "free"].includes(window.__sotgg?.runtime.controller.state),
      null, { timeout: 12000 });
    const { snapshot, nodes, steps } = await geometry();
    if (snapshot.mode === "classic" && !nodes.some(node => node.id === snapshot.nodeId) && !steps.length) {
      step("Classic arrival has no route off previous room node", { snapshot, nodes, destination });
      await still("classic-stranded", destination);
      await page.reload();
      await q.setupObservers();
      await press(btn(/Continue/));
      await page.waitForFunction(() => !!window.__sotgg, null, { timeout: 45000 });
      await drain();
      const restored = await geometry();
      step("Classic arrival after autosave reload", { snapshot: restored.snapshot, steps: restored.steps });
      await still("classic-recovered", destination);
      assert.equal(restored.snapshot.zoneId, zone(destination));
      assert(restored.steps.length > 0 || restored.nodes.some(n => n.id === restored.snapshot.nodeId),
        "Classic arrival remained stranded after autosave reload");
    }
  };
  const flag = async value => assert((await read()).progress.flags.includes(value), "Missing flag " + value);
  const seenExamine = new Set();

  async function flip(kind, title) {
    const overlay = page.locator(".nd-examine");
    await overlay.waitFor();
    await delay(240);
    await still(kind, title + "-front");
    await press(btn("Flip", overlay));
    await delay(420);
    await still(kind, title + "-back");
    await press(btn(/Close|Step back/, overlay));
  }

  async function inspect() {
    const tray = page.getByRole("toolbar", { name: "Inventory" });
    const p = (await read()).progress;
    for (let index = 0; index < p.inventory.length; index++) {
      const item = p.inventory[index];
      if (seenExamine.has(item)) continue;
      await press(tray.getByRole("button").nth(index));
      await press(btn("Examine"));
      await flip("item", item);
      await press(btn("Close"));
      seenExamine.add(item);
    }
    await press(btn("Notebook"));
    await press(page.getByRole("tab", { name: "Documents", exact: true }));
    const docs = page.getByRole("list", { name: "Lore documents" }).getByRole("button").filter({ visible: true });
    for (let index = 0; index < await docs.count(); index++) {
      const doc = docs.nth(index);
      if (!await doc.isEnabled()) continue;
      const title = (await doc.locator("span").first().textContent()).trim();
      if (seenExamine.has(title)) continue;
      const beforeRead = (await read()).progress;
      await press(doc);
      const afterRead = await read();
      const additions = {
        inventory: afterRead.progress.inventory.filter(id => !beforeRead.inventory.includes(id)),
        clues: afterRead.progress.clues.filter(id => !beforeRead.clues.includes(id)),
        beats: afterRead.progress.completedNodeIds.filter(id => !beforeRead.completedNodeIds.includes(id)),
      };
      if (Object.values(additions).some(ids => ids.length)) {
        step("document changed case progress", { docId: afterRead.activeDocumentId, zoneId: beforeRead.zoneId, ...additions });
      }
      await press(btn("Examine the page"));
      const docId = (await read()).activeDocumentId ?? title;
      await flip("document", docId);
      await press(btn("All documents"));
      seenExamine.add(title);
    }
    await press(btn("Close"));
  }

  async function coverageSweep() {
    await drain();
    if ((await read()).activePuzzle || (await read()).panel) return;
    const { inZone } = await geometry();
    for (const h of inZone) {
      if (!h.eligible || h.target.kind !== "bark" || q.journal.steps.some(s => s.hotspot === h.id && s.targeted)) continue;
      await worldClick(h.id, { attempts: 5 });
      if ((await read()).panel) await press(btn("Close")).catch(() => {});
    }
  }

  async function saveRoundTrip() {
    const snapshot = s => {
      const p = s.progress;
      return [p.zoneId, p.inventory, p.clues, p.flags, p.completedNodeIds, p.solvedPuzzleIds, p.sleuthMode, s.engine.navMode];
    };
    const before = snapshot(await read());
    await press(btn("Menu"));
    await press(page.getByRole("menuitem", { name: "Settings, Save & Load" }));
    if (await btn("Load").first().isEnabled()) page.once("dialog", dialog => dialog.accept());
    await press(btn("Save").first());
    await still("save", "slot-one");
    await page.reload();
    await q.setupObservers();
    await press(btn(/Load Case File/));
    await press(btn("Your saved case"));
    await press(btn(/^Slot 1 /));
    await page.waitForFunction(() => window.__sotgg && !document.querySelector(".nd-level-loading"), null, { timeout: 40000 });
    await drain();
    const after = snapshot(await read());
    step("save round trip", { before, after });
    assert.deepEqual(after, before);
  }

  async function fullscreen() {
    if (q.mobile) return;
    await page.keyboard.press("KeyF");
    await delay(350);
    const active = await page.evaluate(() => !!document.fullscreenElement);
    await still("fullscreen", "after-f");
    await page.keyboard.press("KeyF");
    await delay(350);
    step("fullscreen F toggle", { entered: active, exited: !await page.evaluate(() => document.fullscreenElement) });
  }

  async function travel(landmark, destination) {
    await press(btn("Map"));
    const pin = page.locator(`button[data-landmark="${landmark}"]`);
    await still("map", landmark);
    await press(pin);
    await delay(450);
    await page.waitForFunction(destination => window.__sotgg?.gameStore.getState().progress.zoneId === destination, zone(destination), { timeout: 10000 });
    await drain();
  }

  await page.waitForFunction(() => !!window.__sotgg, null, { timeout: 45000 });
  const progressAtStart = (await read()).progress;
  const resumingCellar = process.env.QA_CONTINUE === "1" &&
    progressAtStart.zoneId === zone("1d_cellar_workshop") &&
    progressAtStart.flags.includes("solved_puzzle_01_fuse_box");
  if (process.env.QA_CONTINUE === "1" && !resumingCellar) {
    const { continueCase } = await import("./qa-playthrough-later.mjs");
    await continueCase(q, dag, solve, inspect);
    return;
  }
  if (!resumingCellar) {
    step("DAG arrival", { completed: (await read()).progress.completedNodeIds });
    await fullscreen();
    if (process.env.QA_LETTER_FIRST === "1") {
      await inspect();
      step("progress after reading summons before inspecting case", { progress: (await read()).progress });
    }
    if (!(await read()).progress.flags.includes("found_trident_cufflink")) {
      await open("1a_clue_eleanor_flight_letter");
      await open("1a_clue_smashed_case_plaque");
      await open("1a_item_silver_trident_cufflink");
    }
    await flag("found_trident_cufflink");
    await inspect();
    await open("1a_dialogue_julian_interrogation", /look into last night/i, /visitors wearing/i, /access|cellar electrical panel/i, /one more thing/i);
    await flag("cellar_access_granted_by_julian");
    if (process.env.QA_SWEEP === "1") await coverageSweep();
    await go("1a_to_1c_guest_bedroom", "1c_guest_bedroom");
    await open("1c_detective_trunk");
    await open("1c_day_night_alarm_clock");
    await flag("unlocked_alarm_clock_day_night");
    await saveRoundTrip();
    await open("1c_dialogue_phone_client_hospital_checkin");
    await open("1c_dialogue_phone_cousins_act1", /look up/i, /talk soon/i);
    if (!(await read()).progress.completedNodeIds.includes("act1_phone_cousins_background_check")) {
      await press(btn("Phone"));
      const { characters } = await page.evaluate(async () => {
        const { getCharactersConfig } = await import("/src/state/characters.ts");
        return { characters: getCharactersConfig() };
      });
      const cousins = characters?.phoneFriends?.bestFriends?.duoLabel;
      const contacts = page.locator(".nd-contact");
      const target = cousins ? contacts.filter({ hasText: cousins }) : contacts.nth(2);
      if (await target.isEnabled()) {
        await press(target);
        await drain([/look up/i, /talk soon/i]);
      }
      if ((await read()).panel) await press(btn("Hang up"));
    }
    await go("1c_to_1b_turret_library", "1b_turret_library");
    await open("1b_heritage_bookshelves");
    for (const id of ["1b_portrait_first", "1b_clue_hawthorne_family_portraits", "1b_portrait_third"]) await open(id);
    await go("1b_to_1a_parlor", "1a_parlor");
    await go("1a_to_1d_cellar_workshop", "1d_cellar_workshop");
    await open("1d_puzzle_15_stained_glass_transom");
    await solve(q, "15");
    await flag("solved_puzzle_15_stained_glass");
    for (const id of ["1d_item_glass_fuses_set", "1d_clue_knob_and_tube_wattage_tags", "1d_item_iron_sash_weights"]) await open(id);
    await inspect();
    await saveRoundTrip();
    await open("1d_puzzle_01_victorian_fuse_box");
    if (q.mobile && process.env.QA_ROTATE_AT_FUSE === "1") {
      await page.setViewportSize({ width: 844, height: 390 });
      await delay(850);
      await still("landscape-story-puzzle", "01");
      step("landscape story layout", await panelLayout(page));
    }
    await solve(q, "01");
    await flag("solved_puzzle_01_fuse_box");
  }
  await go("1d_to_1a_parlor", "1a_parlor");
  await open("1a_puzzle_16_gas_sconce_dumbwaiter_passage");
  await solve(q, "16");
  await flag("passage_1e_victorian_staircase_open");
  await go("1a_to_1e_hidden_staircase", "1e_hidden_staircase");
  await open("1e_dumbwaiter_call_bell");
  for (const id of ["1e_item_rolltop_desk_key", "1e_item_ordnance_map_half_a", "1e_clue_pythia_ai_archive_contract",
    "1e_item_sf_clipper_transit_pass", "1e_clue_julian_salvage_pawn_receipt"]) await open(id);
  await flag("snooped_julian_blueprint_closet");
  await inspect();
  await go("1e_to_1a_parlor", "1a_parlor");
  await go("1a_to_1b_turret_library", "1b_turret_library");
  for (const id of ["1b_unlock_rolltop", "1b_clue_wayfarer_steiner_sighting", "1b_item_infrared_prism_mirror"]) await open(id);
  await inspect();
  await go("1b_to_1a_parlor", "1a_parlor");
  await open("1a_dialogue_julian_interrogation", /few more questions/i, /salvage receipts/i);
  await flag("confronted_julian_salvage_debt");
  await travel("loc_2_presidio", "2a_military_archive");
  await open("2a_dialogue_act1_curator_interrogation", /looking into last/i, /need casemate access/i, /leave you to your cataloging/i);
  await open("2a_puzzle_07_presidio_wigwag_cipher");
  await solve(q, "07");
  const p = (await read()).progress;
  const pending = dag.nodes.find(n => !p.completedNodeIds.includes(n.nodeId) &&
    n.requiresNodeIds.every(id => p.completedNodeIds.includes(id)));
  step("next DAG beat", { pending });
  if (q.mobile) {
    step("Mobile Act I spot-check complete");
    return;
  }
  const { continueCase } = await import("./qa-playthrough-later.mjs");
  await continueCase(q, dag, solve, inspect);
}

async function panelLayout(page) {
  return page.locator(".nd-puzzle").evaluate(el => {
    const stage = el.querySelector(".nd-puzzle__stage");
    const board = el.querySelector(".tk-board");
    const r = el.getBoundingClientRect();
    const stageTop = stage.getBoundingClientRect().top;
    const controls = [...stage.querySelectorAll("button[data-ctl]")].map(button => {
      const box = button.getBoundingClientRect();
      return { id: button.dataset.ctl, width: box.width, height: box.height,
        bottomAtTopOfScroll: box.bottom + stage.scrollTop - stageTop };
    }).filter(button => button.width > 0);
    return {
      width: r.width, top: r.top, bottom: r.bottom, viewport: innerHeight,
      viewportWidth: innerWidth, stageHeight: stage.clientHeight,
      stageWidth: stage.clientWidth, scrollWidth: stage.scrollWidth,
      verticalOverflow: stage.scrollHeight - stage.clientHeight,
      boardTopAtTopOfScroll: board.getBoundingClientRect().top + stage.scrollTop - stageTop,
      smallTargets: controls.filter(button => button.width < 44 || button.height < 44).map(button => button.id),
      clippedAtTop: controls.filter(button => button.bottomAtTopOfScroll <= 0).map(button => button.id),
    };
  });
}

export async function mobilePuzzles(q) {
  for (const puzzle of [1, 15, 16]) {
    await q.page.goto(q.base + "/puzzles.html?puzzle=" + puzzle + "&mode=amateur");
    await q.setupObservers();
    await q.press(q.btn("Open mechanism"));
    const number = String(puzzle).padStart(2, "0");
    await q.page.locator(".nd-puzzle .tk-board").waitFor();
    await q.delay(380);
    await q.still("isolated-puzzle", number);
    const layout = await panelLayout(q.page);
    q.step("isolated layout", { puzzle: number, layout });
    try {
      await solve(q, number, true);
    } catch (error) {
      q.step("isolated puzzle failure", { puzzle: number, message: error.message.split("\n").slice(0, 9).join("\n") });
      await q.still("isolated-stop", number);
    }
  }
}
