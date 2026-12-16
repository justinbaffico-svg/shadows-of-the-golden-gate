import { useEffect, useMemo } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";
import type { MergePart } from "../shared/world-uv.js";
import { MergedMesh, box, countTriangles, span, tube } from "./merged-props.js";

/**
 * The guest-bedroom forensics tablet on its charging dock (zone-local metres), standing on the
 * glb forensics bench (top y 0.9) and facing the room (-x). Graphite bezel and dock in one
 * merged draw, the dark screen with a faint emissive LiDAR UI in another. The dock floats 8 mm
 * over the bench top so no face lies in the bench plane.
 */

export const TABLET_DOCK_POSITION = [2.3, 0.9, -0.85] as const;
const TILT = -0.32; // leaned back ~18 degrees
const BEZEL = [0.27, 0.19, 0.009] as const;
const SCREEN = [0.248, 0.168] as const;
/** Bezel centre in dock-local space (front = +z), resting on the dock lip. */
const BEZEL_CENTER = [0, 0.04 + (BEZEL[1] / 2) * Math.cos(TILT), 0.035 + (BEZEL[1] / 2) * Math.sin(TILT)] as const;

/** Bezel normal and "up" in dock-local (y, z), from the tilt. */
const NORMAL = [-Math.sin(TILT), Math.cos(TILT)] as const;
const UP = [Math.cos(TILT), Math.sin(TILT)] as const;
const SUPPORT_CENTER = [
  0,
  BEZEL_CENTER[1] - NORMAL[0] * 0.0125 - UP[0] * 0.02,
  BEZEL_CENTER[2] - NORMAL[1] * 0.0125 - UP[1] * 0.02,
] as const;

function dockAndBezel(): MergePart[] {
  return [
    span([-0.11, 0.008, -0.075], [0.11, 0.024, 0.055]), // weighted base
    span([-0.11, 0.024, 0.03], [0.11, 0.042, 0.05]), // front lip the tablet rests on
    box([0.16, 0.17, 0.012], SUPPORT_CENTER, [TILT, 0, 0]), // back support, just behind the bezel
    box([BEZEL[0], BEZEL[1], BEZEL[2]], BEZEL_CENTER, [TILT, 0, 0]),
    // Cable from the dock's back, across the bench to a small charger brick.
    tube(
      [
        [0.0, 0.016, -0.075],
        [0.0, 0.011, -0.13],
        [0.05, 0.009, -0.22],
        [0.09, 0.009, -0.32],
        [0.07, 0.009, -0.42],
      ],
      0.0045,
      12,
      4,
    ),
    span([0.04, 0.006, -0.47], [0.1, 0.034, -0.42]),
  ];
}

/** The screen: a plane 1 mm proud of the bezel front, with its own 0..1 UVs for the UI map. */
const SCREEN_OFFSET = BEZEL[2] / 2 + 0.001;
const SCREEN_POSITION = [
  BEZEL_CENTER[0],
  BEZEL_CENTER[1] - Math.sin(TILT) * SCREEN_OFFSET,
  BEZEL_CENTER[2] + Math.cos(TILT) * SCREEN_OFFSET,
] as const;

export const TABLET_BUILDERS: readonly (() => MergePart[])[] = [dockAndBezel];
/** Dock + bezel + cable (one draw) and the screen plane (two triangles, one draw). */
export const TABLET_TRIANGLES = countTriangles(dockAndBezel) + 2;
export const TABLET_DRAW_CALLS = 2;

/** A faint LiDAR capture UI: status bar, a street point cloud and a scrub bar. */
function drawScreen(): CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 348;
  const g = canvas.getContext("2d");
  if (!g) return null;
  g.fillStyle = "#04080d";
  g.fillRect(0, 0, 512, 348);
  g.fillStyle = "#0b1f2b";
  g.fillRect(0, 0, 512, 30);
  g.fillStyle = "#7fd3f0";
  g.font = "bold 16px sans-serif";
  g.fillText("LIDAR SCAN  03:12:44", 14, 21);
  g.fillStyle = "#3fae6a";
  g.fillRect(470, 10, 28, 11);
  // Street point cloud: road plane, kerbs, a car body and the facade line.
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 1400; i += 1) {
    const u = random();
    const depth = random();
    const y = 300 - depth * 210;
    const x = 256 + (u - 0.5) * (480 - depth * 330);
    const alpha = 0.25 + (1 - depth) * 0.55;
    g.fillStyle = `rgba(90, 200, 235, ${alpha.toFixed(2)})`;
    g.fillRect(x, y, 2, 2);
  }
  g.fillStyle = "rgba(255, 196, 92, 0.85)";
  for (let i = 0; i < 260; i += 1) {
    const u = random();
    const v = random();
    const x = 210 + u * 120;
    const top = 190 - Math.sin(u * Math.PI) * 28;
    g.fillRect(x, top + v * (236 - top), 2, 2);
  }
  g.strokeStyle = "rgba(127, 211, 240, 0.6)";
  g.lineWidth = 2;
  g.strokeRect(198, 150, 146, 96);
  g.fillStyle = "#0b1f2b";
  g.fillRect(14, 318, 484, 10);
  g.fillStyle = "#7fd3f0";
  g.fillRect(14, 318, 300, 10);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export function ForensicTabletDock({ isNight }: { readonly isNight: boolean }) {
  const screen = useMemo(drawScreen, []);
  useEffect(() => () => screen?.dispose(), [screen]);
  return (
    <group name="bedroom-forensic-tablet-dock" position={TABLET_DOCK_POSITION} rotation={[0, -Math.PI / 2, 0]}>
      <MergedMesh name="tablet-dock-bezel" build={dockAndBezel}>
        <meshStandardMaterial color="#202227" roughness={0.38} metalness={0.45} />
      </MergedMesh>
      <mesh name="tablet-screen" position={SCREEN_POSITION} rotation={[TILT, 0, 0]}>
        <planeGeometry args={[SCREEN[0], SCREEN[1]]} />
        <meshStandardMaterial
          key={screen ? "ui" : "plain"}
          color="#030507"
          roughness={0.16}
          metalness={0}
          emissive="#ffffff"
          emissiveMap={screen}
          emissiveIntensity={screen ? (isNight ? 0.85 : 0.55) : 0}
        />
      </mesh>
    </group>
  );
}
