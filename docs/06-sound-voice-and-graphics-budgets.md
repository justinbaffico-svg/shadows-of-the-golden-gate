# 06 — Soundscape, Google AI Voice Pipeline & 3D Graphics / GPU Budgets

Because *Shadows of the Golden Gate* targets **Laptop Browsers, Mobile Phones, and PS5-Controller Setups** while delivering rich San Francisco fog, gaslit Victorian interiors, and fully voiced characters, we lock in **Audio/Voice** and **GPU Rendering Budgets** *before* asset production begins.

---

## 1. Sound Design & Planned Google AI Voice Pipeline

Classic *Nancy Drew* games live and breathe through sound—creaking redwood stairs, mournful foghorns, cello motifs, and distinct suspect voices.

### A. Voice-Ready Script Schema (Zero Runtime API Burn)
We write all dialogue now with **structured voice-direction metadata** embedded directly in every script node, then batch-synthesize audio later using your **Google AI / Cloud Text-to-Speech (Chirp 3 HD / Gemini Audio)** credits:

```json
{
  "lineId": "act1_julian_004",
  "speakerId": "suspect_victorian",
  "text": "Whoa—careful where you step! That's 1886 heart-pine parquet, not a bowling alley.",
  "voiceMeta": {
    "googleVoicePreset": "julian_baritone_theatrical",
    "stylePrompt": "Flustered, protective architectural snob, brisk pace, slight pause after 'Whoa'",
    "speakingRate": 1.04,
    "roomImpulseReverb": "victorian_wood_parlor",
    "sfxCueBefore": "sfx_floorboard_creak_02"
  }
}
```

* **Offline Batch Generation (`scripts/generate-voices.ts`):**
  1. Hashes `speakerId + text + stylePrompt` so unchanged lines are **never regenerated** (saving API credits).
  2. Outputs compressed **48 kHz mono `.opus` / `.mp3`** (`~18–35 KB` per line; ~600 lines = only `~18 MB` total!).
  3. Generates synchronized word/viseme timing JSON for crisp subtitles and 2D/3D portrait lip/expression cues.
  4. **Graceful Dev Mode:** Before running the Google AI voice script, the game runs 100% playably using styled subtitles + optional Web Speech placeholder cadence.

### B. Layered San Francisco Soundscape Architecture
Every zone blends **4 independent Web Audio buses** (each with sliders in Settings):
1. **Voice Bus (Ducking Priority):** Automatically ducks ambient & music by `-5 dB` whenever a character speaks.
2. **Positional 3D Diegetic Audio (`PannerNode`):**
   - **Golden Gate Foghorns:** Authentic distinct pitches & intervals (South Tower deep `B♭1` 2-second boom vs. Mid-Span double blast)—essential for **Puzzle 08** and **Puzzle 22**!
   - **City & Era Textures:** Clanging Powell-Hyde brass cable-car bells, underground steel cable hum, barking Pier 39 sea lions, 1907 Cliff House calliope & dynamo whine, Palace of Fine Arts whispering-dome slapback echo.
3. **Tactile Foley & Puzzle UI SFX:** Heavy porcelain knife-switches, electric arcs, brass safe tumblers, page rustles, sourdough oven dings, and `"It's locked."` latch rattles.
4. **Adaptive Mystery Music Stems:** 8 chamber-mystery loops (cello, harp, bassoon, muted vibraphone, plus subtle analog synth pulses inside *Pythia AI* & hacked arcade scenes, and warm 1907 wax-cylinder piano in the Cliff House throwback).

---

## 2. 3D Graphics, Lighting & Triangle-Per-Second Budgets

### The #1 WebGL Trap: Dynamic `PointLight` vs. Shadow-Map Multiplication
In Three.js forward rendering (`MeshStandardMaterial`), **unconstrained `PointLight`s destroy frame rates** for two reasons:
1. **Fragment Shader Cost:** Every active `PointLight` evaluates PBR BRDF math per pixel across every lit surface in its frustum.
2. **6x Shadow Triangle Multiplier:** A single `PointLight` with `castShadow = true` renders a **6-face omnidirectional cubemap** every frame! In a `100,000`-triangle Victorian parlor, **just 3 shadow-casting point lights turn `100k` triangles into `100k × (1 + 18) = 1.9M` triangles per frame (`114M` triangles/sec at 60 FPS)**—instantly throttling mobile phones and laptops!

### Hard Lighting Rules for All Art & Scene Agents
1. **ZERO Shadow-Casting `PointLight`s (`PointLight.castShadow = false` ALWAYS):**
   - Whenever a scene needs crisp dynamic shadows (e.g., Victorian desk lamp, Fort Point searchlight, 1907 Camera Obscura beam, Alcatraz guard lamp), use **at most 1–2 single-frustum `SpotLight`s or `DirectionalLight`s** (`1` shadow pass instead of `6`!).
2. **Baked Lightmaps + Emissive Halos First:**
   - Static architectural bounce light, brick casemate ambient occlusion, and Victorian gasolier warmth are **baked into compressed `.ktx2` / `.webp` lightmaps**.
   - Lamps, Wharf neon signs, and Penny Arcade bulbs use **emissive PBR textures + cheap camera-facing additive glow sprites**, supplemented by **strictly distance-clamped (`distance <= 6m`, `decay = 2`) non-shadow `PointLight`s** managed by a per-room `LightPool`!
3. **Geometry Instancing & Draw-Call Merging:**
   - Fort Point brick arches, Victorian spindles, Palace colonnade urns, and Penny Arcade cabinets MUST use `THREE.InstancedMesh` or merged static buffers so draw calls stay low even in detailed rooms.
