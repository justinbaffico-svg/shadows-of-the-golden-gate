import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type Ref,
} from "react";
import { availableItemArt } from "../../art/items-manifest.js";
import { CANONICAL_ITEMS } from "../../contracts/items.js";
import {
  getExamineSpec,
  subjectId,
  type ExamineDetail,
  type ExamineFace,
  type ExamineSpec,
} from "../../data/examine/index.js";
import {
  conditionMet,
  getDocument,
  useGameStore,
  useSettings,
  useStoreSelector,
  useTokenResolver,
} from "../../state/index.js";
import { elementZoomScale } from "../ui-scale.js";
import {
  DEFAULT_MAX_ZOOM,
  FLIP_MS,
  FLIP_REDUCED_MS,
  INITIAL_VIEW,
  KEY_ROTATE_DEG,
  STICK_DEG_PER_S,
  STICK_PAN_PX_PER_S,
  TRIGGER_ZOOM_PER_S,
  ZOOM_STEP,
  applyDeadzone,
  clampView,
  faceForYaw,
  fitObject,
  flipTargetYaw,
  flipYawAt,
  inertiaVelocity,
  isDetailDiscoverable,
  normalizeDeg,
  panBy,
  rotateByDrag,
  sheenFor,
  shadowFor,
  sheetThicknessPx,
  zoomAbout,
  type ClampContext,
  type ExamineFaceSide,
  type ExamineView as ExamineViewState,
  type Size2,
} from "./examine-math.js";
import { ITEM_CATEGORY_COLORS, itemSigil } from "./item-sigil.js";
import { markDetailRead, readDetailsStore } from "./read-details.js";
import { EvidenceCloseup } from "./EvidenceCloseup.js";
import "./examine.css";

/**
 * Examine overlay (docs/12 section 1): the item or document as a two-sided CSS 3D object the
 * player turns, zooms, pans and flips, with hidden details as real buttons on its faces.
 *
 * Esc and Circle are not handled here: the engine's cancel routing calls `closeDocument` /
 * `closePanel`, which close this view first (game store). Cross and the D-pad are the engine's
 * HUD focus controls. This component polls only the sticks, triggers, Triangle and Square.
 */

// ------------------------------------------------------------------ presentation (pure)

export interface ExamineArt {
  /** Image for each side, or `undefined` for the generated face / fallback card. */
  readonly front?: string;
  readonly back?: string;
}

export interface ExamineFallbackCard {
  readonly sigil: string;
  readonly color: string;
  readonly label: string;
}

export interface ExamineFrameProps {
  readonly spec: ExamineSpec;
  readonly title: string;
  readonly view: ExamineViewState;
  readonly object: Size2;
  readonly art: ExamineArt;
  /** Shown instead of the front image when the painted art has not landed. */
  readonly fallback?: ExamineFallbackCard;
  readonly resolve: (text: string) => string;
  readonly amateur: boolean;
  readonly readIds: ReadonlySet<string>;
  readonly conditionPasses: (detail: ExamineDetail) => boolean;
  readonly caption: string | null;
  readonly hint: string;
  readonly fading?: boolean;
  readonly reduceMotion?: boolean;
  readonly onReadDetail?: (detail: ExamineDetail) => void;
  readonly onFlip?: () => void;
  readonly onReset?: () => void;
  readonly onZoom?: (direction: 1 | -1) => void;
  readonly onClose?: () => void;
  readonly stageRef?: Ref<HTMLDivElement>;
  readonly rootRef?: Ref<HTMLDivElement>;
  readonly stageHandlers?: {
    readonly onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
    readonly onPointerMove: (event: ReactPointerEvent<HTMLDivElement>) => void;
    readonly onPointerUp: (event: ReactPointerEvent<HTMLDivElement>) => void;
    readonly onPointerCancel: (event: ReactPointerEvent<HTMLDivElement>) => void;
  };
}

function FallbackCard({ card, mirrored }: { readonly card: ExamineFallbackCard; readonly mirrored?: boolean }) {
  return (
    <div
      className="nd-examine__card"
      role={mirrored ? undefined : "img"}
      aria-label={mirrored ? undefined : card.label}
      aria-hidden={mirrored ? true : undefined}
      style={{ "--nd-examine-card": card.color } as CSSProperties}
    >
      <span className="nd-examine__card-sigil">{card.sigil}</span>
      <span className="nd-examine__card-label">{card.label}</span>
    </div>
  );
}

