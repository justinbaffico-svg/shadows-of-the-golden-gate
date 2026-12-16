import type { SleuthMode } from "../../../contracts/puzzles.js";
export const GATES = ["AND", "OR", "XOR", "NAND", "NOT"] as const;
export type Gate = (typeof GATES)[number];
export const firewallBudget = (mode: SleuthMode) =>
  mode === "amateur" ? 14 : 9;
export function gateOutput(gate: Gate, a: boolean, b: boolean) {
  switch (gate) {
    case "AND":
      return a && b;
    case "OR":
      return a || b;
    case "XOR":
      return a !== b;
    case "NAND":
      return !(a && b);
    case "NOT":
      return !a;
  }
}
export const INPUT_WORDS = [
  [false, false],
  [false, true],
  [true, false],
  [true, true],
] as const;
export const truthWord = (gate: Gate) =>
  INPUT_WORDS.map(([a, b]) => Number(gateOutput(gate, a, b))).join("");
export const PACKET_CHECKSUMS = [
  "0110",
  "1110",
  "0110",
  "1110",
  "0111",
] as const;
export type FirewallState = {
  gates: number[];
  moves: number;
  locked: boolean;
  solved: boolean;
  message: string;
};
export const initialFirewall = (): FirewallState => ({
  gates: [0, 1, 0, 1, 0],
  moves: 0,
  locked: false,
  solved: false,
  message:
    "Route five archive packets. Each socket must reproduce its four-bit checksum.",
});
export function turnGate(
  s: FirewallState,
  index: number,
  direction: number,
  mode: SleuthMode,
): FirewallState {
  if (
    s.locked ||
    s.solved ||
    s.moves >= firewallBudget(mode) ||
    index < 0 ||
    index >= 5
  )
    return s;
  const gates = s.gates.map((g, i) =>
    i === index ? (g + Math.sign(direction) + 5) % 5 : g,
  );
  const moves = s.moves + 1;
  const solved = gates.every(
    (g, i) => truthWord(GATES[g]!) === PACKET_CHECKSUMS[i],
  );
  return {
    gates,
    moves,
    solved,
    locked: !solved && moves === firewallBudget(mode),
    message: solved
      ? "Archive packets authenticated. Correspondence and the reconstructed cipher are unlocked."
      : moves === firewallBudget(mode)
        ? "Routing budget exhausted. Reset the terminal to try a fresh path."
        : `Route changed. ${firewallBudget(mode) - moves} operations remain.`,
  };
}
