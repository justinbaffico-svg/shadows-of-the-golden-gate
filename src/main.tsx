import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.js";

const root = document.getElementById("root");
if (!root) {
  throw new Error("Missing application root.");
}

// Phase 2 dev entry: `?level=<levelId>` boots straight into a level (dev builds only; the
// branch and its dynamic import are compiled out of production).
const devLevel = import.meta.env.DEV ? new URLSearchParams(window.location.search).get("level") : null;

if (import.meta.env.DEV && devLevel) {
  void import("./levels/dev/LevelDevApp.js").then(({ LevelDevApp }) => {
    createRoot(root).render(
      <StrictMode>
        <LevelDevApp levelId={devLevel} />
      </StrictMode>,
    );
  });
} else {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
