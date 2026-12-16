import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { STANDEE_MANIFEST, STANDEE_CAPS, resolveStandee } from "../src/art/standees-manifest.js";
import { STORYBOARD_MANIFEST } from "../src/art/storyboards-manifest.js";
import { stageCharacters } from "../src/scenes/CharacterStandees.js";
import { ZONE_SCENES } from "../src/scenes/index.js";
import { createInitialProgress, type ProgressState } from "../src/state/progression.js";

function progressWith(flags: ProgressState["flags"]): ProgressState {
  return { ...createInitialProgress("amateur"), flags };
}

describe("Step 3.5 standee placement and asset contract", () => {
  it("keeps the opening figure on the existing dialogue authority, not the pocket-door inspection anchor", () => {
    const [figure] = stageCharacters("zone_1a_parlor", progressWith(["time_is_day", "act1_started"]), "mobile");
    const talk = ZONE_SCENES.zone_1a_parlor!.hotspots.find((h) => h.hotspotId === figure!.hotspotId)!;
    expect(figure!.pose).toBe("julian_kneel_spirit_level");
    expect([figure!.position[0], figure!.position[2]]).toEqual([talk.position[0], talk.position[2]]);
    expect(talk.target).toEqual({ kind: "dialogue", treeId: "act1_julian_parlor_interrogation" });
    expect(talk.condition).toEqual({ requiredFlags: ["found_trident_cufflink"] });
  });

  it("keeps snoop rooms empty without deleting their existing conversation hotspots", () => {
    expect(stageCharacters("zone_1a_parlor", progressWith(["time_is_day", "snoop_julian_cellar_active"]), "laptop")).toHaveLength(0);
    expect(stageCharacters("zone_2a_military_archive", progressWith(["act1_started", "snoop_tessa_crissy_field_active"]), "laptop")).toHaveLength(0);
    expect(stageCharacters("zone_3d_chandlery_office", progressWith(["snoop_dante_fog_bell_active"]), "laptop")).toHaveLength(0);
  });

  it("caps epilogue at three on Mobile while making the active fourth speaker visible", () => {
    const progress = progressWith(["act5_epilogue_reached"]);
    expect(stageCharacters("zone_1a_parlor", progress, "mobile").map((c) => c.characterId)).not.toContain("suspect_cable");
    const active = stageCharacters("zone_1a_parlor", progress, "mobile", [], "suspect_cable");
    expect(active).toHaveLength(3);
    expect(active[0]!.characterId).toBe("suspect_cable");
    expect(stageCharacters("zone_1a_parlor", progress, "laptop")).toHaveLength(4);
    expect(STANDEE_CAPS).toEqual({ mobile: 3, laptop: 5, ultra: 6 });
  });

  it("shot poses replace rather than duplicate an ordinary character and share the cap", () => {
    const cast = stageCharacters("zone_1a_parlor", progressWith(["act5_epilogue_reached"]), "mobile", [
      { characterId: "suspect_victorian", pose: "julian_kneel_spirit_level", at: "parlor_center_rug" },
      { characterId: "hooded_slicker", pose: "slicker_snatch", at: "parlor_entry_foyer" },
    ]);
    expect(cast.length).toBeLessThanOrEqual(3);
    expect(cast.filter((c) => c.characterId === "suspect_victorian")).toHaveLength(1);
  });

  it("every advertised available asset exists and pose reuse is explicit", () => {
    for (const character of Object.values(STANDEE_MANIFEST)) {
      for (const asset of Object.values(character.poses)) {
        expect(asset.available).toBe(true);
        expect(existsSync(`public${asset.src}`)).toBe(true);
        if (asset.sourcePose) expect(character.poses[asset.sourcePose]?.src).toBe(asset.src);
      }
    }
    for (const asset of Object.values(STORYBOARD_MANIFEST)) {
      if (asset.available) expect(existsSync(`public${asset.src}`)).toBe(true);
    }
    expect(Object.values(STORYBOARD_MANIFEST).filter((p) => !p.available)).toHaveLength(0);
  });

  it("unknown poses are nonblocking omissions and heights are per-character", () => {
    expect(resolveStandee("unknown", "unknown")).toBeUndefined();
    expect(resolveStandee("suspect_victorian", "julian_kneel_spirit_level")?.heightMeters).toBe(1.3);
    expect(resolveStandee("suspect_victorian", "julian_workbench_standing")?.heightMeters).toBe(1.8);
  });
});
