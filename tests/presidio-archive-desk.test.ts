import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { ZoneId } from "../src/contracts/zones.js";
import { advanceCapsule } from "../src/engine/collision/capsule.js";
import { nearestSafeFeet, walkComponentAt } from "../src/engine/collision/placement.js";
import { DEFAULT_CAPSULE, type CapsuleState, type CollisionWorld } from "../src/engine/collision/types.js";
import { compileCollisionWorld, isFeetValid } from "../src/engine/collision/world.js";
import { InputManager } from "../src/engine/input/index.js";
import { EngineRuntime } from "../src/engine/runtime/EngineRuntime.js";
import { levelNavigation } from "../src/levels/navigation.js";
import { LEVELS, LEVEL_VISIBILITY } from "../src/levels/registry.js";
import { localToLevel } from "../src/levels/space.js";
import type { LevelMarkers } from "../src/levels/types.js";
import { ZONE_SCENES } from "../src/scenes/index.js";
import { LEGACY_ZONE_SCENES } from "../src/scenes/legacy.js";
import {
  presidioCuratorTalkHotspotId,
  stageCharacters,
  standeeTargets,
} from "../src/scenes/CharacterStandees.js";
import { getDialogueTree } from "../src/state/catalog.js";
import { getCharactersConfig, resolveTokens } from "../src/state/characters.js";
import { createGameStore } from "../src/state/game-store.js";
import { hotspotVerb, isHotspotEligible } from "../src/state/hotspots.js";
import {
  applyEffect,
  createInitialProgress,
  type ProgressState,
} from "../src/state/progression.js";
import { createMemorySaveStorage, writeSave } from "../src/state/save.js";
import { settingsStore } from "../src/state/settings.js";
import { SPEAKER_NAME_TOKENS } from "../src/ui/common.js";
import {
  blockedTalkPrompt,
  blockedTalkRefusal,
  interactionHint,
} from "../src/ui/interaction-hints.js";

const LEVEL_ID = "level_2_presidio";
const definition = LEVELS.find((level) => level.levelId === LEVEL_ID)!;
const markers = definition.markers as LevelMarkers<ZoneId>;
const ALL_OPEN = new Set(markers.doors.map((door) => door.doorId));
const NOOP_HUD = {
  moveFocus: () => false,
  activate: () => false,
  clickAction: () => false,
  cursorTargets: () => [],
};

const CURATOR_TALK_IDS = [
  "hotspot_2a_dialogue_act1_curator_interrogation",
  "hotspot_2a_dialogue_act2_curator_followup",
  "hotspot_2a_dialogue_act4_bunker_snoop",
] as const;

const DESK_PROP_IDS = [
  "hotspot_2a_clue_scorched_1907_archive_scans",
  "hotspot_2a_item_wigwag_cipher_disc",
  "hotspot_2a_item_fort_point_ordnance_pass",
  "hotspot_2a_item_crissy_field_ordnance_ledger_key",
  "hotspot_2a_dialogue_phone_cousins_act4",
  "hotspot_2a_tessa_locked_desk_drawer",
] as const;

function compilePresidio(omit?: readonly string[]): CollisionWorld {
  const nav = levelNavigation(markers, markers.zones[0]!.spawn.position, ALL_OPEN, omit);
  const compiled = compileCollisionWorld(nav.bounds, nav.geometry);
  if (!compiled.ok) throw new Error(compiled.reason);
  return compiled.value;
}

function walkToward(
  world: CollisionWorld,
  start: CapsuleState,
  targetX: number,
  targetZ: number,
  maxSeconds = 8,
): CapsuleState {
  let state = start;
  const ticks = Math.round(maxSeconds * 120);
  for (let tick = 0; tick < ticks; tick += 1) {
    const dx = targetX - state.feet.x;
    const dz = targetZ - state.feet.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 0.04) break;
    const speed = Math.min(2.2, Math.max(0.8, distance * 6));
    const next = advanceCapsule(
      world,
      state,
      new Vector3((dx / distance) * speed, 0, (dz / distance) * speed),
      1 / 120,
    );
    if (!next.ok) throw new Error(next.reason);
    state = next.value;
  }
  return state;
}

