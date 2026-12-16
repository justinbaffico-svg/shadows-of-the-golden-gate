import { useId } from "react";

/** Engraved instrument faces share the mechanism's actual angles. Controls stay
 * outside the SVG so the smallest touch target never shrinks with the artwork. */
export function CipherDisc({ outer, inner }: { outer: number; inner: number }) {
  const id = useId().replace(/:/g, "");
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  return (
    <svg
      viewBox="0 0 360 360"
      role="img"
      aria-label={`Concentric Myer cipher disc. Outer ${letters[outer]}, inner ${letters[inner]} at the reading index.`}
      style={{
        display: "block",
        width: "100%",
        maxWidth: 380,
        margin: "12px auto",
      }}
    >
      <defs>
        <radialGradient id={`${id}-brass`}>
          <stop stopColor="#f5dda0" />
          <stop offset=".58" stopColor="#aa7939" />
          <stop offset=".84" stopColor="#dbb978" />
          <stop offset="1" stopColor="#5b3c1c" />
        </radialGradient>
        <radialGradient id={`${id}-inner`}>
          <stop stopColor="#e4c27c" />
          <stop offset=".85" stopColor="#9d7139" />
          <stop offset="1" stopColor="#ead08c" />
        </radialGradient>
      </defs>
      <circle
        cx="180"
        cy="180"
        r="169"
        fill="#201b14"
        stroke="#5c4d32"
        strokeWidth="6"
      />
      <circle
        cx="180"
        cy="180"
        r="158"
        fill={`url(#${id}-brass)`}
        stroke="#ead29b"
        strokeWidth="2"
      />
      <g transform={`rotate(${(-outer * 360) / 26} 180 180)`}>
        {[...letters].map((letter, n) => (
          <g key={letter} transform={`rotate(${(n * 360) / 26} 180 180)`}>
            <path d="M180 24V34" stroke="#523813" strokeWidth="2" />
            <text
              x="180"
              y="54"
              textAnchor="middle"
              fontFamily="Georgia,serif"
              fontSize="17"
              fontWeight="bold"
              fill="#25190d"
            >
              {letter}
            </text>
          </g>
        ))}
      </g>
      <circle
        cx="180"
        cy="180"
        r="116"
        fill={`url(#${id}-inner)`}
        stroke="#4b3016"
        strokeWidth="5"
      />
      <g transform={`rotate(${(-inner * 360) / 26} 180 180)`}>
        {[...letters].map((letter, n) => (
          <g key={letter} transform={`rotate(${(n * 360) / 26} 180 180)`}>
            <path d="M180 65V71" stroke="#523813" />
            <text
              x="180"
              y="91"
              textAnchor="middle"
              fontFamily="Georgia,serif"
              fontSize="14"
              fontWeight="bold"
              fill="#291a0b"
            >
              {letter}
            </text>
          </g>
        ))}
      </g>
      <circle
        cx="180"
        cy="180"
        r="73"
        fill="#60441f"
        stroke="#ddbf77"
        strokeWidth="3"
      />
      <path
        d="M151 155V204M208 155V204M151 157L178 167L151 180M208 157L181 167L208 180"
        fill="#dbc187"
        stroke="#eedbae"
        strokeWidth="3"
      />
      <text
        x="180"
        y="224"
        textAnchor="middle"
        fill="#f0dca5"
        fontSize="12"
        fontFamily="Georgia,serif"
      >
        SIGNAL CORPS · 1864
      </text>
      <circle
        cx="180"
        cy="180"
        r="7"
        fill="#bca06b"
        stroke="#382a17"
        strokeWidth="2"
      />
      <path
        d="M171 9H189L185 94H175Z"
        fill="none"
        stroke="#fff4c2"
        strokeWidth="2"
      />
      <path
        d="M174 16L180 23L186 16"
        fill="none"
        stroke="#fff4c2"
        strokeWidth="3"
      />
    </svg>
  );
}

