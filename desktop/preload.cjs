const { contextBridge, ipcRenderer } = require("electron");

// The existing SaveStorage contract returns only after a change is durable.
function call(channel, ...args) {
  const result = ipcRenderer.sendSync(channel, ...args);
  if (!result.ok) throw new Error(result.error);
  return result.value;
}

function saveBridge(profile) {
  return {
    loadAll: () => call("saves:load", profile),
    persist: (slot, json) => call("saves:persist", profile, slot, json),
  };
}

contextBridge.exposeInMainWorld("sotggDiskSaves", {
  case: saveBridge("case"),
  playtest: saveBridge("playtest"),
});

// Read-only: there is deliberately no way to write to the checkpoints folder from the game.
contextBridge.exposeInMainWorld("sotggCheckpoints", {
  load: () => call("checkpoints:load"),
});

contextBridge.exposeInMainWorld("sotggDesktop", {
  isDesktop: true,
  platform: process.platform,
  fullscreen: {
    active: () => call("fullscreen:active"),
    toggle: () => call("fullscreen:toggle"),
    subscribe(listener) {
      const notify = () => listener();
      ipcRenderer.on("fullscreen:change", notify);
      return () => ipcRenderer.removeListener("fullscreen:change", notify);
    },
  },
});
