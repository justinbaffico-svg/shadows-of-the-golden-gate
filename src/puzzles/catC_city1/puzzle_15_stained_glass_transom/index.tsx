import { useEffect, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent } from "react";
import type { PuzzleComponentProps } from "../../types.js";
import {
  Plate,
  PuzzleBoard,
  Screws,
  focusedControl,
  useAutoFocus,
  useCarry,
  usePuzzleMachine,
  useRotate,
  useSignalPulse,
  type Machine,
} from "../../catA_electrical/kit/index.js";
import { LOOSE_SHAPES, SLOT_SHAPES, SUN_RAYS, WINDOW, polygonPath, type SlotShape } from "./geometry.js";
import {
  GLASS_COLORS,
  SHAPE_LABEL,
  SHARD_BY_ID,
  SLOTS,
  TRAY_ORDER,
  conflictSlots,
  isLockedShard,
  slotOf,
  suggestedControls,
  transomLogic,
  type GlassColor,
  type Placement,
  type ShapeClass,
  type ShardId,
  type ShardSpec,
  type SlotId,
  type TransomState,
  type TransomAction,
} from "./logic.js";
import "./styles.css";

/**
 * Puzzle 15 — Victorian Stained-Glass Transom Restoration (Act I chore, cellar workshop).
 *
 * An illuminated glazier's table: the 1886 fanlight's empty lead came on the left, a felt tray of
 * copper-foiled shards on the right. Drag a shard to a channel (or tap shard, then channel; or
 * D-Pad and ✕), and turn it until its bevel drops into the lead.
 *
 * The window is three stacked layers sharing one coordinate system (`geometry.ts`): glass and
 * highlights underneath, real `<button>`s clipped to each channel's outline for input, then the
 * lead came, with shards that are still rocking loose drawn on top of the lead.
 *
 *   Amateur — the corner spandrels are pre-leaded and clashing neighbours pulse.
 *   Master  — empty frame, no clash pulse.
 */

const VIEW_BOX = `0 0 ${WINDOW.width} ${WINDOW.height}`;
const COLOR_INITIAL: Readonly<Record<GlassColor, string>> = { ruby: "R", amber: "A", emerald: "E" };
const SUN_RAY_PATH = SUN_RAYS.map(([[x0, y0], [x1, y1]]) => `M${x0.toFixed(2)} ${y0.toFixed(2)} L${x1.toFixed(2)} ${y1.toFixed(2)}`).join(" ");
const FRAME_PATH = polygonPath([
  [WINDOW.frame, WINDOW.cy],
  [WINDOW.frame, WINDOW.frame],
  [WINDOW.width - WINDOW.frame, WINDOW.frame],
  [WINDOW.width - WINDOW.frame, WINDOW.cy],
]);

const pct = (value: number, of: number) => `${((value / of) * 100).toFixed(3)}%`;

