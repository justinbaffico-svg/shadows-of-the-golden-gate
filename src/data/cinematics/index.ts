import type { CinematicDefinition } from "../../contracts/cinematics.js";
import C1 from "./C1.json";
import C2 from "./C2.json";
import C3 from "./C3.json";
import C4 from "./C4.json";
import C5 from "./C5.json";
import C6 from "./C6.json";
import C7 from "./C7.json";
import C8 from "./C8.json";
import C9 from "./C9.json";
import C10 from "./C10.json";
import C11 from "./C11.json";
import B1 from "./B1.json";
import B2 from "./B2.json";
import B3 from "./B3.json";
import B4 from "./B4.json";
import S1 from "./S1.json";
import S2 from "./S2.json";
import S3 from "./S3.json";
import S4 from "./S4.json";
import S5 from "./S5.json";
import S6 from "./S6.json";
import S7 from "./S7.json";
import S8 from "./S8.json";
import A2 from "./A2.json";
import A3 from "./A3.json";
import A4 from "./A4.json";

export const CINEMATICS: readonly CinematicDefinition[] = [C1, C2, C3, C4, C5, C6, C7, C8, C9, C10, C11, B1, B2, B3, B4, S1, S2, S3, S4, S5, S6, S7, S8, A2, A3, A4] as readonly CinematicDefinition[];
/**
 * Storyboards C4-C8 are authored on dialogue nodes, but the same story beats can be reached from
 * a 3D hotspot (puzzle fixture or era portal) without opening that conversation. These triggers
 * let either path play the storyboard; `seenCinematics` makes it play once.
 */
export type StoryboardTrigger =
  | { readonly id: string; readonly kind: "puzzle_solved"; readonly puzzleId: string }
  | { readonly id: string; readonly kind: "zone_entered"; readonly zoneId: string; readonly fromEra: "2026" | "1907" };

export const STORYBOARD_TRIGGERS: readonly StoryboardTrigger[] = [
  { id: "C4", kind: "zone_entered", zoneId: "zone_5b1_1907_ocean_parlor", fromEra: "2026" },
  { id: "C5", kind: "zone_entered", zoneId: "zone_5a3_basalt_sea_cave", fromEra: "1907" },
  { id: "C6", kind: "puzzle_solved", puzzleId: "puzzle_20_wayfarer_lidar_forensics" },
  { id: "C7", kind: "puzzle_solved", puzzleId: "puzzle_21_clipper_ship_safe" },
  { id: "C8", kind: "puzzle_solved", puzzleId: "puzzle_23_pythia_tensor_firewall" },
];
export const STORYBOARD_IDS: ReadonlySet<string> = new Set(STORYBOARD_TRIGGERS.map((trigger) => trigger.id));

export function getCinematic(id: string): CinematicDefinition | undefined {
  return CINEMATICS.find((cinematic) => cinematic.id === id);
}
export function getCinematicForNode(treeId: string, nodeId: string): CinematicDefinition | undefined {
  return CINEMATICS.find((cinematic) => cinematic.treeId === treeId && cinematic.startNodeId === nodeId);
}