function makeArchiveProgress(patch?: {
  readonly flags?: readonly string[];
  readonly clues?: readonly string[];
  readonly timeOfDay?: "day" | "night";
}): ProgressState {
  let progress: ProgressState = {
    ...createInitialProgress("amateur"),
    zoneId: "zone_2a_military_archive",
  };
  if (patch?.flags || patch?.clues) {
    progress = applyEffect(progress, {
      setFlags: patch.flags as never,
      unlockClues: patch.clues as never,
    }).progress;
  }
  if (patch?.timeOfDay === "night") {
    progress = applyEffect(progress, { setFlags: ["time_is_night"] }).progress;
  } else if (patch?.timeOfDay === "day") {
    progress = applyEffect(progress, { setFlags: ["time_is_day"] }).progress;
  }
  return { ...progress, zoneId: "zone_2a_military_archive" };
}

function makeRuntimeAt(progress: ProgressState, feet: readonly [number, number, number], yaw: number) {
  const storage = createMemorySaveStorage();
  writeSave(storage, "slot_1", {
    progress,
    secondChance: null,
    seenCinematics: ["C1"],
    dialogue: null,
    nav: {
      zoneId: "zone_2a_military_archive",
      mode: "free",
      pan: { yaw: 0, pitch: 0 },
      feet: [...feet],
      yaw,
      pitch: -0.05,
    },
  });
  const store = createGameStore({
    services: { storage, playtestStorage: createMemorySaveStorage() },
  });
  const input = new InputManager({ getGamepads: () => [] });
  const runtime = new EngineRuntime({
    store,
    input,
    hud: NOOP_HUD,
    onFootstep: () => undefined,
    initialTier: "laptop",
  });
  const camera = new PerspectiveCamera(62, 16 / 9, 0.08, 260);
  const rect = { left: 0, top: 0, width: 1280, height: 720 };
  let now = 0;
  const frame = (count = 1) => {
    for (let i = 0; i < count; i += 1) {
      now += 1000 / 60;
      runtime.frame(1 / 60, now, { camera, rect });
      camera.position.copy(runtime.controller.pose.eye);
      camera.quaternion.copy(runtime.controller.pose.quaternion);
      camera.updateMatrixWorld();
    }
  };
  expect(store.getState().loadSlot("slot_1")).toBe(true);
  frame(4);
  return { store, input, runtime, camera, rect, frame };
}

function projectClient(
  point: readonly [number, number, number],
  camera: PerspectiveCamera,
  rect: { readonly left: number; readonly top: number; readonly width: number; readonly height: number },
): { readonly x: number; readonly y: number } {
  const v = new Vector3(point[0], point[1], point[2]).project(camera);
  return {
    x: rect.left + (v.x * 0.5 + 0.5) * rect.width,
    y: rect.top + (-v.y * 0.5 + 0.5) * rect.height,
  };
}

