import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from "react";
import { elementZoomScale } from "../../../ui/ui-scale.js";

/**
 * Tactile Kit — "pick it up, put it down" for loose parts (glass shards, cam gears, sash weights,
 * fuses, soup bowls).
 *
 * One model serves all three inputs:
 *   Mouse / touch drag  — press a piece, drag it, release over a slot.
 *   Tap / click         — tap a piece to lift it into the hand, tap a slot to seat it.
 *   DualSense / keys    — D-Pad to a piece, ✕ lifts it; D-Pad to a slot, ✕ seats it.
 *
 * Pieces and slots must be real `<button>`s so the engine's focus snap can reach them. Give
 * pieces `touch-action: none` (the kit's `.tk-piece` class does) so a touch drag is not stolen
 * by scrolling.
 */

export interface CarryOptions<P extends string> {
  /** A held piece was released on / tapped onto a slot. */
  readonly onPlace: (piece: P, slot: string) => void;
  /** A slot was tapped with an empty hand (take the seated piece back, rotate it, …). */
  readonly onSlotTap?: (slot: string) => void;
  /** Return false to refuse lifting a piece (e.g. it is bolted down). */
  readonly canPick?: (piece: P) => boolean;
  readonly onPick?: (piece: P) => void;
  /** The hand was emptied without seating the piece (dropped on nothing, or tapped again). */
  readonly onDrop?: (piece: P) => void;
}

export interface PieceProps {
  readonly onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
  readonly onClick: (event: ReactMouseEvent<HTMLElement>) => void;
  readonly "data-held": "true" | undefined;
  readonly "aria-pressed": boolean;
}

export interface SlotProps {
  readonly "data-slot": string;
  readonly onClick: (event: ReactMouseEvent<HTMLElement>) => void;
}

export interface Carry<P extends string> {
  /** The piece in the sleuth's hand (tap-lifted or mid-drag). */
  readonly held: P | null;
  /** Pointer position relative to the puzzle root while dragging; null for a tap-lift. */
  readonly ghost: { readonly x: number; readonly y: number } | null;
  pieceProps(piece: P): PieceProps;
  slotProps(slot: string): SlotProps;
  /** Lift a piece programmatically (e.g. taking it back out of a slot). */
  pick(piece: P): void;
  release(): void;
}

const DRAG_THRESHOLD_PX = 8;
const CLICK_SWALLOW_MS = 280;

export function useCarry<P extends string>(
  rootRef: RefObject<HTMLElement | null>,
  options: CarryOptions<P>,
): Carry<P> {
  const [held, setHeld] = useState<P | null>(null);
  const [ghost, setGhost] = useState<{ x: number; y: number } | null>(null);
  const heldRef = useRef<P | null>(null);
  heldRef.current = held;
  const live = useRef(options);
  live.current = options;
  const swallowUntil = useRef(0);
  const drag = useRef<{
    piece: P;
    pointerId: number;
    startX: number;
    startY: number;
    active: boolean;
  } | null>(null);
  const detach = useRef<(() => void) | null>(null);

  const release = useCallback(() => {
    setHeld(null);
    setGhost(null);
  }, []);

  const pick = useCallback((piece: P) => {
    if (live.current.canPick && !live.current.canPick(piece)) return;
    setHeld(piece);
    live.current.onPick?.(piece);
  }, []);

  useEffect(() => () => detach.current?.(), []);

  const toRoot = (clientX: number, clientY: number) => {
    const el = rootRef.current;
    const rect = el?.getBoundingClientRect();
    const scale = elementZoomScale(el);
    return { x: (clientX - (rect?.left ?? 0)) / scale, y: (clientY - (rect?.top ?? 0)) / scale };
  };

  const slotAt = (clientX: number, clientY: number): string | null => {
    if (typeof document === "undefined") return null;
    for (const element of document.elementsFromPoint(clientX, clientY)) {
      const slot = element.closest<HTMLElement>("[data-slot]");
      if (slot && rootRef.current?.contains(slot)) return slot.dataset.slot ?? null;
    }
    return null;
  };

  const pieceProps = (piece: P): PieceProps => ({
    "data-held": held === piece ? "true" : undefined,
    "aria-pressed": held === piece,
    onPointerDown: (event) => {
      if (event.button !== 0 || drag.current) return;
      if (live.current.canPick && !live.current.canPick(piece)) return;
      drag.current = {
        piece,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        active: false,
      };
      const onMove = (move: PointerEvent) => {
        const state = drag.current;
        if (!state || move.pointerId !== state.pointerId) return;
        if (!state.active) {
          if (Math.hypot(move.clientX - state.startX, move.clientY - state.startY) < DRAG_THRESHOLD_PX) return;
          state.active = true;
          setHeld(state.piece);
          live.current.onPick?.(state.piece);
        }
        move.preventDefault();
        setGhost(toRoot(move.clientX, move.clientY));
      };
      const onUp = (up: PointerEvent) => {
        const state = drag.current;
        if (!state || up.pointerId !== state.pointerId) return;
        detach.current?.();
        detach.current = null;
        drag.current = null;
        if (!state.active) return; // A plain tap: the click handler lifts the piece.
        swallowUntil.current = Date.now() + CLICK_SWALLOW_MS;
        const slot = up.type === "pointercancel" ? null : slotAt(up.clientX, up.clientY);
        setHeld(null);
        setGhost(null);
        if (slot !== null) live.current.onPlace(state.piece, slot);
        else live.current.onDrop?.(state.piece);
      };
      window.addEventListener("pointermove", onMove, { passive: false });
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
      detach.current = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
      };
    },
    onClick: (event) => {
      event.stopPropagation();
      if (Date.now() < swallowUntil.current) return;
      const current = heldRef.current;
      if (current === piece) {
        release();
        live.current.onDrop?.(piece);
        return;
      }
      pick(piece);
    },
  });

  const slotProps = (slot: string): SlotProps => ({
    "data-slot": slot,
    onClick: () => {
      if (Date.now() < swallowUntil.current) return;
      const current = heldRef.current;
      if (current !== null) {
        release();
        live.current.onPlace(current, slot);
      } else {
        live.current.onSlotTap?.(slot);
      }
    },
  });

  return { held, ghost, pieceProps, slotProps, pick, release };
}
