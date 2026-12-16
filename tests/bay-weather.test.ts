import { describe, expect, it } from "vitest";
import { coastalAtmosphere, resolveAtmosphere } from "../src/levels/atmosphere.js";
import { LEVEL_ATMOSPHERES } from "../src/levels/registry.js";
import { MARINE_LOOKS } from "../src/scenes/shared/marine-fog.js";
import { bayWeather, clearMorning } from "../src/state/bay-weather.js";
import type { ProgressState } from "../src/state/progression.js";
import { timeOfDayLabel } from "../src/ui/common.js";

const start = { flags: [], acquiredItemIds: [] } as const;
const reunion = { ...start, flags: ["solved_puzzle_13_assay_triad_vault"] } as const;
const house = "level_1_hawthorne_house";

describe("Karl the Fog", () => {
  it("keeps both towers in view on arrival, closes over the gauge and opens after the rangefinder", () => {
    const battery = "level_2_presidio";
    const gauge = { flags: [], acquiredItemIds: ["item_helmholtz_resonator_gauge"] } as const;
    const later = { ...gauge, flags: ["solved_puzzle_08_foghorn_rangefinder"] } as const;
    expect(bayWeather(battery, "day", start)).toBe("mist");
    expect(bayWeather(battery, "day", gauge)).toBe("bank");
    expect(bayWeather(battery, "day", later)).toBe("breaks");
    expect(bayWeather(battery, "night", later)).toBe("bank");
    expect(bayWeather("level_4_fort_point", "day", gauge)).toBe("thick");
    expect(MARINE_LOOKS.breaks.bank).toBeGreaterThan(0);
    expect(MARINE_LOOKS.breaks.bank).toBeLessThan(MARINE_LOOKS.mist.bank);
    expect(MARINE_LOOKS.mist.bank).toBeLessThan(MARINE_LOOKS.bank.bank);
    expect(MARINE_LOOKS.bank.bank).toBeLessThan(MARINE_LOOKS.thick.bank);
  });

  it("keeps a bright patch at the Wharf and carries the midnight bank across the bay", () => {
    const launch = { ...start, flags: ["act5_started"] } as const;
    expect(bayWeather("level_3_wharf", "day", start)).toBe("breaks");
    expect(bayWeather("level_3_wharf", "night", start)).toBe("bank");
    expect(bayWeather("level_3_wharf", "night", launch)).toBe("crossing");
    expect(bayWeather("level_7_alcatraz", "night", launch)).toBe("crossing");
    expect(bayWeather("level_6_palace", "night", start)).toBe("bank");
    expect(bayWeather("level_5a_lands_end", "day", start)).toBe("mist");
    expect(bayWeather("level_5b_cliff_house_1907", "storm_1907", reunion)).toBe("storm");
  });

  it("clears on the first line of the reunion and after loading a completed case, never in the midnight vault", () => {
    expect(bayWeather(house, "day", start)).toBe("bank");
    expect(timeOfDayLabel({ ...start, timeOfDay: "day" })).toBe("Foggy Day");
    const cases: ProgressState["flags"][] = [reunion.flags, ["act5_epilogue_reached"]];
    for (const flags of cases) {
      expect(clearMorning("day", flags)).toBe(true);
      expect(bayWeather(house, "day", { ...start, flags })).toBe("morning");
      expect(timeOfDayLabel({ flags, timeOfDay: "day" })).toBe("Clear Morning");
      expect(timeOfDayLabel({ flags, timeOfDay: "night" })).toBe("Gaslit Night");
      expect(bayWeather("level_7_alcatraz", "night", { ...start, flags })).toBe("crossing");
    }
    expect(MARINE_LOOKS.morning.haze + MARINE_LOOKS.morning.bank).toBe(0);
  });

  it("lets the street clear through the transoms without overwriting cellar, bunker or storm lighting", () => {
    const look = resolveAtmosphere(LEVEL_ATMOSPHERES[house]!, "zone_1a_parlor", false);
    const arrival = coastalAtmosphere(look, "zone_1a_parlor", "bank", false);
    const morning = coastalAtmosphere(look, "zone_1a_parlor", "morning", false);
    expect(arrival.fog.density).toBeGreaterThan(morning.fog.density);
    expect(morning.key.intensity).toBeGreaterThan(arrival.key.intensity);
    expect(coastalAtmosphere(look, "zone_1d_cellar_workshop", "morning", false)).toBe(look);
    expect(coastalAtmosphere(look, "zone_2c_plotting_bunker", "bank", false)).toBe(look);
    expect(coastalAtmosphere(look, "zone_5b1_1907_ocean_parlor", "storm", true)).toBe(look);
  });
});
