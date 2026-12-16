// Chapter checkpoints keep these ordinary player interactions in the test-save namespace.
import { chromium } from "playwright";
import { writeFile } from "node:fs/promises";
const url = "http://localhost:5192/";
const browser = await chromium.launch({args:["--enable-unsafe-swiftshader"]});
const output = new URL("../docs/qa/anticheese/campaign.json", import.meta.url);
const cases = ["parlor", "presidio", "wharf", "fort-point", "cliff-house", "cliff-house-1907", "palace", "alcatraz"];
const runs = [];
const button = (p, name) => p.getByRole("button", {name});
const observe = p => p.evaluate(() => {
  const handle = window.__sotgg;
  const s = handle.gameStore.getState(), g = s.progress;
  return {zone:g.zoneId, era:g.era, flags:g.flags, clues:g.clues, items:g.inventory, solved:g.solvedPuzzleIds,
    completed:g.completedNodeIds, hints:g.revealedHintTiers, feet:handle.runtime.controller.snapshot().feet,
    phase:s.phase, panel:s.panel, tree:s.dialogue?.treeId ?? null};
});
const rewards = s => JSON.stringify([s.flags,s.clues,s.items,s.solved,s.completed]);
async function picker(p) {
  await p.goto(url);
  await button(p,/Load Case File/).click();
  await button(p,/Test case files/i).click();
}
async function chapter(p, index) {
  await picker(p);
  await p.locator(".nd-case-files button").nth(index).click();
  await button(p,/3D Roam/i).waitFor();
  await p.waitForFunction(() => !!window.__sotgg?.runtime.controller.snapshot().feet);
}
async function closePanel(p) {
  const close = p.getByRole("dialog").getByRole("button", {name:/^(Close|Hang up)$/i}).first();
  await close.click();
}
try {
  for (const [i, id] of cases.entries()) {
    const context = await browser.newContext({viewport:{width:980,height:680},hasTouch:true});
    const p = await context.newPage();
    p.setDefaultTimeout(8000);
    const row = {id, errors:[]};
    runs.push(row);
    try {
      await chapter(p,i);
      row.zone = (await observe(p)).zone;
      async function check(which, fn) {
        try { row[which] = await fn(); }
        catch (e) {
          row.errors.push([which,e.message.split("\n")[0]]);
          await chapter(p,i);
        }
      }
      await check("movement", async () => {
        const trace = [(await observe(p)).feet];
        for (const keys of [["Shift","w"],["Shift","w","d"],["Shift","s","a"]]) {
          for (const k of keys) await p.keyboard.down(k);
          await p.waitForTimeout(550);
          for (const k of keys.toReversed()) await p.keyboard.up(k);
          trace.push((await observe(p)).feet);
        }
        return trace;
      });
      await check("map", async () => {
        const before = await observe(p);
        await button(p,/^Map$/).click();
        const map = p.getByRole("dialog");
        const locks = map.locator('.nd-transit-undiscovered, [aria-disabled=true],button:disabled');
        const count = await locks.count();
        if (count && await locks.first().isVisible()) {
          const box = await locks.first().boundingBox();
          if (box) await p.mouse.dblclick(box.x+box.width/2,box.y+box.height/2);
        }
        const after = await observe(p);
        await closePanel(p);
        return {count,sameZone:before.zone===after.zone,sameRewards:rewards(before)===rewards(after)};
      });
      await check("examine", async () => {
        const slot = p.locator(".nd-inventory button").first();
        if (!await slot.count()) return {details:[],reason:"Empty inventory"};
        await slot.click();
        const before = await observe(p);
        await button(p,/^Examine$/).click();
        const overlay = p.locator(".nd-examine");
        const details = [];
        for (const face of ["front","back"]) {
          if (face === "back") {
            await overlay.getByRole("button",{name:"Flip"}).click();
            await p.waitForTimeout(450);
          }
          const zoom = overlay.getByRole("button",{name:"Zoom in"});
          for (let k=0;k<10 && await zoom.isEnabled();k++) await zoom.click();
          const markers = overlay.locator("button[data-detail-id]:visible");
          for (let j=0;j<await markers.count();j++) {
            // Keyboard activation reaches the visible marker even at high zoom.
            await markers.nth(j).press("Enter");
            details.push(await markers.nth(j).getAttribute("data-detail-id"));
          }
        }
        const sameRewards = rewards(before) === rewards(await observe(p));
        await overlay.getByRole("button",{name:"Close",exact:true}).click();
        const combine = button(p,/Combine with/).first();
        let sameInventory = null;
        if (await combine.isEnabled()) {
          await combine.click();
          await p.getByRole("group",{name:"Combine with"}).getByRole("button").first().click();
          sameInventory = JSON.stringify(before.items)===JSON.stringify((await observe(p)).items);
        }
        await closePanel(p);
        return {details,sameRewards,sameInventory};
      });
      await check("phone", async () => {
        if (!await button(p,/^Phone$/).count()) return {available:false};
        const before = await observe(p);
        await button(p,/^Phone$/).click();
        const panel = p.getByRole("dialog",{name:"Sleuth cell phone"});
        const hint = panel.getByRole("button",{name:/Text for a hint|Ask for more/});
        let taps=0;
        while (taps<12 && await hint.count()) { await hint.first().click(); taps++; }
        const after = await observe(p);
        const contact = panel.locator(".nd-contact:not(:disabled)").first();
        let tree=null, choice=null;
        if (await contact.count()) {
          await contact.click();
          tree=(await observe(p)).tree;
          const choices=p.locator(".nd-choices button");
          for(let j=0;j<12 && !await choices.count();j++){
            const next=p.locator('[data-hud-action=advance]');
            if (!await next.count()) break;
            await next.click();
          }
          if(await choices.count()) { choice=await choices.count(); await choices.last().click(); }
          const hang = button(p,/Hang up/).last();
          if(await hang.count()) await hang.click();
        } else await closePanel(p);
        const end=await observe(p);
        return {available:true,taps,tiers:after.hints,tree,choice,sameHintRewards:rewards(before)===rewards(after),afterHangup:end.tree,afterCallRewards:rewards(after)===rewards(end)};
      });
      await check("narrow", async () => {
        // Reset to the chapter to exercise the toolbar independently of the phone.
        await chapter(p,i);
        await p.setViewportSize({width:320,height:640});
        const portraitHint=await p.locator(".nd-rotate-hint").isVisible();
        await p.setViewportSize({width:844,height:390});
        const landscapeHint=await p.locator(".nd-rotate-hint").isVisible();
        await p.setViewportSize({width:320,height:640});
        await button(p,/^Menu$/).tap();
        const save=button(p,/Save & Return to Title/);
        await save.click();
        await button(p,/Load Case File/).waitFor();
        return {backAtTitle:true,portraitHint,landscapeHint};
      });
      await check("save", async () => {
        await p.setViewportSize({width:980,height:680});
        const peer=await context.newPage();
        try {
          await picker(peer);
          await button(peer,/Resume last test session/).click();
          await peer.waitForFunction(()=>!!window.__sotgg);
          const loaded=await observe(peer);
          await picker(p);
          await button(p,/Resume last test session/).click();
          await p.waitForFunction(()=>!!window.__sotgg);
          const twin=await observe(p);
          return {sameZone:loaded.zone===twin.zone,sameRewards:rewards(loaded)===rewards(twin),zone:loaded.zone};
        } finally {await peer.close();}
      });
    } catch(e) { row.errors.push(["chapter",e.message.split("\n")[0]]); }
    finally { await context.close(); }
    await writeFile(output,JSON.stringify(runs,null,2)+"\n");
    console.log(id, JSON.stringify(row.errors));
  }
} finally { await browser.close(); }
process.exitCode=runs.some(r=>r.errors.length)?1:0;
