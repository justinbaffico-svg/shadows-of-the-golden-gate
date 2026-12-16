// The dev level driver is independent of progress. Reactive geometry (especially ocean water)
// reads progress.zoneId. Set it in the isolated QA page before measuring the rendered world.
export async function syncProgress(page, zone, time) {
  await page.evaluate(async({zone,time})=>{
    const {gameStore}=window.__sotgg;
    gameStore.setState(s=>({progress:{...s.progress,zoneId:zone,timeOfDay:time,era:time==='storm_1907'?'1907':'2026'}}));
    for(let i=0;i<5;i++) await new Promise(requestAnimationFrame);
    if(gameStore.getState().progress.zoneId!==zone || window.__sotggCapture.zoneId!==zone) throw Error('Zone mismatch');
  },{zone,time});
}
