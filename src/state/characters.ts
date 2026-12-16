import { useCallback } from "react";
import { createStore } from "zustand/vanilla";
import rawCharacters from "../../config/characters.json";
import {
  CHARACTER_TOKEN_PATHS,
  CharactersConfigSchema,
  resolveCharacterToken,
  type CharacterTokenPath,
  type CharactersConfig,
} from "../contracts/characters.js";
import { useStoreSelector } from "./use-store.js";

/**
 * Live `config/characters.json` store.
 *
 * Every `{{...}}` template token in dialogue, documents, the story DAG, the HUD and art
 * manifests is resolved against this store at render / playback time. Nothing caches a
 * resolved string, so replacing the config (`setCharactersConfig`, or Vite HMR on the JSON
 * file in dev) re-renders the whole game with the new names.
 */
interface CharactersState {
  readonly config: CharactersConfig;
  readonly revision: number;
}

export const charactersStore = createStore<CharactersState>(() => ({
  config: CharactersConfigSchema.parse(rawCharacters),
  revision: 0,
}));

export function getCharactersConfig(): CharactersConfig {
  return charactersStore.getState().config;
}

/** Validates and swaps the active cast. Throws (and keeps the old cast) on an invalid config. */
export function setCharactersConfig(raw: unknown): CharactersConfig {
  const config = CharactersConfigSchema.parse(raw);
  charactersStore.setState((state) => ({ config, revision: state.revision + 1 }));
  return config;
}

const TOKEN_REGEX = /\{\{([^{}]+)\}\}/g;
const KNOWN_TOKEN_PATHS: ReadonlySet<string> = new Set(CHARACTER_TOKEN_PATHS);

/**
 * Lenient runtime interpolation. Canonical tokens resolve against the active config; an
 * unknown or unresolvable token is left visible instead of throwing mid-render (authoring
 * errors are caught by `npm run verify:contracts`, not by crashing the player's game).
 */
export function resolveTokens(text: string, config: CharactersConfig = getCharactersConfig()): string {
  if (!text.includes("{{")) return text;
  return text.replace(TOKEN_REGEX, (full, rawPath: string) => {
    const path = rawPath.trim();
    if (!KNOWN_TOKEN_PATHS.has(path)) return full;
    try {
      return resolveCharacterToken(config, path as CharacterTokenPath);
    } catch {
      return full;
    }
  });
}

export function useCharacters(): CharactersConfig {
  return useStoreSelector(charactersStore, (state) => state.config);
}

/** Returns a resolver bound to the live cast; its identity changes whenever the cast changes. */
export function useTokenResolver(): (text: string) => string {
  const config = useCharacters();
  return useCallback((text: string) => resolveTokens(text, config), [config]);
}

export function useResolvedText(text: string): string {
  const config = useCharacters();
  return resolveTokens(text, config);
}

if (import.meta.hot) {
  import.meta.hot.accept("../../config/characters.json", (mod) => {
    const next: unknown = mod?.default;
    if (next === undefined) return;
    try {
      setCharactersConfig(next);
    } catch (error) {
      console.warn("[characters] Ignored invalid config/characters.json hot update.", error);
    }
  });
}
