import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { InputManager } from "../src/engine/input/InputManager.js";
import type { InputContext } from "../src/engine/input/types.js";
import { syncEscapeKeyboardLock, type FullscreenDocument } from "../src/ui/fullscreen.js";
import { PauseMenu, nextPauseView } from "../src/ui/PauseMenu.js";
import { EraThemeProvider } from "../src/ui/index.js";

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

/** Like a real browser: exitPointerLock is asynchronous, so tests flush it explicitly. */
class FakeDocument extends FakeEmitter {
  visibilityState = "visible";
  pointerLockElement: unknown = null;
  pendingExit = false;
  exitPointerLock = vi.fn(() => {
    this.pendingExit = true;
  });
  flushExit(): void {
    if (!this.pendingExit) return;
    this.pendingExit = false;
    this.pointerLockElement = null;
    this.emit("pointerlockchange");
  }
  /** The browser frees the mouse on its own (Esc, alt-tab). */
  browserRelease(): void {
    this.pointerLockElement = null;
    this.emit("pointerlockchange");
  }
}

class FakeTarget extends FakeEmitter {
  constructor(private readonly doc: FakeDocument) {
    super();
  }
  getBoundingClientRect() {
    return { left: 0, top: 0, width: 800, height: 400 };
  }
  setPointerCapture(): void {}
  releasePointerCapture(): void {}
  requestPointerLock = vi.fn(() => {
    this.doc.pointerLockElement = this;
    this.doc.emit("pointerlockchange");
    return Promise.resolve();
  });
}

class FakeWindow extends FakeEmitter {
  document = new FakeDocument();
  matchMedia = () => ({ matches: false });
}

function setup(context: InputContext = "free") {
  const win = new FakeWindow();
  const target = new FakeTarget(win.document);
  const clock = { ms: 10_000 };
  const input = new InputManager({ getGamepads: () => [], now: () => clock.ms, initialContext: context });
  input.attach(target as unknown as HTMLElement, win as unknown as Window);
  input.setPointerLockAllowed(true);
  const poll = () => input.poll(1 / 60, { width: 800, height: 400 });
  const pointer = (type: string) =>
    target.emit(type, { pointerId: 1, pointerType: "mouse", clientX: 400, clientY: 200, button: 0 });
  const click = () => {
    pointer("pointerdown");
    pointer("pointerup");
  };
  const key = (code: string) => win.emit("keydown", { code });
  /** A HUD click (Resume, a panel's X) that is not on the canvas. */
  const hudClick = () => win.emit("click", { target: { tagName: "BUTTON" }, button: 0, pointerType: "mouse" });
  return { win, target, clock, input, poll, click, key, hudClick };
}

