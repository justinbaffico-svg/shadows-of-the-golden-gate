import { beforeAll, describe, expect, it } from "vitest";
import { buildCheckpoints } from "../scripts/build-checkpoints.js";
import type { ZoneId } from "../src/contracts/zones.js";
import { ZONE_SCENES } from "../src/scenes/index.js";
import { stageCharacters } from "../src/scenes/CharacterStandees.js";
import { CHARACTER_POSTS, charactersPresent } from "../src/state/character-presence.js";
import { createGameStore } from "../src/state/game-store.js";
import { isHotspotEligible } from "../src/state/hotspots.js";
import { reconcileProgress, setDayNight, type ProgressState } from "../src/state/progression.js";
import { createMemorySaveStorage } from "../src/state/save.js";

/**
 * Owner report: "the repair man wasn't in Hawthorne House even though I could talk to him". The
 * standee and the talk hotspot had separate rules; these pin them to one.
 */

const PARLOR: ZoneId = "zone_1a_parlor";
const JULIAN_TALK = "hotspot_1a_dialogue_julian_interrogation";

/** Dialogue hotspots that are NOT a face-to-face talk with a staged figure, and why. */
const NOT_FACE_TO_FACE: Readonly<Record<string, string>> = {
  hotspot_1a_dialogue_wainscot_passage_unlock: "the sleuth's own observation",
  hotspot_1c_dialogue_phone_client_hospital_checkin: "phone",
  hotspot_1c_dialogue_phone_cousins_act1: "phone",
  hotspot_1c_dialogue_act3_wayfarer_lidar_breakthrough_call: "phone",
  hotspot_1c_dialogue_act3_wayfarer_lidar_forensics_reveal: "forensics tablet",
  hotspot_1c_dialogue_phone_brothers_act3_4: "phone",
  hotspot_2a_dialogue_phone_cousins_act4: "phone",
  hotspot_2b_dialogue_bunker_map_rack: "the sleuth's own observation",
  hotspot_2c_dialogue_bunker_audit_discovery: "the sleuth's own observation",
  hotspot_2c_dialogue_bunker_chime_crate_discovery: "the sleuth's own observation",
  hotspot_3c_dialogue_hacked_oracle_override_act3: "machine",
  hotspot_4b_dialogue_magazine_ambush: "the sleuth's own observation",
  hotspot_4b_dropbar_scuffs: "the sleuth's own observation",
  hotspot_4d_gallery_loophole: "the sleuth's own observation",
  hotspot_5a1_terrace_discovery_dialogue: "narration with an incoming call",
  hotspot_sutro_drained_arch_marks: "the sleuth's own observation",
  hotspot_5a3_open_copper_chest: "the sleuth's own observation",
  hotspot_5a3_stereoscope_dialogue: "the sleuth's own observation",
  hotspot_5b1_parlor_arrival_dialogue: "1907 narration",
  hotspot_5b1_oracle_ring_hide_dialogue: "1907 narration",
  hotspot_5b2_camera_obscura_dialogue: "1907 narration",
  hotspot_5b3_edison_dynamo_dialogue: "1907 narration",
  hotspot_6a_dialogue_vip_terminal_snoop: "the sleuth's own search",
  hotspot_6a_dialogue_fail_drone_catch: "trap",
  hotspot_6a_dialogue_phone_partner_act4: "phone",
  hotspot_6b_dialogue_rotunda_acoustic_study: "the sleuth's own observation",
};

const dialogueHotspots = () => Object.values(ZONE_SCENES).flatMap((scene) =>
  (scene?.hotspots ?? []).filter((h) => h.target.kind === "dialogue").map((hotspot) => ({ zoneId: scene!.zoneId, hotspot })));

const talkIdsOf = (post: (typeof CHARACTER_POSTS)[number]) =>
  [...post.talkHotspotIds, ...(post.joins ? [post.joins.hotspotId] : [])];

/** Every real story state in the walkthrough, also flipped to the other time of day and mid-snoop. */
let states: readonly { readonly label: string; readonly progress: ProgressState }[];
beforeAll(() => {
  states = buildCheckpoints(new Date("2026-01-01T00:00:00Z")).flatMap(({ fileName, record }) => {
    const base = record.progress;
    const day = base.timeOfDay === "day";
    const flipped: ProgressState = {
      ...base,
      timeOfDay: day ? "night" : "day",
      flags: [...base.flags.filter((f) => f !== "time_is_day" && f !== "time_is_night"), day ? "time_is_night" : "time_is_day"],
    };
    const variants = [{ label: fileName, progress: base }, { label: `${fileName} flipped clock`, progress: flipped }];
    for (const flag of ["snoop_julian_cellar_active", "snoop_tessa_crissy_field_active", "snoop_dante_fog_bell_active", "snoop_mira_stage_rehearsal_active"] as const) {
      variants.push({ label: `${fileName} + ${flag}`, progress: { ...base, flags: [...base.flags, flag] } });
    }
    return variants;
  });
}, 120_000);

