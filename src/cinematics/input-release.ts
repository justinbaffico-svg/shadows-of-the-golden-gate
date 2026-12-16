/** A held skip must never release/click through into a newly mounted dialogue choice. */
export function shieldCinematicRelease(pointer: boolean, keyboard: boolean, alreadyReleased = false): void {
  if (typeof window === 'undefined' || (!pointer && !keyboard)) return;
  let cleanupTimer: ReturnType<typeof setTimeout> | undefined;
  const stop = (event: Event) => {event.preventDefault(); event.stopImmediatePropagation();};
  const cleanup = () => {
    clearTimeout(cleanupTimer);
    window.removeEventListener('pointerup', release, true);
    window.removeEventListener('pointercancel', release, true);
    window.removeEventListener('touchend', release, true);
    window.removeEventListener('mouseup', release, true);
    window.removeEventListener('keyup', keyup, true);
    window.removeEventListener('click', click, true);
    window.removeEventListener('blur', cleanup);
    window.removeEventListener('pointerdown', cleanup, true);
  };
  const retire = () => {clearTimeout(cleanupTimer); cleanupTimer=setTimeout(cleanup,400);};
  const release = (event: Event) => {stop(event); retire();};
  const keyup = (event: KeyboardEvent) => {if(event.code==='Space'){stop(event); retire();}};
  const click = (event: Event) => {stop(event); cleanup();};
  if(pointer){
    window.addEventListener('pointerup', release, true);
    window.addEventListener('pointercancel', release, true);
    window.addEventListener('touchend', release, {capture:true,passive:false});
    window.addEventListener('mouseup', release, true);
  }
  if(keyboard) window.addEventListener('keyup', keyup, true);
  window.addEventListener('click', click, true);
  window.addEventListener('blur', cleanup);
  window.addEventListener('pointerdown', cleanup, true);
  // If called from the release handler itself, the subsequent compatibility click is still
  // covered; if still held, release extends this window before any new UI receives input.
  cleanupTimer=setTimeout(cleanup,alreadyReleased?400:10000);
}
