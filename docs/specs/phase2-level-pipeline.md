# Phase 2 spec: continuous level pipeline

Version 1.1, 2026-11-14 (1.1 adds `chunks` visibility groups and records the `glass` / `emissive:<hex>` material names). Parent plan: `docs/10-production-polish-remediation-plan.md`.
This file is the contract between the Blender-side builder and the engine-side builder. Change it only by agreement, and bump the version.

## 1. Decisions

| # | Decision | Reason |
| --- | --- | --- |
| P1 | A **level** is one continuous 3D space that hosts one or more canonical zones. `ZoneId`s, hotspot IDs, camera node IDs, the story DAG, and `src/contracts/**` do not change. | Progression, saves, cinematics, standees, and audio all key on these IDs. |
| P2 | Level architecture is a `.glb` built by a deterministic Blender Python script (Blender 5.2, headless). The same script writes a **markers JSON** sidecar with all gameplay data. The engine never parses gameplay data out of the `.glb`. | Markers stay importable in Node for tests and verifiers without a glTF parser. |
| P3 | Collision stays on the existing axis-aligned capsule engine (`src/engine/collision`). Levels supply support patches, step links, and solids through the markers. Stairs are tread-by-tread supports with rise <= 0.30 m. No mesh collision library in this phase. | The existing engine already supports step-linked treads and has 700+ tests around it. Mesh collision (`three-mesh-bvh`) is deferred until a level needs curved or sloped walkable surfaces. |
| P4 | Each hosted zone has an **origin** (translation plus yaw in 90 degree steps) inside its level. Existing zone-local authored data (hotspot positions, camera nodes, reactive story props) is transformed into level space at adoption time. Markers may override any individual position. | Lets a room be enlarged around its existing layout without re-staging every cinematic and standee. |
| P5 | Inside a level, moving between zones is seamless: crossing a zone volume changes `progress.zoneId` with no fade, no respawn, no scene remount. Former same-level `transition` hotspots become **doors**. A door stays shut and solid until `canEnterZone` allows the target zone. | Removes hard cuts while keeping every progression gate. |
| P6 | Travel between levels keeps the existing fade or transit-map flow. | Out of scope to change. |
| P7 | Zones not yet hosted by a level keep working exactly as today. Adoption is per level. | Rollout is incremental (Phases 3 and 4). |
| P8 | Materials in the `.glb` are placeholders named `pbr:<kind>` or `pbr:<kind>:<hex>`. At load the engine swaps them for the shared library in `src/scenes/shared/` (same kinds, optional tint). UVs are world-scale (1 UV unit = 1 m) written by the Blender kit. Two non-library names are also defined: `glass` (transparent pane material) and `emissive:<hex>` (lamp glass, picked up by bloom). Unknown material names are left as authored and reported once in dev. Phase 4c adds `lamp:<hex>` (lamp glass that follows the level's lamp glow: dim by day, HDR at night) and `window:<shop\|room\|frost>:<hex>` (lit panes seen from outside; `shop` and `room` are interior-mapped on Laptop/Ultra, a flat lit pane on Mobile; UVs are one unit per bay across and 0..1 up the pane, written by `sotgg_outdoor.lit_pane`). A name in the `pbr:` / `emissive:` / `lamp:` / `window:` namespaces that does not resolve is an error in `verify:levels`. | One material look across glb levels and JSX props, no texture files shipped. |

## 2. Coordinate convention

- Markers and engine: metres, radians, right-handed, **+Y up**, three.js convention (same as today).
- Blender authoring: Z up. The kit converts on export: `three(x, y, z) = blender(x, z, -y)`. glTF export uses `+Y up`. Every number in the markers JSON is already in three.js space.
- Yaw is rotation about +Y, 0 = facing -Z, positive = counter-clockwise seen from above (three.js default).

## 3. Files

| Path | Owner | Purpose |
| --- | --- | --- |
| `tools/blender/sotgg_kit.py` | Blender builder | Reusable authoring helpers (section 6) |
| `tools/blender/levels/<levelId>.py` | Level author | One script per level |
| `tools/blender/build-level.sh <levelId>` | Blender builder | Runs Blender headless, writes the two outputs below, exits non-zero on failure |
| `public/assets/levels/<levelId>.glb` | generated, committed | Render geometry only |
| `src/levels/data/<levelId>.markers.json` | generated, committed | Gameplay data (section 4) |
| `src/levels/types.ts`, `schema.ts` | Engine builder | TS types and zod schema for markers |
| `src/levels/adopt.ts` | Engine builder | Pure `adoptLevel()` (section 5) |
| `src/levels/registry.ts` | Engine builder | `LEVELS`, `levelForZone(zoneId)` |
| `src/levels/LevelScene.tsx` | Engine builder | Loads the glb, swaps materials, mounts hosted zones' reactive props, lights, doors |
| `scripts/verify-levels.ts` (`npm run verify:levels`, added to `npm run verify`) | Engine builder | Section 7 checks |

Level IDs: `level_1_hawthorne_house`, then `level_2_presidio` and so on. The Phase 2 fixture is `level_0_fixture`.

## 4. Markers JSON schema (version 1)

```ts
type Vec3 = [x: number, y: number, z: number];
type Box = { min: Vec3; max: Vec3 };               // axis-aligned, level space

interface LevelMarkers {
  version: 1;
  levelId: string;
  glb: string;                                       // "assets/levels/<levelId>.glb"
  zones: Array<{
    zoneId: ZoneId;
    origin: { position: Vec3; yawQuarterTurns: 0 | 1 | 2 | 3 };
    volumes: Box[];                                  // membership; may not overlap another zone's volumes
    spawn: { position: Vec3; yawRad: number };       // feet position, must stand on a support
  }>;
  nav: {
    supports: Array<{ id: string; y: number; minXZ: [number, number]; maxXZ: [number, number] }>;
    stepLinks: Array<[string, string]>;              // rise or drop <= 0.30 m, shared edge or overlap
    solids: Array<{ id: string } & Box>;             // walls, furniture, railings
  };
  doors: Array<{
    doorId: string;
    nodeName: string;                                // glb node that moves
    solidId: string;                                 // nav solid removed when open
    motion: { kind: "hinge"; openYawRad: number } | { kind: "slide"; offset: Vec3 };
    fromZoneId: ZoneId; toZoneId: ZoneId;            // equal for a purely decorative interior door
    transitionHotspotId?: string;                    // existing transition hotspot this door replaces
    startsOpen?: boolean;
  }>;
  hotspots: Array<{                                  // overrides only; unlisted hotspots use origin transform
    hotspotId: string; zoneId: ZoneId; position: Vec3;
    interactionRadiusMeters?: number;
    highlightNodes?: string[];                       // glb nodes pulsed when targeted
  }>;
  cameraNodes: Array<{                               // overrides only; nodeId must already exist in the zone
    zoneId: ZoneId; nodeId: string; position: Vec3; quaternion: [number, number, number, number];
  }>;
  lights: Array<{
    id: string; kind: "point" | "spot"; position: Vec3; target?: Vec3;
    color: string; intensity: number; distance: number; angleRad?: number;
    castShadow: boolean;                             // must be false for kind "point"
    minTier: "mobile" | "laptop" | "ultra";
    zoneIds: ZoneId[];                               // active when the player is in one of these zones
    pool?: { y: number; radius: number };            // Phase 4c, point lights only: lamp light painted on the ground at height y
    nightOnly?: true;                                // Phase 4c: lit only while the level's lamps are on (not in daylight)
  }>;
  tierNodes: { laptopOnly: string[]; ultraOnly: string[] };   // glb nodes hidden below that tier
  chunks: Array<{                                    // visibility groups; every static render node belongs to exactly one
    chunkId: string;                                 // e.g. "parlor", "upper_hall", "street"
    nodes: string[];                                 // glb node names (already split by material and tier)
    visibleFromZones: ZoneId[];                      // rendered on Mobile and Laptop only while the player is in one of these zones
    stats: Record<"mobile" | "laptop" | "ultra", { triangles: number; meshes: number }>;
  }>;
  stats: Record<"mobile" | "laptop" | "ultra", { triangles: number; meshes: number }>;
}
```

Blender naming that the kit turns into markers (objects with these prefixes are never exported as render geometry):

| Blender object name | Becomes |
| --- | --- |
| `NAV_<id>` (box, top face is the walking surface) | `nav.supports` |
| `COL_<id>` (box) | `nav.solids` |
| `ZONE_<zoneId>_<n>` (box) | `zones[].volumes` |
| `ORIGIN_<zoneId>` (empty) | `zones[].origin` |
| `SPAWN_<zoneId>` (empty) | `zones[].spawn` |
| `HOT_<hotspotId>` (empty) | `hotspots[]` |
| `CAM_<zoneId>__<nodeId>` (camera or empty) | `cameraNodes[]` |
| `DOOR_<doorId>` (render object with custom props) | `doors[]`, plus its closed-state `COL_door_<doorId>` solid |
| `LIGHT_<id>` (point or spot light with custom props) | `lights[]` |

Step links are computed by the kit: two supports are linked when their rectangles share an edge of at least 0.3 m or overlap, and their heights differ by more than 0 and at most 0.30 m. Coplanar adjacent supports need no link.

## 5. Engine behaviour

`adoptLevel(markers, legacyModules)` is pure and returns one `ZoneSceneModule` per hosted zone, in level space:

- `hotspots`: every legacy hotspot keeps its ID, target, and condition. Position = marker override if present, else legacy position transformed by the zone origin. Legacy `transition` hotspots whose target zone is in the same level are kept in the list (so the story index is unchanged) but are driven by the matching door.
- `cameraNodes`: same IDs and neighbours. Position and quaternion from the override, else transformed by origin.
- `walkBounds` and navigation: the whole level's nav for every hosted zone, with `spawn` from that zone's marker. The collision world is compiled once per level and recompiled (new revision) when a door opens or closes.
- `Scene`: the shared `LevelScene` for that level, mounted with a key of the level ID so it does not remount on same-level zone changes.
- `gpu`: from `stats`, plus the reactive props' own descriptors.

Runtime rules:

1. Zone tracking: each frame in free-roam, the zone whose volume contains the player's feet is the candidate. If it differs from `progress.zoneId` for 150 ms, call the store's zone change in seamless mode: no fade, no respawn, no bridge vignette, autosave as usual. If `canEnterZone` refuses, the player is pushed back to the last valid position (this should not happen because the door is still solid, but it is the safety net).
2. Doors: interact prompt "Open". If `toZoneId` is allowed, animate over 0.6 s, remove the solid, play a door sound. Otherwise play the existing "blocked" feedback for that transition. Opened story doors stay open for the session; state is not saved (re-derived from `canEnterZone` on load, auto-opening doors to zones already visited).
3. Classic mode: selecting a camera node in another zone of the same level changes zone seamlessly with the normal node glide.
4. Reactive props: each hosted zone may export a `Props` component (the story-reactive parts of its old `Scene`, without walls, floor, ceiling, or static furniture now in the glb). `LevelScene` mounts it under the zone origin transform. Props for all zones of the level stay mounted on Laptop and Ultra; on Mobile only the current zone and zones sharing an open door with it.
5. Standees, cinematics, and inspection close-ups read `ZONE_SCENES` as today and therefore receive level-space data with no further change.
6. Saves: a saved camera pose for a level-hosted zone is validated against the level collision world. If it is not on a support inside that zone's volumes, fall back to the zone spawn. Add `poseSpace: "level"` to new saves; poses without it in a hosted zone are treated as legacy zone-local and transformed by the origin before validation.
6a. Chunk visibility: on Mobile and Laptop a chunk's nodes are visible only while `progress.zoneId` is in its `visibleFromZones` (author these generously: a room is visible from itself and from every zone that can see into it through a door, window, or stairwell). Ultra renders every chunk. Budgets in `verify:levels` are checked per zone as the sum of the chunks visible from that zone, plus that zone's reactive props.
7. Lights obey the existing rules: point lights never cast shadows, and the active count per tier is capped (Mobile 2, Laptop 4, Ultra 6) by nearest-to-player selection through the existing light pool.
8. Loading: glb fetched with a loading vignette; geometry compressed with meshopt if the installed three.js decoder works offline, else uncompressed.

## 6. Blender kit API (minimum)

Deterministic, idempotent, no add-ons, no external files. All sizes in metres, authored in Blender Z-up.

| Function | Purpose |
| --- | --- |
| `reset_scene()` | Empty scene, metric units |
| `mat(kind, tint=None)` | Placeholder material `pbr:<kind>[:<hex>]` |
| `room(name, x0, y0, x1, y1, z0, height, floor_mat, wall_mat, ceil_mat, openings=[...])` | Walls with door and window cut-outs, floor, ceiling, skirting, crown moulding; emits `NAV_` floor and `COL_` wall boxes automatically |
| `opening(wall, offset, width, height, sill=0, kind="door"|"window"|"arch")` | Cut-out descriptor with frame and casing geometry |
| `stairs(name, start, direction, rise, run, width, steps, mat)` | Treads, risers, stringers, balustrade; emits one `NAV_` per tread and `COL_` for railings |
| `door(door_id, opening, kind, from_zone, to_zone, transition_hotspot=None)` | Panelled door leaf, `DOOR_` props and closed solid |
| `box_prop(...)`, `bevel_box(...)`, `turned_leg(...)`, `panel_wainscot(...)`, `bookshelf(...)`, `fireplace(...)`, `window_sash(...)` | Furniture and millwork builders with bevels, never raw cubes |
| `marker_zone(...)`, `marker_origin(...)`, `marker_spawn(...)`, `marker_hotspot(...)`, `marker_camera(...)`, `marker_light(...)` | Marker objects from section 4 |
| `tier(obj, "laptop"|"ultra")` | Tag an object as tier-only detail |
| `chunk(chunk_id, visible_from_zones)` | Context manager: everything built inside belongs to that visibility chunk; `export_level` joins static meshes by (chunk, material, tier) |
| `world_uv(obj)` | Cube-projected UVs at 1 unit per metre (applied automatically by builders) |
| `export_level(level_id)` | Applies modifiers, joins static meshes by material and tier, writes glb and markers JSON, prints stats |
| `render_preview(path, camera_location, look_at)` | Headless EEVEE or Workbench still for author self-review; never shipped |

## 7. Verification (`npm run verify:levels`)

For every registered level:

1. Markers parse against the zod schema.
2. For each hosted zone, the set of hotspot IDs and the set of camera node IDs equal the legacy module's sets exactly. Targets and conditions are byte-identical.
3. Every spawn, every hotspot (within its interaction radius), and every camera node's foot point is reachable on the compiled collision world from the level's first spawn with all doors open.
4. With all story doors closed, each zone's spawn cannot reach another zone's volume except through a door.
5. Zone volumes do not overlap; every support lies inside the union of zone volumes or is listed as neutral circulation.
6. No point light has `castShadow: true`. `stats` are within tier budgets in `src/data/zone-graphics-budgets.json` for the worst hosted zone.
7. The `.glb` exists, and every `nodeName`, `highlightNodes`, and `tierNodes` entry names a node in it (checked by reading the glb JSON chunk).
8. `npm run verify:story` still passes unchanged.

## 8. Phase 2 deliverables and definition of done

- Kit, build script, fixture level `level_0_fixture`: two rooms on two floors joined by a hinged door and a 12-step stair, one window, three lights, a zone volume per room. It hosts no canonical zones; tests adopt it against two synthetic legacy modules.
- Engine support for everything in section 5, exercised by unit tests on the fixture, plus a dev-only entry (`?level=level_0_fixture`) that loads the fixture in free-roam for browser review.
- `npm run verify`, `npm run verify:gpu`, `npm run verify:levels`, `npm run build` all pass. All 29 legacy zones behave as before.
- `AGENTS.md` section 2 gains `tools/blender/` and `src/levels/` ownership lines; `docs/05` and `docs/06` get a short pointer to this spec.
