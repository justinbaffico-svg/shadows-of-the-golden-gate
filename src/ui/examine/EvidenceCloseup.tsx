import { useEffect, useRef } from "react";
import { evidenceImage, evidencePlate, type EvidenceId } from "../../data/examine/evidence.js";
import { useTokenResolver } from "../../state/index.js";
import { getSoundEngine } from "../audio.js";

export function EvidenceCloseup({ id, close }: { id: EvidenceId; close: () => void }) {
  const resolve = useTokenResolver();
  const { title, caption, line } = evidencePlate(id);
  const done = useRef<HTMLButtonElement>(null);
  const reading = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement;
    done.current?.focus();
    if (line) void getSoundEngine().playVoiceLine(line);
    return () => {
      if (line) getSoundEngine().stopVoiceLine();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, [line]);
  return <div className="nd-scrim nd-evidence" role="dialog" aria-modal="true" aria-labelledby="evidence-title"
    onKeyDown={event => {
      if (event.key === "Tab") {
        event.preventDefault();
        (document.activeElement === done.current ? reading.current : done.current)?.focus();
      }
    }}>
    <figure className="nd-hud-frame nd-evidence__plate">
      <img src={evidenceImage(id)} alt={resolve(title)} />
      <figcaption>
        <div className="nd-evidence__text" ref={reading} tabIndex={0}>
          <h2 className="nd-hud-heading" id="evidence-title">{resolve(title)}</h2>
          <p>{resolve(caption)}</p>
        </div>
        <button type="button" className="nd-btn nd-hud-interactive" ref={done} onClick={close}>Close</button>
      </figcaption>
    </figure>
  </div>;
}
