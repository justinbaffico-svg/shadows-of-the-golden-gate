import { STANDEE_MANIFEST } from "../../art/standees-manifest.js";
import { STORYBOARD_MANIFEST } from "../../art/storyboards-manifest.js";
import { STORY_PROP_MANIFEST } from "../../art/story-props-manifest.js";
import type { CinematicValidationAssets } from "./validate.js";

export const CINEMATIC_VALIDATION_ASSETS: CinematicValidationAssets = {
  panels: new Set(Object.keys(STORYBOARD_MANIFEST)),
  poses: new Set(Object.entries(STANDEE_MANIFEST).flatMap(([characterId, character]) => Object.keys(character.poses).map((pose) => `${characterId}:${pose}`))),
  props: new Map(Object.entries(STORY_PROP_MANIFEST)),
};
