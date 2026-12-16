// In-room input and framing checks. Start Vite on 5193, then run this file with Node.
// Optional arguments select a puzzle (02, 04, 06, 17), path (mouse, touch, pad, panel) and difficulty.
import { mkdir, readFile } from "node:fs/promises";
import { chromium } from "playwright";
import assert from "node:assert/strict";

const plan = JSON.parse(await readFile("docs/qa/phase5-tier-a/plan-report.json", "utf8"));
const out = "docs/qa/phase5-tier-b/wave2";
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"],
});
const [only, pathOnly, difficulty = "amateur"] = process.argv.slice(2);
const logicNames = {
  "02": "substationLogic",
  "04": "dynamoBalancerLogic",
  "06": "powerhouseLogic",
  17: "sutroSluiceLogic",
};

async function pulse(page, index) {
  await page.evaluate(async (index) => {
    const button = window.qaPad.buttons[index];
    const frames = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    button.pressed = true;
    button.value = 1;
    await frames();
    button.pressed = false;
    button.value = 0;
    await frames();
  }, index);
}

async function screen(page, id, u = 0) {
  return page.evaluate(
    ({ id, u }) => {
      const { scene, camera, renderer } = window.__sotgg;
      const mesh = scene.getObjectByName("HIT_" + id);
      mesh.geometry.computeBoundingBox();
      const box = mesh.geometry.boundingBox;
      const size = box.getSize(mesh.position.clone());
      const centre = box.getCenter(mesh.position.clone());
      const rect = renderer.domElement.getBoundingClientRect();
      const point = (x, y) => {
        const v = centre.clone();
        v.x += (x * size.x) / 2;
        v.y += (y * size.y) / 2;
        v.z = box.max.z;
        mesh.localToWorld(v).project(camera);
        return [rect.left + ((1 + v.x) * rect.width) / 2, rect.top + ((1 - v.y) * rect.height) / 2];
      };
      const lo = point(-1, -1),
        hi = point(1, 1);
      return { xy: point(u, 0), w: hi[0] - lo[0], h: lo[1] - hi[1] };
    },
    { id, u },
  );
}

