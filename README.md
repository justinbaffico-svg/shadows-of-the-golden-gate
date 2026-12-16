# Shadows of the Golden Gate

**[Play in Browser](https://drewcrew.baffico.me/)** · **[Project Page on baffico.me](https://baffico.me/projects/drewcrew/)** · **[Desktop Downloads (macOS & Windows)](https://github.com/justinbaffico-svg/shadows-of-the-golden-gate/releases/latest)** · **[MIT License](./LICENSE)**

![Painted Ladies in San Francisco fog](public/assets/art/storyboards/P02_aerial_fog_painted_ladies.webp)

A 3D voiced San Francisco detective mystery built with Three.js, React Three Fiber, TypeScript, Vite, and Electron — spanning eight iconic Bay Area landmarks, a playable 1907 Cliff House flashback, 24 tactile puzzles, and over 1,070 voiced dialogue lines.

> **Homage Note:** *Shadows of the Golden Gate* is an original, non-commercial interactive mystery homage inspired by classic first-person detective adventure games.

---

## Highlights

- **5 Acts Across 8 San Francisco Landmarks:** Investigate Alamo Square (Hawthorne House), the Presidio, Fisherman's Wharf, Fort Point, Lands End, a playable **1907 Cliff House flashback**, the Palace of Fine Arts, and Alcatraz Island.
- **24 Tactile Puzzles:** Hands-on electro-mechanical, historical, acoustic, and forensic puzzles — from Victorian fuse boxes, cable-car bell rhythms, and a 1907 Edison dynamo balancer to foghorn acoustic rangefinding, wigwag ciphers, camera obscura optics, AIS transponder spoof traces, and midnight Bay radar navigation.
- **1,070+ Voiced Lines with Lip-Sync Visemes:** Full voice acting across 15 cast roles (bundled in Opus + MP3 fallback) synchronized with real-time mouth-shape visemes and animated character standees.
- **Dual Navigation Modes:** Switch seamlessly between **3D Free Roam** and **Classic Point-and-Click** node navigation at any time.
- **Amateur & Master Sleuth Difficulty:** Choose guided investigation checklists and forgiving puzzle hints (*Amateur Sleuth*) or unassisted deduction with tighter tolerances (*Master Sleuth*).
- **Tri-Platform Controls:** Built from the ground up for **Keyboard + Mouse**, **Touch** (tablets and mobile), and **PS5 DualSense / Gamepad** with haptic feedback.

---

## Gallery

| 1907 Cliff House Storm Flashback | Midnight Crossing to Alcatraz |
| :---: | :---: |
| ![1907 Cliff House storm plate](public/assets/art/storyboards/P10_1907_cliff_house_storm_plate.webp) | ![Speedboat wakes to Alcatraz](public/assets/art/storyboards/P17_speedboat_wakes_to_alcatraz.webp) |

---

## Engineering Highlights

- **Story DAG Deadlock Verifier (`npm run verify:story-graph`):** Statically verifies the entire 5-act quest and puzzle dependency graph to guarantee zero soft-locks, unreachable items, or broken flag chains across both difficulty modes.
- **Automated GPU & Geometry Budget Verifier (`npm run verify:gpu`):** Enforces per-scene draw-call, triangle, texture memory, and frame-time budgets so every landmark runs smoothly in both WebGL and desktop Chromium.
- **Deterministic Blender-to-GLB Level Pipeline:** Reproducible Python/Blender scene assembly and verification scripts (`npm run verify:levels`, `npm run verify:puzzle-models`) outputting optimized GLB levels under `public/assets/levels/`.
- **Hardened Electron Desktop Shell (`desktop/`):** Serves bundled game assets over a custom `sotgg://` protocol with strict context isolation, sandboxed preload bridge, and native local save-slot persistence.
- **Comprehensive Test & Contract Suite:** 126 Vitest and Playwright test files covering puzzle solvers, save migration, schema contracts (`npm run verify:contracts`), cinematics (`npm run verify:cinematics`), and anti-cheese playthrough verification.

---

## Quick Start

Requires **Node.js 22+** (22.12+, 24+, or 26+).

```bash
# Install dependencies
npm ci

# Start the Vite dev server
npm run dev

# Run full verification (typecheck, cinematics, contracts, story DAG, levels, puzzle models, Vitest)
npm run verify

# Build production web bundle
npm run build
```

### Desktop Builds (Electron)

```bash
# Build macOS Apple Silicon (.dmg)
npm run dist:mac

# Build Windows x64 (.exe NSIS installer)
npm run dist:win
```

Prebuilt **macOS (Apple Silicon `.dmg`)** and **Windows (`x64 .exe`)** installers are attached to the [latest GitHub Release](https://github.com/justinbaffico-svg/shadows-of-the-golden-gate/releases/latest).

> **Unsigned Beta Installers:** The desktop releases are currently unsigned beta builds:
> - **macOS Gatekeeper:** Right-click the app and choose **Open** (or run `xattr -cr "/Applications/Shadows of the Golden Gate.app"` in Terminal).
> - **Windows SmartScreen:** Click **More info** → **Run anyway**.
> - Prefer zero installation? **[Play directly in your browser](https://drewcrew.baffico.me/)**.

### Optional Environment Variables

No API keys are required to play, build, or run tests — all audio and art assets are bundled. If you plan to regenerate TTS voice lines with `scripts/generate-voices.ts`, copy `.env.example` to `.env.local` and supply your Google Cloud TTS / Gemini API credentials.

---

## Project Structure

```text
├── config/            # Cast metadata and configuration
├── desktop/           # Hardened Electron main process, preload, and local save manager
├── docs/              # Storyline, world map, puzzle specs, cinematics, and architecture docs
├── public/assets/     # Bundled 3D GLB levels, storyboards, clue plates, and 1,071 voiced lines
├── scripts/           # Verification scripts, GPU budget checks, and Blender/asset pipelines
├── src/               # Three.js / R3F engine, 24 puzzle modules, UI, dialogue, and state store
├── tests/             # Vitest & Playwright regression and walkthrough suites
└── tools/             # Blender scene-building utilities
```

---

## License & Credits

Created by **Justin Baffico** — [baffico.me/projects/drewcrew/](https://baffico.me/projects/drewcrew/) · [coin.baffico.me](https://coin.baffico.me) · [@Justin_Baffico](https://x.com/Justin_Baffico)

Released under the [MIT License](./LICENSE).