4. **Outdoor lighting without more lights (Phase 4c):**
   - **Lamp ground pools.** Every outdoor lamp marker may carry a `pool`: its light is painted on the ground by one
     instanced, multiplicative quad per lamp, all lamps of a zone in **one draw call**, on every tier. This is the
     "baked light first" rule applied to lamps: a plaza reads between its lamp posts at night although the LightPool
     still lights only the nearest `2 / 4 / 6` point lights, each clamped to `6 m`. Pools are counted in the zone
     budget as one instanced mesh (`level_lamp_pools`).
   - **One key light per level (shadowless on Mobile/Laptop; tight outdoor shadow on High/Ultra).** `LevelAtmosphere.key`
     is a single `DirectionalLight` (overcast sun by day, moon by night). On Mobile and Laptop it keeps `castShadow = false`
     so it gives rock, trees and facades form shading without using a shadow slot. On Desktop High and Ultra
     (`tier === "ultra"`), in canonical outdoor zones that have zero active shadow-casting marker spotlights (such as Lands
     End Terrace and Sutro Baths Ruins), it claims `1` shadow slot with a tight `±18 m` texel-snapped orthographic frustum
     (`2048×2048`) constrained to the zone's `shadowCastingChunks`.
   - **Zone-aware atmosphere.** `LevelAtmosphere.zones` lets enclosed zones (caves, cellars, vaults, bunkers) state
     their own ambient, fog and key, blended over about half a second on a zone change.
   - **Lit windows cost no lights.** `window:shop` / `window:room` panes fake a room behind the glass in the fragment
     shader on Laptop/Ultra (interior mapping) and fall back to a flat lit pane on Mobile.
5. **Continuous levels (Phase 2):** level `.glb` geometry is budgeted per zone as the sum of the visibility chunks seen from that zone plus the zone's reactive props; marker lights go through the same LightPool (point lights never cast shadows). See [`docs/specs/phase2-level-pipeline.md`](specs/phase2-level-pipeline.md) §5 rule 6a and §7 (`npm run verify:levels`).

---

## 3. Target Performance Tiers & Auto-Scaler Budgets

The engine includes a **Graphics Settings Menu** (`Mobile / Low`, `Laptop / Balanced`, `Desktop / High`, `Desktop / Ultra`, plus `Auto`) backed by a rolling 2-second FPS & `renderer.info.render.triangles` governor:

| Metric / Effect | Mobile Tier (Phone Browser) | Balanced Tier (Laptop Browser) | High Preset (Desktop Shell Default) | Ultra Tier (Desktop / PS5 Setup) |
| :--- | :--- | :--- | :--- | :--- |
| **Target FPS / Max DPR** | `30–60 FPS` @ max `1.5x` DPR | `60 FPS` @ max `1.75x` DPR | `60–120 FPS` @ `2.0x` DPR *(capped at `2560×1440` internal px)* | `60–120 FPS` @ `2.0x` DPR |
| **Visible Scene Triangles / Frame** | **`<= 75,000` tris** | **`<= 180,000` tris** | **`<= 400,000` tris** | **`<= 400,000` tris** |
| **Total Triangles Drawn / Sec** *(incl. shadow passes)* | **`<= 5.0M` tris/sec** | **`<= 18.0M` tris/sec** | **`<= 45.0M` tris/sec** | **`<= 45.0M` tris/sec** |
| **Max Draw Calls / Frame** | **`<= 75`** | **`<= 140`** | **`<= 240`** | **`<= 240`** |
| **Active Non-Shadow `PointLight`s** | Max **`2`** (nearest to camera) | Max **`4`** (distance-culled) | Max **`6`** (distance-culled) | Max **`6`** (distance-culled) |
| **Shadow-Casting `Spot/Dir` Lights** | `0` (baked AO + contact blob) | `1` (`1024×1024` PCF, `radius: 1`) | `2` (`2048×2048` Vogel-disk PCF, `radius: 2.5`) | `2` (`2048×2048` Vogel-disk PCF, `radius: 2.5`) |
| **Door-Peek Reach / Chunk Culling** | Zone + eye bands (`10 m` peek) | Zone + eye bands (`10 m` peek) | Zone + eye bands (`18 m` peek) | Zone + eye bands (`24 m` peek) |
| **"Karl the Fog" Rendering** | `THREE.FogExp2` + 2 scrolling 2D mist planes | `FogExp2` + animated Simplex-noise drift planes | Multi-layer depth fog + god-ray spotlight cones | Multi-layer depth fog + god-ray spotlight cones |
| **Post-Processing** | Tone-mapping only (0 extra passes) | Single merged Bloom + Vignette pass | Bloom + Subtle 1907 Film Grain + Wet-Surface SSR | Bloom + Subtle 1907 Film Grain + Wet-Surface SSR |
| **Texture Compression** | Basis/KTX2 (`1K` max atlas) | KTX2 / WebP (`2K` max atlas) | KTX2 (`2K–4K` hero close-ups) | KTX2 (`2K–4K` hero close-ups) |

### Close-Up Puzzle Trick (Huge Performance Win!)
Whenever the player clicks into a **Close-Up Inspection / Mini-Game Rig** (e.g., the Victorian Fuse Box, 1907 Edison Dynamo, or Hacked Fortune-Teller):
- Background room geometry outside the close-up frustum automatically **freezes shadow updates** (or swaps to a blurred depth-of-field capture), letting us spend a generous **`40k` triangle + crisp `SpotLight` budget** making the brass gears, glass fuses, and sourdough bowls look jaw-droppingly tactile even on a mobile phone!
