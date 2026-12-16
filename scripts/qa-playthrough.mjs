/**
 * Normal-case browser QA. Start npx vite --port 5191 --strictPort first.
 * Usage: node scripts/qa-playthrough.mjs [classic|free|mobile|mobile-puzzles]
 * Requires Playwright Chromium and cwebp. Evidence goes into docs/qa/playthrough/.
 * QA_LANDSCAPE=1 opens a touch run at 844x390. QA_ROTATE_AT_FUSE=1 rotates a
 * portrait case inside puzzle 01. QA_FUSE_EDGE=1 tests its portrait workaround.
 * Set QA_VARIANT to retain a separate journal, QA_LETTER_FIRST=1 to reproduce
 * the case shortcut, and QA_SKIP_OPENING=1 only for repeated opening runs.
 * Optional QA_PROFILE=/absolute/temporary/profile keeps the normal browser
 * saves between runs. QA_CONTINUE=1 uses the title Continue button with
 * that profile for a supported section retry.
 */
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import assert from "node:assert/strict";
import { playRoute, mobilePuzzles } from "./qa-playthrough-route.mjs";
import { walkWaypoint } from "./qa-playthrough-walk.mjs";

const runs = process.argv.slice(2);
const base = "http://localhost:5191";
const output = "docs/qa/playthrough";
const variant = process.env.QA_VARIANT ? "-" + process.env.QA_VARIANT : "";
await mkdir(output + "/captures", { recursive: true });
const launchOptions = {
  headless: true,
  ignoreDefaultArgs: ["--enable-automation"],
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"],
};
const profile = process.env.QA_PROFILE;
assert(!profile || runs.length === 1, "Use a separate persistent profile for each run.");
assert(process.env.QA_CONTINUE !== "1" || profile, "QA_CONTINUE requires the original QA_PROFILE.");
const browser = profile ? null : await chromium.launch(launchOptions);

