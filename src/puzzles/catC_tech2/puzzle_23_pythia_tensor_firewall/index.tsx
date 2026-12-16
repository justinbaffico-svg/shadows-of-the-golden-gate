import { useState } from "react";
import type { PuzzleComponentProps } from "../../types.js";
import {
  MetalButton,
  Rig,
  feedback,
  useMechanism,
  useOutcome,
  useTechInput,
} from "../shared.js";
import {
  initialFirewall,
  turnGate,
  firewallBudget,
  GATES,
  PACKET_CHECKSUMS,
  truthWord,
} from "./model.js";
export default function TensorFirewall(p: PuzzleComponentProps) {
  const [s, set] = useMechanism(p, initialFirewall);
  const [socket, select] = useState(0);
  const turn = (i: number, d: number) => {
    set((v) => turnGate(v, i, d, p.sleuthMode));
    feedback(p);
  };
  useTechInput((d) => turn(socket, d));
  useOutcome(p, s.solved);
  const amateur = p.sleuthMode === "amateur";
  return (
    <Rig
      title={p.resolveText(
        "{{suspects.suspect_palace.companyName}} / tensor routing plane",
      )}
      note="The archive has five parallel packet lanes. Match every checksum by replacing its silicon operator; each quarter-turn consumes one authorization token."
      status={s.message}
      left={[0, 3]}
    >
      <div className="tech-screen">
        <svg
          viewBox="0 0 700 220"
          aria-label="Five packet lanes connecting source test words to archive checksum sockets"
        >
          {s.gates.map((gate, i) => (
            <g key={i}>
              <path
                d={`M40 ${30 + i * 40}H280M420 ${30 + i * 40}H650`}
                stroke={
                  amateur && truthWord(GATES[gate]!) === PACKET_CHECKSUMS[i]
                    ? "#7dffba"
                    : "#438d90"
                }
                strokeWidth="3"
                strokeDasharray={amateur ? undefined : "7 7"}
              />
              <text x="50" y={24 + i * 40}>
                00 · 01 · 10 · 11
              </text>
              <rect
                x="280"
                y={14 + i * 40}
                width="140"
                height="30"
                rx="5"
                fill="#213d42"
                stroke="#69a9a4"
              />
              <text x="350" y={34 + i * 40} textAnchor="middle">
                {GATES[gate]}
              </text>
              <text x="470" y={24 + i * 40}>
                {amateur ? `${truthWord(GATES[gate]!)} → ` : ""}
                {PACKET_CHECKSUMS[i]}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <div className="tech-grid">
        {s.gates.map((g, i) => (
          <MetalButton
            className="tech-chip"
            key={i}
            disabled={s.locked || s.solved}
            onFocus={() => select(i)}
            onClick={() => turn(i, 1)}
            aria-label={`Packet ${i + 1}, ${GATES[g]}, rotate gate`}
          >
            <span>PACKET 0{i + 1}</span>
            <strong>{GATES[g]}</strong>
            <span>archive {PACKET_CHECKSUMS[i]}</span>
          </MetalButton>
        ))}
      </div>
      <div className="tech-row">
        <MetalButton
          onClick={() => turn(socket, -1)}
          disabled={s.locked || s.solved}
        >
          ↶ Socket {socket + 1}
        </MetalButton>
        <span className="tech-badge">
          {firewallBudget(p.sleuthMode) - s.moves} /{" "}
          {firewallBudget(p.sleuthMode)} tokens
        </span>
        <MetalButton
          onClick={() => turn(socket, 1)}
          disabled={s.locked || s.solved}
        >
          Socket {socket + 1} ↷
        </MetalButton>
        <MetalButton
          onClick={() => {
            set(initialFirewall());
            feedback(p);
          }}
        >
          Reboot routing plane
        </MetalButton>
      </div>
      <div className="tech-ledger">
        <b>Silicon maintenance card</b>
        <p>
          Each lane receives (A,B): 00, 01, 10, 11. AND: both inputs. OR: either
          input. XOR: different inputs. NAND: inverse AND. NOT: inverse A. Wheel
          order: AND → OR → XOR → NAND → NOT → AND.
        </p>
        <p>
          {amateur
            ? "Live traces display output words and illuminate matching lanes."
            : "Preview traces disabled. Plan all nine turns before changing sockets."}
        </p>
      </div>
    </Rig>
  );
}
export * from "./model.js";
