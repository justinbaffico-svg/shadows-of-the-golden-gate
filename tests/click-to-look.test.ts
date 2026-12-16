import { describe, expect, it, vi } from "vitest";
import { InputManager } from "../src/engine/input/InputManager.js";

/**
 * Regression: desktop Free-Roam mouse-look must start with ONE click on the scene and then turn
 * the camera from plain mouse movement, with no button held. It had fallen back to drag-only
 * whenever the browser refused the pointer lock (unfocused or embedded views reject the request
 * with WrongDocumentError) or had no Pointer Lock API. Esc leaves mouse-look in one press and
 * opens the pause menu; Resume (a HUD click) takes mouse-look back.
 */

type Listener = (event: Record<string, unknown>) => void;

class FakeEmitter {
  private readonly listeners = new Map<string, Set<Listener>>();
  addEventListener(type: string, listener: Listener): void {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type)!.add(listener);
  }
  removeEventListener(type: string, listener: Listener): void {
    this.listeners.get(type)?.delete(listener);
  }
  emit(type: string, event: Record<string, unknown> = {}): void {
    for (const listener of [...(this.listeners.get(type) ?? [])]) listener({ type, ...event });
  }
}

class FakeDocument extends FakeEmitter {
  visibilityState = "visible";
  pointerLockElement: unknown = null;
  exitPointerLock = vi.fn(() => {
    this.pointerLockElement = null;
    this.emit("pointerlockchange");
  });
  /** The browser frees the mouse on its own (its Esc handling, alt-tab). */
  browserRelease(): void {
    this.pointerLockElement = null;
    this.emit("pointerlockchange");
  }
}

type LockBehaviour = "grant" | "reject" | "error-event";

class FakeTarget extends FakeEmitter {
  constructor(private readonly doc: FakeDocument, public behaviour: LockBehaviour) {
    super();
  }
  getBoundingClientRect() {
    return { left: 0, top: 0, width: 800, height: 400 };
  }
  contains(node: unknown) {
    return node === this;
  }
  setPointerCapture(): void {}
  releasePointerCapture(): void {}
  requestPointerLock = vi.fn(() => {
    if (this.behaviour === "grant") {
      this.doc.pointerLockElement = this;
      this.doc.emit("pointerlockchange");
      return Promise.resolve();
    }
    if (this.behaviour === "error-event") {
      this.doc.emit("pointerlockerror");
      return undefined;
    }
    return Promise.reject(new DOMException("The root document of this element is not valid for pointer lock.", "WrongDocumentError"));
  });
}

class FakeWindow extends FakeEmitter {
  document = new FakeDocument();
  matchMedia = () => ({ matches: false });
}

function setup(behaviour: LockBehaviour = "grant") {
  const win = new FakeWindow();
  const target = new FakeTarget(win.document, behaviour);
  const clock = { ms: 10_000 };
  const input = new InputManager({ getGamepads: () => [], now: () => clock.ms, initialContext: "free" });
  input.attach(target as unknown as HTMLElement, win as unknown as Window);
  input.setPointerLockAllowed(true);
  const poll = () => input.poll(1 / 60, { width: 800, height: 400 });
  let x = 400;
  const click = () => {
    target.emit("pointerdown", { pointerId: 1, pointerType: "mouse", clientX: x, clientY: 200, button: 0, buttons: 1 });
    target.emit("pointerup", { pointerId: 1, pointerType: "mouse", clientX: x, clientY: 200, button: 0, buttons: 0 });
  };
  /** Plain mouse movement with no button held. */
  const hover = (dx: number) => {
    x += dx;
    target.emit("pointermove", { pointerId: 1, pointerType: "mouse", clientX: x, clientY: 200, movementX: dx, movementY: 0, buttons: 0 });
  };
  const key = (code: string) => win.emit("keydown", { code });
  const hudClick = () => win.emit("click", { target: { tagName: "BUTTON" }, button: 0, pointerType: "mouse" });
  /** Let rejected lock promises settle. */
  const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
  return { win, target, clock, input, poll, click, hover, key, hudClick, settle };
}

