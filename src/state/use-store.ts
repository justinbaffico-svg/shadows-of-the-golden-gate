import { useSyncExternalStore } from "react";
import type { StoreApi } from "zustand/vanilla";

/**
 * Subscribes a component to a vanilla Zustand store.
 *
 * Unlike `zustand`'s own `useStore`, the server snapshot is the store's CURRENT state rather
 * than its initial state. The game is a client-only app with no hydration step, so there is
 * no markup to mismatch, and static renders (tests, a future pre-rendered title card) show
 * what the store actually holds.
 *
 * As with any external-store selector, return a value that is referentially stable while the
 * state is unchanged: select existing slices, do not build new objects or arrays.
 */
export function useStoreSelector<S, T>(store: StoreApi<S>, selector: (state: S) => T): T {
  const getSnapshot = () => selector(store.getState());
  return useSyncExternalStore(store.subscribe, getSnapshot, getSnapshot);
}
