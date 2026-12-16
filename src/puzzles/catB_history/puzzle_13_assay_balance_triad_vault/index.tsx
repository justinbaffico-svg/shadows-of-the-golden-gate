import type { PuzzleComponentProps } from "../../types.js";
import { VaultMechanism } from "./VaultMechanism.js";
import { HistoryFrame } from "../HistoryPuzzle.js";
export default function Puzzle13(props: PuzzleComponentProps) {
  return <HistoryFrame {...props} number={13} className="vault-workbench" mechanism={VaultMechanism} />;
}
