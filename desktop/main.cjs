const { app, BrowserWindow, Menu, dialog, ipcMain, net, protocol, session } = require("electron");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const saves = require("./save-files.cjs");

const scheme = "sotgg";
const entry = `${scheme}://game/index.html`;
const entryUrl = new URL(entry);
protocol.registerSchemesAsPrivileged([{
  scheme,
  privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true },
}]);

let gameWindow;
function gameFilesRoot() {
  return app.isPackaged
    ? path.join(process.resourcesPath, "app.asar.unpacked", "dist")
    : path.join(app.getAppPath(), "dist");
}

function registerGameProtocol() {
  // Serve the unpacked Vite output. Whole files only: voices are fetched and decoded, not seeked.
  const root = gameFilesRoot();
  protocol.handle(scheme, request => {
    const url = new URL(request.url);
    if (url.host !== "game" || request.method !== "GET") return new Response(null, { status: 404 });
    let parts;
    try {
      parts = decodeURIComponent(url.pathname).slice(1).split("/");
    } catch {
      return new Response(null, { status: 400 });
    }
    // Windows normalizes trailing dots/spaces and accepts backslashes and drive prefixes.
    if (parts.some(part => !part || /[. ]$/.test(part) || /[\\:\0]/.test(part))) {
      return new Response(null, { status: 404 });
    }
    // A missing file is a 404 for the page, not a rejected handler and a main-process stack trace.
    return net.fetch(pathToFileURL(path.join(root, ...parts)).href)
      .catch(() => new Response(null, { status: 404 }));
  });
}

function registerIpc() {
  const root = path.join(app.getPath("userData"), "saves");
  function handle(channel, operation) {
    ipcMain.on(channel, (event, ...args) => {
      try {
        const frame = event.senderFrame;
        const from = frame ? new URL(frame.url) : null;
        // Origin and path only: a hash or query change must not lock the player out of saving.
        if (event.sender !== gameWindow?.webContents || frame !== event.sender.mainFrame || !from ||
            from.origin !== entryUrl.origin || from.pathname !== entryUrl.pathname) throw new Error("Unexpected game window");
        event.returnValue = { ok: true, value: operation(...args) ?? null };
      } catch (error) {
        event.returnValue = { ok: false, error: error.message };
      }
    });
  }
  handle("saves:load", profile => saves.loadAll(root, profile));
  handle("saves:persist", (profile, slot, json) => saves.persist(root, profile, slot, json));
  handle("checkpoints:load", () => saves.loadCheckpoints(root));
  handle("fullscreen:active", () => gameWindow.isFullScreen());
  handle("fullscreen:toggle", () => gameWindow.setFullScreen(!gameWindow.isFullScreen()));
}

function openWindow() {
  gameWindow = new BrowserWindow({
    width: 1600, height: 900, minWidth: 1280, minHeight: 720,
    backgroundColor: "#17171c",
    autoHideMenuBar: true,
    icon: process.platform === "darwin" ? undefined : path.join(gameFilesRoot(), "favicon.png"),
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true, nodeIntegration: false, sandbox: true,
    },
  });
  const contents = gameWindow.webContents;
  contents.setZoomFactor(1);
  void contents.setVisualZoomLevelLimits(1, 1);
  contents.on("did-finish-load", () => {
    // Keep Chromium page zoom locked at 100% so in-game UI scaling owns Cmd/Ctrl + = / - / 0.
    contents.setZoomFactor(1);
    void contents.setVisualZoomLevelLimits(1, 1);
  });
  contents.setWindowOpenHandler(() => ({ action: "deny" }));
  contents.on("will-navigate", event => event.preventDefault());
  contents.on("will-frame-navigate", event => event.preventDefault());
  for (const event of ["enter-full-screen", "leave-full-screen"]) {
    gameWindow.on(event, () => contents.send("fullscreen:change"));
  }
  gameWindow.on("closed", () => { gameWindow = undefined; });
  gameWindow.loadURL(entry).catch(error => {
    dialog.showErrorBox("Shadows of the Golden Gate could not start",
      `The game files could not be loaded (${error.message}). Reinstall the game and try again.`);
  });
}

/** Offline game: only pointer lock (mouse-look) and full screen are ever granted. */
function restrictPermissions() {
  const allowed = new Set(["pointerLock", "fullscreen"]);
  session.defaultSession.setPermissionRequestHandler((_contents, permission, callback) => callback(allowed.has(permission)));
  session.defaultSession.setPermissionCheckHandler((_contents, permission) => allowed.has(permission));
}

/** Minimal macOS menu without zoom/reload accelerators so Cmd+=/-/0 control in-game UI scale. */
function buildMacApplicationMenu() {
  const appName = "Shadows of the Golden Gate";
  return Menu.buildFromTemplate([
    {
      label: appName,
      submenu: [
        { role: "about", label: `About ${appName}` },
        { type: "separator" },
        { role: "services" },
        { type: "separator" },
        { role: "hide" },
        { role: "hideOthers" },
        { role: "unhide" },
        { type: "separator" },
        { role: "quit" },
      ],
    },
    {
      label: "Edit",
      submenu: [
        { role: "undo" },
        { role: "redo" },
        { type: "separator" },
        { role: "cut" },
        { role: "copy" },
        { role: "paste" },
        { role: "selectAll" },
      ],
    },
    {
      label: "View",
      submenu: [{ role: "togglefullscreen" }],
    },
    {
      label: "Window",
      submenu: [{ role: "minimize" }, { role: "zoom" }, { role: "close" }],
    },
  ]);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (!gameWindow) {
      if (app.isReady()) openWindow();
      return;
    }
    if (gameWindow.isMinimized()) gameWindow.restore();
    gameWindow.focus();
  });
  app.whenReady().then(() => {
    // Windows/Linux: no menu bar, so a stray Alt cannot steal W/F/E and Ctrl+R/W cannot reload or close.
    // macOS: omit reload and zoomIn/zoomOut/resetZoom roles so Cmd+=/-/0 control UI scale cleanly.
    if (process.platform === "darwin") Menu.setApplicationMenu(buildMacApplicationMenu());
    else Menu.setApplicationMenu(null);
    restrictPermissions();
    registerGameProtocol();
    registerIpc();
    openWindow();
    app.on("activate", () => { if (!gameWindow) openWindow(); });
  });
  app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
}
