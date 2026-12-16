import type { ComponentType } from "react";
import { adoptLevel } from "./adopt.js";
import { createLevelScene } from "./LevelScene.js";
import type { AdoptedLevel, LevelDefinition, LevelZoneParts } from "./types.js";
import type { ZoneSceneProps } from "../scenes/types.js";
import type { ZoneGraphicsBudget } from "../contracts/graphics.js";

/**
 * Adopt a level definition against its legacy modules and bind the shared `LevelScene`.
 * Used by `src/scenes/index.ts` for canonical levels and by the dev entry for the fixture.
 */
export function hostLevel<Z extends string>(
  definition: LevelDefinition<Z>,
  legacyModules: Readonly<Partial<Record<Z, LevelZoneParts<Z>>>>,
  options: { readonly budgetFor?: (zoneId: string) => ZoneGraphicsBudget | undefined } = {},
): AdoptedLevel<Z> & { readonly Scene: ComponentType<ZoneSceneProps> } {
  const Scene = createLevelScene({
    levelId: definition.levelId,
    markers: definition.markers,
    atmosphere: definition.atmosphere,
    legacy: legacyModules,
    ...(definition.visibility ? { visibility: definition.visibility } : {}),
  });
  return {
    ...adoptLevel(definition.markers, legacyModules, {
      Scene,
      atmosphere: definition.atmosphere,
      ...(definition.visibility ? { visibility: definition.visibility } : {}),
      ...(options.budgetFor ? { budgetFor: options.budgetFor } : {}),
    }),
    Scene,
  };
}
