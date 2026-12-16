import { CANONICAL_ZONES, type TransitMode, type ZoneId } from "../contracts/zones.js";
import type { TransitLockReason } from "./progression.js";

/**
 * The mode a physical street / trail exit travels by: the zone's own transit link, and only when
 * the exit crosses landmarks. Rooms, stairs and doors inside one landmark are walking, so they
 * have no travel beat. Which modes then get a B1 vignette is data (`B1.json` `variants`).
 */
export function streetExitTransitMode(fromZoneId: ZoneId, toZoneId: ZoneId): TransitMode | undefined {
  const from = CANONICAL_ZONES[fromZoneId];
  if (from.landmarkId === CANONICAL_ZONES[toZoneId].landmarkId) return undefined;
  return from.transitLinks.find((link) => link.targetZoneId === toZoneId)?.mode;
}

/** The in-world reason shown on a greyed map entry or a refused way out. */
export const TRANSIT_LOCK_TEXT: Readonly<Record<TransitLockReason, string>> = {
  none: "No lead here yet.",
  done: "Nothing left to follow up here.",
  after_dark: "Nothing stirs there until nightfall.",
  by_day: "Nothing to do there until daytime.",
  sealed: "No way out to the city from here.",
  no_pass: "You need a transit pass for that ride.",
  boat_only: "No public ferry. Only a private launch from Pier 43.",
  launch_to_wharf_only: "The launch only runs back to Pier 43.",
};
