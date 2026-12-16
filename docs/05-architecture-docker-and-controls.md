# 05 — Technical Architecture: Dual Navigation, Tri-Platform Controls & Cloudflare/Docker Hosting

This specification ensures *Shadows of the Golden Gate* runs smoothly in any modern browser—supporting **Classic Point-and-Click + 3D Free-Roam** across **Laptop (Mouse/KB), Mobile Phone (Touch), and PS5 Controller**, hosted via **Docker + Local Server + Cloudflare Tunnel**.

---

## 1. Core Stack

| Layer | Technology | Why It Fits |
| :--- | :--- | :--- |
| **3D Renderer** | **Three.js + React Three Fiber (`@react-three/fiber`, `@react-three/drei`)** | Real-time volumetric/layered SF fog shaders, PBR brass/wood/brick materials, post-processing bloom, and lightweight mobile GPU performance. |
| **Collision & Physics** | **BVH Mesh Raycasting / Capsule Collider (`three-mesh-bvh`)** | Zero heavy physics-engine bloat; rock-solid stair climbing and wall sliding in 3D Free-Roam on laptop and mobile alike. |
| **UI, Puzzles & Script** | **React 19 + TypeScript + Zustand State Store** | Ornate Victorian/Art-Deco detective HUD, crisp 2D/3D hybrid puzzle overlays, instant state serialization for saves & *Second Chance*. |
| **Audio & Speech** | **Web Audio API / Howler.js + Pre-Generated Neural Voice Pack** | Positional Golden Gate foghorns, rain/surf loops, cello mystery score, and voiced dialogue lines. |
| **Local Backend** | **Node.js (Fastify/Express) + SQLite (`better-sqlite3`)** | Single-port server serving static assets + server-side save slots so players can switch seamlessly between Laptop, Phone, and PS5-Controller PC! |
| **Deployment** | **`Dockerfile` + `docker-compose.yml` + Cloudflare Tunnel** | Identical hosting model to your *Big Walk*-style setup: expose one local container port to `cloudflared` for instant HTTPS access anywhere. |

---

## 2. Dual-Navigation Camera Architecture (*Mystery of the Seven Keys* Style)

Every one of the 28 zones is authored **once** as a 3D scene containing:
1. **3D Room Geometry, Props, Dynamic Fog & Lights**
2. **Walkable NavMesh / Floor Bounds** (used by 3D Free-Roam)
3. **Waypoint `CameraNode` Graph** (used by Classic Point-and-Click)
4. **Shared `Hotspot` & `InspectionRig` Targets** (used by *both* modes!)

```mermaid
flowchart TD
    Input["Unified Input Manager (Mouse/KB + Touch + PS5 DualSense)"]
    ModeSwitch["Navigation Mode Toggle (HUD Button / Tab / R3)"]
    NodeCam["Classic Controller: Node-to-Node Glide & 4-Way Pan"]
    FreeCam["Free-Roam Controller: First-Person Capsule Walk & Smooth Look"]
    InspectCam["Inspection Controller: Locked Puzzle / Clue / Suspect Camera"]
    GameState["Zustand Detective Store (Flags, Inventory, Notebook, Era 2026 vs 1907)"]

    Input --> ModeSwitch
    ModeSwitch --> NodeCam
    ModeSwitch --> FreeCam
    NodeCam --> InspectCam
    FreeCam --> InspectCam
    InspectCam <--> GameState
```

### Seamless Mid-Room Mode Switching
- **Free-Roam -> Classic:** Finds the nearest `CameraNode` in the room and smoothly glides (0.35s ease) onto the node rail.
- **Classic -> Free-Roam:** Drops the first-person player capsule at the active `CameraNode`'s floor projection facing the exact current yaw angle—zero jarring teleports!

### Continuous Levels (Phase 2)
Zones can be hosted by one continuous level (a Blender-built `.glb` plus a markers JSON). Inside a level, zone changes are seamless (no fade or respawn), same-level exits become doors, and saves keep poses in level space. Contract and runtime rules: [`docs/specs/phase2-level-pipeline.md`](specs/phase2-level-pipeline.md); code in `src/levels/`, checks in `npm run verify:levels`.

---

## 3. Tri-Platform Control Mapping (Laptop, Mobile Phone & PS5 DualSense)

An automatic **Input Mode Detector** watches pointer, touch, and `navigator.getGamepads()` events, dynamically swapping on-screen prompts between **Mouse/Key**, **Touch**, and **PlayStation (`✕ ○ □ △`)** icons!

### A. Laptop / Desktop Browser (Mouse + Keyboard)
* **Classic Mode:** Iconic custom cursors (*Magnifying Glass*, *Forward Footsteps*, *Turn Left/Right*, *Gold Key*, *Speech Bubble*). Click edges to turn, click hotspots to zoom in.
* **3D Free-Roam Mode:** `WASD` / Arrow Keys to walk (`Shift` brisk walk), click-drag or pointer-lock mouse to look, click or press `E` on highlighted objects to inspect.
* **Quick Keys:** `Tab` = Toggle Classic/3D Mode, `I` = Inventory, `J` = Journal/Checklist, `P` = Cell Phone, `Esc` = Step Back / Menu.