export function TriadRelief({ angles }: { angles: readonly number[] }) {
  const id = useId().replace(/:/g, "");
  const rings = [
    { outer: 162, inner: 123, name: "BASTION" },
    { outer: 121, inner: 82, name: "SEA-CLIFF" },
    { outer: 80, inner: 41, name: "SENTINEL" },
  ];
  return (
    <svg
      viewBox="0 0 360 360"
      role="img"
      aria-label={`Coupled Triad harbor relief. Bastion ${angles[0]} degrees, Sea-Cliff ${angles[1]} degrees, Sentinel ${angles[2]} degrees. Align the engraved horizon through all three rings.`}
    >
      <defs>
        <linearGradient id={`${id}-gold`} x2="1" y2="1">
          <stop stopColor="#f3dc9d" />
          <stop offset=".35" stopColor="#92703c" />
          <stop offset=".6" stopColor="#d4b16e" />
          <stop offset="1" stopColor="#62451f" />
        </linearGradient>
        {rings.map((ring, i) => (
          <clipPath key={ring.name} id={`${id}-ring-${i}`}>
            <path
              fillRule="evenodd"
              clipRule="evenodd"
              d={`M${180 - ring.outer} 180a${ring.outer} ${ring.outer} 0 1 0 ${ring.outer * 2} 0a${ring.outer} ${ring.outer} 0 1 0 -${ring.outer * 2} 0 M${180 - ring.inner} 180a${ring.inner} ${ring.inner} 0 1 1 ${ring.inner * 2} 0a${ring.inner} ${ring.inner} 0 1 1 -${ring.inner * 2} 0`}
            />
          </clipPath>
        ))}
      </defs>
      <circle
        cx="180"
        cy="180"
        r="174"
        fill="#342a20"
        stroke="#ab8a53"
        strokeWidth="8"
      />
      {Array.from({ length: 48 }, (_, n) => (
        <path
          key={n}
          d="M180 7V15"
          transform={`rotate(${n * 7.5} 180 180)`}
          stroke="#e2c285"
          strokeWidth="3"
        />
      ))}
      {rings.map((ring, i) => (
        <g key={ring.name} clipPath={`url(#${id}-ring-${i})`}>
          <circle cx="180" cy="180" r={ring.outer} fill={`url(#${id}-gold)`} />
          <g transform={`rotate(${angles[i] ?? 0} 180 180)`}>
            <path d="M6 175H354" stroke="#4b391e" strokeWidth="9" />
            <path d="M6 172H354" stroke="#fff0b5" strokeWidth="3" />
            <path
              d="M0 210Q45 194 90 210T180 210T270 210T360 210M0 229Q45 213 90 229T180 229T270 229T360 229"
              fill="none"
              stroke="#6d542d"
              strokeWidth="3"
            />
            <path
              d="M0 152L46 130L78 148L100 118L135 144L175 125L205 150L243 115L280 146L320 128L360 151"
              fill="none"
              stroke="#6d542d"
              strokeWidth="3"
            />
            <text
              x="180"
              y={180 - ring.outer + 27}
              fill="#33230f"
              textAnchor="middle"
              fontSize={i === 2 ? 10 : 13}
              fontFamily="Georgia,serif"
              letterSpacing="1"
            >
              {ring.name}
            </text>
          </g>
          <circle
            cx="180"
            cy="180"
            r={ring.outer - 2}
            fill="none"
            stroke="#ebd194"
            strokeWidth="2"
          />
          <circle
            cx="180"
            cy="180"
            r={ring.inner + 2}
            fill="none"
            stroke="#533d20"
            strokeWidth="3"
          />
        </g>
      ))}
      <circle
        cx="180"
        cy="180"
        r="39"
        fill="#493d2a"
        stroke="#e2c78a"
        strokeWidth="3"
      />
      <path
        d="M145 175H215M160 187V154M200 187V154M160 156Q180 183 200 156"
        fill="none"
        stroke="#ead39b"
        strokeWidth="3"
      />
      <text
        x="180"
        y="205"
        textAnchor="middle"
        fill="#e9d49d"
        fontFamily="Georgia,serif"
        fontSize="10"
      >
        1854
      </text>
      <path d="M5 169L17 173L5 177M355 169L343 173L355 177" fill="#fff1b4" />
    </svg>
  );
}
