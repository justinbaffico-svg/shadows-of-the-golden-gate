import { CINEMATICS } from "../src/data/cinematics/index.js";
import { validateCinematics, cinematicLineOrder } from "../src/data/cinematics/validate.js";
import { CINEMATIC_VALIDATION_ASSETS } from "../src/data/cinematics/validation-assets.js";

import { verifyCinematicPropSourceBindings } from "./cinematic-prop-source-checks.js";

const errors = [...validateCinematics(CINEMATICS, CINEMATIC_VALIDATION_ASSETS), ...verifyCinematicPropSourceBindings()];
if (errors.length) {
  console.error(`Cinematic reference validation failed (${errors.length}):\n${errors.map((error) => `  ${error}`).join("\n")}`);
  process.exitCode = 1;
} else {
  const lines = CINEMATICS.reduce((count, cinematic) => count + cinematicLineOrder(cinematic.shots).length, 0);
  console.log(`Cinematics verified: ${CINEMATICS.length} sequences; ${lines} original voice lines in authored order; all scene, document, sound, panel, pose, prop and handoff references resolve.`);
}
