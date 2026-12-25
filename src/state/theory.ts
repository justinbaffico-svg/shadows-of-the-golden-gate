import { SUSPECT_IDS, type SuspectId } from "../contracts/characters.js";
import type { StateFlagId } from "../contracts/flags.js";
import { currentAct, type ProgressState } from "./progression.js";

/**
 * The player's own theory: a prime suspect named in the Notebook, kept until the story proves who did
 * it and answered on the closing card. It never changes the story, a clue or a reward.
 */

/** One theory per act, oldest first: the last name written down in that act. */
export interface TheoryEntry {
  readonly suspectId: SuspectId;
  readonly act: 1 | 2 | 3 | 4 | 5;
}

export const SUSPECT_MET_FLAGS: Readonly<Record<SuspectId, StateFlagId>> = {
  suspect_victorian: "met_julian_croft",
  suspect_presidio: "met_tessa_sterling",
  suspect_wharf: "met_dante_castellano",
  suspect_palace: "met_mira_bellamy",
  suspect_cable: "met_otis_kowalski",
};

/** The two behind it. Naming either one is a right answer. */
const CULPRITS: readonly SuspectId[] = ["suspect_presidio", "suspect_palace"];
/** The mail behind the Pythia firewall names both culprits, so a theory written later proves nothing. */
const PROOF_FLAG: StateFlagId = "solved_puzzle_23_pythia_firewall";
const CASE_CLOSED_FLAG: StateFlagId = "case_closed_golden_gate";
const ACT_NUMERALS = ["", "I", "II", "III", "IV", "V"] as const;

type TheoryProgress = Pick<ProgressState, "everSetFlags" | "theory">;

export function hasMetSuspect(progress: TheoryProgress, suspectId: SuspectId): boolean {
  return progress.everSetFlags.includes(SUSPECT_MET_FLAGS[suspectId]);
}

export function primeSuspect(progress: TheoryProgress): SuspectId | null {
  return progress.theory?.at(-1)?.suspectId ?? null;
}

/** `open`: can still change. `sealed`: the proof is in. `answered`: the case is closed. */
export function theoryStage(progress: TheoryProgress): "open" | "sealed" | "answered" {
  if (progress.everSetFlags.includes(CASE_CLOSED_FLAG)) return "answered";
  return progress.everSetFlags.includes(PROOF_FLAG) ? "sealed" : "open";
}

/** Write down a prime suspect. Returns the same object when nothing may change. */
export function namePrimeSuspect(progress: ProgressState, suspectId: SuspectId): ProgressState {
  if (theoryStage(progress) !== "open" || !hasMetSuspect(progress, suspectId)) return progress;
  if (primeSuspect(progress) === suspectId) return progress;
  const act = currentAct(progress);
  const earlier = (progress.theory ?? []).filter((entry) => entry.act !== act);
  // Changing back within the act leaves the older entry standing, so the early call still counts.
  const theory = earlier.at(-1)?.suspectId === suspectId ? earlier : [...earlier, { suspectId, act }];
  return { ...progress, theory };
}

/** True on the update where a second suspect is met and nobody has been named yet. */
export function shouldInviteTheory(before: ProgressState, after: ProgressState): boolean {
  if (after.theory?.length || theoryStage(after) !== "open") return false;
  const met = (progress: ProgressState) => SUSPECT_IDS.filter((id) => hasMetSuspect(progress, id)).length;
  return met(before) < 2 && met(after) >= 2;
}

export interface TheoryVerdict {
  readonly kind: "right" | "slipped" | "wrong" | "none";
  /** Token-bearing text. */
  readonly headline: string;
  readonly detail: string;
}

const name = (suspectId: SuspectId) => `{{suspects.${suspectId}.fullName}}`;
const isCulprit = (entry: TheoryEntry) => CULPRITS.includes(entry.suspectId);

export function theoryVerdict(progress: TheoryProgress): TheoryVerdict {
  const answer = `The culprits were ${CULPRITS.map(name).join(" and ")}.`;
  const theory = progress.theory ?? [];
  const last = theory.at(-1);
  if (!last) {
    return { kind: "none", headline: "You kept your theory to yourself.", detail: answer };
  }
  if (isCulprit(last)) {
    // Credit starts where the unbroken run of right answers does.
    let first = theory.length - 1;
    while (first > 0 && isCulprit(theory[first - 1]!)) first -= 1;
    const since = theory[first]!;
    return {
      kind: "right",
      headline: "You called it.",
      detail: `You had ${name(since.suspectId)} in your notebook from Act ${ACT_NUMERALS[since.act]}. ${answer}`,
    };
  }
  const early = theory.find(isCulprit);
  if (early) {
    return {
      kind: "slipped",
      headline: "You had it, then let it go.",
      detail: `You suspected ${name(early.suspectId)} in Act ${ACT_NUMERALS[early.act]} but settled on ${name(last.suspectId)}. ${answer}`,
    };
  }
  return {
    kind: "wrong",
    headline: "The fog fooled you.",
    detail: `You settled on ${name(last.suspectId)}, who was innocent of the theft. ${answer}`,
  };
}
