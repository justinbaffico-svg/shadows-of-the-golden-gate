import type { PhoneFriendContactId, SuspectId } from "../contracts/characters.js";
import type { VoiceMeta } from "../contracts/dialogue.js";
import type { InWorldDocument } from "../data/scripts/documents/types.js";

interface ImageAsset {
  readonly src: string;
  readonly alt: string;
}

type PortraitMood = NonNullable<VoiceMeta["portraitEmotion"]>;
type PortraitExpressions = Readonly<Partial<Record<PortraitMood, ImageAsset>>> & {
  readonly neutral: ImageAsset;
};

export interface PortraitAssetManifest {
  readonly suspects: Readonly<Record<SuspectId, PortraitExpressions>>;
  readonly phoneFriends: Readonly<Record<PhoneFriendContactId, PortraitExpressions>>;
  readonly throwbackProtagonist: PortraitExpressions;
}

export interface DocumentPlateManifest {
  /** Key one plate per canonical IN_WORLD_DOCUMENTS entry by its docId. */
  readonly documents: Readonly<Record<InWorldDocument["docId"], ImageAsset>>;
  readonly sfTransitMap: ImageAsset;
}

export type EraHudTheme = "2026" | "1907" | "lidar_forensics";
