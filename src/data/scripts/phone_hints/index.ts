import type { DialogueTree, PhoneFriendContactId } from "../../../contracts/index.js";
import { BROTHERS_PHONE_TREES } from "./brothers.js";
import { CLIENT_PHONE_TREES } from "./client.js";
import { COUSINS_ACT1_2_TREES } from "./cousins-act1-2.js";
import { COUSINS_ACT3_5_TREES } from "./cousins-act3-5.js";
import { DAD_PHONE_TREES } from "./dad.js";
import { NATE_PHONE_TREES } from "./nate.js";

export {
  BROTHERS_PHONE_TREES,
  CLIENT_PHONE_TREES,
  COUSINS_ACT1_2_TREES,
  COUSINS_ACT3_5_TREES,
  DAD_PHONE_TREES,
  NATE_PHONE_TREES,
};

export const COUSINS_PHONE_TREES: readonly DialogueTree[] = [
  ...COUSINS_ACT1_2_TREES,
  ...COUSINS_ACT3_5_TREES,
];

/**
 * Complete canonical phone-lifeline script corpus (`src/data/scripts/phone_hints/index.ts`)
 * across Acts 1–5 and all 5 `PhoneFriendContactId`s (`dad`, `partner`, `cousins`, `brothers`, `client`),
 * including progressive 3-tier Amateur Sleuth puzzle hints (`phoneHintTier: 1 | 2 | 3`)
 * across all 24 canonical puzzles alongside non-spoiler Master Sleuth & lore branches.
 */
export const PHONE_DIALOGUE_TREES: readonly DialogueTree[] = [
  ...DAD_PHONE_TREES,
  ...NATE_PHONE_TREES,
  ...COUSINS_PHONE_TREES,
  ...BROTHERS_PHONE_TREES,
  ...CLIENT_PHONE_TREES,
];

/**
 * Standard alias for batch voice synthesis (`scripts/generate-voices.ts`) and unified corpus crawlers.
 */
export const DIALOGUE_TREES: readonly DialogueTree[] = PHONE_DIALOGUE_TREES;

export function getPhoneTreesByContact(
  contactId: PhoneFriendContactId,
): readonly DialogueTree[] {
  return PHONE_DIALOGUE_TREES.filter((tree) => tree.phoneContactId === contactId);
}

export function getPhoneTreesByAct(
  act: 1 | 2 | 3 | 4 | 5,
): readonly DialogueTree[] {
  return PHONE_DIALOGUE_TREES.filter((tree) => tree.act === act);
}