describe("Esc, pause menu and pointer lock", () => {
  it("opens the pause menu in one press when the browser frees the mouse on Esc", () => {
    const { win, input, poll, click, key } = setup("free");
    click();
    expect(input.pointerLocked).toBe(true);
    poll();

    win.document.browserRelease(); // Esc is spent by the browser; the page may also see the key
    key("Escape");
    const frame = poll();
    expect(frame.pressed.has("menu")).toBe(true);
    expect(frame.pointerLocked).toBe(false);
    expect(poll().pressed.has("menu")).toBe(false); // exactly one menu action, not two
  });

  it("releases the mouse and opens the menu with one Esc the page sees while locked (full-screen keyboard lock)", () => {
    const { win, input, poll, click, key } = setup("free");
    click();
    poll();

    key("Escape");
    key("Escape"); // a second press before the browser answers does not queue another menu
    expect(win.document.exitPointerLock).toHaveBeenCalledTimes(1);
    win.document.flushExit();
    expect(input.pointerLocked).toBe(false);
    expect(poll().pressed.has("menu")).toBe(true);
    expect(poll().pressed.has("menu")).toBe(false);
  });

  it("does not open the pause menu when the engine itself releases the mouse", () => {
    const { win, input, poll, click } = setup("free");
    click();
    poll();
    input.setContext("menu"); // a panel opened by a toolbar button or key
    win.document.flushExit();
    expect(input.pointerLocked).toBe(false);
    expect(poll().pressed.has("menu")).toBe(false);

    const withdrawn = setup("free");
    withdrawn.click();
    withdrawn.input.setPointerLockAllowed(false);
    withdrawn.win.document.flushExit();
    expect(withdrawn.poll().pressed.has("menu")).toBe(false);
  });

  it("does not open the pause menu when the mouse is lost where mouse-look was not wanted", () => {
    const { win, input, poll, click } = setup("free");
    click();
    poll();
    input.setLockPolicy({ allowed: false, retained: false });
    win.document.browserRelease();
    expect(poll().pressed.has("menu")).toBe(false);
  });

  it("Resume re-locks cleanly: a HUD click re-captures the mouse even inside the browser cooldown", () => {
    const { win, target, input, clock, poll, click, hudClick } = setup("free");
    input.setLockResumeCheck(() => true); // the runtime: free context, a panel was just open
    click();
    poll();
    win.document.browserRelease();
    expect(poll().pressed.has("menu")).toBe(true);

    input.setContext("menu"); // pause menu open: no lock wanted
    expect(target.requestPointerLock).toHaveBeenCalledTimes(1);
    input.setContext("free"); // Resume closed it
    clock.ms += 200; // well inside the 1.1 s no-gesture cooldown
    hudClick();
    expect(target.requestPointerLock).toHaveBeenCalledTimes(2);
    expect(input.pointerLocked).toBe(true);
    // Back in mouse-look the next Esc pauses again.
    poll();
    win.document.browserRelease();
    expect(poll().pressed.has("menu")).toBe(true);
  });

  it("a plain canvas click inside the cooldown still does not fight the browser", () => {
    const { win, target, clock, poll, click } = setup("free");
    click();
    poll();
    win.document.browserRelease();
    clock.ms += 300;
    click();
    expect(target.requestPointerLock).toHaveBeenCalledTimes(1);
    clock.ms += 1500;
    click();
    expect(target.requestPointerLock).toHaveBeenCalledTimes(2);
  });

  it("never re-locks from a HUD click when the runtime says the mouse is not resumed", () => {
    const { win, target, input, poll, click, hudClick } = setup("free");
    input.setLockResumeCheck(() => false);
    click();
    poll();
    win.document.browserRelease();
    hudClick();
    expect(target.requestPointerLock).toHaveBeenCalledTimes(1);
  });
});

describe("Esc and full screen", () => {
  const fullscreenDoc = (active: boolean) =>
    ({
      documentElement: { requestFullscreen: async () => undefined },
      fullscreenElement: active ? {} : null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }) as FullscreenDocument;

  it("hands Esc to the page while full screen and gives it back when leaving", () => {
    const keyboard = { lock: vi.fn(async () => undefined), unlock: vi.fn() };
    syncEscapeKeyboardLock(fullscreenDoc(true), keyboard);
    expect(keyboard.lock).toHaveBeenCalledWith(["Escape"]);
    expect(keyboard.unlock).not.toHaveBeenCalled();
    syncEscapeKeyboardLock(fullscreenDoc(false), keyboard);
    expect(keyboard.unlock).toHaveBeenCalledTimes(1);
  });

  it("is a harmless no-op without the Keyboard Lock API or when it rejects", async () => {
    expect(() => syncEscapeKeyboardLock(fullscreenDoc(true), undefined)).not.toThrow();
    expect(() => syncEscapeKeyboardLock(fullscreenDoc(true), {})).not.toThrow();
    const refusing = { lock: vi.fn(() => Promise.reject(new Error("not allowed"))), unlock: vi.fn() };
    expect(() => syncEscapeKeyboardLock(fullscreenDoc(true), refusing)).not.toThrow();
    await Promise.resolve();
    const throwing = {
      lock: vi.fn(() => {
        throw new Error("boom");
      }),
    };
    expect(() => syncEscapeKeyboardLock(fullscreenDoc(true), throwing)).not.toThrow();
  });
});

describe("pause menu", () => {
  it("moves Resume to closed, Settings to the options view, and Back to the menu", () => {
    expect(nextPauseView("main", "resume")).toBe("closed");
    expect(nextPauseView("main", "options")).toBe("options");
    expect(nextPauseView("options", "back")).toBe("main");
    expect(nextPauseView("main", "back")).toBe("closed");
  });

  it("offers Resume, Settings / Save & Load and Quit to Title", () => {
    const html = renderToStaticMarkup(
      createElement(EraThemeProvider, { theme: "2026" }, createElement(PauseMenu, { onClose: () => undefined })),
    );
    expect(html).toContain("Paused");
    expect(html).toContain("Resume");
    expect(html).toContain("Settings, Save &amp; Load");
    expect(html).toContain("Quit to Title");
  });
});
