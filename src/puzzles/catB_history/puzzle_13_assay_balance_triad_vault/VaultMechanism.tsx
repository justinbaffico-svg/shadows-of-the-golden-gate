import { Part, type Controls } from "../HistoryControls.js";
import { TriadRelief } from "../Instruments.js";
import { SLUG_MASS, SLUG_VOLUMES } from "../model.js";
import "./vault.css";

function Balance({ loaded }: { loaded: boolean }) {
  return <svg viewBox="0 0 150 60" aria-hidden="true" className="vault-balance">
    <path d="M58 55h34l-12-5-3-38h-4l-3 38z" fill="#b3975e"/>
    <g transform={loaded ? "rotate(-3 75 14)" : undefined}>
      <path d="M21 15q25 3 54-6 29 9 54 6" fill="none" stroke="#ddc38a" strokeWidth="3"/>
      {[25, 125].map(x => <g key={x} transform={`translate(${x} 15)`}>
        <path d="M0 0l-16 25h32z" fill="none" stroke="#a6956f"/>
        <path d="M-19 25h38q-19 19-38 0" fill="#d1ac65"/>
      </g>)}
      {loaded && <path d="M15 39v-5l4-3h12l4 3v5z" fill="#e7bd57"/>}
    </g>
    <circle cx="75" cy="12" r="4" fill="#e6ce92"/>
  </svg>;
}

function Cylinder({ level }: { level: number }) {
  const surface = (ml: number) => 55 - (ml - 45) * 3;
  return <svg viewBox="0 0 100 65" aria-hidden="true" className="vault-cylinder">
    <path d="M28 5h44l-5 5v44q0 4-5 4H37q-5 0-5-4V10z" fill="#46645f" stroke="#c0d3c5"/>
    <path d={`M33 ${surface(level)}q16 3 33 0V54q0 3-4 3H37q-4 0-4-3z`} fill="#86b9a6"/>
    {[45, 50, 55, 60].map(n => <g key={n}>
      <path d={`M55 ${surface(n)}h12`} stroke="#e2d5af"/>
      <text x="74" y={surface(n) + 3} fill="#e2d5af" fontSize="8">{n}</text>
    </g>)}
    <path d="M46 58h8v3h12v3H34v-3h12z" fill="#af9668"/>
  </svg>;
}

export function VaultMechanism({ c }: { c: Controls }) {
  const { selected, marked, placed, values, running } = c.s;
  const weighed = Boolean(values[0]) && selected >= 0;
  const level = values[1] && selected >= 0 ? 50 + SLUG_VOLUMES[selected]! : 50;
  const letter = (i: number) => String.fromCharCode(65 + i);
  return <div className="vault-machine">
    <header className="vault-nameplate">
      <div><small>Alcatraz Citadel · Treasury</small><h3>San Francisco Assay Office</h3></div>
      <Part c={c} index={15} className="vault-bezel">{running ? "Outer bezel open" : "Open outer bezel"}<small>{running ? "Tide clock running" : "Start tide clock"}</small></Part>
    </header>
    <div className="vault-stations">
      <section className="vault-bench" aria-label="Assay bench">
        <div className="vault-reference">
          <strong>Assay standard · 880 fine</strong>
          <p>Density = dry mass ÷ displaced volume.</p>
          <dl>{[["Native electrum", "17.4"], ["Pure bullion", "19.3"], ["Gilded lead-antimony", "11.1"]].map(([name, value]) =>
            <div key={name}><dt>{name}</dt><dd>{value} <small>g/cm³</small></dd></div>)}</dl>
        </div>
        <div className="vault-instruments">
          <Part c={c} index={8}><Balance loaded={weighed}/><b>{weighed ? `${SLUG_MASS} g` : "— g"}</b>Weigh on beam</Part>
          <Part c={c} index={9}><Cylinder level={level}/><b>{level.toFixed(1)} mL {c.amateur && <small>· Δ {(level - 50).toFixed(1)}</small>}</b>Immerse in cylinder</Part>
        </div>
        <div className="vault-tray">
          <div className="vault-tray-label"><strong>1854 · $50 slugs</strong><span>{marked.length}/8 assayed</span></div>
          <div className="vault-slugs">{SLUG_VOLUMES.map((_, i) =>
            <Part c={c} index={i} key={i} selected={selected === i} className="vault-slug">
              <span className="vault-coin" aria-hidden="true"/>
              <b>Slug {letter(i)}</b><small>{placed.includes(i) ? "Seated" : marked.includes(i) ? "Tested" : "Unassayed"}</small>
            </Part>)}</div>
        </div>
        <div className="vault-cradle">
          <Part c={c} index={10}>Seat in vault cradle <small>{placed.length}/7 seated</small></Part>
          <Part c={c} index={11}>Return to tray <small>{selected < 0 ? "No slug selected" : `Selected: slug ${letter(selected)}`}</small></Part>
        </div>
      </section>
      <section className="vault-door" aria-label="Triad ring interlock">
        <h4>Triad interlock</h4>
        <div className="vault-escutcheon"><TriadRelief angles={values.slice(4, 7)}/></div>
        <div className="vault-wheels">
          {["Bastion", "Sea-Cliff", "Sentinel"].map((name, i) =>
            <Part key={name} c={c} index={12 + i} rotate className="vault-wheel">
              <span className="vault-knob" aria-hidden="true" style={{ transform: `rotate(${values[4 + i]}deg)` }}/>
              <b>{name}</b><span>{values[4 + i]}°</span>
            </Part>)}
        </div>
        <p>Seven genuine slugs hold the cradle. A forgery trips the flood latch.
          {c.amateur && " Bastion turns 30° for Sea-Cliff’s 15°. Align both horizons before turning Sentinel."}</p>
      </section>
    </div>
  </div>;
}
