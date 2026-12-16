import { zoneAt } from "../space.js";
import type { LevelMarkers, Vec3 } from "../types.js";

/**
 * Zone tracking (spec §5 rule 1): the zone whose volume contains the player's feet is the
 * candidate; once it has differed from the current zone for `debounceMs` the tracker asks for
 * a seamless change. Feet outside every volume (neutral circulation) keep the current zone.
 * The last position seen inside the current zone is kept as the push-back target.
 */

export const ZONE_CHANGE_DEBOUNCE_MS = 150;

export class ZoneTracker<Z extends string> {
  private candidate: Z | undefined;
  private candidateSince = 0;
  private lastValidFeet: Vec3 | undefined;
  private lastValidZone: Z | undefined;

  constructor(
    private readonly markers: LevelMarkers<Z>,
    private readonly debounceMs = ZONE_CHANGE_DEBOUNCE_MS,
  ) {}

  /** Zone that should become current now, or undefined. */
  update(nowMs: number, feet: Vec3, currentZoneId: Z): Z | undefined {
    const here = zoneAt(this.markers, feet);
    if (here === currentZoneId || here === undefined) {
      this.candidate = undefined;
      if (here === currentZoneId) {
        this.lastValidFeet = [feet[0], feet[1], feet[2]];
        this.lastValidZone = currentZoneId;
      }
      return undefined;
    }
    if (here !== this.candidate) {
      this.candidate = here;
      this.candidateSince = nowMs;
      return undefined;
    }
    if (nowMs - this.candidateSince >= this.debounceMs) {
      this.candidate = undefined;
      return here;
    }
    return undefined;
  }

  /** Last feet position observed inside `zoneId` (the refusal push-back target). */
  lastValid(zoneId: Z): Vec3 | undefined {
    return this.lastValidZone === zoneId ? this.lastValidFeet : undefined;
  }

  /** Forget the pending candidate (zone reloaded, teleport, mode change). */
  reset(): void {
    this.candidate = undefined;
    this.lastValidFeet = undefined;
    this.lastValidZone = undefined;
  }
}
