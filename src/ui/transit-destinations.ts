import {
  PRESENT_DAY_LANDMARK_IDS,
  SF_TRANSIT_LANDMARK_PINS,
  SF_TRANSIT_ROUTE_SPLINES,
  type TransitRouteSpline,
} from "../art/plates/sf-transit-coordinates.js";
import type { LandmarkId, ZoneId } from "../contracts/zones.js";

export interface TransitDestination {
  readonly landmarkId: LandmarkId;
  /** Where the ride sets the sleuth down. */
  readonly entryZoneId: ZoneId;
  readonly mode: TransitRouteSpline["mode"];
  /** Token-safe route name. */
  readonly label: string;
  readonly strokeColor: string;
}

function routeStyle(mode: TransitRouteSpline["mode"]): TransitRouteSpline {
  return SF_TRANSIT_ROUTE_SPLINES.find((route) => route.mode === mode)!;
}

/**
 * Everywhere the transit map can take the sleuth from `here`, in the order the route bar lists
 * it. The map pins and the bar both read this, so they always agree on places and modes.
 *
 * A painted route between the two places supplies the mode. Every other open place is a Wayfarer
 * robotaxi ride (it goes door to door). From Alcatraz the only way off is the harbor launch back
 * to Pier 43. The 1907 Cliff House is not a destination; only the stereoscope goes there.
 */
export function transitDestinations(
  here: LandmarkId,
  unlocked: readonly LandmarkId[],
): readonly TransitDestination[] {
  const boat = here === "loc_7_alcatraz";
  const open = PRESENT_DAY_LANDMARK_IDS.filter(
    (id) => id !== here && unlocked.includes(id) && (!boat || id === "loc_3_wharf"),
  );
  // The launch ties up on Pier 43 itself, not at the wharf's cable car turnaround.
  const arrival = (id: LandmarkId): ZoneId =>
    boat ? "zone_3b_pier43_boardwalk" : SF_TRANSIT_LANDMARK_PINS[id].entryZoneId;
  const direct: TransitDestination[] = [];
  for (const route of SF_TRANSIT_ROUTE_SPLINES) {
    const other = route.fromLandmarkId === here ? route.toLandmarkId
      : route.toLandmarkId === here ? route.fromLandmarkId : undefined;
    if (!other || !open.includes(other)) continue;
    direct.push({
      landmarkId: other,
      entryZoneId: arrival(other),
      mode: route.mode,
      label: route.label,
      strokeColor: route.strokeColor,
    });
  }
  const fallback = routeStyle("wayfarer_autonomous_ev");
  const rest = open
    .filter((id) => !direct.some((destination) => destination.landmarkId === id))
    .map((landmarkId) => ({
      landmarkId,
      entryZoneId: arrival(landmarkId),
      mode: fallback.mode,
      label: "{{seriesEasterEggs.autonomousTaxiBrand}} EV (Door to Door)",
      strokeColor: fallback.strokeColor,
    }));
  return [...direct, ...rest];
}