describe("Presidio level escape & anti-trap regression (zones 2a, 2b, 2c)", () => {
  const desktopWorld = compilePresidio();
  const mobileWorld = compilePresidio(LEVEL_VISIBILITY[LEVEL_ID]!.mobileOmitSolids!);
  const archiveSpawn = markers.zones.find((z) => z.zoneId === "zone_2a_military_archive")!.spawn.position;
  const bunkerSpawn = markers.zones.find((z) => z.zoneId === "zone_2c_plotting_bunker")!.spawn.position;

  it("has zero disconnected walkable pockets anywhere across zones 2a, 2b, and 2c (Desktop & Mobile)", () => {
    for (const [label, world] of [
      ["desktop", desktopWorld],
      ["mobile", mobileWorld],
    ] as const) {
      const home = walkComponentAt(
        world,
        new Vector3(archiveSpawn[0], archiveSpawn[1] + DEFAULT_CAPSULE.skin, archiveSpawn[2]),
      );
      expect(home, `${label} home component`).toBeGreaterThanOrEqual(0);
      const isolated: string[] = [];
      for (const support of markers.nav.supports) {
        const y = support.y + DEFAULT_CAPSULE.skin;
        const step = Math.max(support.maxXZ[0] - support.minXZ[0], support.maxXZ[1] - support.minXZ[1]) > 12 ? 0.25 : 0.1;
        for (let x = support.minXZ[0] + 0.05; x <= support.maxXZ[0] - 0.05; x += step) {
          for (let z = support.minXZ[1] + 0.05; z <= support.maxXZ[1] - 0.05; z += step) {
            const probe = new Vector3(x, y, z);
            if (!isFeetValid(world, probe)) continue;
            const component = walkComponentAt(world, probe);
            if (component !== home) {
              isolated.push(`${label} ${support.id} (${x.toFixed(2)}, ${z.toFixed(2)}) comp=${component}`);
            }
          }
        }
      }
      expect(isolated, `isolated trapped pockets (${label})`).toEqual([]);
    }
  });

  it("reaches 100% of valid floor cells in the Archive interior and Plotting Bunker with zero traps", () => {
    const checkRoom = (
      name: string,
      world: CollisionWorld,
      supportIds: ReadonlySet<string>,
      spawn: readonly [number, number, number],
      step = 0.1,
    ) => {
      const valid = new Map<string, readonly [number, number, number]>();
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      let floorY = 0;
      for (const s of markers.nav.supports) {
        if (!supportIds.has(s.id)) continue;
        minX = Math.min(minX, s.minXZ[0]);
        maxX = Math.max(maxX, s.maxXZ[0]);
        minZ = Math.min(minZ, s.minXZ[1]);
        maxZ = Math.max(maxZ, s.maxXZ[1]);
        floorY = s.y + DEFAULT_CAPSULE.skin;
      }
      const key = (ix: number, iz: number) => `${ix},${iz}`;
      const toGrid = (x: number, z: number) => [Math.round((x - minX) / step), Math.round((z - minZ) / step)] as const;
      const nx = Math.ceil((maxX - minX) / step);
      const nz = Math.ceil((maxZ - minZ) / step);
      for (let ix = 0; ix <= nx; ix += 1) {
        const x = minX + ix * step;
        for (let iz = 0; iz <= nz; iz += 1) {
          const z = minZ + iz * step;
          if (isFeetValid(world, new Vector3(x, floorY, z))) {
            valid.set(key(ix, iz), [x, floorY, z]);
          }
        }
      }
      const [sx, sz] = toGrid(spawn[0], spawn[2]);
      expect(valid.has(key(sx, sz)), `${name} spawn valid`).toBe(true);
      const visited = new Set<string>([key(sx, sz)]);
      const queue: [number, number][] = [[sx, sz]];
      for (let head = 0; head < queue.length; head += 1) {
        const [cx, cz] = queue[head]!;
        for (const [dx, dz] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ] as const) {
          const k = key(cx + dx, cz + dz);
          if (visited.has(k) || !valid.has(k)) continue;
          visited.add(k);
          queue.push([cx + dx, cz + dz]);
        }
      }
      expect(visited.size, `${name} reachable cells`).toBe(valid.size);
    };

    checkRoom(
      "Archive interior",
      desktopWorld,
      new Set(["reading_floor", "entry_floor", "stacks_floor", "office_floor"]),
      archiveSpawn,
      0.1,
    );
    checkRoom("Plotting bunker", desktopWorld, new Set(["bunker_floor"]), bunkerSpawn, 0.1);
  });

  it("seals the curator desk U-well and west wall against capsule wedging and lets the player walk away from every desk/door edge", () => {
    const floorY = archiveSpawn[1] + DEFAULT_CAPSULE.skin;
    // Zero valid capsule poses inside the curator's desk footprint or between desk and west wall.
    for (let x = -5.88; x <= -3.45; x += 0.05) {
      for (let z = 49.7; z <= 51.7; z += 0.05) {
        expect(
          isFeetValid(desktopWorld, new Vector3(x, floorY, z)),
          `desk footprint (${x.toFixed(2)}, ${z.toFixed(2)}) must not admit player capsule`,
        ).toBe(false);
      }
    }

    // Drive the capsule hard into the desk front, north/south corners, stacks doorway edge, and
    // verify the player can always walk straight back to the reading-room spawn.
    const start = nearestSafeFeet(
      desktopWorld,
      new Vector3(archiveSpawn[0], floorY + DEFAULT_CAPSULE.eyeHeight, archiveSpawn[2]),
    );
    if (!start.ok) throw new Error(start.reason);

    const probes: readonly (readonly [string, readonly (readonly [number, number])[]])[] = [
      ["desk front center", [[-2.6, 50.7], [-3.8, 50.7]]],
      ["desk north arm & stacks doorway edge", [[-2.8, 49.1], [-5.8, 49.1], [-5.5, 49.65]]],
      ["desk south arm & reading table aisle", [[-2.8, 52.0], [-4.8, 52.0], [-5.6, 51.9]]],
      ["stacks north doorway through to south aisle", [[-2.8, 49.1], [-7.5, 49.1], [-7.5, 53.6], [-10.0, 54.7]]],
    ];
    for (const [label, waypoints] of probes) {
      let state = start.value;
      for (const [tx, tz] of waypoints) state = walkToward(desktopWorld, state, tx, tz, 6);
      // Escape back to the reading-room spawn (via stacks doorway and south aisle if in stacks).
      if (state.feet.x < -5.9) {
        state = walkToward(desktopWorld, state, -7.8, 54.6, 6);
        state = walkToward(desktopWorld, state, -7.8, 53.6, 6);
        state = walkToward(desktopWorld, state, -4.5, 53.6, 6);
        state = walkToward(desktopWorld, state, -4.5, 52.0, 4);
        state = walkToward(desktopWorld, state, 0.0, 52.0, 6);
      } else {
        state = walkToward(desktopWorld, state, -2.5, 51.0, 4);
      }
      state = walkToward(desktopWorld, state, archiveSpawn[0], archiveSpawn[2], 8);
      expect(
        Math.hypot(state.feet.x - archiveSpawn[0], state.feet.z - archiveSpawn[2]),
        `escape from ${label}`,
      ).toBeLessThan(0.25);
    }
  });
});

