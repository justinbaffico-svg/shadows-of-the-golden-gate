import { createStore } from "zustand/vanilla";

/**
 * Hidden details read this session (docs/12 section 1.4). Session only: never saved, never
 * part of `progress`, and reading one grants nothing.
 */
export const readDetailsStore = createStore<{ readonly ids: ReadonlySet<string> }>(() => ({ ids: new Set<string>() }));

export function markDetailRead(detailId: string): void {
  const { ids } = readDetailsStore.getState();
  if (ids.has(detailId)) return;
  readDetailsStore.setState({ ids: new Set([...ids, detailId]) });
}