### B. Mobile Phone Browser (iOS Safari / Android Chrome — Landscape Optimized)
* **Classic Mode (Natural One-Hand or Two-Thumb Play):**
  - Tap hotspots directly to zoom/inspect; swipe left/right to pan around a room node; tap glowing directional chevrons to step between nodes.
  - Optional *"Highlight Clues"* pulse button so small details are easy to spot on a 6-inch screen.
* **3D Free-Roam Mode:**
  - **Left Thumb:** Floating virtual joystick for smooth walking.
  - **Right Thumb:** Drag anywhere on the right half of the viewport to look around; tap a large contextual **`Inspect (🔍)`** button when facing a clue or suspect.
* **Close-Up Puzzles:** Responsive viewport scaling + touch-friendly drag handles and tap-to-rotate dials.

### C. PS5 DualSense and standard-mapped controllers (Web Gamepad API)

In menus and dialogue, the D-pad moves the focus ring and ✕ (Xbox A) selects the highlighted control. Dialogue choices start on the first response. The left stick also steps between controls and repeats when held. Enable **Controller cursor** in Settings to point with the stick. Pressing the D-pad returns control to the highlight until the stick is deliberately moved again. In Examine, tilt the right stick to turn the object or hold R3 and tilt it to pan.

| PS5 Input | 3D Free-Roam Mode | Classic Node Mode | Close-Up Puzzle / Dialogue |
| :--- | :--- | :--- | :--- |
| **Left Stick** | Walk / Strafe | Step Forward/Back & Turn Node | Navigate dialogue choices or use the optional cursor. Some puzzle instruments use the stick directly. |
| **Right Stick** | Smooth Camera Look | Free-pan within current Node | Rotate 3D Artifact / Dial |
| **D-Pad** | Quick-select Inventory Bar | Snap between Node Directions | Snap cleanly between Switches / Dialogue Lines |
| **`✕` (Cross)** | Examine / Talk / Use | Click Hotspot / Advance | Grab / Toggle Switch / Confirm Line |
| **`○` (Circle)** | Crouch / Cancel Item | Step Back to Previous Node | Exit Close-Up / Hang Up Phone |
| **`△` (Triangle)** | Open Detective Notebook | Open Detective Notebook | Puzzle Hint / Reference Notes |
| **`□` (Square)** | Open Sleuth Cell Phone | Open Sleuth Cell Phone | Reset Puzzle Mechanism |
| **`L1 / R1`** | Cycle Active Inventory Item | Turn 90° Left / Right | Rotate Dial Counter-Clockwise / Clockwise |
| **`R3` / Touchpad** | **Switch to Classic Mode** | **Switch to 3D Free-Roam** | Toggle cursor / snap when Controller cursor is enabled |
| **DualSense Haptics** | Foghorn bass pulse & cable-car rumble | Brass lock clicks | Tumbler clicks, electric shock buzz! |

---

## 4. Local Server, Docker & Cloudflare Tunnel Setup

Because save games live on your **local server** rather than solely in browser `localStorage`, a player can play for an hour on a laptop, click Save, open the Cloudflare URL on a phone or a controller-connected browser, and **resume the exact same save slot immediately**.

### Planned Repository Layout
```text
nancy-drew-new/
├── config/
│   └── characters.json           # Hot-swappable cast & recurring series names
├── docs/                         # Complete Story, Locations, Puzzles, Script & Tech Bible
├── server/
│   ├── index.ts                  # Lightweight Fastify/Express static + save API server
│   └── db.ts                     # SQLite database (profiles, manual saves, Second Chance autosave)
├── src/
│   ├── engine/                   # Dual-Navigation Camera Rig, Tri-Input Manager, Fog Shaders
│   ├── hud/                      # Inventory Tray, Detective Journal, Cell Phone, Dialogue UI
│   ├── scenes/                   # 28 Modular 3D Zones (Victorian, Presidio, Wharf, 1907 Cliff House...)
│   ├── puzzles/                  # 22 Self-Contained Diegetic Mini-Game Components
│   └── data/scripts/             # Act I–V JSON Dialogue & Document Trees
├── Dockerfile
└── docker-compose.yml
```

### Cloudflare Tunnel Compatibility
- Runs as a single stateless-frontend + volume-backed-SQLite container on port `3085` (configurable via `PORT` env var).
- Zero special sticky-session or custom TCP ports required: standard HTTPS via Cloudflare Tunnel (`cloudflared`) works out of the box on desktop and mobile cellular/Wi-Fi alike, with automatic offline fallback to `IndexedDB` that syncs back to the server if a phone briefly loses signal!
