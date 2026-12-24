import { useEffect, type CSSProperties } from "react";
import { useGameStore, useTokenResolver, type Toast, type ToastTone } from "../state/index.js";

const TONE_LABELS: Readonly<Record<ToastTone, string>> = {
  item: "Added to inventory",
  clue: "New clue",
  objective: "Lead resolved",
  lead: "New lead",
  info: "Note",
  locked: "Not yet",
};

const TOAST_LIFETIME_MS = 4200;
/** Lets `hud.css` time the toast's exit to land just before the store retires it. */
const TOAST_STYLE = { "--nd-toast-life": `${TOAST_LIFETIME_MS}ms` } as CSSProperties;

function ToastCard({ toast }: { readonly toast: Toast }) {
  const dismiss = useGameStore((state) => state.dismissToast);
  const resolve = useTokenResolver();
  useEffect(() => {
    const timer = setTimeout(() => dismiss(toast.id), TOAST_LIFETIME_MS);
    return () => clearTimeout(timer);
  }, [toast.id, dismiss]);
  return (
    <li className="nd-hud-frame nd-toast" data-tone={toast.tone} style={TOAST_STYLE}>
      <span className="nd-toast__tone">{TONE_LABELS[toast.tone]}</span>
      {resolve(toast.text)}
    </li>
  );
}

/** Transient notices: new items, new clues, resolved leads, and "it's locked" feedback. */
export function Toasts({ floating = false }: { readonly floating?: boolean } = {}) {
  const toasts = useGameStore((state) => state.toasts);
  const className = floating ? "nd-toasts nd-toasts--floating nd-list" : "nd-toasts nd-list";
  return (
    <ul className={className} role="status" aria-live="polite">
      {toasts.map((toast) => (
        <ToastCard key={toast.id} toast={toast} />
      ))}
    </ul>
  );
}
