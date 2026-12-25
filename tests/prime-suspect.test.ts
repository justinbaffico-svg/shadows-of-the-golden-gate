import { describe, expect, it } from "vitest";
import { buildCheckpoints } from "../scripts/build-checkpoints.js";
import type { SuspectId } from "../src/contracts/characters.js";
import { getCinematic } from "../src/data/cinematics/index.js";
import { createGameStore } from "../src/state/game-store.js";
import { reconcileProgress, type ProgressState } from "../src/state/progression.js";
import { createMemorySaveStorage, parseSave, writeSave } from "../src/state/save.js";
import { createSecondChanceSnapshot, rewindToSnapshot } from "../src/state/second-chance.js";
import {
  namePrimeSuspect, primeSuspect, shouldInviteTheory, theoryStage, theoryVerdict, type TheoryEntry,
} from "../src/state/theory.js";

const built = buildCheckpoints();
const at = (number: number): ProgressState => built.find((c) => c.number === number)!.record.progress;
const JULIAN: SuspectId = "suspect_victorian";
const TESSA: SuspectId = "suspect_presidio";
const DANTE: SuspectId = "suspect_wharf";
const MIRA: SuspectId = "suspect_palace";
const theory = (...entries: [SuspectId, TheoryEntry["act"]][]) =>
  ({ everSetFlags: [], theory: entries.map(([suspectId, act]) => ({ suspectId, act })) });

describe("naming a prime suspect", () => {
  it("only accepts someone already met", () => {
    const start = at(2);
    expect(namePrimeSuspect(start, TESSA)).toBe(start);
    expect(primeSuspect(namePrimeSuspect(at(12), JULIAN))).toBe(JULIAN);
  });

  it("keeps the last name of each act, and an early call survives second thoughts", () => {
    const act2 = at(36);
    const first = namePrimeSuspect(namePrimeSuspect(act2, DANTE), TESSA);
    expect(first.theory).toEqual([{ suspectId: TESSA, act: 2 }]);
    const act3 = { ...at(58), theory: first.theory! };
    const wavered = namePrimeSuspect(act3, DANTE);
    expect(wavered.theory).toHaveLength(2);
    expect(namePrimeSuspect(wavered, TESSA).theory).toEqual(first.theory);
  });

  it("seals when the firewall names the culprits, and is answered when the case closes", () => {
    expect(theoryStage(at(74))).toBe("open");
    const proved = at(75);
    expect(theoryStage(proved)).toBe("sealed");
    expect(namePrimeSuspect(proved, TESSA)).toBe(proved);
    expect(theoryStage(at(86))).toBe("answered");
  });

  it("invites a theory once, on meeting a second suspect", () => {
    const invites = built.filter((c, i) => i > 0 && shouldInviteTheory(built[i - 1]!.record.progress, c.record.progress));
    expect(invites).toHaveLength(1);
    const [invite] = invites;
    const before = built[built.indexOf(invite!) - 1]!.record.progress;
    expect(shouldInviteTheory(before, namePrimeSuspect(invite!.record.progress, JULIAN))).toBe(false);
  });
});

describe("the verdict", () => {
  it.each([
    ["right", theory([JULIAN, 1], [TESSA, 2]), /suspect_presidio.*from Act II\./],
    ["right", theory([TESSA, 2], [MIRA, 4]), /suspect_presidio.*from Act II\./],
    ["right", theory([TESSA, 1], [DANTE, 2], [TESSA, 3]), /from Act III\./],
    ["slipped", theory([TESSA, 1], [DANTE, 3]), /suspect_presidio.*in Act I but settled on .*suspect_wharf/],
    ["wrong", theory([DANTE, 2]), /suspect_wharf.*innocent/],
    ["none", { everSetFlags: [] }, /^The culprits were/],
  ] as const)("is %s", (kind, progress, detail) => {
    const verdict = theoryVerdict(progress);
    expect(verdict.kind).toBe(kind);
    expect(verdict.detail).toMatch(detail);
    expect(verdict.detail).toMatch(/The culprits were .*suspect_presidio.* and .*suspect_palace.*\.$/);
  });

  it("is on the closing card, between Case Closed and the credits", () => {
    expect(getCinematic("C11")!.shots.slice(-3).map((shot) => shot.id)).toEqual(["case-closed", "theory", "credits"]);
  });
});

describe("saves", () => {
  it("round-trips a theory, and loads saves from before the feature", () => {
    const { record } = built.find((c) => c.number === 36)!;
    expect("theory" in parseSave(JSON.stringify(record))!.progress).toBe(false);
    const progress = namePrimeSuspect(record.progress, TESSA);
    expect(parseSave(JSON.stringify({ ...record, progress }))!.progress.theory).toEqual(progress.theory);
    expect(reconcileProgress(progress).progress.theory).toEqual(progress.theory);
  });

  it("is kept by the store through a save, a load and a Second Chance", () => {
    const { record } = built.find((c) => c.number === 40)!;
    const storage = createMemorySaveStorage();
    writeSave(storage, "slot_1", { ...record, dialogue: null, secondChance: null }, new Date());
    const store = createGameStore({ services: { storage, playtestStorage: createMemorySaveStorage() } });
    store.getState().loadSlot("slot_1");
    store.getState().namePrimeSuspect(TESSA);
    expect(parseSave(storage.read("autosave"))!.progress.theory).toEqual([{ suspectId: TESSA, act: 2 }]);
    const snapshot = createSecondChanceSnapshot(1, { kind: "puzzle", puzzleId: "puzzle_10_powder_magazine_escape" }, record.progress, null);
    expect(primeSuspect(rewindToSnapshot(snapshot, store.getState().progress))).toBe(TESSA);
  });
});
