import { BufferGeometry, Color, Float32BufferAttribute } from "three";
import atlas from "./bay-atlas.json";

export type Point = readonly [x: number, y: number, z: number];
type UV = readonly [number, number];
export type ShoreArt = Exclude<keyof typeof atlas, "solid">;
export interface ShoreLayer {
  readonly kind: "shore";
  readonly art: ShoreArt;
  readonly distance: number;
  readonly fromDeg: number;
  readonly toDeg: number;
  readonly height: number;
  readonly water: number;
}

export function polar(deg: number, distance: number, y: number): Point {
  const angle = (deg * Math.PI) / 180;
  return [Math.sin(angle) * distance, y, -Math.cos(angle) * distance];
}

// Plain geometry samples the white patch of the same atlas. The bridge, shore
// and lights share a material and a depth buffer, including from the side.
const [xWhite, yWhite, wWhite, hWhite] = atlas.solid as [number, number, number, number];
const WHITE: UV = [(xWhite + wWhite / 2) / 2048, 1 - (yWhite + hWhite / 2) / 1024];
const NATURAL = new Color("white");
export class BayGeometry {
  readonly positions: number[] = [];
  readonly colors: number[] = [];
  readonly uvs: number[] = [];

  private vertex(p: Point, c: Color, uv: UV) {
    this.positions.push(...p);
    this.colors.push(c.r, c.g, c.b);
    this.uvs.push(...uv);
  }

  quad(color: Color, a: Point, b: Point, c: Point, d: Point, ua = WHITE, ub = WHITE, uc = WHITE, ud = WHITE) {
    this.vertex(a, color, ua);
    this.vertex(b, color, ub);
    this.vertex(c, color, uc);
    this.vertex(a, color, ua);
    this.vertex(c, color, uc);
    this.vertex(d, color, ud);
  }

  shore({ art, distance, fromDeg, toDeg, height, water }: ShoreLayer) {
    const [x, y, w, h] = atlas[art] as [number, number, number, number];
    const segments = Math.ceil(Math.abs(toDeg - fromDeg) / 5);
    const edge = (step: number) => {
      const t = step / segments;
      const angle = fromDeg + (toDeg - fromDeg) * t;
      const u = (x + 1 + (w - 2) * t) / 2048;
      return {
        base: polar(angle, distance, water - 0.06),
        top: polar(angle, distance, water + height),
        uvBase: [u, 1 - (y + h - 1) / 1024] as UV,
        uvTop: [u, 1 - (y + 1) / 1024] as UV,
      };
    };
    for (let i = 0; i < segments; i++) {
      const a = edge(i),
        b = edge(i + 1);
      this.quad(NATURAL, a.base, b.base, b.top, a.top, a.uvBase, b.uvBase, b.uvTop, a.uvTop);
    }
  }

  /** A distant light facing the centre of the panorama. No light or shadow passes. */
  light([x, y, z]: Point, radius: number, color: Color) {
    const r = radius / Math.hypot(x, z);
    const dx = -z * r,
      dz = x * r;
    this.quad(color, [x - dx, y, z - dz], [x, y - radius, z], [x + dx, y, z + dz], [x, y + radius, z]);
  }

  finish(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute("color", new Float32BufferAttribute(this.colors, 3));
    geometry.setAttribute("uv", new Float32BufferAttribute(this.uvs, 2));
    geometry.computeBoundingSphere();
    return geometry;
  }
}
