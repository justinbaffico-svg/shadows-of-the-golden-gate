import type { SleuthMode } from "../../../../contracts/puzzles.js";
import { FUSE_RATING, LOADS, LOAD_IDS, loadAmps, type FuseId, type LoadId, type RiserId } from "../logic.js";

/**
 * The label atlas: one 1024 x 1024 canvas drawn at run time and mapped onto the model's
 * `labels` faces (ammeter dials, brass plates, cloth tags) and the instanced fuse windows.
 * Rects must match `LABEL_RECTS` in `tools/blender/puzzles/puzzle_01.py`.
 */

export const ATLAS_SIZE = 1024;

type Rect = readonly [x: number, y: number, w: number, h: number];

export const LABEL_RECTS = {
  meter_a: [0, 0, 256, 256],
  meter_b: [256, 0, 256, 256],
  plate_riser_a: [512, 0, 256, 64],
  plate_riser_b: [512, 64, 256, 64],
  plate_spare: [512, 128, 256, 64],
  plate_service: [512, 192, 256, 64],
  tag_sconces: [0, 256, 256, 196],
  tag_chandelier: [256, 256, 256, 196],
  tag_motor: [512, 256, 256, 196],
  tag_brake: [768, 256, 256, 196],
  tag_hall: [0, 512, 256, 196],
} as const satisfies Record<string, Rect>;

/** Fuse window cells on row 3, one per rating; the model's window maps to cell 0. */
export const FUSE_CELL_RATINGS = [10, 15, 20, 30] as const;
export const FUSE_CELL_ROW_Y = 768;

/** Atlas cell (0..3) showing a fuse's rating. */
export function fuseCell(fuse: FuseId): number {
  return Math.max(0, FUSE_CELL_RATINGS.indexOf(FUSE_RATING[fuse] as (typeof FUSE_CELL_RATINGS)[number]));
}

/** Ammeter sweep, matching `needleGaugePose` (250 degrees centred on straight up). */
export const METER_MAX_AMPS = 40;
const SWEEP = (250 * Math.PI) / 180;

export interface AtlasInput {
  readonly mode: SleuthMode;
  /** Rating of the fuse in each riser (the Amateur dial paints its safe band up to it). */
  readonly riserRating: Readonly<Record<RiserId, number>>;
}

export function atlasKey(input: AtlasInput): string {
  return `${input.mode}:${input.riserRating.a}:${input.riserRating.b}`;
}

const INK = "#2a211a";
const ENAMEL = "#efe6cf";
const SERIF = "Georgia, 'Times New Roman', serif";

function fitText(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, size: number, weight = "bold") {
  let px = size;
  g.font = `${weight} ${px}px ${SERIF}`;
  while (g.measureText(text).width > maxWidth && px > 8) {
    px -= 1;
    g.font = `${weight} ${px}px ${SERIF}`;
  }
  g.fillText(text, x, y);
}

function drawMeter(g: CanvasRenderingContext2D, rect: Rect, riser: RiserId, input: AtlasInput) {
  const [x, y, w] = rect;
  const cx = x + w / 2;
  const cy = y + w / 2;
  const r = w / 2;
  g.fillStyle = ENAMEL;
  g.fillRect(x, y, w, w);
  const angleOf = (amps: number) => SWEEP / 2 - (Math.min(METER_MAX_AMPS, Math.max(0, amps)) / METER_MAX_AMPS) * SWEEP;
  // Canvas point at `radius` along the needle direction for `amps` (needle rest points up).
  const at = (amps: number, radius: number) => {
    const a = angleOf(amps);
    return [cx - Math.sin(a) * radius, cy - Math.cos(a) * radius] as const;
  };
  const arc = (from: number, to: number, radius: number) => {
    // Canvas angles run clockwise from +x; needle angle a points at (-sin a, -cos a).
    const toCanvas = (amps: number) => {
      const a = angleOf(amps);
      return Math.atan2(-Math.cos(a), -Math.sin(a));
    };
    g.beginPath();
    g.arc(cx, cy, radius, toCanvas(from), toCanvas(to), false);
  };
  if (input.mode === "amateur") {
    const rating = input.riserRating[riser];
    g.lineWidth = 16;
    g.strokeStyle = "#6f8f4e";
    arc(0, rating, r * 0.74);
    g.stroke();
    g.strokeStyle = "#a8402c";
    arc(rating, METER_MAX_AMPS, r * 0.74);
    g.stroke();
  }
  g.strokeStyle = INK;
  g.lineWidth = 3;
  arc(0, METER_MAX_AMPS, r * 0.8);
  g.stroke();
  for (let amps = 0; amps <= METER_MAX_AMPS; amps += 2) {
    const major = amps % 10 === 0;
    const [x0, y0] = at(amps, r * 0.8);
    const [x1, y1] = at(amps, r * (major ? 0.64 : 0.71));
    g.lineWidth = major ? 4 : 2;
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
    if (major) {
      const [tx, ty] = at(amps, r * 0.5);
      g.fillStyle = INK;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = `bold 26px ${SERIF}`;
      g.fillText(String(amps), tx, ty);
    }
  }
  g.fillStyle = INK;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `bold 20px ${SERIF}`;
  g.fillText("AMPERES", cx, cy + r * 0.36);
  g.font = `italic 17px ${SERIF}`;
  g.fillText(input.mode === "amateur" ? `Riser ${riser.toUpperCase()}` : `Riser ${riser.toUpperCase()} (no reading)`, cx, cy + r * 0.56);
}