describe("Presidio curator talk routing, night behavior, and desk hotspot separation", () => {
  const legacyArchive = LEGACY_ZONE_SCENES.zone_2a_military_archive!;
  const levelArchive = ZONE_SCENES.zone_2a_military_archive!;
  const byId = (id: string) => levelArchive.hotspots.find((h) => h.hotspotId === id)!;
  const legacyById = (id: string) => legacyArchive.hotspots.find((h) => h.hotspotId === id)!;

  it("routes the curator standee and single active talk hotspot to Act 1, Act 2, and Act 4 by story state", () => {
    const cases: readonly [string, ProgressState, string, string][] = [
      [
        "Act 1 day",
        makeArchiveProgress({ flags: ["act1_started"], timeOfDay: "day" }),
        "hotspot_2a_dialogue_act1_curator_interrogation",
        "act1_presidio_tessa_interrogation",
      ],
      [
        "Act 2 day",
        makeArchiveProgress({ flags: ["act1_started", "act2_started"], timeOfDay: "day" }),
        "hotspot_2a_dialogue_act2_curator_followup",
        "act2_presidio_tessa_fort_point_followup",
      ],
      [
        "Act 4 day (with LiDAR proof)",
        makeArchiveProgress({
          flags: ["act1_started", "act2_started", "act4_started"],
          clues: ["clue_lidar_planted_cufflink_proof"],
          timeOfDay: "day",
        }),
        "hotspot_2a_dialogue_act4_bunker_snoop",
        "tree_act4_presidio_bunker_snoop",
      ],
    ];

    for (const [label, progress, expectedHotspotId, expectedTreeId] of cases) {
      expect(presidioCuratorTalkHotspotId(progress), label).toBe(expectedHotspotId);

      // Exactly ONE curator talk hotspot is eligible in this state.
      const eligible = CURATOR_TALK_IDS.filter((id) => isHotspotEligible(progress, byId(id)));
      expect(eligible, `${label} eligible curator talk hotspots`).toEqual([expectedHotspotId]);

      // Standee stages inside the desk and binds that exact talk hotspot.
      const staged = stageCharacters("zone_2a_military_archive", progress, "laptop");
      expect(staged, `${label} staged standees`).toHaveLength(1);
      expect(staged[0]!.characterId).toBe("suspect_presidio");
      expect(staged[0]!.hotspotId).toBe(expectedHotspotId);

      // Interacting with the active talk hotspot opens the exact right dialogue tree.
      const store = createGameStore({ services: { storage: createMemorySaveStorage() } });
      store.setState({ phase: "playing", progress, seenCinematics: ["C1"] });
      expect(store.getState().interactHotspot(byId(expectedHotspotId)), label).toBe("dialogue");
      expect(store.getState().dialogue?.treeId, label).toBe(expectedTreeId);
    }
  });

  it("clears the curator and all talk hotspots during the Crissy Field snoop, in Act 5, and at night (with a clear after-hours hint)", () => {
    const snoop = makeArchiveProgress({
      flags: ["act1_started", "act2_started", "act4_started", "snoop_tessa_crissy_field_active"],
      clues: ["clue_lidar_planted_cufflink_proof"],
      timeOfDay: "day",
    });
    expect(stageCharacters("zone_2a_military_archive", snoop, "laptop")).toHaveLength(0);
    expect(CURATOR_TALK_IDS.filter((id) => isHotspotEligible(snoop, byId(id)))).toEqual([]);
    expect(isHotspotEligible(snoop, byId("hotspot_2a_item_crissy_field_ordnance_ledger_key"))).toBe(true);

    const act5 = makeArchiveProgress({
      flags: ["act1_started", "act2_started", "act4_started", "act4_completed"],
      clues: ["clue_lidar_planted_cufflink_proof"],
      timeOfDay: "day",
    });
    expect(stageCharacters("zone_2a_military_archive", act5, "laptop")).toHaveLength(0);
    expect(CURATOR_TALK_IDS.filter((id) => isHotspotEligible(act5, byId(id)))).toEqual([]);

    const night = makeArchiveProgress({ flags: ["act1_started"], timeOfDay: "night" });
    expect(stageCharacters("zone_2a_military_archive", night, "laptop")).toHaveLength(0);
    expect(CURATOR_TALK_IDS.filter((id) => isHotspotEligible(night, byId(id)))).toEqual([]);

    // Tokenized after-hours fallback text explains why she isn't available at night.
    const charactersConfig = getCharactersConfig();
    const curatorName = charactersConfig.suspects.find((s) => s.id === "suspect_presidio")!.fullName;
    for (const id of CURATOR_TALK_IDS) {
      const prompt = resolveTokens(blockedTalkPrompt(night, "suspect_presidio", id), charactersConfig);
      const refusal = resolveTokens(blockedTalkRefusal(night, "suspect_presidio", id), charactersConfig);
      expect(prompt).toContain(curatorName);
      expect(prompt.toLowerCase()).toContain("day");
      expect(refusal).toContain(curatorName);
      expect(refusal.toLowerCase()).toContain("daytime");
    }
  });

  it("gives every desk hotspot outward-facing normals, clear separation, and a verb + tokenized-name talk prompt", () => {
    const charactersConfig = getCharactersConfig();
    // All curator talk anchors and desk props carry `facing` pointing out of the desk front (+X).
    for (const id of [...CURATOR_TALK_IDS, ...DESK_PROP_IDS]) {
      const legacy = legacyById(id);
      const level = byId(id);
      expect(legacy.facing?.normal, `${id} legacy facing`).toEqual([1, 0, 0]);
      expect(level.facing?.normal, `${id} level facing`).toEqual([1, 0, 0]);
    }

    // Talk prompt clearly displays verb + curator full name resolved from config/characters.json.
    const expectedName = charactersConfig.suspects.find((s) => s.id === "suspect_presidio")!.fullName;
    const dayProgress = makeArchiveProgress({ flags: ["act1_started"], timeOfDay: "day" });
    for (const id of CURATOR_TALK_IDS) {
      const h = byId(id);
      expect(h.interactionRadiusMeters).toBeGreaterThanOrEqual(2.4);
      expect(hotspotVerb(dayProgress, h)).toBe("talk");
      const speaker = getDialogueTree(h.target.kind === "dialogue" ? h.target.treeId : "")?.primarySpeakerId;
      expect(speaker).toBe("suspect_presidio");
      const label = `Talk to ${resolveTokens(SPEAKER_NAME_TOKENS[speaker!], charactersConfig)}`;
      expect(label).toBe(`Talk to ${expectedName}`);
    }

    // Drawer and phone hotspots carry distinct, tokenized prompts.
    const drawerHint = interactionHint(dayProgress, byId("hotspot_2a_tessa_locked_desk_drawer"));
    const phoneHint = interactionHint(dayProgress, byId("hotspot_2a_dialogue_phone_cousins_act4"));
    expect(drawerHint?.prompt?.toLowerCase()).toContain("drawer");
    expect(resolveTokens(phoneHint?.prompt ?? "", charactersConfig)).toContain(
      charactersConfig.phoneFriends.bestFriends.duoLabel,
    );

    // Non-overlapping 3D separation between co-existing desk hotspots and the curator's head.
    const talkHead = localToLevel(
      markers.zones.find((z) => z.zoneId === "zone_2a_military_archive")!.origin,
      [-4.22, 1.48, 1.1],
    );
    const props = DESK_PROP_IDS.map((id) => byId(id));
    for (const prop of props) {
      const anchor = prop.markerPosition ?? prop.position;
      const distToCuratorHead = Math.hypot(
        anchor[0] - talkHead[0],
        anchor[1] - talkHead[1],
        anchor[2] - talkHead[2],
      );
      expect(distToCuratorHead, `${prop.hotspotId} vs curator head`).toBeGreaterThanOrEqual(0.7);
    }
    const mutuallyExclusiveDrawer = new Set([
      "hotspot_2a_tessa_locked_desk_drawer",
      "hotspot_2a_item_crissy_field_ordnance_ledger_key",
    ]);
    for (let i = 0; i < props.length; i += 1) {
      for (let j = i + 1; j < props.length; j += 1) {
        const a = props[i]!;
        const b = props[j]!;
        if (mutuallyExclusiveDrawer.has(a.hotspotId) && mutuallyExclusiveDrawer.has(b.hotspotId)) continue;
        const pa = a.markerPosition ?? a.position;
        const pb = b.markerPosition ?? b.position;
        const dist = Math.hypot(pa[0] - pb[0], pa[1] - pb[1], pa[2] - pb[2]);
        expect(dist, `${a.hotspotId} vs ${b.hotspotId}`).toBeGreaterThanOrEqual(0.35);
      }
    }
  });

  it("through EngineRuntime: both clicking her standee and pressing Interact near her start the right act conversation", () => {
    // Saved free-roam pose uses zone-local coordinates (adopted into level space on load).
    const inFrontOfDesk: readonly [number, number, number] = [-2.2, DEFAULT_CAPSULE.skin, 1.1];
    const cases: readonly [string, ProgressState, string][] = [
      [
        "Act 1",
        makeArchiveProgress({ flags: ["act1_started"], timeOfDay: "day" }),
        "act1_presidio_tessa_interrogation",
      ],
      [
        "Act 2",
        makeArchiveProgress({ flags: ["act1_started", "act2_started"], timeOfDay: "day" }),
        "act2_presidio_tessa_fort_point_followup",
      ],
      [
        "Act 4",
        makeArchiveProgress({
          flags: ["act1_started", "act2_started", "act4_started"],
          clues: ["clue_lidar_planted_cufflink_proof"],
          timeOfDay: "day",
        }),
        "tree_act4_presidio_bunker_snoop",
      ],
    ];

    for (const [label, progress, expectedTreeId] of cases) {
      // 1. Pressing Interact near her in front of the desk (looking west at her).
      {
        const { store, input, runtime, frame } = makeRuntimeAt(progress, inFrontOfDesk, Math.PI / 2);
        expect(runtime.focusedHotspot?.hotspotId, `${label} focused by reticle`).toBe(
          presidioCuratorTalkHotspotId(progress),
        );
        input.injectAction("interact");
        frame(2);
        expect(store.getState().dialogue?.treeId, `${label} interact action`).toBe(expectedTreeId);
        runtime.dispose();
      }

      // 2. Clicking directly on her standee body from in front of the desk.
      const prevLock = settingsStore.getState().pointerLockLook;
      settingsStore.getState().update({ pointerLockLook: false });
      try {
        const { store, input, runtime, camera, rect, frame } = makeRuntimeAt(progress, inFrontOfDesk, Math.PI / 2);
        const targetEl = new EventTarget();
        const winEl = new EventTarget();
        const docEl = new EventTarget();
        Object.assign(winEl, { document: docEl });
        const detach = input.attach(targetEl as unknown as HTMLElement, winEl as unknown as Window);
        const target = standeeTargets("zone_2a_military_archive", progress, "laptop")[0]!;
        const chest = projectClient(
          [target.base[0], target.base[1] + target.heightMeters * 0.65, target.base[2]],
          camera,
          rect,
        );
        const makePointerEvent = (type: string) =>
          Object.assign(new Event(type), {
            clientX: chest.x,
            clientY: chest.y,
            movementX: 0,
            movementY: 0,
            button: 0,
            buttons: type === "pointerdown" ? 1 : 0,
            pointerId: 1,
            pointerType: "mouse",
            isPrimary: true,
          });
        targetEl.dispatchEvent(makePointerEvent("pointermove"));
        frame(1);
        targetEl.dispatchEvent(makePointerEvent("pointerdown"));
        targetEl.dispatchEvent(makePointerEvent("pointerup"));
        frame(2);
        expect(store.getState().dialogue?.treeId, `${label} standee click`).toBe(expectedTreeId);
        detach();
        runtime.dispose();
      } finally {
        settingsStore.getState().update({ pointerLockLook: prevLock });
      }
    }
  });
});