describe("Click-to-look: one click enters mouse-look, plain mouse movement turns the camera", () => {
  it("locks the pointer on a single click and turns from button-free movement; Esc exits in one press", () => {
    const { win, target, input, poll, click, hover } = setup("grant");
    hover(5); // cursor arrives over the scene before the click
    poll();
    click();
    expect(target.requestPointerLock).toHaveBeenCalledTimes(1);
    expect(input.pointerLocked).toBe(true);
    const engaged = poll();
    expect(engaged.pointer?.tapped).toBe(false); // the capturing click only captures
    expect(engaged.mouseLook).toBe(true);

    hover(40);
    hover(40);
    const turned = poll();
    expect(turned.look.yaw).toBeLessThan(0); // moving right turns right (negative yaw)
    expect(turned.pointerLocked).toBe(true);

    win.document.browserRelease(); // Esc: the browser frees the mouse
    const paused = poll();
    expect(paused.pressed.has("menu")).toBe(true);
    expect(paused.mouseLook).toBe(false);
    hover(40);
    expect(poll().look.yaw).toBe(0); // no more turning once out of mouse-look
  });

  for (const behaviour of ["reject", "error-event"] as const) {
    it(`still enters mouse-look from one click when the browser refuses the lock (${behaviour})`, async () => {
      const { target, input, poll, click, hover, key, settle } = setup(behaviour);
      hover(5);
      poll();
      click();
      await settle();
      expect(target.requestPointerLock).toHaveBeenCalledTimes(1);
      expect(input.pointerLocked).toBe(false);
      expect(input.mouseLookActive).toBe(true);
      poll();

      hover(40);
      hover(40);
      const turned = poll();
      expect(turned.look.yaw).toBeLessThan(0);
      expect(turned.mouseLook).toBe(true);

      key("Escape");
      const paused = poll();
      expect(paused.pressed.has("menu")).toBe(true);
      expect(paused.mouseLook).toBe(false);
      expect(poll().pressed.has("menu")).toBe(false); // exactly one menu action
      hover(40);
      expect(poll().look.yaw).toBe(0);
    });
  }

  it("has no Pointer Lock API at all: the first click still enters mouse-look", () => {
    const { target, input, poll, click, hover } = setup("grant");
    (target as unknown as { requestPointerLock?: unknown }).requestPointerLock = undefined;
    hover(5);
    poll();
    click();
    expect(poll().mouseLook).toBe(true);
    hover(60);
    expect(poll().look.yaw).toBeLessThan(0);
    expect(input.pointerLocked).toBe(false);
  });

  it("does not turn from plain movement before the first click, or while a button is held in hover look", async () => {
    const { target, poll, click, hover, settle } = setup("reject");
    hover(80);
    expect(poll().look.yaw).toBe(0);
    click();
    await settle();
    poll();
    // A held button is a drag, which the drag path handles (and only past the tap slop).
    target.emit("pointermove", { pointerId: 1, pointerType: "mouse", clientX: 900, clientY: 200, movementX: 0, buttons: 1 });
    expect(poll().look.yaw).toBe(0);
  });

  it("stays compatible with the pause menu: Resume re-captures the mouse with its click", () => {
    const { win, target, input, poll, click, hover, hudClick } = setup("grant");
    let panelJustClosed = false;
    input.setLockResumeCheck(() => panelJustClosed);
    click();
    poll();
    win.document.browserRelease();
    expect(poll().pressed.has("menu")).toBe(true);
    input.setContext("menu"); // the pause menu is open
    input.setPointerLockAllowed(false);

    // Resume: the panel closes, the engine returns to Free-Roam, the click is the gesture.
    panelJustClosed = true;
    input.setPointerLockAllowed(true);
    input.setContext("free");
    hudClick();
    expect(target.requestPointerLock).toHaveBeenCalledTimes(2);
    expect(input.pointerLocked).toBe(true);
    poll();
    hover(50);
    expect(poll().look.yaw).toBeLessThan(0);
  });

  it("leaves hover look when a panel, close-up or Classic takes over, and when mouse-look is not allowed", async () => {
    for (const leave of ["menu", "closeup", "classic"] as const) {
      const { input, poll, click, settle } = setup("reject");
      click();
      await settle();
      expect(input.mouseLookActive).toBe(true);
      input.setContext(leave);
      input.setContext("free");
      expect(input.mouseLookActive).toBe(false);
      expect(poll().mouseLook).toBe(false);
    }
    const { input, poll, click } = setup("reject");
    input.setPointerLockAllowed(false); // e.g. the setting is off, or an automated QA browser
    click();
    const frame = poll();
    expect(frame.mouseLook).toBe(false);
    expect(frame.pointer?.tapped).toBe(true); // an ordinary click
  });
});