async function run(name) {
  const mobile = name.startsWith("mobile");
  const landscape = process.env.QA_LANDSCAPE === "1";
  const device = {
    viewport: mobile ? (landscape ? { width: 844, height: 390 } : { width: 390, height: 844 }) : { width: 1280, height: 800 },
    isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1,
  };
  const context = profile ? await chromium.launchPersistentContext(profile, { ...launchOptions, ...device }) :
    await browser.newContext(device);
  const page = context.pages()[0] ?? await context.newPage();
  page.setDefaultTimeout(6000);
  const journal = { run: name, viewport: page.viewportSize(), events: [], diagnostics: [], voice: [], steps: [] };
  let stamp = "title";
  let failure;
  let number = 0;
  let load = 0;
  let dialogueSequence = 0;
  let lastTree = null;
  page.on("domcontentloaded", () => { load++; });
  function diagnostic(kind, message) {
    journal.diagnostics.push({ at: stamp, kind, message });
  }
  page.on("console", msg => {
    if (["error", "warning"].includes(msg.type())) diagnostic(msg.type(), msg.text());
  });
  page.on("pageerror", error => diagnostic("pageerror", error.message));
  page.on("requestfailed", req => diagnostic("requestfailed", req.failure()?.errorText + " " + req.url()));
  page.on("response", res => {
    if (res.status() >= 400) diagnostic("http", res.status() + " " + res.url());
  });
  await page.exposeFunction("qaVoice", event => journal.voice.push({ at: stamp, ...event }));

  async function setupObservers() {
    await page.evaluate(async () => {
      if (window.qaRead) return;
      const { voiceStore } = await import("/src/ui/audio.ts");
      const { getDialogueTree } = await import("/src/state/catalog.ts");
      const { evidencePlate } = await import("/src/data/examine/evidence.ts");
      const { currentLine } = await import("/src/state/dialogue-runner.ts");
      window.qaRead = { slow: [], last: performance.now(), streak: [] };
      voiceStore.subscribe((state, prev) => {
        const voice = state.subtitle;
        if (!voice || voice.lineId === prev.subtitle?.lineId) return;
        const game = window.__sotgg?.gameStore.getState();
        const dialogue = game?.dialogue;
        const tree = dialogue && getDialogueTree(dialogue.treeId);
        const cinema = document.querySelector(".nd-cinema__subtitle");
        const expected = cinema?.dataset.lineId ??
          (tree && currentLine(tree, dialogue)?.lineId) ?? game?.bark?.line.lineId ??
          (game?.examineSubject?.kind === "evidence" ? evidencePlate(game.examineSubject.id).line?.lineId : undefined);
        void window.qaVoice({ actual: voice.lineId, expected, mode: voice.mode, zone: game?.progress.zoneId });
      });
      function sample(now) {
        const qa = window.qaRead;
        const elapsed = now - qa.last;
        qa.last = now;
        if (elapsed > 50) {
          qa.streak.push(Math.round(elapsed));
          if (qa.streak.length >= 5) qa.slow.push(qa.streak.slice(-5));
        } else qa.streak = [];
        requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    });
  }

  let lastObserved = null;
  const read = async () => {
    const current = await page.evaluate(() => {
      const s = window.__sotgg?.gameStore.getState();
      if (!s) return null;
      const { progress, engine, cinematic, dialogue, activePuzzle, phase, bark, panel, activeDocumentId } = s;
      return { progress, engine, cinematic, dialogue, activePuzzle, phase, bark, panel, activeDocumentId };
    });
    if (current) lastObserved = current;
    return current;
  };
  const btn = (label, scope = page) => scope.getByRole("button", { name: label, exact: typeof label === "string" });
  const press = async locator => mobile ? locator.tap() : locator.click();
  const delay = (ms = 110) => page.waitForTimeout(ms);
  const step = (action, data = {}) => {
    console.log([name, action, data.nodeId ?? data.hotspot].filter(Boolean).join(" "));
    journal.steps.push({ action, ...data });
  };
  const still = async (kind, id) => {
    stamp = kind + "-" + id;
    const file = `captures/${name}${variant}-${String(++number).padStart(3, "0")}-${stamp.replace(/[^\w-]/g, "_")}.webp`;
    const metrics = await page.evaluate(() => ({
      slow: window.qaRead?.slow.splice(0),
      missingImages: [...document.images].filter(i => i.complete && !i.naturalWidth && i.getClientRects().length).map(i => i.currentSrc || i.src),
      unresolvedTokens: document.body.innerText.match(/\{\{[^{}]+\}\}/g) ?? [],
    }));
    const frame = await page.screenshot({ type: "jpeg", quality: 83, timeout: 15000 });
    const target = output + "/" + file;
    const temporary = target + ".jpg";
    await writeFile(temporary, frame);
    try { execFileSync("cwebp", ["-quiet", "-q", "77", temporary, "-o", target]); }
    finally { await unlink(temporary); }
    journal.events.push({ kind, id, file, ...metrics });
    return file;
  };

  const seen = new Set();
  async function once(kind, id, encounter = "") {
    const key = [load, kind, id, encounter].join("/");
    if (seen.has(key)) return;
    await still(kind, id);
    seen.add(key);
  }

  async function observe() {
    const menu = page.locator(".nd-cinema");
    const deadline = Date.now() + 300000;
    while (await menu.count()) {
      assert(Date.now() < deadline, "Cinematic still visible after five minutes.");
      const id = await menu.getAttribute("data-cinematic-id").catch(() => null);
      if (!id) continue;
      const shot = await menu.getAttribute("data-shot-id").catch(() => null);
      if (shot) await once("cutscene", id + "-" + shot, (await read())?.cinematic?.token);
      if (await page.locator(".nd-cinema__credits").count()) await once("credits", "end");
      await delay(160);
    }
    const s = await read();
    if (!s) return;
    if (s.phase === "credits" || await page.locator(".nd-cinema__credits").count()) await once("credits", "end");
    if (!s.cinematic) {
      await page.locator(".nd-level-loading").waitFor({ state: "hidden", timeout: 45000 });
      if (s.progress.zoneId !== journal.lastZone) {
        journal.lastZone = s.progress.zoneId;
        await still("zone", s.progress.zoneId);
      }
    }
    const activeTree = s.dialogue?.treeId ?? null;
    if (activeTree !== lastTree) dialogueSequence++;
    lastTree = activeTree;
    if (s.dialogue && await page.locator(".nd-dialogue").count()) {
      await once("dialogue", s.dialogue.treeId + "-" + s.dialogue.nodeId, dialogueSequence);
    }
    if (s.bark && await page.locator(".nd-bark").count()) await once("bark", s.bark.barkId);
    if (s.activePuzzle) {
      await page.locator('[data-presentation="open"], .nd-puzzle[data-presentation-phase="open"]').first().waitFor({ timeout: 9000 }).catch(() => {});
      await once("puzzle", s.activePuzzle.puzzleId, s.activePuzzle.sessionId);
    }
  }

  async function drain(choices = []) {
    for (let i = 0; i < 130; ++i) {
      await observe();
      const s = await read();
      if (s?.activePuzzle || s?.panel || !s) return;
      const plate = page.locator(".nd-evidence");
      if (await plate.isVisible()) {
        await press(plate.getByRole("button", { name: "Close" }));
        continue;
      }
      const talk = page.locator(".nd-dialogue");
      if (await talk.count()) {
        const responses = talk.locator(".nd-choice");
        if (await responses.count()) {
          const labels = await responses.allTextContents();
          const index = choices.map(pattern => labels.findIndex(label => pattern.test(label))).find(n => n >= 0);
          const fresh = responses.locator("xpath=self::*[@data-seen='false']");
          const choice = index !== undefined ? responses.nth(index) : fresh.first();
          if (await choice.count()) {
            const label = await choice.innerText();
            step("response", { tree: s.dialogue?.treeId, label });
            if (index !== undefined) choices = choices.filter(pattern => !pattern.test(label));
            await press(choice);
          } else {
            const back = talk.locator(".nd-dialogue__footer").getByRole("button", { name: /Step back|Hang up/ });
            if (await back.count()) await press(back);
            else return;
          }
        } else {
          // Let the first part of the line play so asset and subtitle telemetry is recorded.
          await delay(process.env.QA_FAST_REPLAY === "1" ? 170 : 330);
          const next = btn("Continue", talk);
          if (await next.count()) await press(next).catch(() => {});
        }
      } else if (await page.locator(".nd-bark").count()) {
        await delay(320);
        await press(page.locator(".nd-bark")).catch(() => {});
      } else return;
      await delay();
    }
    throw new Error("Dialogue still open after 130 UI actions.");
  }

  async function geometry(hotspotId) {
    return page.evaluate(async hotspotId => {
      const { Vector3 } = await import("/node_modules/.vite/deps/three.js").catch(() => import("/@id/three"));
      const { ZONE_SCENES } = await import("/src/scenes/index.ts");
      const { isHotspotEligible, hotspotVerb } = await import("/src/state/hotspots.ts");
      const { camera, runtime, gameStore, renderer } = window.__sotgg;
      const p = gameStore.getState().progress;
      const scene = ZONE_SCENES[p.zoneId];
      const rig = runtime.controller;
      const snapshot = rig.snapshot();
      const rect = renderer.domElement.getBoundingClientRect();
      const h = scene.hotspots.find(h => h.hotspotId === hotspotId);
      const nodes = scene.cameraNodes.map(n => ({ id: n.nodeId, position: n.position }));
      const candidates = (rig.state === "classic" ? rig.visibleHotspots() : rig.nearbyHotspots())
        .map(x => x.hotspot.hotspotId);
      const aim = h ? runtime.anchorOf(h) : null;
      const local = aim ? new Vector3(...aim).applyMatrix4(camera.matrixWorldInverse) : null;
      const ndc = aim ? new Vector3(...aim).project(camera) : null;
      return {
        snapshot, nodes, steps: rig.availableSteps(), rig: rig.state, eye: camera.position.toArray(), direction: camera.getWorldDirection(camera.position.clone()).toArray(),
        rect: rect.toJSON(), h, aim, eligible: h && isHotspotEligible(p, h), verb: h && hotspotVerb(p, h),
        playable: candidates.includes(hotspotId),
        inZone: scene.hotspots.map(hotspot => ({
          id: hotspot.hotspotId, target: hotspot.target, condition: hotspot.condition,
          eligible: isHotspotEligible(p, hotspot), verb: hotspotVerb(p, hotspot),
        })),
        screen: ndc && local.z < 0 ? {
          x: rect.left + rect.width * (ndc.x + 1) / 2, y: rect.top + rect.height * (1 - ndc.y) / 2,
        } : null,
      };
    }, hotspotId);
  }

  async function cursorClick(x, y) {
    if (mobile) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
  }

  async function drag(dx, dy, r) {
    const x = r.left + r.width * (mobile ? 0.72 : 0.5) - dx * 0.5;
    const y = r.top + r.height * 0.55 - dy * 0.5;
    if (mobile) {
      const cdp = await context.newCDPSession(page);
      try {
        await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + dx, y: y + dy }] });
        await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      } finally { await cdp.detach(); }
    } else {
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + dx, y + dy);
      await page.mouse.up();
    }
    await delay(280);
  }

  const wrap = x => Math.atan2(Math.sin(x), Math.cos(x));
  const clamp = (x, max) => Math.max(-max, Math.min(max, x));

  async function aimAt(g, quarter = true) {
    const [x, y, z] = g.aim.map((v, i) => v - g.eye[i]);
    const yaw = wrap(Math.atan2(x, -z) - Math.atan2(g.direction[0], -g.direction[2]));
    const pitch = Math.atan2(y, Math.hypot(x, z)) - Math.asin(g.direction[1]);
    if (quarter && g.rig === "classic" && Math.abs(yaw) > 0.85) {
      const r = g.rect;
      const turn = page.locator(`.nd-turn[data-turn="${yaw > 0 ? "right" : "left"}"]`);
      if (mobile && await turn.count()) await press(turn);
      else await cursorClick(r.left + r.width * (yaw > 0 ? 0.98 : 0.02), r.top + r.height * 0.4);
      await delay(330);
    } else if (Math.abs(yaw) > 0.025 || Math.abs(pitch) > 0.025) {
      await drag(clamp(yaw / 2.4, mobile ? 0.29 : 0.56) * g.rect.width, clamp(-pitch / 2.4, 0.54) * g.rect.height, g.rect);
    }
  }

  async function worldClick(id, options = {}) {
    await drain();
    const before = await read();
    await page.waitForFunction(() => ["classic", "free"].includes(window.__sotgg?.runtime.controller.state),
      null, { timeout: 5000 }).catch(() => {});
    const limit = options.attempts ?? (name === "free" ? 210 : 32);
    const tried = new Map();
    let doorOpened = false;
    let approach;
    for (let i = 0; i < limit; ++i) {
      const g = await geometry(id);
      if (g.snapshot.zoneId !== before.progress.zoneId) {
        if (g.h?.target?.targetZoneId === g.snapshot.zoneId) journal.steps.push({ action: "walk through", hotspot: id });
        await observe();
        return true;
      }
      if (!g.h) throw new Error("Unknown hotspot " + id);
      if (!g.eligible && !options.tryGated) {
        step("hotspot currently gated or retired", { hotspot: id, geometry: g });
        return false;
      }
      const p = g.screen;
      if ((g.playable || options.tryGated) && p && p.x > g.rect.left + 2 && p.x < g.rect.right - 2 &&
        p.y > g.rect.top + 2 && p.y < g.rect.bottom - 2) {
        const clear = await page.evaluate(({ x, y }) => {
          const el = document.elementFromPoint(x, y);
          return el?.tagName === "CANVAS" || el?.classList.contains("nd-viewport");
        }, p);
        if (clear) {
          if (!mobile) {
            await page.mouse.move(p.x, p.y);
            await delay(75);
          }
          const focus = await page.evaluate(() => window.__sotgg.runtime.focusedHotspot?.hotspotId);
          await cursorClick(p.x, p.y);
          await delay(240);
          const after = await read();
          const sameZone = after?.progress.zoneId === before.progress.zoneId;
          const targeted = mobile ? g.playable : focus === id;
          journal.steps.push({ action: "world click", hotspot: id, focus, targeted, point: p,
            beforeZone: before.progress.zoneId, afterZone: after?.progress.zoneId });
          await drain(options.choices ?? []);
          if (!sameZone || targeted && g.h.target.kind !== "transition") return true;
          if (g.h.target.kind === "transition" && !doorOpened && (targeted || g.rig === "free")) {
            doorOpened = true;
            await delay(720);
            continue;
          }
        }
      }
      if (g.rig === "classic") {
        const at = g.snapshot.nodeId;
        const tries = (tried.get(at) ?? 0) + 1;
        tried.set(at, tries);
        if (tries <= 2) await aimAt(g);
        else {
          const choices = g.steps.sort((a, b) => (tried.get(a.targetId) ?? 0) - (tried.get(b.targetId) ?? 0));
          if (choices.length) {
            const d = choices[0].direction;
            const chevron = page.locator(`.nd-chevron[data-dir="${d}"]`);
            if (mobile && await chevron.count()) await press(chevron);
            else await page.keyboard.press({ forward: "KeyW", right: "KeyD", back: "KeyS", left: "KeyA" }[d]);
            await delay(480);
          } else await page.keyboard.press("ArrowRight");
        }
      } else if (g.rig === "free") {
        if (g.playable && Math.abs(g.h.position[1] - g.eye[1]) < 1.9) {
          await aimAt(g);
          continue;
        }
        const feet = g.snapshot.feet ?? g.eye;
        if (!approach || Math.hypot(approach.point[0] - feet[0], approach.point[2] - feet[2]) < 0.15 ||
            i % 5 === 0 || approach.openDoor !== doorOpened) {
          approach = await walkWaypoint(page, id);
        }
        const onGrandStair = g.snapshot.zoneId === "zone_1a_parlor" && feet[0] > 7.05 &&
          feet[1] > 0.15 && feet[1] < 4.02 && feet[2] > -3.1 && feet[2] < 3.9 &&
          (g.h.position[1] < 3 || feet[1] < 3.85);
        let target = approach?.point ?? g.h.position;
        if (onGrandStair) {
          const ascending = g.h.position[1] > 4.5;
          target = [7.53, feet[1], ascending ? Math.min(feet[2] + 0.7, 3.25) : Math.max(feet[2] - 0.7, -3.3)];
        }
        // Align with the first tread beyond the rail before climbing from the ground floor.
        if (g.snapshot.zoneId === "zone_1a_parlor" && g.h.position[1] > 4.5 &&
            feet[1] < 0.15 && feet[0] > 6.85 && feet[2] > -4.05 && feet[2] < -2.85) {
          target = Math.abs(feet[0] - 7.53) > 0.23 ? [7.53, 0, -3.60] : [feet[0], 0, -2.54];
        }
        // The bottom of the cellar's U-shaped approach comes before the door back north.
        if (g.snapshot.zoneId === "zone_1d_cellar_workshop" && g.h.target.kind !== "transition" && feet[2] > 3.65) {
          if (feet[0] > -6.13 && feet[2] < 7.91) target = [-5.42, -2.7, 8.2];
          else if (feet[0] > -6.49) target = [-6.68, -2.7, Math.max(feet[2], 8.1)];
          else target = [-6.68, -2.7, 3.25];
        }
        if (id === "hotspot_1d_to_1a_parlor" && feet[1] < -0.07) {
          if (feet[2] >= 2.6 && feet[2] < 3.75 && Math.abs(feet[0] + 6.67) < 0.75) {
            // Square up to the narrow opening before crossing its sill.
            target = Math.abs(feet[0] + 6.67) > 0.10 ? [-6.67, -2.7, feet[2]] : [-6.67, -2.7, 4.16];
          } else if (feet[2] < 3.72) {
            // Find the cellar door opening around the bench and other props.
            const throughDoor = await walkWaypoint(page, id, [-6.67, -2.7, 4.16]);
            target = throughDoor?.point ?? [-6.67, -2.7, 4.16];
          } else if (feet[0] < -6.03 && feet[2] < 7.92) {
            target = [-6.67, -2.7, 8.18];
          } else if (feet[2] > 7.8 && feet[0] < -5.59) {
            target = [-5.42, -2.7, 8.14];
          } else {
            target = [-5.42, 0, 3.35];
          }
        }
        if (id === "hotspot_3a_to_3e_sheave_vault" && approach?.openDoor) {
          // A floor hatch is approached along its treads, not along the plate's slide axis.
          if (feet[2] < 5.45 && (Math.abs(feet[0] - 3.8) > 0.31 || feet[2] < 4.18)) {
            const landing = await walkWaypoint(page, id, [3.8, 0, 5.67]);
            target = landing?.point ?? [3.8, 0, 5.67];
          } else {
            target = [3.8, -0.6, Math.abs(feet[0] - 3.8) > 0.15 ? Math.max(feet[2], 5.6) : 4.4];
          }
        }
        const westTower = id === "hotspot_4a_transition_to_4c_barbette_roof" &&
          feet[0] >= -11.5 && feet[0] <= -7.3 && feet[2] >= -16.25 && feet[2] <= -12 &&
          feet[1] >= 7.8 && feet[1] < 10.79;
        if (westTower) {
          // The last three flights turn north, west, south, and east around the tower well.
          if (feet[1] < 8.2 && feet[2] > -15.43) target = [-7.9, 8.1, -15.6];
          else if (feet[1] < 9.1 && feet[0] > -10.75) target = [-10.9, 9, -15.6];
          else if (feet[1] < 10 && feet[2] < -12.77) target = [-10.9, 9.9, -12.6];
          else target = [-7.81, 10.8, -12.6];
        }
        if (id === "hotspot_7a_transition_cellhouse_broadway" && feet[2] < -8.35 && feet[2] > -40.6) {
          // Each terrace reverses direction to line up with the next flight.
          const flights = [
            { x: -19.5, near: -8.7, far: -13.5 },
            { x: -32.5, near: -18, far: -22.9 },
            { x: -14.5, near: -27.4, far: -32.3 },
            { x: -38.5, near: -36.2, far: -41.1 },
          ];
          const flight = flights.find(f => feet[2] > f.far);
          if (flight) {
            const { x, near, far } = flight;
            target = [x, 0, Math.abs(feet[0] - x) > 0.6 && feet[2] > near - 0.1 ?
              Math.max(near, feet[2] - 0.1) : far - 0.2];
            if (x === -38.5 && feet[0] > -37.7) {
              // Give the lamp and parapet at the last terrace enough clearance.
              target = [feet[2] < -35.05 && feet[0] > -36.6 ? feet[0] : x, 6.84, -34.85];
            }
          }
        }
        if (id === "hotspot_7b_transition_brick_citadel_vault" && approach?.openDoor) {
          target = [-32, 3.5, Math.abs(feet[0] + 32) > 0.36 && feet[2] > -64.3 ?
            Math.max(feet[2], -63.6) : -72.5];
        }
        if (id === "hotspot_7a_transition_cellhouse_broadway" && feet[1] > 8.95) {
          // Walk between the guardhouses before crossing east to the cellhouse entrance.
          if (approach?.openDoor || doorOpened) target = [-32, 9, -54.8];
          else if (feet[2] > -45.9) target = [-38.5, 9, -46.2];
          else if (feet[0] < -32.4 && feet[2] > -48) target = [-32, 9, -46.5];
          else target = [-32, 9, -49.95];
        }
        const forward = Math.atan2(target[0] - feet[0], feet[2] - target[2]);
        const difference = Math.abs(wrap(forward - Math.atan2(g.direction[0], -g.direction[2])));
        const precision = onGrandStair || id === "hotspot_1d_to_1a_parlor";
        if (difference > (precision ? 0.07 : westTower ? 0.12 : 0.25)) await aimAt({ ...g, aim: [target[0], g.eye[1], target[2]] });
        else {
          await page.keyboard.down("KeyW");
          const meters = Math.hypot(target[0] - feet[0], target[2] - feet[2]);
          const walkTime = Math.min(420, Math.max(precision ? 45 : 110, (precision ? 330 : 440) * meters));
          await delay(onGrandStair ? 260 : approach?.planned || precision ? walkTime : 300);
          await page.keyboard.up("KeyW");
          await delay(90);
        }
      } else await delay(250);
      const state = await read();
      if (state?.progress.zoneId !== before.progress.zoneId) {
        journal.steps.push({ action: "walk through", hotspot: id, beforeZone: before.progress.zoneId, afterZone: state?.progress.zoneId });
        await observe();
        return state?.progress.zoneId === g.h.target.targetZoneId;
      }
    }
    const g = await geometry(id);
    step("hotspot unreachable by driver", { hotspot: id, geometry: g });
    return false;
  }

  const kit = { page, base, mobile, name, btn, press, delay, read, step, still, once, observe, drain, geometry, worldClick, cursorClick, setupObservers, journal };
  try {
    if (name === "mobile-puzzles") {
      await mobilePuzzles(kit);
    } else {
      await page.goto(base);
      await setupObservers();
      if (process.env.QA_CONTINUE === "1") {
        await press(btn(/Continue/));
        await page.waitForFunction(() => !!window.__sotgg, null, { timeout: 45000 });
        await drain();
        await playRoute(kit);
        return true;
      }
      await press(btn(/Audio & Graphics Settings/));
      await press(btn(mobile ? "Mobile / Low" : "Laptop / Balanced"));
      await press(btn(/Close/));
      await still("title", "menu");
      await press(btn(/New Case/));
      await press(btn(name === "free" ? /Master Sleuth/ : /Amateur Sleuth/));
      await press(btn(name === "free" ? /3D Free Roam/ : /Classic Point and Click/));
      await press(btn(/Begin Case/));
      await page.locator(".nd-game-root, .nd-cinema").first().waitFor({ timeout: 45000 });
      await delay(420);
      if (process.env.QA_SKIP_OPENING === "1") {
        await page.locator(".nd-cinema").waitFor();
        await once("cutscene", "C1-replay-before-skip");
        await page.keyboard.down("Space");
        await delay(1500);
        await page.keyboard.up("Space");
        step("held Space to skip repeated opening cinematic");
      }
      await drain([/start with the shattered/i]);
      await playRoute(kit);
    }
  } catch (error) {
    failure = error;
    journal.failure = String(error.message).split("\n")[0];
    journal.failureDetail = String(error.message).split("\n").slice(1, 12).join("\n").replace(/\u001b\[[0-9;]+m/g, "");
    console.error(name, journal.failure);
    await still("stop", "last-screen").catch(e => console.error(e.message));
  } finally {
    journal.end = await read().catch(() => null) ?? lastObserved;
    await writeFile(`${output}/${name}${variant}.json`, JSON.stringify(journal, null, 2).replaceAll(String.fromCharCode(8212), "\\u2014") + "\n");
    await context.close();
  }
  return !failure;
}

try {
  for (const name of runs.length ? runs : ["classic", "free", "mobile", "mobile-puzzles"]) {
    assert(["classic", "free", "mobile", "mobile-puzzles"].includes(name), "Unknown run " + name);
    if (!await run(name)) process.exitCode = 1;
  }
} finally {
  await browser?.close();
}
