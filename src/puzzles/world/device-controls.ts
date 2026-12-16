import type { WorldControlSpec, WorldInput } from "./types.js";

export function press(id: string, label: string): WorldControlSpec {
  return { id, label, drag: { kind: "press" } };
}

export function rotary(id: string, label: string): WorldControlSpec {
  return { id, label, drag: { kind: "rotary", detentDegrees: 30 } };
}

export function lever(id: string, label: string): WorldControlSpec {
  return { id, label, drag: { kind: "linear", axis: "y", detentPx: 30 } };
}

// Tap either side of a wheel to turn a single detent without dragging.
export function direction(input: WorldInput): -1 | 1 {
  if (input.kind === "step") return input.delta;
  return input.at && input.at.u < 0 ? -1 : 1;
}
