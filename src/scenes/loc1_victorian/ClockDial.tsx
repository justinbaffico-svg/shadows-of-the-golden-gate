import { useEffect, useMemo } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";

const ROMAN = ["I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

function paintDial(hour: number, minute: number, roman: boolean) {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const paint = canvas.getContext("2d");
  if (!paint) return null;
  paint.translate(128, 128);
  const enamel = paint.createRadialGradient(-16, -26, 5, 0, 0, 128);
  enamel.addColorStop(0, "#fff1d2");
  enamel.addColorStop(1, "#d4b782");
  paint.fillStyle = enamel;
  paint.fillRect(-128, -128, 256, 256);
  paint.strokeStyle = paint.fillStyle = "#382b22";
  paint.font = roman ? "bold 26px Georgia, serif" : "bold 29px Georgia, serif";
  paint.textAlign = "center";
  paint.textBaseline = "middle";
  for (let tick = 0; tick < 60; tick++) {
    const angle = tick * Math.PI / 30;
    const major = tick % 5 === 0;
    const x = Math.sin(angle), y = -Math.cos(angle);
    const start = major ? 101 : 109;
    paint.beginPath();
    paint.moveTo(x * start, y * start);
    paint.lineTo(x * 117, y * 117);
    paint.lineWidth = major ? 3.5 : 1.5;
    paint.stroke();
    if (major) {
      const number = tick / 5 || 12;
      paint.fillText(roman ? ROMAN[number - 1]! : String(number), x * 79, y * 79 + 1);
    }
  }
  for (const [turns, length, width] of [[hour / 12 + minute / 720, 53, 11], [minute / 60, 92, 7]] as const) {
    paint.save();
    paint.rotate(turns * 2 * Math.PI);
    paint.beginPath();
    paint.moveTo(-width / 2, 12);
    paint.lineTo(-width / 2, -length + 13);
    paint.lineTo(0, -length);
    paint.lineTo(width / 2, -length + 13);
    paint.lineTo(width / 2, 12);
    paint.fill();
    paint.restore();
  }
  paint.beginPath();
  paint.arc(0, 0, 7, 0, 2 * Math.PI);
  paint.fill();
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export const CLOCK_DIAL_TRIANGLES = 32;

/** Enamel dial, numerals, minute divisions and blades in one draw, facing local +Z. */
export function ClockDial({ position, radius, hour, minute = 0, roman = false }: {
  readonly position: readonly [number, number, number];
  readonly radius: number;
  readonly hour: number;
  readonly minute?: number;
  readonly roman?: boolean;
}) {
  const dial = useMemo(() => paintDial(hour, minute, roman), [hour, minute, roman]);
  useEffect(() => () => dial?.dispose(), [dial]);
  return (
    <mesh name="clock-dial" position={position}>
      <circleGeometry args={[radius, CLOCK_DIAL_TRIANGLES]} />
      <meshStandardMaterial map={dial} color={dial ? "#fff" : "#e7d5ad"} roughness={0.72} />
    </mesh>
  );
}
