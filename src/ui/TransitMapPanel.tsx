import { useMemo } from "react";
import {
  PRESENT_DAY_LANDMARK_IDS,
  SF_TRANSIT_LANDMARK_PINS,
  SfTransitMapOverlay,
} from "../art/index.js";
import { CANONICAL_ZONES, type LandmarkId } from "../contracts/zones.js";
import {
  TRANSIT_LOCK_TEXT,
  activeIsolationRegion,
  landmarkRevealStates,
  transitLock,
  unlockedLandmarks,
  useCharacters,
  useGameStore,
  useTokenResolver,
} from "../state/index.js";
import { PanelFrame } from "./common.js";
import { transitDestinations } from "./transit-destinations.js";

/**
 * Illustrated SF Transit Map: Powell-Hyde Cable Car, the autonomous EV, the coastal trail and
 * the Midnight Launch. Travel is linear: home plus the places the story DAG has a lead at are open,
 * the rest are greyed with a reason. Travel is suspended inside an isolation region and during the
 * 1907 throwback.
 */
export function TransitMapPanel() {
  const progress = useGameStore((state) => state.progress);
  const closePanel = useGameStore((state) => state.closePanel);
  const travelTo = useGameStore((state) => state.travelTo);
  const characters = useCharacters();
  const resolve = useTokenResolver();

  const here = CANONICAL_ZONES[progress.zoneId].landmarkId;
  const unlocked = useMemo(() => unlockedLandmarks(progress), [progress]);
  const reveal = useMemo(() => landmarkRevealStates(progress), [progress]);
  const isolated = activeIsolationRegion(progress) !== null;
  const destinations = transitDestinations(here, unlocked);
  // The rest of the city stays on the map, greyed, so it still reads as San Francisco. In an
  // isolation region there is nowhere to go at all, so no places are listed either way.
  const locked = useMemo(() => {
    const reasons: Partial<Record<LandmarkId, string>> = {};
    if (isolated) return reasons;
    for (const landmarkId of PRESENT_DAY_LANDMARK_IDS) {
      const lock = transitLock(progress, landmarkId);
      if (lock) reasons[landmarkId] = TRANSIT_LOCK_TEXT[lock];
    }
    return reasons;
  }, [progress, isolated]);
  const lockedIds = PRESENT_DAY_LANDMARK_IDS.filter((id) => locked[id]);

  const select = (landmarkId: LandmarkId) => {
    const destination = destinations.find((candidate) => candidate.landmarkId === landmarkId);
    if (destination) travelTo(destination.entryZoneId, destination.mode);
  };

  return (
    <PanelFrame title="San Francisco Transit Map" onClose={closePanel} className="nd-transit">
      {progress.era === "1907" ? (
        <p className="nd-card">
          {resolve(
            "It is {{throwbackProtagonist.era}}. There is nowhere to ride to until this evening at the Cliff House has played out.",
          )}
        </p>
      ) : (
        <>
          <SfTransitMapOverlay
            hudRoutesGamepad
            activeLandmarkId={here}
            unlockedLandmarkIds={unlocked}
            lockedReasons={locked}
            revealStates={reveal}
            charactersConfig={characters}
            onSelectLandmark={select}
          />
          <div className="nd-transit__details">
            {isolated && (
              <p className="nd-card" role="status">
                No way out to the city from here. Finish what is in front of you first.
              </p>
            )}
            {(destinations.length > 0 || lockedIds.length > 0) && (
              <ul className="nd-list nd-transit__routes" aria-label="Routes from here">
                {destinations.map((destination) => (
                  <li key={destination.landmarkId}>
                    <button
                      type="button"
                      className="nd-btn nd-hud-interactive nd-transit__route"
                      data-destination={destination.landmarkId}
                      data-mode={destination.mode}
                      onClick={() => select(destination.landmarkId)}
                    >
                      <span>
                        <span aria-hidden="true" style={{ color: destination.strokeColor }}>
                          ━{" "}
                        </span>
                        {resolve(destination.label)}
                      </span>
                      <span className="nd-muted">
                        {resolve(SF_TRANSIT_LANDMARK_PINS[destination.landmarkId].label)}
                      </span>
                    </button>
                  </li>
                ))}
                {lockedIds.map((landmarkId) => (
                  <li key={landmarkId}>
                    <div className="nd-transit__locked" aria-disabled="true" data-locked={landmarkId}>
                      <span>{resolve(SF_TRANSIT_LANDMARK_PINS[landmarkId].label)}</span>
                      <span className="nd-muted">{locked[landmarkId]}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </PanelFrame>
  );
}
