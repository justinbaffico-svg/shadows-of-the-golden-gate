import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { STORY_PROP_MANIFEST } from "../src/art/story-props-manifest.js";

/** Static binding gate complements browser rendering: no registry-only required story props. */
export function verifyCinematicPropSourceBindings(): string[] {
  const scenes = fileURLToPath(new URL("../src/scenes/", import.meta.url));
  const files: { path: string; text: string }[] = [];
  const collect = (directory: string) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) collect(path);
      else if (entry.name.endsWith(".tsx")) files.push({ path, text: readFileSync(path, "utf8") });
    }
  };
  collect(scenes);
  const errors: string[] = [];
  for (const [name, prop] of Object.entries(STORY_PROP_MANIFEST)) {
    const landmark = prop.zoneId.match(/^zone_([1-7])/)?.[1];
    const bindings = files.filter((file) => file.text.includes(`name="${name}"`) || file.text.includes(`name='${name}'`));
    if (!bindings.length) errors.push(`${name}: required story prop has no named scene group`);
    if (!bindings.some((file) => file.path.includes(`/loc${landmark}_`))) errors.push(`${name}: no binding in the owning landmark for ${prop.zoneId}`);
    if (prop.required !== "story") errors.push(`${name}: story-required prop may not be tier-pruned`);
  }
  return errors;
}