/** Gradients shared by every pane of glass in this puzzle. */
function GlassDefs() {
  return (
    <svg width="0" height="0" className="p15-defs" aria-hidden="true">
      <defs>
        <linearGradient id="p15-ruby" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff8a96" />
          <stop offset="0.45" stopColor="#d21f3c" />
          <stop offset="1" stopColor="#7e0c1f" />
        </linearGradient>
        <linearGradient id="p15-amber" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffe9a0" />
          <stop offset="0.45" stopColor="#f5a81f" />
          <stop offset="1" stopColor="#b5660a" />
        </linearGradient>
        <linearGradient id="p15-emerald" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#9af5c2" />
          <stop offset="0.45" stopColor="#1fae62" />
          <stop offset="1" stopColor="#0a5a31" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/** One pane of glass: copper-foiled outline, bevel highlight, etched colour initial. */
function Glass({
  path,
  bevel,
  label,
  shard,
  rays,
}: {
  readonly path: string;
  readonly bevel: string | null;
  readonly label: readonly [number, number];
  readonly shard: ShardSpec;
  /** Painted sunburst rays, with the translation that brings them into this frame. */
  readonly rays?: readonly [number, number];
}) {
  return (
    <>
      <path d={path} className="p15-glass" fill={`url(#p15-${shard.color})`} />
      {bevel && <path d={bevel} className="p15-glass__bevel" />}
      {rays && <path d={SUN_RAY_PATH} className="p15-glass__rays" transform={`translate(${rays[0]} ${rays[1]})`} />}
      <text x={label[0]} y={label[1] + 2.4} textAnchor="middle" className="p15-glass__initial">
        {COLOR_INITIAL[shard.color]}
      </text>
    </>
  );
}

/** A shard lying loose (tray cell or drag ghost), turned `angle` degrees out of true. */
function LooseShard({ shard, angle }: { readonly shard: ShardSpec; readonly angle: number }) {
  const shape = LOOSE_SHAPES[shard.shape];
  const reach = shape.reach * 1.07;
  return (
    <svg viewBox={`${-reach} ${-reach} ${reach * 2} ${reach * 2}`} className="p15-loose" aria-hidden="true">
      <g className="p15-turn" style={{ transform: `rotate(${angle}deg)` }}>
        <Glass
          path={shape.path}
          bevel={shape.bevel}
          label={shape.label}
          shard={shard}
          rays={shard.shape === "sunburst" ? shape.offset : undefined}
        />
      </g>
    </svg>
  );
}

function slotStyle(shape: SlotShape): CSSProperties {
  return {
    left: pct(shape.hitBox.x, WINDOW.width),
    top: pct(shape.hitBox.y, WINDOW.height),
    width: pct(shape.hitBox.w, WINDOW.width),
    height: pct(shape.hitBox.h, WINDOW.height),
    clipPath: shape.clip,
  };
}

export default function StainedGlassTransom(props: PuzzleComponentProps) {
  const machine = usePuzzleMachine(transomLogic, props, {
    intro: "Twenty shards, twenty lead channels. No two shards of one colour may share a lead line.",
  });
  // A fresh work surface drops the held shard, drag listeners and pending pointer click.
  // The host outcome timer belongs to the machine and survives a work surface reset.
  return <TransomBoard key={`${props.sleuthMode}:${props.resetSignal}`} {...props} machine={machine} />;
}

function TransomBoard({
  definition, inputModality, sleuthMode, hintSignal, machine,
}: PuzzleComponentProps & { machine: Machine<TransomState, TransomAction> }) {
  const { state, dispatch, stateRef, caption, say } = machine;
  const rootRef = useRef<HTMLDivElement>(null);
  const windowRef = useRef<HTMLDivElement>(null);
  const amateur = sleuthMode === "amateur";
  const hinting = useSignalPulse(hintSignal) && amateur;
  const nudged = hinting ? suggestedControls(state) : [];
  const clashing = amateur ? conflictSlots(state) : new Set<SlotId>();
  const [focusSlot, setFocusSlot] = useState<SlotId | null>(null);
  const [hoverSlot, setHoverSlot] = useState<SlotId | null>(null);

  const carry = useCarry<ShardId>(rootRef, {
    canPick: (shard) => !isLockedShard(stateRef.current, shard),
    onPlace: (shard, slot) => dispatch({ type: "place", shard, slot: slot as Placement }),
    onSlotTap: (slot) => {
      if (slot === "tray") return;
      const current = stateRef.current;
      const seated = current.seats[slot];
      if (seated == null) {
        say("Lift a shard from the tray first, then choose its channel.");
      } else if (current.locked.includes(slot)) {
        say("That corner anchor is already leaded in.");
      } else if (current.turns[seated] !== 0) {
        dispatch({ type: "rotate", shard: seated, direction: 1 });
      } else {
        carry.pick(seated);
        say(`Lifted the ${SHARD_BY_ID[seated]?.color} shard. Choose another channel, or an empty tray cell.`);
      }
    },
  });
  const heldRef = useRef(carry.held);
  heldRef.current = carry.held;

  // Shards turn the short way even across the 3 → 0 wrap: keep a cumulative angle per shard.
  const spin = useRef(new Map<ShardId, { turns: number; angle: number }>());
  const angleOf = (shard: ShardId): number => {
    const turns = state.turns[shard] ?? 0;
    let track = spin.current.get(shard);
    if (!track) {
      track = { turns, angle: turns * 90 };
      spin.current.set(shard, track);
    } else if (track.turns !== turns) {
      let delta = turns - track.turns;
      if (delta > 2) delta -= 4;
      if (delta < -2) delta += 4;
      track.angle += delta * 90;
      track.turns = turns;
    }
    return track.angle;
  };

  /** The shard a rotate input applies to: the one in hand, else the one under focus / pointer. */
  const shardFor = (ctl: string | null): ShardId | null => {
    if (heldRef.current) return heldRef.current;
    if (!ctl) return null;
    const [kind, id] = ctl.split(":");
    if (kind === "shard" && id) return id;
    if (kind === "slot" && id) return stateRef.current.seats[id] ?? null;
    return null;
  };
  const turn = (shard: ShardId | null, direction: -1 | 1) => {
    if (shard) dispatch({ type: "rotate", shard, direction });
  };

  useAutoFocus(rootRef);
  useRotate(rootRef, (direction, ctl) => turn(shardFor(ctl), direction));

  // The contract gives this puzzle R / E as rotate keys. They are intercepted in the capture
  // phase (only while a shard is in hand or under focus) so the engine does not also treat them
  // as Reset / Interact; the host's Reset button still works.
  const shardForRef = useRef(shardFor);
  shardForRef.current = shardFor;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== "KeyR" && event.code !== "KeyE") return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const shard = shardForRef.current(focusedControl(rootRef.current));
      if (!shard) return;
      event.preventDefault();
      event.stopPropagation();
      dispatch({ type: "rotate", shard, direction: event.code === "KeyE" ? 1 : -1 });
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [dispatch]);

  const rightClick = (shard: ShardId | null) => (event: ReactMouseEvent) => {
    event.preventDefault();
    turn(heldRef.current ?? shard, 1);
  };

  const held = carry.held ? (SHARD_BY_ID[carry.held] as ShardSpec) : null;
  const dragging = carry.ghost !== null;
  const solved = state.status === "solved";
  const unitPx = (windowRef.current?.clientWidth ?? 0) / WINDOW.width;
  const inTray = (color: GlassColor) =>
    TRAY_ORDER.filter((id) => SHARD_BY_ID[id]?.color === color && slotOf(state, id) === null).length;

  const fits = (slot: SlotId): boolean =>
    held !== null && SLOT_SHAPES[slot]?.slot.shape === held.shape && !state.locked.includes(slot);

  const ghostSize = held ? LOOSE_SHAPES[held.shape].reach * 2.14 * unitPx : 0;

  return (
    <PuzzleBoard
      ref={rootRef}
      label="Stained-glass fanlight on the glazier's light table"
      definition={definition}
      modality={inputModality}
      caption={caption}
      status={state.status}
      skin="lightbox"
      minWidth={640}
      className={`p15${solved ? " is-solved" : ""}${held ? " is-holding" : ""}`}
      controlsNote={
        inputModality === "mouse_keyboard"
          ? "R / E, the scroll wheel or right-click turns a shard; click a seated shard to lift it."
          : inputModality === "mobile_touch"
            ? "Tap a rocking shard to turn it; tap a seated one to lift it."
            : "L1 / R1 turns the shard in hand or under focus; ✕ on a seated shard lifts it."
      }
      overlay={
        carry.ghost && held ? (
          <div
            className="tk-ghost p15-ghost"
            style={{ left: carry.ghost.x, top: carry.ghost.y, width: ghostSize, height: ghostSize }}
          >
            <LooseShard shard={held} angle={angleOf(held.id)} />
          </div>
        ) : null
      }
    >
      <GlassDefs />
      <Screws />

      <div className="p15-window" ref={windowRef}>
        {/* Layer 1: the lit table, empty channels, and every shard that has snapped home. */}
        <svg className="p15-layer" viewBox={VIEW_BOX} preserveAspectRatio="none" aria-hidden="true">
          <path d={FRAME_PATH} className="p15-table" />
          {SLOTS.map((slot) => {
            const shape = SLOT_SHAPES[slot.id] as SlotShape;
            const seated = state.seats[slot.id];
            const shard = seated != null ? (SHARD_BY_ID[seated] as ShardSpec) : null;
            const snapped = shard !== null && state.turns[shard.id] === 0;
            const classes = [
              "p15-channel",
              focusSlot === slot.id || hoverSlot === slot.id ? "is-focus" : "",
              fits(slot.id) ? "is-fit" : "",
              clashing.has(slot.id) ? "is-clash" : "",
              nudged.includes(`slot:${slot.id}`) ? "is-nudge" : "",
            ]
              .filter(Boolean)
              .join(" ");
            return (
              <g key={slot.id}>
                <path d={shape.path} className="p15-channel__bed" />
                {snapped && shard && (
                  <g
                    key={shard.id}
                    className={`p15-seated${state.locked.includes(slot.id) ? " is-anchor" : ""}${carry.held === shard.id ? " is-lifted" : ""}`}
                  >
                    <Glass
                      path={shape.path}
                      bevel={shape.bevel}
                      label={shape.label}
                      shard={shard}
                      rays={shard.shape === "sunburst" ? [0, 0] : undefined}
                    />
                  </g>
                )}
                <path d={shape.path} className={classes} />
              </g>
            );
          })}
        </svg>

        {/* Layer 2: one real button per channel, clipped to its outline. */}
        {SLOTS.map((slot) => {
          const shape = SLOT_SHAPES[slot.id] as SlotShape;
          const seated = state.seats[slot.id] ?? null;
          const shard = seated !== null ? (SHARD_BY_ID[seated] as ShardSpec) : null;
          const locked = state.locked.includes(slot.id);
          const rocking = shard !== null && state.turns[shard.id] !== 0;
          const contents = shard
            ? `${shard.color} shard${rocking ? ", rocking loose: turn it" : ", seated"}${locked ? ", leaded in" : ""}`
            : "empty";
          return (
            <button
              key={slot.id}
              type="button"
              className="tk-ctl p15-slot"
              style={slotStyle(shape)}
              data-ctl={`slot:${slot.id}`}
              aria-label={`${slot.label}: ${contents}`}
              {...carry.slotProps(slot.id)}
              onPointerDown={seated !== null && !locked ? carry.pieceProps(seated).onPointerDown : undefined}
              onContextMenu={rightClick(seated)}
              onFocus={() => setFocusSlot(slot.id)}
              onBlur={() => setFocusSlot((current) => (current === slot.id ? null : current))}
              onPointerEnter={() => setHoverSlot(slot.id)}
              onPointerLeave={() => setHoverSlot((current) => (current === slot.id ? null : current))}
            />
          );
        })}

        {/* Layer 3: the lead came, then shards still rocking loose on top of it. */}
        <svg className="p15-layer p15-layer--lead" viewBox={VIEW_BOX} preserveAspectRatio="none" aria-hidden="true">
          {SLOTS.map((slot) => (
            <path key={`came:${slot.id}`} d={(SLOT_SHAPES[slot.id] as SlotShape).path} className="p15-came" />
          ))}
          {SLOTS.map((slot) => (
            <path key={`shine:${slot.id}`} d={(SLOT_SHAPES[slot.id] as SlotShape).path} className="p15-came__shine" />
          ))}
          <path d={FRAME_PATH} className="p15-sash" />
          <path d={`M${WINDOW.frame - 2} ${WINDOW.cy + 1.5} H${WINDOW.width - WINDOW.frame + 2}`} className="p15-sill" />
          {SLOTS.map((slot) => {
            const seated = state.seats[slot.id];
            if (seated == null || state.turns[seated] === 0) return null;
            const shape = SLOT_SHAPES[slot.id] as SlotShape;
            const shard = SHARD_BY_ID[seated] as ShardSpec;
            const [cx, cy] = [shape.box.x + shape.box.w / 2, shape.box.y + shape.box.h / 2];
            return (
              <g
                key={seated}
                className={`p15-turn p15-rocking${carry.held === seated && dragging ? " is-lifted" : ""}`}
                style={{ transform: `rotate(${angleOf(seated)}deg) scale(0.94)`, transformOrigin: `${cx}px ${cy}px` }}
              >
                <Glass
                  path={shape.path}
                  bevel={shape.bevel}
                  label={shape.label}
                  shard={shard}
                  rays={shard.shape === "sunburst" ? [0, 0] : undefined}
                />
              </g>
            );
          })}
        </svg>

        {solved && <div className="p15-bloom" aria-hidden="true" />}
      </div>

      <div className="p15-bench">
        <Plate className="p15-bench__plate">1886 Fanlight Cartoon</Plate>
        <p className="p15-bench__rule">
          No two shards of one colour may share a lead line. Corners may touch.
        </p>
        <ul className="p15-bench__supply" aria-label="Shards left in the tray">
          {GLASS_COLORS.map((color) => (
            <li key={color}>
              <i className={`p15-chip p15-chip--${color}`} aria-hidden="true">
                {COLOR_INITIAL[color]}
              </i>
              {color} × {inTray(color)}
            </li>
          ))}
        </ul>
      </div>

      <div className="p15-tray" data-slot="tray">
        <Plate tone="bakelite" className="p15-tray__plate">
          Shard Tray
        </Plate>
        <div className="p15-tray__grid">
          {TRAY_ORDER.map((id, index) => {
            const shard = SHARD_BY_ID[id] as ShardSpec;
            const ctl = `shard:${id}`;
            if (slotOf(state, id) !== null) {
              return (
                <button
                  key={id}
                  type="button"
                  className="tk-ctl p15-cell"
                  data-ctl={`tray:${index}`}
                  aria-label="Empty tray cell"
                  {...carry.slotProps("tray")}
                />
              );
            }
            const turns = state.turns[id] ?? 0;
            return (
              <button
                key={id}
                type="button"
                className={`tk-ctl tk-piece p15-cell p15-shard${nudged.includes(ctl) ? " tk-nudge" : ""}`}
                data-ctl={ctl}
                data-autofocus={index === 0 ? "" : undefined}
                aria-label={`${shard.color} ${SHAPE_LABEL[shard.shape as ShapeClass]}${turns === 0 ? ", square to the came" : ", turned out of true"}`}
                {...carry.pieceProps(id)}
                onContextMenu={rightClick(id)}
              >
                <LooseShard shard={shard} angle={angleOf(id)} />
              </button>
            );
          })}
        </div>
      </div>
    </PuzzleBoard>
  );
}

export type { TransomState };
