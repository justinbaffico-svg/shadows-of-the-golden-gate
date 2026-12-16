/** Browser regression probe for Step 3.5. Run against `npm run dev`.
 * PLAYWRIGHT_MODULE may point to an existing Playwright index.mjs; no app dependency is added.
 * Uses real elapsed cinematic playback. State imports only inspect output; interactions use UI.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const baseURL = process.env.QA_URL || 'http://127.0.0.1:5186';
const output = resolve(process.env.QA_OUTPUT || 'docs/qa/step3-5-captures');
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true });
const results = await readFile(`${output}/results.json`, 'utf8').then(JSON.parse).catch(() => []);
const recordResult = result => { const index = results.findIndex(item => item.name === result.name); if (index >= 0) results.splice(index, 1); results.push(result); };
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function inspect(page) {
  return page.evaluate(async () => {
    const moduleURL = path => performance.getEntriesByType('resource').map(entry => entry.name).filter(url => new URL(url).pathname === path).at(-1) || path;
    const { gameStore } = await import(moduleURL('/src/state/game-store.ts'));
    const { getEngineRuntime } = await import(moduleURL('/src/engine/runtime/EngineRuntime.ts'));
    const state = gameStore.getState();
    return {
      phase: state.phase, progress: state.progress, dialogue: state.dialogue,
      cinematic: state.cinematic ?? null, engine: state.engine,
      nav: getEngineRuntime().controller.snapshot(),
      autosave: JSON.parse(localStorage.getItem('sotgg.save.v1.autosave') || 'null'),
      voices: window.__qaVoices || [],
    };
  });
}

function normalizeProgress(progress) {
  const { playSeconds, ...stable } = progress;
  return stable;
}

async function setup(name, { width = 1440, height = 900, touch = false, free = false, reduce = false, missingArt = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: reduce ? 'reduce' : 'no-preference', deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.addInitScript(({free, reduce}) => {
    localStorage.setItem('sotgg.settings.v1', JSON.stringify({ preferredNavMode: free ? 'free' : 'classic', reduceMotion: reduce, subtitles: false }));
  }, {free, reduce});
  if (missingArt) { await page.route('**/assets/art/storyboards/**', route => route.abort()); await page.route('**/assets/art/standees/**', route => route.abort()); }
  await page.goto(baseURL);
  await page.evaluate(async () => {
    const audioURL = performance.getEntriesByType('resource').map(entry => entry.name).filter(url => new URL(url).pathname === '/src/ui/audio.ts').at(-1) || '/src/ui/audio.ts';
    const { voiceStore } = await import(audioURL);
    window.__qaVoices = [];
    let last = '';
    voiceStore.subscribe(state => {
      const line = state.subtitle?.lineId;
      if (line && line !== last) { window.__qaVoices.push(line); last = line; }
    });
  });
  await page.getByRole('button', { name: /^New Case/ }).click();
  await page.getByRole('button', { name: /^Amateur Sleuth/ }).click();
  return {name, context, page, errors};
}

async function holdSkip(page, milliseconds = 900, touch = false) {
  const button = page.getByRole('button', { name: /hold.*skip|skip.*hold/i });
  const box = await button.boundingBox();
  assert(box, 'Skip control is visible');
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  if (touch) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{x, y}] });
    await delay(milliseconds);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
  } else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await delay(milliseconds);
    await page.mouse.up();
  }
}

async function finishOpening(page) {
  await page.getByRole('button', { name: /Start with the shattered Civil War display case/ }).click();
  for (let i = 0; i < 5; i++) {
    if (!(await inspect(page)).dialogue) break;
    await page.getByRole('button', { name: /Continue/ }).click();
    await delay(100);
  }
  for (let guard=0;guard<50 && (await inspect(page)).dialogue;guard++) await delay(100);
  assert.equal((await inspect(page)).dialogue,null);
  await delay(700);
}

try {
  if (process.env.QA_SCENARIO === 'smoke') {
    const run = await setup('desktop-smoke');
    await delay(1000);
    await run.page.screenshot({path: `${output}/desktop-smoke.png`});
    recordResult({ name: run.name, state: await inspect(run.page), errors: run.errors });
    await run.context.close();
  } else {
    const requested = (process.env.QA_SCENARIO || 'all').split(',');
    const selected = name => requested.includes('all') || requested.includes(name);
    const compare = Object.fromEntries(results.filter(item => item.threshold && item.final).map(item => [item.name, {threshold:normalizeProgress(item.threshold.progress), final:normalizeProgress(item.final.progress)}]));
    for (const options of [
      {name:'desktop-normal', playback:true},
      {name:'desktop-skip', skip:'keyboard'},
      {name:'touch-normal', width:844, height:390, touch:true, free:true, reduce:true, playback:true},
      {name:'touch-skip', width:844, height:390, touch:true, free:true, skip:'touch'},
      {name:'missing-art', missingArt:true, skip:'mouse'},
      {name:'simulated-circle', skip:'gamepad'},
      {name:'stinger', stinger:true},
    ]) {
      if (!selected(options.name)) continue;
      const run = await setup(options.name, options);
      const {page} = run;
      // Let initial WebGL shaders compile before timed input delivery through CDP.
      await delay(1000);
      const startedAt = Date.now();
      let screenshots = [];
      if (options.stinger) {
        await holdSkip(page,950);
        await finishOpening(page);
        await delay(500);
        const stingerStart = await page.evaluate(async () => {
          const moduleURL = path => performance.getEntriesByType('resource').map(entry => entry.name).filter(url => new URL(url).pathname === path).at(-1) || path;
          const {gameStore} = await import(moduleURL('/src/state/game-store.ts'));
          const {getEngineRuntime} = await import(moduleURL('/src/engine/runtime/EngineRuntime.ts'));
          const state=gameStore.getState();
          gameStore.setState({secondChance:{snapshotId:9001,hazard:{kind:'trap',flagId:'trapped_in_fort_point_magazine'},reason:'QA pre-hazard snapshot',progress:state.progress,nav:getEngineRuntime().controller.snapshot()}});
          window.__qaSecondChanceAt=null;
          const observer=new MutationObserver(()=>{if(document.querySelector('#nd-sc-title')){window.__qaSecondChanceAt=performance.now();observer.disconnect();}});
          observer.observe(document.body,{childList:true,subtree:true});
          const started=performance.now();
          gameStore.getState().triggerSecondChance('tree_act5_fail_powder_magazine_clatter');
          return started;
        });
        const stinger=page.locator('[data-cinematic-id=S2]');
        await stinger.waitFor();
        assert.equal(await stinger.getAttribute('data-letterbox'),'false');
        await page.screenshot({path:`${output}/stinger-engine.png`});
        await page.getByRole('heading',{name:'Second Chance',exact:true}).waitFor({timeout:6500});
        const elapsedMs=await page.evaluate(start=>(window.__qaSecondChanceAt ?? performance.now())-start,stingerStart);
        assert(elapsedMs<6500,`Stinger deadline exceeds scheduler allowance: ${elapsedMs}`);
        await page.screenshot({path:`${output}/stinger-second-chance.png`});
        await page.getByRole('button',{name:'Second Chance',exact:true}).click();
        assert.equal((await inspect(page)).phase,'playing');
        recordResult({name:options.name,elapsedMs,errors:run.errors,screenshots:['stinger-engine.png','stinger-second-chance.png']});
        await run.context.close();
        console.log(`stinger: passed (${Math.round(elapsedMs)}ms)`);
        continue;
      }
      if (options.playback) {
        await holdSkip(page, 200, options.touch);
        assert((await inspect(page)).cinematic, 'A short hold must not skip');
        let lastShot = '';
        while ((await inspect(page)).cinematic && Date.now() - startedAt < 220000) {
          const state = await inspect(page);
          const shot = state.cinematic?.definition?.shots[state.cinematic.shotIndex];
          if (shot && shot.id !== lastShot) {
            lastShot = shot.id;
            const name = `${options.name}-${shot.id}.png`;
            if (shot.kind === 'ENGINE') await delay(650);
            await page.screenshot({path:`${output}/${name}`});
            screenshots.push(name);
            console.log(`${options.name}: ${shot.id}`);
            if (shot.syncLineIds.length) {
              assert(await page.locator('.nd-cinema__subtitle').isVisible(), 'Cinematic subtitles remain visible when normal subtitles are disabled');
            }
          }
          await delay(200);
        }
      } else {
        if (options.missingArt) {
          await page.locator('[data-art-fallback=true]').waitFor({timeout:15000});
          await page.screenshot({path:`${output}/missing-art-fallback.png`});
          screenshots.push('missing-art-fallback.png');
        }
        if (options.skip === 'keyboard') {
          await page.keyboard.down('Space'); await delay(250); await page.keyboard.up('Space');
          assert((await inspect(page)).cinematic, 'A short Space hold must not skip');
          await page.keyboard.down('Space'); await delay(950); await page.keyboard.up('Space');
        } else if (options.skip === 'gamepad') {
          await delay(600);
          await page.evaluate(() => {
            const buttons = Array.from({length:18},()=>({pressed:false,touched:false,value:0}));
            buttons[1] = {pressed:true,touched:true,value:1};
            Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[{id:'DualSense QA simulation',index:0,connected:true,mapping:'standard',timestamp:performance.now(),buttons,axes:[0,0,0,0]}]});
          });
          await delay(950);
          await page.evaluate(() => Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[]}));
        } else await holdSkip(page, 950, options.skip === 'touch');
      }
      await page.getByRole('button', {name:/Start with the shattered Civil War display case/}).waitFor({timeout:15000});
      const threshold = await inspect(page);
      assert.equal(threshold.cinematic, null);
      assert.equal(threshold.dialogue?.phase, 'choices');
      assert.equal(threshold.nav.nodeId, 'parlor_center_rug');
      await page.screenshot({path:`${output}/${options.name}-choices.png`});
      screenshots.push(`${options.name}-choices.png`);
      if (options.playback) assert.deepEqual(threshold.voices, ['act1_opening_001','act1_opening_002','act1_opening_003','act1_opening_004','act1_opening_005','act1_opening_006']);
      await finishOpening(page);
      const final = await inspect(page);
      assert.equal(final.phase, 'playing');
      assert.equal(final.nav.nodeId, 'parlor_center_rug');
      assert.equal(final.nav.mode, options.free ? 'free' : 'classic');
      assert.equal(final.autosave?.dialogue, null);
      await page.screenshot({path:`${output}/${options.name}-gameplay.png`});
      screenshots.push(`${options.name}-gameplay.png`);
      // Verify control is usable after the handoff, then exercise the opposite nav mode.
      if (options.touch) {
        const cdp=await page.context().newCDPSession(page);
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:150,y:270}]});
        await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:150,y:200}]});
        await delay(500);
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        await cdp.detach();
      } else await page.keyboard.press('ArrowRight');
      await delay(500);
      const afterMove=await inspect(page);
      if(options.touch) assert.notDeepEqual(afterMove.nav.feet,final.nav.feet,'Free-Roam touch movement is unlocked');
      else assert.notEqual(afterMove.nav.quarterTurns,final.nav.quarterTurns,'Classic turn input is unlocked');
      await page.getByRole('button',{name:options.free ? /3D Roam/ : /Classic/}).click();
      await delay(600);
      const afterToggle=await inspect(page);
      assert.equal(afterToggle.nav.mode,options.free?'classic':'free','Navigation mode switches after cinematic handoff');
      const runtimeErrors = run.errors.filter(error => !error.includes('net::ERR_FAILED') && !error.includes('404 (Not Found)'));
      assert.deepEqual(runtimeErrors, [], 'No runtime/browser errors');
      compare[options.name] = {threshold:normalizeProgress(threshold.progress), final:normalizeProgress(final.progress)};
      recordResult({name:options.name, durationMs:Date.now()-startedAt, screenshots, voices:threshold.voices, threshold, final, navigationAfterMove:afterMove.nav, navigationAfterToggle:afterToggle.nav, errors:run.errors});
      await writeFile(`${output}/results.json`,JSON.stringify(results,null,2));
      await run.context.close();
      console.log(`${options.name}: passed`);
    }
    if(compare['desktop-normal'] && compare['desktop-skip']) assert.deepEqual(compare['desktop-normal'],compare['desktop-skip']);
    if(compare['touch-normal'] && compare['touch-skip']) assert.deepEqual(compare['touch-normal'],compare['touch-skip']);
  }
} finally {
  await writeFile(`${output}/results.json`, JSON.stringify(results, null, 2));
  await browser.close();
}
