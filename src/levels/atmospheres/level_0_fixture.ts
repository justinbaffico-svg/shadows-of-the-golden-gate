import type { LevelAtmosphere } from "../types.js";

/** Plain warm interior: gaslit IBL, light dust haze, amber fill, neutral-warm grade. */
export const level0FixtureAtmosphere: LevelAtmosphere = {
  environmentPreset: "victorianGaslit",
  environmentIntensity: 0.7,
  fog: { color: "#2a2018", density: 0.012 },
  ambient: { color: "#f3e3cc", intensity: 0.42 },
  hemisphere: { sky: "#f1e4d0", ground: "#4a3020", intensity: 0.38 },
  colorGrade: "victorianGaslight",
};
