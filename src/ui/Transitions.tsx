import { useEffect, useState, type CSSProperties } from "react";
import { DEFAULT_STEREOSCOPE_PLATE_SRC } from "../art/index.js";
import { CANONICAL_ZONES } from "../contracts/zones.js";
import { levelLoadingStore } from "../levels/runtime/session.js";
import { useGameStore, useTokenResolver, type WorldTransition } from "../state/index.js";
import { useStoreSelector } from "../state/use-store.js";

const DURATION_MS: Readonly<Record<WorldTransition["kind"], number>> = {
  walk: 520,
  transit: 1400,
  stereoscope: 2800,
};

/**
 * Full-screen world transitions. A door is a quick dip to black, a cross-city ride holds a
 * little longer with the destination named, and crossing eras plays the 1907 Stereoscope
 * Flashback: the two halves of the Cliff House stereograph converge into one image and the
 * player falls through it.
 *
 * The zone itself has already changed underneath; this only covers the swap. If the new zone is
 * still pre-warming at the midpoint (opaque), the cover waits there before fading out.
 */
export function WorldTransitionOverlay() {
  const transition = useGameStore((state) => state.transition);
  const finish = useGameStore((state) => state.finishTransition);
  const resolve = useTokenResolver();

  const id = transition?.id;
  const kind = transition?.kind;
  // A level still streaming is the loading vignette's job, as before; only the warm-up holds.
  const warming = useStoreSelector(levelLoadingStore, (state) => state.warming && state.loadingLevelId === null);
  const [midpointId, setMidpointId] = useState<number | null>(null);
  const atMidpoint = id !== undefined && midpointId === id;

  useEffect(() => {
    if (id === undefined || kind === undefined) return;
    const timer = setTimeout(() => setMidpointId(id), DURATION_MS[kind] / 2);
    return () => clearTimeout(timer);
  }, [id, kind]);

  useEffect(() => {
    if (!atMidpoint || kind === undefined || warming) return;
    const timer = setTimeout(finish, DURATION_MS[kind] / 2);
    return () => clearTimeout(timer);
  }, [atMidpoint, kind, warming, finish]);

  if (!transition) return null;
  const duration = DURATION_MS[transition.kind];
  const playState = atMidpoint && warming ? "paused" : "running";
  const style = { "--nd-transition-ms": `${duration}ms`, animationPlayState: playState } as CSSProperties;
  const destination = resolve(CANONICAL_ZONES[transition.toZoneId].displayTitle);

  if (transition.kind === "stereoscope") {
    const lens = { "--nd-stereo-plate": `url("${DEFAULT_STEREOSCOPE_PLATE_SRC}")` } as CSSProperties;
    return (
      <div
        key={transition.id}
        className="nd-transition nd-transition--stereoscope"
        style={style}
        role="status"
        aria-label={
          transition.toEra === "1907"
            ? resolve("Stereoscope flashback to {{throwbackProtagonist.era}}")
            : "Returning to the present day"
        }
      >
        <div className="nd-stereo-stage">
          <div className="nd-stereo-lenses" style={style} aria-hidden="true">
            <div className="nd-stereo-lens" style={lens} />
            <div className="nd-stereo-lens" style={lens} />
          </div>
          <p className="nd-transition__caption">
            {transition.toEra === "1907"
              ? resolve("{{throwbackProtagonist.era}} · {{throwbackProtagonist.fullName}}")
              : resolve("San Francisco · Present Day · {{protagonist.fullName}}")}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div key={transition.id} className="nd-transition" style={style} role="status">
      {transition.kind === "transit" && <p className="nd-transition__caption">{destination}</p>}
    </div>
  );
}
