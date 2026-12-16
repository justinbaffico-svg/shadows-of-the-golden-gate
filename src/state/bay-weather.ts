import type { TimeOfDay } from "../contracts/zones.js";
import type { ProgressState } from "./progression.js";

// The reunion begins before its final dialogue grants act5_epilogue_reached.
// Use the same vault condition as the returning cast, including on a restored save.
type Story = Pick<ProgressState, "flags" | "acquiredItemIds">;
export function clearMorning(time: TimeOfDay, flags: ProgressState["flags"]): boolean {
  return time === "day" && (flags.includes("solved_puzzle_13_assay_triad_vault") || flags.includes("act5_epilogue_reached"));
}

export type BayWeather = "morning" | "breaks" | "mist" | "bank" | "thick" | "crossing" | "storm";

/** The time, location and existing evidence determine the weather. No extra save data or puzzle timers. */
export function bayWeather(levelId: string, time: TimeOfDay, story: Story): BayWeather | null {
  const night = time === "night";
  if (time === "storm_1907" || levelId === "level_5b_cliff_house_1907") return "storm";
  if (clearMorning(time, story.flags)) return "morning";
  switch (levelId) {
    case "level_1_hawthorne_house":
      return night ? "thick" : "bank";
    case "level_2_presidio":
      // The plaque is legible on arrival. Fog closes in under the span as the gauge is recovered.
      if (night) return "bank";
      if (story.flags.includes("solved_puzzle_08_foghorn_rangefinder")) return "breaks";
      return story.acquiredItemIds.includes("item_helmholtz_resonator_gauge") ? "bank" : "mist";
    case "level_3_wharf":
      // The sea lions get a sunbreak. The Act V launch leaves this same pier in pea-soup fog.
      return night ? (story.flags.includes("act5_started") ? "crossing" : "bank") : "breaks";
    case "level_4_fort_point":
      return story.flags.includes("solved_puzzle_08_foghorn_rangefinder") && !night ? "bank" : "thick";
    case "level_5a_lands_end":
      return night ? "bank" : "mist";
    case "level_6_palace":
      return night ? "bank" : "mist";
    case "level_7_alcatraz":
      return night ? "crossing" : "bank";
    default:
      return null;
  }
}