function DetailButtons({
  side,
  face,
  props,
}: {
  readonly side: ExamineFaceSide;
  readonly face: ExamineFace | undefined;
  readonly props: ExamineFrameProps;
}) {
  if (!face) return null;
  const { view, amateur, readIds, conditionPasses, onReadDetail } = props;
  return (
    <>
      {face.details.map((detail) => {
        // Only discoverable details exist as controls, so the tab order never reaches the far
        // face or a detail that needs more zoom.
        if (!isDetailDiscoverable(detail, side, view, conditionPasses(detail))) return null;
        const [x, y, w, h] = detail.rect;
        const read = readIds.has(detail.detailId);
        return (
          <button
            key={detail.detailId}
            type="button"
            className="nd-examine__detail"
            data-detail-id={detail.detailId}
            data-glint={amateur && !read ? "true" : "false"}
            data-read={read ? "true" : "false"}
            aria-label={read ? "Look closer again" : "Look closer"}
            style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` }}
            onClick={() => onReadDetail?.(detail)}
          />
        );
      })}
    </>
  );
}

function FaceContent({ side, props }: { readonly side: ExamineFaceSide; readonly props: ExamineFrameProps }) {
  const { spec, art, fallback, resolve } = props;
  const face = side === "front" ? spec.front : spec.back;
  const src = side === "front" ? art.front : art.back;
  // A painted face whose file has not landed yet falls back to the generated one.
  const [failed, setFailed] = useState(false);
  // The generated cutout back reuses the front image, which can be missing too.
  const [silhouetteFailed, setSilhouetteFailed] = useState(false);
  let body: ReactNode;
  if (src && face && !failed) {
    body = (
      <img
        className="nd-examine__img"
        src={src}
        alt={resolve(face.alt)}
        loading="lazy"
        decoding="async"
        draggable={false}
        onError={() => setFailed(true)}
      />
    );
  } else if (side === "front" && fallback) {
    body = <FallbackCard card={fallback} />;
  } else if (spec.shape === "sheet") {
    // Generated blank back: the paper or card stock itself.
    body = <div className="nd-examine__blank" aria-hidden="true" />;
  } else if (art.front && !silhouetteFailed) {
    // Generated cutout back: the front silhouette, mirrored and darkened.
    body = (
      <img
        className="nd-examine__img nd-examine__img--silhouette"
        src={art.front}
        alt=""
        aria-hidden="true"
        loading="lazy"
        draggable={false}
        onError={() => setSilhouetteFailed(true)}
      />
    );
  } else if (fallback) {
    body = (
      <div className="nd-examine__silhouette">
        <FallbackCard card={fallback} mirrored />
      </div>
    );
  }
  const sheen = sheenFor(props.view);
  return (
    <>
      {body}
      <span
        className="nd-examine__sheen"
        aria-hidden="true"
        style={{
          background: `linear-gradient(${side === "front" ? sheen.angleDeg : 180 - sheen.angleDeg}deg, transparent 28%, rgba(255, 248, 228, ${sheen.opacity}) 50%, transparent 72%)`,
        }}
      />
      <DetailButtons side={side} face={face} props={props} />
    </>
  );
}

/** The whole overlay as a pure function of its props (server-renderable for tests). */
export function ExamineFrame(props: ExamineFrameProps) {
  const { spec, view, object, title, caption, hint, fading } = props;
  const thickness = spec.shape === "sheet" ? sheetThicknessPx(spec.thicknessMm, spec.sizeCm, object.w) : 0;
  const shadow = shadowFor(view);
  const face = faceForYaw(view.yawDeg);
  const objectStyle: CSSProperties = {
    width: object.w,
    height: object.h,
    transform: `rotateX(${view.pitchDeg}deg) rotateY(${view.yawDeg}deg)`,
    opacity: fading ? 0 : 1,
    "--nd-examine-edge": spec.edgeColor,
  } as CSSProperties;
  const half = thickness / 2;
  return (
    <div
      ref={props.rootRef}
      className="nd-scrim nd-examine"
      role="dialog"
      aria-modal="true"
      aria-label={`Examine: ${title}`}
      tabIndex={-1}
      data-shape={spec.shape}
      data-face={face}
      data-reduce-motion={props.reduceMotion ? "true" : "false"}
    >
      <header className="nd-hud-frame nd-hud-beveled-glass nd-examine__header">
        <h2 className="nd-hud-heading nd-examine__title">{title}</h2>
        <p className="nd-examine__hint">{hint}</p>
      </header>

      <div
        ref={props.stageRef}
        className="nd-examine__stage"
        data-zoomed={view.zoom > 1.001 ? "true" : "false"}
        onContextMenu={(event) => event.preventDefault()}
        {...props.stageHandlers}
      >
        <div
          className="nd-examine__pan"
          style={{ transform: `translate(${view.panX}px, ${view.panY}px) scale3d(${view.zoom}, ${view.zoom}, ${view.zoom})` }}
        >
          <div
            className="nd-examine__shadow"
            aria-hidden="true"
            style={{
              width: object.w * 0.92,
              height: object.h * 0.92,
              transform: `translate(${shadow.x}px, ${shadow.y}px) scale(${shadow.scale}, 1) translateZ(-60px)`,
            }}
          />
          <div className="nd-examine__object" style={objectStyle}>
            <div className="nd-examine__face nd-examine__face--front" style={{ transform: `translateZ(${half}px)` }}>
              <FaceContent side="front" props={props} />
            </div>
            <div className="nd-examine__face nd-examine__face--back" style={{ transform: `rotateY(180deg) translateZ(${half}px)` }}>
              <FaceContent side="back" props={props} />
            </div>
            {spec.shape === "sheet" && (
              <>
                <span className="nd-examine__edge" aria-hidden="true" style={{ width: thickness, height: object.h, left: object.w / 2 - half, top: 0, transform: `rotateY(90deg) translateZ(${object.w / 2}px)` }} />
                <span className="nd-examine__edge" aria-hidden="true" style={{ width: thickness, height: object.h, left: object.w / 2 - half, top: 0, transform: `rotateY(-90deg) translateZ(${object.w / 2}px)` }} />
                <span className="nd-examine__edge" aria-hidden="true" style={{ width: object.w, height: thickness, left: 0, top: object.h / 2 - half, transform: `rotateX(90deg) translateZ(${object.h / 2}px)` }} />
                <span className="nd-examine__edge" aria-hidden="true" style={{ width: object.w, height: thickness, left: 0, top: object.h / 2 - half, transform: `rotateX(-90deg) translateZ(${object.h / 2}px)` }} />
              </>
            )}
          </div>
        </div>
      </div>

      <p className="nd-hud-frame nd-hud-beveled-glass nd-examine__caption" role="status" aria-live="polite" data-empty={caption ? "false" : "true"}>
        {caption ?? "Turn it over. Look closer."}
      </p>

      <div className="nd-hud-frame nd-hud-beveled-glass nd-examine__controls" role="toolbar" aria-label="Examine controls">
        <button type="button" className="nd-btn nd-hud-interactive nd-examine__btn" aria-label="Zoom out" disabled={view.zoom <= 1.001} onClick={() => props.onZoom?.(-1)}>
          <span aria-hidden="true">−</span>
        </button>
        <button type="button" className="nd-btn nd-hud-interactive nd-examine__btn" aria-label="Zoom in" disabled={view.zoom >= (spec.maxZoom ?? DEFAULT_MAX_ZOOM) - 0.001} onClick={() => props.onZoom?.(1)}>
          <span aria-hidden="true">+</span>
        </button>
        <button type="button" className="nd-btn nd-hud-interactive nd-examine__btn" onClick={props.onFlip}>
          Flip
        </button>
        <button type="button" className="nd-btn nd-hud-interactive nd-examine__btn" onClick={props.onReset}>
          Reset
        </button>
        <button type="button" className="nd-btn nd-hud-interactive nd-examine__btn" onClick={props.onClose}>
          Close
        </button>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ live view

const PAD = { square: 2, triangle: 3, l2: 6, r2: 7, r3: 11 } as const;
const TAP_MAX_MOVE_PX = 8;
const TAP_MAX_MS = 300;
const DOUBLE_TAP_MS = 320;

interface PointerTrack {
  x: number;
  y: number;
  startX: number;
  startY: number;
  startAt: number;
  pan: boolean;
}

function stageSizeOf(element: HTMLElement | null): Size2 {
  if (element) {
    if (element.clientWidth > 0 && element.clientHeight > 0) {
      return { w: element.clientWidth, h: element.clientHeight };
    }
    const rect = element.getBoundingClientRect();
    const scale = elementZoomScale(element);
    if (rect.width > 0 && rect.height > 0) return { w: rect.width / scale, h: rect.height / scale };
  }
  if (typeof window !== "undefined") return { w: window.innerWidth, h: window.innerHeight * 0.7 };
  return { w: 1280, h: 500 };
}

function useArt(spec: ExamineSpec, resolve: (text: string) => string): { art: ExamineArt; fallback?: ExamineFallbackCard } {
  return useMemo(() => {
    if (spec.subject.kind === "document") {
      return { art: { front: spec.front.src, ...(spec.back ? { back: spec.back.src } : {}) } };
    }
    const { itemId } = spec.subject;
    const painted = availableItemArt(itemId);
    const item = CANONICAL_ITEMS[itemId];
    const fallback: ExamineFallbackCard = {
      sigil: itemSigil(itemId),
      color: ITEM_CATEGORY_COLORS[item.category],
      label: resolve(item.displayName),
    };
    if (!painted) return { art: {}, fallback };
    return { art: { front: spec.front.src, ...(spec.back ? { back: spec.back.src } : {}) }, fallback };
  }, [spec, resolve]);
}

export interface ExamineViewProps {
  readonly spec: ExamineSpec;
  readonly onClose: () => void;
}

/** The interactive overlay for one spec. Exported so the QA harness can mount test fixtures. */
export function ExamineView({ spec, onClose }: ExamineViewProps) {
  const resolve = useTokenResolver();
  const reduceMotion = useSettings((state) => state.reduceMotion);
  const progress = useGameStore((state) => state.progress);
  const modality = useGameStore((state) => state.engine.inputModality);
  const readIds = useStoreSelector(readDetailsStore, (state) => state.ids);
  const amateur = progress.sleuthMode === "amateur";
  const { art, fallback } = useArt(spec, resolve);
  const title = resolve(
    spec.subject.kind === "item"
      ? CANONICAL_ITEMS[spec.subject.itemId].displayName
      : (getDocument(spec.subject.docId)?.title ?? spec.front.alt),
  );

  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState<Size2>(() => stageSizeOf(null));
  const object = useMemo(() => fitObject(spec.shape, spec.sizeCm, stage), [spec.shape, spec.sizeCm, stage]);
  const context = useMemo<ClampContext>(
    () => ({ shape: spec.shape, maxZoom: spec.maxZoom ?? DEFAULT_MAX_ZOOM, object, viewport: stage }),
    [spec.shape, spec.maxZoom, object, stage],
  );
  const contextRef = useRef(context);
  contextRef.current = context;

  const [view, setView] = useState<ExamineViewState>(INITIAL_VIEW);
  const viewRef = useRef(view);
  const commit = useCallback((next: ExamineViewState) => {
    viewRef.current = next;
    setView(next);
  }, []);
  const [fading, setFading] = useState(false);
  const [caption, setCaption] = useState<string | null>(null);

  const flipRef = useRef<{ start: number; from: number } | null>(null);
  const inertiaRef = useRef<{ start: number; last: number; vx: number; vy: number } | null>(null);
  const reduceMotionRef = useRef(reduceMotion);
  reduceMotionRef.current = reduceMotion;

  // Stage size follows the viewport.
  useLayoutEffect(() => {
    const element = stageRef.current;
    setStage(stageSizeOf(element));
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => setStage(stageSizeOf(element)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    commit(clampView(viewRef.current, context));
  }, [context, commit]);

  // Focus moves into the overlay on open and back to the opener on close.
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    rootRef.current?.focus({ preventScroll: true });
    return () => {
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  const flip = useCallback(() => {
    if (flipRef.current) return;
    inertiaRef.current = null;
    if (reduceMotionRef.current) {
      // 150 ms cross-fade instead of the turn.
      setFading(true);
      window.setTimeout(() => {
        const current = viewRef.current;
        commit(clampView({ ...current, yawDeg: normalizeDeg(flipTargetYaw(current.yawDeg)) }, contextRef.current));
        setFading(false);
      }, FLIP_REDUCED_MS / 2);
      return;
    }
    flipRef.current = { start: performance.now(), from: viewRef.current.yawDeg };
  }, [commit]);

  const reset = useCallback(() => {
    flipRef.current = null;
    inertiaRef.current = null;
    commit(INITIAL_VIEW);
  }, [commit]);

  const zoomStep = useCallback(
    (direction: 1 | -1) => commit(zoomAbout(viewRef.current, direction > 0 ? ZOOM_STEP : 1 / ZOOM_STEP, { x: 0, y: 0 }, contextRef.current)),
    [commit],
  );

  const readDetail = useCallback(
    (detail: ExamineDetail) => {
      markDetailRead(detail.detailId);
      setCaption(resolve(detail.text));
    },
    [resolve],
  );

  // One animation frame drives the flip tween, drag inertia and the DualSense.
  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    let padPrev: boolean[] = [];
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const ctx = contextRef.current;
      const flipping = flipRef.current;
      if (flipping) {
        const elapsed = now - flipping.start;
        if (elapsed >= FLIP_MS) {
          flipRef.current = null;
          commit(clampView({ ...viewRef.current, yawDeg: normalizeDeg(flipping.from + 180) }, ctx));
        } else {
          // No rotation clamp mid-flip: a cutout must pass edge-on to change faces.
          commit({ ...viewRef.current, yawDeg: flipYawAt(flipping.from, elapsed) });
        }
      }
      const inertia = inertiaRef.current;
      if (inertia && !flipping) {
        const step = now - inertia.last;
        inertia.last = now;
        const vx = inertiaVelocity(inertia.vx, now - inertia.start);
        const vy = inertiaVelocity(inertia.vy, now - inertia.start);
        if (vx === 0 && vy === 0) inertiaRef.current = null;
        else commit(rotateByDrag(viewRef.current, vx * step, vy * step, ctx));
      }
      const pad = typeof navigator !== "undefined" && !document.hidden
        ? [...(navigator.getGamepads?.() ?? [])].find((candidate) => candidate?.connected && candidate.mapping === "standard")
        : undefined;
      if (pad) {
        const pressed = pad.buttons.map((button) => button.pressed);
        const edge = (index: number) => pressed[index] && !padPrev[index];
        if (edge(PAD.triangle)) flip();
        if (edge(PAD.square)) reset();
        padPrev = pressed;
        if (!flipRef.current) {
          let next = viewRef.current;
          const rx = applyDeadzone(pad.axes[2] ?? 0);
          const ry = applyDeadzone(pad.axes[3] ?? 0);
          if ((rx || ry) && pad.buttons[PAD.r3]?.pressed) {
            next = panBy(next, -rx * STICK_PAN_PX_PER_S * dt, -ry * STICK_PAN_PX_PER_S * dt, ctx);
          } else if (rx || ry) {
            next = clampView({ ...next, yawDeg: next.yawDeg + rx * STICK_DEG_PER_S * dt, pitchDeg: next.pitchDeg - ry * STICK_DEG_PER_S * dt }, ctx);
          }
          const zoomIn = pad.buttons[PAD.r2]?.value ?? 0;
          const zoomOut = pad.buttons[PAD.l2]?.value ?? 0;
          const zoomAxis = applyDeadzone(zoomIn, 0.05) - applyDeadzone(zoomOut, 0.05);
          if (zoomAxis) next = zoomAbout(next, Math.pow(TRIGGER_ZOOM_PER_S, zoomAxis * dt), { x: 0, y: 0 }, ctx);
          if (next !== viewRef.current) commit(next);
        }
      } else {
        padPrev = [];
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [commit, flip, reset]);

  // Keyboard: rotate, zoom, flip, reset, and a focus trap. Capture phase so the engine sees
  // these keys as consumed (`defaultPrevented`) and does not also move HUD focus.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      const ctx = contextRef.current;
      const current = viewRef.current;
      let handled = true;
      switch (event.key) {
        case "ArrowLeft":
          commit(clampView({ ...current, yawDeg: current.yawDeg - KEY_ROTATE_DEG }, ctx));
          break;
        case "ArrowRight":
          commit(clampView({ ...current, yawDeg: current.yawDeg + KEY_ROTATE_DEG }, ctx));
          break;
        case "ArrowUp":
          commit(clampView({ ...current, pitchDeg: current.pitchDeg + KEY_ROTATE_DEG }, ctx));
          break;
        case "ArrowDown":
          commit(clampView({ ...current, pitchDeg: current.pitchDeg - KEY_ROTATE_DEG }, ctx));
          break;
        case "+":
        case "=":
          zoomStep(1);
          break;
        case "-":
        case "_":
          zoomStep(-1);
          break;
        case "f":
        case "F":
          if (event.repeat) break;
          flip();
          break;
        case "r":
        case "R":
          reset();
          break;
        case "Tab": {
          const root = rootRef.current;
          if (!root) {
            handled = false;
            break;
          }
          const focusables = [...root.querySelectorAll<HTMLElement>("button:not(:disabled)")];
          const first = focusables[0];
          const lastEl = focusables[focusables.length - 1];
          const active = document.activeElement;
          if (!first || !lastEl) break;
          if (event.shiftKey && (active === first || active === root || !root.contains(active))) lastEl.focus();
          else if (!event.shiftKey && (active === lastEl || !root.contains(active))) first.focus();
          else handled = false;
          break;
        }
        default:
          handled = false;
      }
      if (handled) {
        event.preventDefault();
        if (flipRef.current && event.key.startsWith("Arrow")) flipRef.current = null;
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [commit, flip, reset, zoomStep]);

  // Wheel zooms about the cursor (non-passive so the page never scrolls).
  useEffect(() => {
    const element = stageRef.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      const scale = elementZoomScale(element);
      const notches = event.deltaMode === 1 ? event.deltaY / 3 : event.deltaMode === 2 ? event.deltaY * 3 : event.deltaY / 100;
      const point = {
        x: (event.clientX - rect.left - rect.width / 2) / scale,
        y: (event.clientY - rect.top - rect.height / 2) / scale,
      };
      commit(zoomAbout(viewRef.current, Math.pow(ZOOM_STEP, -notches), point, contextRef.current));
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [commit]);

  // Pointer: one-finger / left drag rotates, right or Shift drag pans, two fingers pinch and pan,
  // a double tap or double click flips.
  const pointers = useRef(new Map<number, PointerTrack>());
  const velocity = useRef({ vx: 0, vy: 0, at: 0 });
  const lastTap = useRef<{ at: number; x: number; y: number } | null>(null);
  const stageHandlers = useMemo(() => {
    const centreOf = (element: HTMLElement, x: number, y: number) => {
      const rect = element.getBoundingClientRect();
      const scale = elementZoomScale(element);
      return {
        x: (x - rect.left - rect.width / 2) / scale,
        y: (y - rect.top - rect.height / 2) / scale,
      };
    };
    const end = (event: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
      const track = pointers.current.get(event.pointerId);
      if (!track) return;
      pointers.current.delete(event.pointerId);
      if (cancelled) return;
      const now = performance.now();
      const moved = Math.hypot(event.clientX - track.startX, event.clientY - track.startY);
      if (moved <= TAP_MAX_MOVE_PX && now - track.startAt <= TAP_MAX_MS && pointers.current.size === 0) {
        const previous = lastTap.current;
        if (previous && now - previous.at <= DOUBLE_TAP_MS && Math.hypot(event.clientX - previous.x, event.clientY - previous.y) < 30) {
          lastTap.current = null;
          flip();
        } else {
          lastTap.current = { at: now, x: event.clientX, y: event.clientY };
        }
        return;
      }
      const { vx, vy, at } = velocity.current;
      if (!track.pan && pointers.current.size === 0 && !reduceMotionRef.current && now - at < 80 && Math.hypot(vx, vy) > 0.05) {
        inertiaRef.current = { start: now, last: now, vx, vy };
      }
    };
    return {
      onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
        if ((event.target as HTMLElement).closest("button")) return;
        inertiaRef.current = null;
        event.currentTarget.setPointerCapture?.(event.pointerId);
        pointers.current.set(event.pointerId, {
          x: event.clientX,
          y: event.clientY,
          startX: event.clientX,
          startY: event.clientY,
          startAt: performance.now(),
          pan: event.button === 2 || event.shiftKey,
        });
        velocity.current = { vx: 0, vy: 0, at: 0 };
      },
      onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
        const track = pointers.current.get(event.pointerId);
        if (!track || flipRef.current) return;
        const ctx = contextRef.current;
        const scale = elementZoomScale(event.currentTarget);
        if (pointers.current.size >= 2) {
          const [a, b] = [...pointers.current.values()];
          if (!a || !b) return;
          const beforeDistance = Math.hypot(a.x - b.x, a.y - b.y);
          const beforeMid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
          track.x = event.clientX;
          track.y = event.clientY;
          const afterDistance = Math.hypot(a.x - b.x, a.y - b.y);
          const afterMid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
          let next = viewRef.current;
          if (beforeDistance > 4) {
            next = zoomAbout(next, afterDistance / beforeDistance, centreOf(event.currentTarget, afterMid.x, afterMid.y), ctx);
          }
          next = panBy(next, (afterMid.x - beforeMid.x) / scale, (afterMid.y - beforeMid.y) / scale, ctx);
          commit(next);
          return;
        }
        const dx = (event.clientX - track.x) / scale;
        const dy = (event.clientY - track.y) / scale;
        track.x = event.clientX;
        track.y = event.clientY;
        if (track.pan || event.shiftKey) {
          commit(panBy(viewRef.current, dx, dy, ctx));
          return;
        }
        commit(rotateByDrag(viewRef.current, dx, dy, ctx));
        const now = performance.now();
        const elapsed = Math.max(1, now - (velocity.current.at || now - 16));
        velocity.current = { vx: dx / elapsed, vy: dy / elapsed, at: now };
      },
      onPointerUp: (event: ReactPointerEvent<HTMLDivElement>) => end(event, false),
      onPointerCancel: (event: ReactPointerEvent<HTMLDivElement>) => end(event, true),
    };
  }, [commit, flip]);

  const progressRef = useRef(progress);
  progressRef.current = progress;
  const conditionPasses = useCallback((detail: ExamineDetail) => conditionMet(progressRef.current, detail.condition), []);

  const hint =
    modality === "ps5_dualsense"
      ? "R: turn · Hold R3 + tilt R: pan · R2 / L2: zoom · D-pad: controls · △: flip · □: reset · ○: close"
      : modality === "mobile_touch"
        ? "Drag to turn · Pinch to zoom · Two fingers to pan · Double-tap to flip"
        : "Drag or arrows to turn · Wheel or + / - to zoom · Right-drag to pan · F to flip · Esc to close";

  return (
    <ExamineFrame
      spec={spec}
      title={title}
      view={view}
      object={object}
      art={art}
      {...(fallback ? { fallback } : {})}
      resolve={resolve}
      amateur={amateur}
      readIds={readIds}
      conditionPasses={conditionPasses}
      caption={caption}
      hint={hint}
      fading={fading}
      reduceMotion={reduceMotion}
      onReadDetail={readDetail}
      onFlip={flip}
      onReset={reset}
      onZoom={zoomStep}
      onClose={onClose}
      stageRef={stageRef}
      rootRef={rootRef}
      stageHandlers={stageHandlers}
    />
  );
}

/** Store-driven mount point (Hud): shows whatever `examineSubject` names. */
export function ExamineOverlay() {
  const subject = useGameStore((state) => state.examineSubject);
  const closeExamine = useGameStore((state) => state.closeExamine);
  if (!subject) return null;
  if (subject.kind === "evidence") return <EvidenceCloseup key={subject.id} id={subject.id} close={closeExamine} />;
  const spec = getExamineSpec(subject);
  if (!spec) return null;
  return <ExamineView key={subjectId(subject)} spec={spec} onClose={closeExamine} />;
}