async function run(n, path) {
  const mobile = path === "touch";
  const panel = path === "panel";
  const tier = mobile ? "mobile" : "laptop";
  const anchor = plan.anchors.find(
    (a) => a.puzzleId.startsWith("puzzle_" + n) && (!process.env.ANCHOR || a.hotspotId === process.env.ANCHOR),
  );
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 720 },
    hasTouch: mobile,
    isMobile: mobile,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  const writeStills =
    !process.env.NO_STILLS && !process.env.ANCHOR && difficulty === "amateur" && ["mouse", "touch"].includes(path);
  const capture = (stage) =>
    writeStills
      ? page.screenshot({ path: out + "/p" + n + "-" + tier + "-" + stage + ".jpg", quality: 85 })
      : Promise.resolve();
  try {
    if (path === "pad")
      await page.addInitScript(() => {
        window.qaPad = {
          id: "DualSense QA",
          connected: true,
          mapping: "standard",
          index: 0,
          timestamp: 0,
          axes: [0, 0, 0, 0],
          buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0, touched: false })),
        };
        Object.defineProperty(navigator, "getGamepads", { value: () => [window.qaPad] });
      });
    await page.goto("http://localhost:5193/");
    await page.waitForSelector(".nd-title, .nd-game-root", { timeout: 90000 });
    await page.evaluate(
      async ({ anchor, tier, path, difficulty }) => {
        const { gameStore } = await import("/src/state/game-store.ts");
        const { settingsStore } = await import("/src/state/settings.ts");
        const { CINEMATICS } = await import("/src/data/cinematics/index.ts");
        settingsStore.getState().update({
          preferredNavMode: "classic",
          reduceMotion: false,
          subtitles: false,
          puzzleView: path === "touch" ? "world" : path === "panel" ? "panel" : "auto",
        });
        settingsStore.getState().setGraphicsPreset(tier);
        gameStore.getState().newCase(difficulty);
        gameStore.getState().skipCinematic?.();
        gameStore.getState().skipDialogue?.();
        const { ZONE_SCENES } = await import("/src/scenes/index.ts");
        const condition =
          ZONE_SCENES[anchor.zoneId].hotspots.find((h) => h.hotspotId === anchor.hotspotId).condition ?? {};
        const { STORY_INDEX } = await import("/src/state/story-data.ts");
        const node = STORY_INDEX.nodesByPuzzle.get(anchor.puzzleId)[0];
        window.qaStoryNode = node;
        const progress = gameStore.getState().progress;
        const add = (list, extra) => [...new Set([...list, ...(extra ?? [])])];
        const requiredFlags = add(node.requiresFlags, condition.requiredFlags);
        const requiredItems = add(node.requiresItems, condition.requiredItems);
        const time =
          condition.timeOfDay ?? (node.requiredTimeOfDay === "any" ? progress.timeOfDay : node.requiredTimeOfDay);
        const clockFlag = time === "storm_1907" ? "era_is_1907" : time === "night" ? "time_is_night" : "time_is_day";
        const clockFlags = ["era_is_1907", "time_is_day", "time_is_night"];
        const flags = add(progress.flags, [...requiredFlags, clockFlag]).filter(
          (flag) => !condition.forbiddenFlags?.includes(flag) && (!clockFlags.includes(flag) || flag === clockFlag),
        );
        gameStore.setState({
          dialogue: null,
          cinematic: null,
          bark: null,
          panel: null,
          transition: null,
          toasts: [],
          seenCinematics: CINEMATICS.map((c) => c.id),
          progress: {
            ...progress,
            zoneId: anchor.zoneId,
            flags,
            everSetFlags: add(progress.everSetFlags, flags),
            inventory: add(progress.inventory, requiredItems),
            acquiredItemIds: add(progress.acquiredItemIds, requiredItems),
            completedNodeIds: add(progress.completedNodeIds, node.requiresNodeIds),
            clues: add(progress.clues, add(node.requiresClues, condition.requiredClues)),
            era: condition.era ?? node.era,
            timeOfDay: time,
          },
        });
      },
      { anchor, tier, path, difficulty },
    );
    await page.waitForFunction(
      (z) => window.__sotgg?.runtime?.controller.zoneId === z && !document.querySelector(".nd-level-loading"),
      anchor.zoneId,
      { timeout: 120000 },
    );
    await page.evaluate(
      (a) =>
        window.__sotgg.runtime.controller.restore({
          zoneId: a.zoneId,
          mode: "classic",
          nodeId: a.classic.nodeId,
          quarterTurns: a.classic.quarterTurns,
          pan: { yaw: 0, pitch: 0 },
          yaw: 0,
          pitch: 0,
        }),
      anchor,
    );
    await page.waitForTimeout(500);
    await page.addStyleTag({ content: ".nd-world-strip__dev {visibility:hidden}" });
    await capture("room");
    const actions = await page.evaluate(
      async ({ anchor, n, logicName, difficulty }) => {
        const { gameStore, runtime } = window.__sotgg;
        const category = n === "17" ? "catC_city1" : "catA_electrical";
        const logic = await import("/src/puzzles/" + category + "/" + anchor.puzzleId + "/logic.ts");
        const { worldStageStore } = await import("/src/puzzles/world/store.ts");
        window.qaWorld = worldStageStore;
        const { ZONE_SCENES } = await import("/src/scenes/index.ts");
        const hotspot = ZONE_SCENES[anchor.zoneId].hotspots.find((h) => h.hotspotId === anchor.hotspotId);
        runtime.interact(hotspot);
        const active = gameStore.getState().activePuzzle;
        if (active?.puzzleId !== anchor.puzzleId || active.replay) throw Error("Hotspot did not start a story attempt");
        return logic[logicName]
          .solution(difficulty)
          .filter((a) => a.type !== "tick")
          .map((a) => {
            switch (a.type) {
              case "relay":
                return ["relay_" + (logic.relayBoardOrder(difficulty).indexOf(a.relay) + 1), "relay:" + a.relay];
              case "pulley":
                return ["arm_" + a.pulley.toLowerCase(), "pulley:" + a.pulley];
              case "trim":
                return a.dynamo
                  ? [
                      { field: "rheostat", brush: "rocker", governor: "governor" }[a.part] + "_" + a.dynamo,
                      a.dynamo + ":" + a.part,
                      a.direction,
                    ]
                  : ["counterweight", "trim", a.direction];
              case "clutch":
                return ["clutch", "clutch"];
              case "seat_brushes":
                return ["brush_set", "seat"];
              case "throw":
                return ["parallel_switch", "parallel"];
              case "seat_fuse":
                return ["fuse", "fuse"];
              case "turn_valve":
                return ["wheel_" + a.valve, "valve:" + a.valve, a.direction];
              case "pull_switch":
                return ["blade_" + a.id, "switch:" + a.id];
              case "press_sync":
                return ["sync_button", "sync"];
              case "release_latch":
                return ["latch", "latch"];
              case "fit_wheel":
                return ["g4", "gate:g4"];
              case "turn":
                return [a.gate, "gate:" + a.gate];
              default:
                throw Error("Unknown action " + a.type);
            }
          });
      },
      { anchor, n, logicName: logicNames[n], difficulty },
    );
    if (writeStills) {
      await page.waitForTimeout(110);
      await capture("push");
    }
    await page.waitForSelector(
      panel
        ? '.nd-puzzle[data-presentation-phase="open"] [data-ctl]'
        : '.nd-world-strip[data-presentation="open"] [data-world-status="ready"]',
    );
    await page.waitForTimeout(600);
    const controls = await page.locator(".nd-world-strip [data-ctl]").evaluateAll((es) => es.map((e) => e.dataset.ctl));
    if (!panel)
      assert.equal(
        await page.evaluate(
          (a) =>
            (
              window.__sotgg.scene.getObjectByName("PZLSTAND_" + a.hotspotId) ??
              window.__sotgg.scene.getObjectByName("PZLSTAND_" + a.puzzleId)
            )?.visible,
          anchor,
        ),
        false,
        "stand-in visible or missing",
      );
    let smallest = Infinity;
    if (mobile)
      for (const id of controls) {
        const { w, h } = await screen(page, id);
        smallest = Math.min(smallest, w, h);
        assert.ok(Math.min(w, h) >= 46, id + " projects " + w + " by " + h);
      }
    if (process.env.MEASURE && !panel) {
      const stats = await page.evaluate(
        async ({ n, anchor }) => {
          const { runtime, scene } = window.__sotgg;
          const root = scene.getObjectByName("casting").parent;
          const stand =
            scene.getObjectByName("PZLSTAND_" + anchor.hotspotId) ??
            scene.getObjectByName("PZLSTAND_" + anchor.puzzleId);
          const markers =
            n === "17"
              ? ["upper", "middle", "west", "cave"].map((id) => scene.getObjectByName("PZLWATER_" + id)).filter(Boolean)
              : [];
          const sample = () =>
            new Promise((resolve) => {
              const governor = runtime.governor;
              const original = governor.endFrame;
              governor.endFrame = function (renderer, ms, visible) {
                governor.endFrame = original;
                original.call(this, renderer, ms, visible);
                resolve(
                  visible ?? { triangles: renderer.info.render.triangles, drawCalls: renderer.info.render.calls },
                );
              };
            });
          const live = await sample();
          root.visible = false;
          if (stand) stand.visible = true;
          for (const marker of markers) marker.visible = false;
          const baseline = await sample();
          root.visible = true;
          if (stand) stand.visible = false;
          for (const marker of markers) marker.visible = true;
          return { live, baseline, delta: live.drawCalls - baseline.drawCalls };
        },
        { n, anchor },
      );
      console.log("scene", anchor.zoneId, tier, JSON.stringify(stats));
      if (process.env.MEASURE === "only") return;
    }
    await capture("idle");
    for (const [i, [id, flat, delta]] of actions.entries()) {
      const button = page.locator('[data-ctl="' + flat + '"]');
      if (path === "pad") {
        for (let k = 0; k <= controls.length; k++) {
          const focused = await page.evaluate(() => document.activeElement?.dataset.ctl);
          if (focused === id) break;
          assert.ok(k < controls.length, "D-pad unable to reach " + id + " from " + focused);
          await pulse(page, controls.indexOf(focused) < controls.indexOf(id) ? 15 : 14);
        }
      }
      if (id === "sync_button")
        await page.waitForFunction(
          (panel) => {
            if (panel) {
              const needle = document.querySelector(".p06-dial__needle");
              return Math.abs(parseFloat(needle.style.transform.slice(7)) - 354) < 3;
            }
            const needle = window.__sotgg.scene.getObjectByName("PART_scope_needle");
            const degrees = (needle.rotation.z * 180) / Math.PI;
            return degrees > 2 && degrees < 10;
          },
          panel,
          { timeout: 25000, polling: "raf" },
        );
      if (id === "parallel_switch")
        await page.waitForFunction(
          (panel) =>
            panel
              ? document.querySelector(".p04-ready__label")?.textContent === "Ready"
              : window.qaWorld.getState().controls.parallel_switch === "Needles in band",
          panel,
          { timeout: 30000 },
        );
      if (panel) {
        if (delta) {
          await button.focus();
          await page.keyboard.press(delta < 0 ? "[" : "]");
        } else await button.click();
      } else if (path === "pad") await pulse(page, delta ? (delta < 0 ? 4 : 5) : 0);
      else {
        const { xy } = await screen(page, id, delta ? delta * 0.58 : 0);
        if (mobile) await page.touchscreen.tap(...xy);
        else await page.mouse.click(...xy);
      }
      if (i === Math.floor(actions.length / 2)) {
        await page.waitForTimeout(150);
        await capture("mid");
      }
    }
    if (panel)
      await page.waitForFunction(
        () => document.querySelector('.tk-board[data-status="solved"], .tk-board.is-solved, [data-status="solved"]'),
        null,
        { timeout: 8000 },
      );
    else await page.waitForFunction(() => window.qaWorld.getState().solved, null, { timeout: 4000 });
    await page.waitForTimeout(220);
    await capture("solved");
    await page.waitForFunction(
      (id) => {
        const { progress } = window.__sotgg.gameStore.getState();
        const node = window.qaStoryNode;
        return (
          progress.solvedPuzzleIds.includes(id) &&
          progress.completedNodeIds.includes(node.nodeId) &&
          node.setsFlags.every((flag) => progress.flags.includes(flag)) &&
          node.grantsItems.every((item) => progress.acquiredItemIds.includes(item)) &&
          node.consumesItems.every((item) => !progress.inventory.includes(item))
        );
      },
      anchor.puzzleId,
      { timeout: 8000 },
    );
    assert.deepEqual(errors, []);
    console.log(n, path, difficulty, "solved", mobile ? "minimum target " + smallest.toFixed(1) + " px" : "");
  } catch (e) {
    console.error(
      "FAILED",
      n,
      path,
      await page.evaluate(() => ({
        caption: document.querySelector(".nd-world-strip__caption")?.textContent,
        focused: document.activeElement?.outerHTML.slice(0, 180),
        world: window.qaWorld?.getState().controls,
      })),
      errors,
    );
    await page.screenshot({ path: "/tmp/sotgg-wave2-failed-" + n + "-" + path + ".jpg" });
    throw e;
  } finally {
    await page.close();
  }
}
try {
  for (const n of Object.keys(logicNames).sort())
    for (const path of ["mouse", "touch", "pad", "panel"])
      if ((!only || n === only || only === "all") && (!pathOnly || path === pathOnly || pathOnly === "all"))
        await run(n, path);
} finally {
  await browser.close();
}