function drawPlate(g: CanvasRenderingContext2D, rect: Rect, text: string, ground: string, ink: string) {
  const [x, y, w, h] = rect;
  g.fillStyle = ground;
  g.fillRect(x, y, w, h);
  g.strokeStyle = ink;
  g.lineWidth = 3;
  g.strokeRect(x + 6, y + 6, w - 12, h - 12);
  g.fillStyle = ink;
  g.textAlign = "center";
  g.textBaseline = "middle";
  fitText(g, text, x + w / 2, y + h / 2 + 2, w - 28, 34);
}

function drawTag(g: CanvasRenderingContext2D, rect: Rect, load: LoadId, mode: SleuthMode) {
  const [x, y, w, h] = rect;
  const spec = LOADS[load];
  g.fillStyle = "#d9c9a3";
  g.fillRect(x, y, w, h);
  // A woven-cloth hint: faint horizontal threads.
  g.fillStyle = "rgba(90, 70, 40, 0.08)";
  for (let row = y + 3; row < y + h; row += 6) g.fillRect(x, row, w, 2);
  g.strokeStyle = "rgba(70, 50, 30, 0.6)";
  g.lineWidth = 2;
  g.strokeRect(x + 5, y + 5, w - 10, h - 10);
  g.fillStyle = INK;
  g.textAlign = "center";
  g.textBaseline = "middle";
  const words = spec.name.split(" ");
  const first = words.slice(0, Math.ceil(words.length / 2)).join(" ");
  const second = words.slice(Math.ceil(words.length / 2)).join(" ");
  fitText(g, first, x + w / 2, y + 36, w - 24, 34);
  fitText(g, second, x + w / 2, y + 72, w - 24, 34);
  const watts = `${spec.watts.toLocaleString("en-US")} W`;
  fitText(g, mode === "amateur" ? `${watts} = ${loadAmps(load).toFixed(0)} A` : watts, x + w / 2, y + 116, w - 24, 32, "normal");
  if (spec.note) fitText(g, spec.note, x + w / 2, y + 158, w - 24, 22, "italic");
}

function drawFuseCell(g: CanvasRenderingContext2D, cell: number, rating: number) {
  const x = cell * 256;
  const y = FUSE_CELL_ROW_Y;
  // Body colour fills the cell (the glass body samples a corner of it).
  g.fillStyle = "#d8c79c";
  g.fillRect(x, y, 256, 256);
  const cx = x + 128;
  const cy = y + 128;
  g.fillStyle = "#f4ecd6";
  g.beginPath();
  g.arc(cx, cy, 120, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#7a6232";
  g.lineWidth = 10;
  g.beginPath();
  g.arc(cx, cy, 112, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = INK;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `bold 118px ${SERIF}`;
  g.fillText(String(rating), cx, cy - 10);
  g.font = `bold 34px ${SERIF}`;
  g.fillText("AMP", cx, cy + 70);
}

/** Paint the whole atlas for one mode and riser fit. */
export function drawAtlas(g: CanvasRenderingContext2D, input: AtlasInput): void {
  g.save();
  g.fillStyle = ENAMEL;
  g.fillRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);
  drawMeter(g, LABEL_RECTS.meter_a, "a", input);
  drawMeter(g, LABEL_RECTS.meter_b, "b", input);
  drawPlate(g, LABEL_RECTS.plate_riser_a, "RISER A", "#b8913f", "#2a1d0e");
  drawPlate(g, LABEL_RECTS.plate_riser_b, "RISER B", "#b8913f", "#2a1d0e");
  drawPlate(g, LABEL_RECTS.plate_spare, "SPARE FUSES", "#b8913f", "#2a1d0e");
  drawPlate(g, LABEL_RECTS.plate_service, "110 VOLT SERVICE", "#1f2b3a", "#efe6cf");
  for (const load of LOAD_IDS) drawTag(g, LABEL_RECTS[`tag_${load}`], load, input.mode);
  FUSE_CELL_RATINGS.forEach((rating, cell) => drawFuseCell(g, cell, rating));
  g.restore();
}