describe("who is here: one rule for the standee and the talk hotspot", () => {
  it("classifies every dialogue hotspot, so a new talk spot cannot skip the presence rule", () => {
    const all = dialogueHotspots();
    const inPerson = new Set(CHARACTER_POSTS.flatMap(talkIdsOf));
    for (const { hotspot } of all) {
      const id = hotspot.hotspotId;
      expect(inPerson.has(id) !== (id in NOT_FACE_TO_FACE), `${id} must be exactly one of: a character post, NOT_FACE_TO_FACE`).toBe(true);
    }
    for (const post of CHARACTER_POSTS) {
      for (const id of talkIdsOf(post)) {
        expect(all.some((entry) => entry.zoneId === post.zoneId && entry.hotspot.hotspotId === id), `${post.zoneId} ${id}`).toBe(true);
      }
    }
  });

  it("never offers a face-to-face talk unless that character is drawn in the zone, in any level", () => {
    const talks = dialogueHotspots().filter(({ hotspot }) => !(hotspot.hotspotId in NOT_FACE_TO_FACE));
    const ghosts: string[] = [];
    for (const { label, progress } of states) {
      for (const { zoneId, hotspot } of talks) {
        if (!isHotspotEligible(progress, hotspot)) continue;
        const posts = CHARACTER_POSTS.filter((post) => post.talkHotspotIds.includes(hotspot.hotspotId)
          || (post.joins?.hotspotId === hotspot.hotspotId && progress.flags.includes(post.joins.afterFlag as never)));
        if (posts.length === 0) continue; // a machine until the character joins it
        const drawn = stageCharacters(zoneId, progress, "ultra").map((c) => c.characterId);
        if (!posts.some((post) => drawn.includes(post.characterId))) ghosts.push(`${label}: ${hotspot.hotspotId}`);
      }
    }
    expect(ghosts).toEqual([]);
  });

  it("draws every character the rule says is present (anchors and art resolve)", () => {
    for (const { label, progress } of states) {
      for (const zoneId of new Set(CHARACTER_POSTS.map((post) => post.zoneId))) {
        expect(stageCharacters(zoneId, progress, "ultra").map((c) => c.characterId), `${label} ${zoneId}`)
          .toEqual(charactersPresent(zoneId, progress).map((post) => post.characterId));
      }
    }
  });

  it("leaves a figure silent only where the story means it to", () => {
    const silent = new Set<string>();
    for (const { progress } of states) {
      for (const zoneId of new Set(CHARACTER_POSTS.map((post) => post.zoneId))) {
        for (const post of charactersPresent(zoneId, progress)) {
          const live = talkIdsOf(post).some((id) => {
            const hotspot = ZONE_SCENES[zoneId]!.hotspots.find((h) => h.hotspotId === id)!;
            return isHotspotEligible(progress, hotspot);
          });
          if (!live) silent.add(`${zoneId} ${post.pose}`);
        }
      }
    }
    // Story gates (no cufflink yet) or figures with nothing to say here.
    expect([...silent].sort()).toEqual([
      "zone_1a_parlor julian_kneel_spirit_level",
      "zone_1d_cellar_workshop julian_cellar_dumbwaiter",
      // Rehearsing at the podium mic: the sleuth slips backstage instead of questioning her.
      "zone_6a_lagoon_pavilion mira_podium_spotlit",
      "zone_7b_cellhouse_broadway mira_locked_casemate",
    ]);
  });
});

describe("the contractor in Hawthorne House", () => {
  const julianTalk = () => ZONE_SCENES[PARLOR]!.hotspots.find((h) => h.hotspotId === JULIAN_TALK)!;
  const julianIn = (zoneId: ZoneId, progress: ProgressState) =>
    stageCharacters(zoneId, progress, "mobile").find((c) => c.characterId === "suspect_victorian");

  /** The shape of the owner's save: study searched, clock turned to night, back in the parlor. */
  function afterStudyAtNight(): ProgressState {
    const base = states.find((s) => s.label.startsWith("23-"))!.progress;
    const night = setDayNight({ ...base, zoneId: PARLOR }, "night").progress;
    expect(night.timeOfDay).toBe("night");
    return reconcileProgress(night).progress;
  }

  it("is on stage at night whenever he can be talked to, and the talk opens", () => {
    const progress = afterStudyAtNight();
    expect(isHotspotEligible(progress, julianTalk())).toBe(true);
    expect(julianIn(PARLOR, progress)).toMatchObject({ pose: "julian_workbench_standing", hotspotId: JULIAN_TALK });
    const store = createGameStore({ services: { storage: createMemorySaveStorage() } });
    store.setState({ phase: "playing", progress, seenCinematics: ["C1"] });
    expect(store.getState().interactHotspot(julianTalk())).toBe("dialogue");
  });

  it("cannot be talked to in the parlor while he is lured down to the cellar", () => {
    const base = afterStudyAtNight();
    const lured: ProgressState = { ...base, flags: [...base.flags, "snoop_julian_cellar_active"] };
    expect(julianIn(PARLOR, lured)).toBeUndefined();
    expect(isHotspotEligible(lured, julianTalk())).toBe(false);
    expect(julianIn("zone_1d_cellar_workshop", lured)?.pose).toBe("julian_cellar_dumbwaiter");
  });
});
