import { useRef, useState } from "react";
import { useGameStore } from "../state/index.js";

/** Export / import of every case file as one JSON backup (web builds have no disk saves). */
export function SaveBackup() {
  const exportSaves = useGameStore((state) => state.exportSaves);
  const importSaves = useGameStore((state) => state.importSaves);
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");

  const download = () => {
    const url = URL.createObjectURL(new Blob([exportSaves()], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `case-files-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setMessage("Backup downloaded.");
  };

  const restore = async (file: File | undefined) => {
    if (!file) return;
    const result = importSaves(await file.text());
    setMessage(result.ok
      ? `Restored ${result.slots.length} case file${result.slots.length === 1 ? "" : "s"}.${result.warning ? ` ${result.warning}` : ""}`
      : result.error);
    if (input.current) input.current.value = "";
  };

  return (
    <div className="nd-field" role="group" aria-label="Case file backup">
      <button type="button" className="nd-btn nd-hud-interactive" onClick={download}>Export backup</button>
      <button type="button" className="nd-btn nd-hud-interactive" onClick={() => input.current?.click()}>Import backup</button>
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(event) => void restore(event.target.files?.[0])}
      />
      {message && <span role="status" className="nd-muted">{message}</span>}
    </div>
  );
}
